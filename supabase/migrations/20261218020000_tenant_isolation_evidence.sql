-- Database-level company isolation, second table group: evidence (items, chain-of-custody events and external shares).
-- Same design as 20261216020000_tenant_isolation_suite.sql (ADR 0003): the role vardren_app can only see and change rows of the
-- company named in app.organization_id, and the server uses it for these tables only when VARDREN_DB_ISOLATION includes "evidence".
-- Until then nothing uses it, so applying this migration changes no behaviour. Additive only: no data is changed.
-- Reverse with supabase/migrations-down/20261218020000_tenant_isolation_evidence.down.sql.

-- The evidence tables carry a trigger (tenant_person_in_org) that checks a person belongs to the company, so vardren_app must be
-- able to read that company's member list, and only that company's.
grant select on public.organization_members to vardren_app;
grant select, insert, update on public.evidence_items to vardren_app;
grant select, insert on public.evidence_custody_events to vardren_app;
grant select, insert, update on public.evidence_shares to vardren_app;

do $$
declare t text;
begin
  foreach t in array array['evidence_items','evidence_custody_events','evidence_shares','organization_members'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists vardren_app_company on public.%I', t);
    execute format('create policy vardren_app_company on public.%I as permissive for all to vardren_app using (organization_id = public.current_organization_id()) with check (organization_id = public.current_organization_id())', t);
  end loop;
end $$;
