---
phase: 09-structure-time-reference-capabilities
plan: 15
status: complete
requirements: [CAP-08]
branch: exec/09-15
base: 90393042f (ci/merge-train-100d, as dispatched; holds 09-02, 09-03, 09-08, 09-09, 09-10, 09-13 and 09-19)
---

# 09-15 SUMMARY: the reference leg, list ref:0 (CAP-08)

Executed on Opus. No migration, hosted database, paid call, deploy, force-push or PR.
**Start commit:** `90393042fe20ecf5de69801796ffc561280e68f9` (the dispatched base; `origin/ci/merge-train-100d` has moved on to `202d0622`, and this sha is its ancestor).

## Commits

| Task | RED | GREEN |
|------|-----|-------|
| 1 list ref:0, own row builder, weight N9-1, stand-down when alone | 6dcf9cab9 | 33d7dc858 |
| 2 reserve N9-2, narrowing stand-down, document ids, identifier repeat lookup, voice | 2aeef3885 | 084f236db |
| 3 referenceKeys routing, external backends degraded, eval trace block | 7358a01f2 | 453a55104 |
| Python runtime refuses resolved rows (`reference_keys`), see deviation 2 | (cases in the seam tests) | 74e68c028 |
| Boundary fix: numbers loader through `@/lib/rag` | | ac91750ec |

RED commits failed on assertions only (8/10, 13/24, 9 failing respectively), never on missing modules.

## Names consumed (as found in the dependency SUMMARYs; no name differed)

- 09-02: `V2Config.referenceKeys`; stage `reference_lookup` (registered; timeouts chat/embed/media 1000 ms, eval 60000 ms; disabled with the switch off).
- 09-03: `RagTrace.reference` (`TraceReference`): `resolve` (`matched`, `resolved`, `unresolved`, `ambiguous`, `doc_only`, `capped`, `timed_out` only when true), `leg` (`chunk_ids` ≤ 50, `leg_only`, `reserved`, `stood_down`), `expansion` (`appended_chunk_ids` ≤ 10, `appended_tokens`, `budget_tokens`); the route validates the whole trace with `RagTraceSchema`, so a 200 proves the block fits the contract.
- 09-08: `referenceKeysParams()` → `refListWeight` (2.0), `refReserveSlots` (2), `expansionTokenBudget` (800); `setReferenceKeysParamsForTests` in tests.
- 09-10: `rag_reference_lookup` row columns (`ref_index`, `match_kind`, `match_depth`, `doc_key`, `unit_path` and the hit columns with the document fields).
- 09-13: `QueryStagesOutput.references` (`ReferenceResolveOutcome` with `rows`, `lookup` = `{ refs, limit, versionScope?, effectiveOn?, documentIds?, chunkingOverride? }`), `ReferenceLookupRow`, `lookupReferences`, the `reference_resolve` counts.

## What was built

- `search.ts`: `REFERENCE_LIST_ID = 'ref:0'`, `REFERENCE_LIST_MAX = 10`, `REFERENCE_LEG_ALONE`, `REFERENCE_LEG_NARROWED`; `hitFromReferenceRow` (similarity and lexical score null, section path `[]` for null, document fields from the row, `dupClusterId`/`isCurrent`/`documentVersion` by pgvector's rule); `referenceRankedList` (plan decisions 2 and 3: `ref_index`, `exact` < `ancestor` < `descendant`, `chunk_index`, `chunk_id`; one row per chunk; at most 10; a chunk any other list found keeps that list's hit with the rank replaced, so the `rrf` first-seen hit is the same either way); `referenceLegStandsDown`; `reserveReferenceHits`; the `reference_lookup` stage inside `runLegs` (counts `rows`, `leg_only`, `shared`); `SearchStagesInput.references`.
- `pipeline.ts`: passes `query.references` only when present.
- `backend/types.ts`: `BackendCapabilities.referenceKeys?`, `BackendSearchRequest.referenceKeys?: true` (routing only; no backend reads it in `search`). `pgvector.ts`: one line `referenceKeys: true`. `registry.ts`: both functions over `Pick<…, 'versionScope' | 'identifiersNorm' | 'referenceKeys'>`; `requiredCapabilities` adds `referenceKeys`.
- `fusion/dedupe.ts`: `DedupeCounts.ref_reserved?` (deviation 3).
- Eval route: `referenceTrace(result)` spread beside the attribute block for v2 results.

