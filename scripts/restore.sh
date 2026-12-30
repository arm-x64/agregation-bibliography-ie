#!/usr/bin/env bash
set -euo pipefail
export LD_LIBRARY_PATH="${PG_LIB:?}"
pg="${PG_BIN:?}"
echo 'e198b803878417fe62ea8c7fc3b206d59ff8adb8ea4ff663ffb9a9ed88171453  inputs/catalogue.dump' | sha256sum -c
"$pg/pg_restore" -f inputs/catalogue.sql --no-owner --no-acl inputs/catalogue.dump
