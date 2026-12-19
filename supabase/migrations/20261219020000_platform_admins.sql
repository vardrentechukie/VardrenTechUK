-- Platform administrators with roles, managed from the Platform Console.
-- Additive only: one new table. The PLATFORM_ADMIN_USER_IDS / PLATFORM_ADMIN_EMAILS environment lists keep working and always count as owners (break-glass access).
-- A removed administrator is disabled, not deleted, so the history stays. Reached only through the service role, like the other platform tables.
-- Reverse with supabase/migrations-down/20261219020000_platform_admins.down.sql.
create table public.platform_admins (
 user_id uuid primary key references public.app_users(id),
 email text not null check (email = lower(email) and length(email) between 3 and 254),
 role text not null check (role in ('owner','support','read_only')),
 added_by uuid references public.app_users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 disabled_at timestamptz,
 disabled_by uuid references public.app_users(id)
);
create unique index platform_admins_email_active_idx on public.platform_admins (email) where disabled_at is null;
alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from public, anon, authenticated;
grant select, insert, update on public.platform_admins to service_role;
