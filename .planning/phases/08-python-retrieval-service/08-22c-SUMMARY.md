---
phase: 08-python-retrieval-service
plan: 22c
subsystem: python-retrieval-service
tags: [pyr-04, stage-4, rerank, hosted-rerank, tdd]
status: complete

requires:
  - phase: 08-python-retrieval-service
    provides: "08-22 rank plan and run_rank; 08-22b rerank.py, rerank_client.py, SidecarSettings rerank fields, the owner's rerank-client-module answer"
provides:
  - "Contracts: RetrieveRerankCall (action call), RetrieveRankPlan.rerank as a discriminated union, RetrieveRerankOutcome scores/order/spans/usage, RetrieveRerankSpan, RetrieveRankResult.unserved (rerank and refusal now optional)"
  - "run_core(request, client, rerank=None): a call action runs the hosted rerank stage through RerankClients; a provider that is not ready returns rank.unserved after dedupe"
  - "RetrieveRpcClients.rerank() (closed by aclose); build_retrieve_router(..., rerank_factory=...); main.py wires retrieve_clients.rerank"
  - "rank.ts: pythonRankPlan builds the call action (rerank_hosted removed from PYTHON_RANK_TS_CODES); rerankUsageCounts exported; runRankStages consumes an ok call reply"
  - "python-core.ts: stage_overrides narrowed to the rank keys; call reply checks (order recomputed with sortedByScore); usage merged into the rerank counts; rank_ts_<unserved>"
  - "Harness: pythonWorkerRerankEnv, the rerankEnv worker option (run-eval passes it after the session env is applied), FakeEdgeOptions.recordRerankBodies"
affects: [08-24, 08-25, 08-26, 08-29]

key-files:
  modified:
    - rag-sidecar/src/rag_sidecar/contracts/retrieve.py
    - rag-sidecar/src/rag_sidecar/contracts/samples.py
    - rag-sidecar/src/rag_sidecar/retrieval/core.py
    - rag-sidecar/src/rag_sidecar/retrieval/models.py
    - rag-sidecar/src/rag_sidecar/retrieval/router.py
    - rag-sidecar/src/rag_sidecar/main.py
    - src/lib/rag/v2/stages/rank.ts
    - src/lib/rag/v2/python-core.ts
    - eval/harness/python-retrieval.mts
    - eval/harness/run-eval.mts
    - eval/harness/fake-edge.mts
    - tests/fixtures/python-parity/rank.json

key-decisions:
  - "MAX_RERANK_QUERY_CHARS = 65536: the chat and embed routes bound no query below it (the eval run route bounds it at 4000)"
  - "The default RetrieveSearchPayload sample keeps a record action (the 08-22 schema tests pin it); the call action is covered by Python contract tests, the vectors and the seam tests"

completed: 2026-12-07
---

# 08-22c Summary: Python serves hosted rerank on the eval seam

Run inline (orchestrator quota-save mode: no sub-agents). Commits: RED `4264f01b`, GREEN `ac4a6a01`, on `exec/08-python-retrieval` from `12b96bcc`.

## Precondition (owner answer, 08-22b Task 3)

The line in `08-CONTEXT.md`, verbatim:

> - **2026-12-06, 08-22b Task 3 (typed in the executor session):** 「1a；2 可以；3 接受」. This answers the three questions shown in this session: (1) a = `rerank-client-module`; (2) the sidecar may send query and candidate text to Cohere/Voyage; (3) the four accepted differences are accepted (no redirect following, usage entries over 64 or keys over 256 chars not carried, a non-finite score or usage fails the Python stage, a `resolveReranker` error declined before search). Decision: rerank-client-module (owner)

The precondition grep prints 1, and `retrieval/rerank_client.py` exists.

## Task 5: Python serves hosted rerank end to end (TDD)

### RED `4264f01b`
The commit holds the contracts (declarations only), the tests, the eleven new `rank_stage` call cases, and inert placeholders so that every failure is an assertion:
- The core refuses a call action with `rank_call_unsupported`.
- `rerank_factory` and the `rerank` parameter are accepted and ignored.
- `pythonWorkerRerankEnv` returns `{}`.

