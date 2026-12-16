-- Vardren: undo retire-legacy-messaging.sql (removes the archive marker). For project nltzkjredsydkajckila.

begin;
update public.operational_records
set payload = payload - 'retiredAt'
where record_type in ('channels', 'messages', 'clientLinks')
  and payload ? 'retiredAt';
commit;
