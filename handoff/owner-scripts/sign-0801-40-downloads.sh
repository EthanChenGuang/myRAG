#!/usr/bin/env bash
# Creates four signed DOWNLOAD URLs (valid 24 h) for 08.1-40, bucket eval-artifacts,
# project myrag-medical (fsgaeysipkukqoocgzbx). Read-only: nothing is written.
# Run on your own computer. Paste the MEDICAL service_role key when asked (not shown, not saved).
set -euo pipefail
BASE="https://fsgaeysipkukqoocgzbx.supabase.co/storage/v1"
read -rsp "myrag-medical service_role key: " KEY; echo
for P in medical/phase-08.1/golden/golden-v1.jsonl \
         medical/phase-08.1/golden/golden-v1.goldenitem.jsonl \
         medical/phase-08.1/baselines/ref-a.json \
         medical/phase-08.1/baselines/ref-b.json; do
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
