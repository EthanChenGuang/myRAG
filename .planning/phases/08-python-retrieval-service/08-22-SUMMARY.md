---
phase: 08-python-retrieval-service
plan: 22
subsystem: python-retrieval-service
tags: [pyr-04, stage-4, rank-stages, refusal, tracer, tdd]
status: complete

requires:
  - phase: 08-python-retrieval-service
    provides: "08-21 lexical leg, per-variant search, BM25 ladder; 08-20 POST /v1/retrieve and the --python-retrieval arm; 08-23 runtime switch"
provides:
  - "Contracts: RetrieveRankPlan (rerank record, refusal plan, cells) on RetrieveSearchPayload.rank; RetrieveRankResult on RetrieveResult.rank; CoreStageName adds rerank and refusal"
  - "rag_sidecar/retrieval/refusal.py: decide_refusal, lookup_cell, cell_key, similarity_floor, floor_similarity, translated_floor_count, has_image (js_truthy), gate_language, refusal_detail, refusal_counts"
  - "run_rank in rag_sidecar/retrieval/core.py (exported for the Task 2 vector runner), _check_rank (rank_record_inconsistent, rank_cell_duplicate), record_not_run in stages.py"
  - "rank.ts: resolveRerankStep, similarityFloorInputs, PYTHON_RANK_TS_CODES, pythonRankPlan, the pythonRank consumer in runRankStages; exported GATE_LANGUAGES, hitHasImage, floorSimilarity, translatedFloorCount"
  - "python-core.ts: optional third argument rank, rank reply checks, floor_threshold_key rule, python_runtime counts rank_python / rank_ts_<code>, PythonRetrievalCoreOutput"
affects: [08-22b, 08-22c, 08-24, 08-25, 08-26]

tech-stack:
  added: []
  patterns:
    - "TS resolves, Python executes: the rank plan is built before the call from the same helpers the TS stages use"
    - "a served reply is held to the plan (status, reason, detail, decision counts) and consumed without recomputing"

key-files:
  created:
    - rag-sidecar/src/rag_sidecar/retrieval/refusal.py
    - rag-sidecar/src/rag_sidecar/retrieval/jsnum.py
    - tests/fixtures/python-parity/rank.json
    - tests/rag/v2/python-parity-rank.test.ts
    - rag-sidecar/tests/test_retrieval_rank.py
    - tests/rag/v2/python-core-rank.test.ts
  modified:
    - rag-sidecar/src/rag_sidecar/contracts/retrieve.py
    - rag-sidecar/src/rag_sidecar/contracts/samples.py
    - rag-sidecar/src/rag_sidecar/retrieval/core.py
    - rag-sidecar/src/rag_sidecar/retrieval/models.py
    - rag-sidecar/src/rag_sidecar/retrieval/stages.py
    - rag-sidecar/schemas/RetrieveSearchPayload.schema.json
    - rag-sidecar/schemas/RetrieveResult.schema.json
    - src/lib/rag-eval/contracts.generated.ts
    - tests/fixtures/contracts/samples.json
    - src/lib/rag/v2/stages/rank.ts
    - src/lib/rag/v2/python-core.ts
    - src/lib/rag/v2/pipeline.ts
    - rag-sidecar/tests/test_retrieve_contracts.py
    - tests/rag/v2/python-core-seam.test.ts
    - tests/eval-python-arm.test.ts

key-decisions:
  - "An unavailable step whose provider is local_bm25 is declined as rerank_local (the record contract carries cohere and voyage only); an unavailable step without a model, or with a provider outside cohere and voyage, is declined as rerank_unresolved"
  - "A Python-served rank plan with the degrade control or an identifier filter makes runRankStages throw (fail closed); pythonRankPlan never serves the first and the core refuses the second"
  - "The seam accepts a skipped refusal record (Python's stage timed out) only without counts and detail"

requirements-completed: []  # PYR-04 spans plans 08-20 to 08-26

duration: 95min
completed: null

commits: 4
plan_head_before: 3be13510cdbd11157a79425b94a48ee85905f03b
plan_head_after: 9716c59d729b8a9ee2c8005ad240d2098b2f98a3

actuals:
  tokens: 0  # not measured for a partial plan; the next executor measures the whole plan
  tasks: 2
  commits: 4
---

# Phase 8 Plan 22: Rank stages in Python (refusal) Summary — PARTIAL (Tasks 1a and 1b done; resume at Task 2)

