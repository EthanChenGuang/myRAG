---
phase: 11-finance-domain-site
plan: 25
subsystem: phase 11 check helper (groups G8 and G9 of Revision 3)
tags: [gates, helper, revision-3, later-waves, group-g8, group-g9, tdd]
status: complete
requires: [11-24]
provides: [helper commands of group G8, helper commands of group G9, readings g8/g9e/g9t with --cells --build-record --runs, VerifyLinesParse over 11-11 to 11-23, stub test]
affects: [11-15, 11-16, 11-17, 11-18]
tech-stack:
  added: []
  patterns: [standard-library helper commands that recompute record lines and print them; tests write the printed lines into the fixture record and run again; code constants read with git show at a recorded ancestor commit]
key-files:
  created:
    - .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/11-25-SUMMARY.md
  modified:
    - .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/checks/phase11_checks.py
    - .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/checks/test_phase11_checks.py
    - .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/checks/README.md
requirements: [SITE-09, DOM-14]
decisions:
  - "Plan 11-25: forms the fragments left open are fixed in the README paragraph Amendment 6 (term and row keys, sets.jsonl languages, machine-read and request lines keyed by anchor_key/term_key, organisations file {R, L, E}, dry-run and import file names, entries summed over a build's applies, estimate rounded up to the cent, projection in MiB rounded up)"
  - "Plan 11-25: a back-ticked action call that elides its arguments with `...` is read as the plan's own verify call with the same command and flags (test-side; the helper is not loosened)"
metrics:
  duration: 3h10m
  completed: 2026-12-08
actuals:
  tasks: 3
  commits: 4
plan_head_before: a6652b8c3a30152ab0ffaa2dd3457d03366f8f5a
plan_head_after: 8245703995bd67ca9ec6e428d539b4495d066183
---

# Phase 11 Plan 25: groups G8 and G9 of Revision 3 in the check helper Summary

The helper now checks groups G8 and G9 of Revision 3. It has thirteen new commands: `terms` (stages `sources` and `build`), `term-read`, `term-can-act`, `term-dry-runs`, `term-layers`, `term-applies`, `term-iso`, `layer-state` (G8), and `translate-shares`, `gate-counts`, `miss-recovery`, `translation-counts` (stages `plan`, `estimate`, `done`), `translation-legs` (G9). `readings` gained `--rules g8`, `g9e` and `g9t` with `--cells`, `--build-record` and `--runs`. Every helper call of plans 11-11 to 11-18 parses (551 calls, none refused), and the five stubs 11-19 to 11-23 hold no task. Plans 11-15 to 11-18 therefore need plans 11-10, 11-24 and 11-25 only.

No governed run was made. There was no paid call, no vendor call and no call to the finance project, any database or a deployment. No private file was read or written, no secret value was read, no migration was added. No product path, package file, `configs/` or `drafts/` file changed.

Branch `exec/11-25`, started from `origin/exec/11-24` at `a6652b8c3a30152ab0ffaa2dd3457d03366f8f5a` (checked before the first change).

| Task | Commit | Files |
|------|--------|-------|
| 1: group G8 commands and `readings --rules g8` | `7d865e299` | `checks/phase11_checks.py`, `checks/test_phase11_checks.py` |
| 2: group G9 commands and `readings --rules g9e\|g9t --cells` | `6714154fa` | `checks/phase11_checks.py`, `checks/test_phase11_checks.py` |
| 3: `VerifyLinesParse` over 11-11 to 11-23, stub test, README | `824570399` | `checks/test_phase11_checks.py`, `checks/README.md` |

## Tests

`python3 -I checks/test_phase11_checks.py` runs 404 tests, all OK: the 273 that stood at the tip of plan 11-24, the 130 of the fifteen new classes, and the new `VerifyLinesParse.test_stub_plans_have_no_task`.

**RED, task 1.** The nine G8 classes were written first and run against the helper of plan 11-24's tip (copied to a scratch directory with the new test file). Result: 86 tests, 96 failures counting sub-tests, 0 errors. Every failure was an assertion after exit 2 from the parser (`invalid choice` for the eight commands, `--rules g8` refused). Two tests passed at RED by their nature: `TermLayers.test_flags_exclude_each_other` (it expects exit 2) and `TermLayers.test_never_prints_an_id` (no output holds an id). A first RED had 47 `AttributeError`s because fixtures called new helper functions (`K.term_key`, `K.is_han`); the fixtures were rewritten with test-local functions before any GREEN, so the recorded RED fails on assertions only.

