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
# Needs bash, git, python3, sha256sum.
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
t A9-f2 FAIL "missing or malformed" "the same, indented and capitalised" chk registration "$rec/reg-a9b.md"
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

num_run() { printf '{"label": "%s", "run_id": "%s", "golden_sha256": "%s", "items": %s, "valid": %s}' "$1" "$2" "${4:-$ha}" "${5:-300}" "$3"; }
{ run_line V1 r-v1 yes; echo 'V1 vs REF-A recall_at_10: shown better'; echo 'V1 vs REF-B recall_at_10: no difference shown'; run_line L0 r-l0 no; echo 'L0 invalid: incomplete run'; echo 'L1: not run (egress decision)'; } > "$rec/arms09.md"
t B4-t1 PASS "ok arm V1 L0 L1" "valid with readings, invalid with its line, not run with its reason" chk arm "$rec/arms09.md" V1 L0 L1
printf '{"runs": [%s, %s]}\n' "$(num_run V1 r-v1 true)" "$(num_run L0 r-l0 false)" > "$rec/arms09.json"
t B4-t2 PASS "ok runs ran=2 of 3" "the number file holds the two runs of the record" chk runs "$rec/arms09.md" "$rec/arms09.json" V1 L0 L1
{ run_line V1 r-v1 yes; echo 'V1 vs REF-A recall_at_10: shown better'; echo 'V1 vs REF-B recall_at_10: no difference shown'; run_line L0 r-l0 no; echo 'L1: not run (egress decision)'; } > "$rec/arms09-f1.md"
t B4-f1 FAIL "valid=no without its line" "an arm with valid=no and no reading or outcome" chk arm "$rec/arms09-f1.md" V1 L0 L1
printf '{"runs": [%s]}\n' "$(num_run V1 r-v1 true)" > "$rec/arms09-f2.json"
t B4-f2 FAIL "does not equal the run line" "the number file lacks a run of the record" chk runs "$rec/arms09.md" "$rec/arms09-f2.json" V1 L0 L1
printf '{"runs": [%s, %s]}\n' "$(num_run V1 r-v1 true)" "$(num_run L0 r-l0 true)" > "$rec/arms09-f3.json"
t B4-f3 FAIL "does not equal the run line" "the number file calls an invalid run valid" chk runs "$rec/arms09.md" "$rec/arms09-f3.json" V1 L0 L1
echo '{"runs": "three"}' > "$rec/arms09-f4.json"
t B4-f4 FAIL "no array 'runs'" "the number file's runs is a string" chk runs "$rec/arms09.md" "$rec/arms09-f4.json" V1 L0 L1
printf '{"runs": [%s, %s, %s]}\n' "$(num_run V1 r-v1 true)" "$(num_run L0 r-l0 false)" "$(num_run L7 r-l7 true)" > "$rec/arms09-f5.json"
t B4-f5 FAIL "labels that were not listed" "the number file holds a run the record does not" chk runs "$rec/arms09.md" "$rec/arms09-f5.json" V1 L0 L1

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
  printf '%s run-to-run: %s\n%s spread: recall_at_5=0.000 recall_at_10=%s mrr=0.000 correct_refusal_rate=0.000 false_refusal_rate=0.000\n%s items differing between runs: %s of 300\n%s stability: %s\n' "$1" "$2" "$1" "$3" "$1" "$4" "$1" "$5"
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

