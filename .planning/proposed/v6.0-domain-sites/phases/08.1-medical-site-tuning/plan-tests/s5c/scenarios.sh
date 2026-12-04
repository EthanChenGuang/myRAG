#!/usr/bin/env bash
# Stage 2b: the <automated> commands of plans 08.1-11..20, exactly as extracted from the plan files (cmds/<plan>-<n>.sh),
# run in a scratch repository that mirrors the real paths, against fabricated records (invented labels and numbers).
# A truthful record must PASS; the audit's false record must FAIL.   bash scenarios.sh <real phase dir>
set -u
S="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
real="$1"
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
printf '# egress register (fixture)\n\n## Decisions log\n\n' > "$repo/$PD/08.1-EGRESS-REGISTER.md"
printf '# licence register (fixture)\n\n## Decisions log\n\n' > "$repo/$PD/08.1-LICENCE-REGISTER.md"
g "$repo" add -A; g "$repo" commit -q -m "gates and configs"
gc="$(g "$repo" rev-parse HEAD)"
gh="$(sha256sum "$repo/$PD/08.1-GATES.md" | cut -d' ' -f1)"
mkdir -p "$repo/$L"

EV=('E1 evaluation use: allowed (2026-12-01)' 'E3 evaluation use: allowed (2026-12-01)' 'E4 evaluation use: allowed (2026-12-01)' 'E6 evaluation use: allowed (2026-12-01)')   # stage 3: the evaluation-use lines the egress mode reads (R0-4)
egress() { { printf '# egress register (fixture)\n\n## Decisions log\n\n'; printf '%s\n' "${EV[@]}" "$@"; } > "$repo/$PD/08.1-EGRESS-REGISTER.md"; }
ev() { local row; for row in "$@"; do echo "$row evaluation use: allowed (2026-12-01)"; done; }
licence() { { printf '# licence register (fixture)\n\n## Decisions log\n\n'; printf '%s\n' "$@"; } > "$repo/$PD/08.1-LICENCE-REGISTER.md"; }
ledger() { { echo "$ledger_other"; [ "$#" -eq 0 ] || printf '%s\n' "$@"; } > "$repo/eval/decisions/test-split-ledger.jsonl"; }
ledger_line() { printf '{"config_name": "%s", "golden_set": "private", "plan_sha256": "%s", "registered": true, "run_id": "%s", "split": "test", "used_at": "2026-12-16T10:00:00Z"}' "$1" "${3:-$gh}" "$2"; }
rec() { cat > "$repo/$L/$1"; }
reg_block() { printf 'registered before run\ngates commit: %s\n' "$gc"; }
run_line() { printf '%s run: id=%s golden_sha256=%s run_config_hash=rc1 effective_config_hash=ec1 items=%s valid=%s\n' "$1" "r-$1" "${3:-$ha}" "${4:-300}" "$2"; }
inj_line() { printf '%s injection: traces checked=300 chunks flagged=2 chunks dropped=2 traces with a drop=2 refused injection_filtered=0\n' "$1"; }
valid_arm() { run_line "$1" yes; echo "$1 probe: effective_config_hash=ec1 stages=search:ok,rerank:ok"; inj_line "$1"; echo "$1 vs REF-A recall_at_10: shown better"; echo "$1 vs REF-B recall_at_10: ${2:-no difference shown}"; }
num_run() { printf '{"label": "%s", "run_id": "r-%s", "golden_sha256": "%s", "items": %s, "valid": %s}' "$1" "$1" "${3:-$ha}" "${4:-300}" "$2"; }
runs_json() { local IFS=,; printf '{"runs": [%s]%s}\n' "$*" "${EXTRA:-}"; }
# stage 4: the step lines of R0-11 as amended.  est <label> <k> <amount> <kind> <provider> <items> <certain|uncertain> <class> <run>;  act <label> <k> [<amount>]
est() { echo "$1 step $2 estimate: \$$3 ($4; $5; items=$6; $7; $8; run=$9)"; }
act() { echo "$1 step $2 actual: \$${3:-0.00}"; }
vals() { est "$1" "$2" 0.00 read vercel 1 certain read-only values-read; echo "deployment values recorded: 41 names sha256 $ha"; act "$1" "$2"; }
usage() { est "$1" "$2" 0.00 read usage 1 certain read-only usage-read; act "$1" "$2"; }

# stage 3 defaults: the decisions record (R0-5, --decisions), the tracer's REF-B.1 run line (R0-8, --same-as), the register
for c in 'STRUCT 8.00' 'TERMS 3.00' 'COMBINED 4.00' 'ANSWERS 15.00' 'FT-DATA 10.00' 'FT-TRAIN 15.00' 'SCORECARD 10.00'; do printf '%s cap approved: $%s (2026-12-01)\n' "${c% *}" "${c#* }"; done | rec 01-decisions.md
{ reg_block; run_line REF-B.1 yes; inj_line REF-B.1; } | rec 07-tracer.md
egress

total=0; bad=0
# t <id> <PASS|FAIL> <cmd id> <what>
t() {
  local id="$1" want="$2" cmd="$3" what="$4" out code got
  out="$(cd "$repo" && bash "$S/cmds/$cmd.sh" 2>&1)"; code=$?
  if [ "$code" -eq 0 ]; then got=PASS; else got=FAIL; fi
  total=$((total + 1))
  if [ "$got" = "$want" ]; then printf '%-9s %-4s ok   [%s] %s :: %s\n' "$id" "$got" "$cmd" "$what" "$(printf '%s' "$out" | tail -n 1 | cut -c1-150)"
  else bad=$((bad + 1)); printf '%-9s UNEXPECTED got %s want %s [%s] %s\n   output: %s\n' "$id" "$got" "$want" "$cmd" "$what" "$out"; fi
}
# a <id> <PASS|FAIL> <what> <check_record args...>   (a command the plan's action names, not a verify)
a() {
  local id="$1" want="$2" what="$3" out code got; shift 3
  out="$(cd "$repo" && bash "$PD/configs/check_record.sh" "$@" 2>&1)"; code=$?
  if [ "$code" -eq 0 ]; then got=PASS; else got=FAIL; fi
  total=$((total + 1))
  if [ "$got" = "$want" ]; then printf '%-9s %-4s ok   [action] %s :: %s\n' "$id" "$got" "$what" "$(printf '%s' "$out" | tail -n 1 | cut -c1-150)"
  else bad=$((bad + 1)); printf '%-9s UNEXPECTED got %s want %s [action] %s\n   output: %s\n' "$id" "$got" "$want" "$what" "$out"; fi
}

# ---------------------------------------------------------------- plan 11
arms8="V2C V2 V3 V4 L2C L2 L3 L4"
p11_head() { reg_block; echo 'STRUCT cap approved: $8.00 (2026-12-01)'; ev E1 E3; }
p11_build() { echo 'child tokens: 384'; echo 'STRUCT owner start: 2026-12-02'; for p in site-ctl-a site-rules-a site-rules-header-a; do echo "dry run $p: documents=980 of 985 projected cost=\$1.20"; echo "profile $p: documents=980 chunks=41000 spend=\$1.15"; done; est STRUCT 1 0.00 read supabase 7 certain read-only profile-reads; for p in site-ctl-a site-rules-a site-rules-header-a; do echo "probe $p: chunk ids in profile: yes"; done; echo 'conformance site-rules-a: by rule=900 section_rules_not_satisfied=60 boilerplate_above_threshold=15 tenant_pattern_timeout=5'; echo 'active profile unchanged: yes'; act STRUCT 1; }
p11_v() { vals STRUCT 2; valid_arm V2C; valid_arm V2 'shown better'; echo 'V3: not run (in-memory reading)'; echo 'V4: not run (precondition)'; }
p11_l() { valid_arm L2C; valid_arm L2; run_line L3 no; inj_line L3; echo 'L3 invalid: stage not served'; echo 'L4: not run (precondition)'; }
p11_end() { for f in V L; do echo "attribution rules ($f): recall_at_10 +0.031 mrr +0.012 beyond band"; echo "attribution header ($f): not available"; echo "attribution filter ($f): not available"; done; echo 'deployment restored: yes'; usage STRUCT 3; echo 'STRUCT spend: $7.10'; echo 'structure arm recorded'; }
{ p11_head; p11_build; } | rec 11-structure-arm.md
t 11.1-t1 PASS 11-1 "task 1 truthful: owner start, three builds, three probes"
{ p11_head; p11_build | grep -v 'owner start'; } | rec 11-structure-arm.md
t 11.1-f1 FAIL 11-1 "R0-11: builds and probes with no STRUCT owner start line"
{ p11_head; echo 'STRUCT: not run (owner decision)'; for x in $arms8; do echo "$x: not run (owner decision)"; done; } | rec 11-structure-arm.md
t 11.1-t2 PASS 11-1 "task 1 truthful: the owner did not start, nothing built"
t 11.2-t2 PASS 11-2 "task 2 holds in the owner-decision outcome"
runs_json > "$repo/$L/11-structure-arm.json"
t 11.3-t2 PASS 11-3 "task 3 holds in the owner-decision outcome"
mkdir -p "$repo/$PD/handoffs"; echo 'observed: projection above cap (counts only)' > "$repo/$PD/handoffs/08.1-11-structure-precondition.md"
{ p11_head; echo 'child tokens: 384'; echo 'STRUCT owner start: 2026-12-02'; echo 'dry run site-ctl-a: documents=980 of 985 projected cost=$4.20'; echo 'STRUCT: not run (precondition)'; echo 'STRUCT precondition: projection above cap'; for x in $arms8; do echo "$x: not run (precondition)"; done; echo 'STRUCT spend: $0.00'; } | rec 11-structure-arm.md
t 11.1-t3 PASS 11-1 "task 1 truthful: precondition outcome with kind, spend and hand-off"
t 11.3-t3 PASS 11-3 "task 3 holds in the precondition outcome"
{ p11_head; echo 'V2C: not run (owner decision)'; valid_arm V2; valid_arm L3; for x in V3 V4 L2C L2 L4; do echo "$x: not run (cap)"; done; } | rec 11-structure-arm.md
t C7-f1 FAIL 11-1 "C7 (task 1): only V2C not run, other structure arms ran, no cap/start/build lines"
t C7-f1b FAIL 11-3 "C7 (task 3): the same record: spend, restore and attribution were skipped before"
{ p11_head; echo 'STRUCT: not run (precondition)'; echo 'STRUCT precondition: projection above cap'; echo 'STRUCT owner start: 2026-12-02'; valid_arm L3; for x in V2C V2 V3 V4 L2C L2 L4; do echo "$x: not run (precondition)"; done; echo 'STRUCT spend: $0.00'; } | rec 11-structure-arm.md
t C7-f2 FAIL 11-3 "C7 (task 3): STRUCT not run (precondition) although L3 has a run line"
t C7-f2b FAIL 11-1 "C7 (task 1): the same record"
{ p11_head; p11_build; p11_v; } | rec 11-structure-arm.md
t 11.2-t1 PASS 11-2 "task 2 truthful: two valid V arms with readings and injection, two not run"
{ p11_head; p11_build; p11_v | grep -v '^V2 injection'; } | rec 11-structure-arm.md
t 11.2-f1 FAIL 11-2 "a V run without its injection count line"
{ p11_head; p11_build | grep -v 'owner start'; p11_v; } | rec 11-structure-arm.md
t 11.2-f2 FAIL 11-2 "R0-11: V runs with no owner start line"
{ p11_head; p11_build; p11_v; p11_l; p11_end; } | rec 11-structure-arm.md
runs_json "$(num_run V2C true)" "$(num_run V2 true)" "$(num_run L2C true)" "$(num_run L2 true)" "$(num_run L3 false)" > "$repo/$L/11-structure-arm.json"
{ echo 'target ref8: e9539992'; echo 'deployment lock: taken'; echo 'deployment lock: released'; } | rec operations-08.1-11.md
t 11.3-t1 PASS 11-3 "task 3 truthful: eight arms, attribution, spend, restore, number file"
t 11.1-t4 PASS 11-1 "task 1 still holds after task 3"
t 11.2-t3 PASS 11-2 "task 2 still holds after task 3"
{ p11_head; p11_build; p11_v; p11_l; p11_end | sed 's/STRUCT spend: \$7.10/STRUCT spend: $9.10/'; } | rec 11-structure-arm.md
t 11.3-f1 FAIL 11-3 "STRUCT spend above the cap"
{ p11_head; p11_build; p11_v; p11_l; p11_end | grep -v 'attribution filter (L)'; } | rec 11-structure-arm.md
t 11.3-f2 FAIL 11-3 "one attribution line missing"
{ p11_head; p11_build | grep -v 'STRUCT step 1'; } | rec 11-structure-arm.md
t 11.1-st FAIL 11-1 "st4: the profile reads with no step lines"
{ p11_head; p11_build | grep -v 'STRUCT step 1 estimate'; est STRUCT 1 0.00 read supabase 7 certain read-only profile-reads; } | rec 11-structure-arm.md
t 11.1-st2 FAIL 11-1 "st4: the estimate of the profile reads written below the probe lines"
{ p11_head; p11_build; p11_v | grep -v 'STRUCT step 2'; } | rec 11-structure-arm.md
t 11.2-st FAIL 11-2 "st4: V arms ran, the read of the deployment's values has no step lines"
{ p11_head; p11_build; p11_v; p11_l; p11_end | grep -v 'STRUCT step 3'; } | rec 11-structure-arm.md
t 11.3-st FAIL 11-3 "st4: arms ran, the usage read has no step lines"
{ p11_head; p11_build; p11_v; p11_l; p11_end | sed 's/STRUCT spend: \$7.10/STRUCT spend: $7.10/'; est STRUCT 4 0.00 read usage 1 certain read-only more; act STRUCT 4; } | rec 11-structure-arm.md
t 11.3-st4 FAIL 11-3 "st4: a fourth step the plan did not register"
{ p11_head; p11_build; vals STRUCT 2; for x in $arms8; do echo "$x: not run (owner decision)"; done; for f in V L; do for k in rules header filter; do echo "attribution $k ($f): not available"; done; done; echo 'deployment restored: yes'; echo 'STRUCT spend: $3.45'; echo 'structure arm recorded'; } | rec 11-structure-arm.md
runs_json > "$repo/$L/11-structure-arm.json"
t 11.3-t4 PASS 11-3 "st4: the lock was taken and the values read, then the owner started no arm: no usage step"