**For an eval request whose rank stages Python can perform, the one `/v1/retrieve` call now writes the rerank record TS resolved and runs the refusal stage (threshold gate, then the similarity floor) after dedupe; TS consumes the decision without recomputing it. The stage-1 spec reads 571 compared / 0 differing on both checks with `rank_python` on all 571 Python traces; the refactored TS rank path is proven unchanged by the default smoke gate and by a TS-only `v2-default-similarity-floor` run against a reference recorded before the refactor (both `paired.all_zero == true`, trace diff empty).**

Stopped after Task 1b on the owner's quota-saving rule (coordinator message): Task 2 was not started.

## Tasks

| Task | Name | Commits | Status |
|------|------|---------|--------|
| 1a | Rank contracts and the Python refusal core | `8a557f36` (RED), `696b03ac` (GREEN) | done |
| 1b | TS plans the rank stages and consumes Python's refusal | `e3d0a200` (RED), `9716c59d` (GREEN) | done |
| 2 | Shared rank vectors, `to_fixed`, the seven refusal pairs | — | **not started; resume here** |

## Decline codes as shipped (for plan 08-24)

`PYTHON_RANK_TS_CODES` in order: `eval_degrade`, `refusal_legacy_rule`, `refusal_stage_disabled`, `subq_coverage`, `rerank_unresolved`, `rerank_local`, `rerank_budget`, `rerank_hosted`. Counts on `python_runtime`: `rank_python` when served, `rank_ts_<code>` when declined, nothing extra when the caller passes no decision (every pre-08-22 seam call).

## Behaviour changes

- Eval seam only (`deps.retrievalCore && profile === 'eval'`): a served request sends `rank`, the reply carries five stage records and `rank`; `runRankStages` records neither rerank nor refusal itself. Chat, embed and voice, strict "information not available", webSearch, `source_images`, `{{context}}` are untouched (no production caller of the seam; the smoke gate is unchanged).
- `python_runtime` is now recorded after the refusal record on a served request (it was after dedupe); `python_runtime` is excluded from every comparison.
- The seam rejects (fail closed, `PythonCoreReplyError`, codes only): `reply.rank:unexpected`, `reply.rank:missing`, `reply.stages:order`, `reply.rank.rerank.status:plan`, `reply.stages.3.status:plan`, `reply.stages.3.detail:unexpected`, `reply.stages.3.counts:unexpected`, `reply.rank.refusal:gate`, `reply.stages.4.counts:decision`, `reply.stages.4.detail:unexpected`, `reply.stages.4.status:unexpected`.

## Accepted differences

1. A `resolveReranker` error is declined before search (`rerank_unresolved`) instead of thrown after it; TS then throws in its own rank stage exactly as before.
2. `resolveReranker` is called twice on a request that reaches it (once by `pythonRankPlan` at the seam call site, once by `runRankStages` after search on a declined request), so a warning it writes (the missing-key warning included) can appear twice for that request. The missing-key warning is de-duplicated per process by `select.ts`, so in practice it appears once.

## TDD evidence (RED, before any source change)

- Task 1a, `pytest tests/test_retrieval_rank.py`: 25 failed, 1 passed, all on assertions, for example `AssertionError: {"error":"invalid_payload"} assert 422 == 200`; `pytest tests/test_retrieve_contracts.py`: 8 failed (`assert 'rank' in {...}`, `assert getattr(payload, "rank", "absent") is None`).
- Task 1b, `npx vitest run tests/eval-python-arm.test.ts -t "rank stages served by Python"`: 6 failed, `AssertionError: expected undefined to be 1 // Object.is equality` (no `rank_python`).

## Gates run

