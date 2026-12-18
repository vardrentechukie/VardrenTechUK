#!/usr/bin/env bash
# Development only. Rebuilds the local database from the repo's migrations, restarts PostgREST and the app, then seeds synthetic data.
set -euo pipefail
cd "$(dirname "$0")/../.."
pkill -f "next dev" || true; pkill -f "/postgrest " || true; pkill -f dev-db/gateway || true; sleep 1
scripts/dev-db/migrate.sh
(nohup "${POSTGREST_BIN:-/opt/postgrest/postgrest}" "${POSTGREST_CONF:-/tmp/pgrst.conf}" >/tmp/pgrst.log 2>&1 &)
(nohup node scripts/dev-db/gateway.mjs >/tmp/gateway.log 2>&1 &)
(nohup npx next dev -p 3055 >/tmp/dev.log 2>&1 &)
for i in $(seq 1 60); do curl -fs localhost:3055/api/health >/dev/null && break; sleep 1; done
curl -s localhost:3055/api/auth/ok >/dev/null || true
node scripts/dev-db/seed.mjs
