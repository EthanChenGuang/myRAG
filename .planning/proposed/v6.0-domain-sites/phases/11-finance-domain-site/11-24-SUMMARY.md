---
phase: 11-finance-domain-site
plan: 24
subsystem: phase 11 check helper (group G7 of Revision 3)
tags: [gates, helper, revision-3, later-waves, group-g7, tdd]
status: complete
requires: [11-10]
provides: [helper commands of group G7, first-state in both modes of R-3, env-names stage 11-14, vercel-state stage redeployed, readings g7/g7b/g7s, VerifyLinesParse over 11-11 to 11-14]
affects: [11-12, 11-13, 11-14, 11-18, 11-25]
tech-stack:
  added: []
  patterns: [standard-library helper commands that recompute record lines and print them; tests write the printed lines into the fixture record and run again]
key-files:
  created:
    - .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/11-24-SUMMARY.md
  modified:
    - .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/checks/phase11_checks.py
    - .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/checks/test_phase11_checks.py
    - .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/checks/README.md
requirements: [SITE-09, DOM-14]
decisions:
  - "Plan 11-24: forms the fragments left open are fixed in the README paragraph Amendment 5 (storage plan file fields, identity hash `<id> <updatedAt>`, translation setting state `rows <n>, enabled <true|false>, targets <codes|none>`, run-to-run by per-item rows, tie broken by `price_per_million`)"
metrics:
  duration: 29m
  completed: 2026-12-08
actuals:
  tokens: 35300
  tasks: 2
  commits: 2
plan_head_before: fbfc6d27864d8de6298e517aa3f0c0b697ed8a71
plan_head_after: 3566a82c0c8f0582d2c3b9ec5fa0abaeca8e29bd
---

# Phase 11 Plan 24: group G7 of Revision 3 in the check helper Summary

The helper now checks group G7 of Revision 3. It has eight new commands: `run-identity`, `registry`, `storage`, `profile-served`, `latency`, `site-candidate`, `smoke` and `first-state` (both modes of R-3). Three commands changed: `env-names` (stage `11-14`, `--candidate-record`, `--allow`), `vercel-state` (stage `redeployed`, `--step`) and `readings` (`g7`, `g7b`, `g7s`, `--ladder-record`, `--ladder-results`). Every helper call of plans 11-11 to 11-14 parses: 288 calls, none refused. Plans 11-12, 11-13 and 11-14 therefore need plans 11-10 and 11-24 only.

No governed run was made. There was no paid call, no vendor call and no call to the finance project or its deployment. No private file was read or written. No product path, package file or `configs/` file changed, and no migration was added.

Branch `exec/11-24`, started from `origin/exec/11-10` at `fbfc6d27864d8de6298e517aa3f0c0b697ed8a71`.

| Task | Commit | Files |
|------|--------|-------|
| 1: group G7 commands, `env-names --stage 11-14`, `vercel-state --stage redeployed`, `readings g7/g7b/g7s` | `5e742e108` | `checks/phase11_checks.py`, `checks/test_phase11_checks.py` |
| 2: `VerifyLinesParse` over 11-11 to 11-14; README | `3566a82c0` | `checks/test_phase11_checks.py`, `checks/README.md` |

## Tests

`python3 -I checks/test_phase11_checks.py` runs 273 tests, all OK: the 201 that stood at the tip of plan 11-10, plus the 72 new ones.

**RED (task 1).** The eleven classes were written first and run against the helper at plan 11-10's tip. Result: 72 tests, 76 failures (sub-tests counted), 0 errors. Every failure was one of two kinds:
- an exit 2 from the parser: `invalid choice` for `run-identity`, `registry`, `storage`, `profile-served`, `latency`, `site-candidate`, `smoke` and `first-state`, for `--stage 11-14`, `redeployed`, `g7`, `g7b` and `g7s`, and the unrecognised `--allow`;
- an assertion on that output.

There was no import error. GREEN came after the implementation, and the new classes passed on their first run.

