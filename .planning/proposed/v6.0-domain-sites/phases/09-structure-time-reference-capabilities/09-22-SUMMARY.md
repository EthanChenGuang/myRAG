---
phase: 09-structure-time-reference-capabilities
plan: 22
requirements: [CAP-05, CAP-10]
status: complete-with-deviations
branch: exec/09-22
base: origin/ci/merge-train-100e @ 559ce3e1f (holds 09-15 and 09-19)
---

# 09-22 SUMMARY: an as-of date limits every leg before ranking

Under an effective as-of date D, the search stage now does three new things. Every variant, binding leg and translation leg reads D. The capped candidates go through the new `rag_as_of_valid_chunks` (migration 1041) in place of `rag_source_recheck`. The trace carries `as_of` / `as_of_ignored`. Without an as-of date every leg is called exactly as before. A plain `versions` request is also unchanged.

Executed on Opus.

## Migration number

**1041**, as the dispatcher assigned (it had confirmed the number free, and `e49128ba` on origin is another session's empty placeholder). The claim commit `0744b6e3e` holds a header plus `SELECT 1;` and was pushed before the body commit `b6a64708f`. `check-migration-numbers` passes. The full origin scan of step 1 was not rerun; the dispatcher's check stands in for it.

## Names read from earlier plans

- 09-02: `config.v2.asOfFilter`.
- 09-19 (`src/lib/rag/query/filters.ts`): `RetrievalFilterInput.asOf`, `effectiveAsOf(config, profile, filters, channel)`, `AS_OF_APPLIED` and `AS_OF_IGNORED`. The two constants are imported and re-exported from `search.ts`, not redefined. The 09-19 parser turns `asOf` into `versionScope {D, D}`.
- 09-07: `rag_as_of_valid_chunks` is already FILTERED in the sentinel, optional in `rag_access_readiness`, and in `TABLE_LOOKUP_RPCS`. Neither file was edited, and the sentinel and readiness tests pass against the new body.
- 09-13 / 09-15: `ref:0` rows come from `lookupReferences` with the **effective** version scope (09-13 reads `effectiveVersionScope`, which carries the as-of range). So `ref:0` is **not** in the fail-safe predicate, and the purity test shows `ref:0` returns only the valid version.

## Commits

| Step | Commit |
|---|---|
| Number claim | 0744b6e3e |
| Task 1 point A: migration body + SQL block (RED checked: 19/19 fail on the placeholder) | b6a64708f |
| Task 1/2 RED: search-stage unit tests + `as-of-check.ts` client (13/18 fail on the base) | 3af6048bb |
| Task 1/2/3 GREEN: search.ts, binding-legs.ts, python-core.ts refusal | 1cb90075a |
| Task 2: per-leg purity block | 38c5e33fb |
| Task 3: embed rows | d6902dc1e |

## What was built

- **`rag_as_of_valid_chunks(text, uuid[], date, text[], boolean)`**: SECURITY INVOKER, `search_path=''`, `rag_assert_tenant_key` first, the tenant compared on chunk and document, and the 1023 access guards. It refuses a NULL date and more than 500 ids (22023). It keeps the current version, or a superseded one that passes `rag_version_history_ok` and is not provisional, and only if `rag_version_period_ok(..., D, D)`. Revoked from PUBLIC/anon/authenticated and granted to service_role. It redefines nothing, adds no table or index, has no 0410 row and no allow-list entry, and applies twice cleanly.
- **`src/lib/rag/retrieval/as-of-check.ts`**: `AS_OF_CHECK_MAX_IDS`, `asOfValidChunks` (batches of 500; key, access and date from the verified scope) and `runAsOfCheckStage`.
  - The stage is named `source_recheck`, with counts `as_of_drop` and `checked`, detail `as_of=<D>`, and no recheck marker, so there is never a `stale_index_drop`.
  - Fail-safe: when the stage is disabled, skipped, times out or fails, items found only by unfiltered lists are dropped and the rest are kept.
  - Log line: `[Document Search] As-of check dropped candidates` with counts only.
- **`search.ts`**:
  - `LegVersionState` and `versionStateFor(asOf)`; `runLegs(identifiersNorm, legCodes, state)`.
  - Under D: every variant (a sub-question with its own scope included) searches `{D, D}`; binding legs get `versionScope {D, D}`; translation legs get `{...roundFilters, effectiveOn: D}` while the shared filters stay untouched.
  - The as-of check replaces the source recheck whatever `RAG_SOURCE_RECHECK` says.
  - Codes: `as_of`, plus `as_of_ignored` only while `config.v2.asOfFilter` is on.
  - Exports `isAsOfUnfilteredList` and `asOfUnfilteredHit`.
- **`binding-legs.ts`**: optional `versionScope` on `RunBindingLegsInput`, spread into the request only when set.
- **Backend route** (D-29): unchanged. The existing version-capability routing already serves an as-of request on pgvector with `backend_field_unsupported` and a degraded stage. A unit case confirms it, and the as-of check still runs.

## For plan 09-24

- Leg-run state: `LegVersionState { asOf: string | null; versions: { scope; ignored }; historyScope; versionScopeArg; anyHistoryScope; scopeForVariant(variant) }`.
  - Build it with the internal `versionStateFor(asOf: string | null)` inside `runSearchStages`, and pass it as the 3rd argument of `runLegs`.
  - `versionStateFor(null)` gives today's values from the request's effective version scope. Note: under an honoured as-of date, `retrievalFilters.versionScope` is already `{D, D}`, so a rerun "without a date" must also drop that scope if it should read current versions.
  - The final check uses `versionState`, the state of the first run.
- Fail-safe predicate: `asOfUnfilteredHit(row: FusedHit) = Object.keys(row.ranks).every(isAsOfUnfilteredList)`, where `isAsOfUnfilteredList(id)` is true for `dense_tr:*` and `lexical_tr:*`.

## Measurements

The translation leg returned the undated later document (created 2025-08-01). That happened 12 times per mode (6 asked dates before 2025-08-01 × RAG_EFFECTIVE_DATES off/on), and the as-of check removed it all 12 times. No SQL leg returned a wrong-version chunk.

## Deviations

1. **Part two of the purity test is reduced.** The plan asks for `runRetrieval` with every list switch on in turn, reading `candidates[].legs`. That was **not built** for term:0, attr:0, dense_domain, translations, ref:0 or BM25. What exists instead:
   - Part one calls every SQL leg through the real TS leg functions on PGlite, in both modes, with RAG_EFFECTIVE_DATES off and on: pgvector `backend.search` dense, lexical ts_rank_cd and BM25 (statistics enabled; asserts BM25 served), `runBindingLegs` with a bound doc type, `searchTranslations`, `exactIdStage`, `tableLookupStage` and `lookupReferences`. A restricted copy and the second tenant's copy are present, unknown list ids fail, and the as-of check is applied over the union.
   - The search-stage unit tests cover the wiring, including the RAG_SOURCE_RECHECK on/off matrix.
   - The embed route rows run the whole pipeline.
   - The families seen are the 8 SQL families. term:0 and attr:0 are variant searches over the same `hybrid_search_chunks` SQL with the same scope argument, and they were not run separately.
   - A full `runRetrieval` matrix is follow-up work.
2. **The embed positive row asserts less than the plan.** The plan expects the valid superseded text to reach the model. It does not, and this is **pre-existing**: a superseded version keeps no vector (D-58). Reached only by the lexical leg, it has no similarity, so the similarity floor refuses it and assembly drops it. A plain one-day `versions: {from: D, to: D}` request (no as-of) gives the same `empty` result; I checked this in the same fixture. The row therefore asserts: `as_of`, the check record `as_of=D`, and no current, provisional or foreign text in candidates or the prompt. **Finding for the dispatcher:** point-in-time answers about a superseded-only version cannot surface in balanced embed/chat today; the cause is the version-scope path (D-58 plus the refusal floor), not this plan.
3. **Outside the file list: `src/lib/rag/v2/python-core.ts` and `tests/rag/v2/python-core-seam.test.ts`.** The Python runtime now refuses any as-of ask with `version_scope`, so TS serves it: the as-of codes and the check are TS-only. Without this, an ignored as-of ask on the Python runtime would miss `as_of_ignored`. Added: a refusal case and the `config.v2.asOfFilter` classification, which the seam test requires.
4. **TDD order.** The binding and translation code landed in the same GREEN commit as the Task 1 code; one RED commit covers the unit cases of all three tasks. The purity and embed tests were written after the code and passed first time.
5. **Environment.** `uv sync` needed `SSL_CERT_FILE=/root/.ccr/ca-bundle.crt` (proxy CA); with it, the python-core-seam worker suites pass. The rag-db tests set the fixture placeholder env (`fixtureProcessEnv`) in process, because `env.ts` validates it at import; no request leaves the process.

## Gates run

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: no errors.
- `npx vitest run` on 41 files (every test importing `v2/stages/search`, `v2/stages/binding-legs`, `retrieval/as-of-check`, `v2/python-core` or `query/filters`, plus translation-seam, binding-legs-pipeline, search-backend and source-recheck): 1139 passed, 2 skipped.
- `node --import tsx --test`, foreground, both modes: as-of-legs, source-recheck, version-scope, version-scope-e2e, binding-leg-two-tenant, translations-two-tenant, search-path-empty, definer-search-path-pglite, base-invoker-grants, purge-grants, schema-equality, access-catalog-sentinel and access-readiness gave pass 233 / fail 0. embed-version-scope: pass 2 (both mode children) / fail 0.
- `npm run test-rag -- --out eval/out/09-22`: gate PASS, `paired.all_zero == true`. `--fixture-mode ingest --out eval/out/09-22-ingest`: gate PASS, `paired.all_zero == true`.
- `tests/rag-e2e/defaults-equal-phase9.test.mts`: pass 17 / fail 0.
- check-rag-boundary, check-config, check-language-literals, check-settings-classification, check-identifier-domain-words and check-migration-numbers: all ok.
- Frontend gate: SKIP (no UI file changed).

## Operator actions

- Apply 1041 live (step S33-1 of plan 09-33). It needs no re-run rule.