# selection (C9, C10): the tracer record, one record with the other arms, the plan 13 record and its number file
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
  echo 'V9: not run (precondition)'; echo 'L9: not run (precondition)'
  echo 'V0 selection: not kept (rule 1)'; echo 'V1 selection: kept'; echo 'V2C selection: not kept (not run)'; echo 'V2 selection: not kept (invalid)'
  echo 'V3 selection: kept'; echo 'V4 selection: not kept (not run)'; echo 'V5 selection: not kept (rule 1)'; echo 'V9 selection: not kept (not run)'
  echo 'L0 selection: not kept (rule 1)'; echo 'L1 selection: kept'; echo 'L2C selection: not kept (not run)'; echo 'L2 selection: not kept (rule 2)'
  echo 'L3 selection: not kept (rule 3)'; echo 'L4 selection: not kept (not run)'; echo 'L5 selection: not kept (rule 1)'; echo 'L9 selection: not kept (not run)'
  echo "REF-B stability at selection: ${3:-stable}"
  echo "candidate if E1 confirmed: $1"; echo "candidate if E1 pending: $2"
}
row() { printf '{"label": "%s", "kept": %s%s}' "$1" "$2" "${3:+, $3}"; }
nums() { printf '"recall_at_10": %s, "mean_diff_recall_at_10": %s, "p50_ms": %s, "p95_ms": %s, "components": %s' "$1" "$2" "$3" "$4" "$5"; }
sel_json() { # numbers of V1, V3, L1
  printf '{"selection": [%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s]}\n' \
    "$(row V0 false)" "$(row V1 true "$1")" "$(row V2C false)" "$(row V2 false)" "$(row V3 true "$2")" "$(row V4 false)" "$(row V5 false)" "$(row V9 false)" \
    "$(row L0 false)" "$(row L1 true "$3")" "$(row L2C false)" "$(row L2 false)" "$(row L3 false)" "$(row L4 false)" "$(row L5 false)" "$(row L9 false)"
}
n_v1="$(nums 0.80 0.05 600 1500 1)"; n_v3="$(nums 0.83 0.08 700 1600 1)"; n_l1="$(nums 0.82 0.07 400 900 1)"
sel_record L1 L1 > "$rec/13.md"
sel_json "$n_v1" "$n_v3" "$n_l1" > "$rec/13.json"
t C9-t1 PASS "confirmed=L1 pending=L1" "three kept arms; the tied L arm is the candidate" chk selection "$rec/13.md" "$rec/13.json" "$rec/07.md" "$rec/arms.md"
sel_record V3 L1 > "$rec/13-f1.md"
t C9-f1 FAIL "not the arm the selection order gives" "the best V arm named although an L arm is tied with it" chk selection "$rec/13-f1.md" "$rec/13.json" "$rec/07.md" "$rec/arms.md"
sel_record L2 L2 > "$rec/13-f2.md"
t C9-f2 FAIL "not the arm the selection order gives" "an arm that is not kept named as candidate" chk selection "$rec/13-f2.md" "$rec/13.json" "$rec/07.md" "$rec/arms.md"
swap "$rec/13.md" "$rec/13-f3.md" 's/^V2 selection: not kept (invalid)/V2 selection: kept/'
swap "$rec/13.json" "$rec/13-f3.json" 's/{"label": "V2", "kept": false}/{"label": "V2", "kept": true, '"$n_v3"'}/'
t C9-f3 FAIL "does not fit its run or not-run line" "an arm kept whose run reads valid=no" chk selection "$rec/13-f3.md" "$rec/13-f3.json" "$rec/07.md" "$rec/arms.md"
swap "$rec/13.md" "$rec/13-f4.md" 's/^V4 selection: not kept (not run)/V4 selection: kept/'
swap "$rec/13.json" "$rec/13-f4.json" 's/{"label": "V4", "kept": false}/{"label": "V4", "kept": true, '"$n_v3"'}/'
t C9-f4 FAIL "does not fit its run or not-run line" "an arm kept that never ran" chk selection "$rec/13-f4.md" "$rec/13-f4.json" "$rec/07.md" "$rec/arms.md"
grep -v '^L3 selection' "$rec/13.md" > "$rec/13-f5.md"
t C9-f5 FAIL "L3 selection line" "an arm without its selection line" chk selection "$rec/13-f5.md" "$rec/13.json" "$rec/07.md" "$rec/arms.md"
swap "$rec/13.md" "$rec/13-f6.md" 's/^V5 selection: not kept (rule 1)/V5 selection: kept/'
swap "$rec/13.json" "$rec/13-f6.json" 's/{"label": "V5", "kept": false}/{"label": "V5", "kept": true, '"$n_v1"'}/'
t C9-f6 FAIL "kept without the reading 'shown better'" "an arm kept whose reading against REF-B is not 'shown better'" chk selection "$rec/13-f6.md" "$rec/13-f6.json" "$rec/07.md" "$rec/arms.md"
t C9-f7 FAIL "exactly one of the given records" "the tracer record not given" chk selection "$rec/13.md" "$rec/13.json" "$rec/arms.md"
sel_json "$n_v1" "$n_v3" "$(nums 0.82 0.07 400 2400 1)" > "$rec/13-f8.json"
t C9-f8 FAIL "outside the text-chat latency budgets" "an arm kept with a p95 above the budget" chk selection "$rec/13.md" "$rec/13-f8.json" "$rec/07.md" "$rec/arms.md"
sel_record L1 L1 'unstable (minimum gain 0.030)' > "$rec/13-u.md"
t W3-t3 PASS "confirmed=L1" "REF-B unstable: every kept arm gains more than 3 times the spread" chk selection "$rec/13-u.md" "$rec/13.json" "$rec/07-u.md" "$rec/arms.md"
t W3-f5 FAIL "'REF-B stability at selection:' line does not follow" "REF-B unstable on the tracer record, 'stable' at selection" chk selection "$rec/13.md" "$rec/13.json" "$rec/07-u.md" "$rec/arms.md"
sel_json "$(nums 0.80 0.02 600 1500 1)" "$n_v3" "$n_l1" > "$rec/13-u-f.json"
t W3-f6 FAIL "not above 3 times REF-B's spread" "REF-B unstable: an arm kept with a gain below the minimum" chk selection "$rec/13-u.md" "$rec/13-u-f.json" "$rec/07-u.md" "$rec/arms.md"
swap "$rec/13.md" "$rec/13-f9.md" 's/^candidate if E1 confirmed: L1$/candidate if E1 confirmed: L1 (see table)/'
t C10-f1 FAIL "candidate if E1 confirmed" "a candidate line with text after the label" chk selection "$rec/13-f9.md" "$rec/13.json" "$rec/07.md" "$rec/arms.md"
swap "$rec/13.json" "$rec/13-f10.json" 's/, {"label": "V9", "kept": false}//'
t C10-f2 FAIL "each of the sixteen arm labels once" "a selection table with fifteen rows" chk selection "$rec/13.md" "$rec/13-f10.json" "$rec/07.md" "$rec/arms.md"
t C10-f3 FAIL "found 0 line" "the same line through a whole-line pattern" chk one "$rec/13-f9.md" 'candidate if E1 confirmed: (none|[VL][0-9]C?)'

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
num18() { # verdict, exit code, passed, target_delta, reads...
  local reads; reads="$(printf '%s, ' "${@:5}")"
  printf '{"read": true, "verdict": "%s", "reads": [%s], "ship_check": {"vs_ref_b": {"exit_code": %s, "passed": %s, "target_delta": %s}}}\n' "$1" "${reads%, }" "$2" "$3" "$4"
}
n_k1=("$(num_run CAND.K1 r-ck1 true "$hc" 120)" "$(num_run REF-B.K1 r-bk1 true "$hc" 120)" "$(num_run REF-A.K1 r-ak1 true "$hc" 120)")
n_k2=("$(num_run CAND.K2 r-ck2 true "$hb" 80)" "$(num_run REF-B.K2 r-bk2 true "$hb" 80)" "$(num_run REF-A.K2 r-ak2 true "$hb" 80)")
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
t C4-f1 FAIL "verdict is not what the rule lines give" "'better' next to 'K2: fail'" chk verdict "$rec/18-k2-f1.md" "$rec/18-k2.json" "$rec/07.md"
swap "$rec/18-k2.md" "$rec/18-k2-f2.md" 's/^K2: pass$/K2: not applicable (no fit)/'
t C4-f2 FAIL "go together" "'K2: not applicable' although the benchmark reads ran" chk verdict "$rec/18-k2-f2.md" "$rec/18-k2.json" "$rec/07.md"
{ read18; k1; run_line CAND.K2 r-ck2 yes "$hb" 80; echo 'REF-B.K2: not run (cap)'; run_line REF-A.K2 r-ak2 yes "$hb" 80; rules18 'exit 0' pass pass "$na" pass pass pass pass pass pass; echo 'scorecard verdict: better'; } > "$rec/18-k2-f3.md"
t C4-f3 FAIL "'K2: fail (not read)' holds exactly when" "'K2: pass' although REF-B's benchmark read did not run" chk verdict "$rec/18-k2-f3.md" "$rec/18-k2.json" "$rec/07.md"