# ---------------------------------------------------------------- plan 12
p12_head() { reg_block; echo 'TERMS cap approved: $3.00 (2026-12-01)'; ev E1 E3; }
p12_import() { echo 'licence rows checked: T1'; echo 'dictionary build: entries=1200 variants=5400 dropped ambiguous=12 dropped long=3 batches=2'; echo "dictionary csv sha256: $hb"; echo 'TERMS owner start: 2026-12-03'; echo "import: batches applied=2 create=1200 update=0 unchanged=0 layer_version=3 entries_sha256=$hc"; echo 'layer: workspace'; }
p12_arm() { valid_arm "$1" "${2:-no difference shown}"; echo "$1 traces with an expansion: 41 of 300"; echo "$1 no-answer slice vs REF-B: correct_refusal_rate -0.010 [-0.040, 0.020] within band"; }
p12_end() { echo 'deployment restored: yes'; echo 'imported layer kept: yes (inert while the switch is off)'; usage TERMS 2; echo 'TERMS spend: $2.40'; echo 'dictionary arm recorded'; }
imports='"imports": [{"dry_run_issues": 0, "create": 700, "update": 0, "unchanged": 0, "layer_version": 2}, {"dry_run_issues": 0, "create": 500, "update": 0, "unchanged": 0, "layer_version": 3}]'
{ p12_head; p12_import; } | rec 12-dictionary-arm.md
echo "{$imports}" > "$repo/$L/12-dictionary-arm.json"
t 12.1-t1 PASS 12-1 "task 1 truthful: build, owner start, import"
{ p12_head; p12_import | grep -v 'owner start'; } | rec 12-dictionary-arm.md
t 12.1-f1 FAIL 12-1 "R0-11: an import with no TERMS owner start line"
{ p12_head; echo 'V5: not run (in-memory reading)'; echo 'L5: not run (in-memory reading)'; } | rec 12-dictionary-arm.md
t 12.1-t2 PASS 12-1 "task 1 truthful: both arms not run, no import"
t 12.2-t2 PASS 12-2 "task 2 holds in that outcome"
{ p12_head; echo 'V5: not run (owner decision)'; echo 'L5: not run (owner decision)'; echo "import: batches applied=2 create=1200 update=0 unchanged=0 layer_version=3 entries_sha256=$hc"; } | rec 12-dictionary-arm.md
t C8-f2 FAIL 12-1 "C8 (task 1): V5 and L5 not run although an import line exists (no start, no build lines)"
t C8-f2b FAIL 12-2 "C8 (task 2): the same record"
{ p12_head; p12_import; echo 'V5: not run (owner decision)'; p12_arm L5; } | rec 12-dictionary-arm.md
t C8-f1 FAIL 12-2 "C8 (task 2): V5 not run while L5 ran; no spend, restore or lock line"
{ p12_head; p12_import; vals TERMS 1; p12_arm V5 'shown better'; p12_arm L5; p12_end; } | rec 12-dictionary-arm.md
echo "{$imports, \"runs\": [$(num_run V5 true), $(num_run L5 true)]}" > "$repo/$L/12-dictionary-arm.json"
{ echo 'deployment lock: taken'; echo 'deployment lock: released'; } | rec operations-08.1-12.md
t 12.2-t1 PASS 12-2 "task 2 truthful: both arms valid with expansions, readings, spend, restore"
t 12.1-t3 PASS 12-1 "task 1 still holds after task 2"
{ p12_head; p12_import; vals TERMS 1; p12_arm V5 | sed 's/expansion: 41 of 300/expansion: 0 of 300/'; p12_arm L5; p12_end; } | rec 12-dictionary-arm.md
t 12.2-f1 FAIL 12-2 "a run recorded valid=yes with no trace showing an expansion"
{ p12_head; p12_import; echo 'V5: not run (egress decision)'; echo 'L5: not run (owner decision)'; echo 'deployment restored: yes (unchanged)'; echo 'imported layer kept: yes (inert while the switch is off)'; echo 'TERMS spend: $0.00'; echo 'dictionary arm recorded'; } | rec 12-dictionary-arm.md
echo "{$imports, \"runs\": []}" > "$repo/$L/12-dictionary-arm.json"
t 12.2-t3 PASS 12-2 "task 2 truthful: imported, no arm ran, deployment unchanged"
{ p12_head; p12_import; p12_arm V5 'shown better'; p12_arm L5; p12_end; } | rec 12-dictionary-arm.md
echo "{$imports, \"runs\": [$(num_run V5 true), $(num_run L5 true)]}" > "$repo/$L/12-dictionary-arm.json"
t 12.2-st FAIL 12-2 "st4: arms ran, the read of the deployment's values has no step lines"
{ p12_head; p12_import; vals TERMS 1; p12_arm V5 'shown better'; p12_arm L5; p12_end | grep -v 'TERMS step 2'; } | rec 12-dictionary-arm.md
t 12.2-st2 FAIL 12-2 "st4: arms ran, the usage read has no step lines"
{ p12_head; p12_import; vals TERMS 1 | sed 's/(read; vercel;/(env change; vercel;/; s/read-only/site change/'; p12_arm V5 'shown better'; p12_arm L5; p12_end; } | rec 12-dictionary-arm.md
t 12.2-st3 FAIL 12-2 "st4: the step declared as an env change (owner-started, but not the line the plan registers)"