## Decisions (plan decisions 1–4 as written; these under standing authority)

1. **Order of the stand-down checks:** spec disabled (runStage records `disabled`) → narrowing filter (`reference_leg_narrowed`) → no other candidate (`reference_leg_alone`). An outcome without rows writes no record (D-28).
2. **No duplicate record in the identifier round:** when the identifier-filtered round finds nothing, the search reruns unfiltered at once; the leg records only in the round that is kept (the filtered round with candidates, or the fallback round). The test asserts exactly one `reference_lookup` record after a fallback.
3. **Stand-down basis is `appliedFilters`** (the filters the search actually applied, after the attribute fallback), the same object the exact-id and table legs read. Document ids are re-checked against `appliedFilters.documentIds`.
4. **The routing field** is set whenever the outcome has rows for chat, embed or eval, before the stand-down rules run (the route is chosen before the legs), so a request whose leg later stands down is still served by pgvector on an external backend. Requests without resolved rows route as today (tested for Qdrant: the external backend serves, record `ok`).
5. **Reserve placement:** the reference reserve replaces the lowest entries *ahead of* the terminology reserve's tail (`alreadyReserved` entries at the end are kept), then appends its own hits last in ref:0 order; a row counts as leg-only only when its fused `ranks` name `ref:0` alone.
6. **`known` hits** for the shared rule come from the variant legs first, then the exact, table, domain, translation, term and soft-attribute lists (a table or exact hit keeps its own row, as the plan's "another list also found" reads).

## Readers of the similarity field (correction 1) and what each does with a leg-only hit

| Reader | With a leg-only hit (`similarity: null`) |
|--------|-----------|
| `refusal/floor.ts` `similarityFloor` | skips null; the decision rests on the other candidates (the leg never stands alone, so `no_dense_similarity` cannot arise from it) |
| `rank.ts` `legacyPoolMembers` | requires a `dense:<i>` rank and a non-null similarity: excluded; `legacyExactRows` reads only `exact_id` ranks |
| `rank.ts` `bestDenseSimilarity` | skips null |
| `rank.ts` `floorSimilarity` (layer on) | reads `standaloneSimilarity`, which `withStandaloneSimilarity` sets to 0 for a chunk the standalone dense leg missed: below every floor |
| `rank.ts` `legacyEvidenceText` | reads pool members only: none from the leg |
| `context.ts` `fusedToCandidate` | maps null to `Candidate.similarity = 0` (unchanged file); `context/relevance.ts` is not applied in v2 |
| **`rank.ts` `identifierMatchRecord`** (not a similarity reader; flagged) | under an applied identifier filter it answers when *any* candidate's text carries an asked identifier. A leg-only chunk that carries it while no other candidate does would turn a refusal into `identifier_match`. The leg's rows in that case come from the identifier-filtered repeat lookup. Not changed (rank.ts is out of bounds); for the orchestrator/owner to decide whether G9-C-4 must also hold there. |
| **Rerank threshold gate** (hosted reranker, calibrated cell; flagged) | a leg-only hit is reranked like any candidate and its rerank score can clear the threshold. Default `RAG_RERANKER=none` does not reach this; same standing as a lexical-only hit today. |

No reader treats a null similarity as evidence, so the task was not stopped.

## Plan 09-19

On the base (09-19-SUMMARY present). Its edits to `pipeline.ts`, `backend/types.ts` (`RetrievalFilterInput.asOf`) and the eval route were kept; the version scope the leg uses is the effective one (09-13 reads `effectiveVersionScope`, which carries the as-of range).

## Index amendment for pgvector.ts (as found)

`PGVECTOR_CAPABILITIES` is `Readonly<Required<BackendCapabilities>>`; adding the optional capability without the line fails tsc. One line added, as the index row 22 says. Weaviate and Qdrant adapters declare `{ accessFilter: true }` only; untouched (`grep referenceKeys` on both = 0).

## Stated exception to "no second call"

While the identifier document filter is in force (found identifiers, filtered round with candidates), the stage calls `lookupReferences` once more with the outcome's `lookup` arguments plus `identifiersNorm`, on the admin search client, with the request's access filter and scope, and builds the list from those rows. The fallback round (and any request without the filter) uses resolve's rows and makes no call. Tested: exactly one `rag_reference_lookup` call with `p_identifiers_norm`, `p_refs` and `p_limit` equal; zero calls after the fallback.

## Deviations

1. **Eval trace cases in their own file** `tests/rag/eval-route-reference.test.ts` (4 cases), not in `reference-leg.test.ts`: the route harness mocks `@/lib/supabase` and `@/lib/rag` for the whole file, which the search-level cases must not inherit.
2. **Python retrieval runtime (not in the plan's file list):** `SEARCH_INPUT_DISPOSITION` in `src/lib/rag/v2/python-core.ts` must classify every `SearchStagesInput` member (tsc fails otherwise). The sidecar does not build ref:0, so `references` with rows under `RAG_REFERENCE_KEYS` is refused with the new code **`reference_keys`** (after `attributes` in the closed list) and the request is served by TS v2, as AGENTS.md requires ("or the capability declared unsupported"). Added to `config/rag/python-runtime-capabilities.json` and its sidecar copy (kept equal; `version` unchanged since Python's supported set did not change), with a refusal case in `python-core-seam.test.ts` (21 codes, 27 members, `config.v2.referenceKeys` and stage `reference_lookup` classified) and `python-capabilities.test.ts`.
3. **`DedupeCounts.ref_reserved?`** added in `src/lib/rag/fusion/dedupe.ts` (one optional field, like `term_reserved`).
4. **`referenceKeysParams` exported from `@/lib/rag`** (`src/lib/rag/index.ts`): the boundary check refuses the deep import in the eval route.
5. **Test fake fixed between RED and GREEN of Task 2:** the RED fake backend declared no capabilities, so the identifier round was routed away from it; the GREEN commit gives the pgvector fake pgvector's capabilities.
6. **Refusal-equality cases (a)–(d)** run search then rank (`runSearchStages` → `runRankStages`, as the pipeline does) rather than through `runRetrieval`, because `runRetrieval` would need a planted rule set, matcher and lookup to produce an outcome; each case asserts the decision and reason equal the switch-off run and that the leg-only chunk was among the judged hits only with the switch on.

## Gates (all run on ac91750ec, foreground or watched to the end)

| Gate | Result |
|------|--------|
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no Phase 1 type errors |
| Plan verify vitest set (reference-leg, request-fields, lexical-params, external-backend, exact-id-rrf, refusal-routing, search-stages, search-terminology-reserve, variant-filters, identifier-rank, search-backend, search-version-scope, eval-route-attribute-filter) + eval-route-reference | all pass (reference-leg 27, eval-route-reference 4) |
| `npx vitest run tests/rag` (full: `backend/types.ts` is a shared type) | 816 files passed, 4 skipped; 16940 tests passed, 177 skipped; 0 failed (run with `SSL_CERT_FILE`/`UV_SYSTEM_CERTS` and `rag-sidecar` synced, so `python-core-seam` 260/260) |
| `node --import tsx --test` defaults-equal-phase9, phase54, phase53 | 47/47 (after `git fetch --unshallow`) |
| Smoke tier prechunked (`eval/out/09-15`, `--gates-report-only false_refusal_rate`) | exit 0, `paired.all_zero == true` |
| Smoke tier ingest (`eval/out/09-15-ingest`) | exit 0, `paired.all_zero == true` |
| check-rag-boundary, check-config, check-language-literals, check-settings-classification, check-identifier-domain-words, check-zod-isolation | all ok |
| Acceptance greps (all tasks), adapter guard 0, `leg_weights?.ref` 0 | pass |
| `git diff --quiet 90393042f..HEAD -- rank.ts refusal/ context/ terminology/reserve.ts` | exit 0 |
| eslint on touched files | only errors/warnings already on the base (`_`-destructures and `runAgainstSignal` in search.ts); two warnings on parameter names in test function types |

No SQL touched (no migration); no Python changed beyond the capability JSON copy.

## Owner / orchestrator items

- The two flagged readers above (`identifierMatchRecord` under the identifier filter; the hosted rerank threshold gate) can let a leg-only chunk take part in an answer decision; neither reads the null similarity. Decide whether G9-C-4 must also cover them (would need a rank.ts change, out of bounds here).
- Weaviate and Qdrant tenants with `RAG_REFERENCE_KEYS` on are served from pgvector (degraded) whenever a reference resolves; expected by D-29.
