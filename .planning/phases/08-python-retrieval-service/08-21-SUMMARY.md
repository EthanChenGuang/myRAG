---
phase: 08-python-retrieval-service
plan: 21
subsystem: python-retrieval-service
tags: [pyr-04, stage-4, lexical-leg, per-variant-search, filter-retries, standalone-tracking, tdd]
status: partial

requires:
  - phase: 08-python-retrieval-service
    provides: "08-20 POST /v1/retrieve behind the signed token, the --python-retrieval arm on the real contract, the stage-1 core"
provides:
  - "Lexical ts_rank_cd leg served by the Python core (tokens computed by TS and sent per variant, D-33)"
  - "Per-variant search in run_core: several variants run at once, per-variant filters, the runRound retry rule with its budget, per-request rpc_calls"
  - "fuse_round, anchor_to_standalone, with_standalone_similarity, with_translated_similarity in rag_sidecar/retrieval/fusion.py"
  - "Contract members: RetrieveVariantRetry (variant.retry), RetrieveTracking (payload.tracking), payload.filter_retry_budget, RetrieveFilterRetry (result.filter_retries), fused hit standalone_similarity and translated_similarity"
  - "Seam refusal list of 21 codes; the seam sends the retry, budget and tracking members and maps the reply to filterRetries, searchesCounted and the similarity members"
  - "Exported MAX_SEARCHES_FALLBACK and standaloneVariantIndex of src/lib/rag/v2/stages/search.ts"
  - "Shared vectors tests/fixtures/python-parity/tracking.json and the rrf.json case variants_2_and_10_one_chunk_in_three_lists"
  - "comparableCalls in tests/helpers/python-parity-calls.ts"
affects: [08-22, 08-24, 08-25, 08-26]

tech-stack:
  added: []
  patterns:
    - "a retry's arguments are built by build_hybrid_args from a copy of the variant with the retry filters, before anything is sent"
    - "per-request call counter around the shared RPC client (rpc_calls counts the calls this request sent, retries included)"
    - "contract checks JSON Schema cannot express (unique variant indexes, tracking indexes naming a variant) run in run_core and refuse with UnsupportedArgumentError before any call"
    - "same-calls tests sort each run of consecutive search calls (comparableCalls); strict order is held by the shared vectors"

key-files:
  created:
    - tests/fixtures/python-parity/tracking.json
    - tests/helpers/python-parity-calls.ts
  modified:
    - rag-sidecar/src/rag_sidecar/contracts/retrieve.py
    - rag-sidecar/src/rag_sidecar/contracts/samples.py
    - rag-sidecar/src/rag_sidecar/retrieval/core.py
    - rag-sidecar/src/rag_sidecar/retrieval/fusion.py
    - rag-sidecar/src/rag_sidecar/retrieval/models.py
    - rag-sidecar/schemas/RetrieveSearchPayload.schema.json
    - rag-sidecar/schemas/RetrieveResult.schema.json
    - src/lib/rag-eval/contracts.generated.ts
    - tests/fixtures/contracts/samples.json
    - src/lib/rag/v2/python-core.ts
    - src/lib/rag/v2/stages/search.ts
    - rag-sidecar/tests/test_retrieval_core.py
    - rag-sidecar/tests/test_retrieval_fusion.py
    - rag-sidecar/tests/test_retrieve_contracts.py
    - tests/fixtures/python-parity/rrf.json
    - tests/rag/v2/python-parity-fusion.test.ts
    - tests/rag/v2/python-core-seam.test.ts
    - tests/eval-python-arm.test.ts

key-decisions:
  - "Lexical search is refused only while ICU is unavailable (new code lexical_icu_unavailable): TS records that case as a degraded search run without a stage timeout, which the Python core does not perform"
  - "A variant counts as filtered exactly when applyVariantFilters returns a new object (object identity, as runRound tests it); only such a variant carries retry, and filter_retry_budget is sent only when one does"
  - "tracking is sent only with trackStandalone; translated_indexes is filled only when trackTranslated and config.v2.refusalFloorTranslated are both set"
  - "rpc_calls now counts the calls one request sent (first searches plus retries), through a per-request counter; the shared client's own counter is not used"

requirements-completed: []

duration: 50min
completed: 2026-12-06

commits: 2
plan_head_before: 79548b12522631a9752a0cb06188f901dceb9e37
plan_head_after: 4d7d2426a3306c469d59ca1835d510356afbc830

actuals:
  tokens: 41000
  tasks: 2
  commits: 2
---

# Phase 8 Plan 21: Lexical leg and per-variant search (Tasks 1-2 of 3) Summary

**PARTIAL: Tasks 1 and 2 are done; Task 3 (the BM25 ladder) is pending and will be completed by a separate executor, who finishes this SUMMARY.**