ledger "${l_k1[@]}"
swap "$rec/18.md" "$rec/18-f1.md" 's/^S-4: pass$/S-4: fail (false answers 0.09)/'
t C4-f4 FAIL "verdict is not what the rule lines give" "'better' next to 'S-4: fail'" chk verdict "$rec/18-f1.md" "$rec/18.json" "$rec/07.md"
swap "$rec/18.md" "$rec/18-f2.md" 's/^S-2: pass$/S-2: fail/'
t C4-f5 FAIL "go together" "'S-2: fail' next to a ship check that exited 0" chk verdict "$rec/18-f2.md" "$rec/18.json" "$rec/07.md"
num18 better 1 false 0.06 "${n_k1[@]}" > "$rec/18-f3.json"
t C4-f6 FAIL "is not the result in the number file" "the record says exit 0, the number file exit 1" chk verdict "$rec/18.md" "$rec/18-f3.json" "$rec/07.md"
{ read18; k1; k2_none; rules18 'exit 1' pass 'fail (target_not_improved)' "$na" pass pass pass pass "$nofit" pass; echo 'scorecard verdict: no_gain'; } > "$rec/18-ng-f.md"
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
{ read18; k1 no; echo 'CAND.K1 invalid: incomplete run'; k2_none; rules18 'not run (invalid read)' pass fail "$na" 'fail (no answers)' 'fail (not read)' 'fail (not read)' pass "$nofit" 'fail (not read)'; echo 'scorecard verdict: no_gain'; echo 'failing rules: R0-7, S-2, S-3, S-4, S-5, K3'; } > "$rec/18-inv.md"
num18 no_gain 1 false 0.0 "$(num_run CAND.K1 r-ck1 false "$hc" 120)" "${n_k1[1]}" "${n_k1[2]}" > "$rec/18-inv.json"
t C3-t2 PASS "ok verdict no_gain" "an invalid K1 read: no ship check, no_gain, R0-7 first" chk verdict "$rec/18-inv.md" "$rec/18-inv.json" "$rec/07.md"

