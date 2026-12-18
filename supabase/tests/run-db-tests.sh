#!/usr/bin/env bash
# Applies every migration to a throwaway Postgres 15 container and runs the
# database functional tests (RLS, RPCs, triggers). Requires Docker.
#   bash supabase/tests/run-db-tests.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
MIG="$HERE/../migrations"
NAME=cse-placement-db-test

docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test postgres:15-alpine >/dev/null
trap 'docker rm -f "$NAME" >/dev/null 2>&1 || true' EXIT
until docker exec "$NAME" pg_isready -U postgres >/dev/null 2>&1; do sleep 1; done
sleep 1

psql_in() { docker exec -i "$NAME" psql -U postgres -v ON_ERROR_STOP=1 -q "$@"; }

for f in "$HERE/supabase_shim.sql" "$MIG"/002_*.sql "$MIG"/003_*.sql "$MIG"/004_*.sql \
         "$MIG"/005_*.sql "$MIG"/006_*.sql "$MIG"/007_performance_optimizations.sql \
         "$MIG"/007_unique_company_names.sql "$MIG"/008_*.sql "$MIG"/009_*.sql "$MIG"/010_*.sql "$MIG"/011_*.sql; do
  echo "applying $(basename "$f")"
  psql_in < "$f" >/dev/null 2>&1 || { psql_in < "$f" 2>&1 | grep -v NOTICE | tail -5; exit 1; }
done

psql_in < "$HERE/functional_test.sql" 2>&1 | grep -E "PASS|FAIL|ERROR|ALL DATABASE"