| Gate | Result |
|------|--------|
| Task 1a pytest set (`test_retrieval_rank`, `_core`, `_retrieve_contracts`, `_retrieve_route`, `_boundary`, `_wire`) | 569 passed |
| `npm run gen:schemas` then `git status` | no diff after the last commit |
| `npx vitest run tests/eval-python-arm.test.ts tests/rag/v2/python-core-rank.test.ts tests/rag/v2/python-core-seam.test.ts tests/contracts.test.ts` | 4 files, 899 passed |
| TS rank regression set (`tests/rag/refusal`, `tests/rag/rerank`, rerank-stage, rank-order, rerank-standalone, rank-local-idf, rank-local-stats, identifier-rank, floor-translated, refusal-routing, voice-trace-candidates, subq-coverage) | 27 files, 340 passed |
| `node --import tsx --test tests/rag-db/floor-translated-two-tenant.test.mts` | 4 pass, 0 fail |
| vitest on every test importing `stages/rank` or `python-core` | 11 files, 409 passed |
| Default smoke gate `npm run test-rag -- --out eval/out/p8-22/smoke-task1b --gates-report-only false_refusal_rate` | exit 0, `paired.all_zero == true`, 571 items |
| TS-only `v2-default-similarity-floor` vs reference baseline (`eval/out/p8-22/simfloor-task1b`) | exit 0, `paired.all_zero == true`, 571 items; untimed trace diff empty |
| Stage-1 spec `eval/out/p8-22/stage1` | passed; 571 compared / 0 differing on both checks; 571 Python traces with `rank_python == 1` |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no Phase 1 type errors |
| `check-rag-boundary`, `check-language-literals`, `check-zod-isolation`, `check-config`, `check-settings-classification` | ok |
| Full sidecar pytest (`--extra chunking --extra preflight`; hidden-text extra not installed) | 4035 passed, 13 skipped |

### Similarity-floor reference (Step 1)

