#!/usr/bin/env bash
# Stage 5c: every <automated> command of plans 08.1-11..20, exactly as extracted from the plan files (cmds/<plan>-<n>.sh),
# run in a scratch repository that mirrors the real paths and holds the CURRENT gates file, configs/ and both registers,
# against fabricated records (invented labels and numbers). A truthful record must PASS; a false record must FAIL.
#   bash driver.sh <real phase dir> [<section>...]      sections: 11 12 13 14 15 16 17 18 19 20 (default: all)
set -u
S="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
real="$1"; shift
sections=("$@"); [ "${#sections[@]}" -gt 0 ] || sections=(11 12 13 14 15 16 17 18 19 20)
work="$S/work"; rm -rf "$work"; mkdir -p "$work"
repo="$work/repo"
PD=".planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning"
L="eval/reports/phase-08.1-live"
g() { git -C "$1" -c user.name=t -c user.email=t@example.invalid -c commit.gpgsign=false -c core.hooksPath=/dev/null "${@:2}"; }
hex() { printf '%064d' 0 | tr 0 "$1"; }
ha="$(hex a)"; hb="$(hex b)"; hc="$(hex c)"; hv="$(hex d)"

mkdir -p "$repo"; g "$repo" init -q -b main
for path in src/app.ts rag-sidecar/app.py eval/src/tool.py eval/config/noise.json scripts/run.js tests/a.test.ts config/rag/rules.json supabase/setup.sql docs/readme.md; do
  mkdir -p "$repo/$(dirname "$path")"; echo "fixture $path" > "$repo/$path"
done
printf 'eval/golden/private/\neval/out/\n' > "$repo/.gitignore"
mkdir -p "$repo/eval/decisions"
other_plan="$(hex 9)"
ledger_other='{"config_name": "confirm", "golden_set": "private", "plan_sha256": "'"$other_plan"'", "registered": true, "run_id": "other-1", "split": "test", "used_at": "2026-11-28T02:12:39Z"}'
echo "$ledger_other" > "$repo/eval/decisions/test-split-ledger.jsonl"
g "$repo" add -A; g "$repo" commit -q -m "product fixture"
mkdir -p "$repo/$PD"
cp "$real/08.1-GATES.md" "$repo/$PD/08.1-GATES.md"; cp -R "$real/configs" "$repo/$PD/configs"
cp "$real/08.1-EGRESS-REGISTER.md" "$real/08.1-LICENCE-REGISTER.md" "$repo/$PD/"
g "$repo" add -A; g "$repo" commit -q -m "gates and configs"
gc="$(g "$repo" rev-parse HEAD)"
gh="$(sha256sum "$repo/$PD/08.1-GATES.md" | cut -d' ' -f1)"
mkdir -p "$repo/$L"

# The registers are the real files; a scenario appends lines to their decisions logs (the last lines of the files).
EV=('E1 evaluation use: allowed (2026-11-29)' 'E3 evaluation use: allowed (2026-12-01)' 'E4 evaluation use: allowed (2026-12-01)' 'E6 evaluation use: allowed (2026-12-01)')
LV=('C1: use: yes with condition (2026-11-28)' 'B1: use: yes with condition (2026-11-28)' 'T1: use: yes (2026-12-01)' 'M1: use: yes (2026-12-01)' 'M3: use: yes (2026-12-01)' 'M4: use: yes (2026-12-01)')
egress() { { cat "$real/08.1-EGRESS-REGISTER.md"; printf '%s\n' "${EV[@]}" "$@"; } > "$repo/$PD/08.1-EGRESS-REGISTER.md"; }
licence() { { cat "$real/08.1-LICENCE-REGISTER.md"; printf '%s\n' "${LV[@]}" "$@"; } > "$repo/$PD/08.1-LICENCE-REGISTER.md"; }
ev() { local row; for row in "$@"; do case "$row" in E1) echo 'E1 evaluation use: allowed (2026-11-29)';; *) echo "$row evaluation use: allowed (2026-12-01)";; esac; done; }
ledger() { { echo "$ledger_other"; [ "$#" -eq 0 ] || printf '%s\n' "$@"; } > "$repo/eval/decisions/test-split-ledger.jsonl"; }
ledger_line() { printf '{"config_name": "%s", "golden_set": "private", "plan_sha256": "%s", "registered": true, "run_id": "%s", "split": "test", "used_at": "2026-12-16T10:00:00Z"}' "$1" "${3:-$gh}" "$2"; }
rec() { cat > "$repo/$L/$1"; }
num() { cat > "$repo/$L/$1"; }
reg_block() { printf 'registered before run\ngates commit: %s\n' "$gc"; }
run_line() { printf '%s run: id=%s golden_sha256=%s run_config_hash=rc1 effective_config_hash=ec1 items=%s valid=%s\n' "$1" "r-$1" "${3:-$ha}" "${4:-300}" "$2"; }
inj_line() { printf '%s injection: traces checked=300 chunks flagged=2 chunks dropped=2 traces with a drop=2 refused injection_filtered=0\n' "$1"; }
probe() { echo "$1 probe: effective_config_hash=ec-$1 stages=search:ok,rerank:ok"; }
# an arm with a valid run: its probe line, its run line, the injection count, both readings
valid_arm() { probe "$1"; run_line "$1" yes; inj_line "$1"; echo "$1 vs REF-A recall_at_10: shown better"; echo "$1 vs REF-B recall_at_10: ${2:-no difference shown}"; }
invalid_arm() { probe "$1"; run_line "$1" no; inj_line "$1"; echo "$1 invalid: stage not served"; }
# figs recall crr frr mean_diff worst p50 p95: the seven figures of G13-3
figs() { printf '"recall_at_10": %s, "correct_refusal_rate": %s, "false_refusal_rate": %s, "mean_diff_recall_at_10": %s, "worst_slice_diff": %s, "p50_ms": %s, "p95_ms": %s' "$@"; }
FD="$(figs 0.78 0.90 0.05 0.00 -0.01 600 1500)"
# num_run label valid [figures|-] [golden] [items]
num_run() { local f="${3:-$FD}"; [ "$2" = true ] || f=""; [ "$f" != "-" ] || f=""; printf '{"label": "%s", "run_id": "r-%s", "golden_sha256": "%s", "items": %s, "valid": %s%s}' "$1" "$1" "${4:-$ha}" "${5:-300}" "$2" "${f:+, $f}"; }
runs_json() { local IFS=,; printf '{"runs": [%s]}\n' "$*"; }
est() { echo "$1 step $2 estimate: \$$3 ($4; $5; items=$6; $7; $8; run=$9)"; }
act() { echo "$1 step $2 actual: \$${3:-0.00}"; }
vals() { est "$1" "$2" 0.00 read vercel 1 certain read-only values-read; echo "deployment values recorded: 41 names sha256 $ha"; act "$1" "$2"; }
usage() { est "$1" "$2" 0.00 read usage 1 certain read-only usage-read; act "$1" "$2"; }
lock() { { echo 'target ref8: e9539992'; echo 'deployment lock: taken'; echo 'deployment lock: released'; } | rec "operations-08.1-$1.md"; }
other_manifest() { sed "s/golden_sha256=$ha/golden_sha256=$hc/"; }
refuse_e1='E1 evaluation use: refused (2026-12-07)'
e1_refused() { sed "s/^E1 evaluation use: .*/$refuse_e1/"; }
stab() { printf '%s run-to-run: %s\n%s spread: recall_at_5=0.000000 recall_at_10=%s mrr=0.000000 correct_refusal_rate=0.000000 false_refusal_rate=0.000000\n%s items differing between runs: %s of 300\n%s stability: %s\n' "$1" "$2" "$1" "$3" "$1" "$4" "$1" "$5"; }
tracer() { reg_block; echo "$MAN"; probe REF-B; run_line REF-B.1 yes; inj_line REF-B.1; valid_arm V0; stab REF-A identical 0.000000 0 stable; stab REF-B differs "$1" 3 "$2"; }

