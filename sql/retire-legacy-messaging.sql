-- Vardren: retire the old messaging system. For the live Supabase project nltzkjredsydkajckila.
-- Run the whole file once in the Supabase SQL editor, after the release that removes the old messaging code is live.
-- Nothing is deleted. Each legacy channel, message and client-link row is marked "retiredAt" so it is plainly archived.
-- Undo: retire-legacy-messaging.down.sql. Same change as supabase/migrations/20261216030000_retire_legacy_messaging.sql.

begin;
update public.operational_records
set payload = payload || jsonb_build_object('retiredAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
where record_type in ('channels', 'messages', 'clientLinks')
  and not (payload ? 'retiredAt');
commit;

-- Check (read-only): each legacy row, now archived, and whether the chat system holds its copy.
select r.record_type, r.reference, r.payload->>'name' as name, r.payload->>'retiredAt' as retired_at, c.id is not null as copied_to_chat
from public.operational_records r
left join public.chat_channels c on c.organization_id = r.organization_id and c.legacy_ref = r.reference
where r.record_type in ('channels', 'messages', 'clientLinks')
order by r.record_type, r.reference;
