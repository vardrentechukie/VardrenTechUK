-- Database-level company isolation, first table group: the suite (HR, workforce, compliance, recruitment, payroll and the
-- other applications built on suite_records) and the employee record. See docs/architecture/adr/0003.
--
-- Adds a role, vardren_app, that cannot bypass row level security, and policies that only let it see and change rows of the
-- company named in the transaction setting app.organization_id. The server switches to this role per request only when
-- VARDREN_DB_ISOLATION includes "suite"; until then nothing uses it, so applying this migration changes no behaviour.
-- Additive only: no data is changed. Reverse with supabase/migrations-down/20261216020000_tenant_isolation_suite.down.sql.

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'vardren_app') then
    create role vardren_app nologin nobypassrls;
  end if;
end $$;
-- The server connects as postgres (DATABASE_URL) and switches to vardren_app inside each transaction.
grant vardren_app to postgres;

grant usage on schema public to vardren_app;

-- The current company for this transaction, or null when none is set (null matches no rows).
create or replace function public.current_organization_id() returns uuid
language sql stable set search_path = '' as $$
  select nullif(current_setting('app.organization_id', true), '')::uuid
$$;
revoke all on function public.current_organization_id() from public, anon, authenticated;
grant execute on function public.current_organization_id() to vardren_app, service_role;

grant select, insert, update, delete on public.suite_records, public.employees, public.employee_private, public.suite_counters to vardren_app;
grant select, insert on public.suite_record_history to vardren_app;
grant usage, select on all sequences in schema public to vardren_app;
grant execute on function public.suite_next_reference(uuid, text, text) to vardren_app;

do $$
declare t text;
begin
  foreach t in array array['suite_records','suite_record_history','suite_counters','employees','employee_private'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists vardren_app_company on public.%I', t);
    execute format('create policy vardren_app_company on public.%I as permissive for all to vardren_app using (organization_id = public.current_organization_id()) with check (organization_id = public.current_organization_id())', t);
  end loop;
end $$;
