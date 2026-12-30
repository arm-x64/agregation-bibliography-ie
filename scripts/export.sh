#!/usr/bin/env bash
set -euo pipefail
export LD_LIBRARY_PATH="${PG_LIB:?}"
pg="${PG_BIN:?}"
echo 'e198b803878417fe62ea8c7fc3b206d59ff8adb8ea4ff663ffb9a9ed88171453  inputs/catalogue.dump' | sha256sum -c
scratch=$(mktemp -d "$PWD/inputs/pg.XXXXXX")
"$pg/initdb" -D "$scratch/data" --locale=C.utf8 --auth=trust > "$scratch/init.log"
"$pg/pg_ctl" -D "$scratch/data" -l "$scratch/server.log" -o "-h 127.0.0.1 -k '' -p 55439" -w start
trap '"$pg/pg_ctl" -D "$scratch/data" -m fast -w stop' EXIT
export PGHOST=127.0.0.1 PGPORT=55439
"$pg/createdb" -T template0 catalogue
"$pg/pg_restore" -1 --no-owner --no-acl -d catalogue inputs/catalogue.dump
"$pg/psql" -XAt -v ON_ERROR_STOP=1 -d catalogue -f scripts/export.sql > client/catalogue.json
