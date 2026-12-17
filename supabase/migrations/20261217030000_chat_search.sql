-- Message search for staff. Additive: a generated search column and an index. The server filters by channel access before searching.
alter table public.chat_messages
 add column if not exists search_vector tsvector generated always as (to_tsvector('english'::regconfig, body)) stored;
create index if not exists chat_messages_search_idx on public.chat_messages using gin (search_vector);
create index if not exists chat_messages_reply_idx on public.chat_messages (channel_id, reply_to) where reply_to is not null;
create index if not exists chat_messages_sender_recent_idx on public.chat_messages (sender_user_id, created_at desc) where sender_user_id is not null;
