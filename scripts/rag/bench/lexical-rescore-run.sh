#!/usr/bin/env bash
# Plan 04-62 bench (registration lexical-rescore-gate.json): one cell at a time. Per cell: build from lsx_tmpl (HEAD template,
# SKIP_MIGRATIONS=1063), statistics for every tenant, prep (arm assertions, row shape, Sigma hits), head (HEAD calls before 1063), apply
# (catalog snapshot, the committed 1063 applied, snapshot, pins, settings probe), sweep (OFF/ON alternated per rep, resumable), profile
# (S1, S3: OFF and ON at H 10000, arm asserted in the profile session), drop. Local PG16 only; run from the repo root; PGPORT default 5544.
# usage: lexical-rescore-run.sh <s1|s3|b3|c3> <build|prep|head|apply|sweep|profile|drop|all>
set -uo pipefail
export PGPORT=${PGPORT:-5544}
B="bash scripts/rag/bench/lexical-scale-bench.sh"
C="/usr/bin/python3.12 scripts/rag/bench/lexical-scale-cell.py rescore"
PR="/usr/bin/python3.12 scripts/rag/bench/lexical-floor-profile.py"
P() { psql -X -q -v ON_ERROR_STOP=1 -p "$PGPORT" -U postgres -h /var/run/postgresql -d "$@"; }
stats() { local db=$1 t=$2 j
  for j in $(seq 1 $((t - 1))); do
    k="o:$(printf %08d "$j")-0000-4000-a000-000000000000"
    P "$db" -c "SET statement_timeout = 0" -c "SELECT public.rag_lexstats_enable('$k')" -c "SELECT public.rag_lexstats_rebuild('$k')" >/dev/null
  done
  P "$db" -tAc "SELECT string_agg(status, ',' ORDER BY tenant_key) FROM public.rag_lexical_stats_state"; }
case ${1:-} in
  s1) db=lrs_s1 id=S1 scale=1 rows=45000 t=1 rot=0 pp=1 ;;
  s3) db=lrs_s3 id=S3 scale=3 rows=135000 t=1 rot=0 pp=1 ;;
  b3) db=lrs_b3 id=B3 scale=3 rows=135000 t=2 rot=0 pp=1 ;;
  c3) db=lrs_c3 id=C3 scale=3 rows=135000 t=10 rot=1 pp=5 ;;
  *) sed -n 2,6p "$0"; exit 2 ;;
esac
do_step() {
  echo "=== $id $1 $(date -u +%FT%TZ)"
  case $1 in
    build) $B mt-build "$db" "$rows" "$t" "$rot" "$pp" && stats "$db" "$t" ;;
    prep|head|apply|sweep) $C "$db" "$id" "$scale" "$1" ;;
    profile) for arm in off on; do
        FLOOR_TAG="rescore-$arm" RESCORE_ARM="$arm" PGOPTIONS="-c rag.lexical_rescore_match=$arm" $PR "$db" "$id" 10000 || return $?
      done ;;
    drop) P postgres -c "DROP DATABASE IF EXISTS $db" ;;
  esac
}
if [ "${2:-}" = all ]; then
  steps="build prep head apply sweep"; case $id in S1|S3) steps="$steps profile" ;; esac
  for s in $steps drop; do do_step $s || { echo "=== $id $s failed (exit $?)"; exit 1; }; done
else do_step "${2:-}"; fi