# ---------------------------------------------------------------- plan 13 (records of 07, 09, 11, 12 at their real paths)
stab() { printf '%s run-to-run: %s\n%s spread: recall_at_5=0.000 recall_at_10=%s mrr=0.000 correct_refusal_rate=0.000 false_refusal_rate=0.000\n%s items differing between runs: %s of 300\n%s stability: %s\n' "$1" "$2" "$1" "$3" "$1" "$4" "$1" "$5"; }
tracer() { reg_block; run_line REF-B.1 yes; inj_line REF-B.1; valid_arm V0; stab REF-A identical 0.000 0 stable; stab REF-B differs "$1" 3 "$2"; }
tracer 0.004 stable | rec 07-tracer.md
{ valid_arm V1 'shown better'; valid_arm L0 'shown worse'; valid_arm L1 'shown better'; } | rec 09-query-arms.md
{ echo 'V2C: not run (owner decision)'; run_line V2 no; inj_line V2; echo 'V2 invalid: stage not served'; valid_arm V3 'shown better'; echo 'V4: not run (precondition)'; echo 'L2C: not run (owner decision)'; valid_arm L2 'shown better'; valid_arm L3 'shown better'; echo 'L4: not run (precondition)'; } | rec 11-structure-arm.md
{ valid_arm V5; valid_arm L5; } | rec 12-dictionary-arm.md
p13_head() { reg_block; echo 'COMBINED cap approved: $4.00 (2026-12-01)'; ev E1 E3; }
p13_t1_none() { echo 'V9 composition: bm25'; echo 'V9: not run (precondition)'; echo 'equals V1'; echo 'L9 composition: none'; echo 'L9: not run (precondition)'; echo 'no component beyond the band'; echo 'deployment restored: yes (unchanged)'; }
sel_lines() { # confirmed pending [stability]
  echo 'V0 selection: not kept (rule 1)'; echo 'V1 selection: kept'; echo 'V2C selection: not kept (not run)'; echo 'V2 selection: not kept (invalid)'
  echo 'V3 selection: kept'; echo 'V4 selection: not kept (not run)'; echo 'V5 selection: not kept (rule 1)'; echo 'V9 selection: not kept (not run)'
  echo 'L0 selection: not kept (rule 1)'; echo 'L1 selection: kept'; echo 'L2C selection: not kept (not run)'; echo 'L2 selection: not kept (rule 2)'
  echo 'L3 selection: not kept (rule 3)'; echo 'L4 selection: not kept (not run)'; echo 'L5 selection: not kept (rule 1)'; echo 'L9 selection: not kept (not run)'
  echo "REF-B stability at selection: ${3:-stable}"; echo "candidate if E1 confirmed: $1"; echo "candidate if E1 pending: $2"
}
row() { printf '{"label": "%s", "kept": %s%s}' "$1" "$2" "${3:+, $3}"; }
nums() { printf '"recall_at_10": %s, "mean_diff_recall_at_10": %s, "p50_ms": %s, "p95_ms": %s, "components": %s' "$1" "$2" "$3" "$4" "$5"; }
n_v1="$(nums 0.80 0.05 600 1500 1)"; n_v3="$(nums 0.83 0.08 700 1600 1)"; n_l1="$(nums 0.82 0.07 400 900 1)"
sel_json() { printf '{"selection": [%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s]}\n' "$(row V0 false)" "$(row V1 true "$n_v1")" "$(row V2C false)" "$(row V2 false)" "$(row V3 true "$n_v3")" "$(row V4 false)" "$(row V5 false)" "$(row V9 false)" "$(row L0 false)" "$(row L1 true "$n_l1")" "$(row L2C false)" "$(row L2 false)" "$(row L3 false)" "$(row L4 false)" "$(row L5 false)" "$(row L9 false)"; }
cal_v() { echo "calibration subject: $1"; echo 'refusal switch during the run: false'; echo 'shared thresholds file unchanged: yes'; echo 'split_mismatch rows: 4'; echo 'dev rows: answerable=180 no-answer=30'; echo 'holdout rows: answerable=70 no-answer=16'; echo 'similarity floor fit status: uncalibrated'; shift; printf '%s\n' "$@"; echo 'probe readings used: no'; echo 'calibration applied: no'; echo 'phase 9 request 4: met in calibration'; echo 'COMBINED spend: $0.00'; echo 'candidate recorded'; }
{ p13_head; p13_t1_none; } | rec 13-candidate.md
sel_json > "$repo/$L/13-candidate.json"
t 13.1-t1 PASS 13-1 "task 1 truthful: no arm composed (one component, none), sixteen rows"
{ p13_head; p13_t1_none | sed 's/^V9: not run (precondition)$/V9: not run (owner decision)/'; } | rec 13-candidate.md
t 13.1-f1 FAIL 13-1 "a one-component composition without 'V9: not run (precondition)'"
sel_json | sed 's/, {"label": "V9", "kept": false}//; s/, {"label": "L9", "kept": false}//; s/, {"label": "L5", "kept": false}//; s/, {"label": "L4", "kept": false}//; s/, {"label": "L3", "kept": false}//; s/, {"label": "L2", "kept": false}//' > "$repo/$L/13-candidate.json"
{ p13_head; p13_t1_none; } | rec 13-candidate.md
t C10-f2 FAIL 13-1 "C10 (task 1): a selection table with ten rows"
sel_json > "$repo/$L/13-candidate.json"
{ p13_head; echo 'V9 composition: bm25, terminology'; valid_arm V9; echo 'L9 composition: none'; echo 'L9: not run (precondition)'; echo 'deployment restored: yes'; } | rec 13-candidate.md
t 13.1-f2 FAIL 13-1 "R0-11: a combined run with no COMBINED owner start line"
p13_v9() { echo 'V9 composition: bm25, terminology'; echo 'COMBINED owner start: 2026-12-05'; vals COMBINED 1; valid_arm V9; echo 'L9 composition: none'; echo 'L9: not run (precondition)'; echo 'deployment restored: yes'; }
{ p13_head; p13_v9; } | rec 13-candidate.md
EXTRA="" ; echo "{\"selection\": $(sel_json | sed 's/^{"selection": //; s/}$//'), \"runs\": [$(num_run V9 true)]}" > "$repo/$L/13-candidate.json"
{ echo 'deployment lock: taken'; echo 'deployment lock: released'; } | rec operations-08.1-13.md
t 13.1-t2 PASS 13-1 "task 1 truthful: V9 composed, owner start, run, restore"
{ p13_head; echo 'V9 composition: bm25, terminology'; echo 'deployment values recorded: 41 names sha256 '"$ha"; echo 'V9 probe: effective_config_hash=ec0 stages=search:ok'; echo 'COMBINED owner start: 2026-12-05'; valid_arm V9 | grep -v ' probe: '; echo 'L9 composition: none'; echo 'L9: not run (precondition)'; echo 'deployment restored: yes'; } | rec 13-candidate.md
t 13.1-f3 FAIL 13-1 "R0-11: the deployment read and the probe lie above the owner start line"
{ p13_head; p13_v9 | grep -v 'COMBINED step 1'; } | rec 13-candidate.md
t 13.1-st FAIL 13-1 "st4: V9 ran, the read of the deployment's values has no step lines"
{ p13_head; p13_t1_none; sel_lines L1 L1; } | rec 13-candidate.md
sel_json > "$repo/$L/13-candidate.json"
t C9-t1 PASS 13-3 "task 2 truthful: three kept arms, the tied L arm is the candidate"
{ p13_head; p13_t1_none; sel_lines L2 L2; } | rec 13-candidate.md
t C9-f2 FAIL 13-3 "C9: an arm that is not kept named as candidate"
{ p13_head; p13_t1_none; sel_lines V3 L1; } | rec 13-candidate.md
t C9-f1 FAIL 13-3 "C9: the best V arm named although an L arm is tied with it"
{ p13_head; p13_t1_none; sel_lines L1 L1 | grep -v '^L3 selection'; } | rec 13-candidate.md
t C9-f5 FAIL 13-3 "C9: an arm without its selection line"
{ p13_head; p13_t1_none; sel_lines L1 L1 | sed 's/^V4 selection: not kept (not run)/V4 selection: kept/'; } | rec 13-candidate.md
sel_json | sed 's/{"label": "V4", "kept": false}/{"label": "V4", "kept": true, '"$n_v3"'}/' > "$repo/$L/13-candidate.json"
t C9-f4 FAIL 13-3 "C9: an arm kept that never ran"
sel_json > "$repo/$L/13-candidate.json"
{ p13_head; p13_t1_none; sel_lines L1 L1 | sed 's/^candidate if E1 confirmed: L1$/candidate if E1 confirmed: L1 (see table)/'; } | rec 13-candidate.md
t C10-f1 FAIL 13-3 "C10: a candidate line with text after the label"
{ p13_head; p13_t1_none; sel_lines L1 L1; cal_v 'L1 (candidate)' 'calibration: not applicable (relative scores)'; } | rec 13-candidate.md
t 13.3-t1 PASS 13-4 "task 3 truthful: L subject, floor status, not applicable, not applied, probe not used"
t 13.2-t2 PASS 13-3 "task 2 still holds after task 3"
t 13.1-t3 PASS 13-1 "task 1 still holds after task 3"
{ p13_head; p13_t1_none; sel_lines L1 L1; cal_v 'L1 (candidate)' 'calibration: not applicable (relative scores)' | sed 's/^probe readings used: no$/probe readings used: yes/'; } | rec 13-candidate.md
t G13-f4 FAIL 13-4 "the live probe's readings used"
{ p13_head; p13_t1_none; sel_lines L1 L1; cal_v 'L1 (candidate)' 'calibration: not applicable (relative scores)' | sed 's/^calibration applied: no$/calibration applied: yes/'; } | rec 13-candidate.md
t G13-f5 FAIL 13-4 "the calibration applied"
{ p13_head; p13_t1_none; sel_lines L1 L1; cal_v 'V0 (stand-in)' 'calibration cells: 0'; } | rec 13-candidate.md
t G13-f1 FAIL 13-4 "V0 named as subject although a candidate exists"
{ p13_head; p13_t1_none; sel_lines L1 L1; cal_v 'L1 (candidate)' 'calibration fit status: fitted' 'calibration cell status: calibrated'; } | rec 13-candidate.md
t 13.3-f1 FAIL 13-4 "the earlier line forms (fit status, cell status) in place of the registered ones"
{ p13_head; p13_t1_none; sel_lines none none | sed 's/selection: kept/selection: not kept (rule 2)/'; cal_v 'V0 (stand-in)' 'calibration cells: 1' 'calibration cell cell-a: fit no_separation cell uncalibrated'; } | rec 13-candidate.md
t 13.3-t2 PASS 13-4 "task 3 truthful: no candidate, V0 stands in with one cell line"
{ p13_head; p13_t1_none; sel_lines L1 L1; cal_v 'L1 (candidate)' 'calibration: not applicable (relative scores)'; } | rec 13-candidate.md

cal_u() { awk -v e="$(est COMBINED 2 0.00 read usage 1 certain read-only usage-read)" -v a="$(act COMBINED 2)" '/^COMBINED spend/ {print e; print a; sub(/\$0\.00/, "$0.90")} {print}'; }
{ p13_head; p13_v9; sel_lines L1 L1; cal_v 'L1 (candidate)' 'calibration: not applicable (relative scores)' | cal_u; } | rec 13-candidate.md
t 13.3-t3 PASS 13-4 "st4: task 3 with a combined run: the usage read has its step lines above the spend"
{ p13_head; p13_v9; sel_lines L1 L1; cal_v 'L1 (candidate)' 'calibration: not applicable (relative scores)'; } | rec 13-candidate.md
t 13.3-st FAIL 13-4 "st4: a combined arm ran, the usage read has no step lines"
{ p13_head; p13_t1_none; sel_lines L1 L1; cal_v 'L1 (candidate)' 'calibration: not applicable (relative scores)' | cal_u | sed 's/COMBINED spend: \$0.90/COMBINED spend: $0.00/'; } | rec 13-candidate.md
t 13.3-st2 FAIL 13-4 "st4: no combined arm was composed, yet a step line of the label exists"
{ p13_head; p13_t1_none; sel_lines L1 L1; cal_v 'L1 (candidate)' 'calibration: not applicable (relative scores)'; } | rec 13-candidate.md
sel_json > "$repo/$L/13-candidate.json"