The call cases were recorded by the TS runner on the RED code, where the decision was still `rerank_hosted`. Every earlier recorded `expected` was unchanged, checked case by case.

Failure lines:
- Python, `test_retrieval_rank.py`: 23 failed, 199 passed.
  - 12 of them: `AssertionError: {"error":"unsupported_argument","code":"rank_call_unsupported"}`.
  - The 11 vector cases: `AssertionError: a call case must be served by Python`.
- TS, `python-core-rank.test.ts`: 13 failed.
  - `AssertionError: expected 'ts' to be 'python'`.
  - `expected [ 'eval_degrade', …(7) ] to not include 'rerank_hosted'`.
  - The seam test failed because the seam still refused `stage_overrides`.
- `eval-python-arm.test.ts`, the 08-22c describes: 8 failed.
  - `AssertionError: expected 500 to be 200`: the seam refused `stage_overrides`.
  - `expected {} to deeply equal { …(2) }`.
  - The run-eval pin test.

### GREEN `ac4a6a01`
- **Python `core.py`:**
  - Before any call, `run_core` reads `rerank.status(provider)`; no `RerankClients` counts as `rerank_unconfigured`. If the provider is not ready, search, fuse and dedupe run, and the reply is `rank: {unserved}` with three stages.
  - Otherwise the call runs as `run_stage("rerank", timeout_ms, ..., on_fail="skip")`. With zero hits, empty scores come back and no call is made. Otherwise the steps are: `rerank_text`, the Cohere or Voyage body, `post`, then any non-2xx status, parse error or completion error raises inside the stage.
  - On success the stage records `{rerank_input, capped_from}` and the plan detail. Then come `ordered_indexes`, the gate state (descriptor, `ok`, reranked candidates with `gate_language`), and the refusal stage on the hits in rerank order.
  - Usage is carried only within 64 entries and 256-character keys.
  - A skipped call gives the gate its descriptor, status `skipped`, and the hits in dedupe order.
- **Router and `main.py`:**
  - `RetrieveRpcClients.rerank()` builds the clients lazily from settings, and `aclose` closes them.
  - `build_retrieve_router(..., rerank_factory=None)`.
  - `main.py` passes `rerank_factory=retrieve_clients.rerank`. The eval worker is `main.create_app`, so it uses the same path.
- **TS `rank.ts`:**
  - `pythonRankPlan` turns a hosted `run` step into a call action. Provider and model come from the resolved reranker. The query is `queryPlan.standalone` under the layer, else `input.query`, with no spelling strip. `want_spans` comes from `v2ProfileSettings(...).compression` and `timeout_ms` from the rerank base spec. The detail is `auto:<provider>` or `<id>:<model>`.
  - `cells` are the loaded threshold cells whose key starts with `<provider>|<model>|<queryLanguage>|`; there are none when the language is null.
  - `rerankUsageCounts` is exported and used in `runRerankStage`.
  - `servedRerank` builds `scoreByChunk` from the reply's order and scores, with spans and prefix lengths (from `rerankText`) only when the plan asked for spans.
  - `PythonRankResult` is now the served shape: rerank and refusal are present.
- **TS `python-core.ts`:**
  - `stage_overrides` is refused unless every defined key of `retrievalOverrides` is `reranker`, `rerankModel` or `rerankTier`.
  - Call reply checks:
    - An `ok` reply needs scores and order of the fused-hit count. The order must be a permutation equal to `sortedByScore` of the scores. Spans are allowed only when asked. The record must carry the success detail and counts of exactly `rerank_input,capped_from`.
    - A `skipped` reply carries no scores, order, spans or usage. Its reason is `failed` or `timeout`, with no detail and no counts.
    - `unserved` is valid only for a call, only with three stages, and only without rerank or refusal.
  - `usage_<key>` is merged into the rerank record, then `sanitizeStageCounts`. An unserved reply counts `rank_ts_<code>` and returns no `pythonRank`, so TS runs `runRankStages` itself.
