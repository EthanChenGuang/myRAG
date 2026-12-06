---
phase: 08-python-retrieval-service
plan: 21
subsystem: python-retrieval-service
tags: [pyr-04, stage-4, lexical-leg, per-variant-search, filter-retries, standalone-tracking, bm25-ladder, tdd]
status: complete

requires:
  - phase: 08-python-retrieval-service
    provides: "08-20 POST /v1/retrieve behind the signed token, the --python-retrieval arm on the real contract, the stage-1 core"
provides:
  - "Lexical ts_rank_cd leg served by the Python core (tokens computed by TS and sent per variant, D-33)"
  - "Per-variant search in run_core: several variants run at once, per-variant filters, the runRound retry rule with its budget, per-request rpc_calls"
  - "fuse_round, anchor_to_standalone, with_standalone_similarity, with_translated_similarity in rag_sidecar/retrieval/fusion.py"
  - "The BM25 ladder in rag_sidecar/retrieval/bm25.py: bm25_args_from, bm25_candidate_limit, lexstats_readiness (per-process cache, 60 s, 1000 entries), search_with_bm25, lexical_detail"
  - "RetrievalRpcClient.rpc_json, RetrievalRpcError.marker (closed set of two names), three allowed functions"
  - "run_stage(..., detail=...) and gather_cancelling in rag_sidecar/retrieval/stages.py"
  - "Contract members: RetrieveVariantRetry (variant.retry), RetrieveTracking (payload.tracking), payload.filter_retry_budget, RetrieveLexicalScoring (payload.lexical_scoring), RetrieveFilterRetry (result.filter_retries), fused hit standalone_similarity and translated_similarity"
  - "Seam refusal list of 20 codes; the seam sends retry, budget, tracking and lexical_scoring, maps the reply to filterRetries, searchesCounted and the similarity members, joins versions_ignored before the core's detail and accepts only the nine lexical details"
  - "Exported MAX_SEARCHES_FALLBACK and standaloneVariantIndex of src/lib/rag/v2/stages/search.ts"
  - "Shared vectors tests/fixtures/python-parity/tracking.json, tests/fixtures/python-parity/bm25.json and the rrf.json case variants_2_and_10_one_chunk_in_three_lists"
  - "comparableCalls in tests/helpers/python-parity-calls.ts"
affects: [08-22, 08-24, 08-25, 08-26]

tech-stack:
  added: []
  patterns:
    - "a retry's arguments are built by build_hybrid_args from a copy of the variant with the retry filters, before anything is sent"
    - "per-request call counter around the shared RPC client (rpc_calls counts every call this request sent: searches, retries, readiness reads, BM25 calls, fallbacks)"
    - "contract checks JSON Schema cannot express (unique variant indexes, tracking indexes naming a variant) run in run_core and refuse with UnsupportedArgumentError before any call"
    - "same-calls tests sort each run of consecutive search calls (comparableCalls); strict order is held by the shared vectors"
    - "concurrent calls of one round go through gather_cancelling: the first error cancels and awaits the others before it leaves (D-22)"
    - "a PostgREST error message is reduced inside rpc_client.py to a marker name from a closed set; no other module sees text"

key-files:
  created:
    - rag-sidecar/src/rag_sidecar/retrieval/bm25.py
    - rag-sidecar/tests/test_retrieval_bm25.py
    - tests/fixtures/python-parity/bm25.json
    - tests/fixtures/python-parity/tracking.json
    - tests/helpers/python-parity-calls.ts
    - tests/rag/v2/python-parity-bm25.test.ts
  modified:
    - rag-sidecar/src/rag_sidecar/contracts/retrieve.py
    - rag-sidecar/src/rag_sidecar/contracts/samples.py
    - rag-sidecar/src/rag_sidecar/retrieval/core.py
    - rag-sidecar/src/rag_sidecar/retrieval/fusion.py
    - rag-sidecar/src/rag_sidecar/retrieval/models.py
    - rag-sidecar/src/rag_sidecar/retrieval/rpc_client.py
    - rag-sidecar/src/rag_sidecar/retrieval/stages.py
    - rag-sidecar/schemas/RetrieveSearchPayload.schema.json
    - rag-sidecar/schemas/RetrieveResult.schema.json
    - src/lib/rag-eval/contracts.generated.ts
    - tests/fixtures/contracts/samples.json
    - src/lib/rag/v2/python-core.ts
    - src/lib/rag/v2/stages/search.ts
    - rag-sidecar/tests/test_retrieval_core.py
    - rag-sidecar/tests/test_retrieval_fusion.py
    - rag-sidecar/tests/test_retrieval_wire.py
    - rag-sidecar/tests/test_retrieve_contracts.py
    - tests/fixtures/python-parity/rrf.json
    - tests/rag/v2/python-parity-fusion.test.ts
    - tests/rag/v2/python-core-seam.test.ts
    - tests/eval-python-arm.test.ts

