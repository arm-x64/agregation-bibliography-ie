#!/usr/bin/env bash
# Run a Site check and append the command and its output to this task's development log.
set -euo pipefail
{
    printf '\n### %s UTC · development · catalogue 324 et étape 325 · f56fb6f\n\n```\n' "$(date -u '+%F %T')"
    printf '$ '
    printf '%q' "$1"
    if (( $# > 1 )); then printf ' %q' "${@:2}"; fi
    printf '\n'
    result=0
    "$@" || result=$?
    if [[ $result == 0 ]]; then echo "SUCCESS"; else echo "FAILURE ($result)"; fi
    echo '```'
    exit "$result"
} 2>&1 | tee -a logs/metadata/explorer-auth.md