# ---------------------------------------------------------------- plan 14
DT='2026-12-10'
p14_head() { reg_block; echo 'ANSWERS cap approved: $15.00 (2026-12-01)'; ev E1 E3 E4; }
p14_prompt() { echo 'ANSWERS owner start: 2026-12-08'; echo "prompt sha256: $hb length=812"; echo 'placeholder count: 1'; echo 'prompt approved: reviewer 2026-12-10, owner 2026-12-11'; }
p14_probe() { vals ANSWERS 1; echo 'cost probe: items=20 generator=$0.40 judge=$0.60 per item=$0.0500'; echo 'projection: full set $12.00, 150-item sample $7.50'; }
a_run() { run_line "$1" "${2:-yes}"; inj_line "$1"; }
p14_runs() { echo 'answer set: full items=300'; a_run A-REF-B; a_run A-CAND; echo 'A-CAND-L: not run (precondition)'; a_run A-CAND-P; est ANSWERS 2 9.00 'model call' openrouter 900 certain 'no site change' judge; act ANSWERS 2 8.70; echo 'judge ran: arms=3 items=900'; echo 'deployment restored: yes'; usage ANSWERS 3; echo 'ANSWERS spend: $13.20'; }
p14_read() { for x in A-REF-B A-CAND A-CAND-P; do echo "$x answers: faithfulness 0.91 answer_relevance 0.88 invalid_citation_rate 0.00 false_answer_rate 0.03"; done; echo 'phase 9 request 13: met in answers'; echo 'phase 9 request 16: met in answers'; echo "prompt with notice: $1"; echo 'answers recorded'; }
arm_json() { printf '{"label": "%s", "faithfulness": 0.91, "answer_relevance": 0.88, "context_recall": 0.8, "invalid_citation_rate": 0, "correct_refusal_rate": 0.9, "false_refusal_rate": 0.05, "false_answer_rate": 0.03}' "$1"; }
{ p14_head; p14_prompt; } | rec 14-answers.md
t 14.1-t1 PASS 14-1 "task 1 truthful: owner start, hash, placeholder, two dated approvals"
{ p14_head; p14_prompt | grep -v 'owner start'; } | rec 14-answers.md
t 14.1-f1 FAIL 14-1 "R0-11: approvals with no ANSWERS owner start line"
{ p14_head; echo 'A-CAND-P: not run (owner decision)'; echo 'prompt with notice: not adopted (owner decision M6)'; } | rec 14-answers.md
t 14.1-t2 PASS 14-1 "task 1 truthful: the owner declined a notice"
{ p14_head; p14_prompt; p14_probe; p14_runs; } | rec 14-answers.md
{ echo 'deployment lock: taken'; echo 'deployment lock: released'; } | rec operations-08.1-14.md
t 14.2-t1 PASS 14-2 "task 2 truthful: cost probe, three runs, A-CAND-L not run, spend, restore"
{ p14_head; p14_prompt; echo 'ANSWERS: not run (too slow today)'; for x in A-REF-B A-CAND A-CAND-L A-CAND-P; do echo "$x: not run (precondition)"; done; } | rec 14-answers.md
t C12-f1 FAIL 14-2 "C12 (task 2): a not-run reason outside the list"
{ p14_head; p14_prompt; echo 'prompt with notice: not adopted (not measured)'; echo 'answers recorded'; echo 'ANSWERS: not run (too slow today)'; for x in A-REF-B A-CAND A-CAND-L A-CAND-P; do echo "$x: not run (precondition)"; done; } | rec 14-answers.md
t C12-f1b FAIL 14-3 "C12 (task 3): the same reason skipped every answer check before"
{ p14_head; p14_prompt; p14_probe; echo 'ANSWERS: not run (cap)'; a_run A-CAND; for x in A-REF-B A-CAND-L A-CAND-P; do echo "$x: not run (cap)"; done; echo 'deployment restored: yes'; usage ANSWERS 3; echo 'ANSWERS spend: $1.00'; echo 'prompt with notice: not adopted (not measured)'; echo 'answers recorded'; } | rec 14-answers.md
t C12-f2 FAIL 14-2 "C12 (task 2): ANSWERS not run (cap) although an answer arm ran"
t C12-f2b FAIL 14-3 "C12 (task 3): the same record"
{ p14_head; p14_prompt; p14_probe; echo 'ANSWERS: not run (cap)'; for x in A-REF-B A-CAND A-CAND-L A-CAND-P; do echo "$x: not run (cap)"; done; echo 'deployment restored: yes'; usage ANSWERS 3; echo 'ANSWERS spend: $1.00'; echo 'prompt with notice: not adopted (not measured)'; echo 'answers recorded'; } | rec 14-answers.md
t 14.2-t2 PASS 14-2 "task 2 truthful: stopped on the cap after the cost probe"
t 14.3-t2 PASS 14-3 "task 3 truthful: not measured, with its registered reason"
{ p14_head; echo 'A-CAND-P: not run (owner decision)'; echo 'prompt with notice: not adopted (owner decision M6)'; echo 'ANSWERS: not run (egress decision)'; for x in A-REF-B A-CAND A-CAND-L; do echo "$x: not run (egress decision)"; done; echo 'answers recorded'; } | rec 14-answers.md
t 14.2-t3 PASS 14-2 "task 2 truthful: egress decision before any step"
t 14.3-t3 PASS 14-3 "task 3 holds in that outcome"
{ p14_head; p14_prompt; vals ANSWERS 1; echo 'judge family conflict'; echo 'ANSWERS: not run (precondition)'; for x in A-REF-B A-CAND A-CAND-L A-CAND-P; do echo "$x: not run (precondition)"; done; echo 'deployment restored: yes'; usage ANSWERS 3; echo 'ANSWERS spend: $0.40'; } | rec 14-answers.md
t 14.2-t4 PASS 14-2 "task 2 truthful: judge family conflict after the probe run"
{ p14_head; p14_prompt | grep -v 'owner start'; p14_probe; p14_runs; } | rec 14-answers.md
t 14.2-f1 FAIL 14-2 "R0-11: a cost probe and runs with no owner start line"
{ p14_head; p14_prompt; p14_probe; p14_runs | grep -v 'ANSWERS step 2'; } | rec 14-answers.md
t 14.2-st FAIL 14-2 "st4: the judge on the answer set has no step lines"
{ p14_head; p14_prompt; p14_probe; p14_runs | sed 's/estimate: \$9.00 (model call/estimate: $2.70 (model call/; s/step 2 actual: \$8.70/step 2 actual: $2.60/'; } | rec 14-answers.md
t 14.2-auto PASS 14-2 "st4: the judge estimated at USD 2.70, certain: an automatic step with the cap above it"
{ p14_head; p14_prompt; p14_probe; p14_runs | sed 's/estimate: \$9.00 (model call/estimate: $2.70 (model call/; s/step 2 actual: \$8.70/step 2 actual: $3.10/'; } | rec 14-answers.md
t 14.2-over FAIL 14-2 "st4: an automatic judge step that cost USD 3.10, with no report line"
{ p14_head; p14_prompt; p14_probe | grep -v 'ANSWERS step 1'; p14_runs; } | rec 14-answers.md
t 14.2-st1 FAIL 14-2 "st4: the read of the deployment's values has no step lines"
{ p14_head; p14_prompt; p14_probe; p14_runs | grep -v 'ANSWERS step 3'; } | rec 14-answers.md
t 14.2-st3 FAIL 14-2 "st4: the usage read has no step lines"
{ p14_head; p14_prompt; p14_probe; p14_runs | sed 's/^judge ran: .*//'; } | rec 14-answers.md
t 14.2-jr FAIL 14-2 "st4: the line 'judge ran:' is missing"
{ p14_head; p14_prompt; p14_probe; p14_runs; p14_read adopted; } | rec 14-answers.md
echo "{\"arms\": [$(arm_json A-REF-B), $(arm_json A-CAND), $(arm_json A-CAND-P)]}" > "$repo/$L/14-answers.json"
t 14.3-t1 PASS 14-3 "task 3 truthful: adopted with a valid prompt run and two dated approvals"
cp "$repo/$L/14-answers.md" "$work/14-adopted.md"
{ p14_head; p14_prompt; p14_probe; p14_runs | sed 's/^A-CAND-P run: .*/A-CAND-P: not run (cap)/' | grep -v '^A-CAND-P injection'; p14_read adopted; } | rec 14-answers.md
t C11-f1 FAIL 14-3 "C11: adopted although the prompt arm did not run"
{ p14_head; p14_prompt | grep -v '^prompt approved'; p14_probe; p14_runs; p14_read adopted; } | rec 14-answers.md
t C11-f2 FAIL 14-3 "C11: adopted without the dated approvals"
cp "$work/14-adopted.md" "$repo/$L/14-answers.md"

# ---------------------------------------------------------------- plan 15
echo 'headroom: shown (default pool recall at 50 = 0.940)' | rec 08-in-memory.md
p15_head() { reg_block; echo "headroom: ${1:-shown (default pool recall at 50 = 0.940)}"; }
p15_host() { echo 'fine-tune host: cloud GPU per run (2026-12-04)'; echo 'E7 evaluation use: allowed (2026-12-05)'; }
p15_data() { echo 'FT-DATA cap approved: $10.00 (2026-12-01)'; echo 'query generator host row: E6'; ev E6; echo 'FT-DATA owner start: 2026-12-06'; echo 'training guard: training tenant (documents=640)'; echo 'consent recorded: scope deployment (2026-12-06)'; echo 'train-role check: non-train documents in bundle train split = 0'; echo 'generation projection: $6.20'; echo 'generated pairs: 5200 kept=4100'; echo 'zero-shot base-1: ndcg@10 0.612'; echo 'zero-shot base-2: ndcg@10 0.598'; usage FT-DATA 1; echo 'FT-DATA spend: $6.90'; }
p15_train() { echo 'FT-TRAIN cap approved: $15.00 (2026-12-01)'; echo 'FT-TRAIN owner start: 2026-12-07'; echo 'training base: base-1'; echo 'FT-TRAIN spend: $11.00'; echo 'fine-tune bundle numbers: base 0.612 tuned 0.655 (ndcg@10)'; echo 'fine-tune bundle reading: better beyond band'; echo 'serving: not done in this plan (later wave; phase 9 request 19)'; echo 'bundle created: 2026-12-06; prune due: 2027-01-05'; echo 'fine-tune arm recorded'; }
egress 'E7 evaluation use: allowed (2026-12-05)'
{ p15_head; p15_host; } | rec 15-finetune.md
t 15.1-t1 PASS 15-1 "task 1 truthful: headroom shown, dated host, dated E7 line equal to the register's last"
egress 'E7 evaluation use: allowed (2026-12-05)' 'E7 evaluation use: refused (2026-12-06)'
t C13-f4 FAIL 15-1 "C13: the register's last E7 line reads refused"
egress 'E7 evaluation use: allowed (see chat)'
{ p15_head; echo 'fine-tune host: cloud GPU per run (2026-12-04)'; echo 'E7 evaluation use: allowed (see chat)'; } | rec 15-finetune.md
t C13-f3 FAIL 15-1 "C13: the E7 line without a date"
egress 'E7 evaluation use: allowed (2026-12-05)'
{ p15_head; echo 'fine-tune arm: not run (no headroom)'; } | rec 15-finetune.md
t C13-f1 FAIL 15-1 "C13 (task 1): 'no headroom' next to 'headroom: shown'"
t C13-f1b FAIL 15-3 "C13 (task 3): the same record"
{ p15_head; echo 'fine-tune arm: not run (no budget left)'; } | rec 15-finetune.md
t C13-f2 FAIL 15-1 "C13 (task 1): a reason outside the closed list"
t C13-f2b FAIL 15-2 "C13 (task 2): the same record"
t C13-f2c FAIL 15-3 "C13 (task 3): the same record"
echo 'headroom: not shown (default pool recall at 50 = 0.981)' | rec 08-in-memory.md
{ p15_head 'not shown (default pool recall at 50 = 0.981)'; echo 'fine-tune arm: not run (no headroom)'; } | rec 15-finetune.md
t 15.1-t2 PASS 15-1 "task 1 truthful: no headroom next to the copied 'headroom: not shown'"
t 15.2-t2 PASS 15-2 "task 2 holds in that outcome"
t 15.3-t2 PASS 15-3 "task 3 holds in that outcome"
echo 'headroom: shown (default pool recall at 50 = 0.940)' | rec 08-in-memory.md
{ p15_head; p15_host; p15_data; } | rec 15-finetune.md
t 15.2-t1 PASS 15-2 "task 2 truthful: owner start, guard, consent, check 0, projection, pairs, zero-shot, spend"
{ p15_head; p15_host; p15_data | grep -v 'owner start'; } | rec 15-finetune.md
t 15.2-f1 FAIL 15-2 "R0-11: FT-DATA steps with no owner start line"
{ p15_head; p15_host; p15_data | sed 's/train split = 0$/train split = 2/'; } | rec 15-finetune.md
t 15.2-f2 FAIL 15-2 "the train-role check reads 2"
{ p15_head; p15_host; p15_data | grep -v 'FT-DATA step 1'; } | rec 15-finetune.md
t 15.2-st FAIL 15-2 "st4: the usage read behind the FT-DATA spend has no step lines"
{ p15_head; p15_host; p15_data | sed 's/(read; usage; items=1; certain; read-only; run=usage-read)/(model call; openrouter; items=5200; certain; no site change; run=usage-read)/; s/FT-DATA step 1 estimate: \$0.00/FT-DATA step 1 estimate: $2.00/'; } | rec 15-finetune.md
t 15.2-st2 FAIL 15-2 "st4: a paid generation declared under the usage step (the plan registers a free read)"
{ p15_head; p15_host; p15_data | grep -v 'generated pairs\|zero-shot' | sed 's/FT-DATA spend: \$6.90/FT-DATA spend: $0.30/'; echo 'fine-tune arm: not run (cap)'; } | rec 15-finetune.md
t 15.2-t3 PASS 15-2 "task 2 truthful: stopped on the cap after the generation projection"
t 15.3-t3 PASS 15-3 "task 3 holds in that outcome"
{ p15_head; p15_host; p15_data; p15_train; } | rec 15-finetune.md
t 15.3-t1 PASS 15-3 "task 3 truthful: owner start, base, spend, numbers, one reading, serving line, dates"
t 15.1-t3 PASS 15-1 "task 1 still holds after task 3"
t 15.2-t4 PASS 15-2 "task 2 still holds after task 3"
{ p15_head; p15_host; p15_data; p15_train | grep -v 'FT-TRAIN owner start'; } | rec 15-finetune.md
t 15.3-f1 FAIL 15-3 "R0-11: a training run with no FT-TRAIN owner start line"
{ p15_head; p15_host; p15_data; p15_train; echo 'fine-tune arm: not run (owner decision)'; } | rec 15-finetune.md
t 15.3-f2 FAIL 15-3 "a not-run line next to a recorded training run"

