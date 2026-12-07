---
phase: quick-261206-f2r-label-only-decline-refusal
plan: 01
subsystem: eval
tags: [refusal, scoring, golden, gate, nightly-evidence]
requires: []
provides:
  - "Registered refusal reading label_only_v1 (eval/config/refusal-reading.json, eval/decisions/05.3-refusal-reading-prereg.md)"
  - "rag_eval.refusal_reading: classifier of label-only declines from registry texts"
  - "refusal_reading on EvalReport and Baseline, label_only on ItemResult"
  - "gate, baseline and ship-check handling of mixed readings; nightly evidence label-only counts"
affects: [05.3-55, 05.3-56, 05.3-57, 05.3-58, 05.3-59, release-gate]
actuals:
  tasks: 7
  commits: 13
tech-stack:
  added: []
  patterns: ["registered metric reading pinned by sha256 and named on every report and baseline"]
key-files:
  created:
    - eval/config/refusal-reading.json
    - eval/decisions/05.3-refusal-reading-prereg.md
    - eval/decisions/05.3-refusal-reading.md
    - eval/src/rag_eval/refusal_reading.py
    - eval/tests/test_refusal_reading.py
    - rag-sidecar/tests/test_contract_refusal_reading.py
  modified:
    - rag-sidecar/src/rag_sidecar/contracts/report.py
    - rag-sidecar/src/rag_sidecar/contracts/baseline.py
    - rag-sidecar/schemas/EvalReport.schema.json
    - rag-sidecar/schemas/Baseline.schema.json
    - src/lib/rag-eval/contracts.generated.ts
    - eval/src/rag_eval/matching.py
    - eval/src/rag_eval/metrics.py
    - eval/src/rag_eval/report.py
    - eval/src/rag_eval/runner.py
    - eval/src/rag_eval/gate.py
    - eval/src/rag_eval/baseline.py
    - eval/src/rag_eval/ship_check.py
    - eval/src/rag_eval/nightly_evidence.py
key-decisions:
  - "Owner (F2, 2026-12-06, relayed): all three open points wide: units=every, items=all, bare_label=true"
  - "D-54 answer-rule metrics, adjacent_repurpose_rate included, stay on O-1"
  - "Library default of score_items/build_report stays o1; rag_eval.runner score defaults to the registered reading"
requirements-completed: [EVAL-22, EVAL-25]
---

# Quick 261206-f2r: label-only decline counts as a refusal (reading label_only_v1)

## What was built