- **Harness:**
  - `pythonWorkerRerankEnv(source)` passes the four names when they are non-empty after trim.
  - `startPythonRetrievalWorker({ rerankEnv })` filters them again before the worker's own variables.
  - `run-eval.mts` passes `pythonWorkerRerankEnv(process.env)` at the worker start, after `applyFixtureProcessEnv`. A unit test pins this.
  - `fake-edge.mts` has the option `recordRerankBodies`, threaded through `prepareInProcessEval`. It stores the raw body string on the `/v2/rerank` and `/v1/rerank` `FakeEdgeCall`.

### Re-recorded `rank_stage` cases
- **`declined_hosted`** (from 08-22 Task 2): only `expected.decision` changed, from `{kind: ts, code: rerank_hosted}` to the call plan. Its stages, refusal and survivors are unchanged. The Python runner replays it as a transport failure, because the case has no scripted reply and TS recorded it with no fetch. Both sides read `skipped/failed`.
- **The eleven new call cases:** only `decision` changed between the RED and GREEN recordings.
- Every other recorded `expected` is untouched; this was verified case by case against `HEAD`.

The call cases:
- Cohere with a calibrated cell that answers (via `auto`) and one that refuses.
- Voyage.
- Spans under `RAG_CONTEXT_COMPRESSION=true`.
- Ties.
- Float usage, including a key with a space.
- Zero hits (no vendor call on either side).
- Exactly `rerank_input_cap` (75) hits.
- Vendor 503.
- A malformed body.
- A 400 ms delay against `RAG_STAGE_TIMEOUTS=rerank=50` (skipped, `timeout`).

Python asserts that its request body equals the recorded TS body string.

### Gates
- **Python verify set:** `test_retrieval_rank`, `test_retrieve_contracts`, `test_retrieve_route`, `test_retrieval_core`, `test_retrieval_boundary`, `test_retrieval_wire`, plus `test_boot` and `test_health`: 818 passed.
- **Full rag-sidecar suite** in 3 shards, `--extra chunking --extra preflight` (without `hidden-text`, as 08-20 and 08-21 did): 1407 + 987 + 1868 = 4262 passed, 13 skipped.
- **`npm run gen:schemas`:** no diff.
- **vitest:**
  - `eval-python-arm`, `python-parity-rank`, `python-core-rank`, `python-core-seam`, `contracts`, `python-runtime-client`: 1106 passed.
  - The TS rank path (`tests/rag/refusal`, `tests/rag/rerank`, `rerank-stage`, `rank-order`, `rerank-standalone`, `rank-local-idf`, `rank-local-stats`, `refusal-routing`): 310 passed.
  - The other importers of the changed modules (`lexical-score-consumers`, `floor-translated`, `identifier-rank`, `python-parity-fusion`, `eval-python-transforms`): 99 passed.
- **node test:** `fake-edge-keep-alive` and `in-process-eval-lifecycle`: 4 pass.
- **Eleven scratch pairs** (`eval/out/p8-22/<pair>-final`): every pair `passed`, with 571 compared and 0 differing on both `equal_runs` and `equal_retrieval`.

  | Pair | `rank_*` split on the Python run |
  |------|------|
  | hosted-cohere | 571 `rank_python` (reference rerank `ok`) |
  | hosted-cohere-no-cells | 571 `rank_python` |
  | hosted-voyage | 571 `rank_python` (reference rerank `ok`) |
  | hosted-cohere-spans | 571 `rank_python` |
  | lexical | 571 `rank_ts_refusal_legacy_rule` |
  | bm25 | 571 `rank_ts_refusal_legacy_rule` |
  | local | 571 `rank_ts_rerank_local` |
  | threshold-none | 571 `rank_python` |
  | cohere-no-key | 571 `rank_python` (reference rerank `skipped` on every item) |
  | translated-floor | 565 `rank_python`; 6 items run no search (no `python_runtime`), as in 08-22; 565 traces carry `floor_translated_candidates` |
  | variants | 516 `rank_python`, 49 `rank_ts_subq_coverage`, 6 with no retrieval (same split as 08-22) |

- **Stage-1 spec** (`eval/out/p8-22/stage1-final`): 571/0 on both checks; `rank_python` on all 571 `python-dense` traces.
- **Smoke tests:**
  - Default: `npm run test-rag -- --gates-report-only false_refusal_rate` gives gate PASS and `paired.all_zero == true`.
  - Ingest: `--fixture-mode ingest` gives gate PASS and `paired.all_zero == true`.
