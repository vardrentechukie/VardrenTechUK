-- Down for 20261218010000_theo_core.sql: removes Theo's conversations, proposals and usage records. This deletes that history.
drop table if exists public.theo_usage;
drop table if exists public.theo_actions;
drop table if exists public.theo_tool_calls;
drop table if exists public.theo_messages;
drop table if exists public.theo_conversations;
drop function if exists public.theo_actions_guard();