# plan 19 (C16)
echo "verdict file sha256: $hv" > "$rec/16.md"
version_line="scorecard version in force: gates $(printf '%s' "$gh" | cut -c1-12) real-set $(printf '%s' "$hv" | cut -c1-12) verdict better"
{ echo "$version_line"; echo 'proposed settings: candidate values'; echo 'RAG_EVAL_ENDPOINT_ENABLED=false'; echo 'decision record drafted'; echo 'settings decided: candidate values (2026-12-20)'; echo 'owner decision recorded: 2026-12-20'; } > "$rec/19.md"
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
{ echo 'proposed settings: general configuration (reference (b) values)'; echo 'settings decided: reference (b) values (2026-12-20)'; echo 'owner decision recorded: 2026-12-20'; } > "$rec/19-b.md"
t C16-t3 PASS "decided=reference (b) values" "no_gain: reference (b) values with the hosted reranker's row allowed" chk settings "$rec/19-b.md" "$rec/18-ng.md"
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
mcap='MEMORY cap approved: $6.00 (2026-12-01)'
{ est LIVE-02 1 0.00 read supabase+vercel 14 certain read-only inventory; echo 'documents ready: 790'; act LIVE-02 1 0.00; echo 'inventory recorded'; } > "$rec/st-read.md"
t ST-t1 PASS "ok step LIVE-02 1=auto" "a free read under a live label: estimate, result lines, actual" chk step "$rec/st-read.md" LIVE-02 1 --of 1 --before 'documents ready: .+' 'inventory recorded'
{ echo "$mcap"; est MEMORY 1 0.00 read supabase 2 certain read-only export; echo 'export: chunks=30789'; act MEMORY 1 0.00; est MEMORY 2 1.67 'model call' deepinfra+voyage 30789 certain 'no site change' h1; echo 'H1 pool recall recorded'; act MEMORY 2 1.61; echo 'MEMORY spend: $1.61'; } > "$rec/st-paid.md"
t ST-t2 PASS "ok step MEMORY 2=auto" "a paid step under USD 3.00, certain, no site change, the cap above it" chk step "$rec/st-paid.md" MEMORY 2 --of 2 --before 'H1 pool recall recorded'
t ST-t3 PASS "ok step MEMORY 1=auto 2=auto" "two steps of one label listed in one call, no pattern" chk step "$rec/st-paid.md" MEMORY 1 2 --of 2
printf '%s\n' "$mcap" > "$rec/st-dec.md"
t ST-t4 PASS "ok step MEMORY 2=auto" "the cap line of a paid automatic step is the decisions record's" chk step "$rec/st-paid.md" MEMORY 2 --of 2 --decisions "$rec/st-dec.md"
t ST-t5 PASS "ok spend MEMORY" "the actual lines add up to the spend line" chk spend "$rec/st-paid.md" MEMORY
{ echo "$mcap"; est MEMORY 1 4.20 'model call' openrouter 20350 certain 'no site change' h2; echo 'MEMORY owner start: 2026-12-02'; echo 'H2 recorded'; act MEMORY 1 3.90; echo 'MEMORY spend: $3.90'; } > "$rec/st-owner.md"
t ST-t6 PASS "ok step MEMORY 1=owner" "an estimate of USD 3.00 or more, started by the owner" chk step "$rec/st-owner.md" MEMORY 1 --of 1 --before 'H2 recorded'
swap "$rec/st-owner.md" "$rec/st-unc.md" 's/\$4\.20 (model call; openrouter; items=20350; certain/$0.40 (model call; openrouter; items=20350; uncertain/'
t ST-t7 PASS "ok step MEMORY 1=owner" "an uncertain estimate, started by the owner" chk step "$rec/st-unc.md" MEMORY 1 --of 1 --before 'H2 recorded'
{ echo 'STRUCT cap approved: $8.00 (2026-12-01)'; est STRUCT 1 0.00 deploy vercel 1 certain 'site change' v2c-deploy; echo 'STRUCT owner start: 2026-12-03'; echo 'deployment state: V2C'; act STRUCT 1 0.00; } > "$rec/st-site.md"
t ST-t8 PASS "ok step STRUCT 1=owner" "a step that changes the site, started by the owner although it costs nothing" chk step "$rec/st-site.md" STRUCT 1 --of 1 --before 'deployment state: .+'
{ echo "$mcap"; est MEMORY 1 1.40 'model call' voyage 30789 certain 'no site change' h1; act MEMORY 1 1.38; est MEMORY 2 1.50 'model call' deepinfra 30789 certain 'no site change' h1; act MEMORY 2 1.44; } > "$rec/st-run.md"
t ST-t9 PASS "ok step MEMORY 1=auto 2=auto" "two steps of one run that add up to less than USD 3.00" chk step "$rec/st-run.md" MEMORY 1 2 --of 2
{ echo "$mcap"; est MEMORY 1 2.40 'model call' voyage 30789 certain 'no site change' h1; act MEMORY 1 3.10; echo 'MEMORY step 1 over the limit: reported to the owner (2026-12-02)'; } > "$rec/st-over.md"
t ST-t10 PASS "ok step MEMORY 1=auto" "an actual of USD 3.00 or more with its report line" chk step "$rec/st-over.md" MEMORY 1 --of 1

