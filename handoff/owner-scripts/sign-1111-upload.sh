#!/usr/bin/env bash
# Owner runs this on their own computer when the 11-11 session asks (stop1, stop2 or end).
# Prints one signed UPLOAD URL (valid 2 h, create only) for finance eval-artifacts.
# Usage: bash sign-1111-upload.sh stop1|stop2|end
set -euo pipefail
case "${1:-}" in stop1|stop2|end) ;; *) echo "usage: $0 stop1|stop2|end" >&2; exit 2;; esac
BASE="https://muqcvcufvtfwhmrhqdjc.supabase.co/storage/v1"
P="site-ladder/11-11/priv-11-11-$1.tar.gz"
read -rsp "finance service_role key (not stored): " KEY; echo
R=$(curl -sS -X POST "$BASE/object/upload/sign/eval-artifacts/$P" \
  -H "Authorization: Bearer $KEY" -H "apikey: $KEY" -H "Content-Type: application/json" -d '{}')
unset KEY
U=$(printf '%s' "$R" | sed -n 's/.*"url":"\([^"]*\)".*/\1/p')
if [ -z "$U" ]; then echo "error: $R" >&2; exit 1; fi
echo "Paste into the 11-11 session:"
echo "$P -> https://muqcvcufvtfwhmrhqdjc.supabase.co/storage/v1$U"