- **Static checks:**
  - `next typegen` + `tsc`: 0 errors.
  - `typecheck:new`: clean.
  - `check-rag-boundary`: ok, 3211 files.
  - `check-rag-boundary.node-test`: 101 pass.
  - `check-language-literals`: ok.
  - `check-zod-isolation`: exit 0.
  - `check-config`: 294.
  - `check-settings-classification`: 242.
  - ruff check: clean on the touched files. `ruff format` was not applied, because the base files were not formatted either.
- **Guards:**
  - `git status --porcelain supabase`: empty. No SQL file and no `src/app/api/chat/route.ts` change in the plan's commits.
  - The key grep over `git log -p 12b96bcc..HEAD` prints nothing.

### Accepted differences (owner, 2026-12-06)
- Python does not follow vendor redirects.
- Vendor usage with more than 64 entries, or keys longer than 256 characters, is not carried; this affects stage counts only.
- A non-finite span score or usage value fails the Python stage where TS would keep it.
- A `resolveReranker` error is declined before search (`rerank_unresolved`).

## Task 6: hosted-rerank capability entry
Not applied: `config/rag/python-runtime-capabilities.json` does not exist, because 08-24 has not landed. No file of Task 6 changed. **08-24 should read this SUMMARY:** hosted rerank (`rerank_hosted`) is proven, since the four hosted pairs read 0 differing. It can be declared supported. `rerank_hosted` is no longer in `PYTHON_RANK_TS_CODES`. Local BM25 rerank and the `legacy_rule` floor stay unsupported.

## Notes for later plans
- **08-26 (vendor data flow):** hosted rerank from the sidecar sends the query and candidate text to the same vendors as today (Cohere, Voyage), from a new origin: the sidecar on AWS Lambda in eu-west-1.
- **08-29 (sidecar host):** the host needs `COHERE_API_KEY` and `VOYAGE_API_KEY` as platform secrets, with `COHERE_BASE_URL` and `VOYAGE_BASE_URL` only when they are not the defaults. A sidecar without them answers `unserved`, and TS reranks.
- **08-25 (production hand-off):** re-check the narrowed `stage_overrides` allowance. The eval seam now admits `retrievalOverrides` limited to `reranker`, `rerankModel` and `rerankTier`. A production request must still carry no stage override.
- **08-25 ordering:** this plan edits `python-core.ts` and `stages/rank.ts`, so 08-25 starts after this merge.

## Deviations
1. **Contracts landed in the RED commit.** The test payloads and the vectors need the call shape. The RED core refused the call, so the failures were still behavioural assertions.
2. **RED placeholders:** `rank_call_unsupported` in `_check_rank`, the inert `rerank_factory` and `rerank`, and `pythonWorkerRerankEnv` returning `{}`. This follows the 08-22b precedent of keeping RED failures off `TypeError`. GREEN removed all of them.
3. **The default `RetrieveSearchPayload` sample stays a record action**, because two 08-22 schema tests pin `action == record`. The default `RetrieveResult` sample now carries the Task 5 members (`ok` with scores, order, spans and usage).
4. **Scratch run configs.** A comparison spec's `env` accepts only `RAG_*` switches, so `hosted-voyage` (`VOYAGE_API_KEY=fixture`) and `cohere-no-key` (`COHERE_API_KEY=""`) use uncommitted run configs under `eval/out/p8-22/*.run.json`, as 08-22 did for `cohere-no-key`. No committed run config was edited.
5. **The `translated-floor` every-item check.** The plan's every-item jq for this pair fails on the 6 items that run no search, because they have no `python_runtime` stage. Every searched item (565) reads `rank_python`, exactly as 08-22 reported.
6. **Two existing seam tests changed by design.** The decline-code list test no longer lists `rerank_hosted`, and "a hosted reranker with a key" now expects a call plan.

## Deferred
- `ruff format` drift in `core.py`, `router.py` and `contracts/retrieve.py` was already there at the base, so it was left alone.
- The `hidden-text` sidecar extra was not part of the shard run.
- The `bm25-cluster` pair stays deferred to 08-26, as before.
