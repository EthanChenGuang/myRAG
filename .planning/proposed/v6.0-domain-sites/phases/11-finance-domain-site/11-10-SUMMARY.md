---
phase: 11-finance-domain-site
plan: 10
subsystem: phase 11 check helper and registered configs
tags: [gates, helper, revision-3, later-waves, group-g6, configs]
requires: [11-07, 11-09]
provides: [helper reads Revision 3, later-wave step tables and not-run causes, eleven read queries, 51 config files, run route and group G6 commands, VerifyLinesParse over 11-11]
affects: [11-11, 11-24]
key-files:
  modified:
    - .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/checks/phase11_checks.py
    - .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/checks/test_phase11_checks.py
    - .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/checks/README.md
    - .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/configs/README.md
    - .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/configs/site-variables.json
  created:
    - .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/configs/ (23 arm, 23 twin and 5 delta files)
requirements: [SITE-09, DOM-14]
completed: 2026-12-08
---

# Plan 11-10 summary: the helper and configs/ read Revision 3 (the later waves)

The check helper now reads Revision 3 of `11-GATES.md`. It knows the 21 later-wave steps (OS-11-1 to OS-18-4) with their caps, words, route lines and registered not-run readings, and it has the eleven new read queries. `configs/` holds the 46 arm and twin files and the 5 delta files with the registered hashes, plus the new `site-variables.json`. The run route and group G6 are in the helper: 13 new commands, 13 changed. Every helper call of plan 11-11 parses. Plan 11-11 can merge `exec/11-10` before its first task, and plan 11-24 starts from its tip.

No governed run was made. No paid call, no vendor call and no call to the finance project or its deployment. No private file was read or written, and no product path or package file changed.

Branch `exec/11-10`: `origin/main` at `d3c920bb6a0bb248720251ba139dfb1715f7c7d9` plus the dispatcher-authorised merge of `origin/plan/11-later-waves` at `1a3dd69bb0cf01f030928542291dfc8d29c1cac9` (merge commit `d5f70dcfc4caba13da4357c27a82dcb84fe716e2`). `git merge-base --is-ancestor 50ec1f8d… HEAD` passes. Dependencies 11-07 and 11-09 have their SUMMARY on the branch.

| Task | Commit |
|------|--------|
| 1: Revision 3 entries, later-wave tables, read queries, configs and `arm-files` | `3e1011c83` |
| 2: run route and group G6, `VerifyLinesParse`, README | `66807365a` |

TDD: each task's tests were written first and run against the helper as it stood (RED). Task 1 had 72 failures and errors, all from missing tables, commands and flags. Task 2's twelve new commands each exited 2 from the parser at the task-1 tip (`--help`: `invalid choice`). Then the helper was changed until the tests passed. Each task is one commit with its tests, as the plan asks.

## Revision 3 commits named in `GATE_AMENDMENTS`

`git log --format=%H 50ec1f8d..HEAD -- 11-GATES.md` lists five commits. Each maps to `LATER_WAVE_STEPS` (21 ids):

| Commit | Subject |
|--------|---------|
| `f0e18bdb924807f53eeb82988baaa20472373085` (oldest) | docs(11): gates revision 3: integrate later waves G6-G9, decisions 17-29, owner steps O-17 to O-39, index, A-21 |
| `66b9814bdcda2efae65b8b7c9802785541ec8551` | docs(11): WIP: 11-10 split into 11-10 and 11-24 while its planner writes |
| `6017b101bc27e91302ab65b38383aa11d0e5e08c` | docs(11): split helper plan into 11-10 and 11-24; fold stubs 11-19 to 11-23 into index and owner steps |
| `83e5783e0abbad9e2834b0691cd1d8f1baade2a8` | docs(11): plan check (later waves) iteration 2: 0 blockers; W-1 fixed (decisions 19, 27, 29 accept (c)); W-2 split of 11-24 in progress |
| `a2252a33cbf314c5fdaa9a88a89560df6cfe8582` | docs(11): split 11-24 into 11-24 (G7) and 11-25 (G8, G9, parse check); waves recomputed |

Precondition check, done once before the entry was written: `eval/reports/phase-11-live/` on the branch has none of the later-wave records named in Table 2 (`site-ladder.md`, `site-embedding*.md`, `site-settings.md`, `terminology*.md`, `xling.md`, `doc-translation.md`, `site-l-index.md`). The branch has no `eval/golden/private/` directory, so there is no `preflight-OS-1[1-8]-*.txt`. Every one of the five commits therefore counts as Revision 3. The entries for amendments 1 and 2 are unchanged.

## Tests