**The Python core now serves the lexical `ts_rank_cd` leg and the whole query-layer round of `runSearchStages`: every variant searched at once with its own filters, an empty filtered sub-question retried once with the shared filters within the `max_searches` budget, and the fuse stage anchored to the standalone variant with its standalone and translated similarity. The fixture comparisons `v2-default` and `query-layer-llamaindex` read 571 items compared and 0 differing on both equality checks, and the stage-1 spec still reads 571/0.**

## Tasks

| Task | Name | Commit | Status |
|------|------|--------|--------|
| 1 | The lexical leg end to end (tracer) | `a92d0e7a` | done |
| 2 | Per-variant search with filters, retries and standalone tracking | `4d7d2426` | done |
| 3 | The BM25 ladder | — | pending (separate executor) |

### Task 1: the lexical leg (tracer)

- `src/lib/rag/v2/python-core.ts`: the `lexical_search` refusal became `lexical_icu_unavailable` at the same position; it fires only while `config.v2.lexicalSearch` is on and `getV2StartupVerdict().icuAvailable` is false.
- The Python core needed no change: `git status --porcelain -- rag-sidecar/src` printed nothing after this task. The new tests in `rag-sidecar/tests/test_retrieval_core.py` (lexical list weighted with `leg_weight_lexical`, one fused hit for a chunk in both legs with the summed score, separate `dense` and `lexical` counts, tokens and limit sent exactly as received with a non-ASCII token, no lexical list without tokens) are characterisation tests and passed without a source change.
- New tests: a lexical describe in `tests/eval-python-arm.test.ts` (items `en-general-001`, `zh-general-001`, `en-selective-filter-001`, same calls in strict order, equal traces, at least one item with `stage_counts.search.lexical` above 0), the ICU refusal case and a passing case in the seam test, and a paired case through the real worker in which one chunk is in both legs (`ranks` `{dense:0: 1, lexical:0: 1}`).
- Tracer gate: the task's `<verify>` was run end to end and passed before Task 2 started.

### Task 2: per-variant search, filters, retries and tracking

- Contract (`contracts/retrieve.py`): `RetrieveVariantRetry` (`sub_question_index` 0..255, `filters`), `RetrieveTracking` (`standalone_index` 0..15 or null, `translated_indexes` at most 16), payload `filter_retry_budget` (0..16, default 0) and `tracking`, `RetrieveFilterRetry`, fused hit `standalone_similarity` and `translated_similarity`, result `filter_retries`. The four optional result members are left out of the dump when unset. `contract_version` stays 1. Samples carry the new members in the default variant and none in the nulls variant.
- `fusion.py`: `FusedHit` gains the two similarity members; `anchor_to_standalone`, `with_standalone_similarity`, `with_translated_similarity`, `fuse_round`.
- `core.py`: index checks before any call (`variant_index_duplicate`, `tracking_index_unknown`); retry arguments built up front; the search stage is the round of `runRound` (first searches at once, retries decided in variant order against the budget, then run at once, their legs replacing the first ones); the fuse stage calls `fuse_round`; `rpc_calls` counts the calls of this request.
- `python-core.ts`: 21 codes (`filters_missing`, `multiple_variants`, `variant_kind`, `version_scope`, `bindings`, `search_delegate`, `translations`, `terminology`, `lexical_options`, `attributes`, `speculative`, `rollout`, `stage_overrides`, then `backend_not_pgvector`, `lexical_icu_unavailable`, `lexical_scoring`, `identifier_filter`, `table_lookup`, `exact_id_lookup`, `source_recheck`, `stage_disabled`). `multiple_variants` now means zero or more than 16 variants, `variant_kind` a terminology variant, `version_scope` an honoured scope on the request or on any variant. Each variant is searched with `applyVariantFilters(filters, variant)`; `retry`, `filter_retry_budget` and `tracking` are sent as the plan says; `checkReply` checks the retry entries (number, order, index, not both flags, retried at most the budget) and the similarity members against the request's tracking; the output adds `searchesCounted` (only with `maxSearches`) and `filterRetries` (only when not empty).
- `search.ts`: only the two `export` keywords (`git diff --numstat 79548b12 -- src/lib/rag/v2/stages/search.ts` reads `2 2`).
- Shared vectors: `tracking.json` with 14 cases (`anchor` x5, `translated_similarity` x3, `fuse_tracked` x6), recorded by the TS runner with `UPDATE_PARITY_VECTORS=1`; the oracle of `fuse_tracked` is `runSearchStages` over a scripted backend. One new `rrf.json` case with variant indexes 2 and 10. The re-recording left every existing case of `rrf.json`, `dedupe.json` and `legs.json` unchanged (the `rrf.json` diff has additions only).

