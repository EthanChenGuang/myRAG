#!/bin/bash
# usage: evalq.sh <sqlfile> [migration_name]; EVAL only, project ref is fixed.
set -euo pipefail
REF=fsgaeysipkukqoocgzbx
f="$1"; name="${2:-}"
if [ -n "$name" ]; then
  body=$(python3 -c 'import json,sys;q=open(sys.argv[1]).read().rstrip("\n");print(json.dumps({"query":q,"name":sys.argv[2]}))' "$f" "$name")
  url="https://api.supabase.com/v1/projects/$REF/database/migrations"
else
  body=$(python3 -c 'import json,sys;print(json.dumps({"query":open(sys.argv[1]).read(),"read_only":False}))' "$f")
  url="https://api.supabase.com/v1/projects/$REF/database/query"
fi
curl -sS -X POST "$url" -H "Authorization: Bearer proxy-injected" -H "Content-Type: application/json" --data-binary "$body" -w '\nHTTP %{http_code}\n'