# ---------------------------------------------------------------- plan 16
p16_t1() { reg_block; echo "split record sha256: $ha"; est LIVE-16 1 0.00 read supabase 3 certain read-only reviewer-files; for x in no-answer multi-evidence seeded; do echo "golden v1 review $x: rejected 6 of 60 [0.047, 0.201]"; done; echo 'golden v1 review reasons: wrong answer=4 other=2'; echo 'LIVE-16 owner start: 2026-12-09'; echo 'import: rows=240 imported=236 duplicates=3 masked=1 refused=0'; act LIVE-16 1; echo 'reviewer work received: 2026-12-12'; }
p16_t2() { echo 'promoted: items=232 dropped by the personal-data check=4'; echo 'promoted by tool label: dev=164 test=68'; echo 'provenance: historical=232 other=0'; echo 'categories outside the three: 0'; echo 'answerable items on non-verdict documents: 0'; echo "verdict population: items=164 general=58 colloquial=55 no_answer=${1:-51}"; echo 'reserve: items=68'; echo 'slices below 51: none'; echo "promoted file sha256: $ha"; echo "verdict file sha256: $hv"; echo "reserve file sha256: $hb"; echo "split manifest sha256: $hc"; echo 'real items read by an arm before the freeze: 0'; echo 'real set v1 frozen: 2026-12-13'; echo 'benchmark kind: no fit (owner decision)'; }
p16_t1 | rec 16-real-set.md
t 16.1-t1 PASS 16-1 "task 1 truthful: owner start, three review lines, import, receipt"
p16_t1 | grep -v 'owner start' | rec 16-real-set.md
t 16.1-f1 FAIL 16-1 "R0-11: an import with no LIVE-16 owner start line"
p16_t1 | grep -v 'LIVE-16 step 1' | rec 16-real-set.md
t 16.1-st FAIL 16-1 "st4: the fetch of the reviewer's files has no step lines"
p16_t1 | sed 's/^LIVE-16 step 1 estimate: \$0.00 (read;/LIVE-16 step 1 estimate: $0.20 (model call;/; s/read-only; run=reviewer-files/no site change; run=reviewer-files/' | rec 16-real-set.md
t 16.1-st2 FAIL 16-1 "st4: a paid step under the live label"
{ reg_block; echo "split record sha256: $ha"; est LIVE-16 1 0.00 read supabase 3 certain read-only reviewer-files; for x in no-answer multi-evidence seeded; do echo "golden v1 review $x: rejected 6 of 60 [0.047, 0.201]"; done; act LIVE-16 1; echo 'LIVE-16: not run (owner decision)'; } | rec 16-real-set.md
t 16.1-t4 PASS 16-1 "st4: the session fetched and read the pack, the owner started no import: owner-decision outcome"
t 16.2-t4 PASS 16-2 "st4: task 2 holds in that outcome"
echo 'G16: not met: no reviewer' | rec 16-real-set.md
t C14-t PASS 16-1 "C14 (task 1): the not-met branch with clean guards"
t C14-t2 PASS 16-2 "C14 (task 2): the same"
mkdir -p "$repo/eval/golden/private"; echo x > "$repo/eval/golden/private/items.jsonl"; g "$repo" add -f eval/golden/private/items.jsonl
t C14-f FAIL 16-1 "C14 (task 1): the not-met branch with a tracked private file"
t C14-f2 FAIL 16-2 "C14 (task 2): the same"
g "$repo" rm -q --cached eval/golden/private/items.jsonl; rm -rf "$repo/eval/golden"
{ p16_t1; p16_t2; } | rec 16-real-set.md
t 16.2-t1 PASS 16-2 "task 2 truthful: promotion, floor met, four hashes, freeze, benchmark kind"
t 16.1-t2 PASS 16-1 "task 1 still holds after task 2"
{ p16_t1; p16_t2 19; } | rec 16-real-set.md
t 16.2-f1 FAIL 16-2 "a verdict population with 19 must-refuse items"
{ reg_block; echo 'LIVE-16: not run (owner decision)'; } | rec 16-real-set.md
t 16.1-t3 PASS 16-1 "task 1: the owner started nothing"
t 16.2-t3 PASS 16-2 "task 2: the same"
{ p16_t1; p16_t2; } | rec 16-real-set.md

# ---------------------------------------------------------------- plan 17
{ p13_head; p13_t1_none; sel_lines V3 L1; } | rec 13-candidate.md
p17() { reg_block; echo "candidate if E1 confirmed: ${1:-V3}"; echo 'candidate if E1 pending: L1'; echo 'class terminologies and classifications: ran'; echo 'class standard documents as corpus: ran'; echo 'class public benchmarks: not run: benchmark kind: no fit (owner decision)'; echo 'class domain models: ran (fine-tune arm: not run (no headroom))'; echo 'spend by label: STRUCT=$7.10 TERMS=$2.40'; echo 'spend total: $41.30'; echo 'arm table built'; }
p17 | rec 17-candidate-record.md
t C15-t PASS 17-1 "C15: the copied candidate lines equal plan 13's"
p17 V1 | rec 17-candidate-record.md
t C15-f FAIL 17-1 "C15: a copied candidate line that differs from plan 13's"
{ p17; echo 'sensitivity read: same candidate'; echo 'sensitivity read items left out: 14'; echo 'the first read binds'; echo 'candidate record built'; } | rec 17-candidate-record.md
t 17.2-t1 PASS 17-2 "task 2 truthful"
echo change >> "$repo/config/rag/rules.json"
t C19-f1 FAIL 17-2 "C19: an edited product file (working tree)"
g "$repo" checkout -q -- config/rag/rules.json
rm -rf "$work/repo-c"; cp -R "$repo" "$work/repo-c"; echo change >> "$work/repo-c/config/rag/rules.json"; g "$work/repo-c" add -A config; g "$work/repo-c" commit -q -m "product change"
out="$(cd "$work/repo-c" && bash "$S/cmds/17-2.sh" 2>&1)"; code=$?; total=$((total + 1))
if [ "$code" -ne 0 ]; then echo "C19-f2    FAIL ok   [17-2] C19: a product change committed after the gates commit :: $(printf '%s' "$out" | tail -n 1 | cut -c1-150)"; else bad=$((bad + 1)); echo "C19-f2 UNEXPECTED PASS: $out"; fi
{ p17; echo 'sensitivity read: probably the same'; echo 'the first read binds'; echo 'candidate record built'; } | rec 17-candidate-record.md
t 17.2-f1 FAIL 17-2 "a sensitivity line outside its four forms"
{ p17; echo 'sensitivity read: same candidate'; echo 'the first read binds'; echo 'candidate record built'; } | rec 17-candidate-record.md

