#!/usr/bin/env bash
# loadbatch <from> <to>: batches of 25,000 chunks, one psql per batch (called by lexical-scale-bench.sh load through xargs)
set -euo pipefail
s=$1; b=$2
while [ "$s" -lt "$b" ]; do
  e=$(( s + 25000 )); [ "$e" -gt "$b" ] && e=$b
  psql -X -q -v ON_ERROR_STOP=1 -v a="$s" -v b="$e" -p "${PGPORT:-5544}" -U postgres -h /var/run/postgresql -d "${PGDB:-bench}" -f "$(dirname "$0")/lexical-scale-load.sql"
  s=$e
done