Owner decision H-13 (c) / F2 of 2026-12-06 is in force for every report written by `rag_eval.runner score`: an answer made only of registry "not covered" statements (`texts.labels.not_covered` of the item's language), each naming a part in the question's own words (or the bare label), with no citation, is a refusal. With the owner's wide answers it applies to every golden item, so such a reply on an answerable item is a false refusal.

- Registration first: `registration_commit: 4dc1a76bbec8365f2bc9245faec67ccc65995168`, pushed before the Task 2 commit and unchanged since (`git diff --quiet 4dc1a76b -- eval/config/refusal-reading.json eval/decisions/05.3-refusal-reading-prereg.md`).
- OP lines as registered:
  - OP-1: units=every; source=owner; day=2026-12-06; relayed_by=orchestrator
  - OP-2: items=all; source=owner; day=2026-12-06; relayed_by=orchestrator
  - OP-3: bare_label=true; source=owner; day=2026-12-06; relayed_by=orchestrator
- Classifier `eval/src/rag_eval/refusal_reading.py` (L1 to L7, no language literal; everything from the registry), wired into `metrics.score_items` with the question and the conversation user turns as allowed words (never `trace.query`).
- Reports carry `refusal_reading: label_only_v1`, a note with the marker counts, and `label_only` per item; `--refusal-reading o1` and the library defaults reproduce today's output.
- `rag_eval.gate`: mismatch (exit 2) when readings differ and the report has a label-only refused item or the baseline is not o1; otherwise one printed note (also in gate.md). `rag_eval.baseline record` refuses mixed readings and records the reading. `rag_eval.ship_check` refuses mixed readings with `refusal_reading_mismatch` before any item comparison.
- `rag_eval.nightly_evidence`: `label_only_refused` (no-answer and answerable), `label_only_answered`, sentinel compliance denominator = sentinel + label-only refused + answered, false-refusal numerator includes label-only refusals, `refusal_reading` per run, `label_only` on the D-66 outcome, two new Markdown columns.

## Commits

| Task | Commit | Subject |
|---|---|---|
| 1 | 4dc1a76b | docs: pre-register refusal reading label_only_v1 (H-13 (c), F2) |
| 2 | 25c4a2af | feat: report and baseline fields for the refusal reading |
| 3 RED | 76432169 | test: failing tests for the label-only refusal reading |
| 3 GREEN | c5768c01 | feat: score label-only declines as refusals under label_only_v1 |
| 4 RED | 20a3f0f2 | test: failing tests for the runner's refusal reading |
| 4 GREEN | 0a9e34a2 | feat: runner scores under the registered refusal reading |
| 4 note | 261f286c | docs: progress note after Task 4 |
| 5 RED | 7284a115 | test: failing tests for mixed refusal readings |
| 5 GREEN | 97300560 | feat: refuse mixed refusal readings in gate, baseline and ship check |
| 6 RED | a1c50b0a | test: failing tests for label-only counts in the nightly evidence |
| 6 GREEN | 1f14ed7e | feat: count label-only refusals and replies in the nightly evidence |
| 7 | (result record, this SUMMARY) | |

RED failure counts: Task 3: 42 failed (40 AssertionError; 2 failed on a test-builder ValidationError, a one-character gold quote, fixed in GREEN). Task 4: 2 failed (AssertionError). Task 5: 6 failed (5 AssertionError, 1 "DID NOT RAISE"). Task 6: 4 failed (AssertionError).

Mutation guards checked: adding `trace.query` to the question texts makes the `rewritten_query` test fail; dropping the L3 check from shape A makes 18 safety tests fail.

## Result (eval/decisions/05.3-refusal-reading.md)

`moved: none`. Every scratch run marked 0 items `refused` and 0 `answered`; the smoke, ingest and phase52 gates pass with the reading note; the phase 5.2 comparison projection equals the committed file; reading o1 reproduces run 1's report. Phase 5.2.1 (pre-existing, not caused here): `rag_eval.phase_compare --spec eval/config/phase521-comparison.json` exits 10 because run `budget-overflow-v2` fails its noise band on `category:scoped_compound:mrr 0.8750 vs threshold 0.8967`; the same command on base 0c33d0a0 (separate worktree) gives exit 10 and an identical projection, and no report of the run marked a `label_only` item. The committed `eval/reports/phase-05.2.1/comparison.json` (2026-11-29) is also stale in `n` (golden set grew); not regenerated here. `node --import tsx --test tests/rag-db/eval-p52-smoke.test.mts tests/rag-db/eval-nightly-prod-fixture.test.mts`: 7 passed.

## Gates run

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: exit 0
- `npm run typecheck:new`: no Phase 1 type errors
- `npx vitest run` on the nine files of Task 7: 9 files, 797 passed
- `node scripts/ci/check-rag-boundary.mjs`, `scripts/check-config.mjs`, `scripts/ci/check-language-literals.mjs`, `scripts/ci/check-settings-classification.mjs`: all ok
- `uv run --directory eval pytest -q -n auto` (full): 4211 passed
- `uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q` (full): 3517 passed, 17 skipped
- `npm run gen:schemas`: no diff
- Scratch runs 1 to 7 of Task 7 (result record)
- Byte-identity vs base 0c33d0a0: quality-gates.json (sha256 ab173eb1…5b74), noise.json, release-gate.json, release-carry-forward.json, refusal-texts.json, both golden files, both language-packs.json, refusal_text.py

No workflow was dispatched and no paid call was made; no release gate, nightly, hosted DB or production step was run.

## Deviations

- Branch `exec/quick-f2-refusal-reading` (orchestrator setup) instead of the plan's `exec/261206-f2r`; every plan command that names the branch was run against this one.
- Base is 0c33d0a0 (origin/main at execution), not the plan's f9bfe522; the quality-gates hash matched the plan's.
- `RefusalReadingConfig.bare_label` is a StrictBool: a lax bool would read the string "yes" as true and let an invalid registration load.
- Existing `test_collect_counts_per_language_match_the_ceilings` expectations gained the new zero-valued count keys (the plan allows new keys at zero/default); `ItemOutcome.label_only` is omitted when None so existing D-66 records are unchanged.
- The session was paused by the orchestrator after Task 4 and resumed from Task 5.

## Open questions and hand-over to the orchestrator

- OP-1, OP-2, OP-3: all answered by the owner (wide); none stays open. A later change is a new reading id with its own registration.
- `adjacent_repurpose_rate` (strict) and the other D-54 answer-rule metrics stay on O-1 (`_did_not_answer` unchanged; pinned by `test_f2r_adjacent_repurpose_stays_on_o1`); whether they follow the reading is open.
- `rag_eval.sweep chunking` stays on the library default o1 (its report type has no reading field).
- The eight `eval/baselines/fixture-*.json` were not re-recorded; they stay on o1 and the gate prints the reading note (no item of those tiers is marked).
- 05.3-55 Task 3 item (c) is decided (F2). Suggested recorded line: `H-13 (c): count_not_covered=yes; label_only_decline=refusal; refusal_reading=label_only_v1; units=every; items=all; bare_label=true`. `count_not_covered=yes` now means answers that carry the label and are not a registered label-only decline stay answers and are counted separately.
- 05.3-57 registration (`05.3-57-GATES.md`): name the reading in force, the sha256 of `eval/config/refusal-reading.json` (de072e9e…4d63) and registration commit 4dc1a76b; whether that becomes an eleventh fixed line (`REGISTRATION_KEYS`) is the orchestrator's call.
- 05.3-56 truth line and 05.3-58 "D-64 honesty" line: four outcomes instead of three, the sentinel compliance denominator as registered, and the label-only count on answerable items (under `items=all` these are label-only refusals, counted in answerable `label_only_refused`; `label_only_answered` stays 0).
- The carry-forward anchor: `eval/**` changed, so the next release gate is a full run.

## Deferred

- Pre-existing: phase 5.2.1 comparison fails `budget-overflow-v2` scoped_compound mrr on base and here; committed comparison file is stale in `n`. Owner of that report should look.