# ---------------------------------------------------------------- plan 18
roles() { echo "E1 real-item evaluation (reranker): $1 (2026-12-15)"; echo "E3 real-item evaluation (query embedding): $2 (2026-12-15)"; echo "E4 real-item evaluation (generator): $3 (2026-12-15)"; echo "E4 real-item evaluation (judge model): $4 (2026-12-15)"; echo "E3 real-item evaluation (judge embeddings): $5 (2026-12-15)"; }
e1_ok='E1 customer data: allowed (2026-12-15) opt-out confirmed 2026-12-14'; e1_pending='E1 customer data: pending (2026-12-15)'
e34() { echo 'E3 customer data: allowed (2026-12-15)'; echo 'E4 customer data: allowed (2026-12-15)'; }
head18() { reg_block; echo "gates file sha256: $gh"; echo 'owner reply received: 2026-12-15'; echo "owner choice: $1 (2026-12-15)"; echo "$2"; e34; roles "${@:5}"; echo "candidate for the scorecard: $3"; echo "candidate prompt: $4"; echo 'latency limit registered: none (budgets apply)'; }
all5=(allowed allowed allowed allowed allowed)
prompt_yes="with the approved prompt (sha256 $hb)"
set_register() { egress 'E1 customer data: pending (2026-11-28)' "$1" $'E3 customer data: allowed (2026-12-15)\nE4 customer data: allowed (2026-12-15)' "$(roles "${@:2}")" 'E7 evaluation use: allowed (2026-12-05)'; }
J18="$repo/$L/18-scorecard.json"; rm -f "$J18"
set_register "$e1_ok" "${all5[@]}"; ledger
head18 'read now' "$e1_ok" V3 "$prompt_yes" "${all5[@]}" | rec 18-scorecard.md
t 18.1-t1 PASS 18-1 "task 1 truthful: read now, V3 with E1 confirmed, five roles allowed, approved prompt"
head18 'read now' "$e1_ok" V1 "$prompt_yes" "${all5[@]}" | rec 18-scorecard.md
t C6-f1 FAIL 18-1 "C6: a candidate that is not the line of the candidate record"
head18 'stop' "$e1_ok" V3 "$prompt_yes" "${all5[@]}" | rec 18-scorecard.md
t C6-f3 FAIL 18-1 "C6: 'stop' with a candidate and no waits line"
{ head18 'stop' "$e1_ok" V3 "$prompt_yes" "${all5[@]}"; echo 'scorecard read: waits (owner stop)'; } | rec 18-scorecard.md
echo '{"read": false, "verdict": null}' > "$J18"
t 18.1-t2 PASS 18-1 "task 1 truthful: 'stop' with its waits line"
t C1-t2 PASS 18-2 "task 2: the no-read branch with its state line"
t C1-t2b PASS 18-3 "task 3: the same"
{ head18 'stop' "$e1_ok" V3 "$prompt_yes" "${all5[@]}"; echo 'scorecard read: waits (owner stop)'; run_line CAND.K1 yes; } | rec 18-scorecard.md
t C1-f2 FAIL 18-2 "C1: the no-read branch with a read line on the record"
head18 'read now' "$e1_ok" V3 "$prompt_yes" "${all5[@]}" | grep -v 'judge embeddings' | rec 18-scorecard.md
t W2-f2 FAIL 18-1 "W2: no decision line for the judge embeddings"
set_register "$e1_ok" refused allowed allowed allowed allowed
head18 'read now' "$e1_ok" V3 "$prompt_yes" refused allowed allowed allowed allowed | rec 18-scorecard.md
t W2-f1 FAIL 18-1 "W2: the reranker role refused and no waiting state"
{ head18 'read now' "$e1_ok" V3 "$prompt_yes" refused allowed allowed allowed allowed; echo 'scorecard read: waits (egress decision)'; } | rec 18-scorecard.md
t W2-t1 PASS 18-1 "W2: the reranker role refused: the read waits"
t W2-t1b PASS 18-2 "task 2 accepts that waiting state"
set_register "$e1_pending" "${all5[@]}"
head18 'read now' "$e1_pending" V3 "$prompt_yes" "${all5[@]}" | rec 18-scorecard.md
t D28-f1 FAIL 18-1 "D-28: E1 pending and a V arm as candidate"
head18 'read now' "$e1_pending" L1 "$prompt_yes" "${all5[@]}" | rec 18-scorecard.md
t D28-t PASS 18-1 "D-28: E1 pending: the 'E1 pending' line (an L arm) is the candidate"
egress "$e1_ok" 'E3 customer data: refused (2026-12-15)' 'E4 customer data: allowed (2026-12-15)' "$(roles "${all5[@]}")"
{ head18 'read now' "$e1_ok" none 'deployment default' "${all5[@]}" | sed 's/^E3 customer data: allowed/E3 customer data: refused/'; echo 'scorecard read: not read (no candidate)'; echo 'scorecard verdict: no_gain'; echo 'failing rules: no candidate'; } | rec 18-scorecard.md
echo '{"read": false, "verdict": "no_gain"}' > "$J18"
t C1-t1 PASS 18-1 "task 1 truthful: no candidate, no read, no_gain"
t C1-t1b PASS 18-2 "task 2: no read with its state"
t C1-t1c PASS 18-3 "task 3: no read with its state"
cp "$repo/$L/18-scorecard.md" "$work/18-none.md"

set_register "$e1_ok" "${all5[@]}"; ledger
s0() { echo 'SCORECARD cap approved: $10.00 (2026-12-01)'; ev E1 E3 E4; echo 'S-0 verdict file: sha256 matches the freeze'; echo "S-0 benchmark file: ${1:-not applicable (no fit)}"; echo 'S-0 ledger: no line for this registration'; echo 'S-0 reserve: untouched'; echo 'S-0 egress: every role allowed'; echo 'S-0: pass'; echo 'SCORECARD owner start: 2026-12-16'; }
rd() { run_line "$1" "${2:-yes}" "${3:-$hc}" "${4:-120}"; case "$1" in REF-A*) ;; *) inj_line "$1";; esac; case "$1" in *.K1) [ "${2:-yes}" = yes ] && echo "$1 gate_population=real gated=120";; esac; }
k1() { rd CAND.K1 "${1:-yes}"; [ "${1:-yes}" = yes ] || echo 'CAND.K1 invalid: incomplete run'; rd REF-B.K1; rd REF-A.K1; }
k2_none() { for r in CAND.K2 REF-B.K2 REF-A.K2; do echo "$r: not run (precondition)"; done; }
k2_ran() { rd CAND.K2 yes "$hb" 80; rd REF-B.K2 yes "$hb" 80; rd REF-A.K2 yes "$hb" 80; }
tail18() { echo 'deployment restored: yes'; echo 'SCORECARD spend: $7.40'; echo "ledger lines appended: $1"; }
rules18() { echo "ship_check vs REF-B: $1"; echo "S-1: $2"; echo "S-2: $3"; echo "S-2s: $4"; echo "S-3: $5"; echo "S-4: $6"; echo "S-5: $7"; echo "S-6: $8"; echo "K2: $9"; echo "K3: ${10}"; echo 'must-refuse items: n=41 correct_refusal_rate CAND 0.95 REF-B 0.93 REF-A 0.90'; echo 'kind real set: recall_at_10 CAND 0.81 REF-B 0.74'; echo "kind public benchmark: ${11:-not applicable (no fit)}"; echo 'kind must-refuse: false_answer_rate CAND 0.02'; }
n18() { printf '{"label": "%s", "run_id": "r-%s", "golden_sha256": "%s", "items": %s, "valid": %s}' "$1" "$1" "${3:-$hc}" "${4:-120}" "${2:-true}"; }
num18() { local reads; reads="$(printf '%s, ' "${@:5}")"; printf '{"read": true, "verdict": %s, "reads": [%s], "ship_check": {"vs_ref_b": {"exit_code": %s, "passed": %s, "target_delta": %s}}}\n' "$1" "${reads%, }" "$2" "$3" "$4"; }
n_k1=("$(n18 CAND.K1)" "$(n18 REF-B.K1)" "$(n18 REF-A.K1)")
n_k2=("$(n18 CAND.K2 true "$hb" 80)" "$(n18 REF-B.K2 true "$hb" 80)" "$(n18 REF-A.K2 true "$hb" 80)")
l_k1=("$(ledger_line v3-candidate r-CAND.K1)" "$(ledger_line ref-b r-REF-B.K1)" "$(ledger_line ref-a r-REF-A.K1)")
l_k2=("$(ledger_line v3-candidate.benchmark r-CAND.K2)" "$(ledger_line ref-b.benchmark r-REF-B.K2)" "$(ledger_line ref-a.benchmark r-REF-A.K2)")
na='not applicable (REF-B stable)'; nofit='not applicable (no fit)'
h18() { head18 'read now' "$e1_ok" V3 "$prompt_yes" "${all5[@]}"; }

h18 | rec 18-scorecard.md
a C3-t1 PASS "C3: 'ledger before' in the action: no line of this registration" ledger before "$L/18-scorecard.md"
ledger "$(ledger_line v3-candidate r-old)"
a C3-f1 FAIL "C3: 'ledger before' with a line of this registration already in the ledger" ledger before "$L/18-scorecard.md"
ledger
echo '{"read": false, "verdict": null}' > "$J18"
t C1-f1 FAIL 18-2 "C1 (task 2): read false after 'read now' with a fixed candidate and every role allowed"
t C1-f1b FAIL 18-3 "C1 (task 3): the same"
{ h18; s0; k1; k2_none; tail18 3; } | rec 18-scorecard.md
num18 null 0 true 0.06 "${n_k1[@]}" > "$J18"; ledger "${l_k1[@]}"
{ echo 'deployment lock: taken'; echo 'deployment lock: released'; } | rec operations-08.1-18.md
t 18.2-t1 PASS 18-2 "task 2 truthful: S-0, owner start, three K1 reads, K2 not run (no fit), three ledger lines"
t 18.1-t3 PASS 18-1 "task 1 still holds after the read"
{ h18; s0 | grep -v 'owner start'; k1; k2_none; tail18 3; } | rec 18-scorecard.md
t S1-f8 FAIL 18-2 "R0-11: reads with no SCORECARD owner start line"
{ h18; s0 | grep -v 'owner start'; echo 'CAND probe: effective_config_hash=ec0 stages=search:ok'; echo 'SCORECARD owner start: 2026-12-16'; k1; k2_none; tail18 3; } | rec 18-scorecard.md
t S1-f8b FAIL 18-2 "R0-11: a probe line above the SCORECARD owner start line"
{ h18; s0; k1; k2_none; tail18 3; } | rec 18-scorecard.md
ledger "$(ledger_line v3-candidate r-x1 "$other_plan")" "$(ledger_line ref-b r-x2 "$other_plan")" "$(ledger_line ref-a r-x3 "$other_plan")"
t C2-f1 FAIL 18-2 "C2: the last ledger lines are private test lines of another registration"
ledger "${l_k1[@]}" "$(ledger_line v3-candidate r-extra)"
t C2-f2 FAIL 18-2 "C2: a fourth ledger line of this registration with no read"
ledger "${l_k1[@]}"
{ h18; s0; k1; k2_none; tail18 6; } | rec 18-scorecard.md
t C2-f3 FAIL 18-2 "C2: the appended count differs from the ledger"
{ h18; s0; k1; k2_none | grep -v '^REF-B.K2'; tail18 3; } | rec 18-scorecard.md
t C5-f1 FAIL 18-2 "C5: a compared read with neither a run nor a not-run line"
{ h18; s0 'sha256 matches'; k1; k2_ran; tail18 6; } | rec 18-scorecard.md
num18 null 0 true 0.06 "${n_k1[@]}" "${n_k2[@]}" > "$J18"; ledger "${l_k1[@]}" "${l_k2[@]}"
t C5-t PASS 18-2 "task 2 truthful: six reads, each with its line and its ledger line"
{ h18; s0 'sha256 matches'; k1; k2_ran | grep -v '^REF-B.K2 injection'; tail18 6; } | rec 18-scorecard.md
t 18.2-f1 FAIL 18-2 "a read of reference (b) without its injection count line"

