#!/usr/bin/env bash
# Development only. Recreates a disposable local database from the repo's migrations. Refuses anything that is not localhost.
set -euo pipefail
cd "$(dirname "$0")/../.."
HOST="${DEV_PGHOST:-/tmp}"; PORT="${DEV_PGPORT:-5439}"; DB="${DEV_PGDATABASE:-vardren_dev}"
case "$HOST" in /*|localhost|127.0.0.1) ;; *) echo "Refusing: dev database must be local." >&2; exit 1;; esac
q() { psql -h "$HOST" -p "$PORT" -U postgres "$@"; }
q -d postgres -qc "drop database if exists $DB with (force)" -c "create database $DB"
q -d "$DB" -q -v ON_ERROR_STOP=1 -f scripts/dev-db/00-supabase-shim.sql
for f in supabase/migrations/*.sql; do
  sed 's/create extension if not exists pg_cron with schema pg_catalog;//I' "$f" | q -d "$DB" -q -v ON_ERROR_STOP=1 -f - >/dev/null 2>/tmp/mig.err || { echo "FAILED: $f" >&2; head -5 /tmp/mig.err >&2; exit 1; }
done
q -d "$DB" -q -v ON_ERROR_STOP=1 -f scripts/dev-db/after-migrate.sql
echo "migrations applied to $DB"
