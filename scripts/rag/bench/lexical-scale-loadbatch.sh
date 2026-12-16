#!/usr/bin/env bash
# loadbatch <from> <to>: batches of 25,000 chunks, one psql per batch (called by lexical-scale-bench.sh load through xargs)
set -euo pipefail
s=$1; b=$2
SQL="$(dirname "$0")/lexical-scale-load.sql"; EXTRA=()
# Scale gate plan: MT_KIND (live, old, variant) loads through lexical-scale-mt-load.sql with MT_T tenants and MT_ROT marker rotation.
if [ -n "${MT_KIND:-}" ]; then
  SQL="$(dirname "$0")/lexical-scale-mt-load.sql"; EXTRA=(-v kind="$MT_KIND" -v T="${MT_T:-1}" -v rot="${MT_ROT:-0}")
fi
# Plan 08.1-34: LETTERS=1 maps every digit of the generated tokens one-to-one to a letter (0-9 to a-j), so the tokens are letters only
# (the common-term cutoff never drops a token with a digit); df shares and lengths are unchanged.
if [ "${LETTERS:-0}" = 1 ]; then
  L=$(mktemp); sed "s/b.body || m.marks/translate(b.body || m.marks, '0123456789', 'abcdefghij')/" "$SQL" > "$L"; SQL=$L
fi
while [ "$s" -lt "$b" ]; do
  e=$(( s + 25000 )); [ "$e" -gt "$b" ] && e=$b
  psql -X -q -v ON_ERROR_STOP=1 -v a="$s" -v b="$e" "${EXTRA[@]}" -p "${PGPORT:-5544}" -U postgres -h /var/run/postgresql -d "${PGDB:-bench}" -f "$SQL"
  s=$e
done
