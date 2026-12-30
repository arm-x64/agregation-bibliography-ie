#!/usr/bin/env bash
# Run only against the verified upstream snapshot in inputs/. No external DB is used.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
python3 -B inputs/scripts/review/roadmap_differential_equations.py
export LD_LIBRARY_PATH="${PG_LIB:-${LD_LIBRARY_PATH:-}}"
pg="${PG_BIN:?PostgreSQL 17 tools required}"
unset PGHOSTADDR PGDATABASE PGSERVICE PGSERVICEFILE PGOPTIONS PGPASSWORD PGDATA
export PGHOST=127.0.0.1 PGPORT="${CHECK_PORT:-55438}" PGUSER=postgres PGTZ=UTC LC_ALL=C
expected=e198b803878417fe62ea8c7fc3b206d59ff8adb8ea4ff663ffb9a9ed88171453
grep -q "^$expected " inputs/dump/agregation-enriched-2310-324.dump.sha256
printf "%s  inputs/catalogue.dump\n" "$expected" | sha256sum -c
"$pg/pg_restore" --version
scratch=$(mktemp -d "$PWD/inputs/replay-XXXXXX")
secret=$(od -An -N32 -tx1 /dev/urandom | tr -d ' \n')
"$pg/initdb" -D "$scratch/data" -U postgres --locale=C.utf8 --auth=scram-sha-256 --pwfile=/dev/stdin <<< "$secret" > "$scratch/init.log"
"$pg/pg_ctl" -D "$scratch/data" -l "$scratch/server.log" -o "-h 127.0.0.1 -k '' -p $PGPORT -c jit=off" -w start
trap '"$pg/pg_ctl" -D "$scratch/data" -m fast -w stop' EXIT
export PGPASSWORD="$secret"
"$pg/createdb" -T template0 catalogue
"$pg/pg_restore" -1 --no-owner --no-acl -d catalogue inputs/catalogue.dump
sql() { "$pg/psql" -XqAt -v ON_ERROR_STOP=1 -d catalogue "$@"; }
fp=inputs/sql/diagnostics/reviewed_catalogue_fingerprints.sql
ref=inputs/dump/agregation-enriched-2310-324.fingerprints.txt
sql -f inputs/sql/diagnostics/verify_324_catalogue.sql
sql -f inputs/scripts/tests/324_dependency_cycles.sql | grep -Fx '53|5'
sql -f "$fp" | cmp "$ref" -
sql -f scripts/export.sql > "$scratch/catalogue.json"
cmp client/catalogue.json "$scratch/catalogue.json"
echo 'Verified 324 JSON and 23 database fingerprints'
sql -f inputs/sql/data/325_differential_equations_preview.sql | sort > "$scratch/preview.txt"
sql -f "$fp" | cmp "$ref" -
sql -f inputs/sql/data/325_differential_equations.sql | sort | tee "$scratch/applied.txt" | cmp "$scratch/preview.txt" -
sql -f inputs/scripts/tests/325_dependency_cycles.sql | grep -Fx '68|6'
sql -f inputs/sql/10_validate_database.sql | tee "$scratch/validation.txt"
grep -Fx '2310|24|8|2288|3082|0' "$scratch/validation.txt"
sql -f "$fp" > "$scratch/after.txt"
grep -v '^dependency|' "$ref" > "$scratch/protected.txt"
test "$(wc -l < "$scratch/protected.txt")" -eq 22
grep -v '^dependency|' "$scratch/after.txt" | cmp "$scratch/protected.txt" -
grep -Fx 'dependency|24|92d447d70342d5400669474584950183' "$scratch/after.txt"
sql -f scripts/closure.sql > "$scratch/closure.json"
sql -f scripts/export-graph.sql > "$scratch/graph.json"
sql -f inputs/sql/data/325_differential_equations_undo.sql
sql -f "$fp" | cmp "$ref" -
echo "All 22 protected fingerprints match. Undo returns exactly to 324."
cp "$scratch/closure.json" inputs/sql-closure.json
cp "$scratch/graph.json" client/graph.json
sha256sum client/catalogue.json client/graph.json
