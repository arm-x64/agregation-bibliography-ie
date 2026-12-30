#!/usr/bin/env bash
# Run from the Site root against a scratch copy of the upstream files in inputs/.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
export LD_LIBRARY_PATH="${PG_LIB:-${LD_LIBRARY_PATH:-}}"
pg="${PG_BIN:?PostgreSQL 17 tools required}"
unset PGHOSTADDR PGDATABASE PGSERVICE PGSERVICEFILE PGOPTIONS PGPASSWORD PGDATA
export PGHOST=127.0.0.1 PGPORT="${CHECK_PORT:-55438}" PGUSER=postgres PGTZ=UTC LC_ALL=C
expected=e198b803878417fe62ea8c7fc3b206d59ff8adb8ea4ff663ffb9a9ed88171453
printf "%s  inputs/catalogue.dump\n" "$expected" | sha256sum -c
"$pg/pg_restore" --version
scratch=$(mktemp -d "$PWD/inputs/check-XXXXXX")
secret=$(od -An -N32 -tx1 /dev/urandom | tr -d ' \n')
"$pg/initdb" -D "$scratch/data" -U postgres --locale=C.utf8 --auth=scram-sha-256 --pwfile=/dev/stdin <<< "$secret" > "$scratch/init.log"
"$pg/pg_ctl" -D "$scratch/data" -l "$scratch/server.log" -o "-h 127.0.0.1 -k '' -p $PGPORT -c jit=off" -w start
trap '"$pg/pg_ctl" -D "$scratch/data" -m fast -w stop' EXIT
export PGPASSWORD="$secret"
"$pg/createdb" -T template0 catalogue
"$pg/pg_restore" -1 --no-owner --no-acl -d catalogue inputs/catalogue.dump
psql=("$pg/psql" -XqAt -v ON_ERROR_STOP=1 -d catalogue)
"${psql[@]}" -f inputs/sql/diagnostics/verify_324_catalogue.sql
"${psql[@]}" -f inputs/sql/10_validate_database.sql | tee "$scratch/validation.txt"
test "$(wc -l < "$scratch/validation.txt")" -eq 4
grep -qx '2310|22|8|2288|3082|0' "$scratch/validation.txt"
"${psql[@]}" -f inputs/sql/diagnostics/reviewed_catalogue_fingerprints.sql > "$scratch/fingerprints.txt"
cmp inputs/dump/agregation-enriched-2310-324.fingerprints.txt "$scratch/fingerprints.txt"
echo "Matched all $(wc -l < "$scratch/fingerprints.txt") PostgreSQL fingerprints"
"${psql[@]}" -f scripts/export.sql > "$scratch/catalogue.json"
cmp client/catalogue.json "$scratch/catalogue.json"
echo 'Verified byte-for-byte match with client/catalogue.json'
"${psql[@]}" -f scripts/closure.sql > inputs/324-sql-closure.json
sha256sum client/catalogue.json
