-- Theo backend: conversations, messages, tool-call log, action proposals and usage.
-- Additive only: new tables, nothing existing is changed. Not applied by the code; apply deliberately, per environment.
-- Every table carries organization_id, has row level security on and is reached only through the service role (like the chat tables).
-- Reverse with supabase/migrations-down/20261218050000_theo_core.down.sql.

create table public.theo_conversations (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id),
 user_id uuid not null references public.app_users(id),
 title text not null default 'New conversation' check (length(title) between 1 and 160),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 archived_at timestamptz,
 unique (id, organization_id)
);
create index theo_conversations_user_idx on public.theo_conversations (organization_id, user_id, updated_at desc) where archived_at is null;

-- Only what the person typed and what Theo said back. Tool results (company data) are not stored here.
create table public.theo_messages (
 id uuid primary key default gen_random_uuid(),
 seq bigint generated always as identity,
 organization_id uuid not null,
 conversation_id uuid not null,
 role text not null check (role in ('user','assistant')),
 content text not null check (length(content) <= 32000),
 sources jsonb not null default '[]',
 model text,
 created_at timestamptz not null default now(),
 foreign key (conversation_id, organization_id) references public.theo_conversations (id, organization_id) on delete cascade
);
create index theo_messages_conversation_idx on public.theo_messages (conversation_id, seq);

-- One row per tool Theo tried to use, with a hash of the (already validated) arguments. Never holds results.
create table public.theo_tool_calls (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 conversation_id uuid not null,
 user_id uuid not null references public.app_users(id),
 tool text not null check (length(tool) <= 80),
 args_hash text not null,
 outcome text not null check (outcome in ('ok','denied','invalid','unknown','error')),
 duration_ms integer not null default 0,
 created_at timestamptz not null default now(),
 foreign key (conversation_id, organization_id) references public.theo_conversations (id, organization_id) on delete cascade
);
create index theo_tool_calls_conversation_idx on public.theo_tool_calls (conversation_id, created_at);

-- A change Theo proposes. It does nothing until the person approves it; approval is revalidated server-side.
create table public.theo_actions (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 conversation_id uuid not null,
 proposed_by uuid not null references public.app_users(id),
 tool text not null check (length(tool) <= 80),
 args jsonb not null,
 args_hash text not null,
 summary text not null check (length(summary) <= 500),
 preview jsonb not null default '{}',
 status text not null default 'pending' check (status in ('pending','executing','executed','rejected','expired','failed')),
 expires_at timestamptz not null,
 decided_by uuid references public.app_users(id),
 decided_at timestamptz,
 result jsonb,
 failure text check (failure is null or length(failure) <= 500),
 created_at timestamptz not null default now(),
 foreign key (conversation_id, organization_id) references public.theo_conversations (id, organization_id) on delete cascade,
 check ((status = 'pending') = (decided_at is null))
);
create index theo_actions_pending_idx on public.theo_actions (organization_id, proposed_by, created_at desc);

-- Token use per request, for limits and cost control. Cost is an integer number of millionths of a pound.
create table public.theo_usage (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id),
 user_id uuid not null references public.app_users(id),
 conversation_id uuid,
 model text not null,
 input_tokens integer not null default 0 check (input_tokens >= 0),
 output_tokens integer not null default 0 check (output_tokens >= 0),
 cost_micros bigint not null default 0 check (cost_micros >= 0),
 created_at timestamptz not null default now()
);
create index theo_usage_org_idx on public.theo_usage (organization_id, created_at desc);
create index theo_usage_user_idx on public.theo_usage (organization_id, user_id, created_at desc);

-- A proposal is decided once: pending -> executing -> executed or failed, or pending -> rejected or expired. What was proposed is never rewritten.
-- 'executing' is claimed before the change is made, so a double click or a retry cannot run it twice. A row left in 'executing'
-- after a crash is never run again automatically; someone checks the result by hand.
create or replace function public.theo_actions_guard() returns trigger language plpgsql set search_path = '' as $$
begin
 if old.status in ('executed','rejected','expired','failed') then raise exception 'A decided Theo action cannot be changed.'; end if;
 if old.status = 'executing' and new.status not in ('executing','executed','failed') then raise exception 'An executing Theo action can only finish.'; end if;
 if new.organization_id <> old.organization_id or new.conversation_id <> old.conversation_id or new.proposed_by <> old.proposed_by
    or new.tool <> old.tool or new.args <> old.args or new.args_hash <> old.args_hash or new.summary <> old.summary then
  raise exception 'A Theo action cannot be rewritten after it is proposed.';
 end if;
 return new;
end $$;
create trigger theo_actions_guard before update on public.theo_actions for each row execute function public.theo_actions_guard();
revoke all on function public.theo_actions_guard() from public, anon, authenticated;

do $$
declare t text;
begin
 foreach t in array array['theo_conversations','theo_messages','theo_tool_calls','theo_actions','theo_usage'] loop
  execute format('alter table public.%I enable row level security', t);
  execute format('revoke all on public.%I from public, anon, authenticated', t);
  execute format('grant select, insert, update, delete on public.%I to service_role', t);
 end loop;
end $$;
