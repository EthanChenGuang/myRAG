#!/usr/bin/env bash
# Builds the schema (shim, single-tenant setup, migrations in order) in a native PG16 database.
# usage: PGPORT=5544 lexical-scale-setup.sh <db>   (run from repo root, as a role that can create roles/extensions)
set -euo pipefail
DB=${1:-bench}
P="psql -X -q -v ON_ERROR_STOP=1 -U postgres -h /var/run/postgresql -d $DB"
$P -c 'CREATE EXTENSION IF NOT EXISTS vector; CREATE EXTENSION IF NOT EXISTS pg_trgm;'
$P -f scripts/rag/bench/lexical-scale-shim.sql
$P -f supabase/single-tenant-setup.sql
node -e '
const fs=require("fs");const m=/^(\d{4}_[a-z0-9_]+)(?:\.(single-tenant|multi-tenant))?\.sql$/;const d="supabase/migrations";const e=[];
for(const n of fs.readdirSync(d)){const x=m.exec(n);if(!x)continue;if(x[2]&&x[2]!=="single-tenant")continue;e.push([x[1],x[2]?1:0,d+"/"+n]);}
e.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]);console.log(e.map(x=>x[2]).join("\n"))' | while read -r f; do
  $P -f "$f" >/dev/null 2>/tmp/mig.err || { echo "FAIL $f"; head -3 /tmp/mig.err; exit 1; }
done
echo schema-ok
