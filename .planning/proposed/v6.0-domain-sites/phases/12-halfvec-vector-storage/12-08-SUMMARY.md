---
phase: 12-halfvec-vector-storage
plan: 08
subsystem: rag-retrieval-legacy
status: complete
branch: exec/12-08
base: d18eb8fd463ce1707636472d3b65a88551af59ed (main, 12-07 merged)
requirements: [VEC-05, VEC-02]
tags: [halfvec, legacy-pipeline, dense-storage, fallback]
requires: ["12-05 (legacy RPCs take p_dense_storage)", "12-07 (halfvecReady, dropHalfvecReady, DenseStorageOutcome)"]
provides: ["searchByEmbedding options denseStorage and onDenseStorage", "legacy search stage detail codes dense_storage_halfvec / dense_storage_unavailable"]
affects: ["12-09", "12-11 (G12-FIX-3 legacy arm)"]
tech-stack:
  added: []
  patterns: ["per-stage outcome recorder (legacyDenseStorageRecorder) joined into the stage detail"]
key-files:
  created:
    - tests/rag/backend/legacy-dense-storage.test.ts
    - tests/rag-e2e/halfvec-legacy-retrieval.test.mts
  modified:
    - src/lib/rag/backend/supabase-rpc.ts
    - src/lib/rag/legacy/enhanced-retrieval.ts
    - src/lib/rag/pipeline.ts
    - eval/harness/fake-edge.mts
decisions:
  - "Legacy dense storage codes are defined in supabase-rpc.ts (pipeline.ts cannot import v2/stages/search.ts, which imports pipeline.ts); a unit test pins them equal to the v2 constants."
  - "The storage options are filled only from RagConfig.denseStorage at the four call sites (T-12-44); the halfvec-profile path ignores them."
metrics:
  duration: ~75 min
  completed: 2026-12-12
  tasks: 2
  files: 6
actuals:
  tokens: 10700
  tasks: 2
  commits: 5
plan_head_before: d18eb8fd463ce1707636472d3b65a88551af59ed
plan_head_after: 5847fb433f9768f887e1ce37372b746b46480fb9
---

# Phase 12 Plan 08: the read switch in the legacy pipeline Summary

Under `RAG_PIPELINE=legacy` (the default), the legacy dense calls now send `p_dense_storage: 'halfvec'` to `match_document_chunks` or `match_documents_by_workspace` when `RAG_DENSE_STORAGE=halfvec` and the tenant's copy is ready. This covers chat, voice, media and overview. Any other tenant, and a `halfvec_not_ready` answer, is served from float4, and the search stage records `dense_storage_unavailable`. At `float4` the arguments and the stage detail are byte-identical to today's.

## What was built

`src/lib/rag/backend/supabase-rpc.ts`:

- **`VectorSearchOptions`** adds two options:
  - `denseStorage?: 'float4' | 'halfvec'`
  - `onDenseStorage?: (outcome: DenseStorageOutcome) => void`

  `searchByEmbedding` takes both. A halfvec profile still goes to `profileVectorSearch`, which does not use either option.
- **`vectorSearch` at `halfvec`:**
  - It reads `halfvecReady(client, scopeKey(scope))`. The key is `s:default`, `u:<user>` or `o:<org>`, the same key the 1049 bodies derive.
  - Ready: it appends `p_dense_storage: 'halfvec'` as the last argument and reports `halfvec`.
  - Not ready: it sends today's arguments and reports `unavailable`.
  - A `halfvec_not_ready` error (the message is checked before mapping to `RetrievalBackendError`):
    - drops the cached readiness (`dropHalfvecReady`);
    - logs one `[Document Search]` warning with the tenant hash, code and rpc only;
    - runs the call once more without the argument and reports `unavailable`.

  A failure of the float4 call is a `RetrievalBackendError` as today, and no outcome is reported.
- **`vectorSearch` at `float4` or absent:** it takes the unchanged path through `legacyVectorRows`. It reads no readiness and reports no outcome.
- **New helpers:**
  - `LEGACY_DENSE_STORAGE_HALFVEC` and `LEGACY_DENSE_STORAGE_UNAVAILABLE` (equal to the v2 codes).
  - `legacyDenseStorageCode`: `unavailable` wins.
  - `legacyDenseStorageRecorder()`: collects one stage's outcomes.

## Call sites wired

Every call site passes `config.denseStorage`, where `config = loadRagConfig(deps.ragEnv())`.

| # | Path | Call site | Stage detail |
| --- | --- | --- | --- |
| 1 | chat, embed and eval (legacy) | `runPipeline` → `legacySearch` (`src/lib/rag/legacy/enhanced-retrieval.ts`, `SearchEnv.denseStorage` and `onDenseStorage`, both passes) | `retrievalStrategy;dense_storage_*`, or `retrievalStrategy` alone when no code |
| 2 | voice | `runVoicePipeline` search stage | `dense_storage_*` or undefined |
| 3 | media | `runMediaPipeline` search stage | `dense_storage_*` or undefined |
| 4 | overview | `runOverviewPipeline` search stage | `dense_storage_*` or undefined |

The stage status is never changed by the code (T-12-46).

## Tests

