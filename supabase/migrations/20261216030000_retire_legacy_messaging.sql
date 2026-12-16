-- Retire the old messaging system (channels, messages and client links stored in operational_records). The app stopped
-- reading and writing these rows in the same release; conversations live in the chat_* tables, which received a copy of
-- every legacy channel and message (chat_channels.legacy_ref / chat_messages.legacy_ref) in 20261213010000.
-- Nothing is deleted: each legacy row is marked with "retiredAt" so it is plainly archived and can be audited.
-- Reverse with supabase/migrations-down/20261216030000_retire_legacy_messaging.down.sql.
update public.operational_records
set payload = payload || jsonb_build_object('retiredAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
where record_type in ('channels', 'messages', 'clientLinks')
  and not (payload ? 'retiredAt');
