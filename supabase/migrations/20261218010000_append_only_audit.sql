-- Audit events and evidence custody events are append-only, even for the service role the application runs as.
-- Before this, only `authenticated` and `anon` lost update/delete (opero_core.sql); a bug or a leaked service key could rewrite history.
-- A row may still go when its whole company is deleted (the foreign key cascade), because by then the company row is already gone.
-- Nothing is deleted or rewritten by this migration.
create or replace function public.audit_append_only() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'TRUNCATE' then
    raise exception '% is append-only and cannot be truncated', tg_table_name using errcode = '42501';
  end if;
  if tg_op = 'DELETE' and not exists (select 1 from public.organizations o where o.id = old.organization_id) then
    return old;
  end if;
  raise exception '% is append-only: rows cannot be changed or deleted', tg_table_name using errcode = '42501';
end;
$$;
revoke all on function public.audit_append_only() from public, anon, authenticated;

drop trigger if exists audit_events_append_only on public.audit_events;
create trigger audit_events_append_only before update or delete on public.audit_events for each row execute function public.audit_append_only();
drop trigger if exists audit_events_no_truncate on public.audit_events;
create trigger audit_events_no_truncate before truncate on public.audit_events for each statement execute function public.audit_append_only();

drop trigger if exists evidence_custody_events_append_only on public.evidence_custody_events;
create trigger evidence_custody_events_append_only before update or delete on public.evidence_custody_events for each row execute function public.audit_append_only();
drop trigger if exists evidence_custody_events_no_truncate on public.evidence_custody_events;
create trigger evidence_custody_events_no_truncate before truncate on public.evidence_custody_events for each statement execute function public.audit_append_only();