`python3 -I checks/test_phase11_checks.py` runs 201 tests, all OK.

| Class | Tests | Origin |
|-------|-------|--------|
| `RegisteredNoneForm` | 3 | earlier, unchanged |
| `PlaceholdersStillUnanswered` | 5 | earlier, unchanged |
| `AllowOpenUnchanged` | 3 | earlier, unchanged |
| `OtherBehaviourUnchanged` | 2 | earlier, unchanged |
| `GateAmendmentTwo` | 5 | earlier; one count assertion adjusted (Deviations) |
| `StepOs062Registration` | 8 | earlier; one count assertion adjusted (Deviations) |
| `MachineReadReview` | 12 | earlier, unchanged |
| `MachineReadFreeze` | 8 | earlier, unchanged |
| `ReviewNote` | 5 | earlier, unchanged |
| `VerifyLinesParse` | 4 | replaces plan 11-09's class; keeps its two cases (11-06 and 11-07) and adds the later plans |
| `RevisionThreeEntry` | 5 | task 1 |
| `LaterWaveTables` | 10 | task 1 (`test_not_run_reading_needs_its_cause` has 24 sub-cases, one or more per row of Table 2) |
| `SpendLaterBases` | 5 | task 1 |
| `RegisteredQueries` | 3 | task 1 |
| `ArmFiles` | 8 | task 1 (the 46 hashes are written into the test) |
| `RunCommand` | 39 | task 2 |
| `RunUsage` | 3 | task 2 |
| `Bm25Check` | 6 | task 2 |
| `IndexState` | 9 | task 2 |
| `MigrationState` | 5 | task 2 |
| `ProbeA` | 4 | task 2 |
| `Subset` | 5 | task 2 |
| `RankSource` | 5 | task 2 |
| `TracerParity` | 6 | task 2 |
| `LadderArms` | 6 | task 2 |
| `LadderNotRun` | 4 | task 2 |
| `Logged` | 5 | task 2 |
| `ReadingsG6` | 12 | task 2 |
| `LineEqualsLabel` | 3 | task 2 |
| `ReviewNoteThen` | 3 | task 2 |

`VerifyLinesParse` runs plan 11-11 as follows. Each of its 3 automated verify lines runs under `env -i` with only `PATH` set, and `python3`, `git` and `test` are replaced by recorders. Every branch is explored, with up to six failing calls per run. It found **57 distinct helper calls** (distinct within each line, summed over the lines; `MIN_CALLS` 50). None is refused, and nothing else is called through `python3`. Every back-ticked helper call in plan 11-11's actions parses (`python3 -I "$K" <command>`, a generic mention, names no command and is skipped). Every automated line of plans 11-06, 11-07 and 11-11 passes `bash -n`. Plans 11-06 and 11-07 still give 164 calls.

## What changed in the helper

Task 1 (registration):
- `LATER_WAVE_STEPS` and the five Revision 3 entries of `GATE_AMENDMENTS`, which stays one line. `gates_commit`, `check_pushed` and `preflight_said` are unchanged.
- Tables:
  - `CAP_USD` gains the twelve caps.
  - `STEP_CAPS` gains the later steps. OS-15-1 instead uses `STEP_CAP_BY_DECISION`, keyed on decision 25, and `step_caps()` is now used by `preflight` and `spend`.
  - `CAP_HOME` maps each later cap to its record.
  - `STEP_WORDS` gains nine words.
  - `ANTHROPIC_MODELS` gains OS-15-1 (`claude-sonnet-5-5`) and OS-17-1 (`claude-haiku-5-5`).
  - `STEP_READER_BY_DECISION` and `step_models()` add OS-15-1's reader by decision 25 (`claude-opus-5-5` for (a), `claude-fable-5-2` for (b)).
  - `NOT_ON_ANTHROPIC` gains OS-14-3, OS-18-1 and OS-18-3.
  - `NO_GENERATION` is new (16 steps).
  - `OWNER_ACTS` gains OS-14-3, and `CLEANUP_STEPS` is now `{'OS-14-4'}`.
  - `SESSION_VARIABLES` gains `MYRAG_FIN_TRANSLATION_KEY`.
  - `DECISION_VALUES` is new (decisions 17 to 29).
- Not-run readings:
  - `LATER_NOT_RUN` holds the alternatives per step, and `LATER_CAUSES` holds one cause function per (reading, reason).
  - `NOT_RUN_CAPS` documents the cap rows. `not_run()` routes later-wave steps to `later_not_run()`.
  - The causes read the passed record first, then each cap's or decision's home record, then the README.
  - `auto-step` and `owner-started` accept a reading without a preflight directory. A reading beside a start line or a passed preflight fails.
