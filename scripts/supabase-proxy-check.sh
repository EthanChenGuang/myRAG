#!/usr/bin/env bash
# Preflight for signed-in runs against a deployed site. Sends a password grant for an invented account with a dummy
# apikey and a browser User-Agent/Origin to the site's Supabase host. "Forbidden use of secret API key in browser"
# means this container's egress proxy injects a secret key for that host: every browser sign-in will be refused
# (environment, not an app defect). Prints the outcome only; never a key.
# Usage: supabase-proxy-check.sh <project-ref>
set -euo pipefail
ref="${1:?project ref}"
out=$(curl -s -X POST "https://${ref}.supabase.co/auth/v1/token?grant_type=password" -H 'apikey: dummy' \
  -H 'content-type: application/json' -H 'origin: https://example.invalid' \
  -H 'user-agent: Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36' \
  -d '{"email":"nobody@example.invalid","password":"not-a-password"}')
if grep -q 'Forbidden use of secret API key' <<<"$out"; then echo "BLOCKED ${ref}: proxy injects a secret key; browser sign-in impossible from this environment"; exit 3; fi
if grep -qi 'invalid' <<<"$out"; then echo "OK ${ref}: dummy key reached the gateway unchanged (invalid credentials/key)"; exit 0; fi
echo "UNKNOWN ${ref}: $(head -c 80 <<<"$out")"; exit 4
