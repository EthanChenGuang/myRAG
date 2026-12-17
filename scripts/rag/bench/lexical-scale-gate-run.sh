#!/usr/bin/env bash
# Scale gate plan, section 2: every registered cell (lexical-scale-gate-cells.json) in order, one process at a time, each cell database
# dropped after its runs (disk). Gated run first, then its B0 companion. Run from the repo root; PGPORT default 5544. Optional: the first
# argument names one step (s1 s3 b3 c3 s5 c5 s10 b10) to run alone.
set -uo pipefail
export PGPORT=${PGPORT:-5544}
B="bash scripts/rag/bench/lexical-scale-bench.sh"
drop() { psql -X -q -p "$PGPORT" -U postgres -h /var/run/postgresql -d postgres -c "DROP DATABASE IF EXISTS $1"; }
pair() { $B cell "$1" "$2" "$3" "$4" B1 "$5" gated; $B cell "$1" "$2" "$3" "$4" B0 "$5" companion; }
step() {
  echo "=== $1 $(date -u +%FT%TZ)"
  case $1 in
  s1)  [ "${REUSE_S1:-0}" = 1 ] || $B mt-build lsx_s1 45000 1 0 1; pair lsx_s1 S1 1 I1 0; drop lsx_s1 ;;
  s3)  $B mt-build lsx_s3 135000 1 0 1; pair lsx_s3 S3 3 I1 0
       $B mt-label lsx_s3 on; pair lsx_s3 E3 3 I1 1; $B mt-label lsx_s3 off
       $B mt-old lsx_s3 135000; pair lsx_s3 D3 3 I1 0; drop lsx_s3 ;;
  b3)  $B mt-build lsx_b3 135000 2 0 1; pair lsx_b3 B3 3 I1 0; $B mt-index lsx_b3 I0; pair lsx_b3 A3 3 I0 0; drop lsx_b3 ;;
  c3)  $B mt-build lsx_c3 135000 10 1 5; pair lsx_c3 C3 3 I1 0; drop lsx_c3 ;;
  s5)  $B mt-build lsx_s5 225000 1 0 1; pair lsx_s5 S5 5 I1 0; drop lsx_s5 ;;
  c5)  $B mt-build lsx_c5 225000 10 1 5; pair lsx_c5 C5 5 I1 0; $B mt-index lsx_c5 I0; $B cell lsx_c5 C5 5 I0 B1 0 companion; drop lsx_c5 ;;
  s10) $B mt-build lsx_s10 450000 1 0 1; pair lsx_s10 S10 10 I1 0; $B mt-old lsx_s10 450000; pair lsx_s10 D10 10 I1 0; drop lsx_s10 ;;
  b10) $B mt-build lsx_b10 450000 2 0 1; pair lsx_b10 B10 10 I1 0; $B mt-index lsx_b10 I0; pair lsx_b10 A10 10 I0 0; drop lsx_b10 ;;
  esac
}
if [ $# -gt 0 ]; then for s in "$@"; do step "$s"; done; else for s in s1 s3 b3 c3 s5 c5 s10 b10; do step "$s"; done; fi
echo "=== all done $(date -u +%FT%TZ)"
