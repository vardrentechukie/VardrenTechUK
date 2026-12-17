-- Down for 20261218010000_append_only_audit.sql: removes the guards. No data is touched.
drop trigger if exists audit_events_append_only on public.audit_events;
drop trigger if exists audit_events_no_truncate on public.audit_events;
drop trigger if exists evidence_custody_events_append_only on public.evidence_custody_events;
drop trigger if exists evidence_custody_events_no_truncate on public.evidence_custody_events;
drop function if exists public.audit_append_only();