- `decisions`: an answer to decisions 17 to 29 must start with a value from its set.
- `env-present`: presence only for `MYRAG_FIN_TRANSLATION_KEY`.
- `anthropic-route`: reads the three tables.
- `spend`:
  - `--usage` and `--prices` can be repeated, and `--runs-under` is new.
  - New bases `query_bytes` and `reembed_tokens`, and a rerank `response` recount.
  - `provider_report` accepts the before-and-after form with key label `rag-fin-translation`, a window that covers the step, and one window per step.
  - The reader and cap follow decision 25.
  - A generation line of a `NO_GENERATION` step fails.
- `sql` and `sql-expect`: the eleven queries, `--profile` and `--run`, and `MULTI_ROW_SQL = ('term-layers',)`.
- `env-sh --plus`: adds `V13_FILE_ONLY` and `V13_NEVER`.
- `arm-files`: new.

Task 2 (run route and G6):
- New commands: `run`, `run-usage`, `bm25`, `index-state`, `migration-state`, `probe-a`, `subset`, `rank-source`, `tracer-parity`, `ladder-arms`, `ladder-not-run`, `logged`.
- `readings --rules g6`, with `--per-item` and `--ranks`.
- `line --equals-label`.
- `review-note --then` and `--then-label`/`--then-record`.
- The `build_parser` epilog now names the README.
- The module docstring has one sentence for plan 11-10.
- The helper now has 65 commands. It is still one file, standard library only, read-only and offline.

### The eight `newer-migrations` facts

Each fact was checked with `grep` over `supabase/`.

| File | Fact |
|------|------|
| 1026 | the marker `live-profile-filter` in the source of `hybrid_search_chunks` (1033 re-creates 1026's index, so the index is not 1026's fact; 1035, 1036 and 1043 keep the marker) |
| 1027 | the column `chunking_profiles.retired_at` |
| 1028 | `d.is_current IS NOT TRUE` in the source of `rag_retry_ingestion_job` (the resume branch; 1030 keeps it) |
| 1029 | `invalid_status_transition` in the source of `rag_set_document_fields` |
| 1030 | `document_deleted` in the source of `rag_retry_ingestion_job` |
| 1031 | `statement_timeout=60s` in the settings of `rag_set_document_fields` |
| 1032 | the function `rag_rollout_rebuild_sync_page` |
| 1033 | `fillfactor=50` in the options of `document_chunks` |

## configs/

- 46 arm and twin files: f2r, f3, f4, f5l, f5v, f5vf and f5vd; the twins of f2 and of those six; the sixteen f6 and f7/f7s arms of item 2 and their twins. Each matches the SHA-256 in `drafts/item-1-fragment.md` and `drafts/item-2-fragment.md`. All 46 are also written into `ArmFiles`.
- Five delta files, each matching the plan's hash: `f8b-terms-base` cf150710…, `f8t-terms` 5545e39b…, `f8d-terms-dense` 49915745…, `f8x-terms-dictionary` 5a08b779…, `f9t-doctr` 295ab9c7….
- `site-variables.json` has item 2's ten stage-`11-14` entries and no longer lists `RAG_REGISTRY_TEXTS` under `absent`. Its SHA-256 is `1661ce7ff33a82979a8822c7229784f8e492067ec60e5e8c03d7d6015415826a`, as registered.
- `configs/README.md`:
  - 51 new rows in "Registered now", each with its hash and reader.
  - The new hash of `site-variables.json`.
  - The "Written later" row now names only the arms not registered here.
  - One sentence on `arm-files`.
  - `f0-default.json`, `f2-v2-dense.json` and the scorecard rows are unchanged.
- `arm-files --configs configs` passes: 54 files listed, 23 twins checked.

## What did not change

- No earlier threshold, cap, word, model or reading moved. `test_earlier_registrations_and_thresholds_unchanged` checks the six caps, the five words and the three models, plus `CAP_PART`, `NOT_RUN`, `REJECT_*`, `SPOT_*`, `HALF_FLOORS`, `TOTAL_RANGE`, `NO_ANSWER_SHARE`, `MIN_CELL`, `MIN_REFUSAL`, `AUTO_LIMIT`, `RETRY_FACTOR`, `SIZE_STOP`, `GROUP_FLOOR` and `MIN_TYPE_MISSES`.
- The eight earlier SQL texts are byte-identical, checked by SHA-256 in `RegisteredQueries`.
- No earlier failure of a changed command was dropped.
- Not edited: `11-GATES.md`, `11-OWNER-STEPS.md`, `11-PLAN-INDEX.md`, `11-CONTEXT.md`, the ledgers, the plans and the drafts.
- No product path, package file or private file changed.