key-decisions:
  - "Lexical search is refused only while ICU is unavailable (new code lexical_icu_unavailable): TS records that case as a degraded search run without a stage timeout, which the Python core does not perform"
  - "A variant counts as filtered exactly when applyVariantFilters returns a new object (object identity, as runRound tests it); only such a variant carries retry, and filter_retry_budget is sent only when one does"
  - "tracking is sent only with trackStandalone; translated_indexes is filled only when trackTranslated and config.v2.refusalFloorTranslated are both set"
  - "rpc_calls counts every call one request sent, through a per-request counter; the shared client's own counter is not used"
  - "Plan 08-21 Task 3: on Lambda nothing may outlive a request, so a failing call of a round cancels the other calls of that round: the BM25 call beside a failing dense call, and since this plan also the other first searches and retries of a variant round (gather_cancelling); results returned to TS are unchanged"
  - "lexical_scoring is sent only while lexicalScoringArg(config) returns one (bm25 effective); df_mode only for dfMode cluster"
  - "The seam accepts a search detail only from the nine lexical combinations and only for a request with lexical_scoring; a detail on fuse or dedupe is a rejected reply too"

requirements-completed: []  # PYR-04 spans plans 08-20 to 08-26; this plan adds the search legs

duration: 109min
completed: 2026-12-06

commits: 5
plan_head_before: 79548b12522631a9752a0cb06188f901dceb9e37
plan_head_after: 4060d7069d3ed0d8c4fbdaf42f8aa1624dd493e8

actuals:
  tokens: 117500
  tasks: 3
  commits: 5
---

# Phase 8 Plan 21: Lexical leg, per-variant search and the BM25 ladder Summary

**The Python core now serves every search leg of plan 08-21: the lexical `ts_rank_cd` leg, the query-layer round of `runSearchStages` (variants at once, per-variant filters, budgeted retries, standalone anchoring and similarity tracking) and the Phase 4.4 BM25 ladder (readiness read with a bounded per-process cache, the dense call beside `rag_bm25_search_chunks`, one raw retry after a cluster refusal, the `ts_rank_cd` fallback, the five outcome codes). The BM25 pair `v2-lexical-bm25-on` reads 571 compared and 0 differing on both checks with `lexical_scoring_bm25` on every Python trace; the cluster pair `v2-lexical-bm25-cluster-df-on` differs on 46 items in `equal_retrieval`, every one only by the value of `dup_cluster_id`, and TS against itself on the same config differs on the same 46 items (fixture cluster ids are random per session; see "Gate result needing a decision").**

## Tasks

| Task | Name | Commit | Status |
|------|------|--------|--------|
| 1 | The lexical leg end to end (tracer) | `a92d0e7a` | done |
| 2 | Per-variant search with filters, retries and standalone tracking | `4d7d2426` | done |
| — | Partial summary after Tasks 1-2 | `3462f8e8` | docs |
| 3 | The BM25 ladder | `e0e63aa1` (shared vectors, TS runner), `4060d706` (port, seam, tests) | done |

### Task 1: the lexical leg (tracer)

- `src/lib/rag/v2/python-core.ts`: the `lexical_search` refusal became `lexical_icu_unavailable` at the same position; it fires only while `config.v2.lexicalSearch` is on and `getV2StartupVerdict().icuAvailable` is false.
- The Python core needed no change: `git status --porcelain -- rag-sidecar/src` printed nothing after this task. The new tests in `rag-sidecar/tests/test_retrieval_core.py` are characterisation tests and passed without a source change.
- New tests: a lexical describe in `tests/eval-python-arm.test.ts`, the ICU refusal case and a passing case in the seam test, and a paired case through the real worker in which one chunk is in both legs.
- Tracer gate: the task's `<verify>` was run end to end and passed before Task 2 started.

