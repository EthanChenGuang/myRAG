---
phase: 12-halfvec-vector-storage
plan: 07
status: complete
branch: exec/12-07
base: c8616fce0e88834572dd9378433204fa7ed940d9 (exec/12-03)
requirements: [VEC-05, VEC-02]
---

# 12-07 SUMMARY: the v2 read switch, the fallback and the Python mirror

## Integration

Branch `exec/12-07` starts from `exec/12-03` @c8616fce. These were merged with `--no-ff`, each sha checked after the fetch:

| Branch | sha |
| --- | --- |
| exec/12-04 | 3d021456 |
| exec/12-05 | 64d7f420 |
| exec/12-06 | 3ac9565b |
| fix/12-02-followup | d6c4990b |

There was one conflict, in `tests/rag-db/access-retrieval-functions.test.mts`, and I kept both sides:

- 12-04's `hybrid_search_chunks` count of 29 arguments;
- 12-05's `match_documents_by_workspace` count of 8 and `match_document_chunks` count of 6.

`0409` merged cleanly.

## Pre-existing rag-db failures, fixed (tests only, no migration changed)

| Test | Cause | Fix |
| --- | --- | --- |
| `chunking-purge` | The 1047 inventory row `rag_chunk_halfvec` had no stated handling. | Added `rag_chunk_halfvec: 'cascade_from_chunks'`. |
| `ingestion-schema` (0351 re-apply) | The re-run list stopped at 1046. | Added 1047, 1048, 1049 and 1050, as their re-run rules require. |
| `phase32-migrations-apply` | The restore list lacked 1047 (inventory after 1038), 1049 (`match_document_chunks` after 0930) and 1050 (after 1047). The 1050 functions also carry `statement_timeout=120s`. | Added the three files to the list, and the six 1050 functions to `OWN_TIMEOUTS` in `tests/helpers/large-version-writers.ts`. |
| `phase32-columns-checks` (found in the sweep) | The 0801 re-run list lacked 1048, 1049 and 1050. | Added them. |
| `phase9-purge` (found in the sweep) | The "every 1021 inventory row unchanged" comparison counted the two rows 1047 adds. | Those two rows are now set aside in the comparison. |

All of these pass in both modes.

## What was built

- `src/lib/rag/halfvec/readiness.ts` provides `halfvecReady`, `dropHalfvecReady`, `countReadyHalfvecTenants` and `resetHalfvecReadyForTests`.
  - It calls `rag_halfvec_status` and reads ready only when the status is `ready` and `index_valid` is true.
  - Answers are cached per tenant for 60 s (at most 1,000 entries). It never throws, and an aborted read is not cached.
- `src/lib/rag/backend/types.ts` adds `DenseStorageOutcome` (`halfvec | unavailable`) and `BackendLegsMeta.denseStorage`.
- `src/lib/rag/backend/pgvector.ts`:
  - `DenseScanArgs.denseStorage` makes `buildRpcArgs` append `p_dense_storage: 'halfvec'` as the last key. The key is not in `DENSE_ONLY_ARGS`, so it reaches the BM25 call through `bm25ArgsFrom`.
  - `HalfvecNotReadyError` is thrown by `hybridRows` and `bm25Rows` when the error contains `halfvec_not_ready`. `bm25Rows` rethrows it rather than mapping it to `bm25_failed`.
  - `searchWithBm25` now settles both calls (`Promise.allSettled`) before it throws, so no promise is left unobserved.
  - `search` takes this path only when `RAG_DENSE_STORAGE=halfvec`, the request is on the legacy profile and it carries a query vector:
    - It reads readiness. A ready tenant gets the argument and meta `halfvec`; any other tenant gets today's arguments and meta `unavailable`.
    - On a refusal it drops readiness, logs one warning (tenant hash only) and runs the whole search once more without the argument (meta `unavailable`). A second refusal is thrown.
- `src/lib/rag/v2/stages/search.ts` exports `DENSE_STORAGE_HALFVEC`, `DENSE_STORAGE_UNAVAILABLE` and `denseStorageCode`.
  - A wrapper collects `meta.denseStorage` from every backend call of a request. It wraps the request only while the switch is on.
  - The outcomes reduce to one detail code per request, with `unavailable` winning, joined into both detail paths. The code never sets the stage to `degraded`.
- `src/lib/rag/v2/startup.ts` logs one `[RAG Config]` line with the count of tenants that have a ready copy. It logs only when the switch is on.
- Python mirror:
  - `RetrieveScanArgs.dense_storage: Literal["halfvec"] | None = None`.
  - `build_hybrid_args` adds `p_dense_storage` last, as `buildRpcArgs` does.
  - The parity case `dense_storage_halfvec` changes `rpc-args.json` by **+90 / -0** lines. Every other case is unchanged.
  - `tsArgs` passes `scan.dense_storage` through the real backend (config switch plus a ready status answer).