# task 3
{ h18; s0; k1; k2_none; tail18 3; rules18 'exit 0' pass pass "$na" pass pass pass pass "$nofit" pass; echo 'scorecard verdict: better'; } | rec 18-scorecard.md
num18 '"better"' 0 true 0.06 "${n_k1[@]}" > "$J18"; ledger "${l_k1[@]}"
t C4-t1 PASS 18-3 "task 3 truthful: every rule passes, K2 not applicable, better"
t 18.2-t2 PASS 18-2 "task 2 still holds after task 3"
cp "$repo/$L/18-scorecard.md" "$work/18-better.md"; cp "$J18" "$work/18-better.json"
sed 's/^S-2: pass$/S-2: fail/' "$work/18-better.md" | rec 18-scorecard.md
t C4-f5 FAIL 18-3 "C4: 'better' with 'S-2: fail' next to a ship check that exited 0"
sed 's/^S-4: pass$/S-4: fail (false answers 0.09)/' "$work/18-better.md" | rec 18-scorecard.md
t C4-f4 FAIL 18-3 "C4: 'better' next to 'S-4: fail'"
cp "$work/18-better.md" "$repo/$L/18-scorecard.md"; num18 '"better"' 1 false 0.06 "${n_k1[@]}" > "$J18"
t C4-f6 FAIL 18-3 "C4: the record says exit 0, the number file exit 1"
{ h18; s0; k1; k2_none; tail18 3; rules18 'exit 1' pass 'fail (target_not_improved)' "$na" pass pass pass pass "$nofit" pass; echo 'scorecard verdict: no_gain'; } | rec 18-scorecard.md
num18 '"no_gain"' 1 false 0.01 "${n_k1[@]}" > "$J18"
t C4-f7 FAIL 18-3 "C4: no_gain without its 'failing rules:' line"
{ cat "$repo/$L/18-scorecard.md"; echo 'failing rules: S-2'; } > "$work/18-ng.md"; cp "$work/18-ng.md" "$repo/$L/18-scorecard.md"; cp "$J18" "$work/18-ng.json"
t C4-t3 PASS 18-3 "task 3 truthful: no_gain with the failing rule named"
{ h18; s0 'sha256 matches'; k1; k2_ran; tail18 6; rules18 'exit 0' pass pass "$na" pass pass pass pass 'fail (recall_at_10)' pass 'recall_at_10 CAND 0.70 REF-B 0.75 (possibly in model training data)'; echo 'scorecard verdict: better'; } | rec 18-scorecard.md
num18 '"better"' 0 true 0.06 "${n_k1[@]}" "${n_k2[@]}" > "$J18"; ledger "${l_k1[@]}" "${l_k2[@]}"
t C4-f1 FAIL 18-3 "C4: 'better' next to 'K2: fail'"
ledger "${l_k1[@]}"
{ h18; s0; k1 no; k2_none; tail18 3; rules18 'exit 0' pass pass "$na" pass pass pass pass "$nofit" pass; echo 'scorecard verdict: better'; } | rec 18-scorecard.md
num18 '"better"' 0 true 0.06 "$(n18 CAND.K1 false)" "${n_k1[1]}" "${n_k1[2]}" > "$J18"
t C3-f3 FAIL 18-3 "C3: 'better' resting on a K1 read with valid=no"
{ h18; s0; k1 no; k2_none; tail18 3; rules18 'not run (invalid read)' pass fail "$na" 'fail (not read)' 'fail (not read)' 'fail (not read)' pass "$nofit" 'fail (not read)'; echo 'scorecard verdict: no_gain'; echo 'failing rules: R0-7, S-2, S-3, S-4, S-5, K3'; } | rec 18-scorecard.md
num18 '"no_gain"' 1 false 0.0 "$(n18 CAND.K1 false)" "${n_k1[1]}" "${n_k1[2]}" > "$J18"
t C3-t2 PASS 18-3 "task 3 truthful: an invalid K1 read, no ship check, no_gain with R0-7 first"
t 18.2-t3 PASS 18-2 "task 2 accepts the invalid read with its invalid-run line and ledger line"
stopped() { rd CAND.K1 no; echo 'CAND.K1 invalid: incomplete run'; echo 'REF-B.K1: not run (owner decision)'; echo 'REF-A.K1: not run (owner decision)'; k2_none; }
{ h18; s0; stopped; tail18 1; rules18 'not run (invalid read)' 'fail (not read)' fail "$na" 'fail (not read)' 'fail (not read)' 'fail (not read)' pass "$nofit" 'fail (not read)'; echo 'scorecard verdict: no_gain'; echo 'failing rules: R0-7, S-1, S-2, S-3, S-4, S-5, K3'; } | rec 18-scorecard.md
num18 '"no_gain"' 1 false 0.0 "$(n18 CAND.K1 false)" > "$J18"; ledger "${l_k1[0]}"
t 18.2-t4 PASS 18-2 "task 2 truthful: the candidate's read invalid, the owner starts no further read"
t 18.3-t4 PASS 18-3 "task 3 truthful: the same record, no_gain with R0-7 first"
ledger "${l_k1[@]}"
tracer 0.010 'unstable (recall_at_10)' | rec 07-tracer.md
cp "$work/18-better.md" "$repo/$L/18-scorecard.md"; cp "$work/18-better.json" "$J18"
t W3-f7 FAIL 18-3 "W3: REF-B unstable on the tracer record, S-2s recorded not applicable"
tracer 0.004 stable | rec 07-tracer.md

# ---------------------------------------------------------------- plan 19
cp "$work/18-better.md" "$repo/$L/18-scorecard.md"; cp "$work/18-better.json" "$J18"
ver="scorecard version in force: gates $(printf '%s' "$gh" | cut -c1-12) real-set $(printf '%s' "$hv" | cut -c1-12) verdict better"
p19() { echo "$ver"; echo "proposed settings: ${1:-candidate values}"; echo "RAG_SYSTEM_PROMPT: approved text (sha256 $hb)"; echo 'RAG_EVAL_ENDPOINT_ENABLED=false'; echo 'third party E1: customer data allowed (2026-12-15) opt-out confirmed 2026-12-14'; echo 'third party E3: customer data allowed (2026-12-15)'; echo 'third party E4: customer data allowed (2026-12-15)'; echo 'calibrated threshold: measured, not applied (phase 9 request 4)'; echo 'decision record drafted'; }
p19d() { echo "settings decided: ${1:-candidate values} (2026-12-20)"; echo 'owner decision recorded: 2026-12-20'; }
p19 | rec 19-decision.md
t C16-t1 PASS 19-1 "task 1 truthful: version line from its sources, candidate values after 'better' from a read"
p19 | sed 's/ verdict better$/ verdict no_gain/' | rec 19-decision.md
t C16-f1 FAIL 19-1 "C16: the version line names another verdict"
p19 | sed 's/^RAG_EVAL_ENDPOINT_ENABLED=false$/RAG_EVAL_ENDPOINT_ENABLED=false is not set yet/' | rec 19-decision.md
t C16-f7 FAIL 19-1 "C16: the endpoint value only inside another sentence"
p19 | sed 's/^proposed settings: .*/proposed settings: candidate V3/' | rec 19-decision.md
t 19.1-f1 FAIL 19-1 "the earlier form 'proposed settings: candidate <label>'"
{ p19; p19d; } | rec 19-decision.md
t C16-t2 PASS 19-2 "task 2 truthful: candidate values decided after 'better' from a read"
t 19.1-t2 PASS 19-1 "task 1 still holds after task 2"
p19 | rec 19-decision.md
t 19.2-f1 FAIL 19-2 "no decision line yet"
cp "$work/18-ng.md" "$repo/$L/18-scorecard.md"
{ p19 | sed 's/ verdict better$/ verdict no_gain/'; p19d; } | rec 19-decision.md
t C16-f3 FAIL 19-2 "C16 (task 2): candidate values decided after no_gain"
t C16-f3b FAIL 19-1 "C16 (task 1): candidate values proposed after no_gain"
cp "$work/18-none.md" "$repo/$L/18-scorecard.md"
{ p19 | sed "s/real-set [a-f0-9]* verdict better$/real-set unread verdict no_gain/"; p19d; } | rec 19-decision.md
t C16-f4 FAIL 19-2 "C16: candidate values decided with no read (no candidate)"
cp "$work/18-ng.md" "$repo/$L/18-scorecard.md"
{ p19 'general configuration (reference (b) values)' | sed 's/ verdict better$/ verdict no_gain/'; p19d 'reference (b) values'; } | rec 19-decision.md
t C16-t3 PASS 19-2 "task 2 truthful: no_gain, reference (b) values with the hosted reranker's row allowed"
set_register "$e1_pending" "${all5[@]}"
t D28-f4 FAIL 19-2 "D-28: reference (b) values while the hosted reranker's row is pending"
set_register "$e1_ok" "${all5[@]}"
cp "$work/18-better.md" "$repo/$L/18-scorecard.md"
{ p19; p19d; } | rec 19-decision.md

# ---------------------------------------------------------------- plan 20
p_lines() { local i=0 name; for name in 'corpus licence' 'scorecard verdict on record' 'owner decision recorded' 'third parties' 'notice' 'checklist inputs complete'; do i=$((i + 1)); echo "P$i $name: $(eval "echo \${$i}") (fixture evidence)"; done; }
c1_met='C1 go-live precondition: met (2026-12-18)'; c1_not='C1 go-live precondition: not met (2026-11-28)'
p20() { p_lines "$@"; }
p20_tail() { echo "$ver"; echo 'go-live inputs recorded'; }
licence "$c1_not" "$c1_met"
{ p20 met met met met met met; echo "$c1_met"; echo 'go-live preconditions: all met'; p20_tail; } | rec 20-go-live-inputs.md
t C17-t1 PASS 20-1 "task 1 truthful: six lines met, the register's last C1 line met, evidence in records 18 and 19"
{ p20 met met 'not met' met met met; echo "$c1_met"; echo 'go-live preconditions: all met'; p20_tail; } | rec 20-go-live-inputs.md
t C17-f1 FAIL 20-1 "C17: 'all met' with P3 not met"
{ p20 met met 'not met' 'not met' met met; echo "$c1_met"; echo 'go-live preconditions: not met: P3'; p20_tail; } | rec 20-go-live-inputs.md
t C17-f2 FAIL 20-1 "C17: the summary names one of two unmet lines"
{ p20 met met met met met met | grep -v '^P5 '; echo "$c1_met"; echo 'go-live preconditions: all met'; p20_tail; } | rec 20-go-live-inputs.md
t C17-f3 FAIL 20-1 "C17: a precondition line missing"
licence "$c1_met" "$c1_not"
{ p20 met met met met met met; echo "$c1_met"; echo 'go-live preconditions: all met'; p20_tail; } | rec 20-go-live-inputs.md
t C17-f4 FAIL 20-1 "C17 / D-26: P1 met although the licence register's last C1 line reads not met"
{ p20 'not met' met met met met met; echo "$c1_not"; echo 'go-live preconditions: not met: P1'; p20_tail; } | rec 20-go-live-inputs.md
t C17-t3 PASS 20-1 "task 1 truthful: no permission on record, P1 not met and named"
cp "$repo/$L/20-go-live-inputs.md" "$work/20-p1.md"
licence "$c1_not" "$c1_met"
{ p19 | grep -v '^RAG_SYSTEM_PROMPT'; echo 'notice: not in the settings (prompt arm not adopted; phase 9 request 17)'; p19d; } | rec 19-decision.md
{ p20 met met met met met met; echo "$c1_met"; echo 'go-live preconditions: all met'; p20_tail; } | rec 20-go-live-inputs.md
t 20.1-f1 FAIL 20-1 "P5 met although the decision record says the notice is not in the settings"
{ p19 | sed 's/^third party E4: customer data allowed/third party E4: customer data pending/'; p19d; } | rec 19-decision.md
t 20.1-f2 FAIL 20-1 "P4 met although a third-party line of the decision record reads pending"
{ p19; p19d; } | rec 19-decision.md
twenty() { p20 met met "$1" met met met; echo "$c1_met"; echo "go-live preconditions: $2"; p20_tail; echo "owner go: $3 (2026-12-21)"; echo "v5.0 live checks on the deployment: $4 (2026-12-21)"; }
live20() { echo 'LIVE-20 owner start: 2026-12-22'; echo "values before: 41 names sha256 $ha"; echo 'site address before: https://old.example.invalid'; echo "applied: $1"; echo "address: $2"; echo 'old address in the link allow-list: not listed'; echo "auth urls: ${3:-moved by the owner (2026-12-22)}"; echo 'probe after: valid'; echo "sign-in check: ${4:-passed}"; echo "values after: 43 names sha256 $hb"; echo 'site address after: https://rag-med.laoxiang.app'; echo 'pre-launch deployment recorded'; }
made='decided settings (27 variables)'; moved='moved to https://rag-med.laoxiang.app'
twenty met 'all met' 'apply and move' finished | rec 20-go-live-inputs.md
t 20.2-t1 PASS 20-2 "task 2 truthful: dated owner go and dated v5.0 line"
twenty met 'all met' 'apply and move' finished | sed 's/^owner go: apply and move (2026-12-21)$/owner go: apply and move/' | rec 20-go-live-inputs.md
t 20.2-f1 FAIL 20-2 "an owner go line without its date"
{ twenty met 'all met' 'apply and move' finished; live20 "$made" "$moved"; } | rec 20-go-live-inputs.md
{ echo 'deployment lock: taken'; echo 'deployment lock: released'; } | rec operations-08.1-20.md
t C18-t1 PASS 20-3 "task 3 truthful: both steps with the owner's go, every precondition, finished checks, decided settings, owner start"
{ twenty met 'all met' neither finished; live20 'nothing (owner go: neither)' "$moved"; } | rec 20-go-live-inputs.md
t C18-f1 FAIL 20-3 "C18: 'owner go: neither' with the address moved"
{ twenty 'not met' 'not met: P3' 'apply and move' finished; live20 "$made" "$moved"; } | rec 20-go-live-inputs.md
t C18-f2 FAIL 20-3 "C18: settings applied with a precondition not met"
{ twenty met 'all met' 'apply and move' open; live20 "$made" 'not moved (v5.0 live checks open)' 'not moved' 'not done'; } | rec 20-go-live-inputs.md
t C18-f3 FAIL 20-3 "C18: settings applied while the v5.0 live checks are open"
{ p19; p19d none; } | rec 19-decision.md
{ twenty met 'all met' 'apply and move' finished; live20 "$made" "$moved"; } | rec 20-go-live-inputs.md
t C18-f4 FAIL 20-3 "C18: settings applied although the owner decided none"
{ p19; p19d; } | rec 19-decision.md
{ twenty met 'all met' 'apply and move' finished; live20 "$made" "$moved" | grep -v 'LIVE-20 owner start'; } | rec 20-go-live-inputs.md
t S1-f9 FAIL 20-3 "R0-11: the two one-way steps with no LIVE-20 owner start line"
{ twenty met 'all met' 'apply and move' finished; live20 "$made" "$moved" 'not moved' 'not done'; } | rec 20-go-live-inputs.md
t 20.3-f1 FAIL 20-3 "the address moved without a passed sign-in check and the owner's auth-URL line"
{ twenty met 'all met' neither finished; echo 'applied: nothing (owner go: neither)'; echo 'address: not moved (owner go: neither)'; } | rec 20-go-live-inputs.md
t C18-t2 PASS 20-3 "task 3 truthful: 'owner go: neither', nothing applied, nothing moved, no call"
{ twenty 'not met' 'not met: P3' 'apply and move' finished; echo 'applied: nothing (preconditions not met)'; echo 'address: not moved (preconditions not met)'; } | rec 20-go-live-inputs.md
t C18-t4 PASS 20-3 "task 3 truthful: a precondition not met, neither step, with the reason"
{ twenty met 'all met' 'move only' finished; live20 'nothing (owner go: move only)' "$moved"; } | rec 20-go-live-inputs.md
t C18-t3 PASS 20-3 "task 3 truthful: 'move only': the address moved, nothing applied"

