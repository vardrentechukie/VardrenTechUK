-- Down for 20261218020000_tenant_isolation_evidence.sql: unset VARDREN_DB_ISOLATION's "evidence" group first. No data is touched.
do $$
declare t text;
begin
  foreach t in array array['evidence_items','evidence_custody_events','evidence_shares','organization_members'] loop
    execute format('drop policy if exists vardren_app_company on public.%I', t);
  end loop;
end $$;
revoke select, insert, update on public.evidence_items from vardren_app;
revoke select, insert on public.evidence_custody_events from vardren_app;
revoke select, insert, update on public.evidence_shares from vardren_app;
revoke select on public.organization_members from vardren_app;
