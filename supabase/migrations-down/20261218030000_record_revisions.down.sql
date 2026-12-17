-- Down for 20261218030000_record_revisions.sql. This DROPS the revision history that has been kept since the migration; export it first if it is needed.
drop trigger if exists incidents_keep_revision on public.incidents;
drop trigger if exists operational_records_keep_revision on public.operational_records;
drop function if exists public.keep_record_revision();
drop table if exists public.record_revisions;
drop function if exists public.record_revisions_guard();