### Task 2: per-variant search, filters, retries and tracking

- Contract: `RetrieveVariantRetry`, `RetrieveTracking`, payload `filter_retry_budget` and `tracking`, `RetrieveFilterRetry`, fused hit `standalone_similarity` and `translated_similarity`, result `filter_retries`. `contract_version` stays 1.
- `fusion.py`: `anchor_to_standalone`, `with_standalone_similarity`, `with_translated_similarity`, `fuse_round`.
- `core.py`: index checks before any call; retry arguments built up front; the search stage is the round of `runRound`; the fuse stage calls `fuse_round`.
- `python-core.ts`: per-variant filters, `retry`, `filter_retry_budget`, `tracking`; `checkReply` checks retries and similarity members; output `searchesCounted` and `filterRetries`.
- `search.ts`: only the two `export` keywords.
- Shared vectors: `tracking.json` (14 cases) and one new `rrf.json` case, recorded by the TS runner.

### Task 3: the BM25 ladder

- Shared vectors `tests/fixtures/python-parity/bm25.json` (68 cases, every one recorded from TS with `UPDATE_PARITY_VECTORS=1`): `args` (15: twelve named `rpc-args.json` cases with the four scoring pairs, plus three extra pairs on `base_all_off`), `candidate_limit` (7: 0, 1, 100, 101, 399, 400, 500 give 500, 500, 500, 505, 1995, 2000, 2000), `readiness` (16 status answers including a one-row list keyed by the function name, a two-row list, null, a string, `chunk_count` "10", true and 2.5, an error answer, a transport failure), `cache` (7: strict 60 s TTL at 59999/60000 ms, two tenants apart, drop, error and transport failure stored, a refresh moving an entry to the end, eviction after 1001 tenants), `ladder` (23 cases incl. two concurrent searches of one tenant on a cold cache). The TS runner `tests/rag/v2/python-parity-bm25.test.ts` drives `bm25ArgsFrom`, `bm25CandidateLimit`, `lexstatsReadiness` and `createPgvectorBackend(...).search` with a scripted client that records a call when its `then` runs, asserts every scripted reply was consumed, and states the edge claims (cluster refusal: exactly two BM25 calls, the second without `p_df_mode`; not ready: no BM25 call; every call carries the case tenant and, with access on, the access arguments).
- `rpc_client.py`: `ALLOWED_FUNCTIONS` = `hybrid_search_chunks`, `rag_bm25_search_chunks`, `rag_lexstats_status`; `ERROR_MARKERS` (cluster first); `RetrievalRpcError.marker` read from a string `message` only, the text never kept (`str`, `repr` and `vars` stay status, code, marker); `rpc_json` returns the parsed value (None for 204 or an empty body); `rpc` wraps it and still refuses a non-list with `unexpected_shape` (status of the answer).
- `bm25.py` (new; no HTTP import, no environment read, no log): the ladder call for call as `searchWithBm25`/`bm25Served`/`bm25Rows`; the tenant key is `args["p_tenant_key"]` from `build_hybrid_args`; the dense call is created before the BM25 call and both go through `gather_cancelling`.
- `stages.py`: `run_stage(..., detail=)` (completed stage only); `gather_cancelling`.
- `core.py`: `_CountedRpc` (rpc and rpc_json, every call counted); `_search_variant` uses the ladder exactly when the request carries `lexical_scoring`, `p_lexical_limit > 0` and tokens are present; first searches and retries are cancelling rounds; `_Round` carries the scoring and DF outcomes of every call (a replaced first search included); the search record gets `detail=lexical_detail(...)`.
- Contract: `RetrieveLexicalScoring` (`k1` 0.5..3, `b` 0..1, strict finite floats, `df_mode` `cluster` or null), payload `lexical_scoring`; alias `LexicalScoring`; default sample with `df_mode` `cluster`, none in the nulls variant.
- `python-core.ts`: 20 codes; `lexical_scoring` from `lexicalScoringArg(config)`; `searchDetail` puts `versions_ignored` first; `checkDetails` accepts only the nine lexical strings built from the exported constants, only on `search` and only when the request carries `lexical_scoring`.
- `rag-sidecar/tests/test_retrieval_wire.py`: the disallowed-function example is now `hybrid_search_translations`; marker, `rpc_json` and allow-list cases added.

