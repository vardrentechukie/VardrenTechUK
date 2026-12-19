-- Down for 20261219020000_platform_admins.sql: removes console roles. Only administrators named in the environment lists can then use the console.
drop table if exists public.platform_admins;
