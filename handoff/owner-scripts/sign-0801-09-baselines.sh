#!/usr/bin/env bash
# Creates two create-only signed upload URLs (valid ~2 h) for the 08.1-09 baselines
# in bucket eval-artifacts of project myrag-medical (fsgaeysipkukqoocgzbx).
# Run on your own computer. Paste the medical service_role key when asked (not shown, not saved).
set -euo pipefail
BASE="https://fsgaeysipkukqoocgzbx.supabase.co/storage/v1"
read -rsp "myrag-medical service_role key: " KEY; echo
for P in medical/phase-08.1/baselines/ref-a.json medical/phase-08.1/baselines/ref-b.json; do
  R=$(curl -sS -X POST "$BASE/object/upload/sign/eval-artifacts/$P" \
        -H "Authorization: Bearer $KEY" -H "apikey: $KEY" -H "Content-Type: application/json" -d '{}')
  U=$(printf '%s' "$R" | sed -n 's/.*"url":"\([^"]*\)".*/\1/p')
  if [ -z "$U" ]; then echo "FAILED for $P: $R" >&2; exit 1; fi
  echo "$P"
  echo "$BASE$U"
  echo
done
unset KEY