## Remaining refusal codes (20)

`filters_missing`, `multiple_variants`, `variant_kind`, `version_scope`, `bindings`, `search_delegate`, `translations`, `terminology`, `lexical_options`, `attributes`, `speculative`, `rollout`, `stage_overrides` (13 input-driven), then `backend_not_pgvector`, `lexical_icu_unavailable`, `identifier_filter`, `table_lookup`, `exact_id_lookup`, `source_recheck`, `stage_disabled` (7 configuration-driven).

## Behaviour changes

- An eval request (the only profile the seam serves) with lexical search on, with the query layer on, or with BM25 scoring (raw or cluster DF) is now served by the Python core instead of being refused. Production is unchanged: the seam is eval-only and `/v1/retrieve` has no caller outside the harness yet.
- `rpc_calls` of a Python reply counts every call the request sent: first searches, retries, readiness reads, BM25 calls (with the cluster retry) and fallbacks.
- A request whose variant indexes repeat, or whose tracking names an index no variant has, is answered 422 `unsupported_argument` (`variant_index_duplicate`, `tracking_index_unknown`) and sends no call.
- When one call of a variant round fails (first searches or retries), the other calls of that round are cancelled and awaited before the search stage fails; before, they finished in the background. The stage record, the error mapping (`rpc_failed` with status and code) and every result are unchanged.
- The seam now rejects a reply that carries a stage detail outside the nine lexical codes, on a stage other than search, or without `lexical_scoring` in the request (`PythonCoreReplyError`, fail closed).
- With an ignored version scope the search detail reads `versions_ignored;<lexical code>`, as `runSearchStages` joins it (before Task 3 no detail came from the core).

## Accepted differences (none changes a result)