| Class | Tests | Origin |
|-------|-------|--------|
| `RunIdentity` | 10 | task 1 (`test_max_differ_label_takes_the_larger`, `test_empty_fails_on_search_error`, `test_allow_missing_run_reads_not_measured`, `test_reference_under_picks_the_twin_under_twin_kept` among them) |
| `Registry` | 4 | task 1 |
| `Storage` | 6 | task 1 (`test_projection_with_reserve_for_r_and_l`, `test_written_above_ceiling_fails`) |
| `ProfileServed` | 6 | task 1 |
| `Latency` | 4 | task 1 |
| `SiteCandidate` | 11 | task 1 (`test_bm25_setting_needs_ladder_ready_line`, `test_deployable_no_hosted_reranker`, `test_without_results_reads_not_measured`) |
| `Smoke` | 4 | task 1 |
| `FirstState` | 7 | task 1 (`test_plan_mode_names_and_equals`, `test_request_mode_end_label`, `test_label_twice_fails`, `test_modes_exclude_each_other`, `test_prints_hashes_never_values`) |
| `EnvNamesStage1114` | 6 | task 1 (`test_candidate_lines_only`, `test_stage_1104_still_fails_on_a_1114_name`, `test_allow_owner_key`) |
| `VercelStateRedeployed` | 4 | task 1 |
| `ReadingsG7` | 10 | task 1 (`test_second_reference_by_measured_tenant_and_leader`, `test_g7b_declared_language_only_en_en`, `test_g7s_conditional_arm_needs_its_reading`) |
| `VerifyLinesParse` | 4 | plan 11-10's class. Task 2 changed only its two constants. |
| the other 29 classes of plan 11-10's tip | 197 | unchanged, all pass |

**`VerifyLinesParse` (task 2).** `LATER_PLANS` is now 11-11 to 11-14 and `MIN_CALLS` is 250. It was run once before any further helper change, and that first run passed with no refusal. Distinct helper calls per automated line, summed per plan:

| Plan | Calls | Distinct over the whole plan | Back-ticked action calls |
|------|-------|------------------------------|--------------------------|
| 11-11 | 57 | 46 | 6 |
| 11-12 | 71 | 67 | 4 |
| 11-13 | 68 | 62 | 5 |
| 11-14 | 92 | 81 | 2 |
| Total | 288 | 256 | 17 |

These are the counts registered at planning time. Every automated line of plans 11-06, 11-07 and 11-11 to 11-14 passes `bash -n`. The two `first-state` calls of plan 11-18 were also parsed by hand, in item 4's mode, and both parse. Its `readings --rules g9t --cells` calls are refused, as expected: they belong to group G9, which is plan 11-25's.

## What changed in the helper