## Behaviour changes

- An eval request (the only profile the seam serves) with lexical search on, with the query layer on (several variants, sub-question filters, `trackStandalone`, `trackTranslated`, `maxSearches`) is now served by the Python core instead of being refused. Production is unchanged: the seam is eval-only and `/v1/retrieve` has no caller outside the harness yet.
- `rpc_calls` of a Python reply now counts every call the request sent (before: the number of variants; equal whenever no retry ran).
- A request whose variant indexes repeat, or whose tracking names an index no variant has, is answered 422 `unsupported_argument` with code `variant_index_duplicate` or `tracking_index_unknown` and sends no call.

## TDD evidence (failing runs before the source change)

Task 1 (before Step 3):
- `npx vitest run tests/eval-python-arm.test.ts -t "lexical search on"`: 4 failed; each item failed `expected 500 to be 200` with the server log `PythonCoreUnsupportedError: [RAG Python Core] unsupported: lexical_search`, and the guard test failed `expected [] to have a length of 3`.
- `npx vitest run tests/rag/v2/python-core-seam.test.ts`: 5 failed (`expected [ 'filters_missing', …(24) ] to deeply equal …`, `expected [ 'lexical_search' ] to deeply equal []`, `expected 'lexical_search' to be 'lexical_icu_unavailable'`, `expected 'lexical_search' to be null`, and the paired case rejected with `unsupported: lexical_search`).

Task 2 (before any source change):
- `pytest tests/test_retrieve_contracts.py`: 10 failed (the new members did not exist: `payload.filter_retry_budget`, `tracking`, `retry`, `filter_retries`, the similarity members).
- `pytest tests/test_retrieval_core.py`: 12 failed (payload validation refused `filter_retry_budget`, `retry` and `tracking`; `result.filter_retries` missing; no index refusal).
- `pytest tests/test_retrieval_fusion.py`: collection error, the names `anchor_to_standalone`, `fuse_round`, `with_translated_similarity`, `Tracking` did not exist yet.
- `npx vitest run tests/rag/v2/python-parity-fusion.test.ts`: 15 failed, every new case `has no expected value; rerun with UPDATE_PARITY_VECTORS=1`; then recorded from TS (62 passed).
- `npx vitest run tests/rag/v2/python-core-seam.test.ts`: 31 failed (for example `expected 'multiple_variants' to be 'variant_kind'`, `expected 'track_standalone' to be null`, `expected 'variant_filters' to be null`, `expected PythonCoreUnsupportedError … to be an instance of PythonCoreReplyError`, `unsupported: multiple_variants` on the request and paired tests).
- `npx vitest run tests/eval-python-arm.test.ts -t "query layer on"`: 3 failed with `unsupported: multiple_variants` (HTTP 500).

## Gates run

| Gate | Result |
|------|--------|
| `npx vitest run tests/eval-python-arm.test.ts tests/rag/v2/python-core-seam.test.ts` (Task 1 verify) | pass |
| `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_core.py tests/test_retrieval_boundary.py` (Task 1) | 77 passed |
| `phase_compare --spec eval/out/p8-21/lexical.json` + jq | pass; 571 compared / 0 differing on both checks; `python-retrieval.json` 571 / 571 / 0 |
| `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_core.py tests/test_retrieve_contracts.py tests/test_retrieval_fusion.py tests/test_retrieve_route.py tests/test_retrieval_boundary.py` (Task 2) | 513 passed |
| `npm run gen:schemas && git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts tests/fixtures/contracts/samples.json` | no diff (also after the commit) |
| `npx vitest run tests/eval-python-arm.test.ts tests/rag/v2/python-core-seam.test.ts tests/rag/v2/python-parity-fusion.test.ts tests/rag/v2/standalone-anchor.test.ts tests/rag/v2/variant-filters.test.ts tests/rag/v2/search-stages.test.ts` | 5 files run (seam file separately: 225 passed), 115 passed |
| `phase_compare --spec eval/out/p8-21/variants.json` + jq | pass; 571 compared / 0 differing on both checks; `python-retrieval.json` 565 / 565 / 0 (six items skip retrieval under the query layer) |
| `phase_compare --spec eval/config/phase8-stage1-comparison.json --out eval/out/p8-21/stage1` + jq | pass; 571 compared / 0 differing on both checks |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no Phase 1 type errors |
| `node scripts/ci/check-rag-boundary.mjs` | ok, no violations |
| `node scripts/check-config.mjs` | ok |
| `node scripts/ci/check-language-literals.mjs` | ok |
| `node scripts/ci/check-settings-classification.mjs` | ok |
| `node scripts/ci/check-zod-isolation.mjs` | ok |
| vitest on the importers of `python-core.ts`, `contracts.generated.ts` and `samples.json` (17 files incl. `tests/eval-python-transforms.test.ts`, `tests/rag/v2/python-parity-args.test.ts`, `tests/rag/v2/python-runtime-client.test.ts`, the contract tests) | 905 passed |
| `uv run --directory rag-sidecar --locked --extra chunking --extra preflight pytest -q` (full; shared contract modules changed) | 3855 passed, 13 skipped |
| Guards: no file under `supabase/`, no file of plan 08-23's list in this plan's commits | held |

