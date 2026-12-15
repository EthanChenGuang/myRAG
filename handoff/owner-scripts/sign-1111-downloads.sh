#!/usr/bin/env bash
# Creates five signed DOWNLOAD URLs (valid 24 h) for plan 11-11, bucket eval-artifacts,
# project myrag-finance (muqcvcufvtfwhmrhqdjc). Read-only: nothing is written.
# Run on your own computer. Paste the FINANCE service_role key when asked (not shown, not saved).
set -euo pipefail
BASE="https://muqcvcufvtfwhmrhqdjc.supabase.co/storage/v1"
read -rsp "myrag-finance service_role key: " KEY; echo
for P in golden/11-06/dev/golden-v1.dev.jsonl \
         site/11-04/priv-11-04-20261204T230930Z.tar.gz \
         exp/11-07/results-11-07.tar.gz \
         finance-corpus/2026-12-05/carry/corpus-carry.tar.gz \
         finance-corpus/2026-12-05/SHA256SUMS; do
  R=$(curl -sS -X POST "$BASE/object/sign/eval-artifacts/$P" \
        -H "Authorization: Bearer $KEY" -H "apikey: $KEY" -H "Content-Type: application/json" \
        -d '{"expiresIn":86400}')
  U=$(printf '%s' "$R" | sed -n 's/.*"signedURL":"\([^"]*\)".*/\1/p')
  if [ -z "$U" ]; then echo "FAILED for $P: $R" >&2; exit 1; fi
  echo "$P"
  echo "$BASE$U"
  echo
done
unset KEY