- **`tests/rag/backend/legacy-dense-storage.test.ts`:** 25 tests, run for the single-tenant, multi-tenant personal and multi-tenant organization scopes.
  - Codes equal the v2 constants.
  - At float4 or absent, with access off and keys, the arguments keep today's keys and order, and there is no readiness read or outcome.
  - Halfvec and ready: `p_dense_storage` is last and the outcome is `halfvec`.
  - Not ready (`converting`, `disabled`, or the function missing): today's arguments and outcome `unavailable`.
  - A `halfvec_not_ready` answer: one retry without the argument, outcome `unavailable`, and the next request reads the status again.
  - A float4 failure after the retry is a `RetrievalBackendError` with no outcome.
  - A `halfvec_not_ready` answer at float4 is not retried.
  - A halfvec profile: `match_chunks_by_profile` arguments are unchanged, with no readiness read and no outcome.
  - The legacy-column profile takes the switch.
- **`tests/rag-e2e/halfvec-legacy-retrieval.test.mts`:** runs on the PGlite fixture, one child process per deployment mode, with `RAG_PIPELINE` unset. Five tests per mode:
  - float4 baseline: chat, refused chat, voice, media and overview, with no readiness read, no `p_dense_storage` and no code.
  - Tenant `converting`: all five record `dense_storage_unavailable`, none is degraded, and status, refusal, chunks and similarity equal the float4 run.
  - Tenant converted and marked ready, plus a superuser overwrite of one `rag_chunk_halfvec` row:
    - chat records `dense_storage_halfvec`, which is the first assertion and what the RED commit failed on;
    - `p_dense_storage` is the last argument;
    - the overwritten chunk's similarity rises.
  - Ready: voice, media and overview record `dense_storage_halfvec`, and voice returns the overwritten chunk with a higher similarity.
  - float4 after ready: no code and the baseline result.

## Gates

| Gate | Result |
| --- | --- |
| Task 1 verify `node --import tsx --test tests/rag-e2e/halfvec-legacy-retrieval.test.mts` | RED at fafa83af (`detail: Semantic Only`, both modes); GREEN at b4376b77 (2/2); tracer gate re-run passed |
| Task 2 verify `npx vitest run tests/rag/backend/legacy-dense-storage.test.ts tests/rag/backend/pgvector-adapter.test.ts tests/rag/backend/fallback.test.ts` | RED at d9c8141e (6 failed: retry cases); GREEN 61/61 |
| `npx vitest run tests/rag/backend tests/rag/halfvec` | 379 passed, 42 skipped |
| `node --import tsx --test` halfvec-legacy-retrieval + defaults-equal-phase3 + defaults-equal-phase9 + halfvec-v2-retrieval | 42/42 pass |
| Smoke `npm run test-rag -- --fixture-mode prechunked` | exit 0; absolute gate PASS; gate PASS (9 skipped); `paired.all_zero: true` |
| Smoke `npm run test-rag -- --fixture-mode ingest` | exit 0; absolute gate PASS; gate PASS (10 skipped); `paired.all_zero: true` |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `node scripts/ci/check-rag-boundary.mjs` | ok, 3,613 files |
| G12-OFF-5: `check-config` (312), `check-settings-classification` (260), `python-parity-args` (35/35) | ok |
| `npm run lint` (repo-wide) | Fails as at the base: 17,034 errors, all pre-existing. The touched files add none. The one error in a touched file is `_queryContext` in `enhanced-retrieval.ts`, which was already there at d18eb8fd. |
| `npm test` (`vitest run`), shards 1/4, 2/4 and 5/8–8/8 (3/4 hit the 600 s limit, so the second half ran as eighths) | 24,032 passed, 234 skipped. 14 files failed (11 failed tests, plus suites that failed before their tests ran), all in the Python runtime arms (`eval-python-*`, `python-core-seam`, `python-runtime-routes`) and `finetune-probe-parity`. In every one, the uv worker could not download its locked wheels: the proxy CA (`invalid peer certificate: UnknownIssuer`), or numpy missing. Each fails before any retrieval runs. They do not touch the legacy pipeline. |

## Deviations from Plan

1. **[Rule 3 - Blocking] `eval/harness/fake-edge.mts`:** the fake edge whitelists the arguments of the two legacy RPCs. `p_dense_storage` was added to both lists; without it, the fixture edge would refuse every halfvec legacy call with 400. The file was not in the plan's list. Commit b4376b77.
2. **Code constants:** the legacy codes live in `supabase-rpc.ts`, not in `v2/stages/search.ts`, because `pipeline.ts` cannot import it (circular import). A unit test pins the two pairs equal.
3. **Extra refactor commit:** 5847fb43 reuses `VectorSearchOptions['onDenseStorage']` in `enhanced-retrieval.ts`. This drops two new lint warnings and changes no behaviour.
4. **e2e scope:** the e2e file also covers media and overview and a refused chat question, beyond the chat and voice the plan names. The not-ready retry (`halfvec_not_ready` after a cached ready) is covered by the unit test only. On the fixture, the readiness cache is reset per request, so the race cannot be produced end to end.
5. **Full vitest:** the Python-arm failures are environmental (wheel download through the proxy) and are recorded in the Gates table, not fixed. The live-service gates (G12-FIX-3 on the real sites, plan 12-11) are out of scope ($0 rule).
6. **State files:** `STATE.md`, `ROADMAP.md` and `REQUIREMENTS.md` were not updated. This is a proposed milestone (`.planning/proposed/v6.0-domain-sites/`), and its plan progress is not tracked in the active roadmap.

## Threat Flags

None. No new endpoint or trust boundary. The storage choice comes only from server configuration and database state.

## Known Stubs

None.

Cost: $0. No paid calls, no hosted database access, no migration applied anywhere.

## Self-Check: PASSED

- FOUND: tests/rag/backend/legacy-dense-storage.test.ts, tests/rag-e2e/halfvec-legacy-retrieval.test.mts
- FOUND commits: fafa83af, b4376b77, d9c8141e, 51bf6b47, 5847fb43