**RED, task 2.** The six G9 classes were run against the helper at the tip of task 1: 44 tests, 45 failures counting sub-tests, 0 errors, all assertions after exit 2 (`invalid choice` for the five commands, `--rules g9e|g9t` refused). Only `TranslationLegs.test_flags_exclude_each_other` (expects exit 2) passed.

**GREEN.** After the implementation, two G8 fixes (a `rstrip(')')` that cut the reason's own parenthesis; the line form `build file sha256: <file> <hash>`) and one corrected test expectation in G9 (the estimate is rounded up to the cent: $0.05, not $0.04), every new class passes.

| Class | Tests | Named cases |
|-------|-------|-------------|
| `Terms` | 30 | 20 for `--stage build` (one per `Fails on` clause), 10 for `--stage sources` in a fixture repository |
| `TermRead` | 9 | `test_one_verdict_per_kept_drafted_term`, `test_g8_6_rejection_above_ten_percent` |
| `TermCanAct` | 3 | `test_normalised_match_latin_whole_word_han_substring` |
| `TermDryRuns` | 7 | |
| `TermLayers` | 6 | `test_only_l_fails_on_shared_layer_entries`, `test_never_prints_an_id` |
| `TermApplies` | 10 | `test_apply_without_its_dry_run_fails`, `test_merge_before_replace_fails` |
| `TermIso` | 5 | `test_match_in_e_or_r_fails` (a match in E or R, or a stage that is not `ok`) |
| `LayerState` | 5 | |
| `ReadingsG8` | 11 | |
| `TranslateShares` | 7 | `test_constants_read_at_the_named_commit`, `test_commit_not_ancestor_fails` |
| `GateCounts` | 6 | `test_not_exercised_below_30` |
| `MissRecovery` | 5 | |
| `TranslationCounts` | 13 | `test_estimate_above_the_cap_fails`, `test_none_complete` |
| `TranslationLegs` | 6 | `test_none_fails_on_a_translation_leg` |
| `ReadingsG9` | 7 | `test_g9t_target_kept_and_zh_condition`, `test_g9e_upper_bound_report_only`, `test_cells_flag_prints_nine_cells` |
| `VerifyLinesParse` | 5 | the four cases of plans 11-10 and 11-24, plus `test_stub_plans_have_no_task` |
| the other classes of plan 11-24's tip | 269 | unchanged, all pass |

**`VerifyLinesParse` (task 3).** `LATER_PLANS` is plans 11-11 to 11-18 plus every plan of 11-19 to 11-23 that carries `stub: true` (all five today); `MIN_CALLS` is 400. Its first run, before any other change, found no refused automated call and refused three back-ticked action calls (see Deviation 1). Distinct helper calls per automated line, summed per plan:

| Plan | Calls | Back-ticked action calls |
|------|-------|--------------------------|
| 11-11 | 57 | 6 |
| 11-12 | 71 | 4 |
| 11-13 | 68 | 5 |
| 11-14 | 92 | 2 |
| 11-15 | 53 | 7 |
| 11-16 | 68 | 7 |
| 11-17 | 64 | 9 |
| 11-18 | 78 | 5 |
| 11-19 to 11-23 (stubs) | 0 | 0 |
| Total | 551 | 45 |

These equal the counts registered at planning time. Every automated line of plans 11-06, 11-07 and 11-11 to 11-18 passes `bash -n`. No plan of 11-19 to 11-23 has been replaced by a detailed plan yet, so none is left to its own registration plan.

## What changed in the helper

Each new command names its rule in its docstring; none calls a provider, the project or the network.
- `terms --stage sources` (G8-1, G8-5): source lines against decisions 23 and 24, the register rows (`serve`), the file hashes under `src/` and their causes (48 hours between `IATE export asked` and `IATE closed`, the cap lines, `egress E-06`, the anchors file); `anchors kept` at most 1,000; anchors of T-03 and T-08 only; the `TRAIN documents read` and zero lines.
- `terms --stage build` (G8-2 to G8-7): header, rows and bytes, row forms, term shape, duplicates and chains, drafted terms judged `ok`, `sets.jsonl`, `build file sha256` lines; prints and requires the composition lines, the `cannot act` lines of G8-7 (1) (a stale one fails), `Chinese: no admitted source ...`, the `reviewed` lines and `terminology review` (reader by decision 25); `terminology build: not built (no source)` exactly without rows.
- `term-read` (G8-5, G8-6), `term-can-act` (G8-7 (2), normalised match), `term-dry-runs` (G8-8), `term-layers` (G8-8, G8-10; `--expect-empty` / `--only-l` exclusive; prints no id), `term-applies` (G8-10), `term-iso` (G8-11, R added), `layer-state` (G8-8, G8-10, G8-17).
- `translate-shares` (G9-1) and `gate-counts` (G9-3) read the constants only with `git show <commit>:<path>` at the commit of `translate share constant: 0.2, at most 2 targets (<commit>)`, which must be an ancestor of HEAD.
- `miss-recovery` (G9-4), `translation-counts` (G9-7, G9-8; the dry-run and run line formats of `src/lib/rag/ingest/translate/cli.ts`), `translation-legs` (G9-9; legs `dense_tr:<code>` and `lexical_tr:<code>` as `src/lib/rag/v2/translation-legs.ts` names them; `--targets` / `--none` exclusive).
- `readings` (R-9): `g8` in `readings_g8`; `g9e` and `g9t` in the shared reader, with `G9_RULE`, `g9_arm_lines` and `NOT_RUN_ARM_G9T` (`NOT_RUN_ARM` plus `not run (target incomplete)`, for `g9t` only); `--cells`.
- Other edits: the inner `command()` of `build_parser` returns its sub-parser (for the two exclusive groups); a local `dig`; the module docstring and the parser epilog name Amendment 6. The helper has 86 commands, one file, standard library only, read-only and offline.

## What did not change

- Nothing plans 11-10 and 11-24 registered moved: `GATE_AMENDMENTS`, the step tables, the eleven queries, the arm, twin and delta files, the run route and the commands of groups G6 and G7, both modes of `first-state`, `NOT_RUN_ARM`, `RULE_OF`, and every earlier threshold, cap, word, model and reading. `readings --rules g1|g4|g6|g7|g7b|g7s` read as before (the shared reader's new branches act only for `g9e` and `g9t`; `--cells` is off by default).
- Every test class that stood at plan 11-24's tip passes unchanged, except `VerifyLinesParse`, whose constants this plan extends as registered and which gains the stub case.
- Only the three files of `checks/` changed, plus this summary. Not edited: `configs/`, `drafts/`, `11-GATES.md`, `11-OWNER-STEPS.md`, `11-PLAN-INDEX.md`, `11-CONTEXT.md`, the plans and ledgers, `STATE.md`, `ROADMAP.md`, `REQUIREMENTS.md`, the handoffs and `.planning/paused/`.
- No package was installed into the helper or the tests. `npm ci --ignore-scripts` ran (exit 0) only for the repository gates.

## Plan defects reported

None that stops a plan. One wording point of plan 11-16 is reported to the orchestrator, not as a defect: its action steps 4, 12 and task 2 step 4 write `python3 -I "$K" term-can-act ...`, `term-iso ...` and `readings --rules g8 ...` with the arguments elided ("as in the verify"); see Deviation 1.

## Deviations

1. **Elided action calls.** The first run of the extended `VerifyLinesParse` refused three back-ticked action calls of plan 11-16 because `...` stands for their arguments. They name commands and flags that exist; nothing is unregistered, so the rule "stop and report a call whose command or flag nothing registers" does not apply, and loosening the helper (optional arguments) was ruled out. `action_calls` now reads a call whose tokens contain `...` as the first call of the same plan's automated lines that starts with the same command and flags (`elided_call`); without such a call the prefix is parsed alone and would be refused. All 45 action calls then parse. The test methods are unchanged; the change is in the module helper `action_calls`.
2. **Task 1 committed without the G9 code.** The helper was written for both groups at once; for task 1's commit the G9 section, its parser rows, the `g9e`/`g9t` choices, `--cells` and the G9 branches of `readings` were removed, task 1's verify ran on exactly that file (pass), and task 2's commit added them back. Task 2's RED ran against task 1's committed helper.
3. **Verifies run in two shards**, for time only (the full test file takes 9 to 11 minutes). Shard A: `py_compile` and the full `python3 -I "$T"`. Shard B: the rest of each verify line, unchanged. Every shard exited 0 (see Gates run).
4. **Task 3's commit holds two files, not three.** The helper did not change in task 3.
5. **Choices where the fragments left a form open** are in the README under "Amendment 6"; the plans that write the inputs must use them (see Open items).
6. **Dispatcher note honoured.** The `origin/plan/11-later-waves` diff clause of plan 11-10's own verify is a known deviation; this plan's verifies compare with `origin/exec/11-24` as written, and pass.

## Open items

- **Input shapes the plans must match** (README, Amendment 6):
  - plan 11-15: `sets.jsonl` with `build`, `row_key`, `canonical_language`, `variant_languages` (variant order); `anchors.jsonl` with `anchor_key` and `row`; `drafted.jsonl` with `anchor_key`, `term_key`, `language` (and `kept` false for a dropped term); `machine-read.jsonl` with `anchor_key`, `term_key`, `language`, `verdict`, `basis`; request lines with `anchor_key` and `variables` (field name to SHA-256 of the value); the term key is the first 16 hex of the SHA-256 of the normalised term, the row key that of `<canonical cell>|<note cell>`; dry-run pairs `<file stem>.dry-run.request.json|.response.json`, the request carrying `csv`, `layer`, `organization_id`, `dry_run`.
  - plan 11-16: import pairs `<build>.<file>.(dry-run|apply).(request|response).json`, the apply request with `mode` and `expected_version`, the answers with `report` (`applied`, counts, `layer_version_seen`), `layer_version`, `entries_sha256`; the five cold runs under `cold/1` to `cold/5`; results files of rule set `g8` with `rules`, `seed`, `resamples`, `reference`, `sets` and arms `<arm>@<build>` with `kind`, `status`, `run`, and per set `n`, `mean`, `diff` for `recall_at_10` and `mrr`; the dense trace marker `stage_counts.terminology.dense_variants`.
  - plan 11-17: the gate file lines `item_id`, `rules`, `transforms`; the rank file `arm`, `item_id`, `rank`; results files with `reference`, `sets`, and arms with `kind`, `status`, `sets`, optional `report_only`.
  - plan 11-18: results files with `targets` and `complete` per arm; outputs under `out-<step>/`, each ending its run with `exit: <code>`.
  - `PRIV/site/organisations.json` is `{"R": <uuid>, "L": <uuid>, "E": <uuid>}` (plan 11-21 keeps it).
- **Next plans.** Plans 11-15 and 11-17 start from this tip; plans 11-16 and 11-18 merge `exec/11-25` before their first task.
- **Threat register.** T-11-240 to T-11-248 and T-11-SC-25 are covered by the named tests and verify clauses above (T-11-247 by every earlier class passing unchanged and the diff clause against `origin/exec/11-24`; T-11-SC-25 by no package change).

## Gates run

Every command below was run under `env -u SUPABASE_SERVICE_ROLE_KEY -u NEXT_PUBLIC_SUPABASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY`.

- Task 1 `<automated>` verify in two shards: A exit 0 (359 tests OK); B exit 0 (142 tests OK in the named classes, the eight `--help`, `readings --help` offers `g8`, registered-files check and `origin/exec/11-24` diff empty).
- Task 2 `<automated>` verify in two shards: A exit 0 (403 tests OK); B exit 0 (104 tests OK, the five `--help`, `g9t` offered, both file checks empty).
- `VerifyLinesParse`, first run after extending it: 5 tests, 1 failure (the three elided action calls; 551 automated calls, none refused). Second run after `elided_call`: 5 tests OK.
- Task 3 `<automated>` verify in two shards: A exit 0 (404 tests OK); B exit 0 (114 tests OK, `ok arm-files`, `Amendment 6` found, registered-files, diff, product-path and private-file checks empty).
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: exit 0, 0 errors.
- `npm run typecheck:new`: exit 0 (no Phase 1 type errors).
- `node scripts/ci/check-rag-boundary.mjs`: exit 0. `node scripts/check-config.mjs`: exit 0 (309 variables). `node scripts/ci/check-language-literals.mjs`: exit 0. `node scripts/ci/check-settings-classification.mjs`: exit 0 (257 variables).
- Not run: vitest, rag-db, test-rag, pytest and the workflows. This plan touches no TypeScript, SQL, workflow, Python package or retrieval path.

## Self-Check: PASSED

- FOUND: `checks/phase11_checks.py` (`def cmd_translation_legs`), `checks/test_phase11_checks.py` (`class ReadingsG9`, `LATER_PLANS` over 11-11 to 11-18 and the stubs), `checks/README.md` (`Amendment 6`).
- FOUND: commits `7d865e299`, `6714154fa` and `824570399` on `exec/11-25` and on `origin/exec/11-25`.
