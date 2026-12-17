#!/usr/bin/env bash
# Plan 04-56 bench (registration lexical-term-order-gate.json): per cell, build from lsx_tmpl (built without 1059:
# MODE=multi-tenant SKIP_MIGRATIONS=1059 lexical-scale-setup.sh lsx_tmpl), statistics for every tenant, the HEAD arm, apply 1059, the P/T/U
# arms, the F arm (S3, B3), drop the cell database. One process at a time; local PG16 only. Run from the repo root; PGPORT default 5544.
# Arguments: the steps to run (s1 s3 b3 c3 s5 c5), default s1 s3 b3 c3.
set -uo pipefail
export PGPORT=${PGPORT:-5544}
B="bash scripts/rag/bench/lexical-scale-bench.sh"
C="/usr/bin/python3.12 scripts/rag/bench/lexical-scale-cell.py term-order"
P() { psql -X -q -v ON_ERROR_STOP=1 -p "$PGPORT" -U postgres -h /var/run/postgresql -d "$@"; }
stats() { local db=$1 t=$2 j
  for j in $(seq 1 $((t - 1))); do
    k="o:$(printf %08d "$j")-0000-4000-a000-000000000000"
    P "$db" -c "SET statement_timeout = 0" -c "SELECT public.rag_lexstats_enable('$k')" -c "SELECT public.rag_lexstats_rebuild('$k')" >/dev/null
  done
  P "$db" -tAc "SELECT string_agg(status, ',' ORDER BY tenant_key) FROM public.rag_lexical_stats_state"; }
cell() { local db=$1 id=$2 scale=$3 rows=$4 t=$5 rot=$6 pp=$7 fb=$8
  echo "=== $id $(date -u +%FT%TZ)"
  $B mt-build "$db" "$rows" "$t" "$rot" "$pp"
  stats "$db" "$t"
  $C "$db" "$id" "$scale" head
  P "$db" -f supabase/migrations/1059_lexical_gather_term_order.sql >/dev/null
  P "$db" -tAc "SELECT count(*) FROM pg_proc WHERE proname = 'hybrid_search_chunks' AND strpos(prosrc, 'lexical-gather-term-order') > 0"
  $C "$db" "$id" "$scale" arms
  [ "$fb" = 1 ] && $C "$db" "$id" "$scale" fallback
  P postgres -c "DROP DATABASE IF EXISTS $db"
}
step() {
  case $1 in
  s1) cell lto_s1 S1 1 45000 1 0 1 0 ;;
  s3) cell lto_s3 S3 3 135000 1 0 1 1 ;;
  b3) cell lto_b3 B3 3 135000 2 0 1 1 ;;
  c3) cell lto_c3 C3 3 135000 10 1 5 0 ;;
  s5) cell lto_s5 S5 5 225000 1 0 1 0 ;;
  c5) cell lto_c5 C5 5 225000 10 1 5 0 ;;
  esac
}
if [ $# -gt 0 ]; then for s in "$@"; do step "$s"; done; else for s in s1 s3 b3 c3; do step "$s"; done; fi
echo "=== all done $(date -u +%FT%TZ)"
