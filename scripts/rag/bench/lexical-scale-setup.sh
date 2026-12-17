#!/usr/bin/env bash
# Builds the schema (shim, single-tenant setup, migrations in order) in a native PG16 database.
# pgvector from apt is 0.6.0 (no halfvec): the setup and migrations are copied to a scratch dir with halfvec rewritten to vector (HALFVEC_STUB=1).
# usage: PGPORT=5544 [MODE=multi-tenant] lexical-scale-setup.sh <db>   (run from repo root, as a role that can create roles/extensions)
# MODE (default single-tenant) picks the setup file and the mode files of the migrations (scale gate plan, multi-tenant cells).
# SKIP_MIGRATIONS (space-separated four-digit numbers, default none) leaves those migrations out (plan 04-56: the template without 1059).
set -euo pipefail
DB=${1:-bench}; MODE=${MODE:-single-tenant}
P="psql -X -q -v ON_ERROR_STOP=1 -p ${PGPORT:-5544} -U postgres -h /var/run/postgresql -d $DB"
W=${WORK:-/var/tmp/lexbench-sql}
rm -rf "$W"; mkdir -p "$W/supabase/migrations"
cp "supabase/$MODE-setup.sql" "$W/supabase/"; cp supabase/migrations/*.sql "$W/supabase/migrations/"
for n in ${SKIP_MIGRATIONS:-}; do rm -f "$W/supabase/migrations/${n}"_*.sql; done
sed -i 's/halfvec_cosine_ops/vector_cosine_ops/g; s/halfvec/vector/g' "$W/supabase/$MODE-setup.sql" "$W"/supabase/migrations/*.sql
perl -0pi -e 's/USING hnsw \(\((\w+)::(?:public\.)?vector\(2048\)\) (?:public\.)?vector_cosine_ops\) WITH \([^)]*\)/USING btree (profile_id)/g' "$W/supabase/$MODE-setup.sql" "$W"/supabase/migrations/*.sql
$P -c 'CREATE EXTENSION IF NOT EXISTS vector; CREATE EXTENSION IF NOT EXISTS pg_trgm;'
$P -f scripts/rag/bench/lexical-scale-shim.sql
$P -f "$W/supabase/$MODE-setup.sql"
node -e '
const fs=require("fs");const m=/^(\d{4}_[a-z0-9_]+)(?:\.(single-tenant|multi-tenant))?\.sql$/;const d=process.argv[1]+"/supabase/migrations";const e=[];
for(const n of fs.readdirSync(d)){const x=m.exec(n);if(!x)continue;if(x[2]&&x[2]!==process.argv[2])continue;e.push([x[1],x[2]?1:0,d+"/"+n]);}
e.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]);console.log(e.map(x=>x[2]).join("\n"))' "$W" "$MODE" | while read -r f; do
  $P -f "$f" >/dev/null 2>"$W/mig.err" || { echo "FAIL $f"; head -3 "$W/mig.err"; exit 1; }
done
echo schema-ok