Task 1. Each new command names its rule in its docstring.
- `run-identity` (G7-2, G7-5, G7-13). Compares rank lists item by item. A rank list is the first 10 chunk ids: the kept list of a twin run, or the candidate list of any other run. Modes:
  - `--max-differ`, optionally with `--max-differ-label` (the larger of N and that line's count wins);
  - `--all`;
  - `--empty`, which fails on a trace with a candidate or a trace whose search stage reads `error`;
  - `--reference-under`/`--reference-arm`, which picks the twin under `twin-kept`;
  - `--allow-missing-run`.
- `registry` (G7-16): active profile `openai-3-small-1536`, every count 0.
- `storage` (G7-4): ceiling 4,096 MB; 8,192 bytes a row at 1024 dimensions; factor 1.25 from the second profile on; reserve 1,500 MB under `measured tenant: R` and 0 under `L`.
  - It recomputes four lines: `storage projection`, `database size after`, `bytes per vector row` and `vectors written`.
  - A profile written above the ceiling fails. An unwritten profile above the ceiling needs its `not embedded` reading.
- `profile-served` (G7-6, `--kind embedding|binding`): checks the option in `run.json`, a configuration hash that differs from the control's, at least `--min-differ` differing items, `missing` 0, and the `proven` line.
- `latency` (G7-12): nearest-rank p50 and p95, the share at or under the limit, the count of statuses that are not `ok`, `fits` or `does not fit`, and the fixed line.
- `site-candidate` (G7-14): derives the candidate as rule G7-14 orders it:
  - the leader;
  - the BM25-pool arm;
  - for a hosted reranker, latency first, then the cap arms 50 and 25, then the lexical rung or `f2-v2-dense`;
  - `RAG_REGISTRY_TEXTS` only with `G7-13: PASS`, and `VOYAGE_API_KEY` with a Voyage reranker;
  - `bm25` only with the ladder's ready line.
  
  Every name and value must be a stage-`11-14` entry, and the count line must match. `--deployable --no-hosted-reranker` reads decisions 21 and 22.
- `smoke --rule g7-15`: requires the six smoke lines, and recomputes `G7-15` and `answered questions with a source`.
- `first-state` (R-3): two exclusive modes.
  - Deployment variables: `--plan 11-14 --names [--equals]`, with lines `state to restore: <NAME> <sha256> | unreadable <sha256> | absent`.
  - A saved translation setting: `--label --request --response [--end-label]`.
  
  A failing message names the variable or label and a SHA-256, never a value.
- `env-names` (R-11): `--stage 11-14 --candidate-record` accepts exactly the deployable candidate lines. A hosted name counts as deployable only with decision 21 (c), decision 22 `yes` and the opt-out line. `--allow` admits an owner-set secret of stage `11-14` on stage `11-04`. Stages `11-01` and `11-04` behave as before.
- `vercel-state` (R-12): `--stage redeployed --step OS-14-2|OS-14-4` requires every deployment to come from `finance-site-release` at the deploy commit of `REC/site.md`, with a READY production deployment created at or after the owner's minute of the step.
- `readings` (R-9): `--rules g7|g7b|g7s` with `--ladder-record` and `--ladder-results`.
  - Shared checks: sizes, seed, resamples, metric, rank source and per-item means.
  - `g7`: second reference by measured tenant and leader, the G7-7 lines, `G7-9 kept embedding`, `kept arm run-to-run`, `best reranker of the ladder`, G7-10, the registered readings and fixed lines.
  - `g7b`: the G7-11 lines, harm, candidate, `binding run-to-run`, `applicable ["en->en"]`, and no declared-language line for another set.
  - `g7s`: each conditional arm is either run or carries the reading its condition gives, plus the G7-12 lines.
- Other edits: `import math`, one sentence in the module docstring, and the epilog of `build_parser` now names Amendment 5. The helper now has 73 commands, and is still one file, standard library only, read-only and offline.

Task 2: no helper change. `VerifyLinesParse` refused nothing.

README (`checks/README.md`, task 2):
- new section "Embedding and site settings (G7)" with the eight new commands;
- changed rows for `env-names`, `vercel-state` and `readings` (`g7`, `g7b`, `g7s`, `--ladder-record`, `--ladder-results`);
- paragraph "Amendment 5": what this plan registered, resolutions R-3, R-9, R-11 and R-12, the choices made where a form was open, the test classes and counts, `VerifyLinesParse` per plan, the sentence that nothing of plan 11-10 moved, plan 11-25's "Amendment 6", and 73 commands.

## What did not change

- Nothing plan 11-10 registered moved: `GATE_AMENDMENTS`, the step tables, the eleven queries, the arm, twin and delta files, the run-route commands, and every earlier threshold, cap, word, model and reading. `test_earlier_registrations_and_thresholds_unchanged` and `RegisteredQueries` pass unchanged. Every test class that stood at plan 11-10's tip passes unchanged; the one exception is `VerifyLinesParse`, whose two constants this plan extends as registered.
- `env-names --stage 11-01|11-04` and `vercel-state --stage created|linked|released` behave as before. `readings --rules g1|g4|g6` is untouched, and `readings_g6` was not edited.
- No group G8 or G9 command, and none of their flags (`readings --cells`, `--build-record`, `--runs`), was added.
- Only the three files of `checks/` changed, plus this summary. Not edited: `configs/`, `drafts/`, `11-GATES.md`, `11-OWNER-STEPS.md`, `11-PLAN-INDEX.md`, `11-CONTEXT.md`, the plans and ledgers, `STATE.md`, `ROADMAP.md`, `REQUIREMENTS.md`, the handoffs and `.planning/paused/`.
- No package was installed. `node_modules` was already present.

## Plan defects reported

None. No call of plans 11-11 to 11-14 was refused, and none of them calls a G8 or G9 command.

## Deviations

1. **Task 2 verify run in two shards.** This was for time only: shard A took 314 s and shard B 228 s, and as one command it would have neared the 10-minute limit. Shard A was `py_compile` and the full `python3 -I "$T"`. Shard B was the rest of the line, unchanged: the named classes, `arm-files`, the `Amendment 5` grep, the registered-files check, the `origin/exec/11-10` diff, the product-path check and the private-file check. Both exited 0. Task 1's verify line ran as one command and exited 0.
2. **The task 2 commit holds two files, not three.** The helper did not need a change in task 2, so only the tests and the README were committed.
3. **Choices where the fragments left a form open.** These are written in the README under "Amendment 5". The plans that write these inputs must use the same forms (see Open items).
   - The `storage` plan file is a JSON list with the fields `profile`, `dims`, `db_size_request`, `db_size_response`, `vectors_request`, `vectors_response`, and the `*_after_*` pairs when the profile was written.
   - The identity of an unreadable variable is the SHA-256 of `<id> <updatedAt>`. A value counts as readable when it is non-empty and its type is not `sensitive`; with several entries of one name, the Production entry is read.
   - The translation setting state is written `rows <n>, enabled <true|false>, targets <codes|none>`.
   - Run-to-run is counted from the per-item rows, by `top10` when present, else by `hit10` and `rr`, over all DEV items.
   - A tie of kept profiles is broken by `price_per_million` in the results file (missing counts as highest), then by the registered order.
   - `binding harm` is the union of the read sets on which any binding arm is shown worse.
   - The latency share prints three decimals.
   - `g7b` reads the rank source from the results file when neither record carries it.
4. **The test count is above "about fifty"** (72), because each `Fails on` clause has its own test.
5. **Precondition.** The dispatcher had already run plan 11-10's verify lines. Their only failing clause is the `origin/plan/11-later-waves` diff (11-10-SUMMARY, Deviation 1). As instructed, this plan's verifies use `origin/exec/11-10`, and they pass.
6. **Owner decisions 17 to 29** are unanswered. They are read by value only, and no default was chosen.

## Open items

- **Input shapes the plans must match.** These forms are now registered with the helper, so the plans that write the inputs need them:
  - Plan 11-11's `site_score.py` (and `site_score_g7.py` if plan 11-13 adds it) must write:
    - results files with `rules`, `seed`, `resamples`, `metric`, `rank_source`, `reference` (a path whose last part starts with `f2-v2-dense`), `second_reference`, `sets`, `arms`, `pairs` and `ties`;
    - per arm: `name`, `kind`, `status`, `run`, `sets` with `n`, `mean`, `diff` and `diff_base`, plus `applicable` and an optional `price_per_million`;
    - per-item rows with `arm`, `run`, `item_id`, `answerable`, `hit10` and `rr`; a second run's rows sit under a directory ending in `.repeat`.
  - The second reference path ends in `<leader stem>` under R, and in `leader-l/<leader stem>` under L.
  - Plan 11-12's `storage.json` must use the field names above.
  - Plan 11-14's `state to restore` lines must use the identity form above.
  - Plan 11-18's `translation setting of L (first state)` line must use the state form above.
- **Saved connector answers.** The shapes of the Vercel variable list (`key`, `target`, `type`, `value`, `id`, `updatedAt`) and of the deployment list are taken from the documented fields. If the first live answer differs, the fix is a helper commit before that run.
- **Next plans.** Plan 11-25 starts from this tip (`3566a82c0`) and adds groups G8 and G9 as "Amendment 6". It extends `LATER_PLANS` and `MIN_CALLS` to plans 11-15 to 11-23. Plans 11-12 and 11-14 merge `exec/11-24` before their first task. Plan 11-13 has it through `exec/11-12`, and plan 11-18 through `exec/11-25`.
- **Threat register.** T-11-230, T-11-231, T-11-233, T-11-236, T-11-237, T-11-238 and T-11-SC-24 are each covered by the named tests and verify clauses above.

## Gates run

Every command below was run under `env -u SUPABASE_SERVICE_ROLE_KEY -u NEXT_PUBLIC_SUPABASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY`.

- RED run of the eleven new classes at plan 11-10's tip: 72 tests, 76 failures, 0 errors (parser exit 2 and assertions).
- Task 1 `<automated>` verify line, as written in one command: exit 0. It ran 273 tests OK, then 111 tests OK in the named classes plus `RunCommand`. Every `--help` of the eight new commands passed, as did the greps for `--candidate-record`, `redeployed` and `g7s`, the registered-files check and the `origin/exec/11-10` diff.
- `VerifyLinesParse`, first run after extending it (before any helper change): 4 tests OK, 288 calls, none refused.
- Task 2 `<automated>` verify line in two shards (Deviation 1). Shard A: exit 0, 273 tests OK. Shard B: exit 0, 95 tests OK, `ok arm-files`, every file check empty.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: exit 0, 0 errors.
- `npm run typecheck:new`: exit 0 (no Phase 1 type errors).
- `node scripts/ci/check-rag-boundary.mjs`: exit 0.
- `node scripts/check-config.mjs`: exit 0 (309 variables).
- `node scripts/ci/check-language-literals.mjs`: exit 0.
- `node scripts/ci/check-settings-classification.mjs`: exit 0 (257 variables).
- Not run: vitest, rag-db, test-rag, pytest and the workflows. This plan touches no TypeScript, SQL, workflow, Python package or retrieval path.

## Self-Check: PASSED

- FOUND: `checks/phase11_checks.py` (`def cmd_site_candidate`), `checks/test_phase11_checks.py` (`class ReadingsG7`, `LATER_PLANS` with 11-14), `checks/README.md` (`Amendment 5`).
- FOUND: commits `5e742e108` and `3566a82c0` on `exec/11-24` and on `origin/exec/11-24`.
