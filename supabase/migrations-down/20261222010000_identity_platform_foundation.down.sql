-- Only safe before real security events matter: this deletes the security history.
drop function if exists public.security_events_verify();
drop table if exists public.security_events;
drop function if exists public.security_events_chain();
drop function if exists public.security_events_immutable();
alter table public.organizations drop column if exists identity_tenant_id;
drop table if exists public.user_identities;
