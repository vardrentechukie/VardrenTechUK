-- Identity Platform migration, stage 1. Additive only: nothing existing is changed except one nullable column on organizations.
-- app_users.id stays the permanent Vardren user id; user_identities maps it to each provider's own id.
-- security_events is an append-only, hash-chained history. Reached only through the service role.
-- Reverse with supabase/migrations-down/20261222010000_identity_platform_foundation.down.sql.
create table public.user_identities (
 id uuid primary key default gen_random_uuid(),
 app_user_id uuid not null references public.app_users(id),
 provider text not null check (provider in ('better-auth','identity-platform')),
 tenant_id text check (tenant_id is null or length(tenant_id) between 1 and 128),
 provider_uid text not null check (length(provider_uid) between 1 and 128),
 status text not null default 'pending' check (status in ('pending','linked','disabled')),
 migration_note text check (migration_note is null or length(migration_note) <= 500),
 created_at timestamptz not null default now(),
 linked_at timestamptz,
 check ((status = 'linked') = (linked_at is not null))
);
create unique index user_identities_provider_uid_key on public.user_identities (provider, coalesce(tenant_id, ''), provider_uid);
create unique index user_identities_one_per_pool_key on public.user_identities (app_user_id, provider, coalesce(tenant_id, ''));
create index user_identities_app_user_idx on public.user_identities (app_user_id);
alter table public.user_identities enable row level security;
revoke all on public.user_identities from anon, authenticated;

-- Which Identity Platform tenant holds a company's people. Null until the company is provisioned there.
alter table public.organizations add column identity_tenant_id text unique check (identity_tenant_id is null or length(identity_tenant_id) between 1 and 128);

create table public.security_events (
 id bigint generated always as identity primary key,
 occurred_at timestamptz not null default now(),
 event_type text not null check (event_type ~ '^[a-z]+(\.[a-z_]+)+$' and length(event_type) <= 80),
 outcome text not null check (outcome in ('success','failure','denied')),
 actor_user_id uuid,
 subject_user_id uuid,
 organization_id uuid,
 request_id text check (request_id is null or length(request_id) <= 100),
 detail jsonb not null default '{}'::jsonb check (pg_column_size(detail) <= 4096),
 prev_hash text not null,
 hash text not null unique
);
create index security_events_org_time_idx on public.security_events (organization_id, occurred_at desc);
create index security_events_subject_idx on public.security_events (subject_user_id, occurred_at desc);
alter table public.security_events enable row level security;
revoke all on public.security_events from anon, authenticated;

-- Chain each row to the one before it so a silent edit or deletion is detectable by security_events_verify().
create function public.security_events_chain() returns trigger language plpgsql as $$
declare previous text;
begin
 perform pg_advisory_xact_lock(hashtext('security_events_chain'));
 select hash into previous from public.security_events order by id desc limit 1;
 new.prev_hash := coalesce(previous, repeat('0', 64));
 new.occurred_at := coalesce(new.occurred_at, now());
 new.hash := encode(sha256(convert_to(concat_ws('|', new.prev_hash, new.occurred_at::text, new.event_type, new.outcome,
   coalesce(new.actor_user_id::text, ''), coalesce(new.subject_user_id::text, ''), coalesce(new.organization_id::text, ''),
   coalesce(new.request_id, ''), new.detail::text), 'UTF8')), 'hex');
 return new;
end $$;
create trigger security_events_chain before insert on public.security_events for each row execute function public.security_events_chain();

create function public.security_events_immutable() returns trigger language plpgsql as $$
begin raise exception 'security_events is append-only' using errcode = '42501'; end $$;
create trigger security_events_no_change before update or delete on public.security_events for each row execute function public.security_events_immutable();
create trigger security_events_no_truncate before truncate on public.security_events for each statement execute function public.security_events_immutable();

-- Returns the id of the first row whose hash or link is wrong, or null when the whole chain is intact.
create function public.security_events_verify() returns bigint language plpgsql stable as $$
declare r record; expected_prev text := repeat('0', 64); calc text;
begin
 for r in select * from public.security_events order by id loop
  calc := encode(sha256(convert_to(concat_ws('|', r.prev_hash, r.occurred_at::text, r.event_type, r.outcome,
   coalesce(r.actor_user_id::text, ''), coalesce(r.subject_user_id::text, ''), coalesce(r.organization_id::text, ''),
   coalesce(r.request_id, ''), r.detail::text), 'UTF8')), 'hex');
  if r.prev_hash <> expected_prev or r.hash <> calc then return r.id; end if;
  expected_prev := r.hash;
 end loop;
 return null;
end $$;
revoke all on function public.security_events_verify() from anon, authenticated, public;
