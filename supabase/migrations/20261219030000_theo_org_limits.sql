-- Per-company Theo limits, set from the Platform Console. Additive only: two nullable columns on theo_org_settings.
-- A limit here can only TIGHTEN the server-wide limits (THEO_TOKENS_PER_ORG_PER_DAY, THEO_COST_MICROS_PER_ORG_PER_DAY); it can never raise them.
-- null means "use the server-wide limit". Cost is in millionths of a pound (integers, so no floating-point money).
-- Reverse with supabase/migrations-down/20261219030000_theo_org_limits.down.sql.
alter table public.theo_org_settings
 add column if not exists tokens_per_day integer check (tokens_per_day is null or tokens_per_day between 1000 and 1000000000),
 add column if not exists cost_micros_per_day bigint check (cost_micros_per_day is null or cost_micros_per_day between 1 and 1000000000000);
