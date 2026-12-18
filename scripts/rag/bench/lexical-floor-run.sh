#!/usr/bin/env bash
# Plan 04-57 bench (registration lexical-floor-gate.json): one cell at a time. Per cell: build from lsx_tmpl (full migration set of the
# execution base), statistics for every tenant, prep (arm P assertion, 1060 file applied, prosrc md5 before/after, N), B0, the H sweep
# per work_mem segment (resumable), the profile (S1, S3), drop. Local PG16 only; run from the repo root; PGPORT default 5544.
# usage: lexical-floor-run.sh <s1|s3|s10|b3|c3> <build|prep|b0|sweep|profile|drop|all> [work_mem]
set -uo pipefail
export PGPORT=${PGPORT:-5544}
B="bash scripts/rag/bench/lexical-scale-bench.sh"
C="/usr/bin/python3.12 scripts/rag/bench/lexical-scale-cell.py floor"
PR="/usr/bin/python3.12 scripts/rag/bench/lexical-floor-profile.py"
P() { psql -X -q -v ON_ERROR_STOP=1 -p "$PGPORT" -U postgres -h /var/run/postgresql -d "$@"; }
stats() { local db=$1 t=$2 j
  for j in $(seq 1 $((t - 1))); do
    k="o:$(printf %08d "$j")-0000-4000-a000-000000000000"
    P "$db" -c "SET statement_timeout = 0" -c "SELECT public.rag_lexstats_enable('$k')" -c "SELECT public.rag_lexstats_rebuild('$k')" >/dev/null
  done
  P "$db" -tAc "SELECT string_agg(status, ',' ORDER BY tenant_key) FROM public.rag_lexical_stats_state"; }
case $1 in
  s1) db=lfl_s1 id=S1 scale=1 rows=45000 t=1 rot=0 pp=1 ;;
  s3) db=lfl_s3 id=S3 scale=3 rows=135000 t=1 rot=0 pp=1 ;;
  s10) db=lfl_s10 id=S10 scale=10 rows=450000 t=1 rot=0 pp=1 ;;
  b3) db=lfl_b3 id=B3 scale=3 rows=135000 t=2 rot=0 pp=1 ;;
  c3) db=lfl_c3 id=C3 scale=3 rows=135000 t=10 rot=1 pp=5 ;;
  *) sed -n 2,5p "$0"; exit 2 ;;
esac
do_step() {
  echo "=== $id $1 $(date -u +%FT%TZ)"
  case $1 in
    build) $B mt-build "$db" "$rows" "$t" "$rot" "$pp" && stats "$db" "$t" ;;
    prep) $C "$db" "$id" "$scale" prep ;;
    b0) $C "$db" "$id" "$scale" b0 ;;
    sweep) $C "$db" "$id" "$scale" sweep "${2:-}" ;;
    profile) $PR "$db" "$id" "${2:-50000}" ;;
    drop) P postgres -c "DROP DATABASE IF EXISTS $db" ;;
  esac
}
if [ "$2" = all ]; then for s in build prep b0 sweep; do do_step $s; done; else do_step "$2" "${3:-}"; fi
