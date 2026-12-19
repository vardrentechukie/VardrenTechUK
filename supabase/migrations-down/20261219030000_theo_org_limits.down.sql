-- Down for 20261219030000_theo_org_limits.sql: removes per-company Theo limits; the server-wide limits apply again.
alter table public.theo_org_settings drop column if exists tokens_per_day, drop column if exists cost_micros_per_day;