Recorded before any TS rank edit, after Task 1a: `eval/out/p8-22/simfloor-ref` (571 items). `rag_eval.baseline record-reports` requires at least three reports, so two more TS-only runs were recorded (`simfloor-ref-2`, `simfloor-ref-3`, also before the edit; their untimed traces equal the first run's), and the baseline is `eval/out/p8-22/simfloor-ref/baseline.json` (3 runs). Paths are resolved from the repository root, not from `eval/`. The harness writes `traces.jsonl` at the run's out root (not under `harness/*/`); the trace-diff jq keys (`item_id`, `refused`, `refusal`, `candidates`, `stage_status`, `stage_counts`) were confirmed against the real trace before the refactor.

## Deviations from Plan

1. **[Rule 3] Reference baseline from three runs** (above): the tool refuses fewer than three reports.
2. **[Rule 1] Refused item**: `en-no-answer-001` is answered on the all-off path, so the describe uses `en-no-answer-003`, the first `no_answer` item of `golden.jsonl` that TS refuses there (named in the test).
3. **Contract test edit**: `test_result_rejects[an unknown stage name]` used `rerank` as the unknown name; with the widened `CoreStageName` it now uses `context`.
4. **Contract docstring**: `RetrieveRankResult`'s docstring names `RetrieveRankPlan`, so the generated Zod file carries the name (gen-zod inlines sub-models; acceptance check `grep -c RetrieveRankPlan contracts.generated.ts` = 1).
5. **Seam paired case through the real worker**: covered by the six end-to-end cases of `tests/eval-python-arm.test.ts` (real worker, both sessions, untimed stages equal) rather than a new case in `python-core-seam.test.ts`; that file's mock of `runPythonRetrievalCore` forwards two arguments, so its pipeline-driven cases keep `{ rpc_calls }` as the plan requires.
6. The floor-key attribute case in `python-core-rank.test.ts` is conditional on the query layer sending `floor_translated` through the fake embedder; the rule itself is exercised end to end by the `translated-floor` pair of Task 2.

## Task 2 (resumed 2026-12-06 under the owner's quota rule; run inline by the parent session, no sub-agent)

Commits: `ea541cc7` test (RED), `2f1780f9` feat (GREEN).

- **Shared vectors** (`tests/fixtures/python-parity/rank.json`, 94 cases, every `expected` recorded by TS with `UPDATE_PARITY_VECTORS=1`):
  - `refusal_gate` 28. It includes threshold-equal (answers) and the previous double `0.012502406394363395` (refuses), the strict mode cell, the fallback to the base cell, bypass, fixture vs live cells by profile, and stale versions.
  - `similarity_floor` 9. It includes floor-equal (refuses) and the next double `0.1622733914623868` (answers), image rescue, and an image exactly at the image floor.
  - `floor_similarity` 9, including `translated_floor_count` over a mixed list. Results are wrapped as `{value}` so a TS `null` is a recorded value, not a missing one.
  - `has_image` 16: the JS truthiness of `image_url`, plus the filename extensions.
  - `rank_stage` 16: 11 served and 5 declined. The declined cases are `legacy_rule`, `local`, `degrade`, `coverage` (with `coverage` input) and `refusal stage disabled`; `hosted` is declined until 08-22c. Each case records the TS plan, the untimed `rerank` and `refusal` stage records, the decision and gate, and the survivor ids.
  - `to_fixed` 16, including the `0.03125` tie, `-0`, `1e21`, `0.1/20` and `5e-324`.
- **RED:** the first TS run failed with 94 "has no expected value". After recording, Python failed 21 cases, all `to_fixed` against the placeholder. Every refusal, floor, image and `rank_stage` vector passed on Task 1a's port; no port bug was found.
- **GREEN:** `jsnum.to_fixed` uses ROUND_HALF_UP on the exact `Decimal` at precision 200. It returns JS ToString at 1e21 and above, `NaN` and `±Infinity` as JS does, maps `-0` to `0`, and raises `ValueError` for digits outside 0..100. A scan test, proven against a planted copy of `core.py`, fails on `round(` or on a fixed-point format spec anywhere under `retrieval/` other than `jsnum.py`. `toRankedHit` is exported from `python-core.ts` for the TS runner.
- **Seven fixture pairs** (scratch specs under `eval/out/p8-22/`, gitignored): `lexical`, `variants`, `bm25`, `local`, `threshold-none`, `cohere-no-key` and `translated-floor` all read `passed` with 0 items differing on both checks.
- **Trace counts on the Python runs:**
  - `threshold-none` and `cohere-no-key`: every item `rank_python`.
  - `translated-floor`: all 565 searched items `rank_python`, and some carry `refusal.floor_translated_candidates`.
  - `lexical` and `bm25`: every item `rank_ts_refusal_legacy_rule`.
  - `local`: every item `rank_ts_rerank_local`.
  - `variants` split, over 571 items: 516 `rank_python`, 49 `rank_ts_subq_coverage`, and 6 with no retrieval.
  - `cohere-no-key` reference: rerank `skipped` and never `ok`.
- Stage-1 spec re-run (`eval/out/p8-22/stage1-task2`): 571 compared and 0 differing on both checks. The default smoke gate (`eval/out/p8-22/smoke`): `paired.all_zero == true`.
- **Task 2 gates:**
  - `tsc` (after typegen): 0 errors. `typecheck:new`, `check-rag-boundary`, `check-config` (294), `check-language-literals`, `check-settings-classification` (242) and `check-zod-isolation` all pass.
  - `gen:schemas`: no diff.
  - vitest on `python-parity-rank`, `python-core-rank`, `python-core-seam` and `eval-python-arm`: 425 passed.
  - `test_retrieval_rank.py`: 122 passed.
  - rag-sidecar pytest, retrieval/rank/boundary subset: 1073 passed, 1 skipped.

### Task 2 deviations
1. **`cohere-no-key` run config.** A comparison spec `env` accepts only `RAG_*` switches, so `COHERE_API_KEY=""` cannot be set there. Without it, the harness's fixture key turns the reference into a real fake-edge rerank call, which fails with 400. The pair therefore uses an uncommitted scratch run config, `eval/out/p8-22/v2-all-off-cohere-no-key.run.json`: `RAG_RERANKER=cohere` plus `COHERE_API_KEY: ""`, an allowed constrained value. No committed run config was edited.
2. **Six items have no retrieval.** In `variants` and `translated-floor`, 6 of 571 items skip retrieval under the query layer: there is no search stage and so no Python call, the same 6 as in 08-21. The plan's `all items` trace assertions were therefore run over the items with a search stage, matching the comparisons' `require_when: ["search"]`. Every searched item carries the expected count.
3. **`rank.json` is built from a generator.** A script in the scratchpad writes the inputs (not committed); the plan does not require it.

## Known Stubs

None.

## Deferred

- Pre-existing ruff findings in `contracts/samples.py` and `retrieval/stages.py` (`UP047`) are untouched.

## Self-Check: PASSED

- FOUND: `rag-sidecar/src/rag_sidecar/retrieval/refusal.py` (`def decide_refusal` 1), `def run_rank` 1 in core.py, `def record_not_run` 1 in stages.py, `RetrieveRankPlan` 1 in contracts.generated.ts, `export function pythonRankPlan` 1 and `PYTHON_RANK_TS_CODES` in rank.ts, `rank_python` in python-core.ts, `pythonRank` 3 times in pipeline.ts
- FOUND commits (ancestors of HEAD): `8a557f36`, `696b03ac`, `e3d0a200`, `9716c59d`