1. When the dense call fails, Python cancels the BM25 call that runs beside it; TS lets it finish and discards it. Both calls were sent either way. On the chosen host (D-22, AWS Lambda) no task may outlive its request. The same rule now applies to the other calls of a failing variant round.
2. Python writes no log line in the ladder (`bm25.py` logs nothing, T-08-46); TS logs one `[Document Search]` line with the RPC name and code for a failed BM25 call and for a cluster refusal. The outcome code reaches the trace on both sides; whether the app logs it for a Python-served request belongs to plan 08-25.
3. A BM25 answer that is not a JSON list is `bm25_failed` in Python (the client's `unexpected_shape`); TS would fail the search. PostgREST answers a set-returning function with a list.

## TDD evidence (failing runs before the source change)

Task 1 and Task 2: see the partial summary of commit `3462f8e8` (kept below in short): Task 1 seam 5 failed, fake edge 4 failed with `unsupported: lexical_search`; Task 2 contracts 10 failed, core 12 failed, fusion collection error on missing names, fusion vectors 15 failed until recorded, seam 31 failed, fake edge 3 failed with `unsupported: multiple_variants`.

Task 3 (vectors recorded from TS first; every run below before any source change):
- `npx vitest run tests/rag/v2/python-parity-bm25.test.ts` before recording: 71 failed, 1 passed (`… has no expected value; rerun with UPDATE_PARITY_VECTORS=1`); after `UPDATE_PARITY_VECTORS=1`: 72 passed on the TS side.
- `pytest tests/test_retrieve_contracts.py -k lexical_scoring`: 5 failed (`lexical_scoring` not a payload member; the reject cases already passed through `extra="forbid"`).
- `pytest tests/test_retrieval_wire.py`: 23 failed (`AttributeError: 'RetrievalRpcError' object has no attribute 'marker'`, no `rpc_json`, allow-list `frozenset({'hybrid_search_chunks'})`).
- `pytest tests/test_retrieval_bm25.py` against a placeholder `bm25.py` (names only, empty results): 86 failed, 4 passed, all on assertions (for example `assert [] == [('rag_lexstats_status', {'p_tenant_key': 's:default'})]`, `assert 0 == 500`, `assert None == 'lexical_scoring_bm25'`, `replies left unused`).
- `npx vitest run tests/rag/v2/python-core-seam.test.ts`: 28 failed, 224 passed (`expected [ 'filters_missing', …(20) ] to deeply equal [ 'filters_missing', …(19) ]`, `expected 'lexical_scoring' to be null`, `expected PythonCoreUnsupportedError … to be an instance of PythonCoreReplyError`, and `[RAG Python Core] unsupported: lexical_scoring` on the request, detail and paired cases).
- `npx vitest run tests/eval-python-arm.test.ts -t bm25`: 8 failed (`expected 500 to be 200`, server log `unsupported: lexical_scoring`).
- Round cancellation (`test_a_failing_first_search_cancels_the_other_variants_of_the_round`, `test_a_failing_retry_cancels_the_other_retries_of_the_round`): written after the change and proven against the old behaviour by swapping `gather_cancelling` back to `asyncio.gather` in `core.py`: both failed on `assert events["cancelled"].is_set()`; restored, both pass.

## Gates run

| Gate | Result |
|------|--------|
| `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_bm25.py tests/test_retrieval_boundary.py tests/test_retrieval_wire.py tests/test_retrieval_core.py tests/test_retrieve_contracts.py tests/test_retrieve_route.py` (Task 3 verify) | 612 passed |
| `npm run gen:schemas && git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts tests/fixtures/contracts/samples.json` | no diff (after the last code commit) |
| `npx vitest run tests/rag/v2/python-parity-bm25.test.ts tests/eval-python-arm.test.ts tests/rag/v2/python-core-seam.test.ts tests/rag/backend/pgvector-bm25.test.ts tests/rag/v2/search-lexical-scoring.test.ts` | 5 files, 405 passed |
| `phase_compare --spec eval/out/p8-21/bm25.json` + jq | **pass**; 571 compared / 0 differing on both checks; `python-retrieval.json` 571 / 571 / 0; Python traces: 542 `lexical_scoring_bm25`, 29 `versions_ignored;lexical_scoring_bm25` |
| `phase_compare --spec eval/out/p8-21/bm25-cluster.json` + jq | **fail**: `equal_runs` 571 / 0; `equal_retrieval` 571 compared / 46 differing; `python-retrieval.json` 571 / 571 / 0; Python traces: 542 `lexical_scoring_bm25;lexical_df_cluster`, 29 `versions_ignored;lexical_scoring_bm25;lexical_df_cluster`. See the next section |
| `phase_compare --spec eval/out/p8-21/lexical.json` (final tree) + jq | pass; 0 differing on both checks; 571 / 571 / 0 |
| `phase_compare --spec eval/out/p8-21/variants.json` (final tree) + jq | pass; 0 differing on both checks; 565 / 565 / 0 |
| `phase_compare --spec eval/config/phase8-stage1-comparison.json --out eval/out/p8-21/stage1-final` + jq | pass; 571 compared / 0 differing on both checks |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no Phase 1 type errors |
| `node scripts/ci/check-rag-boundary.mjs` | ok, 3204 files, no violations |
| `node scripts/check-config.mjs` | ok |
| `node scripts/ci/check-language-literals.mjs` | ok |
| `node scripts/ci/check-settings-classification.mjs` | ok |
| `node scripts/ci/check-zod-isolation.mjs` | ok |
| vitest on the importers of `python-core.ts`, the Retrieve schemas and `samples.json` (14 files: `tests/contracts.test.ts`, `tests/eval-python-arm.test.ts`, the ingest/phase32/phase33/finetune/query-additions contract tests, `tests/rag/query/python-parity-transform.test.ts`, `tests/rag/tenant/retrieve-token.test.ts`, `tests/rag/v2-contract-types.test.ts`, the seam and the args/fusion parity runners) plus `pgvector-bm25`, `search-lexical-scoring`, `search-backend` | 17 files, 1386 passed |
| `npx vitest run tests/rag/v2/python-runtime-client.test.ts tests/eval-python-transforms.test.ts tests/rag/v2/python-parity-bm25.test.ts` | 110 passed |
| `uv run --directory rag-sidecar --locked --extra chunking --extra preflight pytest -q` (full) | 3988 passed, 13 skipped |
| Guards: `git rev-list --count a95e2b8a..HEAD -- supabase` = 0, `git status --porcelain supabase` empty, no file of plan 08-23's list in `git diff --name-only 79548b12..HEAD` | held |

Not run: the eval pytest suite (no eval package file changed); `npm run test-rag` tiers (the seam is eval-only and the TS path is unchanged; the five comparisons above cover the fixture set).

## Gate result needing a decision: the cluster-DF pair

The plan's gate "four scratch pairs with 0 differing in both checks" does not hold for `bm25-cluster`, and the cause is outside the Python core:

- All 46 differing items differ only in the value of `dup_cluster_id` on `kept` (and nothing else once that member is removed); the 18 cluster ids map one to one between the two runs (a consistent relabelling, no conflict).
- Control: the same spec with the second run being TS again (`eval/out/p8-21/bm25-cluster-ts-twice.json`, scratch) reads `equal_runs` 0 differing and `equal_retrieval` 46 differing, the same first item `xl-en-it-01`. Each run seeds its own fixture database and `rag:dup-clusters` assigns random cluster uuids, so two sessions never agree on the ids.
- Within one session the Python and TS arms are equal: the cluster-DF fake-edge session of `tests/eval-python-arm.test.ts` (four items, `lexical_df_cluster` in `retrieval_strategy`, `en-general-007` starting with `versions_ignored;`) compares candidates, kept (cluster ids included), context and stage records equal.
- Nothing was loosened, skipped or re-recorded. Making the pair comparable needs deterministic cluster ids in the fixture seeding (`eval/harness/pglite-supabase.mts` / the dup-cluster step) or a check that compares cluster membership rather than ids; both are outside this plan's files (and the SQL may not be edited). Recommended for plan 08-26, whose run list includes this pair.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Retry detection in a new core test** (Task 2, test-only; see commit `4d7d2426`).

**2. [Rule 3 - Blocking] The seam test's recording edge refused function names with digits**
- **Found during:** Task 3, first GREEN run of the paired BM25 cases
- **Issue:** `startRecordingEdge` in `tests/rag/v2/python-core-seam.test.ts` matched `/rest/v1/rpc/([a-z_]+)`, so `rag_bm25_search_chunks` got a 404 and the Python arm took the fallback.
- **Fix:** the pattern is `([a-z0-9_]+)`. Test-only.
- **Commit:** `4060d706`

**3. [Rule 1 - Bug] The log assertion of the new Python test counted httpx's own transport lines**
- **Fix:** the test asserts that no record comes from the sidecar's code and that no record carries a ladder message. Test-only.
- **Commit:** `4060d706`

### Additions within scope

- Round cancellation for first searches and retries (`gather_cancelling`), as the orchestrator decided for the deferred item of Tasks 1-2; two core tests prove it against the old behaviour.
- `checkDetails` also rejects a detail on `fuse` or `dedupe` (the core never writes one; fail closed).
- The contract docstring of `RetrieveLexicalScoring` names no environment variable (the generated Zod carries it).
- A `ruff check --fix` run touched seven unrelated files under `retrieval/` (`args.py`, `router.py`, `transform/*`); those edits were reverted before the commit and are not in this plan's history.

## Known Stubs

None.

## Deferred

- The cluster-DF pair needs deterministic fixture cluster ids or a membership-based comparison (above); plan 08-26.
- The `ruff` findings that remain under `retrieval/` (`UP047` on `run_stage`, `UP046`/`UP047`/`BLE001` in `transform/`) are pre-existing.

## Self-Check: PASSED

- FOUND: `rag-sidecar/src/rag_sidecar/retrieval/bm25.py` (`async def search_with_bm25` once), `rag-sidecar/tests/test_retrieval_bm25.py`, `tests/fixtures/python-parity/bm25.json` (68 cases, every `expected` recorded), `tests/rag/v2/python-parity-bm25.test.ts`, `tests/fixtures/python-parity/tracking.json`, `tests/helpers/python-parity-calls.ts`
- FOUND commits (ancestors of HEAD): `a92d0e7a`, `4d7d2426`, `3462f8e8`, `e0e63aa1`, `4060d706`
- Acceptance counts: `rag_bm25_search_chunks` 2 and `rag_lexstats_status` 1 in `rpc_client.py`; `lexical_scoring` in `contracts.generated.ts` 1 line; `git rev-list --count a95e2b8a..HEAD -- supabase` 0
- The BM25 comparison's `harness/python-bm25/traces.jsonl` holds `lexical_scoring_bm25` in every `retrieval_strategy`; the cluster one holds `lexical_df_cluster` in every one