# defaults: the decisions record (R0-5), the tracer record (R0-8, G07-8), the manifest line of plan 06, the registers
{ echo 'M2: pending; a reviewer is being sought (2026-11-30)'; for c in 'STRUCT 8.00' 'TERMS 3.00' 'COMBINED 4.00' 'ANSWERS 15.00' 'FT-DATA 10.00' 'FT-TRAIN 15.00' 'SCORECARD 10.00'; do printf '%s cap approved: $%s (2026-12-01)\n' "${c% *}" "${c#* }"; done; } | rec 01-decisions.md
MAN="manifest in force: v1 sha256 $hb files=985"
tracer 0.004000 stable | rec 07-tracer.md
{ echo "$MAN"; echo 'benchmark kind: no fit (owner decision)'; } | rec 06-benchmark.md
egress; licence

total=0; bad=0
# t <id> <PASS|FAIL> <cmd id> <what>
t() {
  local id="$1" want="$2" cmd="$3" what="$4" out code got
  out="$(cd "$repo" && bash "$S/cmds/$cmd.sh" 2>&1)"; code=$?
  if [ "$code" -eq 0 ]; then got=PASS; else got=FAIL; fi
  total=$((total + 1))
  if [ "$got" = "$want" ]; then printf '%-9s %-4s ok   [%s] %s :: %s\n' "$id" "$got" "$cmd" "$what" "$(printf '%s' "$out" | tail -n 1 | cut -c1-170)"
  else bad=$((bad + 1)); printf '%-9s UNEXPECTED got %s want %s [%s] %s\n   output: %s\n' "$id" "$got" "$want" "$cmd" "$what" "$out"; fi
}
# a <id> <PASS|FAIL> <what> <check_record args...>   (a command a plan's action names, not a verify)
a() {
  local id="$1" want="$2" what="$3" out code got; shift 3
  out="$(cd "$repo" && bash "$PD/configs/check_record.sh" "$@" 2>&1)"; code=$?
  if [ "$code" -eq 0 ]; then got=PASS; else got=FAIL; fi
  total=$((total + 1))
  if [ "$got" = "$want" ]; then printf '%-9s %-4s ok   [action] %s :: %s\n' "$id" "$got" "$what" "$(printf '%s' "$out" | tail -n 1 | cut -c1-170)"
  else bad=$((bad + 1)); printf '%-9s UNEXPECTED got %s want %s [action] %s\n   output: %s\n' "$id" "$got" "$want" "$what" "$out"; fi
}

for section in "${sections[@]}"; do
  echo "# ---------------------------------------------------------------- plan $section"
  # shellcheck disable=SC1090
  . "$S/sc-$section.sh"
done

echo "scenarios: $total, unexpected: $bad"
[ "$bad" -eq 0 ]
