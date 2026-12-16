-- Vardren: undo database-level company isolation, step 1 (suite and employee tables).
-- For the live Supabase project nltzkjredsydkajckila. FIRST remove VARDREN_DB_ISOLATION on Railway and redeploy,
-- then run this whole file in the Supabase SQL editor. Removes only what tenant-isolation-suite.sql added. No data is touched.

begin;
do $$
declare t text;
begin
  foreach t in array array['suite_records','suite_record_history','suite_counters','employees','employee_private'] loop
    execute format('drop policy if exists vardren_app_company on public.%I', t);
    execute format('revoke all on public.%I from vardren_app', t);
  end loop;
end $$;
revoke execute on function public.suite_next_reference(uuid, text, text) from vardren_app;
revoke usage, select on all sequences in schema public from vardren_app;
drop function if exists public.current_organization_id();
revoke usage on schema public from vardren_app;
revoke vardren_app from postgres;
-- The role belongs to the whole server: keep it if another database still grants it anything.
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'vardren_app') then
    begin
      drop role vardren_app;
    exception when dependent_objects_still_exist then
      raise notice 'vardren_app kept: other objects still depend on it.';
    end;
  end if;
end $$;

commit;
