#!/usr/bin/env bash
# Run as an unprivileged user with a verified catalogue checkout.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
upstream=$(realpath "${1:?catalogue checkout}")
pg=$(realpath "${2:?PostgreSQL 17 bin directory}")
unset PGHOSTADDR PGDATABASE PGSERVICE PGSERVICEFILE PGOPTIONS PGPASSWORD PGDATA
export PGHOST=127.0.0.1 PGPORT=55438 PGUSER=postgres PGTZ=UTC LC_ALL=C
mkdir -p inputs
cp "$upstream/catalogue-latest.json" inputs/release.json
python3 -B scripts/prepare-exports.py
archive=$(node -p "require('./inputs/release.json').archive")
reference=$(node -p "require('./inputs/release.json').fingerprints")
sha=$(node -p "require('./inputs/release.json').sha256")
printf '%s  %s\n' "$sha" "$upstream/$archive" | sha256sum -c
"$pg/pg_restore" --version | grep ' 17\.'
scratch=$(mktemp -d "$PWD/inputs/replay-XXXXXX")
secret=$(od -An -N32 -tx1 /dev/urandom | tr -d ' \n')
"$pg/initdb" -D "$scratch/data" -U postgres --locale=C.utf8 --auth=scram-sha-256 --pwfile=/dev/stdin <<< "$secret" > "$scratch/init.log"
"$pg/pg_ctl" -D "$scratch/data" -l "$scratch/server.log" -o "-h 127.0.0.1 -k '' -p $PGPORT -c jit=off" -w start
trap '"$pg/pg_ctl" -D "$scratch/data" -m fast -w stop' EXIT
export PGPASSWORD="$secret"
"$pg/createdb" -T template0 catalogue
"$pg/pg_restore" -1 --no-owner --no-acl -d catalogue "$upstream/$archive"
sql() { "$pg/psql" -XqAt -v ON_ERROR_STOP=1 -d catalogue "$@"; }
sql -f "$upstream/sql/diagnostics/reviewed_catalogue_fingerprints.sql" > "$scratch/actual.txt"
cmp "$upstream/$reference" "$scratch/actual.txt"
sql -f inputs/export.dynamic.sql > "$scratch/catalogue.json"
sql -f inputs/export-graph.dynamic.sql > "$scratch/graph.json"
sql -f scripts/closure.sql > "$scratch/sql-closure.json"
cp "$scratch/catalogue.json" "$scratch/graph.json" client/
cp "$scratch/sql-closure.json" inputs/
cp "$scratch/actual.txt" inputs/catalogue.fingerprints.txt
cp inputs/release.json inputs/catalogue-latest.json
sha256sum client/catalogue.json client/graph.json