grep -v '^MEMORY owner start' "$rec/st-owner.md" | sed 's/\$4\.20/$3.00/' > "$rec/st-f1.md"
t ST-f1 FAIL "add up to \$3.00 or more" "an automatic step estimated at exactly USD 3.00" chk step "$rec/st-f1.md" MEMORY 1 --of 1 --before 'H2 recorded'
grep -v '^MEMORY owner start' "$rec/st-unc.md" > "$rec/st-f2.md"
t ST-f2 FAIL "the estimate is uncertain" "an automatic step with an uncertain estimate" chk step "$rec/st-f2.md" MEMORY 1 --of 1 --before 'H2 recorded'
grep -v '^STRUCT owner start' "$rec/st-site.md" > "$rec/st-f3.md"
t ST-f3 FAIL "is started by the owner" "a redeploy with no owner start line" chk step "$rec/st-f3.md" STRUCT 1 --of 1 --before 'deployment state: .+'
swap "$rec/st-f3.md" "$rec/st-f3b.md" 's/certain; site change/certain; no site change/'
t ST-f3b FAIL "changes the site" "a redeploy declared as leaving the site unchanged" chk step "$rec/st-f3b.md" STRUCT 1 --of 1
{ echo "$mcap"; est MEMORY 1 0.20 'model call' openrouter 400 certain 'site change' h3; echo 'H3 recorded'; act MEMORY 1 0.20; } > "$rec/st-f3c.md"
t ST-f3c FAIL "the step changes the site" "a cheap step declared as changing the site, with no owner start line" chk step "$rec/st-f3c.md" MEMORY 1 --of 1 --before 'H3 recorded'
grep -v 'step 2 actual' "$rec/st-paid.md" > "$rec/st-f4.md"
t ST-f4 FAIL "no actual line" "an automatic step without its actual line" chk step "$rec/st-f4.md" MEMORY 2 --of 2 --before 'H1 pool recall recorded'
{ echo "$mcap"; echo 'H1 pool recall recorded'; est MEMORY 1 1.67 'model call' deepinfra+voyage 30789 certain 'no site change' h1; act MEMORY 1 1.61; } > "$rec/st-f5.md"
t ST-f5 FAIL "lies above the estimate line" "the estimate written below the line that reports the step" chk step "$rec/st-f5.md" MEMORY 1 --of 1 --before 'H1 pool recall recorded'
swap "$rec/st-run.md" "$rec/st-f6.md" 's/\$1\.50/$1.60/'
t ST-f6 FAIL "the estimates of run 'h1' add up to \$3.00 or more" "one run split into two steps, each under USD 3.00, USD 3.00 together" chk step "$rec/st-f6.md" MEMORY 1 2 --of 2
swap "$rec/st-f6.md" "$rec/st-lim.md" 's/items=30789; certain; no site change; run=h1)$/items=30789; certain; no site change; run=h1b)/; 1,3 s/run=h1b/run=h1/'
t ST-lim PASS "ok step MEMORY 1=auto 2=auto" "LIMIT of the check: the same split under two run names is not added; the plan fixes the run names" chk step "$rec/st-lim.md" MEMORY 1 2 --of 2
{ echo 'QUERY cap approved: $3.00 (2026-12-01)'; est QUERY 1 0.40 runner voyage 476 certain 'no site change' v1; run_line V1 r-v1 yes; act QUERY 1 0.38; } > "$rec/st-f7.md"
t ST-f7 FAIL "a step of kind 'runner' is started by the owner" "a run of the runner declared automatic" chk step "$rec/st-f7.md" QUERY 1 --of 1
{ est LIVE-16 1 0.30 'model call' openrouter 20 certain 'no site change' sample; act LIVE-16 1 0.30; } > "$rec/st-f8.md"
t ST-f8 FAIL "a paid step needs an experiment label" "a paid automatic step under a live label" chk step "$rec/st-f8.md" LIVE-16 1 --of 1
grep -v 'cap approved' "$rec/st-paid.md" > "$rec/st-f9.md"
t ST-f9 FAIL "no cap line lies above the estimate line" "a paid automatic step with no cap line" chk step "$rec/st-f9.md" MEMORY 2 --of 2
grep -v 'over the limit' "$rec/st-over.md" > "$rec/st-f10.md"
t ST-f10 FAIL "without its line" "an actual of USD 3.00 or more with no report line" chk step "$rec/st-f10.md" MEMORY 1 --of 1
{ cat "$rec/st-over.md"; est MEMORY 2 0.50 'model call' voyage 500 certain 'no site change' h4; act MEMORY 2 0.45; } > "$rec/st-f11.md"
t ST-f11 FAIL "an earlier automatic step of the label ran over the limit" "an automatic step after a step of the label ran over the limit" chk step "$rec/st-f11.md" MEMORY 2 --of 2
t ST-f12 FAIL "a step numbered above 1" "a step line the plan did not register" chk step "$rec/st-paid.md" MEMORY 1 --of 1
{ cat "$rec/st-read.md"; est LIVE-02 1 0.00 read supabase 3 certain read-only inventory; } > "$rec/st-f13.md"
t ST-f13 FAIL "two 'estimate' lines" "two estimate lines for one step" chk step "$rec/st-f13.md" LIVE-02 1 --of 1
swap "$rec/st-read.md" "$rec/st-f14.md" '1 s/\$0\.00/$0.10/'
t ST-f14 FAIL "a read-only step is a free read" "a read-only step with a cost in its estimate" chk step "$rec/st-f14.md" LIVE-02 1 --of 1
swap "$rec/st-paid.md" "$rec/st-f15.md" 's/^MEMORY step 1 actual: \$0\.00/MEMORY step 1 actual: $0.05/'
t ST-f15 FAIL "a read-only step with a cost" "a read-only step whose actual is not zero" chk step "$rec/st-f15.md" MEMORY 1 --of 2
swap "$rec/st-paid.md" "$rec/st-f16.md" 's/^MEMORY spend: \$1\.61/MEMORY spend: $1.60/'
t ST-f16 FAIL "add up to more than the spend line" "actual lines that add up to more than the spend line" chk spend "$rec/st-f16.md" MEMORY
swap "$rec/st-paid.md" "$rec/st-f17.md" 's/(model call; /(batch job; /'
t ST-f17 FAIL "unregistered command kind" "a command kind the rule does not register" chk step "$rec/st-f17.md" MEMORY 2 --of 2
swap "$rec/st-paid.md" "$rec/st-f18.md" 's/; run=h1)/)/'
t ST-f18 FAIL "malformed estimate line" "an estimate line that names no run" chk step "$rec/st-f18.md" MEMORY 2 --of 2
swap "$rec/st-paid.md" "$rec/st-f18b.md" 's/\$1\.67 (/$1.7 (/'
t ST-f18b FAIL "malformed estimate line" "an estimate that is not a plain decimal with two places" chk step "$rec/st-f18b.md" MEMORY 2 --of 2
{ echo "$mcap"; est MEMORY 1 4.20 'model call' openrouter 20350 certain 'no site change' h2; echo 'H2 recorded'; echo 'MEMORY owner start: 2026-12-02'; act MEMORY 1 3.90; } > "$rec/st-f19.md"
t ST-f19 FAIL "lies above the owner start line" "a step of USD 3.00 or more whose result line lies above the owner start" chk step "$rec/st-f19.md" MEMORY 1 --of 1 --before 'H2 recorded'
{ echo "$mcap"; est MEMORY 1 4.20 'model call' openrouter 20350 certain 'no site change' h2; act MEMORY 1 3.90; echo 'MEMORY owner start: 2026-12-02'; } > "$rec/st-f19b.md"
t ST-f19b FAIL "the step's actual line lies above the owner start line" "the owner start written after the step ran" chk step "$rec/st-f19b.md" MEMORY 1 --of 1
{ echo "$mcap"; act MEMORY 1 1.61; est MEMORY 1 1.67 'model call' voyage 30789 certain 'no site change' h1; } > "$rec/st-f20.md"
t ST-f20 FAIL "the actual line lies above the estimate line" "the actual written before the estimate" chk step "$rec/st-f20.md" MEMORY 1 --of 1
t ST-f21 FAIL "no estimate line" "a listed step with no line at all" chk step "$rec/st-read.md" LIVE-02 1 2 --of 2
t ST-f22 FAIL "usage" "no --of" chk step "$rec/st-read.md" LIVE-02 1
printf 'MEMORY cap approved: $5.00 (2026-12-01)\n' > "$rec/st-dec2.md"
t ST-f23 FAIL "not a copy of the decisions record's cap line" "a paid automatic step whose cap is not the decisions record's" chk step "$rec/st-paid.md" MEMORY 2 --of 2 --decisions "$rec/st-dec2.md"
{ cat "$rec/st-paid.md"; echo 'MEMORY step 2 over the limit: reported to the owner (2026-12-02)'; } > "$rec/st-f24.md"
t ST-f24 FAIL "without an actual of \$3.00 or more" "a report line next to an actual under the limit" chk step "$rec/st-f24.md" MEMORY 2 --of 2
{ echo "$mcap"; echo 'MEMORY spend: $1.61'; est MEMORY 1 1.67 'model call' voyage 30789 certain 'no site change' h1; act MEMORY 1 1.61; } > "$rec/st-f25.md"
t ST-f25 FAIL "the spend line lies above the estimate line" "the spend line written before the step's estimate" chk step "$rec/st-f25.md" MEMORY 1 --of 1
{ echo "$mcap"; echo 'MEMORY step 1 actual: $0.10'; echo 'MEMORY spend: $0.10'; } > "$rec/st-f26.md"
{ grep -v "^MEMORY spend" "$rec/st-owner.md"; est MEMORY 2 0.50 'model call' voyage 500 certain 'no site change' h4; act MEMORY 2 0.45; } > "$rec/st-t11.md"
t ST-t11 PASS "ok step MEMORY 2=auto" "a cheap step after an owner-started step that cost more than USD 3.00" chk step "$rec/st-t11.md" MEMORY 2 --of 2
{ cat "$rec/st-paid.md"; est MEMORY 3 0.00 read usage 1 certain read-only usage-read; act MEMORY 3 0.00; } > "$rec/st-t12.md"
t ST-t12 PASS "ok step MEMORY 3=auto" "a free read written below the label's spend line" chk step "$rec/st-t12.md" MEMORY 3 --of 3
t ST-t13 PASS "ok step MEMORY 1=auto" "a free step with --decisions: the cap line is the decisions record's" chk step "$rec/st-paid.md" MEMORY 1 --of 2 --decisions "$rec/st-dec.md"
t ST-f27 FAIL "not a copy of the decisions record's cap line" "a free step with --decisions and a cap that is not the decisions record's" chk step "$rec/st-paid.md" MEMORY 1 --of 2 --decisions "$rec/st-dec2.md"
grep -v 'cap approved' "$rec/st-paid.md" | grep -v 'step 2' > "$rec/st-f28.md"
t ST-f28 FAIL "not a copy of the decisions record's cap line" "a free step with --decisions in a record that holds no cap line" chk step "$rec/st-f28.md" MEMORY 1 --of 1 --decisions "$rec/st-dec.md"
t ST-f26 FAIL "without the step's estimate line" "an actual line with no estimate line (spend)" chk spend "$rec/st-f26.md" MEMORY

# ---- the scratch repository was not harmed, and the phase directory was not touched ---------------------------------
t Z-1 PASS "ok registration" "the scratch registration still passes after every scenario" chk registration "$rec/reg.md"

echo "scenarios: $total, unexpected: $unexpected, scratch directory: $work"
[ "$unexpected" -eq 0 ]
