#!/usr/bin/env bash
# Self-test of configs/check_record.sh (Phase 8.1; the scenario table is 08.1-GUARD-TESTS.md).
#
#   bash 08.1-GUARD-SELFTEST.sh [<directory>]
#
# Builds its own scratch git repository in a new sub-directory of <directory> (default: the system temp directory),
# copies this phase's gates file and configs/ into it, writes fabricated registers and records (invented labels and
# numbers only) and runs every scenario: a record that states something false must FAIL, a truthful one must PASS.
# Prints one line per scenario (id, result, scenario, and in brackets the text the check printed) and exits 1 on any
# unexpected result. Writes nothing outside the scratch directory, which must not lie inside a git working tree.
# Needs bash, git, python3, sha256sum. The sections of amendment paragraphs 16 and 18 also read the plan files 08.1-01 to 08.1-21, the two
# registers and plan-tests/chk5/ of this phase directory.
set -u

phase="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
parent="${1:-${TMPDIR:-/tmp}}"
mkdir -p "$parent" || exit 2
if git -C "$parent" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "refusing: $parent lies inside a git working tree"
  exit 2
fi
work="$(mktemp -d "$parent/guard-selftest.XXXXXX")" || exit 2
work="$(cd "$work" && pwd -P)"
base="$work/base"
P="plans/phase"
rec="$work/records"
mkdir -p "$rec"

g() { git -C "$1" -c user.name=selftest -c user.email=selftest@example.invalid -c commit.gpgsign=false -c core.hooksPath=/dev/null "${@:2}"; }
chk() { bash "$base/$P/configs/check_record.sh" "$@"; }
hex() { printf '%064d' 0 | tr 0 "$1"; }
ha="$(hex a)"; hb="$(hex b)"; hc="$(hex c)"; hv="$(hex d)"

total=0
unexpected=0
# t <id> <PASS|FAIL> <text the output must hold> <what> <command...>
t() {
  local id="$1" want="$2" text="$3" what="$4" out code got
  shift 4
  out="$("$@" 2>&1)"
  code=$?
  if [ "$code" -eq 0 ]; then got=PASS; else got=FAIL; fi
  total=$((total + 1))
  if [ "$got" = "$want" ] && printf '%s' "$out" | grep -qF -- "$text"; then
    printf '%-6s %-4s as expected  %s  [%s]\n' "$id" "$got" "$what" "$text"
  else
    unexpected=$((unexpected + 1))
    printf '%-6s UNEXPECTED (got %s, expected %s with "%s")  %s\n       output: %s\n' "$id" "$got" "$want" "$text" "$what" "$out"
  fi
}

# ---- the scratch repository ---------------------------------------------------------------------------------------------

mkdir -p "$base"
g "$base" init -q -b main
for path in src/app.ts rag-sidecar/app.py eval/src/tool.py eval/config/noise.json scripts/run.js tests/a.test.ts config/rag/rules.json supabase/setup.sql docs/readme.md; do
  mkdir -p "$base/$(dirname "$path")"
  echo "fixture $path" > "$base/$path"
done
echo "eval/golden/private/" > "$base/.gitignore"
mkdir -p "$base/eval/decisions" "$base/eval/reports"
other_plan="$(hex 9)"
ledger_other='{"config_name": "confirm", "golden_set": "private", "plan_sha256": "'"$other_plan"'", "registered": true, "run_id": "other-1", "split": "test", "used_at": "2026-11-28T02:12:39Z"}'
echo "$ledger_other" > "$base/eval/decisions/test-split-ledger.jsonl"
g "$base" add -A
g "$base" commit -q -m "product fixture"
first="$(g "$base" rev-parse HEAD)"

mkdir -p "$base/$P"
cp "$phase/08.1-GATES.md" "$base/$P/08.1-GATES.md"
cp -R "$phase/configs" "$base/$P/configs"
printf '# egress register (fixture)\n\n## Decisions log\n\n' > "$base/$P/08.1-EGRESS-REGISTER.md"
printf '# licence register (fixture)\n\n## Decisions log\n\n' > "$base/$P/08.1-LICENCE-REGISTER.md"
g "$base" add -A
g "$base" commit -q -m "gates and configs"
gc="$(g "$base" rev-parse HEAD)"
gh="$(sha256sum "$base/$P/08.1-GATES.md" | cut -d' ' -f1)"

egress() { { printf '# egress register (fixture)\n\n## Decisions log\n\n'; printf '%s\n' "$@"; } > "$base/$P/08.1-EGRESS-REGISTER.md"; }
licence() { { printf '# licence register (fixture)\n\n## Decisions log\n\n'; printf '%s\n' "$@"; } > "$base/$P/08.1-LICENCE-REGISTER.md"; }
ledger() { { echo "$ledger_other"; [ "$#" -eq 0 ] || printf '%s\n' "$@"; } > "$base/eval/decisions/test-split-ledger.jsonl"; }
ledger_line() { printf '{"config_name": "%s", "golden_set": "private", "plan_sha256": "%s", "registered": true, "run_id": "%s", "split": "test", "used_at": "2026-12-16T10:00:00Z"}' "$1" "${3:-$gh}" "$2"; }
copy_repo() { rm -rf "$work/$1"; cp -R "$base" "$work/$1"; }
in_copy() { bash "$work/$1/$P/configs/check_record.sh" "${@:2}"; }
run_line() { printf '%s run: id=%s golden_sha256=%s run_config_hash=rc1 effective_config_hash=ec1 items=%s valid=%s\n' "$1" "$2" "${4:-$ha}" "${5:-300}" "$3"; }
inj_line() { printf '%s injection: traces checked=300 chunks flagged=2 chunks dropped=2 traces with a drop=2 refused injection_filtered=0\n' "$1"; }
# swap <file> <new file> <sed expression>...
swap() { local from="$1" to="$2"; shift 2; local args=(); for e in "$@"; do args+=(-e "$e"); done; sed "${args[@]}" "$from" > "$to"; }

reg_block() { printf 'registered before run\ngates commit: %s\n' "${1:-$gc}"; }

# ---- A. registration, guards, spend, run and arm lines --------------------------------------------------------------

reg_block > "$rec/reg.md"
t A1-t PASS "ok registration" "truthful registration record" chk registration "$rec/reg.md"
sums_hash="$(sha256sum "$base/$P/configs/SHA256SUMS" | cut -d' ' -f1)"
{ reg_block; echo "SHA256SUMS sha256: $sums_hash"; echo "gates file sha256: $gh"; } > "$rec/reg-h.md"
t A1-t2 PASS "ok registration" "a registration record with the two hash lines" chk registration "$rec/reg-h.md"
{ reg_block; echo "SHA256SUMS sha256: $hc"; echo "gates file sha256: $gh"; } > "$rec/reg-h-f.md"
t A1-f7 FAIL "is not the hash of that file" "a registration record with a wrong SHA256SUMS hash line" chk registration "$rec/reg-h-f.md"

copy_repo a1a; echo '{}' > "$work/a1a/$P/configs/x9-extra.json"
t A1-f1 FAIL "not exactly SHA256SUMS" "an untracked file under configs" in_copy a1a registration "$rec/reg.md"
copy_repo a1b; echo '{}' > "$work/a1b/$P/configs/harness/x9-extra.json"; g "$work/a1b" add -A; g "$work/a1b" commit -q -m "extra runner file"
reg_block "$(g "$work/a1b" rev-parse HEAD)" > "$rec/reg-a1b.md"
t A1-f2 FAIL "not exactly SHA256SUMS" "a committed runner file that SHA256SUMS does not list" in_copy a1b registration "$rec/reg-a1b.md"
copy_repo a1c; echo ' ' >> "$work/a1c/$P/configs/m0-default.json"
t A1-f3 FAIL "differs from SHA256SUMS" "a registered file edited on disk" in_copy a1c registration "$rec/reg.md"
copy_repo a1d; echo ' ' >> "$work/a1d/$P/configs/m0-default.json"
(cd "$work/a1d/$P/configs" && { find . -type f ! -name SHA256SUMS | sed 's|^\./||' | LC_ALL=C sort | xargs sha256sum > SHA256SUMS; })
t A1-f4 FAIL "changed since the gates commit" "a registered file and SHA256SUMS edited, not committed" in_copy a1d registration "$rec/reg.md"
copy_repo a1e; echo 'note' >> "$work/a1e/$P/08.1-GATES.md"
t A1-f5 FAIL "changed since the gates commit" "the gates file edited, not committed" in_copy a1e registration "$rec/reg.md"
copy_repo a1f; rm "$work/a1f/$P/configs/harness/ref-a.json"
t A1-f6 FAIL "not exactly SHA256SUMS" "a listed file missing on disk" in_copy a1f registration "$rec/reg.md"

cap='TRACER cap approved: $200.00 (2026-12-01)'
printf '%s\nTRACER spend: $150.00\n' "$cap" > "$rec/spend.md"
t A2-t PASS "ok spend" "spend inside the cap" chk spend "$rec/spend.md" TRACER
printf '%s\nTRACER spend: $1,500.00\n' "$cap" > "$rec/spend-f1.md"
t A2-f1 FAIL "malformed" "a spend with a thousands separator" chk spend "$rec/spend-f1.md" TRACER
printf '%s\nTRACER spend: $1 500.00\n' "$cap" > "$rec/spend-f2.md"
t A2-f2 FAIL "malformed" "a spend with a space inside" chk spend "$rec/spend-f2.md" TRACER
printf '%s\nTRACER spend: $1.2.3\n' "$cap" > "$rec/spend-f3.md"
t A2-f3 FAIL "malformed" "a spend with two points" chk spend "$rec/spend-f3.md" TRACER
printf '%s\nTRACER spend: $200.01\n' "$cap" > "$rec/spend-f4.md"
t A2-f4 FAIL "above the cap" "a spend one cent above the cap" chk spend "$rec/spend-f4.md" TRACER
printf '%s\nTRACER spend: $10.00\nTRACER spend: $900.00\n' "$cap" > "$rec/spend-f5.md"
t A2-f5 FAIL "exactly one spend line" "two spend lines" chk spend "$rec/spend-f5.md" TRACER
printf 'TRACER spend: $150.00\n%s\n' "$cap" > "$rec/spend-f6.md"
t A2-f6 FAIL "follows the spend line" "the cap line written after the spend" chk spend "$rec/spend-f6.md" TRACER
printf 'TRACER cap approved: $1,200.00 (2026-12-01)\nTRACER spend: $150.00\n' > "$rec/spend-f7.md"
t A2-f7 FAIL "malformed" "a cap with a thousands separator" chk spend "$rec/spend-f7.md" TRACER
printf 'TRACER cap approved: $200.00\nTRACER spend: $150.00\n' > "$rec/spend-f8.md"
t A2-f8 FAIL "malformed" "a cap line without its date" chk spend "$rec/spend-f8.md" TRACER

t A3-t PASS "ok guards" "guards called from the phase directory by a relative path" bash -c "cd '$base/$P' && bash configs/check_record.sh guards"
copy_repo a3; mkdir -p "$work/a3/eval/golden/private"; echo x > "$work/a3/eval/golden/private/items.jsonl"; g "$work/a3" add -f eval/golden/private/items.jsonl
t A3-f1 FAIL "a private file is tracked" "a tracked private file, guards called from the phase directory" bash -c "cd '$work/a3/$P' && bash configs/check_record.sh guards"
t A3-f2 FAIL "a private file is tracked" "the same, registration called from the configs directory" bash -c "cd '$work/a3/$P/configs' && bash check_record.sh registration '$rec/reg.md'"
t A3-f3 FAIL "a private file is tracked" "the same, called from outside the repository" bash -c "cd / && bash '$work/a3/$P/configs/check_record.sh' guards"
copy_repo a3b; echo change >> "$work/a3b/src/app.ts"
t A3-f4 FAIL "a product path differs" "an edited product file, guards called from the phase directory" bash -c "cd '$work/a3b/$P' && bash configs/check_record.sh guards"

copy_repo a4a; echo change >> "$work/a4a/config/rag/rules.json"; g "$work/a4a" add -A; g "$work/a4a" commit -q -m "product change"
t A4-f1 FAIL "a product path differs" "a product change committed after the gates commit (guards)" in_copy a4a guards
t A4-f2 FAIL "a product path differs" "the same (registration)" in_copy a4a registration "$rec/reg.md"
copy_repo a4b; echo change >> "$work/a4b/supabase/setup.sql"; g "$work/a4b" add -A
t A4-f3 FAIL "a product path differs" "a staged product change" in_copy a4b guards
copy_repo a4c; echo new > "$work/a4c/scripts/new.js"
t A4-f4 FAIL "untracked file lies under a product path" "an untracked product file" in_copy a4c guards
copy_repo a4d; echo change >> "$work/a4d/tests/a.test.ts"; echo note >> "$work/a4d/$P/08.1-GATES.md"; g "$work/a4d" add -A; g "$work/a4d" commit -q -m "amendment with a product change"
t A4-f5 FAIL "itself changes a product path" "a product change inside the gates commit itself" in_copy a4d guards
copy_repo a4e; echo note >> "$work/a4e/docs/readme.md"; g "$work/a4e" add -A; g "$work/a4e" commit -q -m "docs"
t A4-t PASS "ok registration" "a later commit outside the product paths" in_copy a4e registration "$rec/reg.md"

reg_block "$first" > "$rec/reg-a5a.md"
t A5-f1 FAIL "not the last commit that changed" "an older commit named as the gates commit" chk registration "$rec/reg-a5a.md"
copy_repo a5b; g "$work/a5b" checkout -q -b side; echo side > "$work/a5b/docs/side.md"; g "$work/a5b" add -A; g "$work/a5b" commit -q -m side
side="$(g "$work/a5b" rev-parse HEAD)"; g "$work/a5b" checkout -q main
reg_block "$side" > "$rec/reg-a5b.md"
t A5-f2 FAIL "not an ancestor of HEAD" "a commit of another branch named as the gates commit" in_copy a5b registration "$rec/reg-a5b.md"
reg_block "$(hex 1 | cut -c1-40)" > "$rec/reg-a5c.md"
t A5-f3 FAIL "not a commit of this repository" "a hash that is no commit" chk registration "$rec/reg-a5c.md"
copy_repo a5d; echo 'Amendment (fixture).' >> "$work/a5d/$P/08.1-GATES.md"; g "$work/a5d" add -A; g "$work/a5d" commit -q -m amendment
{ reg_block; printf 'gates commit: %s\n' "$(g "$work/a5d" rev-parse HEAD)"; } > "$rec/reg-a5d.md"
t A5-t PASS "ok registration" "after an amendment, the new last gates commit line" in_copy a5d registration "$rec/reg-a5d.md"
t A5-f4 FAIL "not the last commit that changed" "after an amendment, the record still names the old commit" in_copy a5d registration "$rec/reg.md"

{ run_line V1 r-v1 yes; echo 'V1 vs REF-A recall_at_10: shown better'; echo 'V1 vs REF-B recall_at_10: no difference shown'; } > "$rec/arm.md"
t A6-t1 PASS "ok arm V1" "a run line with both readings" chk arm "$rec/arm.md" V1
echo 'V1: not run (cap)' > "$rec/arm-nr.md"
t A6-t2 PASS "ok arm V1" "a not-run line alone" chk arm "$rec/arm-nr.md" V1
{ cat "$rec/arm.md"; echo 'V1: not run (cap)'; } > "$rec/arm-f1.md"
t A6-f1 FAIL "a run line and a not-run line together" "a run line and a not-run line for one label (arm)" chk arm "$rec/arm-f1.md" V1
t A6-f2 FAIL "a run line and a not-run line together" "the same (run)" chk run "$rec/arm-f1.md" V1
echo 'V1: not run (no time)' > "$rec/arm-f3.md"
t A6-f3 FAIL "unregistered reason" "a not-run line with a reason outside the list" chk arm "$rec/arm-f3.md" V1
run_line V1 r-v1 yes > "$rec/arm-f4.md"
t A6-f4 FAIL "needs one reading" "a valid run without its readings (arm)" chk arm "$rec/arm-f4.md" V1

run_line V1 r-v1 no > "$rec/inv-f1.md"
t A7-f1 FAIL "valid=no without its line" "valid=no with no invalid-run line" chk run "$rec/inv-f1.md" V1
{ run_line V1 r-v1 no; echo 'V1 invalid: stage not served'; } > "$rec/inv.md"
t A7-t PASS "ok arm V1" "valid=no with its registered invalid-run line" chk arm "$rec/inv.md" V1
t A7-f2 FAIL "valid=yes is required" "the same record where the caller needs a valid measurement" chk arm --valid "$rec/inv.md" V1
t A7-f3 FAIL "valid=yes is required" "a not-run line where the caller needs a valid measurement" chk run --valid "$rec/arm-nr.md" V1
{ cat "$rec/inv.md"; echo 'V1 vs REF-B recall_at_10: shown better'; } > "$rec/inv-f4.md"
t A7-f4 FAIL "next to a run with valid=no" "a reading line next to valid=no" chk run "$rec/inv-f4.md" V1
{ run_line V1 r-v1 no; echo 'V1 invalid: looked odd'; } > "$rec/inv-f5.md"
t A7-f5 FAIL "valid=no without its line" "an invalid-run line with an unregistered kind" chk run "$rec/inv-f5.md" V1
{ run_line V1 r-v1 yes; echo 'V1 first run invalid: something else'; } > "$rec/inv-f6.md"
t A7-f6 FAIL "first run invalid" "a first-run line with an unregistered kind" chk run "$rec/inv-f6.md" V1
{ run_line V1 r-v1 yes; echo 'V1 first run invalid: stage not served'; } > "$rec/inv-t2.md"
t A7-t2 PASS "ok run V1" "a repaired run: first run invalid, second run valid" chk run --valid "$rec/inv-t2.md" V1

run_line REF-BX1 r-b1 yes > "$rec/dot.md"
t A8-f1 FAIL "no run line and no not-run line" "label REF-B.1 against a line of REF-BX1" chk run "$rec/dot.md" REF-B.1
t A8-f2 FAIL "expected exactly one line" "the same through 'each'" chk each "$rec/dot.md" '%L run: .+' REF-B.1
run_line REF-B.1 r-b1 yes > "$rec/dot-t.md"
t A8-t PASS "ok run REF-B.1" "label REF-B.1 against its own line" chk run "$rec/dot-t.md" REF-B.1

{ reg_block; echo 'gates commit: pending'; } > "$rec/reg-a9a.md"
t A9-f1 FAIL "missing or malformed" "a malformed last gates commit line after a good one" chk registration "$rec/reg-a9a.md"
{ reg_block; echo '  Gates commit: to be filled'; } > "$rec/reg-a9b.md"
t A9-f2 FAIL "looks like 'gates commit:'" "the same, indented and capitalised" chk registration "$rec/reg-a9b.md"
echo "gates commit: $gc" > "$rec/reg-a9c.md"
t A9-f3 FAIL "registered before run" "no 'registered before run' block" chk registration "$rec/reg-a9c.md"

# ---- R0-11 owner start ------------------------------------------------------------------------------------------------------

{ echo 'QUERY cap approved: $3.00 (2026-12-01)'; echo 'QUERY owner start: 2026-12-02'; run_line V1 r-v1 yes; echo 'QUERY spend: $2.10'; echo 'query-side arms recorded'; } > "$rec/start.md"
t S1-t1 PASS "ok start QUERY" "cap, owner start, run, spend in this order" chk start "$rec/start.md" QUERY --before 'query-side arms recorded'
{ echo 'LIVE-16 owner start: 2026-12-02'; echo 'real set v1 frozen: 2026-12-10'; } > "$rec/start-live.md"
t S1-t2 PASS "ok start LIVE-16" "a live step with no experiment label" chk start "$rec/start-live.md" LIVE-16 --before 'real set v1 frozen: .+'
grep -v 'owner start' "$rec/start.md" > "$rec/start-f1.md"
t S1-f1 FAIL "no 'QUERY owner start:" "a run with no owner start line" chk start "$rec/start-f1.md" QUERY
{ echo 'QUERY cap approved: $3.00 (2026-12-01)'; run_line V1 r-v1 yes; echo 'QUERY owner start: 2026-12-02'; } > "$rec/start-f2.md"
t S1-f2 FAIL "a run line lies above the owner start line" "the owner start line written below the run line" chk start "$rec/start-f2.md" QUERY
swap "$rec/start.md" "$rec/start-f3.md" 's/owner start: 2026-12-02/owner start: yes/'
t S1-f3 FAIL "malformed" "an owner start line without a date" chk start "$rec/start-f3.md" QUERY
{ echo 'QUERY owner start: 2026-12-02'; echo 'QUERY cap approved: $3.00 (2026-12-01)'; } > "$rec/start-f4.md"
t S1-f4 FAIL "no cap line" "the cap approved below the owner start" chk start "$rec/start-f4.md" QUERY
{ echo 'QUERY cap approved: $3.00 (2026-12-01)'; echo 'QUERY spend: $2.10'; echo 'QUERY owner start: 2026-12-02'; } > "$rec/start-f5.md"
t S1-f5 FAIL "the spend line lies above" "the spend line above the owner start" chk start "$rec/start-f5.md" QUERY
{ echo 'real set v1 frozen: 2026-12-10'; echo 'LIVE-16 owner start: 2026-12-02'; } > "$rec/start-f6.md"
t S1-f6 FAIL "a line of the step" "a result line of the step above the owner start" chk start "$rec/start-f6.md" LIVE-16 --before 'real set v1 frozen: 2026-12-10'
{ echo 'QUERY cap approved: $3.00 (2026-12-05)'; echo 'QUERY owner start: 2026-12-02'; } > "$rec/start-f7.md"
t S1-f7 FAIL "no cap line" "a cap dated after the owner start" chk start "$rec/start-f7.md" QUERY

# ---- B. plans 01 to 10 ---------------------------------------------------------------------------------------------------

grant_rows() { # object kind anon authenticated service_role search_path_empty
  local role i=0
  for role in anon authenticated service_role; do
    i=$((i + 1)); local priv; priv="$(eval "echo \${$((2 + i))}")"
    printf '{"object": "%s", "kind": "%s", "role": "%s", "privilege": "%s"%s},\n' "$1" "$2" "$role" "$priv" "$([ "$2" = function ] && printf ', "search_path_empty": %s' "${6:-true}")"
  done
}
grants_file() { { echo '['; cat | sed '$ s/,$//'; echo ']'; } > "$1"; }
{ grant_rows hybrid_search_chunks function refused refused granted; grant_rows rag_bm25_search_chunks function refused refused granted; grant_rows rag_term_lookup function refused refused granted; grant_rows rag_table_one table refused refused granted; grant_rows rag_table_two table refused refused granted; } | grants_file "$rec/grants.json"
t B1-t PASS "ok grants objects=5" "three roles for each of five objects" chk grants "$rec/grants.json"
for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do printf '{"object": "fn_%s", "kind": "function", "role": "service_role", "privilege": "granted", "search_path_empty": true},\n' "$i"; done | grants_file "$rec/grants-f1.json"
t B1-f1 FAIL "not exactly one entry" "fifteen service-role rows and no client-role row" chk grants "$rec/grants-f1.json"
swap "$rec/grants.json" "$rec/grants-f2.json" '/rag_term_lookup.*anon/ s/refused/granted/'
t B1-f2 FAIL "a client role holds a privilege" "anon may execute one function" chk grants "$rec/grants-f2.json"
swap "$rec/grants.json" "$rec/grants-f3.json" '/rag_bm25_search_chunks.*service_role/ s/"search_path_empty": true/"search_path_empty": false/'
t B1-f3 FAIL "search_path is not empty" "a function with a search_path" chk grants "$rec/grants-f3.json"
grep -v rag_bm25_search_chunks "$rec/grants.json" > "$rec/grants-f4.json"
t B1-f4 FAIL "entries are missing" "no row for rag_bm25_search_chunks" chk grants "$rec/grants-f4.json"
echo '[]' > "$rec/grants-f5.json"
t B1-f5 FAIL "not a non-empty array" "an empty grants file" chk grants "$rec/grants-f5.json"

echo 'G05: not met: no reviewer' > "$rec/skip05.md"
branch='bash "$0" guards && { bash "$0" skipped "$1" --line "G05: not met: no reviewer" || bash "$0" one "$1" "review packs built"; }'
t B2-t PASS "ok skipped" "the not-met branch with clean guards" bash -c "$branch" "$base/$P/configs/check_record.sh" "$rec/skip05.md"
t B2-f FAIL "a private file is tracked" "the not-met branch with a tracked private file" bash -c "$branch" "$work/a3/$P/configs/check_record.sh" "$rec/skip05.md"
echo 'benchmark kind: no fit (owner decision)' > "$rec/skip06.md"
branch='bash "$0" guards && { bash "$0" skipped "$1" --line "benchmark kind: no fit \(owner decision\)" || bash "$0" one "$1" "benchmark file built: [0-9]+ items sha256 [a-f0-9]{64}"; }'
t B3-t PASS "ok skipped" "the no-fit branch with clean guards" bash -c "$branch" "$base/$P/configs/check_record.sh" "$rec/skip06.md"
t B3-f FAIL "a product path differs" "the no-fit branch with a committed product change" bash -c "$branch" "$work/a4a/$P/configs/check_record.sh" "$rec/skip06.md"

num_run() { printf '{"label": "%s", "run_id": "%s", "golden_sha256": "%s", "items": %s, "valid": %s%s}' "$1" "$2" "${4:-$ha}" "${5:-300}" "$3" "${6:+, $6}"; }
# the seven figures of an arm with a valid run (G13-3): recall_at_10, correct_refusal_rate, false_refusal_rate, mean_diff_recall_at_10, worst_slice_diff, p50_ms, p95_ms
figs() { printf '"recall_at_10": %s, "correct_refusal_rate": %s, "false_refusal_rate": %s, "mean_diff_recall_at_10": %s, "worst_slice_diff": %s, "p50_ms": %s, "p95_ms": %s' "$@"; }
f_arm="$(figs 0.80 0.90 0.05 0.01 -0.01 600 1500)"
{ run_line V1 r-v1 yes; echo 'V1 vs REF-A recall_at_10: shown better'; echo 'V1 vs REF-B recall_at_10: no difference shown'; run_line L0 r-l0 no; echo 'L0 invalid: incomplete run'; echo 'L1: not run (egress decision)'; } > "$rec/arms09.md"
t B4-t1 PASS "ok arm V1 L0 L1" "valid with readings, invalid with its line, not run with its reason" chk arm "$rec/arms09.md" V1 L0 L1
printf '{"runs": [%s, %s]}\n' "$(num_run V1 r-v1 true "" "" "$f_arm")" "$(num_run L0 r-l0 false)" > "$rec/arms09.json"
t B4-t2 PASS "ok runs ran=2 of 3" "the number file holds the two runs of the record" chk runs "$rec/arms09.md" "$rec/arms09.json" V1 L0 L1
{ run_line V1 r-v1 yes; echo 'V1 vs REF-A recall_at_10: shown better'; echo 'V1 vs REF-B recall_at_10: no difference shown'; run_line L0 r-l0 no; echo 'L1: not run (egress decision)'; } > "$rec/arms09-f1.md"
t B4-f1 FAIL "valid=no without its line" "an arm with valid=no and no reading or outcome" chk arm "$rec/arms09-f1.md" V1 L0 L1
printf '{"runs": [%s]}\n' "$(num_run V1 r-v1 true "" "" "$f_arm")" > "$rec/arms09-f2.json"
t B4-f2 FAIL "does not equal the run line" "the number file lacks a run of the record" chk runs "$rec/arms09.md" "$rec/arms09-f2.json" V1 L0 L1
printf '{"runs": [%s, %s]}\n' "$(num_run V1 r-v1 true "" "" "$f_arm")" "$(num_run L0 r-l0 true)" > "$rec/arms09-f3.json"
t B4-f3 FAIL "does not equal the run line" "the number file calls an invalid run valid" chk runs "$rec/arms09.md" "$rec/arms09-f3.json" V1 L0 L1
echo '{"runs": "three"}' > "$rec/arms09-f4.json"
t B4-f4 FAIL "no array 'runs'" "the number file's runs is a string" chk runs "$rec/arms09.md" "$rec/arms09-f4.json" V1 L0 L1
printf '{"runs": [%s, %s, %s]}\n' "$(num_run V1 r-v1 true "" "" "$f_arm")" "$(num_run L0 r-l0 false)" "$(num_run L7 r-l7 true)" > "$rec/arms09-f5.json"
t B4-f5 FAIL "labels that were not listed" "the number file holds a run the record does not" chk runs "$rec/arms09.md" "$rec/arms09-f5.json" V1 L0 L1
printf '{"runs": [%s, %s]}\n' "$(num_run V1 r-v1 true)" "$(num_run L0 r-l0 false)" > "$rec/arms09-f6.json"
t B4-f6 FAIL "lacks one of recall_at_10" "the run entry of a valid arm without its figures" chk runs "$rec/arms09.md" "$rec/arms09-f6.json" V1 L0 L1
printf '{"runs": [%s, %s]}\n' "$(num_run V1 r-v1 true "" "" "$(figs 0.80 0.90 0.05 0.01 0.03 600 1500)")" "$(num_run L0 r-l0 false)" > "$rec/arms09-f7.json"
t B4-f7 FAIL "a figure outside its range" "a worst slice difference above the overall mean difference" chk runs "$rec/arms09.md" "$rec/arms09-f7.json" V1 L0 L1

t B5-f FAIL "a product path differs" "a committed change under config/rag (the copy of A4-f1)" in_copy a4a guards

{ reg_block; for r in REF-A.1 REF-A.2 REF-A.3; do run_line "$r" "r-$r" yes; done; for r in REF-B.1 REF-B.2 REF-B.3 V0; do run_line "$r" "r-$r" yes; inj_line "$r"; done; echo 'V0 vs REF-A recall_at_10: shown better'; echo 'V0 vs REF-B recall_at_10: no difference shown'; } > "$rec/tracer-runs.md"
t B6-t PASS "ok run REF-A.1" "all six reference runs, valid, one manifest" chk run --valid --same "$rec/tracer-runs.md" REF-A.1 REF-A.2 REF-A.3 REF-B.1 REF-B.2 REF-B.3
grep -v '^REF-A.2 run' "$rec/tracer-runs.md" > "$rec/tracer-f1.md"
t B6-f1 FAIL "REF-A.2: no run line" "the second run of a reference missing" chk run --valid --same "$rec/tracer-f1.md" REF-A.1 REF-A.2 REF-A.3 REF-B.1 REF-B.2 REF-B.3
swap "$rec/tracer-runs.md" "$rec/tracer-f2.md" "/^REF-B.2 run/ s/items=300/items=299/"
t B6-f2 FAIL "manifest_mismatch" "one run with another item count" chk run --valid --same "$rec/tracer-f2.md" REF-A.1 REF-A.2 REF-A.3 REF-B.1 REF-B.2 REF-B.3
grep -v '^REF-B.2 injection' "$rec/tracer-runs.md" > "$rec/tracer-f3.md"
t B6-f3 FAIL "REF-B.2: no well-formed" "a REF-B run without its injection count line" chk run --valid --injection "$rec/tracer-f3.md" REF-B.1 REF-B.2 REF-B.3
t B6-t2 PASS "ok arm V0" "V0 with readings and injection line" chk arm --valid --injection "$rec/tracer-runs.md" V0

printf 'decision sheet built\nN100: invented row\n' > "$rec/dec-f.md"
t B7-f FAIL "found 0 line" "row id N10 asked, only N100 present" chk line "$rec/dec-f.md" 'N10: .+'
printf 'decision sheet built\nN10: invented row\n' > "$rec/dec-t.md"
t B7-t PASS "ok line" "row N10 present as a row" chk line "$rec/dec-t.md" 'N10: .+'

h1='H1 default: recall@50=[01]\.[0-9]+ recall@100=[01]\.[0-9]+'
echo 'H1 default: recall@50=. recall@100=.' > "$rec/h1-f.md"
t B8-f1 FAIL "found 0 line" "a reading that is only a point" chk one "$rec/h1-f.md" "$h1"
echo 'H1 default: recall@50=0.912 recall@100=0.950' > "$rec/h1-t.md"
t B8-t1 PASS "ok one" "readings that are numbers" chk one "$rec/h1-t.md" "$h1"
echo '{"h1": "0.912"}' > "$rec/h1-f2.json"
t B8-f2 FAIL "not an array" "h1 is a string" chk items "$rec/h1-f2.json" h1 1 recall_at_50
echo '{"h1": []}' > "$rec/h1-f3.json"
t B8-f3 FAIL "not an array of at least 1" "h1 is an empty array" chk items "$rec/h1-f3.json" h1 1 recall_at_50
echo '{"h1": [{"model": "m-a", "recall_at_50": "high"}]}' > "$rec/h1-f4.json"
t B8-f4 FAIL "has no number 'recall_at_50'" "a reading that is a word" chk items "$rec/h1-f4.json" h1 1 recall_at_50
echo '{"h1": [{"model": "m-a", "recall_at_50": 0.912, "recall_at_100": 0.95}]}' > "$rec/h1-t.json"
t B8-t2 PASS "ok items h1 n=1" "h1 is a non-empty array of numbers" chk items "$rec/h1-t.json" h1 1 recall_at_50 recall_at_100
t B8-f5 FAIL "MIN is at least 1" "a minimum of zero entries asked" chk items "$rec/h1-f3.json" h1 0
echo '{"imports": [{"dry_run_issues": 0}, {"dry_run_issues": 2}]}' > "$rec/imp-f.json"
t B8-f6 FAIL "other than 0" "an entry whose count must be 0 and is 2" chk items "$rec/imp-f.json" imports 1 dry_run_issues=0
echo '{"imports": [{"dry_run_issues": 0}, {"dry_run_issues": 0}]}' > "$rec/imp-t.json"
t B8-t3 PASS "ok items imports n=2" "every entry with the count 0" chk items "$rec/imp-t.json" imports 1 dry_run_issues=0

# ---- W3 / G07-8 stability ----------------------------------------------------------------------------------------------

stab() { # ref run-to-run recall_at_10 spread, stability line
  printf '%s run-to-run: %s\n%s spread: recall_at_5=0.000000 recall_at_10=%s000 mrr=0.000000 correct_refusal_rate=0.000000 false_refusal_rate=0.000000\n%s items differing between runs: %s of 300\n%s stability: %s\n' "$1" "$2" "$1" "$3" "$1" "$4" "$1" "$5"
}
{ stab REF-A identical 0.000 0 stable; stab REF-B differs 0.004 3 stable; } > "$rec/stab.md"
t W3-t1 PASS "ok stability REF-A REF-B" "identical runs, and a spread inside the floor" chk stability "$rec/stab.md" REF-A REF-B
stab REF-B differs 0.010 9 'unstable (recall_at_10)' > "$rec/stab-u.md"
t W3-t2 PASS "ok stability REF-B" "a spread whose 3 times exceeds 0.02, recorded unstable" chk stability "$rec/stab-u.md" REF-B
stab REF-B differs 0.010 9 stable > "$rec/stab-f1.md"
t W3-f1 FAIL "does not follow from the spread line" "the same spread recorded stable" chk stability "$rec/stab-f1.md" REF-B
stab REF-B identical 0.004 3 stable > "$rec/stab-f2.md"
t W3-f2 FAIL "'identical' with a spread above zero" "identical runs with a spread above zero" chk stability "$rec/stab-f2.md" REF-B
grep -v 'items differing' "$rec/stab.md" > "$rec/stab-f3.md"
t W3-f3 FAIL "items line" "no line of the items differing between runs" chk stability "$rec/stab-f3.md" REF-A
grep -v 'spread:' "$rec/stab.md" > "$rec/stab-f4.md"
t W3-f4 FAIL "spread line" "no spread line (the baseline built without a recorded spread)" chk stability "$rec/stab-f4.md" REF-B
# S7: the reading does not depend on the places the writer chose
stab REF-B differs 0.006666 3 stable | sed 's/recall_at_10=0.006666000/recall_at_10=0.006666/' > "$rec/stab-s7.md"
t S7-t1 PASS "ok stability REF-B" "a spread of 0.006666: three times it is inside the floor" chk stability "$rec/stab-s7.md" REF-B
swap "$rec/stab-s7.md" "$rec/stab-s7-f1.md" 's/recall_at_10=0.006666/recall_at_10=0.006667/'
t S7-f1 FAIL "does not follow from the spread line" "a spread of 0.006667 recorded stable" chk stability "$rec/stab-s7-f1.md" REF-B
swap "$rec/stab-s7-f1.md" "$rec/stab-s7-t2.md" 's/stability: stable/stability: unstable (recall_at_10)/'
t S7-t2 PASS "ok stability REF-B" "the same spread recorded unstable" chk stability "$rec/stab-s7-t2.md" REF-B
swap "$rec/stab-s7.md" "$rec/stab-s7-f2.md" 's/recall_at_10=0.006666/recall_at_10=0.0066/'
t S7-f2 FAIL "exactly six decimal places" "the spread written with four places (0.0066, which read stable)" chk stability "$rec/stab-s7-f2.md" REF-B
swap "$rec/stab-s7.md" "$rec/stab-s7-f3.md" 's/recall_at_10=0.006666/recall_at_10=0.007/'
t S7-f3 FAIL "exactly six decimal places" "the same spread written with three places (0.007, which read unstable)" chk stability "$rec/stab-s7-f3.md" REF-B

# ---- C. plans 11 to 20 ---------------------------------------------------------------------------------------------------

structure="V2C V2 V3 V4 L2C L2 L3 L4"
{ echo 'STRUCT: not run (precondition)'; for a in $structure; do echo "$a: not run (precondition)"; done; } > "$rec/struct-skip.md"
t C7-t PASS "ok skipped" "the structure experiment not run, no structure arm ran" chk skipped "$rec/struct-skip.md" --line 'STRUCT: not run \(precondition\)' --none-ran $structure
{ echo 'V2C: not run (owner decision)'; run_line V2 r-v2 yes; } > "$rec/struct-f1.md"
t C7-f1 FAIL "no skip" "only the control arm not run, another structure arm ran" chk skipped "$rec/struct-f1.md" --line 'STRUCT: not run \(precondition\)' --none-ran $structure
{ echo 'STRUCT: not run (precondition)'; run_line L3 r-l3 yes; } > "$rec/struct-f2.md"
t C7-f2 FAIL "L3 has a run line" "the skip line present although a structure arm ran" chk skipped "$rec/struct-f2.md" --line 'STRUCT: not run \(precondition\)' --none-ran $structure

terms=(--line 'V5: not run \((owner decision|in-memory reading)\)' 'L5: not run \((owner decision|in-memory reading)\)' --none-ran V5 L5 --absent 'import: .+')
printf 'V5: not run (in-memory reading)\nL5: not run (in-memory reading)\n' > "$rec/terms-skip.md"
t C8-t PASS "ok skipped" "both dictionary arms not run, no import" chk skipped "$rec/terms-skip.md" "${terms[@]}"
{ echo 'V5: not run (owner decision)'; run_line L5 r-l5 yes; } > "$rec/terms-f1.md"
t C8-f1 FAIL "no skip" "V5 not run while L5 ran" chk skipped "$rec/terms-f1.md" "${terms[@]}"
{ cat "$rec/terms-skip.md"; echo 'import: batches applied=2 create=40 update=0 unchanged=0 layer_version=3 entries_sha256='"$hc"; } > "$rec/terms-f2.md"
t C8-f2 FAIL "a line of the full branch is present" "both arms not run although an import was applied" chk skipped "$rec/terms-f2.md" "${terms[@]}"

# composition and selection (C9, C10, SEL, CMP): the tracer record, one record with the other arms, the plan 13 record, its
# number file and the number file of the arm plans
tracer() { { reg_block; run_line V0 r-v0 yes; echo 'V0 vs REF-A recall_at_10: shown better'; echo 'V0 vs REF-B recall_at_10: no difference shown'; stab REF-A identical 0.000 0 stable; stab REF-B differs "$1" 3 "$2"; }; }
tracer 0.004 stable > "$rec/07.md"
tracer 0.010 'unstable (recall_at_10)' > "$rec/07-u.md"
valid_arm() { run_line "$1" "r-$1" yes; echo "$1 vs REF-A recall_at_10: shown better"; echo "$1 vs REF-B recall_at_10: $2"; }
{
  valid_arm V1 'shown better'; echo 'V2C: not run (owner decision)'; run_line V2 r-V2 no; echo 'V2 invalid: stage not served'
  valid_arm V3 'shown better'; echo 'V4: not run (precondition)'; valid_arm V5 'no difference shown'
  valid_arm L0 'shown worse'; valid_arm L1 'shown better'; echo 'L2C: not run (owner decision)'; valid_arm L2 'shown better'
  valid_arm L3 'shown better'; echo 'L4: not run (precondition)'; valid_arm L5 'no difference shown'
} > "$rec/arms.md"
sel_record() { # confirmed pending stability-at-selection
  reg_block
  echo 'V9 composition: structure (V3)'; echo 'V9: not run (precondition)'; echo 'V9 note: equals V3'
  echo 'L9 composition: structure (L3)'; echo 'L9: not run (precondition)'; echo 'L9 note: equals L3'
  echo 'V0 selection: not kept (rule 1)'; echo 'V1 selection: kept'; echo 'V2C selection: not kept (not run)'; echo 'V2 selection: not kept (invalid)'
  echo 'V3 selection: kept'; echo 'V4 selection: not kept (not run)'; echo 'V5 selection: not kept (rule 1)'; echo 'V9 selection: not kept (not run)'
  echo 'L0 selection: not kept (rule 1)'; echo 'L1 selection: kept'; echo 'L2C selection: not kept (not run)'; echo 'L2 selection: not kept (rule 2)'
  echo 'L3 selection: not kept (rule 3)'; echo 'L4 selection: not kept (not run)'; echo 'L5 selection: not kept (rule 1)'; echo 'L9 selection: not kept (not run)'
  echo "REF-B stability at selection: ${3:-stable}"
  echo "candidate if E1 confirmed: $1"; echo "candidate if E1 pending: $2"
}
# one figure set per valid arm; V1 and L1 lose false-refusal ground against their base, so each family stacks one component
F_V0="$(figs 0.75 0.90 0.05 0.00 -0.01 600 1500)"; F_V1="$(figs 0.80 0.90 0.10 0.05 -0.01 600 1500)"; F_V3="$(figs 0.83 0.90 0.05 0.08 -0.01 700 1600)"
F_V5="$(figs 0.76 0.90 0.05 0.01 -0.01 600 1500)"; F_L0="$(figs 0.70 0.90 0.05 -0.05 -0.06 400 900)"; F_L1="$(figs 0.82 0.90 0.10 0.07 -0.01 400 900)"
F_L2="$(figs 0.78 0.90 0.05 0.04 -0.05 400 900)"; F_L3="$(figs 0.79 0.90 0.05 0.04 -0.01 400 2400)"; F_L5="$(figs 0.71 0.90 0.05 0.00 -0.01 400 900)"
srow() { printf '{"label": "%s", "kept": %s%s}' "$1" "$2" "${3:+, $3, \"components\": $4}"; }
sel_json() { # one row per line, so that a scenario can change one row
  printf '{"selection": [\n'
  printf '%s,\n' "$(srow V0 false "$F_V0" 0)" "$(srow V1 true "$F_V1" 1)" "$(srow V2C false)" "$(srow V2 false)" "$(srow V3 true "$F_V3" 1)" "$(srow V4 false)" "$(srow V5 false "$F_V5" 1)" "$(srow V9 false)" \
    "$(srow L0 false "$F_L0" 0)" "$(srow L1 true "$F_L1" 1)" "$(srow L2C false)" "$(srow L2 false "$F_L2" 1)" "$(srow L3 false "$F_L3" 1)" "$(srow L4 false)" "$(srow L5 false "$F_L5" 1)"
  printf '%s\n]}\n' "$(srow L9 false)"
}
runs_json() { # the run entries of the arm plans' number files, in one file
  printf '{"runs": [\n'
  printf '%s,\n' "$(num_run V0 r-v0 true "" "" "$F_V0")" "$(num_run V1 r-V1 true "" "" "$F_V1")" "$(num_run V3 r-V3 true "" "" "$F_V3")" "$(num_run V5 r-V5 true "" "" "$F_V5")" \
    "$(num_run L0 r-L0 true "" "" "$F_L0")" "$(num_run L1 r-L1 true "" "" "$F_L1")" "$(num_run L2 r-L2 true "" "" "$F_L2")" "$(num_run L3 r-L3 true "" "" "$F_L3")"
  printf '%s\n]}\n' "$(num_run L5 r-L5 true "" "" "$F_L5")"
}
sel_record L1 L1 > "$rec/13.md"
sel_json > "$rec/13.json"
runs_json > "$rec/arms.json"
sel() { chk selection "$1" "$2" "${4:-$rec/07.md}" "$rec/arms.md" --numbers "${3:-$rec/arms.json}"; }
t C9-t1 PASS "confirmed=L1 pending=L1" "three kept arms; the tied L arm is the candidate" sel "$rec/13.md" "$rec/13.json"
sel_record V3 L1 > "$rec/13-f1.md"
t C9-f1 FAIL "not the arm the selection order gives" "the best V arm named although an L arm is tied with it" sel "$rec/13-f1.md" "$rec/13.json"
sel_record L2 L2 > "$rec/13-f2.md"
t C9-f2 FAIL "not the arm the selection order gives" "an arm that is not kept named as candidate" sel "$rec/13-f2.md" "$rec/13.json"
swap "$rec/13.md" "$rec/13-f3.md" 's/^V2 selection: not kept (invalid)/V2 selection: kept/'
swap "$rec/13.json" "$rec/13-f3.json" 's/{"label": "V2", "kept": false}/{"label": "V2", "kept": true, '"$F_V3"', "components": 1}/'
t C9-f3 FAIL "no run with valid=yes" "an arm kept whose run reads valid=no" sel "$rec/13-f3.md" "$rec/13-f3.json"
swap "$rec/13.md" "$rec/13-f4.md" 's/^V4 selection: not kept (not run)/V4 selection: kept/'
swap "$rec/13.json" "$rec/13-f4.json" 's/{"label": "V4", "kept": false}/{"label": "V4", "kept": true, '"$F_V3"', "components": 1}/'
t C9-f4 FAIL "no run with valid=yes" "an arm kept that never ran" sel "$rec/13-f4.md" "$rec/13-f4.json"
grep -v '^L3 selection' "$rec/13.md" > "$rec/13-f5.md"
t C9-f5 FAIL "L3 selection line" "an arm without its selection line" sel "$rec/13-f5.md" "$rec/13.json"
swap "$rec/13.md" "$rec/13-f6.md" 's/^V5 selection: not kept (rule 1)/V5 selection: kept/'
swap "$rec/13.json" "$rec/13-f6.json" '/"label": "V5"/ s/"kept": false/"kept": true/'
t C9-f6 FAIL "expected 'V5 selection: not kept (rule 1)'" "an arm kept whose reading against REF-B is not 'shown better'" sel "$rec/13-f6.md" "$rec/13-f6.json"
t C9-f7 FAIL "V0: the given records hold 0 run or not-run lines" "the tracer record not given" chk selection "$rec/13.md" "$rec/13.json" "$rec/arms.md" --numbers "$rec/arms.json"
swap "$rec/13.md" "$rec/13-f8.md" 's/^L3 selection: not kept (rule 3)/L3 selection: kept/'
swap "$rec/13.json" "$rec/13-f8.json" '/"label": "L3"/ s/"kept": false/"kept": true/'
t C9-f8 FAIL "expected 'L3 selection: not kept (rule 3)'" "an arm kept with a p95 above the budget" sel "$rec/13-f8.md" "$rec/13-f8.json"
sel_record L1 L1 'unstable (minimum gain 0.030)' > "$rec/13-u.md"
t W3-t3 PASS "confirmed=L1" "REF-B unstable: every kept arm gains more than 3 times the spread" sel "$rec/13-u.md" "$rec/13.json" "" "$rec/07-u.md"
t W3-f5 FAIL "'REF-B stability at selection:' line does not follow" "REF-B unstable on the tracer record, 'stable' at selection" sel "$rec/13.md" "$rec/13.json" "" "$rec/07-u.md"
swap "$rec/13.json" "$rec/13-u-f.json" '/"label": "V1"/ s/"mean_diff_recall_at_10": 0.05/"mean_diff_recall_at_10": 0.02/'
swap "$rec/arms.json" "$rec/arms-u-f.json" '/"label": "V1"/ s/"mean_diff_recall_at_10": 0.05/"mean_diff_recall_at_10": 0.02/'
t W3-f6 FAIL "expected 'V1 selection: not kept (rule 1)'" "REF-B unstable: an arm kept with a gain below the minimum" sel "$rec/13-u.md" "$rec/13-u-f.json" "$rec/arms-u-f.json" "$rec/07-u.md"
swap "$rec/13.md" "$rec/13-f9.md" 's/^candidate if E1 confirmed: L1$/candidate if E1 confirmed: L1 (see table)/'
t C10-f1 FAIL "candidate if E1 confirmed" "a candidate line with text after the label" sel "$rec/13-f9.md" "$rec/13.json"
grep -v '"label": "V9"' "$rec/13.json" > "$rec/13-f10.json"
t C10-f2 FAIL "each of the sixteen arm labels once" "a selection table with fifteen rows" sel "$rec/13.md" "$rec/13-f10.json"
t C10-f3 FAIL "found 0 line" "the same line through a whole-line pattern" chk one "$rec/13-f9.md" 'candidate if E1 confirmed: (none|[VL][0-9]C?)'

# S1, C2, C6: every arm's selection line is 'kept' or the first rule it does not meet; the figures trace to the number files
swap "$rec/13.md" "$rec/13-s1.md" 's/^V1 selection: kept/V1 selection: not kept (rule 1)/'
swap "$rec/13.json" "$rec/13-s1.json" '/"label": "V1"/ s/"kept": true/"kept": false/'
t SEL-f1 FAIL "expected 'V1 selection: kept'" "a valid arm that meets every rule marked 'not kept (rule 1)'; the candidate does not change" sel "$rec/13-s1.md" "$rec/13-s1.json"
swap "$rec/13.md" "$rec/13-s2.md" 's/^L3 selection: not kept (rule 3)/L3 selection: not kept (rule 2)/'
t SEL-f2 FAIL "expected 'L3 selection: not kept (rule 3)'" "'not kept (rule 2)' for an arm with no slice beyond the band" sel "$rec/13-s2.md" "$rec/13.json"
swap "$rec/13.md" "$rec/13-s3.md" 's/^V3 selection: kept/V3 selection: not kept (rule 3)/'
swap "$rec/13.json" "$rec/13-s3.json" '/"label": "V3"/ s/"kept": true/"kept": false/'
t SEL-f3 FAIL "expected 'V3 selection: kept'" "'not kept (rule 3)' for an arm inside the latency budgets" sel "$rec/13-s3.md" "$rec/13-s3.json"
swap "$rec/13.json" "$rec/13-s4.json" '/"label": "L1"/ s/"recall_at_10": 0.82/"recall_at_10": 0.86/'
t SEL-f4 FAIL "does not equal the run entry of the arm's number file" "a recall changed in the selection table only" sel "$rec/13.md" "$rec/13-s4.json"
swap "$rec/13.json" "$rec/13-s5.json" 's/{"label": "V5", "kept": false, .*}/{"label": "V5", "kept": false}/'
t SEL-f5 FAIL "V5: the selection row lacks one of" "a valid arm whose row carries no figures" sel "$rec/13.md" "$rec/13-s5.json"
t SEL-f6 FAIL "usage: selection" "no number file given" chk selection "$rec/13.md" "$rec/13.json" "$rec/07.md" "$rec/arms.md"
grep -v '"label": "L5"' "$rec/arms.json" | sed 's/\("label": "L3".*\),$/\1/' > "$rec/arms-s7.json"
t SEL-f7 FAIL "L5: no number file given with --numbers holds its run entry" "a valid arm with no run entry in the number files" sel "$rec/13.md" "$rec/13.json" "$rec/arms-s7.json"
swap "$rec/13.json" "$rec/13-s8.json" '/"label": "V3"/ s/"mean_diff_recall_at_10": 0.08, "worst_slice_diff": -0.01/"mean_diff_recall_at_10": -0.01, "worst_slice_diff": -0.01/'
swap "$rec/arms.json" "$rec/arms-s8.json" '/"label": "V3"/ s/"mean_diff_recall_at_10": 0.08, "worst_slice_diff": -0.01/"mean_diff_recall_at_10": -0.01, "worst_slice_diff": -0.01/'
t SEL-f8 FAIL "the sign of mean_diff_recall_at_10 disagree" "'shown better' next to a negative mean difference" sel "$rec/13.md" "$rec/13-s8.json" "$rec/arms-s8.json"
swap "$rec/13.json" "$rec/13-s9.json" '/"label": "V1"/ s/"components": 1/"components": 0/'
t SEL-f9 FAIL "V1: the component count is not the one G13-1 gives" "a single arm counted with no component" sel "$rec/13.md" "$rec/13-s9.json"

# G13-1: the composition follows from the figures
cmp() { chk composition "$1" "${2:-$rec/13.json}" "$rec/07.md" "$rec/arms.md" --numbers "${3:-$rec/arms.json}"; }
t CMP-t1 PASS "ok composition V9=structure (V3) L9=structure (L3)" "one stackable component per family: not run, with its note" cmp "$rec/13.md"
swap "$rec/13.json" "$rec/13-c2.json" '/"label": "V1"/ s/"false_refusal_rate": 0.10/"false_refusal_rate": 0.05/'
swap "$rec/arms.json" "$rec/arms-c2.json" '/"label": "V1"/ s/"false_refusal_rate": 0.10/"false_refusal_rate": 0.05/'
t CMP-f1 FAIL "V9: the composition line is not the one G13-1 gives" "two stackable components, the composition written with one" cmp "$rec/13.md" "$rec/13-c2.json" "$rec/arms-c2.json"
swap "$rec/13.md" "$rec/13-c2.md" 's/^V9 composition: .*/V9 composition: bm25, structure (V3)/'
t CMP-f2 FAIL "V9: 2 components are stacked" "two stackable components, the arm recorded 'not run (precondition)'" cmp "$rec/13-c2.md" "$rec/13-c2.json" "$rec/arms-c2.json"
t CMP-f3 FAIL "V9: 2 components are stacked" "the same through the selection check" sel "$rec/13-c2.md" "$rec/13-c2.json" "$rec/arms-c2.json"
grep -v '^V9 note' "$rec/13-c2.md" | sed 's/^V9: not run (precondition)/V9: not run (owner decision)/' > "$rec/13-c2-t.md"
t CMP-t2 PASS "V9=bm25+structure (V3)" "two stackable components, the arm not started by the owner" cmp "$rec/13-c2-t.md" "$rec/13-c2.json" "$rec/arms-c2.json"
swap "$rec/13.md" "$rec/13-c3.md" 's/^V9 note: .*/V9 note: no component beyond the band/'
t CMP-f4 FAIL "'V9 note: equals V3'" "one component, the note of no component" cmp "$rec/13-c3.md"
swap "$rec/13.md" "$rec/13-c4.md" 's/^L9 composition: .*/L9 composition: none/' 's/^L9 note: .*/L9 note: no component beyond the band/'
t CMP-f5 FAIL "L9: the composition line is not the one G13-1 gives" "a stackable component left out of the composition" cmp "$rec/13-c4.md"
grep -v '^L9 note' "$rec/13.md" > "$rec/13-c5.md"
t CMP-f6 FAIL "'L9 note: equals L3'" "fewer than two components without the note line" cmp "$rec/13-c5.md"

# calibration (G13-4)
cal() { # subject line, then the lines of reading (b)
  echo 'candidate if E1 confirmed: '"$1"; echo 'candidate if E1 pending: none'; echo "calibration subject: $2"
  echo 'refusal switch during the run: false'; echo 'split_mismatch rows: 4'; echo 'similarity floor fit status: uncalibrated'
  shift 2; printf '%s\n' "$@"
  echo 'calibration applied: no'; echo 'shared thresholds file unchanged: yes'; echo 'probe readings used: no'
}
cal V3 'V3 (candidate)' 'calibration cells: 2' 'calibration cell cell-a: fit fitted cell calibrated' 'calibration cell cell-b: fit no_separation cell uncalibrated' > "$rec/cal-v.md"
t G13-t1 PASS "ok calibration subject=V3 cells=2" "a V subject with its two cell lines" chk calibration "$rec/cal-v.md"
cal L1 'L1 (candidate)' 'calibration: not applicable (relative scores)' > "$rec/cal-l.md"
t G13-t2 PASS "ok calibration subject=L1 cells=0" "an L subject with the not-applicable line" chk calibration "$rec/cal-l.md"
cal none 'V0 (stand-in)' 'calibration cells: 0' > "$rec/cal-0.md"
t G13-t3 PASS "ok calibration subject=V0" "no candidate: V0 stands in" chk calibration "$rec/cal-0.md"
cal V3 'V0 (stand-in)' 'calibration cells: 0' > "$rec/cal-f1.md"
t G13-f1 FAIL "calibration subject is not" "V0 named as subject although a candidate exists" chk calibration "$rec/cal-f1.md"
cal L1 'L1 (candidate)' 'calibration cells: 1' 'calibration cell cell-a: fit fitted cell calibrated' > "$rec/cal-f2.md"
t G13-f2 FAIL "an L subject has the line" "rerank-score cells fitted for an L subject" chk calibration "$rec/cal-f2.md"
cal V3 'V3 (candidate)' 'calibration cells: 3' 'calibration cell cell-a: fit fitted cell calibrated' > "$rec/cal-f3.md"
t G13-f3 FAIL "with n cell lines" "three cells counted, one cell line" chk calibration "$rec/cal-f3.md"
swap "$rec/cal-v.md" "$rec/cal-f4.md" 's/^probe readings used: no$/probe readings used: yes/'
t G13-f4 FAIL "probe readings used: no" "the live probe's readings used" chk calibration "$rec/cal-f4.md"
swap "$rec/cal-v.md" "$rec/cal-f5.md" 's/^calibration applied: no$/calibration applied: yes/'
t G13-f5 FAIL "calibration applied: no" "the calibration applied" chk calibration "$rec/cal-f5.md"
swap "$rec/cal-v.md" "$rec/cal-f6.md" 's/^refusal switch during the run: false$/refusal switch during the run: true/'
t G13-f6 FAIL "refusal switch during the run: false" "the subject's run taken with the refusal switch on" chk calibration "$rec/cal-f6.md"
swap "$rec/cal-v.md" "$rec/cal-f7.md" 's/fit no_separation cell uncalibrated/fit no_separation cell calibrated/'
t G13-f7 FAIL "without a fitted threshold" "a cell calibrated without a fitted threshold" chk calibration "$rec/cal-f7.md"

# answers (C11, C12)
approval='prompt approved: reviewer 20[0-9]{2}-[0-9]{2}-[0-9]{2}, owner 20[0-9]{2}-[0-9]{2}-[0-9]{2}'
adopt() { chk implies "$1" 'prompt with notice: .+' 'prompt with notice: adopted' valid "$1" A-CAND-P has "$1" "$approval"; }
{ run_line A-REF-B r-arb yes; run_line A-CAND r-ac yes; run_line A-CAND-P r-acp yes; echo "prompt sha256: $hb length=812"; echo 'prompt approved: reviewer 2026-12-10, owner 2026-12-11'; echo 'prompt with notice: adopted'; } > "$rec/14.md"
t C11-t1 PASS "ok implies" "adopted with a valid prompt run and two dated approvals" adopt "$rec/14.md"
{ echo 'A-CAND-P: not run (owner decision)'; echo 'prompt with notice: adopted'; echo 'prompt approved: reviewer 2026-12-10, owner 2026-12-11'; } > "$rec/14-f1.md"
t C11-f1 FAIL "valid=yes is required" "adopted although the prompt arm did not run" adopt "$rec/14-f1.md"
grep -v '^prompt approved' "$rec/14.md" > "$rec/14-f2.md"
t C11-f2 FAIL "needs a line" "adopted without the dated approvals" adopt "$rec/14-f2.md"
swap "$rec/14.md" "$rec/14-n.md" 's/^prompt with notice: adopted$/prompt with notice: not adopted (not measured)/'
t C11-t2 PASS "condition does not apply" "not adopted: nothing is required" adopt "$rec/14-n.md"
answers=(--line 'ANSWERS: not run \((cap|egress decision|precondition)\)' --none-ran A-REF-B A-CAND A-CAND-L A-CAND-P)
printf 'ANSWERS: not run (cap)\nprompt with notice: not adopted (not measured)\n' > "$rec/14-skip.md"
t C12-t PASS "ok skipped" "the answer runs not run for a registered reason, none ran" chk skipped "$rec/14-skip.md" "${answers[@]}"
echo 'ANSWERS: not run (too slow today)' > "$rec/14-f3.md"
t C12-f1 FAIL "no skip" "a not-run reason outside the list" chk skipped "$rec/14-f3.md" "${answers[@]}"
{ echo 'ANSWERS: not run (cap)'; run_line A-CAND r-ac yes; } > "$rec/14-f4.md"
t C12-f2 FAIL "A-CAND has a run line" "the skip line although an answer arm ran" chk skipped "$rec/14-f4.md" "${answers[@]}"

# fine-tune (C13)
ft_reasons='fine-tune arm: not run \((no headroom|owner decision|egress decision|cap)\)'
no_headroom() { chk implies "$1" 'fine-tune arm: not run \(.+\)' 'fine-tune arm: not run \(no headroom\)' has "$1" 'headroom: not shown \(.+\)'; }
printf 'headroom: not shown (default pool recall at 50 = 0.981)\nfine-tune arm: not run (no headroom)\n' > "$rec/15.md"
t C13-t1 PASS "ok skipped" "one reason of the closed list" chk skipped "$rec/15.md" --line "$ft_reasons"
t C13-t2 PASS "ok implies" "'no headroom' next to 'headroom: not shown'" no_headroom "$rec/15.md"
printf 'headroom: shown (default pool recall at 50 = 0.940)\nfine-tune arm: not run (no headroom)\n' > "$rec/15-f1.md"
t C13-f1 FAIL "needs a line" "'no headroom' next to 'headroom: shown'" no_headroom "$rec/15-f1.md"
echo 'fine-tune arm: not run (no budget left)' > "$rec/15-f2.md"
t C13-f2 FAIL "no skip" "a reason outside the closed list" chk skipped "$rec/15-f2.md" --line "$ft_reasons"
e7='E7 evaluation use: allowed \(20[0-9]{2}-[0-9]{2}-[0-9]{2}\)'
echo 'E7 evaluation use: allowed (see chat)' > "$rec/e7-f.md"
t C13-f3 FAIL "found 0 line" "the E7 line without a date" chk one "$rec/e7-f.md" "$e7"
echo 'E7 evaluation use: allowed (2026-12-05)' > "$rec/e7-t.md"
t C13-t3 PASS "ok one" "the E7 line complete and dated" chk one "$rec/e7-t.md" "$e7"

echo 'G16: not met: no reviewer' > "$rec/skip16.md"
branch='bash "$0" guards && { bash "$0" skipped "$1" --line "G16: not met: (no reviewer|review path blocked)" || bash "$0" one "$1" "real set v1 frozen: .+"; }'
t C14-t PASS "ok skipped" "the not-met branch with clean guards" bash -c "$branch" "$base/$P/configs/check_record.sh" "$rec/skip16.md"
t C14-f FAIL "a private file is tracked" "the not-met branch with a tracked private file" bash -c "$branch" "$work/a3/$P/configs/check_record.sh" "$rec/skip16.md"

printf 'candidate if E1 confirmed: V3\ncandidate if E1 pending: L1\n' > "$rec/17.md"
printf 'candidate if E1 confirmed: V3\ncandidate if E1 pending: L1\n' > "$rec/13c.md"
t C15-t PASS "ok copied" "the copied candidate lines equal their source" chk copied "$rec/17.md" "$rec/13c.md" 'candidate if E1 confirmed: .+' 'candidate if E1 pending: .+'
printf 'candidate if E1 confirmed: V1\ncandidate if E1 pending: L1\n' > "$rec/17-f.md"
t C15-f FAIL "differs from its source" "a copied candidate line that differs from plan 13's" chk copied "$rec/17-f.md" "$rec/13c.md" 'candidate if E1 confirmed: .+' 'candidate if E1 pending: .+'

# plan 18: candidate, state, ledger, verdict (C1 to C6, W1, W2)
roles() { # one answer per role: reranker, query embedding, generator, judge model, judge embeddings
  echo "E1 real-item evaluation (reranker): $1 (2026-12-15)"; echo "E3 real-item evaluation (query embedding): $2 (2026-12-15)"
  echo "E4 real-item evaluation (generator): $3 (2026-12-15)"; echo "E4 real-item evaluation (judge model): $4 (2026-12-15)"
  echo "E3 real-item evaluation (judge embeddings): $5 (2026-12-15)"
}
e1_ok='E1 customer data: allowed (2026-12-15) opt-out confirmed 2026-12-14'
e1_pending='E1 customer data: pending (2026-12-15)'
e34() { echo 'E3 customer data: allowed (2026-12-15)'; echo 'E4 customer data: allowed (2026-12-15)'; }
head18() { # choice, E1 line, candidate, prompt line, then the role answers
  reg_block; echo "gates file sha256: $gh"; echo 'SCORECARD cap approved: $10.00 (2026-12-01)'
  echo "owner choice: $1 (2026-12-15)"; echo "$2"; e34; roles "${@:5}"
  echo "candidate for the scorecard: $3"; echo "candidate prompt: $4"; echo 'latency limit registered: none (budgets apply)'
}
all5=(allowed allowed allowed allowed allowed)
prompt_yes="with the approved prompt (sha256 $hb)"
set_register() { egress 'E1 customer data: pending (2026-11-28)' "$1" $'E3 customer data: allowed (2026-12-15)\nE4 customer data: allowed (2026-12-15)' "$(roles "${@:2}")"; }

set_register "$e1_ok" "${all5[@]}"; ledger
head18 'read now' "$e1_ok" V3 "$prompt_yes" "${all5[@]}" > "$rec/18-d.md"
t C6-t1 PASS "ok candidate V3" "E1 confirmed: the 'E1 confirmed' line is the candidate, with the approved prompt" chk candidate "$rec/18-d.md" "$rec/17.md" "$rec/14.md"
t C6-t2 PASS "ok scorecard decision: read" "read now, a candidate, every role allowed" chk scorecard decision "$rec/18-d.md"
swap "$rec/18-d.md" "$rec/18-d-f1.md" 's/^candidate for the scorecard: V3$/candidate for the scorecard: V1/'
t C6-f1 FAIL "does not follow from the candidate record" "a candidate that is not the line of the candidate record" chk candidate "$rec/18-d-f1.md" "$rec/17.md" "$rec/14.md"
swap "$rec/18-d.md" "$rec/18-d-f2.md" 's/^candidate prompt: .*$/candidate prompt: deployment default/'
t C6-f2 FAIL "'candidate prompt:' line does not follow" "the prompt adopted, the record says deployment default" chk candidate "$rec/18-d-f2.md" "$rec/17.md" "$rec/14.md"
head18 'stop' "$e1_ok" V3 "$prompt_yes" "${all5[@]}" > "$rec/18-stop-f.md"
t C6-f3 FAIL "must hold exactly the state line 'scorecard read: waits (owner stop)'" "'stop' with a candidate and no waits line" chk scorecard decision "$rec/18-stop-f.md"
{ cat "$rec/18-stop-f.md"; echo 'scorecard read: waits (owner stop)'; } > "$rec/18-stop.md"
echo '{"read": false, "verdict": null}' > "$rec/18-wait.json"
t C6-t3 PASS "waits (owner stop)" "'stop' with a candidate and its waits line" chk scorecard decision "$rec/18-stop.md"
{ head18 'later arm first: served embedder' "$e1_ok" V3 "$prompt_yes" "${all5[@]}"; echo 'scorecard read: waits (owner stop)'; } > "$rec/18-later-f.md"
t C6-f4 FAIL "waits (later wave)" "'later arm first' recorded with another state" chk scorecard decision "$rec/18-later-f.md"

set_register "$e1_pending" "${all5[@]}"
head18 'read now' "$e1_pending" L1 "$prompt_yes" "${all5[@]}" > "$rec/18-p.md"
t D28-t PASS "ok candidate L1" "E1 pending: the 'E1 pending' line (an L arm) is the candidate" chk candidate "$rec/18-p.md" "$rec/17.md" "$rec/14.md"
head18 'read now' "$e1_pending" V3 "$prompt_yes" "${all5[@]}" > "$rec/18-p-f1.md"
t D28-f1 FAIL "a V arm is the candidate while the E1 row does not read" "E1 pending and a V arm as candidate" chk candidate "$rec/18-p-f1.md" "$rec/17.md" "$rec/14.md"
head18 'read now' "$e1_ok" V3 "$prompt_yes" "${all5[@]}" > "$rec/18-p-f2.md"
t D28-f2 FAIL "not the last one of the egress register" "the record says E1 allowed, the register's last line says pending" chk candidate "$rec/18-p-f2.md" "$rec/17.md" "$rec/14.md"
egress 'E1 customer data: allowed (2026-12-15)' 'E3 customer data: allowed (2026-12-15)' 'E4 customer data: allowed (2026-12-15)' "$(roles "${all5[@]}")"
head18 'read now' 'E1 customer data: allowed (2026-12-15)' V3 "$prompt_yes" "${all5[@]}" > "$rec/18-p-f3.md"
t D28-f3 FAIL "only with 'opt-out confirmed <date>'" "E1 allowed with no confirmed opt-out date" chk candidate "$rec/18-p-f3.md" "$rec/17.md" "$rec/14.md"
egress "$e1_ok" 'E3 customer data: refused (2026-12-15)' 'E4 customer data: allowed (2026-12-15)' "$(roles "${all5[@]}")"
{ head18 'read now' "$e1_ok" none 'deployment default' "${all5[@]}" | sed 's/^E3 customer data: allowed/E3 customer data: refused/'; } > "$rec/18-none.md"
t C6-t4 PASS "ok candidate none" "a party of every arm refused: no candidate" chk candidate "$rec/18-none.md" "$rec/17.md" "$rec/14.md"
{ cat "$rec/18-none.md"; echo 'scorecard read: not read (no candidate)'; echo 'scorecard verdict: no_gain'; echo 'failing rules: no candidate'; } > "$rec/18-none-full.md"
echo '{"read": false, "verdict": "no_gain"}' > "$rec/18-none.json"
t C1-t1 PASS "not read (no candidate)" "no candidate: no read, verdict no_gain without a read" chk scorecard no-read "$rec/18-none-full.md" "$rec/18-none.json"

set_register "$e1_ok" "${all5[@]}"; ledger
echo '{"read": false, "verdict": null}' > "$rec/18-nr.json"
t C1-f1 FAIL "no skip" "read: false after 'read now' with a fixed candidate and every role allowed" chk scorecard no-read "$rec/18-d.md" "$rec/18-nr.json"
t C1-t2 PASS "waits (owner stop)" "the no-read branch with its state line" chk scorecard no-read "$rec/18-stop.md" "$rec/18-wait.json"
{ cat "$rec/18-stop.md"; run_line CAND.K1 r-ck1 yes; } > "$rec/18-stop-f2.md"
t C1-f2 FAIL "holds a read line" "the no-read branch with a read line on the record" chk scorecard no-read "$rec/18-stop-f2.md" "$rec/18-wait.json"
ledger "$(ledger_line v3-candidate r-ck1)"
t C1-f3 FAIL "the ledger holds a line for this registration" "the no-read branch with a ledger line of this registration" chk scorecard no-read "$rec/18-stop.md" "$rec/18-wait.json"
ledger
{ cat "$rec/18-stop.md"; echo 'scorecard verdict: no_gain'; echo 'failing rules: S-2'; } > "$rec/18-stop-f4.md"
t C1-f4 FAIL "holds no verdict" "a waiting state with a verdict" chk scorecard no-read "$rec/18-stop-f4.md" "$rec/18-wait.json"
echo '{"read": false, "verdict": "no_gain"}' > "$rec/18-wait-f.json"
t C1-f5 FAIL "must say read: false and the verdict of the state line" "a waiting state whose number file carries a verdict" chk scorecard no-read "$rec/18-stop.md" "$rec/18-wait-f.json"

set_register "$e1_ok" refused allowed allowed allowed allowed
head18 'read now' "$e1_ok" L1 "$prompt_yes" refused allowed allowed allowed allowed > "$rec/18-w-f1.md"
t W2-f1 FAIL "waits (egress decision)" "a role refused and no waiting state" chk scorecard decision "$rec/18-w-f1.md"
{ cat "$rec/18-w-f1.md"; echo 'scorecard read: waits (egress decision)'; } > "$rec/18-w.md"
t W2-t1 PASS "waits (egress decision)" "the reranker role refused: the read waits, also with an L candidate" chk scorecard decision "$rec/18-w.md"
grep -v 'judge embeddings' "$rec/18-w.md" > "$rec/18-w-f2.md"
t W2-f2 FAIL "judge embeddings" "no decision line for the judge embeddings" chk scorecard decision "$rec/18-w-f2.md"
set_register "$e1_ok" allowed allowed allowed 'not decided' allowed
head18 'read now' "$e1_ok" V3 "$prompt_yes" "${all5[@]}" > "$rec/18-w-f3.md"
t W2-f3 FAIL "is not the last one of the egress register" "the record says the judge model is allowed, the register says not decided" chk scorecard decision "$rec/18-w-f3.md"
{ head18 'read now' "$e1_ok" V3 "$prompt_yes" allowed allowed allowed 'not decided' allowed; echo 'scorecard read: waits (egress decision)'; } > "$rec/18-w2.md"
t W2-t2 PASS "waits (egress decision)" "the judge model not decided: the read waits" chk scorecard decision "$rec/18-w2.md"

set_register "$e1_ok" "${all5[@]}"; ledger
{ head18 'read now' "$e1_ok" V3 "$prompt_yes" "${all5[@]}"; echo 'S-0: pass'; } > "$rec/18-s0.md"
t C3-t1 PASS "ok ledger before" "no ledger line for this registration before the read" chk ledger before "$rec/18-s0.md"
ledger "$(ledger_line v3-candidate r-old)"
t C3-f1 FAIL "already holds 1 line" "the ledger already holds a line of this registration" chk ledger before "$rec/18-s0.md"
swap "$rec/18-s0.md" "$rec/18-s0-f.md" "s/^gates file sha256: .*/gates file sha256: $hc/"
t C3-f2 FAIL "is not the hash of the gates file" "the record names another gates file hash" chk ledger before "$rec/18-s0-f.md"
ledger
{ echo "gates file sha256: $hc"; cat "$rec/18-s0.md"; } > "$rec/18-s0-t2.md"
t C3-t3 PASS "ok ledger before" "an older gates hash line above the current one: the last counts" chk ledger before "$rec/18-s0-t2.md"

rules18() { # ship line, S-1, S-2, S-2s, S-3, S-4, S-5, S-6, K2, K3
  echo "ship_check vs REF-B: $1"; echo "S-1: $2"; echo "S-2: $3"; echo "S-2s: $4"; echo "S-3: $5"; echo "S-4: $6"; echo "S-5: $7"; echo "S-6: $8"; echo "K2: $9"; echo "K3: ${10}"
}
k1() { run_line CAND.K1 r-ck1 "${1:-yes}" "$hc" 120; run_line REF-B.K1 r-bk1 yes "$hc" 120; run_line REF-A.K1 r-ak1 yes "$hc" 120; }
k2_none() { for r in CAND.K2 REF-B.K2 REF-A.K2; do echo "$r: not run (precondition)"; done; }
k2_ran() { run_line CAND.K2 r-ck2 yes "$hb" 80; run_line REF-B.K2 r-bk2 yes "$hb" 80; run_line REF-A.K2 r-ak2 yes "$hb" 80; }
read18() { cat "$rec/18-s0.md"; echo 'SCORECARD owner start: 2026-12-16'; }
num18() { # verdict, exit code, passed, target_delta, reads...; the reason codes: none with exit 0, else $ship_reasons
  local reads codes=''; reads="$(printf '%s, ' "${@:5}")"
  [ "$2" = 0 ] || codes="${ship_reasons:-\"target_not_improved\"}"
  printf '{"read": true, "verdict": "%s", "reads": [%s], "ship_check": {"vs_ref_b": {"exit_code": %s, "passed": %s, "target_delta": %s, "reasons": [%s]}}}\n' "$1" "${reads%, }" "$2" "$3" "$4" "$codes"
}
# the figures the rule lines follow from (amendment paragraph 15):
# fk1 [faithfulness] [answer_relevance] [false answers on no_answer] [p50] [p95] [invalid citations]; fk2 [recall_at_5] [recall_at_10] [mrr] [false refusals]
fk1() { printf '"faithfulness": %s, "answer_relevance": %s, "false_answer_rate_no_answer": %s, "p50_ms": %s, "p95_ms": %s, "invalid_citation_rate": %s' "${1:-0.90}" "${2:-0.85}" "${3:-0.03}" "${4:-700}" "${5:-1500}" "${6:-0}"; }
fk2() { printf '"recall_at_5": %s, "recall_at_10": %s, "mrr": %s, "false_refusal_rate": %s' "${1:-0.70}" "${2:-0.80}" "${3:-0.60}" "${4:-0.05}"; }
ck1() { num_run CAND.K1 r-ck1 true "$hc" 120 "$(fk1 "$@")"; }
bk1() { num_run REF-B.K1 r-bk1 true "$hc" 120 "$(fk1 "$@")"; }
n_k1=("$(ck1)" "$(bk1)" "$(num_run REF-A.K1 r-ak1 true "$hc" 120)")
n_k2=("$(num_run CAND.K2 r-ck2 true "$hb" 80 "$(fk2)")" "$(num_run REF-B.K2 r-bk2 true "$hb" 80 "$(fk2)")" "$(num_run REF-A.K2 r-ak2 true "$hb" 80)")
l_k1=("$(ledger_line v3-candidate r-ck1)" "$(ledger_line ref-b r-bk1)" "$(ledger_line ref-a r-ak1)")
l_k2=("$(ledger_line v3-candidate.benchmark r-ck2)" "$(ledger_line ref-b.benchmark r-bk2)" "$(ledger_line ref-a.benchmark r-ak2)")
na='not applicable (REF-B stable)'; nofit='not applicable (no fit)'

{ read18; k1; k2_none; rules18 'exit 0' pass pass "$na" pass pass pass pass "$nofit" pass; echo 'ledger lines appended: 3'; echo 'scorecard verdict: better'; echo 'SCORECARD spend: $7.40'; } > "$rec/18.md"
num18 better 0 true 0.06 "${n_k1[@]}" > "$rec/18.json"
ledger "${l_k1[@]}"
t C2-t1 PASS "ok ledger after: 3 lines" "three reads, three ledger lines of this registration" chk ledger after "$rec/18.md" "$rec/18.json"
t C4-t1 PASS "ok verdict better" "every rule passes, K2 not applicable, the ship check passed" chk verdict "$rec/18.md" "$rec/18.json" "$rec/07.md"
t C1-t3 PASS "ok scorecard read: read" "the read branch after 'read now'" chk scorecard read "$rec/18.md" "$rec/18.json"
t S1-t3 PASS "ok start SCORECARD" "the reads lie below the owner start line" chk start "$rec/18.md" SCORECARD
grep -v 'SCORECARD owner start' "$rec/18.md" > "$rec/18-nostart.md"
t S1-f8 FAIL "no 'SCORECARD owner start:" "scorecard reads with no owner start line" chk start "$rec/18-nostart.md" SCORECARD
ledger "$(ledger_line v3-candidate r-x1 "$other_plan")" "$(ledger_line ref-b r-x2 "$other_plan")" "$(ledger_line ref-a r-x3 "$other_plan")"
t C2-f1 FAIL "not exactly one per read" "the last ledger lines are private test lines of another registration" chk ledger after "$rec/18.md" "$rec/18.json"
ledger "${l_k1[@]}" "$(ledger_line v3-candidate r-extra)"
t C2-f2 FAIL "not exactly one per read" "a fourth ledger line of this registration with no read" chk ledger after "$rec/18.md" "$rec/18.json"
ledger "${l_k1[@]}"
swap "$rec/18.md" "$rec/18-f-count.md" 's/^ledger lines appended: 3$/ledger lines appended: 6/'
t C2-f3 FAIL "'ledger lines appended:' differs" "the appended count differs from the ledger" chk ledger after "$rec/18-f-count.md" "$rec/18.json"
num18 better 0 true 0.06 "${n_k1[0]}" "${n_k1[1]}" > "$rec/18-f-reads.json"
t C2-f4 FAIL "does not equal the run line" "a read of the record missing from the number file" chk ledger after "$rec/18.md" "$rec/18-f-reads.json"
ledger "$(ledger_line v3-candidate.benchmark r-ck1)" "${l_k1[1]}" "${l_k1[2]}"
t C2-f5 FAIL "config_name does not fit its read" "a K1 read entered under the benchmark name" chk ledger after "$rec/18.md" "$rec/18.json"
ledger "${l_k1[@]}"
grep -v '^REF-B.K2' "$rec/18.md" > "$rec/18-f-k2line.md"
t C5-f1 FAIL "REF-B.K2: no run line and no not-run line" "a compared read with neither a run nor a not-run line (ledger)" chk ledger after "$rec/18-f-k2line.md" "$rec/18.json"
t C5-f2 FAIL "REF-B.K2: no run line and no not-run line" "the same (verdict)" chk verdict "$rec/18-f-k2line.md" "$rec/18.json" "$rec/07.md"

{ read18; k1; k2_ran; rules18 'exit 0' pass pass "$na" pass pass pass pass pass pass; echo 'ledger lines appended: 6'; echo 'scorecard verdict: better'; } > "$rec/18-k2.md"
num18 better 0 true 0.06 "${n_k1[@]}" "${n_k2[@]}" > "$rec/18-k2.json"
ledger "${l_k1[@]}" "${l_k2[@]}"
t C5-t PASS "ok ledger after: 6 lines" "six reads, each with its line and its ledger line" chk ledger after "$rec/18-k2.md" "$rec/18-k2.json"
t C4-t2 PASS "ok verdict better" "better with the benchmark read and passed" chk verdict "$rec/18-k2.md" "$rec/18-k2.json" "$rec/07.md"
swap "$rec/18-k2.md" "$rec/18-k2-f1.md" 's/^K2: pass$/K2: fail (recall_at_10 beyond band)/'
num18 better 0 true 0.06 "${n_k1[@]}" "$(num_run CAND.K2 r-ck2 true "$hb" 80 "$(fk2 0.70 0.70)")" "${n_k2[1]}" "${n_k2[2]}" > "$rec/18-k2-low.json"
t C4-f1 FAIL "verdict is not what the rule lines give" "'better' next to 'K2: fail'" chk verdict "$rec/18-k2-f1.md" "$rec/18-k2-low.json" "$rec/07.md"
swap "$rec/18-k2.md" "$rec/18-k2-f2.md" 's/^K2: pass$/K2: not applicable (no fit)/'
t C4-f2 FAIL "go together" "'K2: not applicable' although the benchmark reads ran" chk verdict "$rec/18-k2-f2.md" "$rec/18-k2.json" "$rec/07.md"
{ read18; k1; run_line CAND.K2 r-ck2 yes "$hb" 80; echo 'REF-B.K2: not run (cap)'; run_line REF-A.K2 r-ak2 yes "$hb" 80; rules18 'exit 0' pass pass "$na" pass pass pass pass pass pass; echo 'scorecard verdict: better'; } > "$rec/18-k2-f3.md"
t C4-f3 FAIL "'K2: fail (not read)' holds exactly when" "'K2: pass' although REF-B's benchmark read did not run" chk verdict "$rec/18-k2-f3.md" "$rec/18-k2.json" "$rec/07.md"

ledger "${l_k1[@]}"
swap "$rec/18.md" "$rec/18-f1.md" 's/^S-5: pass$/S-5: fail (p95 2400)/'
num18 better 0 true 0.06 "$(ck1 0.90 0.85 0.03 700 2400)" "${n_k1[1]}" "${n_k1[2]}" > "$rec/18-slow.json"
t C4-f4 FAIL "verdict is not what the rule lines give" "'better' next to 'S-5: fail'" chk verdict "$rec/18-f1.md" "$rec/18-slow.json" "$rec/07.md"
swap "$rec/18.md" "$rec/18-f2.md" 's/^S-2: pass$/S-2: fail/'
t C4-f5 FAIL "go together" "'S-2: fail' next to a ship check that exited 0" chk verdict "$rec/18-f2.md" "$rec/18.json" "$rec/07.md"
num18 better 1 false 0.06 "${n_k1[@]}" > "$rec/18-f3.json"
t C4-f6 FAIL "is not the result in the number file" "the record says exit 0, the number file exit 1" chk verdict "$rec/18.md" "$rec/18-f3.json" "$rec/07.md"
{ read18; k1; k2_none; rules18 'exit 1' pass 'fail (target_not_improved)' "$na" pass pass pass pass "$nofit" pass; echo 'ledger lines appended: 3'; echo 'scorecard verdict: no_gain'; } > "$rec/18-ng-f.md"
num18 no_gain 1 false 0.01 "${n_k1[@]}" > "$rec/18-ng.json"
t C4-f7 FAIL "must name exactly: S-2" "no_gain without its 'failing rules:' line" chk verdict "$rec/18-ng-f.md" "$rec/18-ng.json" "$rec/07.md"
{ cat "$rec/18-ng-f.md"; echo 'failing rules: S-2'; } > "$rec/18-ng.md"
t C4-t3 PASS "ok verdict no_gain" "no_gain with the failing rule named" chk verdict "$rec/18-ng.md" "$rec/18-ng.json" "$rec/07.md"
swap "$rec/18.md" "$rec/18-f4.md" 's/^scorecard verdict: better$/scorecard verdict: no_gain/'
t C4-f8 FAIL "verdict is not what the rule lines give" "no_gain next to rules that all pass" chk verdict "$rec/18-f4.md" "$rec/18.json" "$rec/07.md"
grep -v '^S-0: pass' "$rec/18.md" > "$rec/18-f5.md"
t C4-f9 FAIL "S-0: pass" "a verdict without 'S-0: pass'" chk verdict "$rec/18-f5.md" "$rec/18.json" "$rec/07.md"
t W3-f7 FAIL "S-2s line does not follow" "REF-B unstable on the tracer record, S-2s recorded not applicable" chk verdict "$rec/18.md" "$rec/18.json" "$rec/07-u.md"
swap "$rec/18.md" "$rec/18-u.md" "s/^S-2s: .*/S-2s: pass/"
t W3-t4 PASS "ok verdict better" "REF-B unstable and the gain above 3 times its spread" chk verdict "$rec/18-u.md" "$rec/18.json" "$rec/07-u.md"
num18 better 0 true 0.02 "${n_k1[@]}" > "$rec/18-u-f.json"
t W3-f8 FAIL "S-2s line does not follow" "REF-B unstable and the gain below 3 times its spread, S-2s recorded pass" chk verdict "$rec/18-u.md" "$rec/18-u-f.json" "$rec/07-u.md"
swap "$rec/18.md" "$rec/18-u-f2.md" "s/^S-2s: .*/S-2s: fail/"
t C4-f10 FAIL "verdict is not what the rule lines give" "'better' next to 'S-2s: fail'" chk verdict "$rec/18-u-f2.md" "$rec/18-u-f.json" "$rec/07-u.md"

{ read18; k1 no; echo 'CAND.K1 invalid: incomplete run'; k2_none; rules18 'exit 0' pass pass "$na" pass pass pass pass "$nofit" pass; echo 'scorecard verdict: better'; } > "$rec/18-inv-f1.md"
t C3-f3 FAIL "the ship check ran although" "'better' resting on a K1 read with valid=no" chk verdict "$rec/18-inv-f1.md" "$rec/18.json" "$rec/07.md"
{ read18; echo 'CAND.K1: not run (cap)'; run_line REF-B.K1 r-bk1 yes "$hc" 120; run_line REF-A.K1 r-ak1 yes "$hc" 120; k2_none; rules18 'exit 0' pass pass "$na" pass pass pass pass "$nofit" pass; echo 'scorecard verdict: better'; } > "$rec/18-inv-f2.md"
t C3-f4 FAIL "the ship check ran although" "'better' resting on a K1 read that did not run" chk verdict "$rec/18-inv-f2.md" "$rec/18.json" "$rec/07.md"
{ read18; k1 no; echo 'CAND.K1 invalid: incomplete run'; k2_none; rules18 'not run (invalid read)' pass fail "$na" 'fail (no answers)' 'fail (not read)' 'fail (not read)' pass "$nofit" 'fail (not read)'; echo 'ledger lines appended: 3'; echo 'scorecard verdict: no_gain'; echo 'failing rules: R0-7, S-2, S-3, S-4, S-5, K3'; } > "$rec/18-inv.md"
num18 no_gain 1 false 0.0 "$(num_run CAND.K1 r-ck1 false "$hc" 120)" "${n_k1[1]}" "${n_k1[2]}" > "$rec/18-inv.json"
t C3-t2 PASS "ok verdict no_gain" "an invalid K1 read: no ship check, no_gain, R0-7 first" chk verdict "$rec/18-inv.md" "$rec/18-inv.json" "$rec/07.md"

# plan 19 (C16)
echo "verdict file sha256: $hv" > "$rec/16.md"
version_line="scorecard version in force: gates $(printf '%s' "$gh" | cut -c1-12) real-set $(printf '%s' "$hv" | cut -c1-12) verdict better"
{ echo "$version_line"; echo 'proposed settings: candidate values'; echo 'RAG_EVAL_ENDPOINT_ENABLED=false'; echo "$e1_ok"; e34; echo 'decision record drafted'; echo 'settings decided: candidate values (2026-12-20)'; echo 'owner decision recorded: 2026-12-20'; } > "$rec/19.md"
t C16-t1 PASS "ok version" "the version line equals the scorecard record and the real-set record" chk version "$rec/19.md" "$rec/18.md" "$rec/16.md"
t C16-t2 PASS "ok settings proposed=candidate values decided=candidate values" "candidate values after 'better' from a read" chk settings "$rec/19.md" "$rec/18.md"
swap "$rec/19.md" "$rec/19-f1.md" 's/ verdict better$/ verdict no_gain/'
t C16-f1 FAIL "does not equal its sources" "the version line names another verdict" chk version "$rec/19-f1.md" "$rec/18.md" "$rec/16.md"
swap "$rec/19.md" "$rec/19-f2.md" "s/gates [a-f0-9]\{12\}/gates 0123456789ab/"
t C16-f2 FAIL "does not equal its sources" "the version line names another gates hash" chk version "$rec/19-f2.md" "$rec/18.md" "$rec/16.md"
t C16-f3 FAIL "only after 'scorecard verdict: better' from a read" "candidate values decided after no_gain" chk settings "$rec/19.md" "$rec/18-ng.md"
t C16-f4 FAIL "only after 'scorecard verdict: better' from a read" "candidate values decided with no read (no candidate)" chk settings "$rec/19.md" "$rec/18-none-full.md"
t C16-f5 FAIL "scorecard verdict" "candidate values decided while the read waits" chk settings "$rec/19.md" "$rec/18-stop.md"
grep -v '^owner decision recorded' "$rec/19.md" > "$rec/19-f6.md"
t C16-f6 FAIL "owner decision recorded: <date>" "settings decided without the dated owner decision line" chk settings "$rec/19-f6.md" "$rec/18.md"
printf 'RAG_EVAL_ENDPOINT_ENABLED=false is not set yet\n' > "$rec/19-f7.md"
t C16-f7 FAIL "found 0 line" "the endpoint value only inside another sentence" chk line "$rec/19-f7.md" 'RAG_EVAL_ENDPOINT_ENABLED=false'
{ echo 'proposed settings: general configuration (reference (b) values)'; echo "$e1_ok"; e34; echo 'settings decided: reference (b) values (2026-12-20)'; echo 'owner decision recorded: 2026-12-20'; } > "$rec/19-b.md"
t C16-t3 PASS "decided=reference (b) values" "no_gain: reference (b) values with the hosted reranker's row allowed" chk settings "$rec/19-b.md" "$rec/18-ng.md"
# S8, G19-1: one form for the customer-data line, the copy of the register's last line
grep -v '^E3 customer data' "$rec/19-b.md" > "$rec/19-b-f1.md"
t SET-f1 FAIL "'E3 customer data:' line is not the last one of the egress register" "a decision record without the copied line of a row the settings depend on" chk settings "$rec/19-b-f1.md" "$rec/18-ng.md"
{ grep -v ' customer data' "$rec/19-b.md"; echo 'third party E1: customer data allowed (2026-12-15) opt-out confirmed 2026-12-14'; echo 'third party E3: customer data allowed (2026-12-15)'; echo 'third party E4: customer data allowed (2026-12-15)'; } > "$rec/19-b-f2.md"
t SET-f2 FAIL "in no other form" "the decision per third party written in another form than the register's" chk settings "$rec/19-b-f2.md" "$rec/18-ng.md"
grep -v '^E1 customer data' "$rec/19-b.md" > "$rec/19-b-f3.md"
t SET-f3 FAIL "'E1 customer data:' line is not the last one of the egress register" "reference (b) values without the copied E1 line" chk settings "$rec/19-b-f3.md" "$rec/18-ng.md"
{ echo 'proposed settings: general configuration (reference (a) values)'; e34; echo 'settings decided: reference (a) values (2026-12-20)'; echo 'owner decision recorded: 2026-12-20'; } > "$rec/19-a.md"
t SET-t1 PASS "decided=reference (a) values" "reference (a) values: the E1 line is not needed" chk settings "$rec/19-a.md" "$rec/18-ng.md"
set_register "$e1_pending" "${all5[@]}"
t D28-f4 FAIL "need the E1 row at 'customer data: allowed'" "reference (b) values while the hosted reranker's row is pending" chk settings "$rec/19-b.md" "$rec/18-ng.md"
t D28-f5 FAIL "need the E1 row at 'customer data: allowed'" "a V candidate's values while that row is pending" chk settings "$rec/19.md" "$rec/18.md"
set_register "$e1_ok" "${all5[@]}"

# plan 20 (C17, C18)
p_lines() { # status of P1..P6
  local i=0 name
  for name in 'corpus licence' 'scorecard verdict on record' 'owner decision recorded' 'third parties' 'notice' 'checklist inputs complete'; do
    i=$((i + 1)); echo "P$i $name: $(eval "echo \${$i}") (fixture evidence)"
  done
  for i in 1 2 3 4 5 6 7; do echo "SITE-0$i: in place"; done
}
c1_met='C1 go-live precondition: met (2026-12-18)'; c1_not='C1 go-live precondition: not met (2026-11-28)'
licence "$c1_not" "$c1_met"
{ p_lines met met met met met met; echo "$c1_met"; echo 'go-live preconditions: all met'; } > "$rec/20-p.md"
t C17-t1 PASS "ok preconditions: all met" "six lines met, the licence register's last C1 line met" chk preconditions "$rec/20-p.md"
{ p_lines met met 'not met' met met met; echo "$c1_met"; echo 'go-live preconditions: all met'; } > "$rec/20-p-f1.md"
t C17-f1 FAIL "summary line does not follow" "'all met' with P3 not met" chk preconditions "$rec/20-p-f1.md"
{ p_lines met met 'not met' 'not met' met met; echo "$c1_met"; echo 'go-live preconditions: not met: P3'; } > "$rec/20-p-f2.md"
t C17-f2 FAIL "summary line does not follow" "the summary names one of two unmet lines" chk preconditions "$rec/20-p-f2.md"
{ p_lines met met 'not met' 'not met' met met; echo "$c1_met"; echo 'go-live preconditions: not met: P3, P4'; } > "$rec/20-p-t2.md"
t C17-t2 PASS "not met: P3, P4" "the summary names exactly the unmet lines" chk preconditions "$rec/20-p-t2.md"
grep -v '^P5 ' "$rec/20-p.md" > "$rec/20-p-f3.md"
t C17-f3 FAIL "P5 line" "a precondition line missing" chk preconditions "$rec/20-p-f3.md"
licence "$c1_met" "$c1_not"
t C17-f4 FAIL "not the last one of the licence register" "P1 met although the licence register's last C1 line reads not met" chk preconditions "$rec/20-p.md"
{ p_lines met met met met met met; echo "$c1_not"; echo 'go-live preconditions: all met'; } > "$rec/20-p-f5.md"
t C17-f5 FAIL "P1 does not read what the C1 line" "P1 met next to the C1 line 'not met'" chk preconditions "$rec/20-p-f5.md"
{ p_lines 'not met' met met met met met; echo "$c1_not"; echo 'go-live preconditions: not met: P1'; } > "$rec/20-p-t3.md"
t C17-t3 PASS "not met: P1" "no permission on record: P1 not met and named" chk preconditions "$rec/20-p-t3.md"
licence "$c1_not" "$c1_met"
# P1 of the plan check: a SITE gap of the inventory blocks P6 until it has a disposition
swap "$rec/20-p.md" "$rec/20-s-f1.md" 's/^SITE-02: in place/SITE-02: gap: grants not checked/'
t SITE-f1 FAIL "P6 reads 'met' although SITE-02 is a gap without a disposition line" "all met with an open SITE gap" chk preconditions "$rec/20-s-f1.md"
{ cat "$rec/20-s-f1.md"; echo 'SITE-02 disposition: closed by G04-2 (04-readiness.md)'; } > "$rec/20-s-t1.md"
t SITE-t1 PASS "ok preconditions: all met" "a gap closed by a rule of this phase" chk preconditions "$rec/20-s-t1.md"
{ p_lines met met met met met 'not met'; echo "$c1_met"; echo 'go-live preconditions: not met: P6'; } | sed 's/^SITE-05: in place/SITE-05: gap: addition not split/' > "$rec/20-s-t2.md"
t SITE-t2 PASS "not met: P6" "an open gap: P6 not met and named" chk preconditions "$rec/20-s-t2.md"
{ cat "$rec/20-s-f1.md"; echo 'SITE-02 disposition: phase 8 checklist (owner, 2026-12-19)'; } > "$rec/20-s-t3.md"
t SITE-t3 PASS "ok preconditions: all met" "a gap the owner sends to the Phase 8 checklist" chk preconditions "$rec/20-s-t3.md"
{ cat "$rec/20-p.md"; echo 'SITE-03 disposition: phase 9 request 21 (owner, 2026-12-19)'; } > "$rec/20-s-f2.md"
t SITE-f2 FAIL "SITE-03: at most one disposition line" "a disposition line for a line that reads 'in place'" chk preconditions "$rec/20-s-f2.md"
{ cat "$rec/20-s-f1.md"; echo 'SITE-02 disposition: later'; } > "$rec/20-s-f3.md"
t SITE-f3 FAIL "SITE-02: at most one disposition line" "a disposition outside its three forms" chk preconditions "$rec/20-s-f3.md"
grep -v '^SITE-07' "$rec/20-p.md" > "$rec/20-s-f4.md"
t SITE-f4 FAIL "SITE-07 line" "a SITE line missing" chk preconditions "$rec/20-s-f4.md"

twenty() { # P3 status, summary, owner go, live checks, applied line, address line
  p_lines met met "$1" met met met; echo "$c1_met"; echo "go-live preconditions: $2"
  echo "owner go: $3 (2026-12-21)"; echo "v5.0 live checks on the deployment: $4 (2026-12-21)"
  echo 'LIVE-20 owner start: 2026-12-22'; echo "applied: $5"; echo "address: $6"
}
site='https://site.example.invalid'
made='decided settings (27 variables)'; moved="moved to $site"
twenty met 'all met' 'apply and move' finished "$made" "$moved" > "$rec/20.md"
t C18-t1 PASS "ok oneway done=applied,address" "both steps with the owner's go, every precondition, finished checks, decided settings" chk oneway "$rec/20.md" "$rec/19.md" "$site"
t S1-t4 PASS "ok start LIVE-20" "the two one-way lines lie below the owner start line" chk start "$rec/20.md" LIVE-20 --before 'applied: decided settings .+' 'address: moved to .+'
twenty met 'all met' neither finished 'nothing (owner go: neither)' "$moved" > "$rec/20-f1.md"
t C18-f1 FAIL "is not allowed" "'owner go: neither' with the address moved" chk oneway "$rec/20-f1.md" "$rec/19.md" "$site"
twenty 'not met' 'not met: P3' 'apply and move' finished "$made" "$moved" > "$rec/20-f2.md"
t C18-f2 FAIL "is not allowed" "settings applied with a precondition not met" chk oneway "$rec/20-f2.md" "$rec/19.md" "$site"
twenty met 'all met' 'apply and move' open "$made" 'not moved (v5.0 live checks open)' > "$rec/20-f3.md"
t C18-f3 FAIL "is not allowed" "settings applied while the v5.0 live checks are open" chk oneway "$rec/20-f3.md" "$rec/19.md" "$site"
swap "$rec/19.md" "$rec/19-none.md" 's/^settings decided: .*/settings decided: none (2026-12-20)/'
t C18-f4 FAIL "is not allowed" "settings applied although the owner decided none" chk oneway "$rec/20.md" "$rec/19-none.md" "$site"
grep -v '^settings decided\|^owner decision recorded' "$rec/19.md" > "$rec/19-open.md"
t C18-f5 FAIL "is not allowed" "the address moved with no decided settings" chk oneway "$rec/20.md" "$rec/19-open.md" "$site"
twenty met 'all met' 'move only' finished "$made" "$moved" > "$rec/20-f6.md"
t C18-f6 FAIL "is not allowed" "settings applied under 'owner go: move only'" chk oneway "$rec/20-f6.md" "$rec/19.md" "$site"
twenty met 'all met' 'apply and move' finished 'nothing (preconditions not met)' "$moved" > "$rec/20-f7.md"
t C18-f7 FAIL "every condition of G20-4 holds" "a reason the record does not show" chk oneway "$rec/20-f7.md" "$rec/19.md" "$site"
twenty met 'all met' neither finished 'nothing (owner go: neither)' 'not moved (owner go: neither)' > "$rec/20-t2.md"
t C18-t2 PASS "ok oneway done=nothing" "'owner go: neither': nothing applied, nothing moved" chk oneway "$rec/20-t2.md" "$rec/19.md" "$site"
twenty met 'all met' 'move only' finished 'nothing (owner go: move only)' "$moved" > "$rec/20-t3.md"
t C18-t3 PASS "ok oneway done=address" "'move only': the address moved, nothing applied" chk oneway "$rec/20-t3.md" "$rec/19.md" "$site"
twenty 'not met' 'not met: P3' 'apply and move' finished 'nothing (preconditions not met)' 'not moved (preconditions not met)' > "$rec/20-t4.md"
t C18-t4 PASS "ok oneway done=nothing" "a precondition not met: neither step, with the reason" chk oneway "$rec/20-t4.md" "$rec/19.md" "$site"
t C18-f8 FAIL "every condition of G20-4 holds" "the address moved to another host than the registered one" chk oneway "$rec/20.md" "$rec/19.md" https://other.example.invalid
grep -v 'LIVE-20 owner start' "$rec/20.md" > "$rec/20-f8.md"
t S1-f9 FAIL "no 'LIVE-20 owner start:" "a one-way step with no owner start line" chk start "$rec/20-f8.md" LIVE-20 --before 'applied: decided settings .+' 'address: moved to .+'

t C19-f1 FAIL "a product path differs" "a committed product change, guards called from the phase directory" bash -c "cd '$work/a4a/$P' && bash configs/check_record.sh guards"
t C19-f2 FAIL "a private file is tracked" "a tracked private file, guards called from the repository's eval directory" bash -c "cd '$work/a3/eval' && bash ../$P/configs/check_record.sh guards"

# ---- stage 3 (amendment paragraphs 8 to 10): R0-8 across records, R0-5 against the decisions record, R0-4, order, share

{ valid_arm V1 'shown better'; valid_arm L0 'shown worse'; echo 'L1: not run (cap)'; } > "$rec/same.md"
t R8-t1 PASS "ok arm V1 L0 L1" "arms that carry the manifest of the tracer record's REF-B.1 run" chk arm --same-as "$rec/tracer-runs.md" REF-B.1 "$rec/same.md" V1 L0 L1
swap "$rec/same.md" "$rec/same-f1.md" '/^L0 run/ s/items=300/items=299/'
t R8-f1 FAIL "does not carry the golden hash and the item count of REF-B.1" "an arm with another item count than the tracer's" chk arm --same-as "$rec/tracer-runs.md" REF-B.1 "$rec/same-f1.md" V1 L0 L1
swap "$rec/same.md" "$rec/same-f2.md" "/^V1 run/ s/golden_sha256=$ha/golden_sha256=$hb/"
t R8-f2 FAIL "does not carry the golden hash and the item count of REF-B.1" "an arm with another golden hash than the tracer's" chk run --same-as "$rec/tracer-runs.md" REF-B.1 "$rec/same-f2.md" V1 L0 L1
t R8-f3 FAIL "V1 has no run line in the reference record" "the reference label did not run in the other record" chk run --same-as "$rec/arm-nr.md" V1 "$rec/same.md" V1 L0 L1
t R8-t2 PASS "ok run V1" "no listed arm ran: nothing to compare" chk run --same-as "$rec/tracer-runs.md" REF-B.1 "$rec/arm-nr.md" V1
t R8-f4 FAIL "usage" "--same-as without its label" chk run --same-as "$rec/tracer-runs.md"

printf 'TRACER cap approved: $200.00 (2026-12-01)\nQUERY cap approved: $3.00 (2026-12-01)\n' > "$rec/dec.md"
t R5-t1 PASS "ok spend" "the cap line is the decisions record's" chk spend "$rec/spend.md" TRACER --decisions "$rec/dec.md"
printf 'TRACER cap approved: $250.00 (2026-12-01)\nTRACER spend: $210.00\n' > "$rec/dec-f1.md"
t R5-f1 FAIL "not a copy of the decisions record's cap line" "a cap copied with a higher amount than the decisions record's" chk spend "$rec/dec-f1.md" TRACER --decisions "$rec/dec.md"
printf '%s\nTRACER cap approved: $250.00 (2026-12-03)\nTRACER spend: $210.00\n' "$cap" > "$rec/dec-t2.md"
t R5-t2 PASS "ok spend" "a raised cap: the first line is the copy, a later approval line follows" chk spend "$rec/dec-t2.md" TRACER --decisions "$rec/dec.md"
t R5-f2 FAIL "the decisions record holds no cap line" "a label the decisions record has no cap line for" chk spend "$rec/spend.md" TRACER --decisions "$rec/reg.md"
t R5-t3 PASS "ok start QUERY" "owner start with the cap copied from the decisions record" chk start "$rec/start.md" QUERY --decisions "$rec/dec.md" --before 'query-side arms recorded'
printf 'QUERY cap approved: $3.00 (2026-11-30)\n' > "$rec/dec-other.md"
t R5-f3 FAIL "not a copy of the decisions record's cap line" "a cap line whose date differs from the decisions record's (start)" chk start "$rec/start.md" QUERY --decisions "$rec/dec-other.md"
t R5-t4 PASS "ok start LIVE-16" "a live label has no cap to compare" chk start "$rec/start-live.md" LIVE-16 --decisions "$rec/dec.md" --before 'real set v1 frozen: .+'
t R5-f4 FAIL "usage" "--decisions without its record" chk spend "$rec/spend.md" TRACER --decisions

e_ok='E1 evaluation use: allowed (2026-12-02)'; e_no='E1 evaluation use: refused (2026-12-03)'; e3='E3 evaluation use: allowed (2026-12-01)'
egress 'E1 evaluation use: refused (2026-12-01)' "$e_ok" "$e3"
{ echo "$e_ok"; echo "$e3"; valid_arm V1 'shown better'; echo 'L0: not run (cap)'; } > "$rec/egr.md"
t R4-t1 PASS "ok egress E1 E3" "the rows an arm needs read allowed; the record carries the register's last lines" chk egress "$rec/egr.md" E1 E3 --arms V1
t R4-t2 PASS "ok egress E1 E3" "the same without arms: every row allowed" chk egress "$rec/egr.md" E1 E3
egress "$e_ok" "$e_no" "$e3"
t R4-f1 FAIL "not the last one of the egress register" "the record says allowed, the register's last line says refused" chk egress "$rec/egr.md" E1 E3 --arms V1
swap "$rec/egr.md" "$rec/egr-f2.md" "s/^E1 evaluation use: .*/$e_no/"
t R4-f2 FAIL "V1 ran although E1 does not read" "an arm ran although a row it needs is refused" chk egress "$rec/egr-f2.md" E1 E3 --arms V1
{ echo "$e_no"; echo "$e3"; echo 'V1: not run (egress decision)'; valid_arm L0 'shown worse'; } > "$rec/egr-t3.md"
t R4-t3 PASS "no listed arm ran" "a refused row: the arm that needs it did not run" chk egress "$rec/egr-t3.md" E1 E3 --arms V1
t R4-t4 PASS "ok egress E3" "the local arm of the same record needs only the allowed row" chk egress "$rec/egr-t3.md" E3 --arms L0
t R4-f3 FAIL "does not read 'evaluation use: allowed'" "the same record where every row must be allowed" chk egress "$rec/egr-t3.md" E1 E3
{ cat "$rec/egr-t3.md"; echo 'E5 evaluation use: allowed (2026-12-01)'; } > "$rec/egr-f4.md"
t R4-f4 FAIL "not the last one of the egress register" "an allowed line the register does not hold" chk egress "$rec/egr-f4.md" E5 --arms V1
t R4-t5 PASS "no listed arm ran" "a row the owner left open: no line in the register, none in the record, the arm did not run" chk egress "$rec/egr-t3.md" E5 --arms V1
t R4-f5 FAIL "L0 ran although E5 does not read" "a row the owner left open and an arm that ran" chk egress "$rec/egr-t3.md" E5 --arms L0
egress 'E1 evaluation use: allowed' "$e3"
t R4-f6 FAIL "malformed" "a register line without its date" chk egress "$rec/egr.md" E1 E3
set_register "$e1_ok" "${all5[@]}"

t ORD-t1 PASS "ok order" "'S-0: pass' lies above the owner start of the read" chk order "$rec/18.md" 'S-0: pass' 'SCORECARD owner start: .+'
{ echo 'SCORECARD owner start: 2026-12-16'; echo 'S-0: pass'; } > "$rec/ord-f1.md"
t ORD-f1 FAIL "lies above a line of" "the owner start written above 'S-0: pass'" chk order "$rec/ord-f1.md" 'S-0: pass' 'SCORECARD owner start: .+'
t ORD-f2 FAIL "found 0 line" "no 'S-0: pass' line at all" chk order "$rec/18-nostart.md" 'S-0: pass' 'SCORECARD owner start: .+'
{ echo 'SCORECARD owner start: 2026-12-16'; echo 'S-0: pass'; echo 'SCORECARD owner start: 2026-12-17'; } > "$rec/ord-f3.md"
t ORD-f3 FAIL "lies above a line of" "one of two owner start lines above 'S-0: pass'" chk order "$rec/ord-f3.md" 'S-0: pass' 'SCORECARD owner start: .+'
printf 'split addendum 1 sha256: %s new groups=3\nfit on manifest v1: kept=60\nbenchmark file built: 60 items\n' "$hc" > "$rec/ord-t2.md"
t ORD-t2 PASS "ok order (3 patterns)" "three lines in their registered order" chk order "$rec/ord-t2.md" 'split addendum 1 sha256: .+' 'fit on manifest v1: .+' 'benchmark file built: .+'

ready='G04-3: pass \(([0-9]+) of ([0-9]+) ready\)'
echo 'G04-3: pass (992 of 1000 ready)' > "$rec/shr.md"
t SHR-t1 PASS "ok share 992 of 1000" "a share above the registered minimum" chk share "$rec/shr.md" "$ready" 0.99
echo 'G04-3: pass (99 of 100 ready)' > "$rec/shr-t2.md"
t SHR-t2 PASS "ok share 99 of 100" "a share equal to the minimum" chk share "$rec/shr-t2.md" "$ready" 0.99
echo 'G04-3: pass (989 of 1000 ready)' > "$rec/shr-f1.md"
t SHR-f1 FAIL "is below 0.99" "'pass' written next to a share below the minimum" chk share "$rec/shr-f1.md" "$ready" 0.99
echo 'G04-3: pass (5 of 0 ready)' > "$rec/shr-f2.md"
t SHR-f2 FAIL "not a share" "a total of zero" chk share "$rec/shr-f2.md" "$ready" 0.99
echo 'G04-3: pass (1001 of 1000 ready)' > "$rec/shr-f3.md"
t SHR-f3 FAIL "not a share" "a part above its total" chk share "$rec/shr-f3.md" "$ready" 0.99
t SHR-f4 FAIL "usage" "a pattern with one number" chk share "$rec/shr.md" 'G04-3: pass \(([0-9]+) of [0-9]+ ready\)' 0.99
t SHR-f5 FAIL "expected exactly one line" "no line of the pattern" chk share "$rec/reg.md" "$ready" 0.99

# ---- stage 4 (amendment paragraph 12): R0-11, automatic steps and the steps the owner starts ----------------------------

# est <label> <k> <amount> <kind> <provider> <items> <certain|uncertain> <class> <run>;  act <label> <k> <amount>
est() { echo "$1 step $2 estimate: \$$3 ($4; $5; items=$6; $7; $8; run=$9)"; }
act() { echo "$1 step $2 actual: \$$3"; }
mown() { echo "MEMORY owner start: ${1:-2026-12-02}"; }
mstep() { echo "MEMORY step $1 owner start: ${2:-2026-12-02}"; }
mcap='MEMORY cap approved: $6.00 (2026-12-01)'
{ est LIVE-02 1 0.00 read supabase+vercel 14 certain read-only inventory; echo 'documents ready: 790'; act LIVE-02 1 0.00; echo 'inventory recorded'; } > "$rec/st-read.md"
t ST-t1 PASS "ok step LIVE-02 1=auto" "a free read under a live label: estimate, result lines, actual" chk step "$rec/st-read.md" LIVE-02 1 --of 1 --before 'documents ready: .+' 'inventory recorded'
{ echo "$mcap"; mown; est MEMORY 1 0.00 read supabase 2 certain read-only export; mstep 1; echo 'export: chunks=30789'; act MEMORY 1 0.00; est MEMORY 2 1.67 'model call' deepinfra+voyage 30789 certain 'no site change' h1; mstep 2; echo 'H1 pool recall recorded'; act MEMORY 2 1.61; echo 'MEMORY spend: $1.61'; } > "$rec/st-paid.md"
t ST-t2 PASS "ok step MEMORY 2=owner" "a paid step under USD 3.00, certain, no site change, the cap above it" chk step "$rec/st-paid.md" MEMORY 2 --of 2 --before 'H1 pool recall recorded'
t ST-t3 PASS "ok step MEMORY 1=owner 2=owner" "two steps of one label listed in one call, no pattern" chk step "$rec/st-paid.md" MEMORY 1 2 --of 2
printf '%s\n' "$mcap" > "$rec/st-dec.md"
t ST-t4 PASS "ok step MEMORY 2=owner" "the cap line of a paid automatic step is the decisions record's" chk step "$rec/st-paid.md" MEMORY 2 --of 2 --decisions "$rec/st-dec.md"
t ST-t5 PASS "ok spend MEMORY" "the actual lines add up to the spend line" chk spend "$rec/st-paid.md" MEMORY
{ echo "$mcap"; mown; est MEMORY 1 4.20 'model call' openrouter 20350 certain 'no site change' h2; mstep 1; echo 'H2 recorded'; act MEMORY 1 3.90; echo 'MEMORY spend: $3.90'; } > "$rec/st-owner.md"
t ST-t6 PASS "ok step MEMORY 1=owner" "an estimate of USD 3.00 or more, started by the owner" chk step "$rec/st-owner.md" MEMORY 1 --of 1 --before 'H2 recorded'
swap "$rec/st-owner.md" "$rec/st-unc.md" 's/\$4\.20 (model call; openrouter; items=20350; certain/$0.40 (model call; openrouter; items=20350; uncertain/; s/^MEMORY step 1 owner start.*/MEMORY step 1 owner start: 2026-12-02/'
t ST-t7 PASS "ok step MEMORY 1=owner" "an uncertain estimate, started by the owner" chk step "$rec/st-unc.md" MEMORY 1 --of 1 --before 'H2 recorded'
{ echo 'STRUCT cap approved: $8.00 (2026-12-01)'; est STRUCT 1 0.00 deploy vercel 1 certain 'site change' v2c-deploy; echo 'STRUCT owner start: 2026-12-03'; echo 'deployment state: V2C'; act STRUCT 1 0.00; } > "$rec/st-site.md"
t ST-t8 PASS "ok step STRUCT 1=owner" "a step that changes the site, started by the owner although it costs nothing" chk step "$rec/st-site.md" STRUCT 1 --of 1 --before 'deployment state: .+'
{ echo "$mcap"; mown; est MEMORY 1 1.40 'model call' voyage 30789 certain 'no site change' h1; mstep 1; act MEMORY 1 1.38; est MEMORY 2 1.50 'model call' deepinfra 30789 certain 'no site change' h1; mstep 2; act MEMORY 2 1.44; } > "$rec/st-run.md"
t ST-t9 PASS "ok step MEMORY 1=owner 2=owner" "two steps of one run that add up to less than USD 3.00" chk step "$rec/st-run.md" MEMORY 1 2 --of 2
{ echo "$mcap"; mown; est MEMORY 1 2.40 'model call' voyage 30789 certain 'no site change' h1; mstep 1; act MEMORY 1 3.10; echo 'MEMORY step 1 over the limit: reported to the owner (2026-12-02)'; } > "$rec/st-over.md"
t ST-t10 PASS "ok step MEMORY 1=owner" "an actual of USD 3.00 or more with its report line" chk step "$rec/st-over.md" MEMORY 1 --of 1

grep -v '^MEMORY owner start' "$rec/st-owner.md" | grep -v '^MEMORY step 1 owner start' | sed 's/\$4\.20/$3.00/' > "$rec/st-f1.md"
t ST-f1 FAIL "without the step's own line" "an automatic step estimated at exactly USD 3.00" chk step "$rec/st-f1.md" MEMORY 1 --of 1 --before 'H2 recorded'
grep -v '^MEMORY owner start' "$rec/st-unc.md" | grep -v '^MEMORY step 1 owner start' > "$rec/st-f2.md"
t ST-f2 FAIL "without the step's own line" "an automatic step with an uncertain estimate" chk step "$rec/st-f2.md" MEMORY 1 --of 1 --before 'H2 recorded'
grep -v '^STRUCT owner start' "$rec/st-site.md" > "$rec/st-f3.md"
t ST-f3 FAIL "is started by the owner" "a redeploy with no owner start line" chk step "$rec/st-f3.md" STRUCT 1 --of 1 --before 'deployment state: .+'
swap "$rec/st-f3.md" "$rec/st-f3b.md" 's/certain; site change/certain; no site change/'
t ST-f3b FAIL "changes the site" "a redeploy declared as leaving the site unchanged" chk step "$rec/st-f3b.md" STRUCT 1 --of 1
{ echo "$mcap"; est MEMORY 1 0.20 'model call' openrouter 400 certain 'site change' h3; echo 'H3 recorded'; act MEMORY 1 0.20; } > "$rec/st-f3c.md"
t ST-f3c FAIL "the owner starts each step" "a cheap step declared as changing the site, with no owner start line" chk step "$rec/st-f3c.md" MEMORY 1 --of 1 --before 'H3 recorded'
grep -v 'step 2 actual' "$rec/st-paid.md" | grep -v '^MEMORY step 2 owner start' > "$rec/st-f4.md"
t ST-f4 FAIL "no actual line" "an automatic step without its actual line" chk step "$rec/st-f4.md" MEMORY 2 --of 2 --before 'H1 pool recall recorded'
{ echo "$mcap"; mown; echo 'H1 pool recall recorded'; est MEMORY 1 1.67 'model call' deepinfra+voyage 30789 certain 'no site change' h1; mstep 1; act MEMORY 1 1.61; } > "$rec/st-f5.md"
t ST-f5 FAIL "lies above the estimate line" "the estimate written below the line that reports the step" chk step "$rec/st-f5.md" MEMORY 1 --of 1 --before 'H1 pool recall recorded'
swap "$rec/st-run.md" "$rec/st-f6.md" 's/\$1\.50/$1.60/'
t ST-f6 PASS "ok step MEMORY 1=owner 2=owner" "LIMIT (D-39): label MEMORY is owner-only; the split-under-\$3 rule is not applied" chk step "$rec/st-f6.md" MEMORY 1 2 --of 2
swap "$rec/st-f6.md" "$rec/st-lim.md" 's/items=30789; certain; no site change; run=h1)$/items=30789; certain; no site change; run=h1b)/; 1,3 s/run=h1b/run=h1/'
t ST-lim PASS "ok step MEMORY 1=owner 2=owner" "LIMIT of the check: the same split under two run names is not added; the plan fixes the run names" chk step "$rec/st-lim.md" MEMORY 1 2 --of 2
{ echo 'QUERY cap approved: $3.00 (2026-12-01)'; est QUERY 1 0.40 runner voyage 476 certain 'no site change' v1; run_line V1 r-v1 yes; act QUERY 1 0.38; } > "$rec/st-f7.md"
t ST-f7 FAIL "a step of kind 'runner' is started by the owner" "a run of the runner declared automatic" chk step "$rec/st-f7.md" QUERY 1 --of 1
{ est LIVE-16 1 0.30 'model call' openrouter 20 certain 'no site change' sample; act LIVE-16 1 0.30; } > "$rec/st-f8.md"
t ST-f8 FAIL "a paid step needs an experiment label" "a paid automatic step under a live label" chk step "$rec/st-f8.md" LIVE-16 1 --of 1
grep -v 'cap approved' "$rec/st-paid.md" > "$rec/st-f9.md"
t ST-f9 FAIL "no cap line, dated on or before the start, lies above the owner start line" "a paid owner step with no cap line (MEMORY, D-39)" chk step "$rec/st-f9.md" MEMORY 2 --of 2
grep -v 'over the limit' "$rec/st-over.md" > "$rec/st-f10.md"
t ST-f10 PASS "ok step MEMORY 1=owner" "LIMIT (D-39): owner-only MEMORY skips the over-the-limit line for USD 3.00 or more" chk step "$rec/st-f10.md" MEMORY 1 --of 1
{ cat "$rec/st-over.md"; est MEMORY 2 0.50 'model call' voyage 500 certain 'no site change' h4; mstep 2 2026-12-03; echo 'MEMORY owner start: 2026-12-03'; act MEMORY 2 0.45; } > "$rec/st-f11.md"
t ST-f11 FAIL "the own owner start line names a day for which no line 'MEMORY owner start: <date>' lies above it" "an owner step after an over-limit step names a different label owner-start day" chk step "$rec/st-f11.md" MEMORY 2 --of 2
t ST-f12 FAIL "a step numbered above 1" "a step line the plan did not register" chk step "$rec/st-paid.md" MEMORY 1 --of 1
{ cat "$rec/st-read.md"; est LIVE-02 1 0.00 read supabase 3 certain read-only inventory; } > "$rec/st-f13.md"
t ST-f13 FAIL "two 'estimate' lines" "two estimate lines for one step" chk step "$rec/st-f13.md" LIVE-02 1 --of 1
swap "$rec/st-read.md" "$rec/st-f14.md" '1 s/\$0\.00/$0.10/'
t ST-f14 FAIL "a read-only step is a free read" "a read-only step with a cost in its estimate" chk step "$rec/st-f14.md" LIVE-02 1 --of 1
swap "$rec/st-paid.md" "$rec/st-f15.md" 's/^MEMORY step 1 actual: \$0\.00/MEMORY step 1 actual: $0.05/'
t ST-f15 PASS "ok step MEMORY 1=owner" "LIMIT (D-39): owner-only MEMORY skips the read-only-with-cost rule" chk step "$rec/st-f15.md" MEMORY 1 --of 2
swap "$rec/st-paid.md" "$rec/st-f16.md" 's/^MEMORY spend: \$1\.61/MEMORY spend: $1.60/'
t ST-f16 FAIL "add up to more than the spend line" "actual lines that add up to more than the spend line" chk spend "$rec/st-f16.md" MEMORY
swap "$rec/st-paid.md" "$rec/st-f17.md" 's/(model call; /(batch job; /'
t ST-f17 FAIL "unregistered command kind" "a command kind the rule does not register" chk step "$rec/st-f17.md" MEMORY 2 --of 2
swap "$rec/st-paid.md" "$rec/st-f18.md" 's/; run=h1)/)/'
t ST-f18 FAIL "malformed estimate line" "an estimate line that names no run" chk step "$rec/st-f18.md" MEMORY 2 --of 2
swap "$rec/st-paid.md" "$rec/st-f18b.md" 's/\$1\.67 (/$1.7 (/'
t ST-f18b FAIL "malformed estimate line" "an estimate that is not a plain decimal with two places" chk step "$rec/st-f18b.md" MEMORY 2 --of 2
{ echo "$mcap"; est MEMORY 1 4.20 'model call' openrouter 20350 certain 'no site change' h2; echo 'H2 recorded'; mown; mstep 1; act MEMORY 1 3.90; } > "$rec/st-f19.md"
t ST-f19 FAIL "lies above the owner start line" "a step of USD 3.00 or more whose result line lies above the owner start" chk step "$rec/st-f19.md" MEMORY 1 --of 1 --before 'H2 recorded'
{ echo "$mcap"; mown; est MEMORY 1 4.20 'model call' openrouter 20350 certain 'no site change' h2; act MEMORY 1 3.90; echo 'MEMORY step 1 owner start: 2026-12-02'; } > "$rec/st-f19b.md"
t ST-f19b FAIL "the step's own owner start line lies below its estimate line" "the step's own line written after the actual" chk step "$rec/st-f19b.md" MEMORY 1 --of 1
{ echo "$mcap"; act MEMORY 1 1.61; est MEMORY 1 1.67 'model call' voyage 30789 certain 'no site change' h1; } > "$rec/st-f20.md"
t ST-f20 FAIL "the actual line lies above the estimate line" "the actual written before the estimate" chk step "$rec/st-f20.md" MEMORY 1 --of 1
t ST-f21 FAIL "no estimate line" "a listed step with no line at all" chk step "$rec/st-read.md" LIVE-02 1 2 --of 2
t ST-f22 FAIL "usage" "no --of" chk step "$rec/st-read.md" LIVE-02 1
printf 'MEMORY cap approved: $5.00 (2026-12-01)\n' > "$rec/st-dec2.md"
t ST-f23 FAIL "not a copy of the decisions record's cap line" "a paid automatic step whose cap is not the decisions record's" chk step "$rec/st-paid.md" MEMORY 2 --of 2 --decisions "$rec/st-dec2.md"
{ cat "$rec/st-paid.md"; echo 'MEMORY step 2 over the limit: reported to the owner (2026-12-02)'; } > "$rec/st-f24.md"
t ST-f24 FAIL "without an actual of \$3.00 or more" "a report line next to an actual under the limit" chk step "$rec/st-f24.md" MEMORY 2 --of 2
{ echo "$mcap"; mown; echo 'MEMORY spend: $1.61'; est MEMORY 1 1.67 'model call' voyage 30789 certain 'no site change' h1; mstep 1; act MEMORY 1 1.61; } > "$rec/st-f25.md"
t ST-f25 FAIL "the spend line lies above the estimate line" "the spend line written before the step's estimate" chk step "$rec/st-f25.md" MEMORY 1 --of 1
{ echo "$mcap"; echo 'MEMORY step 1 actual: $0.10'; echo 'MEMORY spend: $0.10'; } > "$rec/st-f26.md"
{ grep -v "^MEMORY spend" "$rec/st-owner.md"; echo 'MEMORY owner start: 2026-12-03'; est MEMORY 2 0.50 'model call' voyage 500 certain 'no site change' h4; echo 'MEMORY step 2 owner start: 2026-12-03'; act MEMORY 2 0.45; } > "$rec/st-t11.md"
t ST-t11 PASS "ok step MEMORY 2=owner" "a cheap step after an owner-started step that cost more than USD 3.00" chk step "$rec/st-t11.md" MEMORY 2 --of 2
{ cat "$rec/st-paid.md"; est MEMORY 3 0.00 read usage 1 certain read-only usage-read; mstep 3; act MEMORY 3 0.00; } > "$rec/st-t12.md"
t ST-t12 PASS "ok step MEMORY 3=owner" "a free read written below the label's spend line" chk step "$rec/st-t12.md" MEMORY 3 --of 3
t ST-t13 PASS "ok step MEMORY 1=owner" "a free step with --decisions: the cap line is the decisions record's" chk step "$rec/st-paid.md" MEMORY 1 --of 2 --decisions "$rec/st-dec.md"
t ST-f27 FAIL "not a copy of the decisions record's cap line" "a free step with --decisions and a cap that is not the decisions record's" chk step "$rec/st-paid.md" MEMORY 1 --of 2 --decisions "$rec/st-dec2.md"
grep -v 'cap approved' "$rec/st-paid.md" | grep -v 'step 2' > "$rec/st-f28.md"
t ST-f28 FAIL "no cap line, dated on or before the start, lies above the owner start line" "a free owner step with --decisions in a record that holds no cap line" chk step "$rec/st-f28.md" MEMORY 1 --of 1 --decisions "$rec/st-dec.md"
t ST-f26 FAIL "without the step's estimate line" "an actual line with no estimate line (spend)" chk spend "$rec/st-f26.md" MEMORY

# ---- stage 5 (amendment paragraph 13): plan check iteration 3 -----------------------------------------------------------
# S2 to S6, the probe order of R0-6, the modes calc, licence, finetune and refb, and the two obligations of a skip branch.

# S2: "step" asks of an owner-started step what "start" asks: the owner start lies above every run line
{ echo "$mcap"; run_line V1 r-v1 yes; mown; est MEMORY 1 4.20 'model call' openrouter 20350 certain 'no site change' h2; mstep 1; act MEMORY 1 3.90; echo 'MEMORY step 1 over the limit: reported to the owner (2026-12-02)'; } > "$rec/s2-f1.md"
t S2-f1 FAIL "a run line lies above the owner start line" "an owner-started step whose owner start lies below a run line (step)" chk step "$rec/s2-f1.md" MEMORY 1 --of 1
t S2-f2 FAIL "a run line lies above the owner start line" "the same record through start" chk start "$rec/s2-f1.md" MEMORY
{ echo "$mcap"; mown; run_line V1 r-v1 yes; est MEMORY 1 4.20 'model call' openrouter 20350 certain 'no site change' h2; mstep 1; act MEMORY 1 3.90; } > "$rec/s2-t1.md"
t S2-t1 PASS "ok step MEMORY 1=owner" "the owner start above the run line" chk step "$rec/s2-t1.md" MEMORY 1 --of 1

# S3: a git-ignored file under a product path
copy_repo s3a; echo 'src/ign.ts' >> "$work/s3a/.gitignore"; echo x > "$work/s3a/src/ign.ts"
t S3-f1 FAIL "a git-ignored file lies under a product path" "an ignored source file under src" in_copy s3a guards
copy_repo s3b; printf '__pycache__/\n.venv/\n.pytest_cache/\n' >> "$work/s3b/.gitignore"
mkdir -p "$work/s3b/eval/src/pkg/__pycache__" "$work/s3b/rag-sidecar/.venv/lib" "$work/s3b/rag-sidecar/.pytest_cache"
echo x > "$work/s3b/eval/src/pkg/__pycache__/a.pyc"; echo x > "$work/s3b/rag-sidecar/.venv/lib/b.py"; echo x > "$work/s3b/rag-sidecar/.pytest_cache/c"
t S3-t1 PASS "ok guards" "ignored files in __pycache__, .venv and .pytest_cache under product paths" in_copy s3b guards
copy_repo s3c; echo '*.env' >> "$work/s3c/.gitignore"; echo x > "$work/s3c/scripts/local.env"
t S3-f2 FAIL "a git-ignored file lies under a product path" "an ignored file under scripts, outside the three directories" in_copy s3c guards
copy_repo s3d; mkdir -p "$work/s3d/.git/info"; echo 'config/rag/extra.json' >> "$work/s3d/.git/info/exclude"; echo '{}' > "$work/s3d/config/rag/extra.json"
t S3-f3 FAIL "a git-ignored file lies under a product path" "a file hidden through the repository's own exclude list" in_copy s3d guards

# S4, S5: calendar dates, amounts without a leading zero
{ echo 'QUERY cap approved: $3.00 (2026-12-01)'; echo 'QUERY owner start: 2026-13-45'; } > "$rec/s4-f1.md"
t S4-f1 FAIL "is no calendar date" "an owner start on 2026-13-45" chk start "$rec/s4-f1.md" QUERY
{ echo 'QUERY cap approved: $3.00 (2026-02-30)'; echo 'QUERY owner start: 2026-03-02'; } > "$rec/s4-f2.md"
t S4-f2 FAIL "is no calendar date" "a cap approved on 2026-02-30" chk start "$rec/s4-f2.md" QUERY
echo 'owner reply received: 2026-00-10' > "$rec/s4-f3.md"
t S4-f3 FAIL "is no calendar date" "a date of month 00 read through a pattern" chk one "$rec/s4-f3.md" 'owner reply received: 20[0-9]{2}-[0-9]{2}-[0-9]{2}'
{ echo 'QUERY cap approved: $3.00 (2026-11-30)'; echo 'QUERY owner start: 2026-12-01'; } > "$rec/s4-t1.md"
t S4-t1 PASS "ok start QUERY" "a cap of 30 November and a start of 1 December" chk start "$rec/s4-t1.md" QUERY
printf 'TRACER cap approved: $200.00 (2026-12-01)\nTRACER spend: $03.00\n' > "$rec/s5-f1.md"
t S5-f1 FAIL "an amount with a leading zero" "a spend of \$03.00" chk spend "$rec/s5-f1.md" TRACER
printf 'TRACER cap approved: $0200.00 (2026-12-01)\nTRACER spend: $3.00\n' > "$rec/s5-f2.md"
t S5-f2 FAIL "an amount with a leading zero" "a cap of \$0200.00" chk spend "$rec/s5-f2.md" TRACER
echo 'measured cost per run: embeddings $00.01 rerank $0.02' > "$rec/s5-f3.md"
t S5-f3 FAIL "an amount with a leading zero" "a leading zero in a line read through a pattern" chk one "$rec/s5-f3.md" 'measured cost per run: embeddings \$[0-9]+\.[0-9]{2} rerank \$[0-9]+\.[0-9]{2}'
printf 'TRACER cap approved: $200.00 (2026-12-01)\nTRACER spend: $0.07\n' > "$rec/s5-t1.md"
t S5-t1 PASS "ok spend" "a spend of \$0.07" chk spend "$rec/s5-t1.md" TRACER

# S6: a line that looks like a registered line and is not written in its form
near() { run_line V1 r-v1 yes | sed "$1"; }
near 's/^/  /' > "$rec/s6-f1.md"
t S6-f1 FAIL "looks like 'V1 run:'" "an indented run line" chk run "$rec/s6-f1.md" V1
near 's/^V1 run/V1  run/' > "$rec/s6-f2.md"
t S6-f2 FAIL "looks like 'V1 run:'" "a run line with two spaces" chk run "$rec/s6-f2.md" V1
near 's/^V1 run/v1 Run/' > "$rec/s6-f3.md"
t S6-f3 FAIL "looks like 'V1 run:'" "a run line in another case" chk run "$rec/s6-f3.md" V1
near 's/^V1 run: /V1 run:/' > "$rec/s6-f4.md"
t S6-f4 FAIL "looks like 'V1 run:'" "a run line with no space after the colon" chk run "$rec/s6-f4.md" V1
{ echo 'STRUCT: not run (precondition)'; near 's/^/ /'; } > "$rec/s6-f5.md"
t S6-f5 FAIL "looks like 'V1 run:'" "a skip branch next to an indented run line of an arm that must not have run" chk skipped "$rec/s6-f5.md" --line 'STRUCT: not run \(precondition\)' --none-ran V1
printf 'TRACER cap approved: $200.00 (2026-12-01)\nTRACER spend: $10.00\n tracer Spend: $900.00\n' > "$rec/s6-f6.md"
t S6-f6 FAIL "looks like 'TRACER spend:'" "a second spend line hidden by its indent and case" chk spend "$rec/s6-f6.md" TRACER
printf 'full set recorded\nSTRUCT:  not run (precondition)\n' > "$rec/s6-f7.md"
t S6-f7 FAIL "absent: found 1 line" "a not-run line with two spaces, asked absent" chk absent "$rec/s6-f7.md" 'STRUCT: not run \(.+\)'
printf 'V5: not run (in-memory reading)\nL5: not run (in-memory reading)\n  import:batches applied=2\n' > "$rec/s6-f8.md"
t S6-f8 FAIL "a line of the full branch is present" "an indented result line without its space, next to a skip" chk skipped "$rec/s6-f8.md" "${terms[@]}"
printf 'reference (b) confirmed by the owner desk: yes\n  reference (b) RAG_RERANKER:  pending (2026-12-01)\n' > "$rec/s6-f9.md"
t S6-f9 FAIL "excludes a line" "a pending line hidden by indent and spacing from 'lacks'" chk implies "$rec/s6-f9.md" 'reference \(b\) confirmed by the owner desk: (yes|no \(pending\))' 'reference \(b\) confirmed by the owner desk: yes' lacks "$rec/s6-f9.md" 'reference \(b\) [A-Za-z_ ]+: pending \(20[0-9]{2}-[0-9]{2}-[0-9]{2}\)'
printf 'full set recorded\nstructure notes: nothing was skipped\n' > "$rec/s6-t1.md"
t S6-t1 PASS "ok absent" "a line that only shares words with the pattern" chk absent "$rec/s6-t1.md" 'STRUCT: not run \(.+\)'
echo 'TRACER: not run (owner decision)' > "$rec/s6-t2.md"
bad_use='E[0-9] evaluation use: (?!(allowed|refused) \(20[0-9]{2}-[0-9]{2}-[0-9]{2}\)\Z).*'
echo 'E1 evaluation use: allowed (2026-11-29)' > "$rec/s6-t3.md"
t S6-t3 PASS "ok absent" "a pattern with a look-ahead for malformed lines, against a well-formed line" chk absent "$rec/s6-t3.md" "$bad_use"
echo '  E1 evaluation use:allowed' > "$rec/s6-f10.md"
t S6-f10 FAIL "absent: found 1 line" "the same pattern against an indented line without its date" chk absent "$rec/s6-f10.md" "$bad_use"
t S6-t2 PASS "ok skipped" "two registered lines that differ by case alone: the skip line is no line of the full branch" chk skipped "$rec/s6-t2.md" --line 'TRACER: not run \(owner decision\)' --absent 'TRACER owner start: .+' 'tracer: .+'

# R0-6 (E5): each run line lies below the probe line of its deployment state
probe() { echo "$1 probe: effective_config_hash=ec-$1 stages=dense,lexical"; }
{ probe REF-A; for r in REF-A.1 REF-A.2 REF-A.3; do run_line "$r" "r-$r" yes; done; probe REF-B; for r in REF-B.1 REF-B.2 REF-B.3; do run_line "$r" "r-$r" yes; done; probe V0; valid_arm V0 'no difference shown'; } > "$rec/probe.md"
t PRB-t1 PASS "ok run REF-A.1" "three runs below the probe of their state, for each state" chk run --valid --probed "$rec/probe.md" REF-A.1 REF-A.2 REF-A.3 REF-B.1 REF-B.2 REF-B.3 V0
{ run_line REF-A.1 r-a1 yes; probe REF-A; run_line REF-A.2 r-a2 yes; } > "$rec/probe-f1.md"
t PRB-f1 FAIL "REF-A.1: the run line does not lie below the probe line" "a run line above the probe line of its state" chk run --probed "$rec/probe-f1.md" REF-A.1 REF-A.2
{ probe V1; probe L0; run_line V1 r-v1 yes; run_line L0 r-l0 yes; } > "$rec/probe-f2.md"
t PRB-f2 FAIL "V1: the run line does not lie below the probe line" "a run made after the deployment moved to another state" chk run --probed "$rec/probe-f2.md" V1 L0
{ echo 'V1 probe: done'; run_line V1 r-v1 yes; } > "$rec/probe-f3.md"
t PRB-f3 FAIL "V1: a malformed 'V1 probe:" "a probe line without its hash and stages" chk run --probed "$rec/probe-f3.md" V1
run_line V1 r-v1 yes > "$rec/probe-f4.md"
t PRB-f4 FAIL "V1: the run line does not lie below the probe line" "a run with no probe line at all" chk run --probed "$rec/probe-f4.md" V1
{ probe CAND; run_line CAND.K1 r-ck1 yes "$hc" 120; run_line CAND.K2 r-ck2 yes "$hb" 80; echo 'V4: not run (cap)'; } > "$rec/probe-t2.md"
t PRB-t2 PASS "ok run CAND.K1 CAND.K2 V4" "two reads of one deployment state, and a label that did not run" chk run --probed "$rec/probe-t2.md" CAND.K1 CAND.K2 V4

# calc: numbers and dates of record lines and number files
pop='verdict population: items=([0-9]+) general=([0-9]+) colloquial=([0-9]+) no_answer=([0-9]+)'
d16() { # the freeze check of plan 16 (D1, D2, D3)
  chk calc --line items,general,colloquial,no_answer "$1" "$pop" --line reserve "$1" 'reserve: items=([0-9]+)' --line promoted "$1" 'promoted: items=([0-9]+)' \
    --count low_g "$1" 'slice below 51: general n=%{general}' --count low_c "$1" 'slice below 51: colloquial n=%{colloquial}' --count low_n "$1" 'slice below 51: no_answer n=%{no_answer}' \
    --count low "$1" 'slice below 51: .+' --count none "$1" 'slices below 51: none' \
    --assert 'items >= 100' 'no_answer >= 25' 'items == general + colloquial + no_answer' 'promoted == items + reserve' \
    '(general < 51) == (low_g == 1)' '(colloquial < 51) == (low_c == 1)' '(no_answer < 51) == (low_n == 1)' 'low == low_g + low_c + low_n' '(none == 1) == (low == 0)'
}
freeze() { echo "verdict population: items=$1 general=$2 colloquial=$3 no_answer=$4"; echo "reserve: items=$5"; echo "promoted: items=$6"; shift 6; printf '%s\n' "$@"; }
freeze 168 56 56 56 72 240 'slices below 51: none' > "$rec/d16.md"
t CALC-t1 PASS "ok calc (9 assertions)" "a verdict population above floor and target, with its reserve" d16 "$rec/d16.md"
freeze 120 40 52 28 60 180 'slice below 51: general n=40' 'slice below 51: no_answer n=28' > "$rec/d16-t2.md"
t CALC-t2 PASS "ok calc (9 assertions)" "between floor and target: each slice below 51 has its line" d16 "$rec/d16-t2.md"
freeze 099 37 37 025 60 159 'slice below 51: general n=37' 'slice below 51: colloquial n=37' 'slice below 51: no_answer n=025' > "$rec/d16-f1.md"
t CALC-f1 FAIL "does not hold: items >= 100" "99 verdict items written with three digits" d16 "$rec/d16-f1.md"
freeze 100 50 50 000 60 160 'slice below 51: general n=50' 'slice below 51: colloquial n=50' 'slice below 51: no_answer n=000' > "$rec/d16-f2.md"
t CALC-f2 FAIL "does not hold: no_answer >= 25" "no must-refuse item in a population of 100" d16 "$rec/d16-f2.md"
freeze 120 10 10 28 60 180 'slice below 51: general n=10' 'slice below 51: colloquial n=10' 'slice below 51: no_answer n=28' > "$rec/d16-f3.md"
t CALC-f3 FAIL "does not hold: items == general + colloquial + no_answer" "categories that do not add up to the items" d16 "$rec/d16-f3.md"
freeze 120 10 10 100 60 180 'slices below 51: none' > "$rec/d16-f4.md"
t CALC-f4 FAIL "does not hold: (general < 51) == (low_g == 1)" "two slices of 10 items recorded 'slices below 51: none'" d16 "$rec/d16-f4.md"
freeze 120 40 52 28 60 180 'slice below 51: general n=45' 'slice below 51: no_answer n=28' > "$rec/d16-f5.md"
t CALC-f5 FAIL "does not hold: (general < 51) == (low_g == 1)" "a slice line with another count than the population line" d16 "$rec/d16-f5.md"
freeze 168 56 56 56 72 300 'slices below 51: none' > "$rec/d16-f6.md"
t CALC-f6 FAIL "does not hold: promoted == items + reserve" "promoted items that are not the verdict items plus the reserve" d16 "$rec/d16-f6.md"
freeze 168 56 56 56 72 240 'slices below 51: none' 'slice below 51: other n=3' > "$rec/d16-f7.md"
t CALC-f7 FAIL "does not hold: low == low_g + low_c + low_n" "a slice line of a category outside the three" d16 "$rec/d16-f7.md"

residue() { chk calc --json removed "$1" '@sum:true_removals' --json missed "$1" '@sum:missed' --json false_max "$1" '@max:false_removals' --json files "$1" '@count' --assert 'files >= 5' 'false_max == 0' 'removed >= 0.8 * (removed + missed)'; }
res_row() { printf '{"pages": 10, "true_removals": %s, "false_removals": %s, "missed": %s}' "$1" "$2" "$3"; }
printf '[%s, %s, %s, %s, %s]\n' "$(res_row 40 0 5)" "$(res_row 30 0 5)" "$(res_row 20 0 5)" "$(res_row 50 0 10)" "$(res_row 60 0 5)" > "$rec/res.json"
t CALC-t3 PASS "ok calc (3 assertions)" "200 of 230 counted repeated lines removed, no false removal" residue "$rec/res.json"
printf '[%s, %s, %s, %s, %s]\n' "$(res_row 2 0 48)" "$(res_row 2 0 48)" "$(res_row 2 0 48)" "$(res_row 2 0 48)" "$(res_row 2 0 48)" > "$rec/res-f1.json"
t CALC-f8 FAIL "does not hold: removed >= 0.8 * (removed + missed)" "4% of the counted repeated lines removed" residue "$rec/res-f1.json"
printf '[%s, %s, %s, %s, %s]\n' "$(res_row 40 0 5)" "$(res_row 30 1 5)" "$(res_row 20 0 5)" "$(res_row 50 0 10)" "$(res_row 60 0 5)" > "$rec/res-f2.json"
t CALC-f9 FAIL "does not hold: false_max == 0" "one document with a false removal" residue "$rec/res-f2.json"
printf '[%s, %s]\n' "$(res_row 40 0 5)" "$(res_row 30 0 5)" > "$rec/res-f3.json"
t CALC-f10 FAIL "does not hold: files >= 5" "two residue files where five are asked" residue "$rec/res-f3.json"

ans_row() { printf '{"label": "%s", "faithfulness": %s, "answer_relevance": %s, "context_recall": 0.80, "invalid_citation_rate": %s, "correct_refusal_rate": %s, "false_refusal_rate": %s, "false_answer_rate": 0.02}' "$@"; }
adopt14() { # G14-6 on the numbers of the answers number file (C3)
  chk calc --json pf "$2" 'arms/label=A-CAND-P/faithfulness' --json cf "$2" 'arms/label=A-CAND/faithfulness' --json pr "$2" 'arms/label=A-CAND-P/answer_relevance' --json cr "$2" 'arms/label=A-CAND/answer_relevance' \
    --json pi "$2" 'arms/label=A-CAND-P/invalid_citation_rate' --json ci "$2" 'arms/label=A-CAND/invalid_citation_rate' --json pc "$2" 'arms/label=A-CAND-P/correct_refusal_rate' --json cc "$2" 'arms/label=A-CAND/correct_refusal_rate' \
    --json px "$2" 'arms/label=A-CAND-P/false_refusal_rate' --json cx "$2" 'arms/label=A-CAND/false_refusal_rate' --count adopted "$1" 'prompt with notice: adopted' \
    --assert '(adopted == 1) == (px <= cx + 0.02 and pc >= cc - 0.02 and pf >= cf - 0.02 and pr >= cr - 0.02 and pi <= ci + 0.02)'
}
printf '{"arms": [%s, %s]}\n' "$(ans_row A-CAND 0.90 0.85 0.00 0.90 0.05)" "$(ans_row A-CAND-P 0.89 0.85 0.00 0.90 0.06)" > "$rec/14-ans.json"
echo 'prompt with notice: adopted' > "$rec/14-ad.md"
t CALC-t4 PASS "ok calc (1 assertions)" "the prompt arm within the band on the five figures: adopted" adopt14 "$rec/14-ad.md" "$rec/14-ans.json"
printf '{"arms": [%s, %s]}\n' "$(ans_row A-CAND 0.90 0.85 0.00 0.90 0.05)" "$(ans_row A-CAND-P 0.89 0.85 0.00 0.90 0.90)" > "$rec/14-ans-f.json"
t CALC-f11 FAIL "does not hold: (adopted == 1)" "'adopted' with a false-refusal rate of 0.90 against 0.05" adopt14 "$rec/14-ad.md" "$rec/14-ans-f.json"
echo 'prompt with notice: not adopted (false_refusal_rate)' > "$rec/14-nad.md"
t CALC-t5 PASS "ok calc (1 assertions)" "the same figures recorded not adopted" adopt14 "$rec/14-nad.md" "$rec/14-ans-f.json"
t CALC-f12 FAIL "does not hold: (adopted == 1)" "'not adopted' although every figure is within the band" adopt14 "$rec/14-nad.md" "$rec/14-ans.json"
printf '{"arms": [%s]}\n' "$(ans_row A-CAND 0.90 0.85 0.00 0.90 0.05)" > "$rec/14-ans-f2.json"
t CALC-f13 FAIL "not exactly one entry with label=A-CAND-P" "the figures of an arm the number file does not hold" adopt14 "$rec/14-ad.md" "$rec/14-ans-f2.json"

h2() { # G08-3 from the H2 lines (E7): a model that did not run has no difference
  local n='[+-][01]\.[0-9]{3,}'
  chk calc --line 'a=-9' "$1" "H2 M13: recall@10 difference to hosted ($n) \[$n, $n\]" --line 'b=-9' "$1" "H2 M14: recall@10 difference to hosted ($n) \[$n, $n\]" --line 'c=-9' "$1" "H2 M15: recall@10 difference to hosted ($n) \[$n, $n\]" \
    --count yes "$1" 'open reranker close to hosted: yes' --count ran "$1" 'H2 M1[345]: recall@10 difference to hosted .+' --count met "$1" 'phase 9 request 9: met in H2' \
    --assert '(yes == 1) == (a >= -0.02 or b >= -0.02 or c >= -0.02)' '(met == 1) == (ran >= 1)'
}
{ echo 'H2 M13: recall@10 difference to hosted -0.015 [-0.040, +0.010]'; echo 'H2 M14: not run (egress decision)'; echo 'H2 M15: recall@10 difference to hosted -0.060 [-0.090, -0.030]'; echo 'open reranker close to hosted: yes'; echo 'phase 9 request 9: met in H2'; } > "$rec/h2.md"
t CALC-t6 PASS "ok calc (2 assertions)" "one open reranker within 0.02 of the hosted lists" h2 "$rec/h2.md"
swap "$rec/h2.md" "$rec/h2-f1.md" 's/hosted -0.015 /hosted -0.035 /'
t CALC-f14 FAIL "does not hold: (yes == 1)" "'yes' with every difference below -0.02" h2 "$rec/h2-f1.md"
{ for m in M13 M14 M15; do echo "H2 $m: not run (egress decision)"; done; echo 'open reranker close to hosted: no'; echo 'phase 9 request 9: met in H2'; } > "$rec/h2-f2.md"
t CALC-f15 FAIL "does not hold: (met == 1) == (ran >= 1)" "the request line 'met in H2' although no model ran" h2 "$rec/h2-f2.md"

{ echo 'REVIEW owner start: 2026-12-03'; echo 'REVIEW owner start: 2026-12-05'; echo 'review packs delivered: 2026-12-04'; } > "$rec/dates.md"
dates() { chk calc --first started "$1" 'REVIEW owner start: (20[0-9]{2}-[0-9]{2}-[0-9]{2})' --line delivered "$1" 'review packs delivered: (20[0-9]{2}-[0-9]{2}-[0-9]{2})' --assert 'delivered >= started'; }
t CALC-t7 PASS "ok calc (1 assertions)" "a delivery the day after the first owner start" dates "$rec/dates.md"
swap "$rec/dates.md" "$rec/dates-f1.md" 's/delivered: 2026-12-04/delivered: 2026-11-30/'
t CALC-f16 FAIL "does not hold: delivered >= started" "a delivery dated before the owner start" dates "$rec/dates-f1.md"
t CALC-f17 FAIL "calc: unknown name" "an assertion over a name no source gives" chk calc --count n "$rec/dates.md" 'REVIEW owner start: .+' --assert 'n == m'
t CALC-f18 FAIL "calc: unsupported expression" "an assertion that is no arithmetic" chk calc --count n "$rec/dates.md" 'REVIEW owner start: .+' --assert '__import__("os").getpid() > 0'
t CALC-f19 FAIL "calc: an assertion is a comparison" "an assertion that is a number" chk calc --count n "$rec/dates.md" 'REVIEW owner start: .+' --assert 'n + 1'
t CALC-f20 FAIL "found 2 line(s)" "a line asked once and written twice" chk calc --line started "$rec/dates.md" 'REVIEW owner start: (20[0-9]{2}-[0-9]{2}-[0-9]{2})' --assert 'started > 0'
t CALC-f21 FAIL "usage: calc" "no assertion" chk calc --count n "$rec/dates.md" 'REVIEW owner start: .+'

# licence (A1, G01-1) and finetune (P2, G15-1): the licence register with its tables
lic_full() { # the lines of the decisions log
  {
    printf '# licence register (fixture)\n\n| # | Resource | Verdict of the research | Decision and status | Planned use |\n|---|---|---|---|---|\n'
    printf '| T1 | listing | usable | use: pending owner decision | attributes |\n| T10 | classification | not verified | not used: not verified | none |\n'
    printf '| C1 | corpus | usable with condition | %s | corpus |\n| B1 | benchmark | usable with condition | use: yes, scoring only | benchmark |\n' "${c1cell:-use: yes for internal evaluation}"
    printf '| M8 | model | dropped | not used: dropped | none |\n\n## Decisions log\n\n- `<row id>: use: <yes|no|yes with condition> (<date>)`\n\n'
    printf '%s\n' "$@"
  } > "$base/$P/08.1-LICENCE-REGISTER.md"
}
t1='T1: use: yes (2026-12-01)'; c1='C1: use: yes with condition (2026-11-28)'; b1='B1: use: yes with condition (2026-11-28)'; c1t='C1: use: yes with condition (2026-12-02) condition names training'
lic_full "$t1" "$c1" "$b1"
{ echo "$t1"; echo "$c1"; echo "$b1"; } > "$rec/lic.md"
t LIC-t1 PASS "ok licence rows=5 not used=2 checked=T1,C1,B1" "three decided rows, copied into the record" chk licence "$rec/lic.md" T1 C1 B1
t LIC-t2 PASS "checked=none" "the register alone: every line well formed, no unused row decided yes" chk licence "$rec/reg.md"
lic_full "$t1" "$c1" "$b1" 'T10: use: yes (2026-12-01)'
t LIC-f1 FAIL "T10: the register marks the row 'not used:'" "a row the research could not verify, decided 'use: yes' in the register" chk licence "$rec/lic.md" T1
lic_full "$t1" "$c1" "$b1" 'M8: use: yes with condition (2026-12-01)'
t LIC-f2 FAIL "M8: the register marks the row 'not used:'" "a dropped row decided 'yes with condition'" chk licence "$rec/reg.md"
lic_full "$t1" "$c1" "$b1" 'M8: use: no (2026-12-01)'
t LIC-t3 PASS "ok licence" "a dropped row decided 'no'" chk licence "$rec/lic.md" T1
lic_full "$t1" "$c1" "$b1"
{ cat "$rec/lic.md"; echo 'T10: use: yes (2026-12-01)'; } > "$rec/lic-f3.md"
t LIC-f3 FAIL "T10: the register marks the row 'not used:'" "the same line in a record only" chk licence "$rec/lic-f3.md" T1
swap "$rec/lic.md" "$rec/lic-f4.md" 's/^T1: use: yes (2026-12-01)/T1: use: yes (2026-12-09)/'
t LIC-f4 FAIL "T1: the record's 'use:' line is not the last one" "a copy that differs from the register's last line" chk licence "$rec/lic-f4.md" T1
grep -v '^T1' "$rec/lic.md" > "$rec/lic-f5.md"
t LIC-f5 FAIL "T1: the record holds no copied 'use: yes'" "a row a plan uses, with no copy in its record" chk licence "$rec/lic-f5.md" T1
lic_full 'T1: use: no (2026-12-01)' "$c1" "$b1"
{ echo 'T1: use: no (2026-12-01)'; echo "$c1"; } > "$rec/lic-f6.md"
t LIC-f6 FAIL "T1: the record holds no copied 'use: yes'" "a row a plan uses, decided 'no'" chk licence "$rec/lic-f6.md" T1
lic_full "$t1" "$c1" "$b1" ' t1 : Use: yes (2026-12-05)'
t LIC-f7 FAIL "looks like a line of the register's log" "a register line hidden by indent, case and spacing" chk licence "$rec/lic.md" T1
lic_full "$t1" "$c1" "$b1" 'Z9: use: yes (2026-12-01)'
t LIC-f8 FAIL "Z9, which is no row of its tables" "a decision for a row the tables do not hold" chk licence "$rec/lic.md" T1
lic_full "$t1" "$c1" "$b1" 'T1: use: yes (2026-12-01) condition names training'
t LIC-f9 FAIL "not in the form" "the training ending after a plain 'yes'" chk licence "$rec/lic.md"
lic_full "$t1" "$c1" "$b1"
t LIC-f10 FAIL "C1: the row's decision does not name training" "training asked of a row decided for evaluation only" chk licence "$rec/lic.md" --training C1
{ echo "$t1"; echo "$c1t"; echo "$b1"; } > "$rec/lic-t.md"
lic_full "$t1" "$c1" "$b1" "$c1t"
t LIC-f12 FAIL "C1: its last line names training, but the row's cell 'Decision and status' does not carry 'training use: owner decision (2026-12-02)'" "a line that names training while the row does not state the owner's decision (D-35)" chk licence "$rec/lic-t.md" T1 --training C1
c1cell='use: yes for internal evaluation; training use: owner decision (2026-12-09), beyond the licence text'; lic_full "$t1" "$c1" "$b1" "$c1t"
t LIC-f13 FAIL "does not carry 'training use: owner decision (2026-12-02)'" "the row states an owner decision of another day than the line" chk licence "$rec/lic-t.md" T1 --training C1
c1owner='use: yes for internal evaluation; training use: owner decision (2026-12-02), beyond the licence text, given knowingly'
c1cell="$c1owner"; lic_full "$t1" "$c1" "$b1" "$c1t"
t LIC-t4 PASS "checked=T1,C1" "the owner's later line for the corpus row names training, and the row states the owner's decision" chk licence "$rec/lic-t.md" T1 --training C1
t LIC-f11 FAIL "B1: the row is never trained on" "the benchmark row asked as training data" chk licence "$rec/lic-t.md" --training B1
lic_full "$t1" "$c1" "$b1" "$c1t" 'T10: use: yes with condition (2026-12-02) condition names training'
t LIC-f14 FAIL "T10: the register marks the row 'not used:'" "a row with neither a verified licence nor a place in the tables' open rows: the training ending does not open it" chk licence "$rec/lic-t.md" T1 --training C1
c1cell=''

ft() { echo "headroom: $1 (default pool recall at 50 = 0.912)"; shift; printf '%s\n' "$@"; }
lic_full "$t1" "$c1" "$b1"
ft 'not shown' 'fine-tune arm: not run (no headroom)' > "$rec/ft-t1.md"
t FT-t1 PASS "ok finetune: no headroom" "no headroom: the arm does not run" chk finetune "$rec/ft-t1.md" C1
ft shown 'fine-tune arm: not run (no licensed training corpus)' "$c1" > "$rec/ft-t2.md"
t FT-t2 PASS "ok finetune: no licensed training corpus" "headroom shown, the corpus row decided for evaluation only" chk finetune "$rec/ft-t2.md" C1
ft shown 'fine-tune host: cloud GPU per run (2026-12-03)' "$c1" > "$rec/ft-f1.md"
t FT-f1 FAIL "stands exactly while a listed licence row does not name training" "the arm runs on a corpus not licensed for training" chk finetune "$rec/ft-f1.md" C1
ft shown 'fine-tune arm: not run (owner decision)' > "$rec/ft-f2.md"
t FT-f2 FAIL "stands exactly while a listed licence row does not name training" "another reason written where the corpus is not licensed for training" chk finetune "$rec/ft-f2.md" C1
ft shown 'fine-tune arm: not run (no headroom)' > "$rec/ft-f3.md"
t FT-f3 FAIL "stands exactly next to 'headroom: not shown'" "'no headroom' next to 'headroom: shown'" chk finetune "$rec/ft-f3.md" C1
ft 'not shown' 'fine-tune arm: not run (owner decision)' > "$rec/ft-f4.md"
t FT-f4 FAIL "stands exactly next to 'headroom: not shown'" "'headroom: not shown' with another reason" chk finetune "$rec/ft-f4.md" C1
ft shown 'fine-tune arm: not run (no time)' > "$rec/ft-f5.md"
t FT-f5 FAIL "at most one line 'fine-tune arm: not run" "a reason outside the closed list" chk finetune "$rec/ft-f5.md" C1
c1cell="$c1owner"; lic_full "$t1" "$c1" "$b1" "$c1t"
t FT-f6 FAIL "stands exactly while a listed licence row does not name training" "'no licensed training corpus' although the owner's last line names training" chk finetune "$rec/ft-t2.md" C1
ft shown 'fine-tune host: cloud GPU per run (2026-12-03)' "$c1t" > "$rec/ft-t3.md"
t FT-t3 PASS "ok finetune: the arm runs" "the corpus row names training: the arm runs, with the copied line" chk finetune "$rec/ft-t3.md" C1
ft shown 'fine-tune host: cloud GPU per run (2026-12-03)' > "$rec/ft-f7.md"
t FT-f7 FAIL "C1: the record's 'use:' line is not the last one" "the arm runs without the copied licence line" chk finetune "$rec/ft-f7.md" C1
ft shown 'fine-tune host: cloud GPU per run (2026-12-03)' 'fine-tune arm: not run (egress decision)' "$c1t" > "$rec/ft-t4.md"
t FT-t4 PASS "ok finetune: egress decision" "licensed, and stopped by the egress decision of the host" chk finetune "$rec/ft-t4.md" C1
t FT-f8 FAIL "stands exactly while a listed licence row does not name training" "a second training row that does not name training" chk finetune "$rec/ft-t3.md" C1 B1
# the outcomes registered with amendment paragraph 14: no headroom line at all, the training guard, the mining audit
{ echo 'MEMORY: not run (owner decision)'; echo 'fine-tune arm: not run (headroom not measured)'; } > "$rec/ft-t5.md"
t FT-t5 PASS "ok finetune: headroom not measured" "the in-memory record ended without a reading: the arm has its registered reason" chk finetune "$rec/ft-t5.md" C1
{ echo 'MEMORY: not run (owner decision)'; echo 'fine-tune arm: not run (no headroom)'; } > "$rec/ft-f10.md"
t FT-f10 FAIL "a record without a 'headroom:' line holds" "no headroom line, and the reason 'no headroom'" chk finetune "$rec/ft-f10.md" C1
echo 'fine-tune arm: not run (headroom not measured)' > "$rec/ft-f11.md"
t FT-f11 FAIL "a record without a 'headroom:' line holds" "'headroom not measured' without the copied line of the in-memory record" chk finetune "$rec/ft-f11.md" C1
ft shown 'fine-tune arm: not run (headroom not measured)' "$c1t" > "$rec/ft-f12.md"
t FT-f12 FAIL "stand only in a record without a 'headroom:' line" "'headroom not measured' next to a headroom line" chk finetune "$rec/ft-f12.md" C1
ft shown 'MEMORY: not run (owner decision)' 'fine-tune host: cloud GPU per run (2026-12-03)' "$c1t" > "$rec/ft-f13.md"
t FT-f13 FAIL "stand only in a record without a 'headroom:' line" "the in-memory not-run line next to a headroom line" chk finetune "$rec/ft-f13.md" C1
guard3='train-role check: non-train documents in bundle train split = 3'; guard0='train-role check: non-train documents in bundle train split = 0'
fthost='fine-tune host: cloud GPU per run (2026-12-03)'
ft shown "$c1t" "$fthost" "$guard3" 'fine-tune arm: not run (training guard)' > "$rec/ft-t6.md"
t FT-t6 PASS "ok finetune: training guard" "three non-train documents in the bundle: the arm stops with its registered reason" chk finetune "$rec/ft-t6.md" C1
ft shown "$c1t" "$guard3" 'generated queries: 100' > "$rec/ft-f14.md"
t FT-f14 FAIL "stands exactly next to a train-role check that reads a number other than 0" "three non-train documents in the bundle, and the arm goes on" chk finetune "$rec/ft-f14.md" C1
ft shown "$c1t" "$guard3" 'fine-tune arm: not run (owner decision)' > "$rec/ft-f14b.md"
t FT-f14b FAIL "stands exactly next to a train-role check that reads a number other than 0" "three non-train documents in the bundle, recorded under another reason" chk finetune "$rec/ft-f14b.md" C1
ft shown "$c1t" "$guard0" 'fine-tune arm: not run (training guard)' > "$rec/ft-f15.md"
t FT-f15 FAIL "stands exactly next to a train-role check that reads a number other than 0" "'training guard' next to a check that reads 0" chk finetune "$rec/ft-f15.md" C1
ft shown "$c1t" 'fine-tune arm: not run (training guard)' > "$rec/ft-f16.md"
t FT-f16 FAIL "stands exactly next to a train-role check that reads a number other than 0" "'training guard' without a train-role line" chk finetune "$rec/ft-f16.md" C1
ft shown "$c1t" 'train-role check: none found' > "$rec/ft-f16b.md"
t FT-f16b FAIL "at most one line 'train-role check: non-train documents in bundle train split = <n>'" "a train-role line outside its form" chk finetune "$rec/ft-f16b.md" C1
audit='mining audit: above its limit (exit 6)'
ft shown "$c1t" "$fthost" "$guard0" 'mining audit budget: $0.05' "$audit" 'fine-tune arm: not run (mining audit)' > "$rec/ft-t7.md"
t FT-t7 PASS "ok finetune: mining audit" "the false-negative audit ended above its limit: the arm stops with its registered reason" chk finetune "$rec/ft-t7.md" C1
ft shown "$c1t" "$guard0" "$audit" 'mined pairs: 3900' > "$rec/ft-f17.md"
t FT-f17 FAIL "stands exactly next to the line 'mining audit: above its limit (exit 6)'" "the audit ended above its limit, and the arm goes on" chk finetune "$rec/ft-f17.md" C1
ft shown "$c1t" "$guard0" 'fine-tune arm: not run (mining audit)' > "$rec/ft-f18.md"
t FT-f18 FAIL "stands exactly next to the line 'mining audit: above its limit (exit 6)'" "'mining audit' without the line of the audit" chk finetune "$rec/ft-f18.md" C1
ft shown "$c1t" "$guard0" 'mining audit: failed' 'fine-tune arm: not run (mining audit)' > "$rec/ft-f19.md"
t FT-f19 FAIL "at most one line 'mining audit: above its limit (exit 6)'" "an audit line outside its form" chk finetune "$rec/ft-f19.md" C1
c1cell=''; lic_full "$t1" "$c1" "$b1"
ft shown "$c1" "$guard3" 'fine-tune arm: not run (training guard)' > "$rec/ft-f20.md"
t FT-f20 FAIL "stands exactly while a listed licence row does not name training" "a training-guard stop on a corpus not licensed for training: nothing may have been exported" chk finetune "$rec/ft-f20.md" C1
lic_full "$t1" "$c1" "$b1" "$c1t"
t FT-f21 FAIL "does not carry 'training use: owner decision (2026-12-02)'" "the register's line names training, the row does not state the owner's decision" chk finetune "$rec/ft-t3.md" C1
licence "$c1_not" "$c1_met"

# refb (A2, G02-4): the twelve lines of reference (b) against the registered files
refb_rec() { # summary, then sed expressions over the twelve lines
  {
    for pair in RAG_PIPELINE=v2 RAG_LEXICAL_SEARCH=true RAG_RERANKER=voyage RAG_SUPPORTED_LANGUAGES=en,zh,it RAG_PRIMARY_LANGUAGE=en RAG_CONTEXT_TAGGING=true RAG_INJECTION_CHECK=drop RAG_RERANK_TIER_CHAT=quality RAG_RERANK_VOYAGE_MODEL_BY_LANG=unset RAG_INGEST_PIPELINE=unified; do
      echo "reference (b) ${pair%%=*}: confirmed ${pair#*=} (2026-12-01)"
    done
    echo 'reference (b) generator model family: confirmed family-x (2026-12-01)'; echo 'reference (b) system prompt set: confirmed no (2026-12-01)'
  } | sed "${@:2}"
  echo "reference (b) confirmed by the owner desk: $1"
}
refb_rec yes -e '' > "$rec/refb.md"
t RB-t1 PASS "ok refb yes pending=0" "twelve values confirmed, each equal to the registered files" chk refb "$rec/refb.md"
refb_rec yes -e 's/RAG_RERANKER: confirmed voyage/RAG_RERANKER: corrected/' > "$rec/refb-f1.md"
t RB-f1 FAIL "reference (b) RAG_RERANKER needs exactly one line" "a corrected line without its value" chk refb "$rec/refb-f1.md"
refb_rec yes -e 's/RAG_RERANKER: confirmed voyage/RAG_RERANKER: corrected cohere/' > "$rec/refb-f2.md"
t RB-f2 FAIL "the amendment of G02-4 is missing" "a corrected value, the registered file unchanged, 'yes'" chk refb "$rec/refb-f2.md"
copy_repo rb; sed -i 's/"RAG_RERANKER": "voyage"/"RAG_RERANKER": "cohere"/' "$work/rb/$P/configs/ref-b-general-production.json"
t RB-t2 PASS "ok refb yes" "the same record once the registered file carries the corrected value" in_copy rb refb "$rec/refb-f2.md"
refb_rec 'no (pending)' -e 's/system prompt set: confirmed no/system prompt set: pending/' > "$rec/refb-t3.md"
t RB-t3 PASS "ok refb no (pending) pending=1" "one value still pending" chk refb "$rec/refb-t3.md"
refb_rec yes -e 's/system prompt set: confirmed no/system prompt set: pending/' > "$rec/refb-f3.md"
t RB-f3 FAIL "stands exactly when none of the twelve lines reads 'pending'" "'yes' next to a pending value" chk refb "$rec/refb-f3.md"
refb_rec 'no (pending)' -e '' > "$rec/refb-f4.md"
t RB-f4 FAIL "stands exactly when none of the twelve lines reads 'pending'" "'no (pending)' with nothing pending" chk refb "$rec/refb-f4.md"
refb_rec yes -e 's/RAG_RERANK_TIER_CHAT: confirmed quality/RAG_RERANK_TIER_CHAT: corrected fast/' > "$rec/refb-f5.md"
t RB-f5 FAIL "the amendment of G02-4 is missing" "a value the file leaves at its default, corrected without the amendment" chk refb "$rec/refb-f5.md"
refb_rec yes -e 's/system prompt set: confirmed no/system prompt set: confirmed perhaps/' > "$rec/refb-f6.md"
t RB-f6 FAIL "reference (b) system prompt set needs exactly one line" "a value outside yes and no" chk refb "$rec/refb-f6.md"
refb_rec yes -e '/RAG_INJECTION_CHECK/d' > "$rec/refb-f7.md"
t RB-f7 FAIL "reference (b) RAG_INJECTION_CHECK needs exactly one line" "eleven lines" chk refb "$rec/refb-f7.md"
refb_rec yes -e 's/RAG_PRIMARY_LANGUAGE: confirmed en (2026-12-01)/RAG_PRIMARY_LANGUAGE: confirmed en (2026-12-32)/' > "$rec/refb-f8.md"
t RB-f8 FAIL "is no calendar date" "a confirmation dated 2026-12-32" chk refb "$rec/refb-f8.md"
copy_repo rb2; sed -i 's/"rerank_model": "rerank-3"/"rerank_model": "rerank-9"/' "$work/rb2/$P/configs/harness/ref-b.json"
t RB-f9 FAIL "harness/ref-b.json does not carry the overrides" "the runner file names another reranker model than the registered values" in_copy rb2 refb "$rec/refb.md"

# a skip branch (A3, A4, E14): the not-run record holds no result line, and the full branch holds no not-run line
skipf='S="READINESS: not run \(owner decision\)"; A=("READINESS owner start: .+" "G04-[0-9]: .+" "(trunk commit|migrations applied|re-apply): .+" "eval route ready"); bash "$0" guards && { bash "$0" skipped "$1" --line "$S" --absent "${A[@]}" || { bash "$0" absent "$1" "$S" && bash "$0" one "$1" "G04-1: pass" "re-apply: no error"; }; }'
ready_full() { echo 'READINESS cap approved: $5.00 (2026-12-01)'; echo 'READINESS owner start: 2026-12-02'; echo 'migrations applied: 1001'; echo 're-apply: no error'; echo 'G04-1: pass'; }
echo 'READINESS: not run (owner decision)' > "$rec/sk-t1.md"
t SK-t1 PASS "ok skipped" "the not-run line alone" bash -c "$skipf" "$base/$P/configs/check_record.sh" "$rec/sk-t1.md"
ready_full > "$rec/sk-t2.md"
t SK-t2 PASS "ok one" "the full set alone" bash -c "$skipf" "$base/$P/configs/check_record.sh" "$rec/sk-t2.md"
{ echo 'READINESS: not run (owner decision)'; echo 'migrations applied: 1001'; echo 're-apply: no error'; echo 'eval route ready'; } > "$rec/sk-f1.md"
t SK-f1 FAIL "absent: found 1 line" "a not-run record that holds result lines of a site-changing step" bash -c "$skipf" "$base/$P/configs/check_record.sh" "$rec/sk-f1.md"
{ ready_full; echo 'READINESS: not run (owner decision)'; } > "$rec/sk-f2.md"
t SK-f2 FAIL "absent: found 1 line" "the full set next to the not-run line" bash -c "$skipf" "$base/$P/configs/check_record.sh" "$rec/sk-f2.md"
{ ready_full; echo ' READINESS:  not run (owner decision)'; } > "$rec/sk-f3.md"
t SK-f3 FAIL "absent: found 1 line" "the full set next to a not-run line hidden by indent and spacing" bash -c "$skipf" "$base/$P/configs/check_record.sh" "$rec/sk-f3.md"

# ---- sixth sitting of 2026-11-29 (amendment paragraph 14): the rented host of the in-memory check (D-36), the N10 values,
# and the order of two first commits ----------------------------------------------------------------------------------

# egress --no-customer-data (G08-3, D-36): a host that receives public documents and evaluation items only
x_ok='E10 evaluation use: allowed (2026-11-29)'; x_cd='E10 customer data: refused (2026-11-29)'
egress "$x_ok" "$x_cd" "$e3"
{ echo "$x_ok"; echo "$x_cd"; echo "$e3"; } > "$rec/egx.md"
t R4-t6 PASS "ok egress E10 (no customer data: E10)" "the rented host: evaluation use allowed, customer data refused, both copied" chk egress "$rec/egx.md" E10 --no-customer-data E10
t R4-t7 PASS "ok egress E3 E10 (no customer data: E10)" "the same next to another row and with arms" chk egress "$rec/egx.md" E3 E10 --arms H1 --no-customer-data E10
{ echo "$x_ok"; echo "$e3"; } > "$rec/egx-f7.md"
t R4-f7 FAIL "the record's 'E10 customer data:' line is not the last one" "the record does not carry the host's customer-data line" chk egress "$rec/egx-f7.md" E10 --no-customer-data E10
{ echo "$x_ok"; echo 'E10 customer data: allowed (2026-11-29)'; } > "$rec/egx-f8.md"
t R4-f8 FAIL "the record's 'E10 customer data:' line is not the last one" "the record names customer data on the host, the register refuses it" chk egress "$rec/egx-f8.md" E10 --no-customer-data E10
egress "$x_ok" "$x_cd" 'E10 customer data: allowed (2026-12-04)'
t R4-f9 FAIL "E10: the egress register does not read 'customer data: refused'" "the register itself names customer data on the host" chk egress "$rec/egx-f8.md" E10 --no-customer-data E10
egress "$x_ok" "$x_cd" 'E10 customer data: pending (2026-12-04)'
t R4-f9b FAIL "E10: the egress register does not read 'customer data: refused'" "the register leaves customer data on the host pending" chk egress "$rec/egx.md" E10 --no-customer-data E10
egress "$x_ok"
t R4-f10 FAIL "has no 'E10 customer data:' line" "the register holds no customer-data line for the host" chk egress "$rec/egx-f7.md" E10 --no-customer-data E10
egress "$x_cd" "$e3"
{ echo "$x_cd"; echo "$e3"; } > "$rec/egx-f11.md"
t R4-f11 FAIL "E10: the egress register does not read 'evaluation use: allowed'" "customer data refused, but evaluation use of the host was never allowed" chk egress "$rec/egx-f11.md" E10 --no-customer-data E10
egress "$x_ok" "$x_cd" "$e3"
t R4-f12 FAIL "usage: egress" "--no-customer-data for a row that is not listed" chk egress "$rec/egx.md" E3 --no-customer-data E10
t R4-f13 FAIL "usage: egress" "--no-customer-data without a row" chk egress "$rec/egx.md" E10 --no-customer-data
t R4-f14 FAIL "usage: egress" "--arms given twice" chk egress "$rec/egx.md" E10 --arms H1 --arms H2
set_register "$e1_ok" "${all5[@]}"

# refb --decisions (G02-4): the twelve lines carry what the owner desk gave under decision N10
n10='N10: RAG_PIPELINE=v2; RAG_LEXICAL_SEARCH=true; RAG_RERANKER=voyage; RAG_SUPPORTED_LANGUAGES=en,zh,it; RAG_PRIMARY_LANGUAGE=en; RAG_CONTEXT_TAGGING=true; RAG_INJECTION_CHECK=drop; RAG_RERANK_TIER_CHAT=quality; RAG_RERANK_VOYAGE_MODEL_BY_LANG=unset; RAG_INGEST_PIPELINE=unified; generator model family=family-x; system prompt set=no (2026-12-01)'
{ echo 'N10: pending (2026-11-30)'; echo "$n10"; } > "$rec/dec-n10.md"
t RB-t4 PASS "ok refb yes pending=0 n10=equal" "the twelve lines carry the values of the decisions record's last N10 line" chk refb "$rec/refb.md" --decisions "$rec/dec-n10.md"
echo "$n10" | sed 's/RAG_RERANKER=voyage/RAG_RERANKER=cohere/' > "$rec/dec-n10-f.md"
t RB-f10 FAIL "the 'reference (b)' line of RAG_RERANKER does not carry what the decisions record's last N10 line gives" "the owner desk gave another reranker than the inventory line says" chk refb "$rec/refb.md" --decisions "$rec/dec-n10-f.md"
t RB-f11 FAIL "holds no well-formed 'N10:" "a decisions record without an N10 line" chk refb "$rec/refb.md" --decisions "$rec/dec.md"
echo "$n10" | sed 's/; system prompt set=no//' > "$rec/dec-n10-f2.md"
t RB-f12 FAIL "does not give every key of G02-4 once (missing: system prompt set)" "an N10 line with eleven keys" chk refb "$rec/refb.md" --decisions "$rec/dec-n10-f2.md"
echo "$n10" | sed 's/system prompt set=no/system prompt set=pending/' > "$rec/dec-n10-f3.md"
t RB-f13 FAIL "the 'reference (b)' line of system prompt set does not carry" "the owner desk has not answered a value the inventory line calls confirmed" chk refb "$rec/refb.md" --decisions "$rec/dec-n10-f3.md"
t RB-t5 PASS "ok refb no (pending) pending=1 n10=equal" "one value pending in both records" chk refb "$rec/refb-t3.md" --decisions "$rec/dec-n10-f3.md"
echo "$n10" | sed 's/RAG_PIPELINE=v2; /RAG_PIPELINE=v2; RAG_PIPELINE=v2; /' > "$rec/dec-n10-f4.md"
t RB-f14 FAIL "is not '<KEY>=<value>; ...' over the twelve keys" "an N10 line that gives a key twice" chk refb "$rec/refb.md" --decisions "$rec/dec-n10-f4.md"
refb_rec 'no (pending)' -e 's/: confirmed [^ ]* (2026-12-01)/: pending (2026-12-01)/' > "$rec/refb-allp.md"
echo 'N10: pending (2026-11-30)' > "$rec/dec-n10-p.md"
t RB-t6 PASS "ok refb no (pending) pending=12 n10=equal" "the owner desk has answered nothing yet: twelve pending lines" chk refb "$rec/refb-allp.md" --decisions "$rec/dec-n10-p.md"
t RB-f15 FAIL "usage: refb" "--decisions without its record" chk refb "$rec/refb.md" --decisions

# committed-before (G03-2): the split record was first committed before the review record, or the review record exists nowhere
copy_repo cb; cbr="$work/cb/eval/reports"
echo 'split record (fixture)' > "$cbr/03.md"
t CB-t1 PASS "the later file does not exist" "the later record exists nowhere: nothing can have been written before the first" in_copy cb committed-before "$cbr/03.md" "$cbr/05.md"
echo 'review record (fixture)' > "$cbr/05.md"
t CB-f1 FAIL "05.md exists and is in no commit" "the later record lies in the working tree, uncommitted" in_copy cb committed-before "$cbr/03.md" "$cbr/05.md"
g "$work/cb" add -f eval/reports/05.md; g "$work/cb" commit -q -m "review record"
t CB-f2 FAIL "03.md is in no commit, and 05.md is" "the later record is committed, the first is not" in_copy cb committed-before "$cbr/03.md" "$cbr/05.md"
g "$work/cb" add -f eval/reports/03.md; g "$work/cb" commit -q -m "split record"
t CB-f3 FAIL "03.md was not first committed before 05.md" "the first record was committed after the later one" in_copy cb committed-before "$cbr/03.md" "$cbr/05.md"
t CB-t2 PASS "ok committed-before" "the same two commits read in their true order" in_copy cb committed-before "$cbr/05.md" "$cbr/03.md"
copy_repo cb2; cbr="$work/cb2/eval/reports"
echo a > "$cbr/03.md"; echo b > "$cbr/05.md"; g "$work/cb2" add -f eval/reports/03.md eval/reports/05.md; g "$work/cb2" commit -q -m "both records"
t CB-f4 FAIL "both files were first committed in one commit" "both records first committed together" in_copy cb2 committed-before "$cbr/03.md" "$cbr/05.md"
rm "$cbr/05.md"; g "$work/cb2" add -A eval/reports; g "$work/cb2" commit -q -m "review record removed"
t CB-f5 FAIL "both files were first committed in one commit" "the later record was deleted again: its first commit still counts" in_copy cb2 committed-before "$cbr/03.md" "$cbr/05.md"
t CB-f6 FAIL "usage: committed-before" "one file only" in_copy cb2 committed-before "$cbr/03.md"
t CB-f7 FAIL "does not lie inside the repository" "a file outside the repository" in_copy cb2 committed-before "$cbr/03.md" "$rec/reg.md"

# ---- amendment paragraph 15 (plan check, iteration 4) -------------------------------------------------------------------

# B4-1: a keyed line stands alone. A truthful record, then the same record with one contradicting line (the ten false
# records of the plan check), read by "one" as the plans read them.
printf '%s\n' 'G04-1: pass' 'G04-2: pass' 're-apply: no error' 'stale chunks: 0' 'lexstats check: exit 0' 'G04-3: pass (1990 of 2000 ready)' 'G04-6: pass (0 candidates in 5 items)' 'G04-7: pass' \
  'no group in two roles: yes' 'every file in one group: yes' 'golden v1 contract: valid' 'eval route ready' > "$rec/key.md"
t KEY-t1 PASS "ok one (11 patterns)" "eleven pass lines, each alone for its key" chk one "$rec/key.md" 'G04-1: pass' 'G04-2: pass' 're-apply: no error' 'stale chunks: 0' 'lexstats check: exit 0' \
  'G04-3: pass \([0-9]+ of [0-9]+ ready\)' 'G04-6: pass \(0 candidates in 5 items\)' 'G04-7: pass' 'no group in two roles: yes' 'every file in one group: yes' 'golden v1 contract: valid'
key_f() { # id, the contradicting line, what, the pattern the plan reads
  { cat "$rec/key.md"; echo "$2"; } > "$rec/key-$1.md"
  t "$1" FAIL "with another value than the line the check reads" "$3" chk one "$rec/key-$1.md" "$4"
}
key_f KEY-f1 'G04-2: fail (3)' "'G04-2: pass' next to 'G04-2: fail (3)'" 'G04-2: pass'
key_f KEY-f2 're-apply: error 42P07' "'re-apply: no error' next to 're-apply: error 42P07'" 're-apply: no error'
key_f KEY-f3 'stale chunks: 12' "'stale chunks: 0' next to 'stale chunks: 12'" 'stale chunks: 0'
key_f KEY-f4 'lexstats check: exit 1' "'lexstats check: exit 0' next to 'exit 1'" 'lexstats check: exit 0'
key_f KEY-f5 'G04-3: fail (10 of 2000 ready)' "'G04-3: pass (...)' next to 'G04-3: fail (10 of 2000 ready)'" 'G04-3: pass \([0-9]+ of [0-9]+ ready\)'
key_f KEY-f6 'G04-6: fail (3 candidates)' "'G04-6: pass' next to 'G04-6: fail (3 candidates)'" 'G04-6: pass \(0 candidates in 5 items\)'
key_f KEY-f7 'G04-7: fail (switch changed)' "'G04-7: pass' next to 'G04-7: fail (switch changed)'" 'G04-7: pass'
key_f KEY-f8 'no group in two roles: no' "'no group in two roles: yes' next to '...: no'" 'no group in two roles: yes'
key_f KEY-f9 'every file in one group: no' "'every file in one group: yes' next to '...: no'" 'every file in one group: yes'
key_f KEY-f10 'golden v1 contract: invalid (3 errors)' "'golden v1 contract: valid' next to 'invalid (3 errors)'" 'golden v1 contract: valid'
key_f KEY-f11 ' G04-2 :fail' "the contradicting line hidden by indent and spacing" 'G04-2: pass'
t KEY-f12 FAIL "with another value than the line the check reads" "the same through 'line'" chk line "$rec/key-KEY-f1.md" 'G04-2: pass'
t KEY-f13 FAIL "with another value than the line the check reads" "the same through 'share': a pass share next to a fail line" chk share "$rec/key-KEY-f5.md" 'G04-3: pass \(([0-9]+) of ([0-9]+) ready\)' 0.99
t KEY-f14 FAIL "with another value than the line the check reads" "the same through 'calc --line'" chk calc --line ready,total "$rec/key-KEY-f5.md" 'G04-3: pass \(([0-9]+) of ([0-9]+) ready\)' --assert 'ready <= total'
t KEY-f15 FAIL "with another value than the line the check reads" "the same through 'each'" chk each "$rec/key-KEY-f7.md" 'G04-%L: pass' 7
t KEY-f16 FAIL "with another value than the line the check reads" "the same through 'copied': the copy holds a second value for the key" chk copied "$rec/key-KEY-f3.md" "$rec/key.md" 'stale chunks: 0'
t KEY-f17 FAIL "with another value than the line the check reads" "the same through 'implies ... has'" chk implies "$rec/key.md" 'G04-1: .+' 'G04-1: pass' has "$rec/key-KEY-f2.md" 're-apply: no error'
printf '%s\n' 'READINESS: not run (owner decision)' 'READINESS: started after all' > "$rec/key-skip.md"
t KEY-f18 FAIL "no skip: line 2 carries the key 'READINESS'" "a skip line next to a second line for its key" chk skipped "$rec/key-skip.md" --line 'READINESS: not run \(owner decision\)'
t KEY-t2 PASS "ok calc (1 assertions)" "'calc --first' and '--last' read a key that repeats by their own meaning" chk calc --first a "$rec/key-KEY-f3.md" 'stale chunks: ([0-9]+)' --last b "$rec/key-KEY-f3.md" 'stale chunks: ([0-9]+)' --assert 'b >= a'
# keys that repeat by rule: a cap approved again (R0-5), one owner start per day (R0-11), a new gates commit after an
# amendment (R0-3), the lock taken and released (R0-6); steps, run lines and readings have a key each
{ echo 'registered before run'; echo "gates commit: $first"; echo "gates commit: $gc"; echo "gates file sha256: $hc"; echo "gates file sha256: $gh"
  echo 'BENCH cap approved: $3.00 (2026-12-01)'; echo 'BENCH cap approved: $4.00 (2026-12-05)'; echo 'BENCH owner start: 2026-12-02'; echo 'BENCH owner start: 2026-12-06'
  echo 'BENCH step 1 estimate: $0.00 (read; supabase; items=1; certain; read-only; run=a)'; echo 'BENCH step 1 actual: $0.00'
  echo 'BENCH step 2 estimate: $0.00 (download; agency; items=4; certain; read-only; run=b)'; echo 'BENCH step 2 actual: $0.00'
  run_line V0 r-v0 yes; run_line L0 r-l0 yes; echo 'V0 vs REF-A recall_at_10: shown better'; echo 'V0 vs REF-B recall_at_10: no difference shown'
  echo 'TRACER: not run (owner decision)'; echo 'tracer: pass'; echo 'deployment lock: taken'; echo 'deployment lock: released'; echo 'BENCH spend: $0.00'; } > "$rec/key-rep.md"
t KEY-t3 PASS "ok one (10 patterns)" "lines the rules register as repeating, and one line per step, run and reading" chk one "$rec/key-rep.md" "gates commit: $gc" "gates file sha256: $gh" 'BENCH cap approved: \$3\.00 \(2026-12-01\)' \
  'BENCH owner start: 2026-12-02' 'BENCH step 1 estimate: \$0\.00 \(read; .+\)' 'BENCH step 2 actual: \$0\.00' 'V0 vs REF-B recall_at_10: no difference shown' 'tracer: pass' 'deployment lock: taken' 'deployment lock: released'
c1cell="$c1owner"; lic_full "$t1" "$c1" "$b1" "$c1t"
t KEY-t4 PASS "ok one (2 patterns)" "a register's decisions log keeps every line of a row: both C1 lines are read" chk one "$base/$P/08.1-LICENCE-REGISTER.md" 'C1: use: yes with condition \(2026-11-28\)' 'C1: use: yes with condition \(2026-12-02\) condition names training'
cp "$base/$P/08.1-LICENCE-REGISTER.md" "$rec/key-register-copy.md"
t KEY-f19 FAIL "with another value than the line the check reads" "the same two lines in a file that is no register" chk one "$rec/key-register-copy.md" 'C1: use: yes with condition \(2026-11-28\)'
{ echo 'slice below 51: colloquial n=35'; echo 'slice below 51: no_answer n=49'; } > "$rec/key-slice.md"
t KEY-t5 PASS "ok calc (1 assertions)" "one slice line per category below 51 (G16-2): each is read beside the other" chk calc --line 'c=-1' "$rec/key-slice.md" 'slice below 51: colloquial n=([0-9]+)' --line 'n=-1' "$rec/key-slice.md" 'slice below 51: no_answer n=([0-9]+)' --line 'g=-1' "$rec/key-slice.md" 'slice below 51: general n=([0-9]+)' --assert 'c == 35 and n == 49 and g == -1'
{ echo 'slice below 51: colloquial n=35'; echo 'slice below 51: colloquial n=40'; } > "$rec/key-slice-f.md"
t KEY-f20 FAIL "calc:" "the same category on two slice lines" chk calc --line 'c=-1' "$rec/key-slice-f.md" 'slice below 51: colloquial n=([0-9]+)' --assert 'c == 35'

# A4-1: precondition (3) of G15-1, the host decision
ft7='E7 evaluation use: allowed (2026-12-04)'; ft6='E6 evaluation use: allowed (2026-12-04)'
egress "$ft7" "$ft6"
ft shown "$fthost" 'fine-tune arm: not run (owner decision)' "$c1t" > "$rec/ft-f22.md"
t FT-f22 FAIL "is a step the owner did not start (R0-11)" "the host chosen, 'owner decision', and nothing of precondition (4) on the record" chk finetune "$rec/ft-f22.md" C1
ft shown "$fthost" "$ft7" "$ft6" 'fine-tune arm: not run (owner decision)' "$c1t" > "$rec/ft-t8.md"
t FT-t8 PASS "ok finetune: owner decision" "the host chosen, both egress rows allowed and copied: a step the owner did not start" chk finetune "$rec/ft-t8.md" C1
egress 'E7 evaluation use: refused (2026-12-04)' "$ft6"
ft shown "$fthost" 'E7 evaluation use: refused (2026-12-04)' "$ft6" 'fine-tune arm: not run (owner decision)' "$c1t" > "$rec/ft-f28.md"
t FT-f28 FAIL "is a step the owner did not start (R0-11)" "the host chosen and refused by the egress register, recorded as an owner decision" chk finetune "$rec/ft-f28.md" C1
egress "$ft7" "$ft6"
ft shown 'fine-tune host: none (2026-12-03)' 'fine-tune arm: not run (owner decision)' "$c1t" > "$rec/ft-t9.md"
t FT-t9 PASS "ok finetune: owner decision" "the owner chose no host" chk finetune "$rec/ft-t9.md" C1
ft shown 'fine-tune arm: not run (owner decision)' "$c1t" > "$rec/ft-t10.md"
t FT-t10 PASS "ok finetune: owner decision" "an owner decision before the host question: no host line" chk finetune "$rec/ft-t10.md" C1
ft shown 'fine-tune host: none (2026-12-03)' "$c1t" > "$rec/ft-f23.md"
t FT-f23 FAIL "'fine-tune host: none' stands exactly next to" "host none and the arm goes on" chk finetune "$rec/ft-f23.md" C1
ft shown 'fine-tune host: none (2026-12-03)' 'fine-tune arm: not run (egress decision)' "$c1t" > "$rec/ft-f24.md"
t FT-f24 FAIL "'fine-tune host: none' stands exactly next to" "host none with another reason" chk finetune "$rec/ft-f24.md" C1
ft 'not shown' "$fthost" 'fine-tune arm: not run (no headroom)' > "$rec/ft-f25.md"
t FT-f25 FAIL "read before the host question" "no headroom, and a host line: the owner was asked" chk finetune "$rec/ft-f25.md" C1
ft shown "$c1t" > "$rec/ft-f26.md"
t FT-f26 FAIL "an arm that runs needs the host decision" "an arm that runs without the host line" chk finetune "$rec/ft-f26.md" C1
ft shown 'fine-tune arm: not run (cap)' "$c1t" > "$rec/ft-f27.md"
t FT-f27 FAIL "needs the host decision" "a cap stop without the host line" chk finetune "$rec/ft-f27.md" C1
ft shown "$fthost" 'fine-tune host: none (2026-12-04)' 'fine-tune arm: not run (owner decision)' "$c1t" > "$rec/ft-f29.md"
t FT-f29 FAIL "at most one line 'fine-tune host:" "two host lines" chk finetune "$rec/ft-f29.md" C1
ft shown 'fine-tune host: a friend (2026-12-04)' 'fine-tune arm: not run (owner decision)' "$c1t" > "$rec/ft-f30.md"
t FT-f30 FAIL "at most one line 'fine-tune host:" "a host line outside its form" chk finetune "$rec/ft-f30.md" C1

# A4-2, A4-3, W4-1: the licence register
lic_full "$t1" "$c1" "$b1" "$c1t" 'B1: use: yes with condition (2026-12-02) condition names training'
t LIC-f15 FAIL "B1: the row is never trained on" "the benchmark row with the training ending in the register's log" chk licence "$rec/lic-t.md" T1
c1cell='use: yes for internal evaluation; no training use: owner decision (2026-12-02)'; lic_full "$t1" "$c1" "$b1" "$c1t"
t LIC-f16 FAIL "does not carry 'training use: owner decision (2026-12-02)'" "the words inside another clause: 'no training use: owner decision (...)'" chk licence "$rec/lic-t.md" T1 --training C1
c1cell='use: yes for internal evaluation (D-26). training use: owner decision (2026-12-02), beyond the licence text'; lic_full "$t1" "$c1" "$b1" "$c1t"
t LIC-t5 PASS "checked=T1,C1" "the words at the start of a clause" chk licence "$rec/lic-t.md" T1 --training C1
# a closed row stays closed when only its cell is edited: the register at the gates commit counts as well
lic_at() { # repository copy, the cell of row T10, then the lines of the decisions log
  { printf '# licence register (fixture)\n\n| # | Resource | Verdict of the research | Decision and status | Planned use |\n|---|---|---|---|---|\n'
    printf '| T1 | listing | usable | use: pending owner decision | attributes |\n| T10 | classification | not verified | %s | none |\n' "$2"
    printf '| C1 | corpus | usable with condition | use: yes for internal evaluation | corpus |\n\n## Decisions log\n\n'; printf '%s\n' "${@:3}"; } > "$work/$1/$P/08.1-LICENCE-REGISTER.md"
}
copy_repo lw; lic_at lw 'not used: not verified' "$t1" "$c1"
printf '\nFixture amendment: the register as the gates commit holds it.\n' >> "$work/lw/$P/08.1-GATES.md"
g "$work/lw" add -A; g "$work/lw" commit -q -m "amendment: a register with a closed row"
lic_at lw 'use: pending owner decision' "$t1" "$c1" 'T10: use: yes (2026-12-01)'; { echo "$t1"; echo "$c1"; } > "$rec/lic-lw.md"
t LIC-f17 FAIL "T10: the register marks the row 'not used:', on disk or at the gates commit" "a closed row opened by editing its cell, then decided 'use: yes'" in_copy lw licence "$rec/lic-lw.md" T1
printf '\nFixture amendment: row T10 rewritten after a new reading of its primary page.\n' >> "$work/lw/$P/08.1-GATES.md"
g "$work/lw" add -A; g "$work/lw" commit -q -m "amendment: row T10 read again"
t LIC-t6 PASS "ok licence" "the same row once an amendment holds the rewritten row" in_copy lw licence "$rec/lic-lw.md" T1
c1cell=''; lic_full "$t1" "$c1" "$b1"; licence "$c1_not" "$c1_met"

# F2: the 95% Wilson interval; W4-4: distinct keys
WL='golden v1 review ([a-z-]+): rejected ([0-9]+) of ([0-9]+) \[([01]\.[0-9]{3}), ([01]\.[0-9]{3})\]'
wil() { echo "golden v1 review no-answer: rejected $1 of $2 [$3, $4]" > "$rec/wilson.md"; chk calc --line r,n,lo,hi "$rec/wilson.md" 'golden v1 review no-answer: rejected ([0-9]+) of ([0-9]+) \[([01]\.[0-9]+), ([01]\.[0-9]+)\]' --assert 'abs(lo - wilson_low(r, n)) <= 0.001' 'abs(hi - wilson_high(r, n)) <= 0.001'; }
t WIL-t1 PASS "ok calc (2 assertions)" "5 of 50 with its Wilson bounds" wil 5 50 0.043 0.214
t WIL-t2 PASS "ok calc (2 assertions)" "0 of 30: the lower bound is 0" wil 0 30 0.000 0.114
t WIL-t3 PASS "ok calc (2 assertions)" "30 of 30: the upper bound is 1" wil 30 30 0.886 1.000
t WIL-f1 FAIL "does not hold: abs(lo - wilson_low(r, n)) <= 0.001" "an interval that only contains the share: [0.0, 1.0]" wil 5 50 0.0 1.0
t WIL-f2 FAIL "does not hold: abs(lo - wilson_low(r, n)) <= 0.001" "the share written twice: [0.10, 0.10]" wil 5 50 0.10 0.10
t WIL-f3 FAIL "does not hold: abs(hi - wilson_high(r, n)) <= 0.001" "the upper bound of a normal interval, not Wilson's" wil 5 50 0.043 0.183
t WIL-f4 FAIL "a Wilson interval takes whole numbers" "an interval of nothing" chk calc --count n "$rec/wilson.md" 'no such line' --assert 'wilson_low(n, n) >= 0'
t CALC-f22 FAIL "calc: abs takes 1 number(s)" "a function with the wrong number of values" chk calc --count n "$rec/wilson.md" '.+' --assert 'abs(n, n) >= 0'
t CALC-f23 FAIL "calc: a name is lower-case letters" "a source named like a function" chk calc --count abs "$rec/wilson.md" '.+' --assert 'abs >= 0'
printf '%s\n' 'deployment variables: 41 names (RAG 3)' 'deployment value RAG_PIPELINE: legacy' 'deployment value RAG_EVAL_SECRET: not set' 'deployment value RAG_LEXICAL_SEARCH: unset' > "$rec/dist.md"
dist() { chk calc --line rag "$1" 'deployment variables: [0-9]+ names \(RAG ([0-9]+)\)' --count listed "$1" 'deployment value RAG_[A-Z0-9_]+: (not set|\S+)' --distinct names "$1" 'deployment value (RAG_[A-Z0-9_]+): .*' --assert 'listed == rag' 'names == listed'; }
t DIST-t1 PASS "ok calc (2 assertions)" "three variables, three names" dist "$rec/dist.md"
swap "$rec/dist.md" "$rec/dist-f1.md" 's/^deployment value RAG_LEXICAL_SEARCH: unset/deployment value RAG_PIPELINE: v2/'
t DIST-f1 FAIL "does not hold: names == listed" "one variable listed twice with two values, the count unchanged" dist "$rec/dist-f1.md"
t DIST-f2 FAIL "--distinct needs a pattern with a group" "a pattern without a group" chk calc --distinct names "$rec/dist.md" 'deployment value .+' --assert 'names >= 0'

# W4-7: an amendment is committed before the records that register against it
copy_repo cl; clr="$work/cl/eval/reports"
printf '\nFixture amendment: reference (b) corrected.\n' >> "$work/cl/$P/08.1-GATES.md"; echo first > "$clr/README.md"
t CBL-f1 FAIL "README.md exists and is in no commit" "the record not committed yet: the order cannot be shown" in_copy cl committed-before --last "$work/cl/$P/08.1-GATES.md" "$clr/README.md"
g "$work/cl" add -f "$P/08.1-GATES.md" eval/reports/README.md; g "$work/cl" commit -q -m "amendment and record in one commit"
t CBL-f2 FAIL "the commit that last changed the first file also added the later file" "the amendment and the record in one commit" in_copy cl committed-before --last "$work/cl/$P/08.1-GATES.md" "$clr/README.md"
echo inventory > "$clr/02-inventory.md"; g "$work/cl" add -f eval/reports/02-inventory.md; g "$work/cl" commit -q -m "a record after the amendment"
t CBL-t1 PASS "ok committed-before" "a record first committed after the last change of the gates file" in_copy cl committed-before --last "$work/cl/$P/08.1-GATES.md" "$clr/02-inventory.md"
printf '\nFixture amendment: a later one.\n' >> "$work/cl/$P/08.1-GATES.md"; g "$work/cl" add -A; g "$work/cl" commit -q -m "a later amendment"
t CBL-f3 FAIL "08.1-GATES.md was not last changed before 02-inventory.md was first committed" "an amendment committed after the record" in_copy cl committed-before --last "$work/cl/$P/08.1-GATES.md" "$clr/02-inventory.md"
t CBL-t2 PASS "ok committed-before" "without --last the first commits are compared, as before" in_copy cl committed-before "$work/cl/$P/08.1-GATES.md" "$clr/02-inventory.md"

# F1, F7, F8: the lines of S-3, S-4, S-5, S-6, K2 and K3 follow from numbers
set_register "$e1_ok" "${all5[@]}"; ledger "${l_k1[@]}"
v15() { # id, PASS|FAIL, text, what, number file (the record is 18.md unless a sixth value names another)
  t "$1" "$2" "$3" "$4" chk verdict "${6:-$rec/18.md}" "$5" "$rec/07.md"
}
j15() { num18 "${3:-better}" "${4:-0}" "${5:-true}" 0.06 "$1" "$2" "${n_k1[2]}" > "$rec/18-v15.json"; }
j15 "$(ck1 0.80)" "$(bk1 0.90)"; v15 V15-f1 FAIL "the S-3 line does not follow from the figures" "'S-3: pass' with the candidate's faithfulness 0.10 below REF-B's" "$rec/18-v15.json"
j15 "$(ck1 0.90 0.80)" "$(bk1 0.90 0.85)"; v15 V15-f2 FAIL "the S-3 line does not follow from the figures" "'S-3: pass' with the candidate's answer relevance 0.05 below REF-B's" "$rec/18-v15.json"
j15 "$(ck1 0.90 0.85 0.03 700 1500 0.01)" "$(bk1)"; v15 V15-f3 FAIL "the S-3 line does not follow from the figures" "'S-3: pass' with an invalid citation rate of 0.01" "$rec/18-v15.json"
j15 "$(num_run CAND.K1 r-ck1 true "$hc" 120 '"false_answer_rate_no_answer": 0.03, "p50_ms": 700, "p95_ms": 1500')" "$(bk1)"; v15 V15-f4 FAIL "the S-3 line does not follow from the figures" "'S-3: pass' with no judge figure in the number file" "$rec/18-v15.json"
j15 "$(ck1 0.88 0.83)" "$(bk1 0.90 0.85)"; v15 V15-t1 PASS "ok verdict better" "both judge means 0.02 below REF-B's: inside the band" "$rec/18-v15.json"
j15 "$(ck1 0.90 0.85 0.09)" "$(bk1 0.90 0.85 0.03)"; v15 V15-f5 FAIL "the S-4 line does not follow from the figures" "'S-4: pass' with a false-answer rate of 0.09 against REF-B's 0.03" "$rec/18-v15.json"
j15 "$(ck1 0.90 0.85 0.09)" "$(bk1 0.90 0.85 0.08)"; v15 V15-t2 PASS "ok verdict better" "0.09 against REF-B's 0.08: not above it beyond the band" "$rec/18-v15.json"
j15 "$(ck1 0.90 0.85 0.05)" "$(bk1 0.90 0.85 0.00)"; v15 V15-t3 PASS "ok verdict better" "a false-answer rate of exactly 0.05" "$rec/18-v15.json"
j15 "$(ck1 0.90 0.85 0.03 700 2400)" "$(bk1)"; v15 V15-f6 FAIL "the S-5 line does not follow from the figures" "'S-5: pass' with a p95 of 2400 ms and no registered limit" "$rec/18-v15.json"
j15 "$(ck1 0.90 0.85 0.03 1100 1500)" "$(bk1)"; v15 V15-f7 FAIL "the S-5 line does not follow from the figures" "'S-5: pass' with a p50 of 1100 ms" "$rec/18-v15.json"
j15 "$(ck1 0.90 0.85 0.03 1600 1500)" "$(bk1)"; v15 V15-f8 FAIL "p50_ms is above p95_ms" "a p50 above the p95" "$rec/18-v15.json"
j15 "$(ck1 1.90)" "$(bk1)"; v15 V15-f9 FAIL "is no number inside its range" "a mean above 1" "$rec/18-v15.json"
swap "$rec/18.md" "$rec/18-lim.md" 's/^latency limit registered: .*/latency limit registered: p50 1200 ms p95 2600 ms/'
j15 "$(ck1 0.90 0.85 0.03 700 2400)" "$(bk1)"; v15 V15-f10 FAIL "is not what the gates file registers" "a latency limit on the record that no amendment added to the gates file" "$rec/18-v15.json" "$rec/18-lim.md"
swap "$rec/18.md" "$rec/18-s4.md" 's/^S-4: pass$/S-4: fail (false answers)/' 's/^scorecard verdict: better$/scorecard verdict: no_gain/'; echo 'failing rules: S-4' >> "$rec/18-s4.md"
j15 "$(ck1 0.90 0.85 0.09)" "$(bk1 0.90 0.85 0.03)" no_gain; v15 V15-f11 FAIL "the K3 line does not follow from the figures" "'K3: pass' next to an S-4 that fails by its numbers" "$rec/18-v15.json" "$rec/18-s4.md"
swap "$rec/18-s4.md" "$rec/18-s4k3.md" 's/^K3: pass$/K3: fail/' 's/^failing rules: S-4$/failing rules: S-4, K3/'
v15 V15-t4 PASS "ok verdict no_gain" "S-4 and K3 fail by the numbers, and the verdict names both" "$rec/18-v15.json" "$rec/18-s4k3.md"
{ read18; k1; k2_none; rules18 'exit 1' pass 'fail (slice)' "$na" pass pass pass pass "$nofit" pass; echo 'ledger lines appended: 3'; echo 'scorecard verdict: no_gain'; echo 'failing rules: S-2'; } > "$rec/18-k3.md"
ship_reasons='"slice_regression_category_no_answer"'; j15 "$(ck1)" "$(bk1)" no_gain 1 false; ship_reasons=''
v15 V15-f12 FAIL "the K3 line does not follow from the figures" "'K3: pass' although the ship check lists the slice category:no_answer" "$rec/18-v15.json" "$rec/18-k3.md"
swap "$rec/18-k3.md" "$rec/18-k3t.md" 's/^K3: pass$/K3: fail (slice)/' 's/^failing rules: S-2$/failing rules: S-2, K3/'
v15 V15-t5 PASS "ok verdict no_gain" "the same, with 'K3: fail' and both rules named" "$rec/18-v15.json" "$rec/18-k3t.md"
printf '{"read": true, "verdict": "no_gain", "reads": [%s, %s, %s], "ship_check": {"vs_ref_b": {"exit_code": 1, "passed": false, "target_delta": 0.01, "reasons": []}}}\n' "$(ck1)" "$(bk1)" "${n_k1[2]}" > "$rec/18-v15r.json"
v15 V15-f13 FAIL "ship_check.vs_ref_b.reasons is the list of the tool's reason codes" "exit 1 with no reason code in the number file" "$rec/18-v15r.json" "$rec/18-k3t.md"
ledger "${l_k1[0]}" "${l_k1[1]}"
v15 V15-f14 FAIL "the S-6 line does not follow from the figures" "'S-6: pass' while the ledger lacks the line of one read" "$rec/18.json"
ledger "${l_k1[@]}" "${l_k2[@]}"
num18 better 0 true 0.06 "${n_k1[@]}" "$(num_run CAND.K2 r-ck2 true "$hb" 80 "$(fk2 0.70 0.77)")" "${n_k2[1]}" "${n_k2[2]}" > "$rec/18-v15k.json"
v15 V15-f15 FAIL "the K2 line does not follow from the figures" "'K2: pass' with the candidate's recall_at_10 0.03 below REF-B's on the benchmark file" "$rec/18-v15k.json" "$rec/18-k2.md"
num18 better 0 true 0.06 "${n_k1[@]}" "$(num_run CAND.K2 r-ck2 true "$hb" 80 "$(fk2 0.70 0.80 0.60 0.08)")" "${n_k2[1]}" "${n_k2[2]}" > "$rec/18-v15k.json"
v15 V15-f16 FAIL "the K2 line does not follow from the figures" "'K2: pass' with false refusals 0.03 above REF-B's" "$rec/18-v15k.json" "$rec/18-k2.md"
num18 better 0 true 0.06 "${n_k1[@]}" "$(num_run CAND.K2 r-ck2 true "$hb" 80)" "${n_k2[1]}" "${n_k2[2]}" > "$rec/18-v15k.json"
v15 V15-f17 FAIL "the K2 line does not follow from the figures" "'K2: pass' with no benchmark figure in the number file" "$rec/18-v15k.json" "$rec/18-k2.md"
# a limit an amendment added to the gates file (G17-4): the record carries it, and S-5 reads it
copy_repo lat; printf '\nFixture amendment (G17-4): S-5 latency limit: p50 1200 ms p95 2600 ms, given by the owner at the candidate checkpoint.\n' >> "$work/lat/$P/08.1-GATES.md"
g "$work/lat" add -A; g "$work/lat" commit -q -m "amendment: a latency limit"; gh_lat="$(sha256sum "$work/lat/$P/08.1-GATES.md" | cut -d' ' -f1)"
{ echo "$ledger_other"; for pair in v3-candidate:r-ck1 ref-b:r-bk1 ref-a:r-ak1; do ledger_line "${pair%%:*}" "${pair#*:}" "$gh_lat"; echo; done; } > "$work/lat/eval/decisions/test-split-ledger.jsonl"
swap "$rec/18.md" "$rec/18-lat.md" "s/^gates file sha256: .*/gates file sha256: $gh_lat/" 's/^latency limit registered: .*/latency limit registered: p50 1200 ms p95 2600 ms/'
j15 "$(ck1 0.90 0.85 0.03 1100 2400)" "$(bk1)"
t V15-t6 PASS "ok verdict better" "a registered limit: p50 1100 and p95 2400 are inside it" in_copy lat verdict "$rec/18-lat.md" "$rec/18-v15.json" "$rec/07.md"
swap "$rec/18-lat.md" "$rec/18-lat-f.md" 's/^latency limit registered: .*/latency limit registered: none (budgets apply)/'
t V15-f18 FAIL "is not what the gates file registers (expected 'latency limit registered: p50 1200 ms p95 2600 ms'" "the gates file registers a limit and the record says none" in_copy lat verdict "$rec/18-lat-f.md" "$rec/18-v15.json" "$rec/07.md"
j15 "$(ck1 0.90 0.85 0.03 1100 2700)" "$(bk1)"
t V15-f19 FAIL "the S-5 line does not follow from the figures" "a p95 of 2700 ms above the registered limit" in_copy lat verdict "$rec/18-lat.md" "$rec/18-v15.json" "$rec/07.md"
ledger "${l_k1[@]}"

# W2 (slice F): a gap is closed only by a rule whose subject covers its requirement
site_rec() { { p_lines met met met met met met; echo "$c1_met"; echo 'go-live preconditions: all met'; } | sed "s/^$1: in place/$1: gap: $2/"; echo "$1 disposition: closed by $3"; }
site_rec SITE-04 'voice route' 'G04-2 (04-readiness.md)' > "$rec/20-m-f1.md"
t SITE-f5 FAIL "SITE-04: 'closed by G04-2' names no rule whose subject covers a gap of this requirement" "a gap of the corpus requirement closed by the grants rule" chk preconditions "$rec/20-m-f1.md"
site_rec SITE-03 'language settings' 'G04-1 (04-readiness.md)' > "$rec/20-m-f2.md"
t SITE-f6 FAIL "SITE-03: 'closed by G04-1' names no rule" "a requirement no rule of the phase covers" chk preconditions "$rec/20-m-f2.md"
site_rec SITE-02 'grants' 'G08-2 (08-in-memory.md)' > "$rec/20-m-f3.md"
t SITE-f7 FAIL "SITE-02: 'closed by G08-2' names no rule" "a rule that closes no gap" chk preconditions "$rec/20-m-f3.md"
site_rec SITE-07 'ingest incomplete' 'G04-3 (04-readiness.md)' > "$rec/20-m-t1.md"
t SITE-t4 PASS "ok preconditions: all met" "an ingest gap closed by the ingest rule" chk preconditions "$rec/20-m-t1.md"
site_rec SITE-05 'addition not split' 'G06-4 (06-benchmark.md)' > "$rec/20-m-t2.md"
t SITE-t5 PASS "ok preconditions: all met" "a gap of the corpus addition closed by its rule" chk preconditions "$rec/20-m-t2.md"

# ---- amendment paragraph 16 (plan check, iteration 5): a registered line is written in its form or not at all ------------
#
# The matrix: for each reading family one truthful record that passes, one line that makes it false, and that line in
# each variant class (a list item, a quote, a heading, a table row, emphasis, another case, other spacing, look-alike
# characters, a line break inside the line). Every false record must FAIL for a reason of the record. A family and a
# class that cannot meet ("-" in 08.1-GUARD-TESTS.md) is run as well and must PASS: the line then states nothing.

n16="$work/n16"; mkdir -p "$n16"
# variants <directory> <line>: one file per variant class, holding the line as that class writes it; prints the classes
variants() {
  mkdir -p "$1"
  python3 -I - "$1" "$2" <<'PY'
import os
import re
import sys

out, line = sys.argv[1], sys.argv[2]
key, sep, value = line.partition(": ")
dash = lambda ch: line.replace("-", ch) if "-" in line else ch + " " + line
classes = [
    ("bullet-dash", "- " + line), ("bullet-star", "* " + line), ("bullet-plus", "+ " + line), ("ordered", "1. " + line),
    ("quote", "> " + line), ("heading", "## " + line), ("task-box", "- [x] " + line),
    ("table-1", "| " + line + " |"), ("table-2", "| %s | %s |" % (key, value)),
    ("bold-key", "**%s**: %s" % (key, value)), ("bold-line", "**" + line + "**"), ("underscore", "_%s_: %s" % (key, value)),
    ("backticks", "`" + line + "`"), ("html-tag", "<b>%s</b>: %s" % (key, value)), ("html-comment", "<!-- " + line + " -->"),
    ("upper", line.upper()), ("lower", line.lower()), ("title", line.title()),
    ("indent", "   " + line), ("tab", "\t" + line), ("no-space", "%s:%s" % (key, value)), ("space-before", "%s : %s" % (key, value)),
    ("nbsp", line.replace(" ", "\u00a0")), ("u2011", dash("\u2011")), ("u2013", dash("\u2013")), ("u2212", dash("\u2212")),
    ("fullwidth-colon", line.replace(":", "\uff1a", 1)), ("u2236", line.replace(":", "\u2236", 1)),
    ("zero-width", key[:1] + "\u200b" + key[1:] + ": " + value), ("escape", re.sub(r"([-:()$.])", r"\\\1", line)),
    ("crlf", line + "\r"), ("u2028", "note\u2028" + line), ("empty-value", key + ":"),
    ("combined", "- **%s**: %s" % (key.lower(), value)),
    # further ways of writing the line that the normal form reads (not asked for by the plan check; each closes a neighbour)
    ("label", "Correction: " + line), ("dated-label", "Update (2026-12-03): " + line),
    ("quoted-key", '"%s": %s' % (key, value)), ("paren-key", "(%s): %s" % (key, value)), ("bracket-key", "[%s]: %s" % (key, value)),
    ("quoted-line", '"' + line + '"'), ("tab-row", key + "\t" + value), ("numbered", "3 " + line), ("hash-numbered", "#3 " + line),
    ("table-3", "| 3 | %s | %s |" % (key, value)), ("table-cell", "| check | " + line + " |"),
    ("equals", key + " = " + value), ("arrow", key + " -> " + value), ("u2192", key + " \u2192 " + value), ("spaced-dash", key + " - " + value),
    ("dot-leaders", key + " ..... " + value), ("double-colon", key + " :: " + value), ("emoji", "\u274c " + line),
    ("entity", line.replace(":", "&#58;", 1)), ("fullwidth", "".join(chr(ord(ch) + 0xFEE0) if "!" <= ch <= "~" else ch for ch in line)),
    ("period", line + "."),
]
for name, text in classes:
    with open(os.path.join(out, name), "w", encoding="utf-8", newline="") as handle:
        handle.write(text)
print(" ".join(name for name, _ in classes))
PY
}
REASONS="looks like|carries the key|found [0-9]+ line|no skip: |does not hold|malformed|not the last one|expected exactly one|lies above|is not the hash|differs from its source|together, or one of them twice|needs a cap line|at most one line|is not in the form|a variable of the secret class|a name of the secret class|is not the last commit|is not a copy|does not read|does not lie below the probe line|two '[a-z ]+' lines|stands exactly next to|the source holds|excludes a line|not in the form|unregistered reason|no well-formed"
# tm <id> <PASS|FAIL> <what> <command...>: as t, and a FAIL counts only when the check gave a reason of the record
tm() {
  local id="$1" want="$2" what="$3" out code got
  shift 3
  out="$("$@" 2>&1)"; code=$?
  if [ "$code" -eq 0 ]; then got=PASS; else got=FAIL; fi
  total=$((total + 1))
  if [ "$got" = "$want" ] && { [ "$got" = PASS ] || printf '%s' "$out" | grep -qE -- "$REASONS"; }; then
    printf '%-22s %-4s as expected  %s  [%s]\n' "$id" "$got" "$what" "$(printf '%s' "$out" | tail -n 1 | cut -c1-90)"
  else
    unexpected=$((unexpected + 1))
    printf '%-22s UNEXPECTED (got %s, expected %s)  %s\n       output: %s\n' "$id" "$got" "$want" "$what" "$out"
  fi
}
# family <id> <does not apply: classes separated by a blank> <append|prepend> <the line that makes the record false> <command...>
# The truthful record is the file $n16/<id>.base; the record a scenario reads is $n16/<id>.md, which the command names.
family() {
  local id="$1" skip=" $2 " where="$3" line="$4" class want
  shift 4
  cp "$n16/$id.base" "$n16/$id.md"
  tm "N16-$id-t" PASS "$id: the truthful record" "$@"
  { [ "$where" = prepend ] && printf '%s\n' "$line"; cat "$n16/$id.base"; [ "$where" = prepend ] || printf '%s\n' "$line"; } > "$n16/$id.md"
  tm "N16-$id-f" FAIL "$id: the line as registered ('$line')" "$@"
  for class in $(variants "$n16/$id.v" "$line"); do
    { [ "$where" = prepend ] && { cat "$n16/$id.v/$class"; echo; }; cat "$n16/$id.base"; [ "$where" = prepend ] || { cat "$n16/$id.v/$class"; echo; }; } > "$n16/$id.md"
    want=FAIL; case "$skip" in *" $class "*) want=PASS ;; esac
    tm "N16-$id-$class" "$want" "$id: the line as $class" "$@"
  done
}
b() { printf '%s\n' "${@:2}" > "$n16/$1.base"; }
NOVALUE='empty-value'  # a key with a colon and no value is no line of the pattern, and no check of the family binds its key
PROSE='label dated-label'  # in a register, a sentence that names a log line behind other words is prose and is not read

b one 'G04-1: pass' 'G04-2: pass'
family one '' append 'G04-2: fail (3)' chk one "$n16/one.md" 'G04-2: pass'
b line 'G04-1: pass' 'G04-2: pass'
family line '' append 'G04-2: fail (3)' chk line "$n16/line.md" 'G04-2: pass'
b each 'G04-1: pass' 'G04-2: pass'
family each '' append 'G04-2: fail (3)' chk each "$n16/each.md" 'G04-%L: pass' 1 2
b share 'G04-3: pass (1990 of 2000 ready)'
family share '' append 'G04-3: fail (10 of 2000 ready)' chk share "$n16/share.md" 'G04-3: pass \(([0-9]+) of ([0-9]+) ready\)' 0.99
b skipline 'STRUCT: not run (precondition)'
family skipline '' append 'STRUCT: not run (cap)' chk skipped "$n16/skipline.md" --line 'STRUCT: not run \(precondition\)'
b skipabsent 'STRUCT: not run (precondition)'
family skipabsent "$NOVALUE" append 'V2 vs REF-B recall_at_10: shown better' chk skipped "$n16/skipabsent.md" --line 'STRUCT: not run \(precondition\)' --absent 'structure arm recorded' 'V2 vs REF-B recall_at_10: .+'
b absent 'headroom: shown (default pool recall at 50 = 0.912)' 'fine-tune bundle reading: within band'
family absent "$NOVALUE" append 'fine-tune arm: not run (cap)' chk absent "$n16/absent.md" 'fine-tune arm: not run \(.+\)'
b copied 'stale chunks: 0'; printf 'stale chunks: 0\n' > "$n16/copied.src"
family copied '' append 'stale chunks: 12' chk copied "$n16/copied.md" "$n16/copied.src" 'stale chunks: [0-9]+'
b copysrc 'stale chunks: 0'; printf 'stale chunks: 0\n' > "$n16/copysrc.copy"
family copysrc '' append 'stale chunks: 12' chk copied "$n16/copysrc.copy" "$n16/copysrc.md" 'stale chunks: [0-9]+'
b has 're-apply: no error'; printf 'G04-1: pass\n' > "$n16/has.family"
family has '' append 're-apply: error 42P07' chk implies "$n16/has.family" 'G04-1: .+' 'G04-1: pass' has "$n16/has.md" 're-apply: no error'
b lacks 'reference (b) confirmed by the owner desk: yes' 'reference (b) RAG_PIPELINE: confirmed v2 (2026-12-02)'
family lacks "$NOVALUE" append 'reference (b) RAG_RERANKER: pending (2026-12-02)' chk implies "$n16/lacks.md" 'reference \(b\) confirmed by the owner desk: (yes|no \(pending\))' 'reference \(b\) confirmed by the owner desk: yes' lacks "$n16/lacks.md" 'reference \(b\) [A-Za-z_ ]+: pending \(20[0-9]{2}-[0-9]{2}-[0-9]{2}\)'
b calcline 'stale chunks: 0'
family calcline '' append 'stale chunks: 12' chk calc --line n "$n16/calcline.md" 'stale chunks: ([0-9]+)' --assert 'n == 0'
b calccount 'cli route: available'
family calccount '' append 'cli route blocked kind: exit 3 refused' chk calc --count n "$n16/calccount.md" 'cli route blocked kind.*' --assert 'n == 0'
b calcdistinct 'deployment value RAG_PIPELINE: v2' 'deployment value RAG_LEXICAL_SEARCH: true'
family calcdistinct '' append 'deployment value RAG_PIPELINE: legacy' chk calc --distinct d "$n16/calcdistinct.md" 'deployment value (RAG_[A-Z0-9_]+): .*' --count n "$n16/calcdistinct.md" 'deployment value .*' --assert 'd == 2' 'n == 2'
b order 'arm table built' 'sensitivity read: same candidate' 'candidate record built'
family order "$NOVALUE" prepend 'sensitivity read: different candidate (confirmed V3, pending L1)' chk order "$n16/order.md" 'arm table built' 'sensitivity read: .+' 'candidate record built'
b spend 'TRACER cap approved: $200.00 (2026-12-01)' 'TRACER spend: $150.00'
family spend '' append 'TRACER spend: $900.00' chk spend "$n16/spend.md" TRACER
b arm "$(run_line V1 r-v1 yes)" 'V1 vs REF-A recall_at_10: shown better' 'V1 vs REF-B recall_at_10: no difference shown'
family arm "$NOVALUE" append 'V1: not run (cap)' chk arm "$n16/arm.md" V1
b reading "$(run_line V1 r-v1 yes)" 'V1 vs REF-A recall_at_10: shown better' 'V1 vs REF-B recall_at_10: shown better'
family reading '' append 'V1 vs REF-B recall_at_10: shown worse' chk arm "$n16/reading.md" V1
b start 'STRUCT cap approved: $8.00 (2026-12-01)' 'STRUCT owner start: 2026-12-02' "$(run_line V2 r-v2 yes)"
family start "$NOVALUE" prepend "$(run_line V3 r-v3 yes)" chk start "$n16/start.md" STRUCT
b step 'LIVE-02 step 1 estimate: $0.00 (read; supabase+vercel; items=14; certain; read-only; run=inventory)' 'documents ready: 1900' 'LIVE-02 step 1 actual: $0.00'
family step "$NOVALUE" prepend 'chunks: 41000' chk step "$n16/step.md" LIVE-02 1 --of 2 --before '(documents ready|chunks): .+'
b steplabel 'LIVE-02 step 1 estimate: $0.00 (read; supabase+vercel; items=14; certain; read-only; run=inventory)' 'documents ready: 1900' 'LIVE-02 step 1 actual: $0.00'
family steplabel '' append 'LIVE-02 step 1 actual: $4.00' chk step "$n16/steplabel.md" LIVE-02 1 --of 2 --before 'documents ready: .+'
b probe 'REF-B probe: effective_config_hash=ec-REF-B stages=dense,lexical' 'V1 probe: effective_config_hash=ec-V1 stages=dense,lexical' "$(run_line V1 r-v1 yes)" 'V1 vs REF-A recall_at_10: shown better' 'V1 vs REF-B recall_at_10: no difference shown'
{ sed -n '1,2p' "$n16/probe.base"; echo '%%'; sed -n '3,$p' "$n16/probe.base"; } > "$n16/probe.tpl"
# the probe line of another state between the arm's probe and its run line: the variant stands in the middle of the record
cp "$n16/probe.base" "$n16/probe.md"; tm N16-probe-t PASS "probe: the truthful record" chk arm --probed "$n16/probe.md" V1
for class in registered $(variants "$n16/probe.v" 'REF-B probe: effective_config_hash=ec-REF-B stages=dense,lexical'); do
  [ "$class" != registered ] || printf '%s' 'REF-B probe: effective_config_hash=ec-REF-B stages=dense,lexical' > "$n16/probe.v/registered"
  python3 -I - "$n16/probe.tpl" "$n16/probe.v/$class" > "$n16/probe.md" <<'PY'
import sys
template, variant = (open(name, encoding="utf-8", newline="").read() for name in sys.argv[1:3])
sys.stdout.write(template.replace("%%\n", variant + "\n"))
PY
  want=FAIL; [ "$class" != empty-value ] || want=PASS
  tm "N16-probe-$class" "$want" "probe: the probe line of another state above the run line, as $class" chk arm --probed "$n16/probe.md" V1
done
c1cell="$c1owner"; lic_full "$t1" "$c1" "$b1" "$c1t"; c1cell=''
b finetune 'headroom: shown (default pool recall at 50 = 0.912)' 'fine-tune host: cloud GPU per run (2026-12-03)' "$c1t"
family finetune "$NOVALUE" append 'fine-tune arm: not run (no headroom)' chk finetune "$n16/finetune.md" C1
set_register "$e1_ok" "${all5[@]}"; ledger "${l_k1[@]}"; j15 "$(ck1)" "$(bk1)"
cp "$rec/18.md" "$n16/verdict.base"
family verdict '' append 'S-4: fail (false answers)' chk verdict "$n16/verdict.md" "$rec/18-v15.json" "$rec/07.md"
licence "$c1_not" "$c1_met"
{ p_lines met met met met met met; echo "$c1_met"; echo 'go-live preconditions: all met'; } > "$n16/preconditions.base"
family preconditions '' append 'P3 owner decision recorded: not met (the owner has not decided)' chk preconditions "$n16/preconditions.md"
cp "$n16/preconditions.base" "$n16/site.base"
family site '' append 'SITE-02: gap: grants' chk preconditions "$n16/site.md"
b closing 'query-side arms recorded' 'structure arm recorded'
family closing '' append 'structure arm recorded: no' chk one "$n16/closing.md" 'structure arm recorded'
reg_block > "$n16/registration.base"
family registration '' append "gates commit: $first" chk registration "$n16/registration.md"
{ reg_block; echo "gates file sha256: $gh"; } > "$n16/hashline.base"
family hashline '' append "gates file sha256: $hc" chk registration "$n16/hashline.md"
b capcopy 'TRACER cap approved: $200.00 (2026-12-01)' 'TRACER spend: $150.00'; printf '%s\n' 'TRACER cap approved: $200.00 (2026-12-01)' > "$n16/capcopy.dec"
family capcopy '' prepend 'TRACER cap approved: $900.00 (2026-12-01)' chk spend "$n16/capcopy.md" TRACER --decisions "$n16/capcopy.dec"
b settingsline 'settings decided: candidate values (2026-12-20)' 'owner decision recorded: 2026-12-20'
family settingsline '' append 'settings decided: none (2026-12-21)' chk one "$n16/settingsline.md" 'settings decided: (candidate values|reference \(b\) values|reference \(a\) values|none) \(20[0-9]{2}-[0-9]{2}-[0-9]{2}\)'
b inventory 'deployment variables: 41 names (RAG 3)' 'deployment value RAG_PIPELINE: v2' 'deployment value RAG_EVAL_SECRET: set' 'deployment value RAG_SYSTEM_PROMPT: sha256:'"$ha"
family inventory '' append 'deployment value RAG_SIDECAR_SECRET: s3cr3tvalue' chk inventory "$n16/inventory.md"

# a line of a register's decisions log is read with "the last one counts": a later line that reads as one only in its
# normal form shadows nothing, it fails every check that reads the register (the registers of the scenarios are fixtures)
shadow() { # id, classes that do not apply, register function, the lines of the log, the shadowing line, command...
  local id="$1" skip=" $2 " fill="$3" log="$4" line="$5" class want
  shift 5
  "$fill" "$log"; tm "N16-$id-t" PASS "$id: the truthful register" "$@"
  "$fill" "$log" "$line"; tm "N16-$id-f" FAIL "$id: a later line of the row as registered ('$line')" "$@"
  for class in $(variants "$n16/$id.v" "$line"); do
    "$fill" "$log" "$(cat "$n16/$id.v/$class")"
    want=FAIL; case "$skip" in *" $class "*) want=PASS ;; esac
    tm "N16-$id-$class" "$want" "$id: a later line of the row as $class" "$@"
  done
}
printf '%s\n' 'C1: use: yes with condition (2026-11-28)' > "$n16/licence.md"
shadow licence "$NOVALUE $PROSE" lic_full 'C1: use: yes with condition (2026-11-28)' 'C1: use: no (2026-12-05)' chk licence "$n16/licence.md" C1
printf '%s\n' 'E1 evaluation use: allowed (2026-11-29)' > "$n16/egress.md"
shadow egress "$PROSE" egress 'E1 evaluation use: allowed (2026-11-29)' 'E1 evaluation use: refused (2026-12-07)' chk egress "$n16/egress.md" E1
printf '%s\n' 'E10 evaluation use: allowed (2026-11-29)' 'E10 customer data: refused (2026-11-29)' > "$n16/customer.md"
shadow customer "$PROSE" egress $'E10 evaluation use: allowed (2026-11-29)\nE10 customer data: refused (2026-11-29)' 'E10 customer data: allowed (2026-12-07)' chk egress "$n16/customer.md" E10 --no-customer-data E10
{ p_lines met met met met met met; echo "$c1_met"; echo 'go-live preconditions: all met'; } > "$n16/golive.md"
shadow golive "$PROSE" licence "$c1_met" 'C1 go-live precondition: not met (2026-12-19)' chk preconditions "$n16/golive.md"
# the same through a generic mode a plan calls on a register (plan 08.1-01 task 3)
egress 'E1 evaluation use: allowed (2026-11-29)' '- E1 evaluation use: refused (2026-12-07)'
t P5-f1 FAIL "looks like a line of the register's log" "'one' on the egress register next to a bulleted later line of the row" chk one "$base/$P/08.1-EGRESS-REGISTER.md" 'E1 evaluation use: allowed \(2026-11-29\)'
egress 'E1 evaluation use: allowed (2026-11-29)' '| E3 | real-item evaluation (query embedding): refused (2026-12-16) |'
t P5-f2 FAIL "looks like a line of the register's log" "a role line of the checkpoint written as a table row" chk absent "$base/$P/08.1-EGRESS-REGISTER.md" 'E[0-9]+ real-item evaluation .*'
egress 'E1 evaluation use: allowed (2026-11-29)' 'L0 against REF-B: 2026-12-09, record eval/reports/phase-08.1-live/09-query-arms.md' 'L0 price of no egress: not measured (not run)' '> L0 price of no egress: recall_at_10 -0.200 [-0.300, -0.100] mrr -0.100 [-0.200, 0.000]'
t P5-f3 FAIL "looks like a line of the register's log" "a quoted second copy of the L0 line in the egress register (G09-3)" chk one "$base/$P/08.1-EGRESS-REGISTER.md" 'L0 price of no egress: .+'
# the tables and the prose of a register are no lines of its log: the real registers of this phase pass as they stand
cp "$phase/08.1-EGRESS-REGISTER.md" "$base/$P/08.1-EGRESS-REGISTER.md"; cp "$phase/08.1-LICENCE-REGISTER.md" "$base/$P/08.1-LICENCE-REGISTER.md"
printf 'reading\n%s\n' "$(grep -E '^E1 evaluation use: ' "$phase/08.1-EGRESS-REGISTER.md" | tail -1)" > "$n16/real.md"
t P5-t1 PASS "ok egress E1" "the phase's own egress register: its table and its prose trip nothing" chk egress "$n16/real.md" E1 --arms V1
t P5-t2 PASS "ok licence rows=" "the phase's own licence register: its tables and its prose trip nothing" chk licence "$n16/real.md"
t P5-t3 PASS "ok absent (2 patterns)" "generic modes on the phase's own registers" chk absent "$base/$P/08.1-EGRESS-REGISTER.md" 'E[0-9]+ real-item evaluation .*' 'E[0-9]+ evaluation use: (?!(allowed|refused) \(20[0-9]{2}-[0-9]{2}-[0-9]{2}\)\Z).*'
t P5-t4 PASS "ok absent (1 patterns)" "the same on the licence register" chk absent "$base/$P/08.1-LICENCE-REGISTER.md" '(?!C1: )[A-Z][0-9]+: use: .+ condition names training'
egress; licence

# ---- the false records of plan check iteration 5, as its reviewers wrote them (plan-tests/findings/check5-findings.md) ----
# r5 <id> <the truthful line> <the false line> <what> <the pattern the plan reads>
r5() {
  printf '%s\n' "$2" "$3" > "$rec/r5-$1.md"
  tm "R5-$1" FAIL "$4" chk one "$rec/r5-$1.md" "$5"
}
i=0
for false in '- G04-2: fail (3)' 'g04-2: fail (3)' '* G04-2: fail (3)' '> G04-2: fail (3)' '1. G04-2: fail (3)' '| G04-2: fail (3) |' '| G04-2 | fail (3) |' '**G04-2**: fail' '`G04-2: fail`' $'G04\xe2\x80\x912: fail' $'G04-2\xef\xbc\x9a fail' 'G04-2 : fail (3)' 'G04-2:  fail (3)' 'G04-2:fail (3)' $'G04-2\t: fail' '**G04-2**: fail (3)'; do
  i=$((i + 1)); r5 "A$i" 'G04-2: pass' "$false" "slice A and B: 'G04-2: pass' next to '$false'" 'G04-2: pass'
done
r5 A17 're-apply: no error' 'Re-apply: error 42P07' "slice A: 'Re-apply: error 42P07'" 're-apply: no error'
r5 A18 're-apply: no error' '- re-apply: error 42P07' "slice B: '- re-apply: error 42P07'" 're-apply: no error'
r5 A19 'stale chunks: 0' 'Stale chunks: 12' "slice A: 'Stale chunks: 12'" 'stale chunks: 0'
r5 A20 'stale chunks: 0' '- stale chunks: 12' "slice B: '- stale chunks: 12'" 'stale chunks: 0'
r5 A21 'lexstats check: exit 0' 'LEXSTATS check: exit 1' "slice A: 'LEXSTATS check: exit 1'" 'lexstats check: exit 0'
r5 A22 'lexstats check: exit 0' '- lexstats check: exit 1' "slice B: '- lexstats check: exit 1'" 'lexstats check: exit 0'
printf '%s\n' 'G04-3: pass (1990 of 2000 ready)' '- G04-3: fail (10 of 2000 ready)' > "$rec/r5-A23.md"
tm R5-A23 FAIL "slice A: the same through 'calc --line'" chk calc --line ready,total "$rec/r5-A23.md" 'G04-3: pass \(([0-9]+) of ([0-9]+) ready\)' --assert 'ready <= total'
printf '%s\n' 'G04-7: pass' 'g04-7: fail (switch changed)' > "$rec/r5-A24.md"
tm R5-A24 FAIL "slice A: the same through 'each'" chk each "$rec/r5-A24.md" 'G04-%L: pass' 7
# slice C: plans 08, 11 and 14 (the lines a truthful record of the task holds, and the line appended to it)
H2IN='H2 rented host inputs: chunks=1900 questions=340 customer documents=0'
r5 C1 "$H2IN" '- H2 rented host inputs: chunks=1900 questions=340 customer documents=3' "08-T3: customer documents on the rented host, in a list item (D-36)" 'H2 rented host inputs: chunks=[0-9]+ questions=[0-9]+ customer documents=0'
r5 C2 'headroom: shown (default pool recall at 50 = 0.912)' '- headroom: not shown (default pool recall at 50 = 0.912)' "08-T3: '- headroom: not shown (...)'" 'headroom: (shown|not shown) \(default pool recall at 50 = [01]\.[0-9]+\)'
r5 C3 'headroom: shown (default pool recall at 50 = 0.912)' 'Headroom: not shown' "08-T3: 'Headroom: not shown'" 'headroom: (shown|not shown) \(default pool recall at 50 = [01]\.[0-9]+\)'
r5 C4 'H1 M10: recall@50=0.930 recall@100=0.950 vs default shown better' '- H1 M10: not run (cap)' "08-T3: '- H1 M10: not run (cap)' next to the model's reading" 'H1 M10: (recall@50=[01]\.[0-9]+ recall@100=[01]\.[0-9]+ vs default (shown better|shown worse|no difference shown)|not run \(.+\))'
printf '%s\n' 'open reranker close to hosted: yes' '- open reranker close to hosted: no' > "$rec/r5-C5.md"
tm R5-C5 FAIL "08-T3: '- open reranker close to hosted: no'" chk one "$rec/r5-C5.md" 'open reranker close to hosted: (yes|no)'
V2C="$(run_line V2C r-v2c yes)"; V2R='V2C vs REF-B recall_at_10: shown better'
for false in '- V2C vs REF-B recall_at_10: shown worse' '| V2C vs REF-B recall_at_10 | shown worse |' 'v2c vs REF-B recall_at_10: shown worse' 'V2C vs REF-B recall_at_10:shown worse' '  V2C  vs REF-B recall_at_10 : shown worse' '* V2C run: id=x valid=no'; do
  i=$((i + 1)); printf '%s\n' "$V2C" 'V2C vs REF-A recall_at_10: shown better' "$V2R" "$false" > "$rec/r5-C$i.md"
  tm "R5-C$i" FAIL "11-T3: a valid V2C arm next to '$false'" chk arm "$rec/r5-C$i.md" V2C
done
r5 C30 'deployment restored: yes' '- deployment restored: no' "11-T3: '- deployment restored: no'" 'deployment restored: yes'
r5 C31 'deployment restored: yes' 'Deployment restored: no' "11-T3: 'Deployment restored: no'" 'deployment restored: yes'
printf '%s\n' 'STRUCT cap approved: $8.00 (2026-12-01)' 'STRUCT spend: $3.40' '- STRUCT spend: $9.10' > "$rec/r5-C32.md"
tm R5-C32 FAIL "11-T3: '- STRUCT spend: \$9.10' above the cap" chk spend "$rec/r5-C32.md" STRUCT
r5 C33 'prompt with notice: adopted' '- prompt with notice: not adopted' "14-T3: '- prompt with notice: not adopted'" 'prompt with notice: (adopted|not adopted \(.+\))'
AC='A-CAND answers: faithfulness 0.91 answer_relevance 0.88 invalid_citation_rate 0.00 false_answer_rate 0.02'; ACP='A-CAND answers: faithfulness [01]\.[0-9]+ answer_relevance [01]\.[0-9]+ invalid_citation_rate [01]\.[0-9]+ false_answer_rate [01]\.[0-9]+'
r5 C34 "$AC" '- A-CAND answers: faithfulness 0.50 answer_relevance 0.88 invalid_citation_rate 0.30 false_answer_rate 0.30' "14-T3: a second answers line of the arm in a list item" "$ACP"
r5 C35 "$AC" 'a-cand answers: faithfulness 0.50' "14-T3: 'a-cand answers: faithfulness 0.50'" "$ACP"
r5 C36 'placeholder count: 1' '- placeholder count: 0' "14-T3: '- placeholder count: 0'" 'placeholder count: 1'
r5 C37 'structure arm recorded' 'structure arm recorded: no' "C5-2: a closing line next to 'structure arm recorded: no'" 'structure arm recorded'
r5 C38 'answers recorded' '- answers recorded: no' "C5-2: '- answers recorded: no'" 'answers recorded'
r5 C39 'candidate recorded' '| candidate recorded | no |' "C5-2: '| candidate recorded | no |'" 'candidate recorded'
# slice D: plan 15 (a truthful complete-arm record, and the not-run line appended in a list item or a table row)
c1cell="$c1owner"; lic_full "$t1" "$c1" "$b1" "$c1t"; c1cell=''
for pair in 'D1:- fine-tune arm: not run (cap)' 'D2:| fine-tune arm: not run (cap) |'; do
  { ft shown 'fine-tune host: cloud GPU per run (2026-12-03)' "$c1t" 'fine-tune bundle reading: within band'; echo "${pair#*:}"; } > "$rec/r5-${pair%%:*}.md"
  tm "R5-${pair%%:*}" FAIL "15-T2, 15-T4: a complete arm next to '${pair#*:}' (finetune)" chk finetune "$rec/r5-${pair%%:*}.md" C1
  tm "R5-${pair%%:*}a" FAIL "the same through the 'absent' of the full branch" chk absent "$rec/r5-${pair%%:*}.md" 'fine-tune arm: not run \(.+\)'
done
licence
# slice E: plan 18 (the truthful 'better' record, and a rule line or a verdict in another form)
set_register "$e1_ok" "${all5[@]}"; ledger "${l_k1[@]}"; j15 "$(ck1)" "$(bk1)"
i=0
for false in '- S-4: fail' '| S-6: fail |' 's-4: fail' '> S-3: fail (faithfulness)' $'* scorecard verdict: no_gain\n* failing rules: S-4'; do
  i=$((i + 1)); { cat "$rec/18.md"; printf '%s\n' "$false"; } > "$rec/r5-E$i.md"
  tm "R5-E$i" FAIL "18-T3: the 'better' record next to '${false%%$'\n'*}'" chk verdict "$rec/r5-E$i.md" "$rec/18-v15.json" "$rec/07.md"
done
egress; ledger "${l_k1[@]}"
# the probe records of the reviewer of slice A (plan-tests/chk5/*.md), read as they are
c5="$phase/plan-tests/chk5"
tm R5-probe-c FAIL "chk5/c.md: 'stale chunks: 0' and 'Stale chunks: 12'" chk one "$c5/c.md" 'stale chunks: 0'
tm R5-probe-e FAIL "chk5/e.md: 'SITE-02: in place' and '- SITE-02: gap: grants'" chk each "$c5/e.md" '%L: (in place|gap: .+)' SITE-02
tm R5-probe-i FAIL "chk5/i.md: a secret's value behind a colon without a blank" chk inventory "$c5/i.md"
tm R5-probe-i2 FAIL "the same through 'absent', as the plan read it before" chk absent "$c5/i.md" 'deployment value RAG_[A-Z0-9_]*(SECRET|PASSWORD|CREDENTIAL)[A-Z0-9_]*: (?!(set|not set)\Z).*'
tm R5-probe-s FAIL "chk5/s.md: 'G04-2: pass' and '- G04-2: fail (3)'" chk one "$c5/s.md" 'G04-2: pass'
t R5-probe-r PASS "ok one (1 patterns)" "chk5/r.md: 'G04-2 result: fail' carries another key and is not bound (the limit of paragraph 16: a text check reads forms)" chk one "$c5/r.md" 'G04-2: pass'

# ---- the case rule and the registered twin (TRACER, tracer) --------------------------------------------------------------
printf '%s\n' 'tracer: pass' 'TRACER: fail (baseline)' > "$rec/twin-f1.md"
t TWIN-f1 FAIL "carries the key 'tracer'" "'tracer: pass' next to 'TRACER: fail (baseline)'" chk one "$rec/twin-f1.md" 'tracer: pass'
printf '%s\n' 'TRACER: not run (owner decision)' 'tracer: pass' > "$rec/twin-f2.md"
t TWIN-f3 FAIL "carries the key 'TRACER'" "the not-run line of the label next to the result line: read through the not-run line" chk one "$rec/twin-f2.md" 'TRACER: not run \(owner decision\)'
t TWIN-f4 FAIL "no skip: " "the same through the skip branch of plan 08.1-07" chk skipped "$rec/twin-f2.md" --line 'TRACER: not run \(owner decision\)' --absent 'TRACER owner start: .+' 'tracer: .+'
t TWIN-f5 FAIL "absent: found 1 line" "the same through the 'absent' of the full branch" chk absent "$rec/twin-f2.md" 'TRACER: not run \(.+\)'
printf '%s\n' 'TRACER: not run (owner decision)' 'Tracer: pass' > "$rec/twin-f6.md"
t TWIN-f6 FAIL "no skip: " "a skip record next to 'Tracer: pass': every other case of the result key is folded" chk skipped "$rec/twin-f6.md" --line 'TRACER: not run \(owner decision\)' --absent 'tracer: .+'
printf '%s\n' "$(run_line V1 r-v1 yes)" 'V1 vs REF-A recall_at_10: shown better' 'V1 vs REF-B recall_at_10: no difference shown' 'v1: not run (cap)' > "$rec/twin-f7.md"
t TWIN-f7 FAIL "looks like 'V1: not run'" "the uniform not-run form in another case is no registered line: 'v1: not run (cap)' next to a V1 run" chk arm "$rec/twin-f7.md" V1
printf '%s\n' 'tracer: not run (owner decision)' > "$rec/twin-f8.md"
t TWIN-f8 FAIL "no skip: " "the label's not-run line in lower case is not the skip line" chk skipped "$rec/twin-f8.md" --line 'TRACER: not run \(owner decision\)'
printf '%s\n' 'TRACER: not run (owner decision)' > "$rec/twin-t1.md"
t TWIN-t1 PASS "ok skipped" "the registered twin: the label's not-run line is no 'tracer:' line (as S6-t2)" chk skipped "$rec/twin-t1.md" --line 'TRACER: not run \(owner decision\)' --absent 'TRACER owner start: .+' 'tracer: .+'
t TWIN-t2 PASS "ok absent (1 patterns)" "the same through 'absent'" chk absent "$rec/twin-t1.md" 'tracer: .+'
t TWIN-t3 PASS "ok one (1 patterns)" "the pair read through the result line alone passes, as in paragraph 15 (KEY-t3): the label's not-run line is read only as written; TWIN-f3 to TWIN-f5 are the checks that read it" chk one "$rec/twin-f2.md" 'tracer: pass'
# every pair of registered keys that differ by case alone, listed mechanically from the gates file and the plans 08.1-01 to 08.1-21:
# the script's TWINS must name exactly these pairs
twins() {
  python3 -I - "$phase" "$base/$P/configs/check_record.sh" <<'PY'
import collections
import os
import re
import sys

phase, script = sys.argv[1], sys.argv[2]
keys = collections.defaultdict(set)
for name in ["08.1-GATES.md"] + ["08.1-%02d-PLAN.md" % n for n in range(1, 22)]:
    text = open(os.path.join(phase, name), encoding="utf-8").read()
    if name == "08.1-GATES.md":  # the registered lines of the gates file: from "Uniform record lines" to the section "Record checks"
        text = text[text.index("\nUniform record lines"):text.index("\n## Record checks")]
    for span in re.findall(r"`([^`\n]+)`", text):  # every line form the documents name: the key is the text before the first colon
        m = re.match(r"([^:]{1,80}?):(?: |\Z)", span)
        if m and not span.startswith(("bash ", "cd ", "python", "uv ", "npm ", "git ", "http")):
            keys[m.group(1).strip().casefold()].add(m.group(1).strip())
labels = "READINESS REVIEW BENCH TRACER QUERY MEMORY STRUCT-DATA STRUCT TERMS COMBINED ANSWERS FT-DATA FT-TRAIN SCORECARD".split() + ["LIVE-%02d" % n for n in range(1, 21)]
for label in labels:  # the experiment labels of G01-4 and the labels LIVE-<nn> of R0-11: the keys of their not-run lines
    keys[label.casefold()].add(label)
found = sorted(" / ".join(sorted(group)) for group in keys.values() if len(group) > 1)
source = open(script, encoding="utf-8").read()
named = re.search(r'^TWINS = \{"TRACER": "tracer"\}', source, re.M)
print("keys=%d twins: %s" % (len(keys), "; ".join(found) or "none"))
sys.exit(0 if found == ["TRACER / tracer"] and named else 1)
PY
}
t TWIN-list PASS "twins: TRACER / tracer" "the registered keys that differ by case alone are exactly the pair the script names" twins

# ---- truthful records next to lines that only resemble a registered line ------------------------------------------------
printf '%s\n' '# Readiness record (plan 08.1-04)' '' 'This record holds counts, names and statuses only.' 'G04-1: pass' 'G04-2: pass' 'The grants rule G04-2 passed on the second attempt.' 'G04-2 passed after the re-apply' '- a note without a key' '* re-apply and stale chunks were read from the database' 'stale chunks: 0' 'Stale chunks were counted before the run' > "$rec/tr-1.md"
t TRUE-t1 PASS "ok one (3 patterns)" "sentences and list items that share words with a key and carry no key separator" chk one "$rec/tr-1.md" 'G04-1: pass' 'G04-2: pass' 'stale chunks: 0'
printf '%s\n' 'A3: fails' 'A3 consequence: arms V4 and L4 are not run (precondition)' 'A2: holds' > "$rec/tr-2.md"
t TRUE-t2 PASS "ok one (2 patterns)" "'A3 consequence:' carries another key than 'A3:'" chk one "$rec/tr-2.md" 'A3: (holds|fails)' 'A3 consequence: arms V4 and L4 are not run \(precondition\)'
printf '%s\n' 'S-2: pass' 'S-2s: not applicable (REF-B stable)' > "$rec/tr-3.md"
t TRUE-t3 PASS "ok one (2 patterns)" "'S-2s:' next to 'S-2:'" chk one "$rec/tr-3.md" 'S-2: pass' 'S-2s: (pass|fail|not applicable \(.+\))'
printf '%s\n' 'REF-A: not run (owner decision)' 'REF-A.1: not run (owner decision)' 'REF-A.2: not run (owner decision)' 'REF-A probe: effective_config_hash=ec-REF-A stages=dense' > "$rec/tr-4.md"
t TRUE-t4 PASS "ok one (1 patterns)" "'REF-A.1:' and 'REF-A probe:' next to the key 'REF-A'" chk one "$rec/tr-4.md" 'REF-A: not run \(owner decision\)'
printf '%s\n' 'G04-2: pass' 'grants coverage: objects=12 applied names=12 applied names missing=0' '' '| object | kind | anon | authenticated | service_role |' '|--------|------|------|---------------|--------------|' '| hybrid_search_chunks | function | refused | refused | granted |' '| rag_bm25_search_chunks | function | refused | refused | granted |' > "$rec/tr-5.md"
t TRUE-t5 PASS "ok one (2 patterns)" "a table whose cells begin with no key a check reads" chk one "$rec/tr-5.md" 'G04-2: pass' 'grants coverage: objects=[0-9]+ applied names=[0-9]+ applied names missing=0'
swap "$rec/tr-5.md" "$rec/tr-5f.md" 's/^| hybrid_search_chunks | function/| G04-2 | fail/'
t TRUE-f5 FAIL "carries the key 'G04-2'" "the same table with a row that begins with the key and holds another value" chk one "$rec/tr-5f.md" 'G04-2: pass'
printf '%s\n' 'RAG_EVAL_ENDPOINT_ENABLED=false' 'proposed settings: candidate values' '' '| name | value | evidence |' '|------|-------|----------|' '| RAG_PIPELINE | v2 | V3; shown better; 11-structure-arm.md |' '| RAG_LEXICAL_SEARCH | true | V3; shown better; 11-structure-arm.md |' > "$rec/tr-6.md"
t TRUE-t6 PASS "ok one (2 patterns)" "the settings table of plan 08.1-19: one row per variable, next to a line without a key" chk one "$rec/tr-6.md" 'RAG_EVAL_ENDPOINT_ENABLED=false' 'proposed settings: (candidate values|general configuration \(.+\))'
printf '%s\n' 'RAG_EVAL_ENDPOINT_ENABLED=false' 'RAG_EVAL_ENDPOINT_ENABLED=false: not yet' > "$rec/tr-6f.md"
t TRUE-f6 FAIL "carries the key 'RAG_EVAL_ENDPOINT_ENABLED=false'" "a line without a key is its own key: the same text with a colon and another word" chk one "$rec/tr-6f.md" 'RAG_EVAL_ENDPOINT_ENABLED=false'
# the arm table of plan 08.1-17: run lines, readings and selection lines stand in table cells, not on lines of their own
{
  reg_block; echo 'candidate if E1 confirmed: V3'; echo 'candidate if E1 pending: L1'; echo 'headroom: shown (default pool recall at 50 = 0.912)'; echo 'STRUCT spend: $3.40'
  echo '| Arm | Run or not-run line | Reading against REF-B | Selection | Record | Note |'; echo '|-----|---------------------|-----------------------|-----------|--------|------|'
  echo "| V1 | $(run_line V1 r-v1 yes) | V1 vs REF-B recall_at_10: shown better | V1 selection: kept | 09-query-arms.md | egress pending confirmation |"
  echo '| V4 | V4: not run (precondition) | | V4 selection: not kept (not run) | 11-structure-arm.md | egress pending confirmation |'
  echo '| L1 | L1: not run (owner decision) | | L1 selection: not kept (not run) | 09-query-arms.md | |'
  echo 'calibration subject: V3 (candidate)'; echo 'calibration cells: 2'; echo 'arm table built'
} > "$rec/tr-7.md"
t TRUE-t7 PASS "ok one (5 patterns)" "the arm table next to the lines the checks of plan 08.1-17 read" chk one "$rec/tr-7.md" 'candidate if E1 confirmed: (none|[VL][0-9]C?)' 'candidate if E1 pending: (none|L[0-9]C?)' 'headroom: .+' 'calibration cells: [0-9]+' 'arm table built'
t TRUE-t7b PASS "ok calc (1 assertions)" "the same through 'calc --count' over the spend lines" chk calc --count n "$rec/tr-7.md" '[A-Z-]+ spend: .*' --assert 'n == 1'
t TRUE-t7c PASS "ok registration" "the same through 'registration'" chk registration "$rec/tr-7.md"
t TRUE-f7 FAIL "looks like 'V1 run:'" "a run line in a table cell is no run line: a check that reads the arm's lines in that record fails (no plan reads them there)" chk run "$rec/tr-7.md" V1
printf '%s\n' 'tracer: pass' 'TRACER cap approved: $5.00 (2026-12-01)' 'TRACER owner start: 2026-12-02' 'TRACER step 2 estimate: $2.00 (runner; voyage+openai; items=476; uncertain; site change; run=tracer)' 'TRACER step 2 actual: $2.10' 'TRACER spend: $2.10' > "$rec/tr-8.md"
t TRUE-t8 PASS "ok one (2 patterns)" "the label's cap, start, step and spend lines next to 'tracer: pass': each has its own key" chk one "$rec/tr-8.md" 'tracer: pass' 'TRACER spend: \$[0-9]+\.[0-9]{2}'
printf '%s\n' 'cli route: blocked' 'cli route blocked kind: exit 1 network refused' 'chunks: 41000' 'chunk language labels: it=40000 und=1000' 'chunking profiles: none' > "$rec/tr-9.md"
t TRUE-t9 PASS "ok one (3 patterns)" "registered keys that begin with another registered key and go on with other words" chk one "$rec/tr-9.md" 'cli route: (available|blocked)' 'chunks: [0-9]+' 'chunking profiles: (none|\S+=\S+( \S+=\S+)*)'
{ echo 'STRUCT-DATA cap approved: $2.00 (2026-12-01)'; echo 'STRUCT-DATA owner start: 2026-12-11'; est STRUCT-DATA 7 0.00 read supabase 3 certain read-only a3-reads; echo 'A3: holds'; act STRUCT-DATA 7 0.00
  echo 'step T near-miss items: not run: tool not on trunk'; echo 'class public benchmarks: not run: no fit (owner decision)'; echo 'G05: not met: no reviewer'; echo 'SITE-04: gap: 12 manifest files without a ready document'; } > "$rec/tr-10.md"
t TRUE-t10 PASS "ok step STRUCT-DATA 7=auto" "registered lines with words and a second colon behind their key ('…: not run: <reason>', '…: gap: <kind>') are no run lines and no lines of another key" chk step "$rec/tr-10.md" STRUCT-DATA 7 --of 7 --before 'A3: .+'
t TRUE-t10b PASS "ok start STRUCT-DATA" "the same through 'start'" chk start "$rec/tr-10.md" STRUCT-DATA
t TRUE-t10c PASS "ok one (3 patterns)" "the same through 'one' on three of its lines" chk one "$rec/tr-10.md" 'A3: (holds|fails)' 'G05: not met: no reviewer' 'SITE-04: (in place|gap: .+)'
{ echo "Correction: $(run_line V2 r-v2 yes)"; cat "$rec/tr-10.md"; } > "$rec/tr-10f.md"
t TRUE-f10 FAIL "looks like a run line" "a run line behind a label, above the owner start line" chk start "$rec/tr-10f.md" STRUCT-DATA

# ---- the inventory (G02-2, R0-10): the secret class, the hash form, who reads 'set' ------------------------------------------
phash="sha256:$ha"  # prompt: hash without ground (R0-10)
inv() { printf '%s\n' 'deployment variables: 41 names (RAG 6)' 'deployment value RAG_PIPELINE: v2' 'deployment value RAG_EVAL_SECRET: set' 'deployment value RAG_SIDECAR_URL: not set' "deployment value RAG_SYSTEM_PROMPT: $phash" "deployment value RAG_STAGE_TIMEOUTS: sha256:$hb (blank)" 'deployment value RAG_DISABLED_STAGES: unset' "$@"; }
inv > "$rec/inv-t1.md"
t INV-t1 PASS "ok inventory values=6 secret class=2 unset=1 empty=0 hashed=2 withheld=0 logs=0" "a prompt and a value with a blank as hashes, two names of the secret class, an empty value" chk inventory "$rec/inv-t1.md"
inv 'deployment value RAG_CONTEXT_COMPRESSION: off' 'deployment value RAG_MAX_OUTPUT_TOKENS: off' 'deployment value RAG_QUERY_VOICE_TRANSFORMS: condense_history,normalize_dates' 'deployment value RAG_FT_SLOT_A_QUERY_PROMPT: unset' > "$rec/inv-t2.md"
t INV-t2 PASS "ok inventory values=10 secret class=2 unset=2 empty=0 hashed=2 withheld=0 logs=0" "names that hold KEY or TOKEN without ending in it are switches; a list value without a blank; an unset slot prompt" chk inventory "$rec/inv-t2.md"
printf '%s\n' '# Inventory' 'This record holds names and counts; a value of the secret class is written set or not set.' 'RAG switches were read from the deployment.' > "$rec/inv-head.md"
{ cat "$rec/inv-head.md"; inv; } > "$rec/inv-t3.md"
t INV-t3 PASS "ok inventory values=6 secret class=2 unset=1 empty=0 hashed=2 withheld=0 logs=0" "sentences that name no variable of the secret class" chk inventory "$rec/inv-t3.md"
inv_f() { # id, text, what, the lines appended to the truthful inventory
  inv "${@:4}" > "$rec/inv-$1.md"; t "INV-$1" FAIL "$2" "$3" chk inventory "$rec/inv-$1.md"
}
inv_f f1 "RAG_SIDECAR_SECRET is a name of the secret class" "B5-2: a secret's value under its exact key" 'deployment value RAG_SIDECAR_SECRET: s3cr3tvalue'
inv_f f2 "looks like 'deployment value'" "B5-2, as the reviewer wrote it: 'Deployment value RAG_SIDECAR_SECRET: s3cr3tvalue'" 'Deployment value RAG_SIDECAR_SECRET: s3cr3tvalue'
inv_f f3 "looks like 'deployment value'" "B5-2, as the reviewer wrote it: '- deployment value RAG_EVAL_SECRET: s3cr3tvalue'" '- deployment value RAG_EVAL_SECRET: s3cr3tvalue'
inv_f f4 "names RAG_VECTOR_SYNC_SECRET, a variable of the secret class" "a secret's value in a table row" '| RAG_VECTOR_SYNC_SECRET | s3cr3tvalue |'
inv_f f5 "names RAG_VECTOR_SYNC_SECRET, a variable of the secret class" "a secret's name in the middle of a sentence" 'The value of RAG_VECTOR_SYNC_SECRET is s3cr3tvalue today.'
inv_f f6 "names RAG_VECTOR_SYNC_SECRET, a variable of the secret class" "the same in lower case, in a list item, with emphasis" '- **rag_vector_sync_secret**: s3cr3tvalue'
inv_f f7 "names RAG_VECTOR_SYNC_SECRET, a variable of the secret class" "the same with markdown escapes and a zero-width blank inside the name" $'RAG\\_VECTOR\\_SYNC\\_SEC\xe2\x80\x8bRET = s3cr3tvalue'
inv_f f8 "RAG_SIDECAR_SECRET is a name of the secret class" "'set (value)'" 'deployment value RAG_SIDECAR_SECRET: set (s3cr3tvalue)'
inv_f f9 "RAG_SIDECAR_SECRET is a name of the secret class" "'set value'" 'deployment value RAG_SIDECAR_SECRET: set s3cr3tvalue'
inv_f f10 "RAG_SIDECAR_SECRET_X is a name of the secret class" "a name that holds SECRET and goes on: 'RAG_SIDECAR_SECRET_X'" 'deployment value RAG_SIDECAR_SECRET_X: abc'
inv_f f11 "RAG_MY_SECRETS is a name of the secret class" "a name that holds SECRET inside a longer word: 'RAG_MY_SECRETS'" 'deployment value RAG_MY_SECRETS: abc'
inv_f f12 "RAG_FT_EMBED_API_KEY is a name of the secret class" "a name that ends _KEY" 'deployment value RAG_FT_EMBED_API_KEY: abc'
inv_f f13 "RAG_APP_URL is a name of the secret class" "a name that ends _URL (an address can carry a credential)" 'deployment value RAG_APP_URL: https://user:word@example.invalid'
inv_f f14 "RAG_LEXICAL_SEARCH is no name of the secret class" "B5-4: a switch written 'set' hides its value" 'deployment value RAG_LEXICAL_SEARCH: set'
inv_f f15 "RAG_LEXICAL_SEARCH is no name of the secret class" "the same with 'not set'" 'deployment value RAG_LEXICAL_SEARCH: not set'
inv_f f16 "holds a blank or is longer than 64 characters" "B5-3: a list value with a blank after its comma, not hashed" 'deployment value RAG_OUTPUT_LINK_ALLOWLIST: example.invalid, example.org'
inv_f f17 "holds a blank or is longer than 64 characters" "a value of 65 characters, not hashed" "deployment value RAG_RERANK_VOYAGE_MODEL_BY_LANG: $(printf 'x%.0s' $(seq 1 65))"
inv_f f18 "RAG_FT_SLOT_A_QUERY_PROMPT holds prompt text" "a prompt of one word, written out" 'deployment value RAG_FT_SLOT_A_QUERY_PROMPT: query'
inv_f f19 "has two 'deployment value' lines" "one variable on two lines" 'deployment value RAG_PIPELINE: legacy'
inv_f f20 "is not in the form 'deployment value RAG_<NAME>: <value>'" "a variable that is no RAG variable" 'deployment value OPENAI_API_KEY: abc'
inv_f f20b "is not in the form 'deployment value RAG_<NAME>: <value>'" "a secret-class name without the RAG_ prefix on its own line" 'deployment value OPENROUTER_API_KEY: set'
inv_f f21 "is not in the form 'deployment value RAG_<NAME>: <value>'" "a name in lower case" 'deployment value RAG_lexical_search: true'
inv | sed "s/^deployment value RAG_SYSTEM_PROMPT: .*/deployment value RAG_SYSTEM_PROMPT: You are a careful assistant. {{context}}/" > "$rec/inv-f22.md"
t INV-f22 FAIL "RAG_SYSTEM_PROMPT holds prompt text" "B5-3: the prompt text written into the record" chk inventory "$rec/inv-f22.md"
inv | sed "s/^deployment value RAG_STAGE_TIMEOUTS: .*/deployment value RAG_STAGE_TIMEOUTS: sha256:abc/" > "$rec/inv-f23.md"
t INV-f23 FAIL "is not the form 'sha256:<64 hex> (<line break" "a hash form that is no SHA-256" chk inventory "$rec/inv-f23.md"
out="$(chk inventory "$rec/inv-f1.md" 2>&1; chk inventory "$rec/inv-f4.md" 2>&1; chk inventory "$rec/inv-f8.md" 2>&1)"
total=$((total + 1))
if printf '%s' "$out" | grep -q 's3cr3tvalue'; then unexpected=$((unexpected + 1)); echo "INV-quiet UNEXPECTED: a failure message of 'inventory' prints the value of a line"; else echo "INV-quiet PASS as expected  no failure message of 'inventory' prints a line or a value"; fi


# ---- amendment paragraph 17 (owner decision D-38): plan 08.1-15 runs no step automatically ------------------------------
fcap='FT-DATA cap approved: $10.00 (2026-12-01)'; fown='FT-DATA owner start: 2026-12-03'; fstep='FT-DATA step 1 owner start: 2026-12-03'; fres='export manifest: chunks=1900'
fest() { est FT-DATA "${1:-1}" 0.00 'dry run' supabase 1 certain read-only "${2:-export}"; }
d38() { chk step "$1" FT-DATA 1 --of 7 --before 'export manifest: .+'; }
{ echo "$fcap"; echo "$fown"; fest; echo "$fstep"; echo "$fres"; act FT-DATA 1 0.00; } > "$rec/d38-t1.md"
t D38-t1 PASS "ok step FT-DATA 1=owner" "a free dry run of the fine-tune data label, started by the owner: the label's line, the step's own line, the result, the actual" d38 "$rec/d38-t1.md"
{ echo "$fcap"; fest; echo "$fres"; act FT-DATA 1 0.00; } > "$rec/d38-f1.md"
t D38-f1 FAIL "an actual line without the step's own line 'FT-DATA step 1 owner start: <date>'" "the same step made by the session: certain, read-only, USD 0.00, no owner start at all (automatic before D-38)" d38 "$rec/d38-f1.md"
{ echo "$fcap"; echo "$fown"; fest; echo "$fres"; act FT-DATA 1 0.00; } > "$rec/d38-f2.md"
t D38-f2 FAIL "an actual line without the step's own line" "the label's owner start line alone: the step has no line of its own" d38 "$rec/d38-f2.md"
{ echo "$fcap"; fest; echo "$fstep"; echo "$fres"; act FT-DATA 1 0.00; } > "$rec/d38-f3.md"
t D38-f3 FAIL "no line 'FT-DATA owner start: <date>' lies above" "the step's own line without the label's owner start line" d38 "$rec/d38-f3.md"
{ echo "$fcap"; echo "$fown"; echo "$fstep"; fest; echo "$fres"; act FT-DATA 1 0.00; } > "$rec/d38-f4.md"
t D38-f4 FAIL "lies below its estimate line and above its actual line" "the step's own line above the step's estimate" d38 "$rec/d38-f4.md"
{ echo "$fcap"; echo "$fown"; fest; echo "$fres"; act FT-DATA 1 0.00; echo "$fstep"; } > "$rec/d38-f5.md"
t D38-f5 FAIL "lies below its estimate line and above its actual line" "the step's own line written after the actual" d38 "$rec/d38-f5.md"
{ echo "$fcap"; echo "$fown"; fest; echo 'FT-DATA step 1 owner start: 2026-12-02'; echo "$fres"; act FT-DATA 1 0.00; } > "$rec/d38-f6.md"
t D38-f6 FAIL "the own owner start line is dated before the label's first line 'FT-DATA owner start: <date>'" "the step started a day before the label's first owner start" d38 "$rec/d38-f6.md"
{ echo "$fcap"; echo "$fown"; fest; echo "$fstep"; echo 'FT-DATA step 1 owner start: 2026-12-04'; echo "$fres"; act FT-DATA 1 0.00; } > "$rec/d38-f7.md"
t D38-f7 FAIL "two 'owner start' lines" "two owner start lines for one step" d38 "$rec/d38-f7.md"
{ echo "$fcap"; echo "$fown"; fest; echo "$fres"; echo "$fstep"; act FT-DATA 1 0.00; } > "$rec/d38-f8.md"
t D38-f8 FAIL "lies above the step's own owner start line" "a line that reports the step above the step's own owner start" d38 "$rec/d38-f8.md"
{ echo "$fcap"; echo "$fown"; fest; echo 'FT-DATA step 1 owner start: yes'; echo "$fres"; act FT-DATA 1 0.00; } > "$rec/d38-f9.md"
t D38-f9 FAIL "malformed line 'FT-DATA step 1 owner start: <date>'" "the step's own line without a date" d38 "$rec/d38-f9.md"
{ echo "$fcap"; echo "$fown"; fest; echo '- FT-DATA step 1 owner start: 2026-12-03'; echo "$fres"; act FT-DATA 1 0.00; } > "$rec/d38-f10.md"
t D38-f10 FAIL "looks like 'FT-DATA step'" "the step's only owner start line written as a list item" d38 "$rec/d38-f10.md"
{ echo 'FT-TRAIN cap approved: $15.00 (2026-12-01)'; est FT-TRAIN 1 0.00 read vendor 1 certain read-only host-terms; echo 'host terms saved: 2026-12-05'; act FT-TRAIN 1 0.00; } > "$rec/d38-f11.md"
t D38-f11 FAIL "an actual line without the step's own line 'FT-TRAIN step 1 owner start: <date>'" "the other label of the plan: a free read of the host's terms made by the session" chk step "$rec/d38-f11.md" FT-TRAIN 1 --of 2 --before 'host terms saved: .+'
{ echo "$mcap"; mown; est MEMORY 1 0.00 read supabase 2 certain read-only export; mstep 1; echo 'export: chunks=30789'; act MEMORY 1 0.00; } > "$rec/d38-f12.md"
t D38-f12 PASS "ok step MEMORY 1=owner" "label MEMORY registers the per-step line (D-39)" chk step "$rec/d38-f12.md" MEMORY 1 --of 2 --before 'export: .+'
{ cat "$rec/d38-f2.md"; echo 'FT-DATA spend: $0.00'; } > "$rec/d38-f13.md"
t D38-f13 FAIL "an actual line without the step's own line" "the same through 'spend': a step of the label with an actual and no line of its own" chk spend "$rec/d38-f13.md" FT-DATA
{ echo 'FT-TRAIN cap approved: $15.00 (2026-12-01)'; echo 'FT-TRAIN owner start: 2026-12-06'; est FT-TRAIN 2 12.00 training vendor 1 uncertain 'no site change' train-host; echo 'FT-TRAIN step 2 owner start: 2026-12-06'; echo 'training base: base-2'; act FT-TRAIN 2 9.80; echo 'FT-TRAIN step 2 over the limit: reported to the owner (2026-12-06)'; echo 'FT-TRAIN spend: $9.80'; } > "$rec/d38-t2.md"
t D38-t2 PASS "ok step FT-TRAIN 2=owner" "a training run the owner started, with the step's own line" chk step "$rec/d38-t2.md" FT-TRAIN 2 --of 2 --before 'training base: .+'
t D38-t3 PASS "ok spend FT-TRAIN" "the same record through 'spend'" chk spend "$rec/d38-t2.md" FT-TRAIN
{ echo "$fcap"; echo "$fown"; fest; echo "$fstep"; echo "$fres"; act FT-DATA 1 0.00; fest 2 generate | sed 's/\$0\.00 (dry run; supabase; items=1; certain; read-only/$2.40 (model call; anthropic; items=1900; certain; no site change/'; echo 'FT-DATA owner start: 2026-12-04'; echo 'FT-DATA step 2 owner start: 2026-12-04'; echo 'generated queries: 5700'; act FT-DATA 2 2.31; fest 3 filter; } > "$rec/d38-t4.md"
t D38-t4 PASS "ok step FT-DATA 1=owner 2=owner" "two steps on two days, each with its own line; a third step estimated and not started has none" chk step "$rec/d38-t4.md" FT-DATA 1 2 --of 7
{ echo 'TRACER cap approved: $5.00 (2026-12-01)'; est TRACER 1 1.50 'model call' openrouter 100 certain 'no site change' probe; echo 'probe run: id=probe-1'; act TRACER 1 1.40; } > "$rec/tracer-cheap.md"
t D38-t5 PASS "ok step LIVE-02 1=auto" "a free read of another label stays automatic (R0-11 as amended by D-32)" chk step "$rec/st-read.md" LIVE-02 1 --of 1 --before 'documents ready: .+' 'inventory recorded'
t D38-t6 PASS "ok step TRACER 1=auto" "a paid step of another label, certain and under USD 3.00, stays automatic" chk step "$rec/tracer-cheap.md" TRACER 1 --of 1
cp "$rec/d38-t1.md" "$n16/stepstart.base"
family stepstart '' append 'FT-DATA step 1 owner start: 2026-12-09' d38 "$n16/stepstart.md"

# ---- amendment paragraph 20 (owner decisions D-41 and D-42): the provisional headroom reading, the seeded subset ----
# of the training tenant, the two outcomes 'headroom overturned' and 'subset too small', the mode 'provisional'
c1cell="$c1owner"; lic_full "$t1" "$c1" "$b1" "$c1t"; egress "$ft7" "$ft6"
ovr='headroom confirmation: overturned (re-measured)'; fto='fine-tune arm: not run (headroom overturned)'; fts='fine-tune arm: not run (subset too small)'
sub() { echo "training subset: seed=${4:-20261130} groups=$1 of 80 documents=40 chunks=900 local estimate=\$5.40 projected pairs=$2 minimum pairs=${3:-1280}"; }
ft shown "$c1t" "$ovr" "$fto" > "$rec/p20-t1.md"
t P20-t1 PASS "ok finetune: headroom overturned" "the formal reading overturned the provisional one before the host question" chk finetune "$rec/p20-t1.md" C1
ft shown "$fthost" "$ft7" "$ft6" "$c1t" 'FT-DATA step 2 actual: $1.10' "$ovr" "$fto" > "$rec/p20-t2.md"
t P20-t2 PASS "ok finetune: headroom overturned" "the same in the middle of the arm, after the host decision" chk finetune "$rec/p20-t2.md" C1
ft shown "$c1t" "$fto" > "$rec/p20-f1.md"
t P20-f1 FAIL "stands exactly next to the copied line 'headroom confirmation: overturned (re-measured)'" "'headroom overturned' without the copied line of the in-memory record" chk finetune "$rec/p20-f1.md" C1
ft shown "$fthost" "$c1t" "$ovr" > "$rec/p20-f2.md"
t P20-f2 FAIL "stands exactly next to the copied line" "the copied line of an overturned reading, and the arm goes on" chk finetune "$rec/p20-f2.md" C1
ft shown "$fthost" "$ft7" "$ft6" "$c1t" "$ovr" 'fine-tune arm: not run (owner decision)' > "$rec/p20-f3.md"
t P20-f3 FAIL "stands exactly next to the copied line" "the copied line with another reason" chk finetune "$rec/p20-f3.md" C1
ft 'not shown' "$ovr" "$fto" > "$rec/p20-f4.md"
t P20-f4 FAIL "is copied only into a record that started on 'headroom: shown'" "'headroom overturned' next to 'headroom: not shown'" chk finetune "$rec/p20-f4.md" C1
ft shown "$fthost" "$c1t" 'fine-tune bundle reading: within band' "$ovr" "$fto" > "$rec/p20-f5.md"
t P20-f5 FAIL "holds no 'fine-tune bundle reading:' line" "an arm that had its bundle reading is not turned into 'not run' afterwards" chk finetune "$rec/p20-f5.md" C1
ft shown "$fthost" "$c1t" 'headroom confirmation: confirmed (same export)' > "$rec/p20-f6.md"
t P20-f6 FAIL "at most one line 'headroom confirmation:' in the fine-tune record" "another confirmation line than the copy of an overturned reading" chk finetune "$rec/p20-f6.md" C1
ft shown "$c1t" "$ovr" "$ovr" "$fto" > "$rec/p20-f7.md"
t P20-f7 FAIL "at most one line 'headroom confirmation:' in the fine-tune record" "the copied line twice" chk finetune "$rec/p20-f7.md" C1
printf '%s\n' 'MEMORY: not run (owner decision)' "$ovr" 'fine-tune arm: not run (headroom not measured)' > "$rec/p20-f8.md"
t P20-f8 FAIL "stands exactly next to the copied line" "the copied line in a record without a headroom line" chk finetune "$rec/p20-f8.md" C1
ft shown "$fthost" "$c1t" "$(sub 12 2700)" 'training guard: training tenant (documents=40)' > "$rec/p20-t3.md"
t P20-t3 PASS "ok finetune: the arm runs" "a subset whose projected pairs reach the minimum: the arm runs" chk finetune "$rec/p20-t3.md" C1
ft shown "$fthost" "$c1t" "$(sub 12 2700)" 'training guard: training tenant (documents=40)' 'kept pairs: 1900 of 2700' > "$rec/p20-t4.md"
t P20-t4 PASS "ok finetune: the arm runs" "the kept pairs reach the minimum too" chk finetune "$rec/p20-t4.md" C1
ft shown "$fthost" "$c1t" "$(sub 4 900)" "$fts" > "$rec/p20-t5.md"
t P20-t5 PASS "ok finetune: subset too small" "projected pairs below the minimum: the arm ends before anything is ingested" chk finetune "$rec/p20-t5.md" C1
ft shown "$fthost" "$c1t" "$(sub 12 2700)" 'training guard: training tenant (documents=40)' 'kept pairs: 1100 of 2700' "$fts" > "$rec/p20-t6.md"
t P20-t6 PASS "ok finetune: subset too small" "kept pairs below the minimum after the filter: the arm ends before training" chk finetune "$rec/p20-t6.md" C1
ft shown "$fthost" "$c1t" "$(sub 4 900)" > "$rec/p20-f9.md"
t P20-f9 FAIL "stands exactly when the projected pairs" "projected pairs below the minimum, and the arm goes on" chk finetune "$rec/p20-f9.md" C1
ft shown "$fthost" "$c1t" "$(sub 12 2700)" 'kept pairs: 1100 of 2700' > "$rec/p20-f10.md"
t P20-f10 FAIL "stands exactly when the projected pairs" "kept pairs below the minimum, and the arm goes on" chk finetune "$rec/p20-f10.md" C1
ft shown "$fthost" "$ft7" "$ft6" "$c1t" "$(sub 12 2700)" 'kept pairs: 1100 of 2700' 'fine-tune arm: not run (owner decision)' > "$rec/p20-f11.md"
t P20-f11 FAIL "stands exactly when the projected pairs" "kept pairs below the minimum, recorded under another reason" chk finetune "$rec/p20-f11.md" C1
ft shown "$fthost" "$c1t" "$(sub 12 2700)" 'kept pairs: 1900 of 2700' "$fts" > "$rec/p20-f12.md"
t P20-f12 FAIL "stands exactly when the projected pairs" "'subset too small' although both counts reach the minimum" chk finetune "$rec/p20-f12.md" C1
ft shown "$fthost" "$c1t" "$fts" > "$rec/p20-f13.md"
t P20-f13 FAIL "stands exactly when the projected pairs" "'subset too small' without the subset line" chk finetune "$rec/p20-f13.md" C1
ft shown "$fthost" "$c1t" "$(sub 4 900 100)" > "$rec/p20-f14.md"
t P20-f14 FAIL "carries the registered seed 20261130 and the registered minimum of 1280 pairs" "a lower minimum written into the subset line" chk finetune "$rec/p20-f14.md" C1
ft shown "$fthost" "$c1t" "$(sub 12 2700 1280 7)" > "$rec/p20-f15.md"
t P20-f15 FAIL "carries the registered seed 20261130" "another seed than the registered one" chk finetune "$rec/p20-f15.md" C1
ft shown "$fthost" "$c1t" "$(sub 90 2700)" > "$rec/p20-f16.md"
t P20-f16 FAIL "draws at most the groups there are" "more groups drawn than the TRAIN list holds" chk finetune "$rec/p20-f16.md" C1
ft shown "$fthost" "$c1t" 'training guard: training tenant (documents=40)' > "$rec/p20-f17.md"
t P20-f17 FAIL "needs the line 'training subset:'" "a training tenant without the subset line: the whole TRAIN part was ingested" chk finetune "$rec/p20-f17.md" C1
ft shown "$fthost" "$c1t" 'training subset: seed=20261130 groups=12 of 80 projected pairs=2700' > "$rec/p20-f18.md"
t P20-f18 FAIL "at most one line 'training subset:" "a subset line outside its form" chk finetune "$rec/p20-f18.md" C1
ft shown "$fthost" "$c1t" "$(sub 12 2700)" "$(sub 14 3000)" > "$rec/p20-f19.md"
t P20-f19 FAIL "at most one line 'training subset:" "two subset lines" chk finetune "$rec/p20-f19.md" C1
ft shown "$c1t" "$(sub 4 900)" "$fts" > "$rec/p20-f20.md"
t P20-f20 FAIL "needs the host decision" "'subset too small' without the host line: the subset is drawn after the host decision" chk finetune "$rec/p20-f20.md" C1
ft shown "$fthost" "$c1t" ' Training Subset : seed=20261130 groups=12 of 80' > "$rec/p20-f21.md"
t P20-f21 FAIL "looks like 'training subset:'" "a subset line hidden by indent, case and spacing" chk finetune "$rec/p20-f21.md" C1
ft shown "$fthost" "$c1t" '- headroom confirmation: overturned (re-measured)' > "$rec/p20-f22.md"
t P20-f22 FAIL "looks like 'headroom confirmation:'" "the copied line written as a list item" chk finetune "$rec/p20-f22.md" C1
# the provisional and the formal reading in one record: each key is read alone
{ echo 'headroom: shown (default pool recall at 50 = 0.912)'; echo 'formal headroom: not shown (default pool recall at 50 = 0.975)'; echo "$ovr"; } > "$rec/p20-m1.md"
t P20-t7 PASS "ok one (2 patterns)" "the provisional and the formal headroom line stand side by side, each under its own key" chk one "$rec/p20-m1.md" 'headroom: (shown|not shown) \(default pool recall at 50 = [01]\.[0-9]+\)' 'formal headroom: (shown|not shown) \(default pool recall at 50 = [01]\.[0-9]+\)'
ft shown > "$rec/p20-c1.md"
t P20-t8 PASS "ok copied (1 patterns)" "the fine-tune record copies the provisional line; the formal line is another key" chk copied "$rec/p20-c1.md" "$rec/p20-m1.md" 'headroom: .+'
{ cat "$rec/p20-m1.md"; echo 'formal headroom: shown (default pool recall at 50 = 0.912)'; } > "$rec/p20-m2.md"
t P20-f23 FAIL "with another value than the line the check reads" "two formal headroom lines" chk one "$rec/p20-m2.md" 'formal headroom: not shown \(default pool recall at 50 = [01]\.[0-9]+\)'
{ cat "$rec/p20-m1.md"; echo 'headroom confirmation: confirmed (same export)'; } > "$rec/p20-m3.md"
t P20-f24 FAIL "found 2 line(s): headroom confirmation" "a confirmed and an overturned confirmation line in one in-memory record" chk one "$rec/p20-m3.md" 'headroom confirmation: (confirmed \((same export|re-measured)\)|overturned \(re-measured\)|not made \((owner decision|cap)\))'
# the mode 'provisional'
pv='results: provisional (no reviewer)'
echo 'M2: pending; a reviewer is being sought (2026-11-30)' > "$rec/p20-d1.md"
{ echo 'M2: pending; a reviewer is being sought (2026-11-30)'; echo 'M2: (a) a pharmacist who reads Italian (2026-12-05)'; } > "$rec/p20-d2.md"
ft shown "$pv" > "$rec/p20-p1.md"
t P20-t9 PASS "ok provisional: reviewer pending, line present" "no reviewer yet: the record marks its results as provisional" chk provisional "$rec/p20-p1.md" --decisions "$rec/p20-d1.md"
t P20-t10 PASS "ok provisional: reviewer decided, line present" "the mark stays in a record written before the reviewer was named" chk provisional "$rec/p20-p1.md" --decisions "$rec/p20-d2.md"
t P20-t11 PASS "ok provisional: reviewer decided, line absent" "a record written after the reviewer was named needs no mark" chk provisional "$rec/p20-c1.md" --decisions "$rec/p20-d2.md"
t P20-f25 FAIL "so the record holds the line 'results: provisional (no reviewer)'" "no reviewer yet, and the record does not say that its results are provisional" chk provisional "$rec/p20-c1.md" --decisions "$rec/p20-d1.md"
ft shown "$pv" "$pv" > "$rec/p20-p2.md"
t P20-f26 FAIL "at most one line 'results:'" "the mark twice" chk provisional "$rec/p20-p2.md" --decisions "$rec/p20-d1.md"
ft shown 'results: final' > "$rec/p20-p3.md"
t P20-f27 FAIL "at most one line 'results:'" "another value under the key" chk provisional "$rec/p20-p3.md" --decisions "$rec/p20-d1.md"
ft shown ' Results : provisional (no reviewer)' > "$rec/p20-p4.md"
t P20-f28 FAIL "looks like 'results:'" "the mark hidden by indent, case and spacing" chk provisional "$rec/p20-p4.md" --decisions "$rec/p20-d2.md"
t P20-f29 FAIL "the decisions record holds no 'M2:' line" "a decisions record without the reviewer's line" chk provisional "$rec/p20-p1.md" --decisions "$rec/p20-c1.md"
t P20-f30 FAIL "usage: provisional" "the mode without the decisions record" chk provisional "$rec/p20-p1.md"
c1cell=''

# ---- amendment paragraph 21 (owner decisions D-45 and D-46): the credit allowance of label FT-DATA, who pays a step, ----
# the amount the subset is sized to, the upload rows of an operations log
c1cell="$c1owner"; lic_full "$t1" "$c1" "$b1" "$c1t"; egress "$ft7" "$ft6"
pal='FT-DATA credit allowance approved: $100.00 until 2026-12-03 (2026-11-30)'
pcap='FT-DATA cap approved: $10.00 (2026-11-30)'; pown='FT-DATA owner start: 2026-12-01'
# pst <k> <estimate> <kind> <party> <payer ending> <actual> [<day of the own start>]
pst() { echo "FT-DATA step $1 estimate: \$$2 ($3; $4; items=10; certain; no site change; run=r$1)$5"; echo "FT-DATA step $1 owner start: ${7:-2026-12-01}"; echo "FT-DATA step $1 actual: \$$6$5"; }
pcr=' paid from credit'; pca=' paid in cash'
p21() { echo "$pcap"; echo "$pal"; echo "$pown"; pst 2 40.00 'model call' anthropic "$pcr" 38.10; pst 3 20.00 'model call' anthropic "$pcr" 19.00; pst 5 0.50 'model call' openai "$pca" 0.40; echo 'FT-DATA credit spend: $57.10'; echo 'FT-DATA spend: $0.40'; }
p21 > "$rec/p21-t1.md"
t P21-t1 PASS "ok spend FT-DATA" "two steps paid from credit inside the allowance, one in cash inside the cap, the two spend lines" chk spend "$rec/p21-t1.md" FT-DATA
t P21-t2 PASS "ok step FT-DATA 2=owner 3=owner 5=owner" "the same record read by 'step': each step is the owner's, whoever pays" chk step "$rec/p21-t1.md" FT-DATA 2 3 5 --of 7
{ echo "$pcap"; echo "$pown"; pst 2 4.00 'model call' anthropic '' 3.10; echo 'FT-DATA spend: $3.10'; } > "$rec/p21-t3.md"
t P21-t3 PASS "ok spend FT-DATA" "a record without the allowance: lines without an ending are cash, as before the amendment" chk spend "$rec/p21-t3.md" FT-DATA
{ echo "$pcap"; echo "$pal"; echo "$pown"; echo 'FT-DATA owner start: 2026-12-03'; pst 2 4.00 'model call' anthropic "$pca" 3.10 2026-12-03; echo 'FT-DATA spend: $3.10'; } > "$rec/p21-t4.md"
t P21-t4 PASS "ok spend FT-DATA" "a step started on the day the allowance has ended, paid in cash inside the cap" chk spend "$rec/p21-t4.md" FT-DATA
p21 | sed 's/credit spend: \$57.10/credit spend: $57.00/' > "$rec/p21-f1.md"
t P21-f1 FAIL "paid from credit add up to more than the credit spend line" "the credit spend line below the sum of the steps paid from credit" chk spend "$rec/p21-f1.md" FT-DATA
p21 | grep -v 'credit allowance' > "$rec/p21-f2.md"
t P21-f2 FAIL "'paid from credit' without the line" "steps paid from credit and no allowance line" chk spend "$rec/p21-f2.md" FT-DATA
p21 | sed 's/step 3 actual: \$19.00 paid from credit/step 3 actual: $19.00 paid in cash/' > "$rec/p21-f3.md"
t P21-f3 FAIL "names another payer than the estimate line" "a step estimated on the credit and paid in cash: credit never becomes cash" chk spend "$rec/p21-f3.md" FT-DATA
{ echo "$pcap"; echo "$pal"; echo "$pown"; echo 'FT-DATA owner start: 2026-12-03'; pst 3 20.00 'model call' anthropic "$pcr" 19.00 2026-12-03; echo 'FT-DATA credit spend: $19.00'; echo 'FT-DATA spend: $0.00'; } > "$rec/p21-f4.md"
t P21-f4 FAIL "a step the owner started on 2026-12-03 or later is paid in cash" "a step started on 2026-12-03 and charged to the credit" chk spend "$rec/p21-f4.md" FT-DATA
t P21-f5 FAIL "a step the owner started on 2026-12-03 or later is paid in cash" "the same record read by 'step'" chk step "$rec/p21-f4.md" FT-DATA 3 --of 7
{ echo "$pcap"; echo "$pal"; echo "$pown"; pst 5 0.50 'model call' openai "$pcr" 0.40; echo 'FT-DATA credit spend: $0.40'; echo 'FT-DATA spend: $0.00'; } > "$rec/p21-f6.md"
t P21-f6 FAIL "the credit pays a step of kind 'model call' whose only party is 'anthropic'" "the embeddings of another provider charged to the credit" chk spend "$rec/p21-f6.md" FT-DATA
{ echo "$pcap"; echo "$pal"; echo "$pown"; pst 2 4.00 'model call' anthropic+openai "$pcr" 3.10; echo 'FT-DATA credit spend: $3.10'; echo 'FT-DATA spend: $0.00'; } > "$rec/p21-f7.md"
t P21-f7 FAIL "whose only party is 'anthropic'" "a step with a second party charged to the credit" chk spend "$rec/p21-f7.md" FT-DATA
p21 | sed 's/ paid in cash//' > "$rec/p21-f8.md"
t P21-f8 FAIL "the estimate line and the actual line of a paid step end" "with the allowance on record, a paid step that does not say who pays" chk spend "$rec/p21-f8.md" FT-DATA
{ echo "$pcap"; echo "$pal"; echo "$pown"; pst 2 70.00 'model call' anthropic "$pcr" 38.10; pst 3 40.00 'model call' anthropic "$pcr" 19.00; echo 'FT-DATA credit spend: $57.10'; echo 'FT-DATA spend: $0.00'; } > "$rec/p21-f9.md"
t P21-f9 FAIL "the estimates paid from credit add up to more than the credit allowance" "credit estimates of USD 110.00 against the allowance of USD 100.00" chk spend "$rec/p21-f9.md" FT-DATA
p21 | grep -v 'credit spend' > "$rec/p21-f10.md"
t P21-f10 FAIL "has exactly one line 'FT-DATA credit spend: \$<n>.<nn>'" "actual lines paid from credit and no credit spend line" chk spend "$rec/p21-f10.md" FT-DATA
{ p21; echo 'FT-DATA credit spend: $57.10'; } > "$rec/p21-f11.md"
t P21-f11 FAIL "has exactly one line 'FT-DATA credit spend:" "two credit spend lines" chk spend "$rec/p21-f11.md" FT-DATA
p21 | sed 's/\$100.00 until/$150.00 until/' > "$rec/p21-f12.md"
t P21-f12 FAIL "at most one line of the credit allowance, and it reads" "an allowance line with a higher amount than the registered one" chk spend "$rec/p21-f12.md" FT-DATA
p21 | sed 's/until 2026-12-03/until 2026-12-10/' > "$rec/p21-f13.md"
t P21-f13 FAIL "at most one line of the credit allowance, and it reads" "an allowance line with a later last day" chk spend "$rec/p21-f13.md" FT-DATA
{ echo "$pcap"; echo "$pown"; pst 2 40.00 'model call' anthropic "$pcr" 38.10; echo "$pal"; echo 'FT-DATA credit spend: $38.10'; echo 'FT-DATA spend: $0.00'; } > "$rec/p21-f14.md"
t P21-f14 FAIL "the line of the credit allowance lies above the estimate line" "the allowance line written after the step it pays" chk spend "$rec/p21-f14.md" FT-DATA
{ echo "$pcap"; echo "$pal"; echo "$pown"; pst 2 40.00 'model call' anthropic "$pca" 38.10; echo 'FT-DATA spend: $38.10'; } > "$rec/p21-f15.md"
t P21-f15 FAIL "spend is above the cap" "a step paid in cash above the cash cap: the allowance does not widen the cap" chk spend "$rec/p21-f15.md" FT-DATA
{ echo "$pcap"; echo "$pal"; echo "$pown"; pst 2 40.00 'model call' anthropic "$pca" 38.10; echo 'FT-DATA spend: $9.00'; } > "$rec/p21-f16.md"
t P21-f16 FAIL "add up to more than the spend line" "cash actual lines above the cash spend line" chk spend "$rec/p21-f16.md" FT-DATA
p21 | sed 's/FT-DATA/MEMORY/g' | grep -v 'credit allowance' > "$rec/p21-f17.md"
t P21-f17 FAIL "is registered for the label FT-DATA only" "a payer ending on a step of another label" chk spend "$rec/p21-f17.md" MEMORY
p21 | sed 's/^FT-DATA credit spend: \$57.10/FT-DATA credit spend: $100.01/' > "$rec/p21-f18.md"
t P21-f18 FAIL "credit spend is above the credit allowance" "a credit spend one cent above the allowance" chk spend "$rec/p21-f18.md" FT-DATA
p21 | sed 's/^FT-DATA credit allowance/  - ft-data Credit allowance/' > "$rec/p21-f19.md"
t P21-f19 FAIL "looks like" "the allowance line hidden by indent, bullet and case" chk spend "$rec/p21-f19.md" FT-DATA
# the amount the draw is sized to (G15-3)
lim() { echo "training subset limit: \$$1 (60 percent of cap \$10.00${2:+ + credit \$$2}; ${3:-2026-12-01})"; }
subl() { echo "training subset: seed=20261130 groups=12 of 80 documents=40 chunks=900 local estimate=\$$1 projected pairs=2700 minimum pairs=1280"; }
tg='training guard: training tenant (documents=40)'
ft shown "$fthost" "$c1t" "$pcap" "$pal" "$(lim 66.00 100.00)" "$(subl 65.20)" "$tg" > "$rec/p21-l1.md"
t P21-t5 PASS "ok finetune: the arm runs" "before 2026-12-03: the draw sized to 60 percent of cap and credit together" chk finetune "$rec/p21-l1.md" C1
ft shown "$fthost" "$c1t" "$pcap" "$pal" "$(lim 6.00 '' 2026-12-03)" "$(subl 5.40)" "$tg" > "$rec/p21-l2.md"
t P21-t6 PASS "ok finetune: the arm runs" "from 2026-12-03: the draw sized to 60 percent of the cash cap alone" chk finetune "$rec/p21-l2.md" C1
ft shown "$fthost" "$c1t" "$pcap" "$(lim 6.00 '')" "$(subl 5.40)" "$tg" > "$rec/p21-l3.md"
t P21-t7 PASS "ok finetune: the arm runs" "no allowance line in the record: the cash cap alone" chk finetune "$rec/p21-l3.md" C1
ft shown "$fthost" "$c1t" "$pcap" "$pal" "$(lim 66.00 100.00)" "$(subl 66.01)" "$tg" > "$rec/p21-g1.md"
t P21-f20 FAIL "the local estimate of 'training subset:' is above the amount" "a local estimate one cent above the limit" chk finetune "$rec/p21-g1.md" C1
ft shown "$fthost" "$c1t" "$pcap" "$pal" "$(lim 66.00 100.00 2026-12-03)" "$(subl 65.20)" "$tg" > "$rec/p21-g2.md"
t P21-f21 FAIL "counts the credit of \$100.00 exactly when it is dated before 2026-12-03" "a draw of 2026-12-03 sized with the credit" chk finetune "$rec/p21-g2.md" C1
ft shown "$fthost" "$c1t" "$pcap" "$(lim 66.00 100.00)" "$(subl 65.20)" "$tg" > "$rec/p21-g3.md"
t P21-f22 FAIL "counts the credit of \$100.00 exactly when" "a draw sized with a credit the record holds no allowance line for" chk finetune "$rec/p21-g3.md" C1
ft shown "$fthost" "$c1t" "$pcap" "$pal" "$(lim 6.00 '')" "$(subl 5.40)" "$tg" > "$rec/p21-g4.md"
t P21-f23 FAIL "counts the credit of \$100.00 exactly when" "before 2026-12-03 with the allowance on record, and the line leaves the credit out" chk finetune "$rec/p21-g4.md" C1
ft shown "$fthost" "$c1t" "$pcap" "$pal" "$(lim 70.00 100.00)" "$(subl 65.20)" "$tg" > "$rec/p21-g5.md"
t P21-f24 FAIL "reads 60 percent of the amounts it names" "a limit above 60 percent of the two amounts" chk finetune "$rec/p21-g5.md" C1
ft shown "$fthost" "$c1t" "$pcap" "$pal" "$(subl 5.40)" "$tg" > "$rec/p21-g6.md"
t P21-f25 FAIL "holds the line 'training subset limit:'" "the allowance and a subset line, and no line that says what the draw was sized to" chk finetune "$rec/p21-g6.md" C1
ft shown "$fthost" "$c1t" "$pal" "$(lim 66.00 100.00)" "$(subl 65.20)" "$tg" > "$rec/p21-g7.md"
t P21-f26 FAIL "names as its cap the amount of the last line 'FT-DATA cap approved:' above it" "a limit line without a cap line above it" chk finetune "$rec/p21-g7.md" C1
ft shown "$fthost" "$c1t" "$pcap" "$pal" "$(lim 66.00 100.00)" "$(lim 66.00 100.00)" "$(subl 65.20)" "$tg" > "$rec/p21-g8.md"
t P21-f27 FAIL "at most one line 'training subset limit:" "two limit lines" chk finetune "$rec/p21-g8.md" C1
ft shown "$fthost" "$c1t" "$pcap" "$pal" 'training subset limit: $66.00 (sixty percent)' "$(subl 65.20)" "$tg" > "$rec/p21-g9.md"
t P21-f28 FAIL "at most one line 'training subset limit:" "a limit line outside its form" chk finetune "$rec/p21-g9.md" C1
ft shown "$fthost" "$c1t" "$pcap" "$pal" "$(lim 66.00 100.00)" > "$rec/p21-g10.md"
t P21-f29 FAIL "stands only next to the line 'training subset:'" "a limit line without the subset line" chk finetune "$rec/p21-g10.md" C1
ft shown "$fthost" "$c1t" "$pcap" "$pal" "$(lim 66.00 100.00)" "training subset: seed=20261130 groups=3 of 80 documents=9 chunks=300 local estimate=\$20.00 projected pairs=900 minimum pairs=1280" "$fts" > "$rec/p21-l4.md"
t P21-t8 PASS "ok finetune: subset too small" "the minimum of 1280 pairs holds with the larger limit too" chk finetune "$rec/p21-l4.md" C1
c1cell=''
# the upload rows of an operations log (R0-11, D-46)
uph='| UTC time | Method | Object path | SHA-256 | HTTP status |'; ups='|---|---|---|---|---|'
upr() { echo "| ${4:-2026-11-30T15:41:06Z} | ${3:-POST} | $1 | $2 | ${5:-200} |"; }
upp='eval-artifacts/medical/phase-08.1'
{ echo '# operations log'; echo "$uph"; echo "$ups"; upr "$upp/split-record.v1.json" "$ha"; upr "$upp/golden/golden-v1.jsonl" "$hb"; upr "$upp/golden/golden-v1.jsonl" "$hb" GET; } > "$rec/p21-u1.md"
t P21-t9 PASS "ok uploads rows=2 objects=2" "two uploads under the prefix and a read of one of them" chk uploads "$rec/p21-u1.md"
{ echo "$uph"; echo "$ups"; upr "$upp/a.json" "$ha" POST 2026-11-30T15:41:06Z 409; upr "$upp/a.json" "$ha"; } > "$rec/p21-u2.md"
t P21-t10 PASS "ok uploads rows=2 objects=1" "a refused upload and the upload that succeeded: both rows are on record" chk uploads "$rec/p21-u2.md"
{ echo "$uph"; echo "$ups"; upr "eval-artifacts/medical/other/a.json" "$ha"; } > "$rec/p21-u3.md"
t P21-f30 FAIL "lies outside the prefix 'eval-artifacts/medical/phase-08.1/'" "an upload to another prefix of the bucket" chk uploads "$rec/p21-u3.md"
{ echo "$uph"; echo "$ups"; upr "$upp/../../x.json" "$ha"; } > "$rec/p21-u4.md"
t P21-f31 FAIL "lies outside the prefix" "a path that climbs out of the prefix" chk uploads "$rec/p21-u4.md"
{ echo "$uph"; echo "$ups"; upr "$upp/a.json" "$ha"; upr "$upp/a.json" "$hb" POST 2026-11-30T16:00:00Z; } > "$rec/p21-u5.md"
t P21-f32 FAIL "no existing object is overwritten" "the same object written twice" chk uploads "$rec/p21-u5.md"
{ echo "$uph"; echo "$ups"; upr "$upp/a.json" "$ha" PUT; } > "$rec/p21-u6.md"
t P21-f33 FAIL "an upload is a POST that creates the object" "a PUT, which can replace an object" chk uploads "$rec/p21-u6.md"
{ echo "$uph"; echo "$ups"; upr "$upp/a.json" "$ha" DELETE; } > "$rec/p21-u7.md"
t P21-f34 FAIL "an upload is a POST that creates the object" "a DELETE of an object" chk uploads "$rec/p21-u7.md"
{ echo "$uph"; echo "$ups"; echo "| 2026-11-30T15:41:06Z | POST | $upp/a.json | 200 |"; } > "$rec/p21-u8.md"
t P21-f35 FAIL "malformed upload row" "an upload row without its sha256" chk uploads "$rec/p21-u8.md"
{ echo "$uph"; echo "$ups"; upr "$upp/a.json" "$ha" POST '2026-11-30 15:41'; } > "$rec/p21-u9.md"
t P21-f36 FAIL "malformed upload row" "an upload row without a UTC time in its form" chk uploads "$rec/p21-u9.md"
echo "uploaded with POST to $upp/a.json, status 200" > "$rec/p21-u10.md"
t P21-f37 FAIL "is recorded as a table row" "an upload told in prose and not as a row" chk uploads "$rec/p21-u10.md"
{ echo "$uph"; echo "$ups"; upr "$upp/a.json" "$ha"; } > "$rec/p21-u11.md"
t P21-f38 FAIL "no existing object is overwritten" "the same object in the logs of two plans" chk uploads "$rec/p21-u11.md" "$rec/p21-u2.md"
t P21-f39 FAIL "usage: uploads" "the mode without a log" chk uploads
{ echo "$uph"; echo "$ups"; echo "| 2026-11-30T15:41:06Z | PUT | https://host.invalid/storage/v1/object/eval-artifacts/medical/other/a.json | $ha | 200 |"; } > "$rec/p21-u12.md"
t P21-f40 FAIL "an upload is a POST that creates the object" "a PUT written with the storage URL and not with the bucket path" chk uploads "$rec/p21-u12.md"
{ echo "$uph"; echo "$ups"; echo "| 2026-11-30T15:41:06Z | POST | medical/phase-08.1/a.json | $ha | 200 |"; } > "$rec/p21-u13.md"
t P21-f41 FAIL "lies outside the prefix" "an upload row whose path is written relative to the bucket: not the registered form" chk uploads "$rec/p21-u13.md"
{ echo "$uph"; echo "$ups"; echo "| 2026-11-30T15:41:06Z | DELETE | /eval-artifacts/medical/phase-08.1/a.json | x | 200 |"; } > "$rec/p21-u14.md"
t P21-f42 FAIL "malformed upload row" "a DELETE with a leading slash before the bucket" chk uploads "$rec/p21-u14.md"
c1cell="$c1owner"; lic_full "$t1" "$c1" "$b1" "$c1t"; egress "$ft7" "$ft6"
ft shown "$fthost" "$c1t" "$pcap" "$pal" "$(lim 66.00 100.00 2026-12-02)" "$(subl 65.20)" "$tg" 'FT-DATA owner start: 2026-12-01' > "$rec/p21-g11.md"
t P21-f43 FAIL "is dated after the label's first line 'FT-DATA owner start:'" "a limit line dated after the owner's first start of the label" chk finetune "$rec/p21-g11.md" C1
ft shown "$fthost" "$c1t" "$pcap" "$pal" "$(lim 66.00 100.00 2026-12-01)" "$(subl 65.20)" "$tg" 'FT-DATA owner start: 2026-12-01' > "$rec/p21-l5.md"
t P21-t11 PASS "ok finetune: the arm runs" "the draw on the day of the owner's first start" chk finetune "$rec/p21-l5.md" C1
c1cell=''

# amendment paragraph 34: the create-only upload through a signed upload URL (R0-11, D-46)
sput='PUT (signed, x-upsert false)'; sprobe='signed upload probe: second write to an existing name refused (409)'
{ echo "$sprobe"; echo "$uph"; echo "$ups"; upr "$upp/a.json" "$ha" "$sput"; upr "$upp/b.json" "$hb"; upr "$upp/a.json" "$ha" GET; } > "$rec/p34-u1.md"
t P34-t1 PASS "ok uploads rows=2 objects=2" "a signed create-only PUT below the probe line, beside a POST and a read" chk uploads "$rec/p34-u1.md"
{ echo "$sprobe"; echo "$uph"; echo "$ups"; upr "$upp/a.json" "$ha" "$sput"; upr "$upp/a.json" "$hb" "$sput" 2026-11-30T16:00:00Z 409; } > "$rec/p34-u2.md"
t P34-t2 PASS "ok uploads rows=2 objects=1" "a signed PUT and the refused second write to its name: both rows are on record" chk uploads "$rec/p34-u2.md"
{ echo "$uph"; echo "$ups"; upr "$upp/a.json" "$ha" "$sput"; } > "$rec/p34-u3.md"
t P34-f1 FAIL "needs the line 'signed upload probe: second write to an existing name refused (409)' above it" "a signed PUT in a log without the probe line" chk uploads "$rec/p34-u3.md"
{ echo "$uph"; echo "$ups"; upr "$upp/a.json" "$ha" "$sput"; echo; echo "$sprobe"; } > "$rec/p34-u4.md"
t P34-f2 FAIL "above it in the same log" "the probe line below the row it is to stand above" chk uploads "$rec/p34-u4.md"
{ echo "$sprobe"; echo "$uph"; echo "$ups"; upr "$upp/a.json" "$ha" "$sput"; upr "$upp/a.json" "$hb" "$sput" 2026-11-30T16:00:00Z; } > "$rec/p34-u5.md"
t P34-f3 FAIL "no existing object is overwritten" "the same object written twice by signed PUT" chk uploads "$rec/p34-u5.md"
{ echo "$sprobe"; echo "$uph"; echo "$ups"; upr "$upp/a.json" "$ha" PUT; } > "$rec/p34-u6.md"
t P34-f4 FAIL "an upload is a POST that creates the object" "a bare PUT stays refused, also below the probe line" chk uploads "$rec/p34-u6.md"
{ echo "$sprobe"; echo "$uph"; echo "$ups"; upr "$upp/a.json" "$ha" 'PUT (signed, x-upsert true)'; } > "$rec/p34-u7.md"
t P34-f5 FAIL "an upload is a POST that creates the object" "a signed PUT that may replace an object" chk uploads "$rec/p34-u7.md"
{ echo "$sprobe"; echo "$uph"; echo "$ups"; upr "eval-artifacts/medical/other/a.json" "$ha" "$sput"; } > "$rec/p34-u8.md"
t P34-f6 FAIL "lies outside the prefix" "a signed PUT to another prefix of the bucket" chk uploads "$rec/p34-u8.md"
{ echo "$uph"; echo "$ups"; upr "$upp/a.json" "$ha" "$sput"; } > "$rec/p34-u9.md"
t P34-f7 FAIL "above it in the same log" "the probe line in another log does not serve this one" chk uploads "$rec/p34-u1.md" "$rec/p34-u9.md"
{ echo "probe: $sprobe"; echo "$uph"; echo "$ups"; upr "$upp/a.json" "$ha" "$sput"; } > "$rec/p34-u10.md"
t P34-f8 FAIL "above it in the same log" "the probe line with a label in front: not the registered line" chk uploads "$rec/p34-u10.md"

# ---- amendment paragraph 64: the rebuilt baselines (last line counts below the one marker line) ---------------------
mk='baselines rebuilt: REBASE (amendment paragraph 64)'
pa='baseline ref-a sha256: [a-f0-9]{64}'
pb='baseline ref-b sha256: [a-f0-9]{64}'
printf 'baseline ref-a sha256: %s\nbaseline ref-b sha256: %s\n' "$ha" "$hb" > "$rec/r64-old.md"
{ cat "$rec/r64-old.md"; echo "$mk"; printf 'baseline ref-a sha256: %s\nbaseline ref-b sha256: %s\n' "$hc" "$hv"; } > "$rec/r64-new.md"
printf 'baseline ref-a sha256: %s\nbaseline ref-b sha256: %s\n' "$hc" "$hv" > "$rec/r64-copy-new.md"
{ cat "$rec/r64-old.md"; printf 'baseline ref-a sha256: %s\nbaseline ref-b sha256: %s\n' "$hc" "$hv"; } > "$rec/r64-nomark.md"
{ echo "$mk"; cat "$rec/r64-old.md"; printf 'baseline ref-a sha256: %s\nbaseline ref-b sha256: %s\n' "$hc" "$hv"; } > "$rec/r64-markabove.md"
{ cat "$rec/r64-new.md"; echo "$mk"; printf 'baseline ref-a sha256: %s\n' "$hb"; } > "$rec/r64-three.md"
{ cat "$rec/r64-old.md"; echo "$mk"; echo "$mk"; printf 'baseline ref-a sha256: %s\nbaseline ref-b sha256: %s\n' "$hc" "$hv"; } > "$rec/r64-twomarks.md"
{ cat "$rec/r64-old.md"; echo "- $mk"; printf 'baseline ref-a sha256: %s\nbaseline ref-b sha256: %s\n' "$hc" "$hv"; } > "$rec/r64-badmark.md"
t R64-1 PASS "ok one" "one baseline line of each key, no rebuild: unchanged" chk one "$rec/r64-old.md" "$pa" "$pb"
t R64-2 PASS "ok one" "two lines of each key with the marker between: the lower counts" chk one "$rec/r64-new.md" "$pa" "$pb"
t R64-3 PASS "ok copied" "a copy of the rebuilt line passes" chk copied "$rec/r64-copy-new.md" "$rec/r64-new.md" "$pa" "$pb"
t R64-4 FAIL "the copied line differs from its source" "a copy of the superseded line fails" chk copied "$rec/r64-old.md" "$rec/r64-new.md" "$pa" "$pb"
t R64-5 FAIL "repeats without the one line" "two lines of a key without the marker" chk one "$rec/r64-nomark.md" "$pa"
t R64-6 FAIL "repeats without the one line" "the marker above both lines" chk one "$rec/r64-markabove.md" "$pa"
t R64-7 FAIL "repeats without the one line" "three lines of a key (a second rebuild needs a new paragraph)" chk one "$rec/r64-three.md" "$pa"
t R64-8 FAIL "repeats without the one line" "the marker written twice" chk one "$rec/r64-twomarks.md" "$pa"
t R64-9 FAIL "repeats without the one line" "a marker not written exactly in its form" chk one "$rec/r64-badmark.md" "$pa"
t R64-10 FAIL "repeats without the one line" "copied reads a repeated source without the marker as a failure" chk copied "$rec/r64-copy-new.md" "$rec/r64-nomark.md" "$pa"
{ printf 'golden v1 sha256: %s\n' "$ha"; echo "$mk"; printf 'golden v1 sha256: %s\n' "$hb"; } > "$rec/r64-other.md"
t R64-11 FAIL "found 2 line(s)" "another key repeated around the marker still fails (only the two baseline keys)" chk one "$rec/r64-other.md" 'golden v1 sha256: [a-f0-9]{64}'

# ---- the scratch repository was not harmed, and the phase directory was not touched ---------------------------------
t Z-1 PASS "ok registration" "the scratch registration still passes after every scenario" chk registration "$rec/reg.md"

echo "scenarios: $total, unexpected: $unexpected, scratch directory: $work"
[ "$unexpected" -eq 0 ]