- The seam refuses `RAG_DENSE_STORAGE=halfvec` with the unsupported code `dense_storage_halfvec`.
  - It is added to `PYTHON_CORE_UNSUPPORTED_CODES` and to both `python-runtime-capabilities.json` files, which stay byte-equal.
  - The same check covers the production Python runtime, so a chat request under `RAG_RETRIEVAL_RUNTIME=python` with halfvec stays on TS.

## Files changed by `npm run gen:schemas`

- `rag-sidecar/schemas/RetrieveSearchPayload.schema.json`
- `src/lib/rag-eval/contracts.generated.ts`
- `tests/fixtures/contracts/samples.json`: not in the plan's file list. The RetrieveRequest sample now serializes `"dense_storage": null`, and its sample token hash changed with it.

## Codes and their tests

| Code / behaviour | Tests |
| --- | --- |
| readiness | `tests/rag/halfvec/readiness.test.ts` (8) |
| `p_dense_storage`, off byte-identical, refusal retry, BM25 refusal, no second retry, no vector, code reduction, startup line | `tests/rag/backend/dense-storage.test.ts` (15) |
| `dense_storage_halfvec` / `dense_storage_unavailable` end to end, unavailable result equals float4, not degraded | `tests/rag-e2e/halfvec-v2-retrieval.test.mts` (4) |
| parity `dense_storage_halfvec` | `tests/rag/v2/python-parity-args.test.ts` (35), `rag-sidecar/tests/test_retrieval_args.py` |
| seam code `dense_storage_halfvec` | `tests/rag/v2/python-core-seam.test.ts`, `tests/rag/v2/python-capabilities.test.ts` |

## Gates

| Gate | Result |
| --- | --- |
| `npm ci` | ok |
| Plan verification: `tests/rag/halfvec` + `tests/rag/backend` + python-parity-args/bm25 + python-core-seam + python-capabilities + search-lexical-scoring | all pass |
| `uv run --directory rag-sidecar pytest -q` on the three retrieval files | 179 passed |
| Full sidecar pytest | 4,419 passed. 19 failures and errors, all in preflight modules that need pypdfium2, docling_core or tiktoken, which are not installed here. |
| `npm run gen:schemas` | committed; a second run gives no diff |
| `check-migration-numbers`, `check-config` (311), `check-rag-boundary` (3,600 files), `check-zod-isolation` | ok |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run lint` (repo-wide) | Fails, as before this work: 17,023 errors. The new files add none. The 3 errors in touched files (`_ignored`, `_versionScope`) were there at the base. |
| Smoke `npm run test-rag -- --fixture-mode prechunked` / `ingest` | both PASS, absolute gate PASS, `paired.all_zero: true` |
| `tests/rag-e2e/defaults-equal-*.test.mts` (7 files) + halfvec e2e + lexical-bm25-pipeline | 82/82 pass. Phase 5.4 needed `git fetch --unshallow` first; in the shallow clone its recorded commit was missing (`commit_not_ancestor`). |
| `npx vitest run`, 4 shards | 23,913 passed, 178 skipped. One file fails: `tests/rag/embeddings/finetune-probe-parity.test.ts` needs numpy in the uv eval environment. |

**rag-db sweep** (`node --import tsx --test tests/rag-db/*.test.mts`, concurrency 3):

- The first run was stopped at the 2-hour limit after 502 top-level suites (alphabetically through `parents-*`): 3,672 subtests passed, 10 failed.
  - All 10 are in `ingest-identity-async` and `ingest-mode-routing`, where the async worker leaves jobs `queued`.
  - Both fail the same way at the base c8616fce, so they came before this work. They are not in scope.
- The second run covered the remaining 182 files (`parents-*` onward): 3,518 tests, 3,498 passed, 4 failed.
  - The 4 failures were `phase32-columns-checks` and `phase9-purge`, now fixed: 52/52 on rerun.

## Deviations

1. **TDD order:** I wrote the code with or before its tests, not as red-first commits. Tasks 1 and 2 share one feature commit.
2. **Query-vector guard:** the readiness read and the argument also require a query vector, besides the switch and the legacy profile. A lexical-only request reads no readiness and records no code.
3. **Lazy import:** `LEGACY_PROFILE` is imported lazily in `pgvector.ts` (the file already loads RAG-config readers lazily). The float4 path loads nothing new.
4. **Stage wrapper:** the search stage passes `status` and `detail` to `runStage` while the switch is on, with status `ok` unless an existing condition degrades it.
5. **Extra test files touched:** `python-core-seam.test.ts`, `python-capabilities.test.ts`, `tests/helpers/large-version-writers.ts`, `phase32-columns-checks.test.mts`, `phase9-purge.test.mts` and the three catalog suites above.
6. **Extra generated file:** `tests/fixtures/contracts/samples.json`, rewritten by `gen:schemas`.
7. **Unshallowed clone:** the local clone was unshallowed to run the Phase 5.4 defaults-equal suite.

Cost: $0. No paid calls and no hosted database access.