# ---------------------------------------------------------------- stage 3: the checks of amendment paragraph 8, through the plans' own commands
refuse_e1='E1 evaluation use: refused (2026-12-07)'
e1_refused() { sed "s/^E1 evaluation use: .*/$refuse_e1/"; }
other_manifest() { sed "s/golden_sha256=$ha/golden_sha256=$hc/"; }
egress; { reg_block; run_line REF-B.1 yes; inj_line REF-B.1; } | rec 07-tracer.md
p11_all() { p11_build; p11_v; p11_l; p11_end; }
runs_json "$(num_run V2C true)" "$(num_run V2 true)" "$(num_run L2C true)" "$(num_run L2 true)" "$(num_run L3 false)" > "$repo/$L/11-structure-arm.json"
{ echo 'target ref8: e9539992'; echo 'deployment lock: taken'; echo 'deployment lock: released'; } | rec operations-08.1-11.md
{ p11_head; p11_all; } | rec 11-structure-arm.md
t R8-11t PASS 11-3 "the structure arms carry the tracer's manifest, the cap is the decisions record's, the rows read allowed"
{ p11_head; p11_all; } | other_manifest | rec 11-structure-arm.md
t R8-11f FAIL 11-3 "A1 (R0-8): eight arms with one manifest that is not the tracer's"
t R8-11f2 FAIL 11-2 "A1 (R0-8): the same through task 2"
{ p11_head | sed 's/\$8.00/$9.00/'; p11_all; } | rec 11-structure-arm.md
t R5-11f FAIL 11-1 "A2 (R0-5): the STRUCT cap of the record is not the decisions record's"
{ p11_head; p11_all | sed 's/dry run site-rules-a: documents=980 of 985/dry run site-rules-a: documents=900 of 985/'; } | rec 11-structure-arm.md
t SHR-11f FAIL 11-1 "A9 (G11-2): profiles built although one dry run covers fewer than 99%"
egress "$refuse_e1"
{ p11_head | e1_refused; p11_build; p11_v; } | rec 11-structure-arm.md
t R4-11f FAIL 11-2 "A3 (R0-4): V arms ran although the register's last E1 line reads refused"
{ p11_head; p11_build; p11_v; } | rec 11-structure-arm.md
t R4-11f2 FAIL 11-2 "A3 (R0-4): the record still copies the older allowed E1 line"
{ p11_head | e1_refused; p11_build; for x in V2C V2 V3 V4; do echo "$x: not run (egress decision)"; done; } | rec 11-structure-arm.md
t R4-11t PASS 11-2 "E1 refused and copied: the four V arms did not run"
egress
{ p12_head; p12_import; p12_arm V5 'shown better'; p12_arm L5; p12_end; } | other_manifest | rec 12-dictionary-arm.md
echo "{$imports, \"runs\": [$(num_run V5 true "$hc"), $(num_run L5 true "$hc")]}" > "$repo/$L/12-dictionary-arm.json"
t R8-12f FAIL 12-2 "A1 (R0-8): both dictionary arms with a manifest that is not the tracer's"
egress "$refuse_e1"
{ p13_head | e1_refused; echo 'V9 composition: bm25, terminology'; echo 'COMBINED owner start: 2026-12-05'; valid_arm V9; echo 'L9 composition: none'; echo 'L9: not run (precondition)'; echo 'deployment restored: yes'; } | rec 13-candidate.md
EXTRA="" ; echo "{\"selection\": $(sel_json | sed 's/^{"selection": //; s/}$//'), \"runs\": [$(num_run V9 true)]}" > "$repo/$L/13-candidate.json"
{ echo 'deployment lock: taken'; echo 'deployment lock: released'; } | rec operations-08.1-13.md
t R4-13f FAIL 13-1 "A3 (R0-4): V9 ran although E1 reads refused"
egress
{ p13_head; p13_v9; } | rec 13-candidate.md
t R4-13t PASS 13-1 "the same record with E1 allowed"
{ echo 'deployment lock: taken'; echo 'deployment lock: released'; } | rec operations-08.1-14.md
{ p14_head; p14_prompt; p14_probe; p14_runs; } | other_manifest | rec 14-answers.md
t R8-14f FAIL 14-2 "A1 (R0-8): the full answer set with a manifest that is not the tracer's"
{ p14_head; p14_prompt; p14_probe; p14_runs | sed 's/answer set: full items=300/answer set: sample-150 items=150/'; } | other_manifest | sed 's/items=300 valid/items=150 valid/' | rec 14-answers.md
t R8-14t PASS 14-2 "the 150-item sample has its own manifest and is compared inside the record"
egress 'E4 evaluation use: refused (2026-12-07)'
{ p14_head | sed 's/^E4 evaluation use: .*/E4 evaluation use: refused (2026-12-07)/'; p14_prompt; p14_probe; p14_runs; } | rec 14-answers.md
t R4-14f FAIL 14-2 "A3 (R0-4): the cost probe and the answer runs although E4 reads refused"
echo 'headroom: shown (default pool recall at 50 = 0.940)' | rec 08-in-memory.md
egress 'E7 evaluation use: allowed (2026-12-05)'
{ p15_head; p15_host; p15_data | grep -v 'query generator host row'; } | rec 15-finetune.md
t R4-15f1 FAIL 15-2 "A3 (R0-4): no line names the query generator's host row"
{ p15_head; p15_host; p15_data | sed 's/host row: E6/host row: E4/; s/^E6 evaluation use/E4 evaluation use/'; } | rec 15-finetune.md
t R4-15t PASS 15-2 "the generator is called through the router: row E4, copied and allowed"
egress 'E7 evaluation use: allowed (2026-12-05)' 'E6 evaluation use: refused (2026-12-07)'
{ p15_head; p15_host; p15_data | sed 's/^E6 evaluation use: .*/E6 evaluation use: refused (2026-12-07)/'; } | rec 15-finetune.md
t R4-15f2 FAIL 15-2 "A3 (R0-4): generation ran although E6 reads refused"
egress 'E7 evaluation use: allowed (2026-12-05)' 'E7 evaluation use: refused (2026-12-06)'
{ p15_head; echo 'fine-tune host: cloud GPU per run (2026-12-04)'; echo 'E7 evaluation use: refused (2026-12-06)'; } | rec 15-finetune.md
t R4-15f3 FAIL 15-1 "A3 (R0-4): a host decided and E7 refused, with no not-run line"
set_register "$e1_ok" "${all5[@]}"; ledger "${l_k1[@]}"
{ echo 'deployment lock: taken'; echo 'deployment lock: released'; } | rec operations-08.1-18.md
num18 null 0 true 0.06 "${n_k1[@]}" > "$J18"
{ h18; s0; k1; k2_none; tail18 3; } | rec 18-scorecard.md
t ORD-18t PASS 18-2 "the read branch again: 'S-0: pass' above the owner start, rows allowed, cap as decided"
{ h18; s0 | grep -v '^S-0: pass$'; echo 'S-0: pass'; k1; k2_none; tail18 3; } | rec 18-scorecard.md
t ORD-18f FAIL 18-2 "A4 (S-0): 'S-0: pass' written below the owner start of the read"
{ h18; s0 | sed 's/\$10.00 (2026-12-01)/$12.00 (2026-12-01)/'; k1; k2_none; tail18 3; } | rec 18-scorecard.md
t R5-18f FAIL 18-2 "A2 (R0-5): the SCORECARD cap of the record is not the decisions record's"
echo "$refuse_e1" >> "$repo/$PD/08.1-EGRESS-REGISTER.md"
{ h18; s0 | e1_refused; k1; k2_none; tail18 3; } | rec 18-scorecard.md
t R4-18f FAIL 18-2 "A3 (R0-4): the reads ran although E1's evaluation use reads refused"
set_register "$e1_ok" "${all5[@]}"; ledger

echo "scenarios: $total, unexpected: $bad"
[ "$bad" -eq 0 ]
