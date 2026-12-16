-- Down for 20261216030000_retire_legacy_messaging.sql: removes the archive marker. Rows were never deleted.
-- The app code that read these rows was removed in the same release, so also redeploy the previous release if needed.
update public.operational_records
set payload = payload - 'retiredAt'
where record_type in ('channels', 'messages', 'clientLinks')
  and payload ? 'retiredAt';
