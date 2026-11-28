#!/usr/bin/env bash
# Record checks of Phase 8.1. Read-only. Prints "ok ..." and exits 0, or prints "FAIL: <check>" and exits 1.
#
#   check_record.sh registration <record>          rules R0-3 and R0-9 of 08.1-GATES.md
#   check_record.sh spend <record> <LABEL>         rule R0-5: cap line before spend line, spend at most cap
#   check_record.sh arm <record> <LABEL>           uniform arm lines: a run line with its two readings, or a not-run line
#   check_record.sh run <record> <LABEL>           a run line or a not-run line, no reading lines required
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
phase="$(dirname "$here")"
mode="${1:?mode}"
record="${2:?record file}"
label="${3:-}"

fail() {
  echo "FAIL: $1"
  exit 1
}

test -f "$record" || fail "record file missing: $record"

not_run_re='not run \((cap|egress decision|owner decision|precondition|in-memory reading)\)'
run_re='run: id=[^ ]+ golden_sha256=[a-f0-9]{64} run_config_hash=[^ ]+ effective_config_hash=[^ ]+ items=[0-9]+ valid=(yes|no)$'

case "$mode" in
  registration)
    grep -q '^registered before run$' "$record" || fail "no 'registered before run' line"
    sha="$(sed -n 's/^gates commit: \([0-9a-f]\{7,40\}\)$/\1/p' "$record" | tail -n 1)"
    test -n "$sha" || fail "no 'gates commit: <sha>' line"
    git cat-file -e "${sha}^{commit}" 2>/dev/null || fail "gates commit not found in this repository"
    git diff --quiet "$sha" -- "$phase/08.1-GATES.md" "$here" || fail "the gates file or configs changed since the gates commit"
    (cd "$here" && sha256sum -c --quiet SHA256SUMS >/dev/null) || fail "a registered file differs from SHA256SUMS"
    test -z "$(git ls-files eval/golden/private)" || fail "a private file is tracked"
    test -z "$(git status --porcelain -- src rag-sidecar eval/src eval/config scripts tests config supabase)" || fail "a product path changed"
    echo "ok registration $sha"
    ;;
  spend)
    test -n "$label" || fail "label missing"
    cap_line="$(grep -n "^${label} cap approved: \\\$[0-9]" "$record" | head -n 1 | cut -d: -f1 || true)"
    spend_line="$(grep -n "^${label} spend: \\\$[0-9]" "$record" | tail -n 1 | cut -d: -f1 || true)"
    test -n "$cap_line" || fail "no '${label} cap approved: \$<n>' line"
    test -n "$spend_line" || fail "no '${label} spend: \$<n>' line"
    test "$cap_line" -lt "$spend_line" || fail "the cap line is not before the spend line"
    cap="$(sed -n "${cap_line}p" "$record" | sed 's/^[^$]*\$\([0-9.]*\).*/\1/')"
    spend="$(sed -n "${spend_line}p" "$record" | sed 's/^[^$]*\$\([0-9.]*\).*/\1/')"
    awk -v c="$cap" -v s="$spend" 'BEGIN { exit !((s + 0) <= (c + 0)) }' || fail "${label} spend \$${spend} is above the cap \$${cap}"
    echo "ok spend ${label} ${spend} <= ${cap}"
    ;;
  arm | run)
    test -n "$label" || fail "label missing"
    if grep -Eq "^${label}: ${not_run_re}" "$record"; then
      echo "ok ${label} not run"
      exit 0
    fi
    grep -Eq "^${label} ${run_re}" "$record" || fail "${label}: no run line and no not-run line"
    if test "$mode" = arm && grep -Eq "^${label} run: .* valid=yes$" "$record"; then
      for ref in REF-A REF-B; do
        grep -Eq "^${label} vs ${ref} recall_at_10: (shown better|shown worse|no difference shown)$" "$record" || fail "${label}: no reading against ${ref}"
      done
    fi
    echo "ok ${label}"
    ;;
  *)
    fail "unknown mode: $mode"
    ;;
esac
