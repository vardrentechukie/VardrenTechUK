-- Revision history for incidents and pocket notebook entries. Both were rewritten in place: the audit log said "Incident updated"
-- but the earlier wording was gone. Every change now keeps the previous version of the row, attributable by time and reference,
-- and the history itself cannot be edited or deleted (except when the whole company is deleted).
-- Additive: no existing data is changed. The server reads it through the "records.revisions" action.
create table if not exists public.record_revisions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  source_table text not null check (source_table in ('incidents', 'operational_records')),
  record_id uuid not null,
  record_type text not null,
  reference text not null,
  revision integer not null check (revision >= 1),
  previous jsonb not null,
  changed_at timestamptz not null default now(),
  unique (source_table, record_id, revision)
);
create index if not exists record_revisions_lookup_idx on public.record_revisions (organization_id, record_type, reference, revision desc);
alter table public.record_revisions enable row level security;
revoke all on public.record_revisions from public, anon, authenticated;
grant select on public.record_revisions to service_role;

create or replace function public.keep_record_revision() returns trigger language plpgsql security definer set search_path = '' as $$
declare kind text; ref text; n integer;
begin
  if to_jsonb(new) is not distinct from to_jsonb(old) then return new; end if;
  if tg_table_name = 'incidents' then
    kind := 'incidents'; ref := old.reference;
  else
    kind := old.record_type; ref := old.reference;
    if kind <> 'notebook' then return new; end if;
  end if;
  select coalesce(max(revision), 0) + 1 into n from public.record_revisions where source_table = tg_table_name and record_id = old.id;
  insert into public.record_revisions (organization_id, source_table, record_id, record_type, reference, revision, previous)
  values (old.organization_id, tg_table_name, old.id, kind, ref, n, to_jsonb(old));
  return new;
end;
$$;
revoke all on function public.keep_record_revision() from public, anon, authenticated;

drop trigger if exists incidents_keep_revision on public.incidents;
create trigger incidents_keep_revision after update on public.incidents for each row execute function public.keep_record_revision();
drop trigger if exists operational_records_keep_revision on public.operational_records;
create trigger operational_records_keep_revision after update on public.operational_records for each row when (old.record_type = 'notebook') execute function public.keep_record_revision();

create or replace function public.record_revisions_guard() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from public.organizations o where o.id = old.organization_id) then return old; end if;
  raise exception 'record_revisions is append-only' using errcode = '42501';
end;
$$;
revoke all on function public.record_revisions_guard() from public, anon, authenticated;
drop trigger if exists record_revisions_append_only on public.record_revisions;
create trigger record_revisions_append_only before update or delete on public.record_revisions for each row execute function public.record_revisions_guard();