## Plan defects reported

None. Every call of plan 11-11 that the helper refused before this plan uses a command or flag registered by the fragments, the ledger or resolutions R-1 to R-18. All of them are now in the parser.

## Deviations

1. **Branch base.** The plan says to start from `origin/plan/11-later-waves`. The dispatcher instead had me start from `origin/main` (d3c920bb) and merge the planning branch (1a3dd69b). Both verify lines contain `git diff --name-only origin/plan/11-later-waves...HEAD`, which on this branch also lists main's 272 changes since the planning branch forked. I ran the same check against the merge commit instead: `git diff --name-only d5f70dcf -- . ':(exclude)'checks ':(exclude)'configs ':(exclude)'11-10-SUMMARY.md` is empty. Every other part of both verify lines ran unchanged and passed.
2. **Two earlier assertions adjusted.** The plan says the ten earlier classes pass unchanged, but two of their assertions counted the very tables this plan must extend. `StepOs062Registration.test_earlier_registrations_and_thresholds_unchanged` asserted `len(CAP_USD) == 6`; it now asserts 18. `GateAmendmentTwo.test_amendment_two_entry_names_os_06_2_and_os_07_1` asserted `len(GATE_AMENDMENTS) == 2`; it now counts the non-Revision-3 entries, which are still 2. Every value check in both tests is unchanged.
3. **Choices where the fragments left a form open** (also listed under "Amendment 4" in `checks/README.md`):
   - The noise lines print four decimals.
   - The fifth no-answer item of the `subset` composition comes from a question language the first four leave out.
   - `ladder-arms` finds the reading-run directory by the rank source.
   - `provider_report` reads `data.usage` and `data.label`.
   - `binding arm: not run (cap)` holds when `embed-arms spend` plus `estimate total OS-13-2` (from the record or `prices-11-13.md`) is above $3.00.
   - The cause `BM25 serving not proven` reads `lexstats check (L): not ready` in the record.
   - The cause `no organisation L` of OS-18-1 reads only the phase outcome line of `site-l-index.md`. The saved `org-counts` answer of L has no registered path yet.
   - A delta run's `arm.json` may be the base reading-run file, or `{"arm": <stem>, "plus": <delta name>}` (R3-07 says "names both" without giving the form).
4. **Owner decisions 17 to 29** are still unanswered. This plan only registers their value sets and reads them by value. No default was chosen for any of them, and no step depended on an answer.

## Gates run

All commands were run under `env -u SUPABASE_SERVICE_ROLE_KEY -u NEXT_PUBLIC_SUPABASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY`:

- Task 1 verify line: passed, with the merge-base adjustment of Deviation 1.
- Task 2 verify line: passed, with the same adjustment (`TASK2-VERIFY-PASS`).
- `python3 -m py_compile` on the helper: OK.
- `python3 -I checks/test_phase11_checks.py`: 201 tests OK. That covers `checks/phase11_checks.py` and its tests, which are the phase11 checks gate.
- `python3 -I phase11_checks.py arm-files --configs configs`: OK.
- `npm ci --ignore-scripts --onnxruntime-node-install-cuda=skip`: OK, lockfile only; needed for the TypeScript gates.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: exit 0, 0 errors.
- `npm run typecheck:new`: exit 0.
- `node scripts/ci/check-rag-boundary.mjs`, `node scripts/check-config.mjs`, `node scripts/ci/check-language-literals.mjs` and `node scripts/ci/check-settings-classification.mjs`: all exit 0.
- Not run: vitest, rag-db, test-rag, workflows and pytest. This plan touches no TypeScript, SQL, workflow, Python package or retrieval path. Only `checks/` and `configs/` changed.

## Open items

- Plan 11-24 adds group G7 (and `first-state` in both modes, `env-names --stage 11-14`, `vercel-state --stage redeployed`, `readings g7/g7b/g7s`) as "Amendment 5". Plan 11-25 adds groups G8 and G9 as "Amendment 6". Their `VerifyLinesParse.LATER_PLANS` extend this class.
- A commit of `11-GATES.md` made after this plan (for example, one that promotes a stub) is outside the Revision 3 entry and needs its own helper change (R3-40).
- The `subset` composition defines the seeded selection order. Plan 11-11's subset builder must use the same order, or `subset` fails it.
- Threat register T-11-91 to T-11-99 and T-11-SC-10: each mitigation is covered by the named tests above. No package was installed beyond `npm ci` from the lockfile, which was used only for the TypeScript gates.
