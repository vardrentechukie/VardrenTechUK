-- Vardren: database-level company isolation, step 1 (suite and employee tables).
-- For the live Supabase project nltzkjredsydkajckila. Run the whole file once in the Supabase SQL editor.
--
-- What it does: adds a restricted database role (vardren_app) and one rule per table so that role can only see and
-- change rows of the company set for the current request. Nothing uses the role until VARDREN_DB_ISOLATION=suite is
-- set on Railway, so running this file changes no behaviour on its own. No data is changed or deleted.
-- Undo: sql/tenant-isolation-suite.down.sql (unset VARDREN_DB_ISOLATION on Railway first).
-- Same content as supabase/migrations/20261216020000_tenant_isolation_suite.sql, wrapped in a transaction with checks.

begin;

-- Stop with a clear message if this database is missing anything the step relies on.
do $$
declare missing text[] := '{}'; t text;
begin
  foreach t in array array['suite_records','suite_record_history','suite_counters','employees','employee_private'] loop
    if to_regclass('public.' || t) is null then missing := missing || t;
    elsif not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = t and column_name = 'organization_id') then
      missing := missing || (t || '.organization_id');
    end if;
  end loop;
  if to_regprocedure('public.suite_next_reference(uuid,text,text)') is null then missing := missing || 'suite_next_reference(uuid,text,text)'; end if;
  if array_length(missing, 1) > 0 then
    raise exception 'Not applied. This database is missing: %. Run the drift check (phase0-production-drift-check.sql) and send the result.', array_to_string(missing, ', ');
  end if;
end $$;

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

commit;

-- Check (read-only): expect 5 rows, each with rls_enabled = true and policy = vardren_app_company.
select c.relname as table_name, c.relrowsecurity as rls_enabled, p.polname as policy
from pg_class c join pg_namespace n on n.oid = c.relnamespace
left join pg_policy p on p.polrelid = c.oid and p.polname = 'vardren_app_company'
where n.nspname = 'public' and c.relname in ('suite_records','suite_record_history','suite_counters','employees','employee_private')
order by 1;