Not run (Task 3's or not touched): `tests/rag/v2/python-parity-bm25.test.ts`, the BM25 pairs, the eval pytest suite (no eval package file changed).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Retry detection in a new core test**
- **Found during:** Task 2, first GREEN run
- **Issue:** the test helper `_is_retry` read every call without `p_doc_types` as a retry, including the unfiltered variant 0, so three new tests miscounted retries.
- **Fix:** the helper reads a call as a retry only for a filtered variant (index other than 0) without `p_doc_types`. Test-only; no source change.
- **Files modified:** `rag-sidecar/tests/test_retrieval_core.py`
- **Commit:** `4d7d2426`

### Additions within scope

- The route-level case of the index refusals (422 `unsupported_argument`, zero calls) sits in `rag-sidecar/tests/test_retrieve_contracts.py`, beside the existing `_serve` route helper.
- The seam test gained a scripted responder (`Responder`, `scripted`, `edge.respond`) that the TS fake client and the recording HTTP edge share, plus `legRow`, `consistentDelegate` and a `16 variants` passing case; `comparableCalls` got a `dropReadiness` test.

## Accepted differences

None in Tasks 1-2. The three accepted differences of the plan (dense call cancelled beside a failing BM25 call, no ladder log line, a non-list BM25 answer reads `bm25_failed`) belong to Task 3.

## Known Stubs

None.

## Deferred

- On a failing first search or retry, `asyncio.gather` lets the sibling calls of the same round finish in the background instead of cancelling them (the behaviour 08-20 shipped for the first searches, now also for retries). Results are discarded either way; under D-22 (Lambda, no task outliving its request) a cancelling gather would be tidier. Task 3 adds the cancel for the dense call beside the BM25 call; whether to apply the same rule to the variant round is left to the Task 3 executor or plan 08-25.

## Notes for the Task 3 executor

- Ledger: `$(git rev-parse --git-dir)/gsd-plan-head-before-08-21` holds `79548b12…`; measure `commits:` from it when finishing this SUMMARY, and set `status: complete`.
- Refusal list: 21 codes now; Task 3 removes `lexical_scoring` (20: 13 + 7). `EXPECTED_CODES` and `INPUT_DRIVEN_CODES` (first 13) in the seam test follow it; the `lexical_scoring` refusal case becomes a passing case.
- `core.py`: every call goes through the per-request `rpc` closure (counts `rpc_calls`); route the BM25, readiness and fallback calls through the same counter (a JSON variant for `rpc_json`). The search value is `_Round(legs, filter_retries)`; add the scoring and DF outcomes there and give `run_stage` the `detail` callable from `lexical_detail`. First searches and retries both call `_search_variant`, which is where `search_with_bm25` plugs in.
- `searchDetail` in `python-core.ts` still appends `versions_ignored` after the core's detail; Task 3 reverses the order and replaces the seam test `the request scope: versions_ignored joins after a detail the core reported`.
- Seam test helpers ready for the paired BM25 cases: `Responder`, `scripted` (TS fake client), `edge.respond` (HTTP edge), `legRow`, `CHUNK_2`, `CHUNK_3`, `consistentDelegate`, `comparableCalls`.
- Scratch specs `eval/out/p8-21/lexical.json` and `eval/out/p8-21/variants.json` exist (ignored by git); `bm25.json` and `bm25-cluster.json` still have to be written from the plan's template.
- `rag-sidecar/tests/test_retrieval_wire.py` is untouched (its allow-list example is still `rag_bm25_search_chunks`).

## Self-Check: PASSED

- FOUND: tests/fixtures/python-parity/tracking.json, tests/helpers/python-parity-calls.ts, rag-sidecar/src/rag_sidecar/retrieval/fusion.py (`def anchor_to_standalone` once)
- FOUND commits: `a92d0e7a`, `4d7d2426` (ancestors of HEAD)
- Acceptance counts: `filter_retry_budget` in `contracts/retrieve.py`, `contracts.generated.ts` and `python-core.ts` (each at least 1); `export function standaloneVariantIndex` and `export const MAX_SEARCHES_FALLBACK` once each in `search.ts`; `lexical_icu_unavailable` at least 2 in `python-core.ts` and in the seam test
