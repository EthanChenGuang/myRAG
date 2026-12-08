# Phase 9, plan 09-35: as-of purity through `runRetrieval` (test only) - Research

**Researched:** 2026-12-08, on branch `plan/09-as-of-superseded` at `fe4596b2` (the 09-22 code and tests are on the tree)
**Domain:** a test-only matrix on PGlite; no product code, no migration, no config change
**Confidence:** HIGH for the harness and for every list family (each was run); MEDIUM for the run time on CI runners (measured in this container only)

## Summary (10 lines)

1. Part two of the 09-22 purity test can be built cheaply. All ten list families of rule G9-B-2 were made to appear in `candidates[].legs` through the real `runRetrieval` on PGlite (five of them in both deployment modes). The code can build an eleventh, eval-only list, `dense_domain_control:`, which the rule does not name.
2. Best harness: `createEmptyFixtureDatabase` + `startFakeEdge({ recordRpcArgs: true })` + `setRagDepsForTests({ ragEnv, adminClient, embedder })` + a recording wrapper on the pgvector backend + profile `eval`.
3. It is fast: an empty database with every migration is ready in 3.2 to 4.4 s, the app import takes 1 to 3 s, one `runRetrieval` call takes 10 to 70 ms. The full cross of the rule (2 modes x 2 x 2 x 11 rows x 7 dates = 616 calls) fits in about one minute.
4. Use profile `eval`, never `chat`: the fixture embedder scores under the similarity floor, the request is refused, and `chat` then returns no candidates, so a chat row passes without testing anything.
5. Several lists silently do not run unless the row is set up exactly: the binding leg (its switches come from another env source), `ref:0` (never runs alone), `exact_id` and `table:0` (stand down whenever `RAG_EFFECTIVE_DATES` is on), and the translation, `attr:0` and binding lists (they exist only on dates inside the current version's period).
6. "Returned" and "handed to rerank" are both observable without touching product code: the backend wrapper gives the raw leg returns, the recorded arguments of `rag_as_of_valid_chunks` give the capped candidates before the check, and the eval result gives the candidates after it.
7. The 09-22 measurement was reproduced through `runRetrieval`: only the translation leg returns a wrong-version chunk (the undated later document), and the as-of check removes it (`as_of_drop: 1`). The fail-safe also works end to end with `RAG_DISABLED_STAGES=source_recheck`.
8. A real negative control exists per list: the same row without the as-of date returns the tempting chunk under that list id.
9. Proposed files: `tests/rag-db/as-of-retrieval-matrix.test.mts` and `tests/helpers/as-of-matrix.mts`. No Phase 9 plan owns either. CI picks the test up by glob; no workflow or list file needs an edit.
10. One finding outside this plan: `tests/rag-e2e/reference-unresolved.test.mts:218` fails on this tree (a stale 09-13 assertion after the 09-15 leg). Do not copy it. Owner questions: none.

**Primary recommendation:** one child process per deployment mode, one small seeded tenant, the eval profile, the row runner in a helper module so that plan 09-34 can add its row without editing this plan's test file.

How the facts below were checked: by reading the code (cited `path:line`), by running the existing test `tests/rag-db/as-of-legs.test.mts`, and by four throwaway probe scripts run from the session scratchpad against PGlite (never in the repository, no network beyond the in-process fake edge on 127.0.0.1). The probes asked three dates (2024-06-15, 2025-07-15, 2025-09-01) and the same request without a date. The probes are not an artifact; the tracer task of the plan re-establishes what they showed. Claims are tagged `[VERIFIED: read]`, `[VERIFIED: ran]` (an existing test), `[VERIFIED: probe]` or `[ASSUMED]`. `npm ci` was run in the working tree to be able to run tests (`node_modules` is ignored; `git status` stayed clean).

## Constraints that bind this plan

There is no CONTEXT.md for plan 09-35. The phase context `09-CONTEXT.md` (D-10 to D-52) stays in force and is not copied here. The constraints below come from the orchestrator's brief for this research and from the phase files.

| Constraint | Source |
|---|---|
| Test only. No file under `src/`, `supabase/`, `eval/`, `scripts/` is edited. | brief; `09-PLAN-INDEX.md:229` ("A plan that finds it must touch a file another plan of its wave owns stops that task and reports it") |
| `09-GATES.md` and `checks/` are never edited. | `09-GATES.md:3`, `09-PLAN-INDEX.md:12` |
| PGlite only: no hosted database, no paid call, no secret read. | brief; `09-PLAN-INDEX.md:20` |
| Fixtures use invented neutral nouns; no word of an example domain (D-25). | `09-PLAN-INDEX.md:18`, `09-CONTEXT.md:72` |
| `tests/rag-db/access-canary-matrix.test.mts` and `tests/rag-db/v2-two-tenant-matrix.test.mts` belong to plan 09-30 only. | `09-PLAN-INDEX.md:70`, `09-PLAN-INDEX.md:224` |
| `eval/harness/cap-fixtures.mts` belongs to plans 09-05 and 09-29. | `09-PLAN-INDEX.md:222` |
| The companion plan 09-34 adds a default-off switch; this matrix runs with it off. | brief |

## Phase requirements

| ID | What it asks of this plan | Research support |
|---|---|---|
| CAP-05 | An as-of date limits every leg, on pgvector, before ranking. | Part 2 (per list), Part 3 (oracle) |
| CAP-10 | The per-leg proof on synthetic data, both modes, two tenants. | Part 3 (dimensions), Part 4 (files) |
| Rule G9-B-2 | Quoted in Part 3. The matrix is the `runRetrieval` half of its test. | Parts 1 to 4 |

Rule G9-B-2 names `tests/rag-db/as-of-legs.test.mts` as its reader (`09-GATES.md:131`). The new file serves the same rule and does not replace that file. Whether the proof record of plan 09-31 names the new file, and whether `09-PLAN-INDEX.md` gets rows for 09-34 and 09-35, is the orchestrator's decision; `checks/plan_index_check.py --plans` compares every `09-NN-PLAN.md` beside the index with its row (`checks/plan_index_check.py:18`) [VERIFIED: read; not run].

## Project constraints (from CLAUDE.md and AGENTS.md)

- Run lint, type checks and the relevant scripts before hand-off; `npx next typegen && npx tsc --noEmit -p tsconfig.json` must pass with zero errors (AGENTS.md sections 4 and 15).
- All retrieval goes through `@/lib/rag`; tests may import below it, as `as-of-legs.test.mts` already does (`tests/rag-db/as-of-legs.test.mts:401-406`).
- Never commit secrets; tests use placeholder values (`eval/harness/fake-edge.mts:1036-1044` holds the fixture placeholders).
- Logs carry counts and ids only; the matrix prints list ids, dates and chunk labels only.
- Work starts through a GSD command; this file is the only file this research wrote.

## Part 1 - What exists

### 1.1 `tests/rag-db/as-of-legs.test.mts` (part one)

[VERIFIED: read and ran, pass 25, skip 1, fail 0, 164 s in this container]

| Aspect | Fact | Where |
|---|---|---|
| Structure | Two blocks, each a loop over both modes in one process (no child process). Block 1 tests the SQL function `rag_as_of_valid_chunks`. Block 2 calls every leg through the real TS leg functions. | `:19`, `:138`, `:335` |
| Databases | Four fixture databases: `createFixtureDatabase` with the eval corpus (single-tenant) and `createTwoTenantDatabase` (multi-tenant), once per block. | `:124-136` |
| Fixture | One lineage of three dated versions: v1 2024-01-01 to 2024-12-31, v2 2025-01-01 to 2025-06-30, v3 from 2025-07-01. Superseded chunks keep no vector. | `:105-111`, `:95-98` |
| Asked dates | Seven: 2024-06-15, 2024-12-31, 2025-01-01, 2025-03-15, 2025-06-30, 2025-07-01, 2025-09-01. Six are before 2025-08-01. | `:114-122` |
| Extras per version | chunk dates, one identifier, one table row, one translation row with its vector, one reference key row. | `:352-382` |
| Tempting rows | A copy restricted to group `g:5555...` the caller lacks; the second tenant's copy (multi-tenant); one undated current document created 2025-08-01 with a translation. | `:441-465` |
| Env | `fixtureProcessEnv('http://127.0.0.1:9')` is copied into `process.env` with `??=` before the first app import, because `env.ts` validates at import. No request leaves the process. | `:398-399` |
| Embeddings | `embedText` of `eval/harness/fixture-embedder.mts`, called directly; no embedding endpoint. | `:8`, `:46-48` |
| RPC client | `serviceRoleRpc(db)` from `eval/harness/two-tenant-v2.mts`, wrapped so number arrays go as JSON text. | `:403-420` |
| Legs called | `backend.search` dense, lexical `ts_rank_cd`, lexical BM25 (asserts `meta.lexicalScoring === 'bm25'`), `runBindingLegs` with a hand-built plan on the legacy profile, `backend.searchTranslations`, `exactIdStage`, `tableLookupStage`, `lookupReferences`. | `:476-559` |
| List ids it knows | `dense:`, `lexical:`, `term:0`, `attr:0`, `dense_domain:`, `dense_tr:`, `lexical_tr:`, `exact_id`, `table:0`, `ref:0`. | `:303` |
| Unknown list id | `familyOf` asserts that an id matches one family; otherwise `unknown list id <id>`. | `:305-309` |
| Oracle | `validOn(version, asOf)`: the registered period rule written once in the test, on dates read back with plain SQL (never through `rag_version_period_ok`). | `:319-324`, `:562-572` |
| Translation allowance | A translation list may return the undated later chunk; every other wrong-version return fails. The check is then applied to the union and must keep only valid chunks. | `:588-592`, `:601-607` |
| Coverage assertion | Eight SQL families must have returned the valid version; `term:0` and `attr:0` are not run. | `:612-616` |
| Dimensions | `RAG_EFFECTIVE_DATES` off and on (as the `effectiveOn` filter). `RAG_SOURCE_RECHECK` is not a dimension here. | `:574-575` |
| Run time | 164 s. About 35 s per database build with the corpus; the purity tests themselves take 0.4 s (multi-tenant) to 11.6 s (single-tenant, whole corpus in the tenant). | ran |

The run printed, per mode, the eight families and twelve `1` entries for "undated translation returns removed by the check", which is the 09-22 measurement (`09-22-SUMMARY.md:64`) [VERIFIED: ran].

### 1.2 The two other 09-22 tests

| File | What it covers | Where |
|---|---|---|
| `tests/rag/v2/search-as-of.test.ts` (vitest, fake backend and fake RPC) | The check runs once in place of the source recheck with `RAG_SOURCE_RECHECK` off and on; no as-of date or a `versions` range keeps the source recheck; binding legs carry the scope only under an as-of date; translation requests carry `effectiveOn = D`; a sub-question's own scope is replaced; fail-safe when the check RPC fails and when the stage is disabled; trace codes; embed rules; backend route; the switch at its default. | `:168-199`, `:216`, `:230-246`, `:260-273`, `:302-353` |
| `tests/rag-db/embed-version-scope.test.mts` (child process per mode, embed route in process) | Two 09-22 rows: an as-of date with all three switches on gives `as_of`, the check record `as_of=<D>`, no current, provisional or foreign text; with `RAG_EMBED_VERSION_SCOPE` off the request reads current versions with `as_of_ignored`. | `:390-419` |

[VERIFIED: read]

### 1.3 Existing end-to-end `runRetrieval` tests on PGlite, and the harness to reuse

About forty files under `tests/rag-db` and `tests/rag-e2e` call `runRetrieval` on PGlite. The ones that matter here:

| Test | Seeds | Harness shape | Where |
|---|---|---|---|
| `tests/rag-db/v2-two-tenant-matrix.test.mts` | every path, two tenants | Fake edge, `createClient(edge.url, ...)`, **`setRagDepsForTests({ ragEnv, adminClient })`** per row, `setRerankerFactoryForTests` with a recording fetch, fake query LLM, fixture translator. Its Phase 6.2 block uses `createEmptyFixtureDatabase` and loops both modes in one process. | `:275-341`, `:602-603`, `:1061-1086`, `:1848-1917` |
| `tests/rag-db/access-canary-matrix.test.mts` | groups, per-language documents | One shared fake edge, `useDatabase(db)` per mode, `setRagDepsForTests({ adminClient })`, env flipped on `process.env` with resets. | `:188-228`, `:135-148` |
| `tests/rag-e2e/lexical-bm25-pipeline.test.mts` | lexical statistics | **A recording backend**: `Object.create(real)` with `search` replaced, installed with `setRetrievalBackendForTests`. Asserts `lexical_scoring_bm25`. | `:84-93`, `:176-187` |
| `tests/rag-e2e/translation-legs.test.mts` | `rag_write_chunk_translations`, `rag_translation_settings` | Eval profile; `setEvalScoreCalibration` keeps the floor out of the way. Reads `dense_tr:en` / `lexical_tr:en` in `candidate.legs`. | `:63-80`, `:96`, `:185-190` |
| `tests/rag-db/terminology-tracer.test.mts` | `terminologySeed` (`seedTerminology`) | Eval route; flips `RAG_TERMINOLOGY` through `ragEnv`. Reads `legs['term:0']`. | `:21-28`, `:59-68`, `:125-131` |
| `tests/rag-db/attribute-pipeline-run.mts` (run by `attribute-filter.test.mts`) | attribute definitions, documents through the real writers | Eval route, one process per mode. `attr:0` asserted in the parent. | `:46-79`; `tests/rag-db/attribute-filter.test.mts:531-539` |
| `tests/rag-db/binding-leg-two-tenant.test.mts` | a binding row inserted directly (`activeBinding`), 1024-dim vectors, a fake embedding provider | Sets `RAG_EMBEDDING_PROFILES` and `RAG_DOMAIN_EMBEDDINGS` on `process.env` **before the first app import**. | `:17-24`, `:84-118`, `:168-175` |
| `tests/rag-e2e/reference-unresolved.test.mts` (09-13) | admin user, attribute definition, rule set, alias, key rows | `createEmptyFixtureDatabase`, child process per mode, minted scope. | `:147-175`, `:120-145` |
| `tests/rag-db/version-scope-e2e.test.mts` | a two-version lineage | Child process per mode through the eval route (`prepareInProcessEval`). | `:63-83`, `:187-210` |
| `tests/rag/v2/reference-leg.test.ts` (09-15) | none (unit) | Runs `runSearchStages` then `runRankStages`, not `runRetrieval` (`09-15-SUMMARY.md:86`). | - |

[VERIFIED: read]

**No existing test shows `ref:0` in `candidates[].legs` through `runRetrieval` on PGlite.** The probe did (Part 2). And `tests/rag-e2e/reference-unresolved.test.mts` fails on this tree: `:218` asserts "no leg yet: candidates unchanged", which stopped being true when plan 09-15 added the leg [VERIFIED: ran, single-tenant child pass 5, fail 1 at `:218:14`; both modes fail]. That file belongs to plan 09-13; it is reported here, not fixed.

**The harness to reuse** [VERIFIED: probe, both modes]:

| Piece | Call | Where it comes from |
|---|---|---|
| Database | `createEmptyFixtureDatabase({ deploymentMode })`: schema, every migration, the fixture user in multi-tenant mode, no document. Extensions `vector`, `pg_trgm`, `btree_gin`. | `eval/harness/pglite-supabase.mts:171-204` |
| Edge | `startFakeEdge({ db, recordRpcArgs: true })`: serves `/rest/v1/rpc/<fn>` from PGlite and keeps each call's parsed arguments in `edge.calls[].args`. | `eval/harness/fake-edge.mts:836-837`, `:664`, `:683` |
| Env placeholders | `fixtureProcessEnv(edge.url)` into `process.env` before the first app import. | `eval/harness/fake-edge.mts:1032-1053` |
| Admin client | `createClient(edge.url, <placeholder key>)`, given through `setRagDepsForTests({ adminClient: () => client })`. | `src/lib/rag/deps.ts:43`, `:341` |
| Embedder | `setRagDepsForTests({ embedder: async (text) => embedText(text) })`: no embedding request at all. | `src/lib/rag/deps.ts:44`; pattern `tests/rag-db/v2-two-tenant-matrix.test.mts:1911` |
| Config | `setRagDepsForTests({ ragEnv: () => rowEnv })` then `resetRagConfigForTests()`. The config is built by `loadRagConfig(getRagDeps().ragEnv())`. | `src/lib/rag/deps.ts:54`, `:290`; `src/lib/rag/config.ts:1680`, `:1840` |
| Scope | `mintScope('single', null, null)` or `mintScope('personal', userId, null)`; with `withAccess(scope, mintAccessScope('keys', ['all']))` when a restricted copy must be filtered. | `src/lib/rag/tenant/scope.ts:38`, `:64`; `src/lib/rag/tenant/access-brand.ts:34`; pattern `tests/rag-db/as-of-legs.test.mts:422-424` |
| Filters | `rag.parseRetrievalFilters({ asOf: D }, { asOfFilter: true })` gives `{ asOf: D, versionScope: { from: D, to: D } }`. | `src/lib/rag/query/filters.ts:269-279`, `:215-218`; pattern `tests/rag-db/embed-version-scope.test.mts:207` |
| Raw leg returns | A recording wrapper on the backend (`search` and `searchTranslations`). | pattern `tests/rag-e2e/lexical-bm25-pipeline.test.mts:84-93` |
| Query LLM | Not needed. The query layer stays off (`RAG_QUERY_LAYER=false`). If a row ever needs it: `setRagDepsForTests({ queryLlm })` with `createFakeQueryLlm`. | `src/lib/rag/deps.ts:73`; `eval/harness/fake-query-llm.mts:104`; pattern `tests/rag-db/v2-two-tenant-matrix.test.mts:1061-1086` |
| Reranker | `RAG_RERANKER=none`. A recording reranker needs `setRerankerFactoryForTests`; setting Cohere through `ragEnv` alone ended in `rerank_failed` in the probe. | `src/lib/rag/rerank/select.ts:134`; pattern `tests/rag-db/v2-two-tenant-matrix.test.mts:325-334` |

### 1.4 The shape of the result

- `candidates[].legs` is `Record<string, number>`: list id to the rank in that list (`src/lib/rag/types.ts:52`). It is built from the fused row's `ranks` (`src/lib/rag/v2/pipeline.ts:703`, `src/lib/rag/v2/stages/context.ts:227`) [VERIFIED: read].
- `result.candidates` is not the whole rerank input. It is the first `final_top_k` rank survivors (`src/lib/rag/v2/stages/context.ts:331-332`); `final_top_k` is 8 and `rerank_input_cap` is 75 (`eval/config/retrieval-params.json:2-13`). When the refusal stage refuses, the eval profile gets the pre-refusal ranked hits instead and every other profile gets an empty list (`src/lib/rag/v2/result.ts:341-350`, `src/lib/rag/v2/pipeline.ts:687-711`) [VERIFIED: read and probe: the same request gave one candidate under `eval` and none under `chat`].
- The eval route copies `legs` into its trace (`src/app/api/internal/rag/run/route.ts:1443`). The matrix calls `runRetrieval` directly, so it needs no route.
- `result.stages` holds one record per stage with `status`, `detail`, `counts`, `candidates_in`, `candidates_out` (`src/lib/rag/types.ts:64-79`). Under an as-of date the record named `source_recheck` carries detail `as_of=<D>` and counts `as_of_drop`, `checked` (`09-22-SUMMARY.md:42`) [VERIFIED: probe].

**Every list id the code can build** [VERIFIED: read, by grepping every `RankedList` construction under `src/lib/rag`]:

| List id | Built at | In rule G9-B-2 |
|---|---|---|
| `dense:<variant index>`, `lexical:<variant index>` | `src/lib/rag/v2/port.ts:177`, `:180` | yes |
| `term:0` | `src/lib/rag/v2/stages/search.ts:240`, `:1494` | yes |
| `attr:0` | `src/lib/rag/v2/stages/search.ts:243`, `:1513` | yes |
| `dense_domain:<doc type>` | `src/lib/rag/v2/stages/binding-legs.ts:302` | yes |
| `dense_domain_control:<doc type>` | `src/lib/rag/v2/stages/binding-legs.ts:312` (eval only, option `domainControlLeg`) | **not named** |
| `dense_tr:<lang>`, `lexical_tr:<lang>` | `src/lib/rag/v2/translation-legs.ts:167`, `:169` | yes |
| `exact_id` | `src/lib/rag/v2/stages/search.ts:1362` | yes |
| `table:0` | `src/lib/rag/v2/stages/search.ts:382`, `:1398` | yes |
| `ref:0` | `src/lib/rag/v2/stages/search.ts:384`, `:670` | yes |
| `delegate` | `src/lib/rag/v2/stages/search.ts:795`; internal, removed before the result at `:811` | never in a result |

The control leg uses the same `search` closure as the binding legs, so it gets the as-of scope too (`src/lib/rag/v2/stages/binding-legs.ts:254-271`, `:288`). The ten-family list of part one would call `dense_domain_control:` unknown. Recommendation: the matrix knows it as an eleventh family and covers it with one eval row (`options.domainControlLeg`), because the rule says "A leg the test does not know fails the test" and this leg exists in code.

**How "handed to rerank" can be observed** [VERIFIED: probe]:

| What | Source | Note |
|---|---|---|
| Raw return of each backend call | the recording backend wrapper | Covers the variant lists, `term:0`, the soft attribute search, the binding legs and the translation legs: all go through `backend.search` or `backend.searchTranslations` (`src/lib/rag/v2/stages/search.ts:942-1033`). |
| The capped candidates before the check | `edge.calls` of `/rest/v1/rpc/rag_as_of_valid_chunks`, field `args.p_chunk_ids` | Rows of `exact_id`, `table:0` and `ref:0` are fused into this set (`src/lib/rag/v2/stages/search.ts:1499-1531`, `:1592-1604`). The fixture stays far under the cap of 75. |
| The candidates after the check | `result.candidates` under profile `eval` | Complete only when `result.candidates.length` equals the `rerank` stage record's `candidates_in`. Assert that equality in every run; it fails if the list was cut at `final_top_k`. |
| Counts | `source_recheck` record: `candidates_in`, `candidates_out`, `as_of_drop`, `checked`; `rerank` record: `candidates_in` | The probe showed `source_recheck out` equal to `rerank in` on every run. |

### 1.5 How an as-of date becomes effective through `runRetrieval`

- Input: `retrievalFilters.asOf` (with the matching `versionScope`), parsed by `parseRetrievalFilters` (`src/lib/rag/query/filters.ts:215-218`).
- Decision: `effectiveAsOf(config, profile, filters, channel)` returns the date only when `config.v2.asOfFilter` is on and `effectiveVersionScope` honours the scope (`src/lib/rag/query/filters.ts:421-432`).
- `effectiveVersionScope` honours it when `config.v2.versionScope` is on, the profile is not `voice`, and for embed also `config.v2.embedVersionScope` (`src/lib/rag/query/filters.ts:439-449`).
- Switches: `RAG_PIPELINE=v2`; `RAG_LEXICAL_SEARCH=true` (else `RAG_VERSION_SCOPE` is off, `src/lib/rag/config.ts:1412-1417`); `RAG_VERSION_SCOPE=true`; `RAG_AS_OF_FILTER=true` (off without an effective version scope, `src/lib/rag/config.ts:1495-1502`); `RAG_SUPPORTED_LANGUAGES` and `RAG_PRIMARY_LANGUAGE` set (v2 needs them; the fixture env sets `zh,en,it` and `en`, `eval/harness/fake-edge.mts:1046-1047`).
- Profiles: `chat` and `eval` honour it; `embed` needs `RAG_EMBED_VERSION_SCOPE` too; `voice` never does [VERIFIED: read].
- Effect in the search stage: every variant searches `{D, D}`, the binding legs get the scope, the translation legs get `effectiveOn: D`, and the check replaces the source recheck (`src/lib/rag/v2/stages/search.ts:842-866`, `:955`, `:972`, `:1592-1605`) [VERIFIED: read and probe].

## Part 2 - Per list: what it takes to make it run in a PGlite `runRetrieval` row

Base env of every row (as-of on, nothing else): `RAG_PIPELINE=v2`, `RAG_LEXICAL_SEARCH=true`, `RAG_VERSION_SCOPE=true`, `RAG_AS_OF_FILTER=true`, `RAG_RERANKER=none`, `RAG_REFUSAL_THRESHOLD=false`, `RAG_QUERY_LAYER=false`, `RAG_SUPPORTED_LANGUAGES=zh,en,it`, `RAG_PRIMARY_LANGUAGE=en`. With this env and one seeded lineage the probe got `status ok`, candidate `v1{lexical:0=1}` on 2024-06-15 [VERIFIED: probe].

"Witness date" below means a date on which the list id must appear in `candidates[].legs` of a valid chunk. The fixture lineage is the one of part one (v1, v2 superseded without vectors; v3 current from 2025-07-01) plus the undated current document created 2025-08-01 ("late").

| List | Switches on top of the base | Seed | Copy the seeding from | The list ran when | Witness dates | Tempting chunk (seen in the probe without the date) |
|---|---|---|---|---|---|---|
| `dense:0`, `lexical:0` (`ts_rank_cd`) | none | chunk rows with `embedding` (current only) and `lexical_text` | `tests/rag-db/as-of-legs.test.mts:64-102` | `lexical:0` on all dates; `dense:0` only where the valid version is current (D-58) | lexical: all seven; dense: 2025-07-01, 2025-09-01 | v3 and late for a date in v1 or v2 |
| `lexical:0` under BM25 | `RAG_LEXICAL_SCORING=bm25` (`src/lib/rag/config.ts:858-870`) | `rag_lexstats_enable(key)` then `rag_lexstats_rebuild(key)` as service role | `tests/rag-db/as-of-legs.test.mts:466-467`; `tests/rag-db/v2-two-tenant-matrix.test.mts:110-115` | search detail holds `lexical_scoring_bm25` and neither `lexical_stats_unavailable` nor `lexical_bm25_failed`; the edge saw `rag_bm25_search_chunks` | all seven | as above |
| `dense:1`, `lexical:1` (a second variant) | none; pass `queryVariants: [{ text, language: null, kind: 'expanded' }]` in the input (`src/lib/rag/types.ts:328`, `src/lib/rag/v2/stages/query.ts:500`) | none | - | `lexical:1` on all dates | as the first row | as above |
| `term:0` | `RAG_TERMINOLOGY=true` (`src/lib/rag/config.ts:1705`) | one dictionary row: a variant that occurs in no chunk, a canonical whose tokens occur in the chunks | `seedTerminology` (`eval/harness/pglite-supabase.mts:361-384`); `tests/rag-db/terminology-tracer.test.mts:15-28` | `terminology` stage `ok` with `matches: 1`; search count `term` above 0 | all seven (a superseded chunk came back as `v1{term:0=1}`) | v3 and late |
| `attr:0` | `RAG_DOC_ATTRIBUTES=true`, `RAG_ATTRIBUTE_FILTER=soft` (`src/lib/rag/config.ts:1448-1467`) | `rag_attribute_definitions` row (`filterable = true`), `documents.attributes` value, a question that names the value | `tests/rag-db/access-canary-matrix.test.mts:455-473`; `tests/rag-db/attribute-pipeline-run.mts:46-54` | `attribute_resolve` stage `ok` with `soft_ids` above 0; search count `attribute_soft` above 0 | 2025-07-01, 2025-09-01 only | late (it carries the same value; `late{attr:0=1}` without the date) |
| `dense_domain:<doc type>` | `RAG_EMBEDDING_PROFILES=on` and `RAG_DOMAIN_EMBEDDINGS=on` in `ragEnv` **and** in the ingest env (see pitfall 2) | a scoped profile row whose `doc_types` hold the bound type, a binding row `status = 'active'`, 1024-dim `chunk_embeddings` rows for the current chunks, a fake embedding provider | `tests/rag-db/binding-leg-two-tenant.test.mts:72-76`, `:103-118`, `:168-175` | the edge saw `rag_list_embedding_bindings`; search count `domain` above 0 | 2025-07-01, 2025-09-01 only | late and v3 (`late{dense_domain:general=1}` without the date) |
| `dense_domain_control:<doc type>` | as above, profile `eval`, `options.domainControlLeg` | as above | - | search count `domain_control` above 0 [ASSUMED: read at `src/lib/rag/v2/stages/binding-legs.ts:305-312`, not probed] | 2025-07-01, 2025-09-01 only | late and v3 |
| `dense_tr:<lang>`, `lexical_tr:<lang>` | `RAG_DOC_TRANSLATION=on` (`src/lib/rag/config.ts:1768`). `lexical_tr` needs only `RAG_LEXICAL_SEARCH`, see the note below. | `rag_write_chunk_translations` (text, lexical text, vector under the legacy profile), a `rag_translation_settings` row (`enabled`, target language), source chunks in another language, a question whose language is detected | `tests/rag-e2e/translation-legs.test.mts:63-80` | the edge saw `hybrid_search_translations`; search count `translation` above 0 | 2025-07-01, 2025-09-01 only | **late: returned by the translation leg on every date before 2025-08-01 even with the date; the check drops it** |
| `exact_id` | `RAG_EXACT_ID_LOOKUP=true`; `RAG_EFFECTIVE_DATES` must be off | `document_chunks.identifiers_norm`, the identifier in the question | `tests/rag-db/as-of-legs.test.mts:353-359` | `exact_id_lookup` stage `ok` with `candidates_out` above 0 | all seven, **only with `RAG_EFFECTIVE_DATES` off** | v3 and late |
| `table:0` | `RAG_TABLE_LOOKUP=true`; `RAG_EFFECTIVE_DATES` must be off | one `rag_table_rows` row per version; a question that names two cells (`min_cells` defaults to 2, `src/lib/rag-eval/contracts.generated.ts:147`) | `tests/rag-db/as-of-legs.test.mts:360-365`; `tests/rag-db/table-lookup.test.mts:371-386` | `table_lookup` stage `ok` with `rows` above 0 | all seven, **only with `RAG_EFFECTIVE_DATES` off** | v3 and late |
| `ref:0` | `RAG_REFERENCE_KEYS=true` (`src/lib/rag/config.ts:1481-1485`) | an `auth.users` and `admin_users` row for the actor, the attribute definition the rule set names, `rag_reference_rule_set_upsert`, `rag_write_reference_keys` per version, a question that resolves **and** shares words with the chunks | `tests/rag-e2e/reference-unresolved.test.mts:37-50`, `:140-143`, `:147-166` | `reference_resolve` stage `ok` with `resolved: 1`; `reference_lookup` stage `ok` (not `disabled`) | all seven | v3 and late (`late{ref:0=1}` without the date) |

All rows above except the control leg were run through `runRetrieval`; each produced the list id on the probed witness dates and no wrong-version chunk after the check [VERIFIED: probe, single-tenant; the base, BM25, `term:0`, translation and `ref:0` rows also in multi-tenant]. The witness dates the probe did not ask (the other five of part one's seven) follow from the same code paths [ASSUMED].

Notes that correct the brief:

- **`lexical_tr:*` does not depend on `RAG_LEXICAL_TRANSLATION`.** One `hybrid_search_translations` call returns both translation lists; its lexical part is on whenever `RAG_LEXICAL_SEARCH` is (`src/lib/rag/v2/stages/search.ts:974`, `src/lib/rag/v2/translation-legs.ts:266`). `RAG_LEXICAL_TRANSLATION` turns on the `translate` stage, which adds a translated query variant, that is lists `dense:N` / `lexical:N` (`src/lib/rag/config.ts:1355`, `:1729`). A row for it needs `setTranslatorForTests(createFixtureTranslator(...))` (`tests/rag-db/v2-two-tenant-matrix.test.mts:335-340`) and adds no new list family.
- **Query-layer variants need no row.** Expand, decompose and translate variants reach the backend through the same request builder as `queryVariants` (`src/lib/rag/v2/port.ts:127-164`); the as-of scope is applied to every variant at `src/lib/rag/v2/stages/search.ts:860-863`, and the unit test covers a sub-question with its own scope (`tests/rag/v2/search-as-of.test.ts:246`). The `queryVariants` row exercises the second-variant lists without a query LLM [VERIFIED: probe].
- **The eval binding override is a shortcut.** `options.embeddingBindings` plans a binding leg without a binding row (`src/lib/rag/v2/stages/binding-legs.ts:114-115`). It worked in the probe once the profile registry was on. The real binding row worked too and is the truer path.

## Part 3 - Matrix design

### 3.1 The rule and the oracle

Rule G9-B-2, quoted (`09-GATES.md:131`):

> With the as-of filter effective, on pgvector, for every as-of request of the three-version fixture and for every leg and list the search stage runs (dense, lexical under `ts_rank_cd`, lexical under BM25, `term:0`, `attr:0`, the domain binding legs, the translation legs, exact id, `table:0`, `ref:0`): the number of wrong-version candidates returned is 0, and the number among those handed to rerank is 0. A leg the test does not know fails the test. The test runs with `RAG_EFFECTIVE_DATES` on and off, with `RAG_SOURCE_RECHECK` on and off, in both deployment modes, with a second tenant and with a restricted access group present

The registered period rule, quoted (`09-GATES.md:22`):

> Registered period rule: a version is valid from its `effective_from`, or from its creation date (UTC) when it has none, to its `effective_to` inclusive, or to the day before its successor's start when it has none, or without end (D-36).

A wrong-version candidate, quoted (`09-GATES.md:23`): "a candidate whose document version is not valid on the asked date by the period rule".

The oracle:

- A table in the test file, built at seeding time: chunk id to `{ label, from, to, successorFrom }`, where `from` is the seeded `effective_from` or the seeded creation date. The rule is one function over that table, as `validOn` in part one (`tests/rag-db/as-of-legs.test.mts:320-324`).
- It never calls `rag_as_of_valid_chunks`, `rag_version_period_ok` or `rag_version_history_ok`, and it does not read dates back from the database.
- A second set, "never a candidate on any date": the restricted copy, the second tenant's copy, a provisional superseded version, a superseded version whose content hash equals its successor's. The period rule alone would call a provisional version with a fitting period valid; the product never returns it (`09-22-SUMMARY.md:40`), so it goes in this set, as `wrongIds` does in part one (`tests/rag-db/as-of-legs.test.mts:441-449`).
- A chunk id the table does not know fails the test.

The reading of "returned" that part one already uses: a translation list may return an undated later chunk, the count is recorded, and nothing of it may be handed to rerank (`tests/rag-db/as-of-legs.test.mts:588-592`; `09-22-SUMMARY.md:64`). The matrix keeps exactly that allowance, no wider, and prints the count.

### 3.2 Fixture

One tenant per mode, with at most eight chunks that any request can return (so nothing is cut at `final_top_k`):

| Row | Purpose | Tempting for |
|---|---|---|
| Lineage: v1 (2024-01-01 to 2024-12-31), v2 (2025-01-01 to 2025-06-30), v3 (from 2025-07-01, current) | the registered three-version fixture; every chunk holds the shared words, one version marker, the identifier, the table cells, the attribute value, a translation row, a reference key row; v3 also a binding vector | every list: v3 for a date in v1 or v2; v1 and v2 for a date in v3 on the lists that can reach superseded rows |
| "late": undated current document, created 2025-08-01, same extras | the 09-22 translation finding | every list on the six dates before 2025-08-01; the translation lists even with the date |
| A provisional superseded version with a period that covers an asked date | never readable | lexical, `term:0`, `exact_id`, `table:0`, `ref:0` |
| A copy of the lineage restricted to a group the caller lacks | access | every list |
| The second tenant's copy (multi-tenant only; the single-tenant counterpart is the refusal of a personal scope, `tests/rag-db/v2-two-tenant-matrix.test.mts:1959-1963`) | isolation | every list |

Seed with direct inserts as part one does (`tests/rag-db/as-of-legs.test.mts:64-102`), keep the seeding in the helper of this plan, and do not import `eval/harness/cap-fixtures.mts`: it loads the phase's eval fixture tenant, belongs to plans 09-05 and 09-29, and would add documents the oracle does not know.

### 3.3 Dimensions and size

| Dimension | Values | Why |
|---|---|---|
| Row (one list switch on) | base, BM25, second variant, `term:0`, `attr:0`, binding, translations, `exact_id`, `table:0`, `ref:0`, all on (11); optional: control leg | the rule's lists, one at a time, then together |
| Asked date | the seven of part one | first and last days, inside each period |
| Deployment mode | single-tenant, multi-tenant | the rule |
| `RAG_EFFECTIVE_DATES` | off, on | the rule; changes the filters every leg gets (`src/lib/rag/v2/stages/query.ts:360`) |
| `RAG_SOURCE_RECHECK` | off, on | the rule; the check replaces the recheck either way (`src/lib/rag/v2/stages/search.ts:1591-1608`) |
| Profile | `eval` only | see pitfall 1 |

Full cross: 11 x 7 x 2 x 2 x 2 = **616 `runRetrieval` calls**. Measured costs [VERIFIED: probe, six runs]: database ready in 3.2 to 4.4 s, seeding about 0.1 s, app import 1 to 3 s, first call 190 to 400 ms, later calls 10 to 70 ms. Estimate: 20 to 30 s of calls plus about 10 s of setup per mode, so **about one minute locally**, perhaps two on a CI runner [ASSUMED for CI]. That is cheaper than part one (164 s), so the full cross is affordable and no pruning is needed.

Beside the cross, per mode:

- **Self-check, no date** (11 calls): each row without the as-of date. The oracle, asked about 2024-06-15, must find a wrong-version chunk under that row's list id. This proves the fixture tempts the list and that the oracle can fail.
- **Self-check, `versions: 'all'`** (a few calls, no as-of date): v1 and v2 come back through the lexical, `term:0`, `exact_id`, `table:0` and `ref:0` lists. This proves those lists can reach superseded rows [ASSUMED for this fixture; shown for the lexical leg by `tests/rag-db/version-scope-e2e.test.mts:245-252`].
- **Fail-safe** (7 calls): the translation row with `RAG_DISABLED_STAGES=source_recheck`. The `source_recheck` record reads `disabled`, the late chunk is not a candidate, the valid chunk is [VERIFIED: probe]. `RAG_STAGE_TIMEOUTS=source_recheck=1` also worked (`status degraded`, reason `source_recheck_timeout`) but depends on timing; prefer the disabled stage.
- **Switch off** (1 call): `RAG_AS_OF_FILTER=false` with an as-of ask gives no call of `rag_as_of_valid_chunks`. Optional; the unit test already covers it (`tests/rag/v2/search-as-of.test.ts:340-353`).

Not worth multiplying: other profiles (chat is vacuous on refusal, embed has its rows in `embed-version-scope.test.mts`, voice never honours the date); other languages; reranker types; external backends (the request is routed to pgvector, unit-tested at `tests/rag/v2/search-as-of.test.ts:328`); the query layer with a fake LLM; the two rag modes.

### 3.4 Assertions per run

1. `result.status` is not `error`, and `edge.errors` is empty at the end.
2. Every key of every `candidates[].legs` matches a known family; an unknown id fails. One extra test feeds a made-up id to the classifier and expects the failure, so the guard itself is tested.
3. `result.candidates.length` equals the `rerank` record's `candidates_in`: the candidates are the whole rerank input.
4. Handed to rerank: no candidate is wrong for D, none is in the never set.
5. Returned: no id in the recorded backend returns or in the recorded `p_chunk_ids` is wrong for D or in the never set, except the allowance of 3.1, which is counted.
6. The valid version is a candidate.
7. The row's list ran: the stage evidence of Part 2 holds, and on a witness date the list id is in `legs` of a valid chunk. Across the row's runs, each expected family appeared at least once.
8. Expected absences are asserted, not skipped: with `RAG_EFFECTIVE_DATES` on, `exact_id_lookup` reads `disabled` and `table_lookup` reads `disabled` with detail `narrowing_filters`; `rag_source_recheck` is never called under an as-of date; the `source_recheck` record carries `as_of=<D>`.

### 3.5 When the matrix finds a violation

The plan is test only. A red purity row is a product defect of plan 09-22, not a test to adjust. The plan must say: stop that task; report the row, the mode, the two switch values, the date, the list id and the chunk label; change no product file. The files that would need the fix belong to other plans: `src/lib/rag/v2/stages/search.ts` (09-15, 09-22, 09-24), `src/lib/rag/v2/stages/binding-legs.ts`, `src/lib/rag/retrieval/as-of-check.ts` and `src/lib/rag/v2/translation-legs.ts` (09-22) (`09-PLAN-INDEX.md:62`, `:213`). A row that cannot be made to run its list is a harness problem and is solved inside this plan.

### 3.6 Plan 09-34

Plan 09-34's switch changes ranking after the search stage, not what the legs return. The purity rule must still hold with it on. Structure for that:

- Put the fixture, the oracle, the classifier and a function such as `runAsOfPurityRows({ mode, extraEnv, rows })` in `tests/helpers/as-of-matrix.mts`. Helpers that tests import already live there (for example `tests/helpers/finetune-lifecycle.mts`).
- `tests/rag-db/as-of-retrieval-matrix.test.mts` calls it with no extra env.
- Plan 09-34 then adds its row in its own test file, or as one more call, with its switch in `extraEnv`. Using its own file avoids a file shared by two plans.

On this tree a superseded-only candidate was kept under `eval` and `chat` (`refusal not_applied: no_dense_similarity`) when it was the only candidate [VERIFIED: probe]. That is an observation for 09-34's planner, not a statement about its design.

## Part 4 - Files, commands, validation

### 4.1 Files

| File | New | Owner check |
|---|---|---|
| `tests/rag-db/as-of-retrieval-matrix.test.mts` | yes | No plan row, hot-file row or existing file names it (`grep` over the phase directory, `tests`, `scripts`, `.github`) [VERIFIED: ran grep] |
| `tests/helpers/as-of-matrix.mts` | yes | same |

No other file changes. `tests/rag-db/as-of-legs.test.mts` is not edited.

### 4.2 CI

- Job `ts-db` of `.github/workflows/pr-smoke.yml` runs `node scripts/ci/test-shards.mjs --shard=<k>/12 tests/rag-db/*.test.mts` and then `node --import tsx --test --test-timeout=1800000 $files` (`.github/workflows/pr-smoke.yml:54-92`). A new `*.test.mts` file under `tests/rag-db` is picked up by the glob [VERIFIED: read].
- `scripts/ci/test-durations.json` only balances the shards. A file missing from it weighs the median of the recorded files (`scripts/ci/test-shards.mjs:4-13`), so no edit is needed. It is refreshed by `--measure` in its own commits (last: `1a3f1e86`).
- The helper under `tests/helpers/` does not match the glob and is not run as a test.

### 4.3 Proposed tasks

| Task | Content | Done when |
|---|---|---|
| 1 (tracer) | The helper: database, edge, deps, recording backend, fixture with the tempting chunks, the oracle, the classifier, the row runner. One row end to end: BM25 (two SQL calls of seeding) in single-tenant mode, seven dates, with assertions 1 to 8 and the no-date self-check. | the row is green, the self-check finds the tempting chunk, and breaking the row's seed (no statistics) makes the "list ran" assertion fail |
| 2 | The other rows: base, second variant, `term:0`, `exact_id`, `table:0`, `attr:0`, translations, `ref:0`, binding, all on; the optional control-leg row. Each with its stage evidence and witness dates. | each expected family appears; the unknown-id self-test passes |
| 3 | The dimensions: both modes (child process per mode), `RAG_EFFECTIVE_DATES` and `RAG_SOURCE_RECHECK` off and on, the second tenant and the restricted copy, the provisional version; the fail-safe row; the `versions: 'all'` self-check; the printed counts. | the full cross is green and the file runs alone in the foreground |

The order of task 2 by seeding effort, easiest first [VERIFIED: probe]: base and second variant; BM25; `exact_id`; `table:0`; `term:0`; `attr:0`; translations; `ref:0`; binding.

## Standard stack

No package is added. Everything is in the repository.

| Tool | Version | Use | Source |
|---|---|---|---|
| `node:test` with `tsx` | Node 22.23.5 here; `tsx` 4.23.15 | the runner of `tests/rag-db` | `package.json:184` [VERIFIED: read] |
| `@electric-sql/pglite` | 0.5.17 | the database, with `vector`, `pg_trgm`, `btree_gin` | `package.json:161`; `eval/harness/pglite-supabase.mts:186` [VERIFIED: read] |
| `@supabase/supabase-js` | `^2.48.1` | the admin client against the fake edge | `package.json:105` [VERIFIED: read] |
| `vitest` | 5.1.1 | not used by this plan (the unit tests of 09-22 run on it) | `package.json:188` [VERIFIED: read] |

**Package legitimacy audit:** not applicable; the plan installs nothing.

## Don't hand-roll

| Problem | Do not build | Use |
|---|---|---|
| A PGlite database with the schema | a custom schema loader | `createEmptyFixtureDatabase` (`eval/harness/pglite-supabase.mts:171`) |
| A Supabase stand-in | a hand-written RPC client | `startFakeEdge` (`eval/harness/fake-edge.mts:842`) with a real `createClient` |
| Embeddings | an embedding endpoint or stub vectors | `embedText` (`eval/harness/fixture-embedder.mts:75`) through the `embedder` dep |
| Dictionary rows | raw inserts with hand-normalised variants | `seedTerminology` (`eval/harness/pglite-supabase.mts:361`) |
| Recording what a leg returned | patches inside `src/` | the backend wrapper pattern (`tests/rag-e2e/lexical-bm25-pipeline.test.mts:84-93`) and `recordRpcArgs` |
| Validity | a call to the product's validity functions | the period rule written once in the test |

## Pitfalls

1. **The chat profile hides everything.** The fixture embedder's similarity (about 0.2 to 0.6 in the probe) is under the similarity floor, so most runs are refused. A refused request returns candidates only for the eval profile (`src/lib/rag/v2/result.ts:347-349`). Use `eval`. (`setEvalScoreCalibration`, `src/lib/rag/refusal/floor.ts:114`, is the other way and is eval only.) [VERIFIED: probe]
2. **Two env sources.** Retrieval switches come from `ragEnv`, which reads `process.env` live (`src/lib/rag/deps.ts:131-143`). `RAG_EMBEDDING_PROFILES` and `RAG_DOMAIN_EMBEDDINGS` are also read through the ingest deps, whose env is the `env` snapshot taken at the first import of `src/lib/env.ts` (`src/lib/rag/ingest/deps.ts:28-38`, `:56`; `src/lib/rag/embeddings/bindings.ts:78-80`; `src/lib/rag/embeddings/active-profile.ts:97`; `src/lib/env.ts:577`). With only `ragEnv` set, the binding row ran no binding leg and nothing warned. Fix: `setIngestDepsForTests({ ingestEnv: () => ({ ...base, RAG_EMBEDDING_PROFILES: 'on', RAG_DOMAIN_EMBEDDINGS: 'on' }) })` (`src/lib/rag/ingest/deps.ts:75`), then `resetIngestConfigForTests()`, `resetBindingsForTests()`, `resetActiveProfileForTests()`; or set both on `process.env` before the first app import. [VERIFIED: probe]
3. **A binding needs a scoped profile.** A binding row is refused with `binding_refused: profile_scope_mismatch` unless the profile's `doc_types` hold the bound doc type (`supabase/migrations/0440_embedding_bindings.sql:157-162`). The seeded scoped profiles are tied to three product doc types (`supabase/migrations/0440_embedding_bindings.sql:102-110`). For a neutral fixture, insert a test-only scoped profile for doc type `general` (an allowed value, `supabase/migrations/0440_embedding_bindings.sql:128`) with a generated model name, and register a fake provider under `<provider>:<model>` (`src/lib/rag/embeddings/registry.ts:36`, `:162`). [VERIFIED: probe]
4. **`exact_id` and `table:0` stand down under `RAG_EFFECTIVE_DATES`.** `hasNarrowingFilters` is true whenever `filters.effectiveOn` is set (`src/lib/rag/v2/stages/search.ts:470-483`), and both legs stand down on a narrowing filter (`:1343`, `:1373-1375`). With the switch on, both lists are absent on every request. The matrix must assert the `disabled` records there, not skip the cell. Part one could cover both because it called the legs directly. [VERIFIED: probe]
5. **`ref:0` never runs alone.** When no other list found anything, the stage records `reference_leg_alone` and adds no list (`src/lib/rag/v2/stages/search.ts:1425-1427`). The reference question must share lexical tokens with the chunks. [VERIFIED: probe: empty result first, `v1{lexical:0=1,ref:0=1}` after the question was widened]
6. **Some lists exist only on current-version dates.** The translation search returned no superseded chunk; `rag_attribute_documents` returns current documents only; superseded chunks keep no binding vector. On a date in v1 or v2 the lists `dense_tr`, `lexical_tr`, `attr:0`, `dense_domain` are absent and that is correct. Judge "ran" by stage evidence on every date and by the list id only on witness dates. [VERIFIED: probe]
7. **The translation plan has four gates.** `RAG_DOC_TRANSLATION=on`, more than one supported language, a detected query language, and a settings row that targets that language with rows and vectors under the active profile (`src/lib/rag/v2/translation-legs.ts:111-134`). A hit on a chunk already written in the target language is dropped (`:163`), so the source chunks must be in another language. [VERIFIED: read; probe used source language `it`, target `en`]
8. **`final_top_k` is 8.** A tenant with more matching chunks cuts the candidate list. Keep the tenant small and assert the count equality of 3.4. Do not build on `createFixtureDatabase` with the eval corpus: it costs about 35 s per database and fills the single-tenant tenant with corpus chunks. [VERIFIED: ran]
9. **Env at import.** `src/lib/env.ts` builds its snapshot once (`:577`), and the deployment mode is part of it (`:98-100`). Set the fixture placeholders and the deployment mode before the first app import. One child process per mode makes this exact; the existing as-of and reference tests do so (`tests/rag-db/embed-version-scope.test.mts:77-97`, `tests/rag-e2e/reference-unresolved.test.mts:69-89`). An in-process loop over both modes also works for retrieval (`tests/rag-db/access-canary-matrix.test.mts:101`) because only the config hash and two security gates read the mode on this path (`src/lib/rag/v2/result.ts:195`, `src/lib/rag/deps.ts:296`, `:308`).
10. **Caches between rows.** Reset after each env change: `resetRagConfigForTests` (`src/lib/rag/config.ts:1840`), `resetRetrievalBackendForTests` (`src/lib/rag/backend/registry.ts:58`), `resetLanguageSettingsForTests` (`src/lib/rag/lang/settings.ts:109`). Reset after a data change: `resetLexstatsCacheForTests` (`src/lib/rag/lexical/stats.ts:117`), `invalidateTerminologyCache('all')` and `resetTerminologyLexiconForTests` (`src/lib/rag/terminology/load.ts:172`, `src/lib/rag/terminology/lexicon.ts:208`), `resetAttributeLexiconForTests` (`src/lib/rag/retrieval/attributes.ts:245`; the lexicon is cached 60 s, `:86`), `resetReferenceRulesCacheForTests` (`src/lib/rag/references/load.ts:66`), `resetBindingsForTests` (`src/lib/rag/embeddings/bindings.ts:307`). Seeding everything before the first call avoids most of this; the probe did so.
11. **`ref:0` seeding order.** The rule set names `document_key_attribute`; its upsert needs that attribute definition first (plan check C-1, `09-PLAN-INDEX.md:171`). The writers need a service role (`SET LOCAL ROLE service_role` in a transaction) and an actor who is an admin of the tenant (`tests/rag-e2e/reference-unresolved.test.mts:100-101`, `:149-150`, `:163-166`). The key rows can be written directly with the doc key; no document attribute value is needed for the lookup. [VERIFIED: probe]
12. **PGlite.** `vector` and `halfvec` casts, the BM25 function, the lexical statistics functions, the reference functions and the translation search all ran. The `pg_stats` path of migration 1043 runs only when the session setting `rag.lexical_gather_limit` is set (`supabase/migrations/1043_lexical_gather_bounded.sql:5`); the matrix leaves it unset. PGlite is one connection: a `SET ROLE` without reset leaks into later queries, so use a transaction with `SET LOCAL ROLE`. [VERIFIED: probe for what ran; read for the 1043 header]
13. **"Today" with `RAG_EFFECTIVE_DATES` on.** Without an as-of date the translation filter carried the real current date. Run the no-date self-checks with `RAG_EFFECTIVE_DATES` off. [VERIFIED: probe]
14. **Do not copy the stale assertion** `tests/rag-e2e/reference-unresolved.test.mts:218`. [VERIFIED: ran]

## Code example - the harness shape

Names and values below are taken from the lines cited in Part 1.3 and Part 2; the seeding calls are left out.

```ts
// Sources: eval/harness/pglite-supabase.mts:171, eval/harness/fake-edge.mts:836-842 and :1032,
// src/lib/rag/deps.ts:341, tests/rag-e2e/lexical-bm25-pipeline.test.mts:84-93, src/lib/rag/query/filters.ts:269.
const { db } = await createEmptyFixtureDatabase({ deploymentMode: mode });
const edge = await startFakeEdge({ db, recordRpcArgs: true });
Object.assign(process.env, fixtureProcessEnv(edge.url), { NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE: mode, MYRAG_DEPLOYMENT_MODE: mode });
const rag = await import('@/lib/rag');                       // first app import, after the env is set
const deps = await import('@/lib/rag/deps');
const client = createClient(edge.url, process.env.SUPABASE_SERVICE_ROLE_KEY as string, { auth: { persistSession: false, autoRefreshToken: false } });

deps.setRagDepsForTests({ ragEnv: () => rowEnv, adminClient: () => client, embedder: async (text) => embedText(text) });
configModule.resetRagConfigForTests();
registryModule.resetRetrievalBackendForTests();
const real = registryModule.getRetrievalBackend();
const recording = Object.create(real);
Object.defineProperty(recording, 'search', { value: async (req) => { const legs = await real.search(req); recorded.push({ req, legs }); return legs; } });
registryModule.setRetrievalBackendForTests(recording);

const parsed = rag.parseRetrievalFilters({ asOf }, { asOfFilter: true });
const result = await rag.runRetrieval({ scope, query, profile: 'eval', options: { ragMode: 'balanced', webSearchEnabled: false },
  signal: new AbortController().signal, retrievalFilters: parsed.filters });
const checkInput = edge.calls.filter((call) => call.path.endsWith('/rpc/rag_as_of_valid_chunks')).flatMap((call) => call.args?.p_chunk_ids ?? []);
```

## Validation Architecture

`workflow.nyquist_validation` is `true` (`.planning/config.json:25`).

### Test framework

| Property | Value |
|---|---|
| Framework | `node:test` through `tsx` 4.23.15, PGlite 0.5.17 |
| Config file | none; files are named on the command line |
| Quick run | `node --import tsx --test tests/rag-db/as-of-retrieval-matrix.test.mts` |
| Related run | `node --import tsx --test tests/rag-db/as-of-legs.test.mts tests/rag-db/as-of-retrieval-matrix.test.mts` |

Run every command in the foreground. The forms are those of `09-22-SUMMARY.md:81-86`.

### Requirement to test map

| Id | Behaviour | Type | Command | File exists |
|---|---|---|---|---|
| CAP-05, G9-B-2 | per list switch, no wrong-version chunk among the candidates handed to rerank, through `runRetrieval` | integration (PGlite) | `node --import tsx --test tests/rag-db/as-of-retrieval-matrix.test.mts` | no, task 1 |
| G9-B-2 | each list ran (stage evidence and list id on a witness date); an unknown list id fails | integration | same | no, tasks 1 and 2 |
| G9-B-2 | `RAG_EFFECTIVE_DATES` and `RAG_SOURCE_RECHECK` off and on; second tenant; restricted copy | integration | same | no, task 3 |
| CAP-10 | both deployment modes | integration (child process per mode) | same | no, task 3 |
| D-27 | fail-safe: with the check disabled a translation-only hit is dropped | integration | same | no, task 3 |
| self-check | without the date the tempting chunk is returned under each list id | integration | same | no, tasks 1 and 2 |
| unchanged | part one still passes | integration | `node --import tsx --test tests/rag-db/as-of-legs.test.mts` | yes |

### Sampling

- Per task commit: the quick run (about one minute once the full cross exists; seconds for the tracer).
- Before hand-off: the related run; `npx next typegen && npx tsc --noEmit -p tsconfig.json`; `npm run typecheck:new` (`package.json:49`); `node scripts/ci/check-language-literals.mjs`; `node scripts/ci/check-identifier-domain-words.mjs`; `node scripts/ci/check-rag-boundary.mjs`.
- Not needed: the smoke tiers and the defaults-equal test. No product file, fixture or baseline changes, so rule G9-OFF-1 is untouched. `git diff --stat` must list the two new test files only.
- The frontend gate reads SKIP (no UI file).

### Wave 0 gaps

- [ ] `tests/helpers/as-of-matrix.mts`: the shared harness, fixture and oracle.
- [ ] `tests/rag-db/as-of-retrieval-matrix.test.mts`: the rows.
- No framework install: `npm ci` is enough. `uv sync` is not needed by these tests; if another gate needs it, 09-22 noted `SSL_CERT_FILE=/root/.ccr/ca-bundle.crt` (`09-22-SUMMARY.md:77`).

## Security domain

`security_enforcement` is `true` (`.planning/config.json:51`). The plan adds no product surface; it adds evidence for existing controls.

| ASVS category | Applies | How |
|---|---|---|
| V2 Authentication, V3 Session | no | no entry point is added |
| V4 Access control | yes, as evidence | the restricted copy and the second tenant's copy must never be a candidate on any list |
| V5 Input validation | no | the as-of key is parsed by the existing parser |
| V6 Cryptography | no | - |

| Threat | STRIDE | What the matrix shows |
|---|---|---|
| A chunk of a version not valid on the asked date reaches rerank (T-09-178 of plan 09-22) | Information disclosure | zero wrong-version candidates per list, mode and switch value |
| A tenant's or a group's chunk crosses under an as-of date (T-09-175, T-09-176) | Information disclosure | the never set |
| A failed check fails open (T-09-182) | Denial of service, disclosure | the fail-safe row |
| Secrets or text in logs | Information disclosure | placeholders only; the test prints labels, dates and list ids |

## Assumptions log

| # | Claim | Section | Risk if wrong |
|---|---|---|---|
| A1 | The full cross takes about two minutes on a CI runner. | 3.3 | The file is slower; still far inside the 40-minute job and the per-file timeout. |
| A2 | The control leg sets the search count `domain_control` and the list `dense_domain_control:<doc type>` in a `runRetrieval` run. | Part 2 | The optional row needs another piece of stage evidence, or is dropped and the id stays unknown on purpose. |
| A3 | A plain `versions: 'all'` request returns v1 and v2 through `term:0`, `exact_id`, `table:0` and `ref:0` in this fixture. | 3.3 | That self-check covers fewer lists; the no-date self-check still covers every list. |
| A4 | A scope minted with `withAccess(..., mintAccessScope('keys', ['all']))` filters the restricted copy through `runRetrieval` while `RAG_DOC_ACCESS_GROUPS` is off (read at `src/lib/rag/tenant/access.ts:39-50`; part one does this for direct leg calls). | 1.3, 3.2 | The restricted copy needs the access switch on and the startup sync, as `tests/rag-db/access-canary-matrix.test.mts:127-133` does. |
| A5 | `scripts/ci/check-language-literals.mjs` accepts the language codes a test file needs; part one holds such literals and passed that check in 09-22. | Validation | A literal must move behind an existing constant. |
| A6 | `checks/plan_index_check.py --plans` fails on a plan file without an index row. | Phase requirements | The orchestrator need not add rows before the check runs. |

## Open questions

For the owner: **none.**

For the planner and the orchestrator (no owner input needed):

1. **`dense_domain_control:`**: know it and cover it with one eval row (recommended), or leave it unknown so that it fails if it ever appears.
2. **The index and the proof record**: whether 09-34 and 09-35 get rows in `09-PLAN-INDEX.md` and whether the proof line of G9-B-2 names the new file. Neither file is edited by this plan.
3. **`tests/rag-e2e/reference-unresolved.test.mts:218`** is red on this tree. It is not this plan's file; it is reported for assignment.

## Environment availability

| Dependency | Needed by | Available | Version | Fallback |
|---|---|---|---|---|
| Node | the tests | yes | 22.23.5 | - |
| `node_modules` | the tests | yes after `npm ci` (about one minute here) | lockfile | - |
| PGlite | the database | yes | 0.5.17 | - |
| Network, hosted database, API keys | nothing | not used | - | - |

## Sources

Primary (read or run in this session):

- `tests/rag-db/as-of-legs.test.mts` (read whole, ran)
- `src/lib/rag/v2/stages/search.ts`, `binding-legs.ts`, `query.ts`; `src/lib/rag/v2/translation-legs.ts`, `port.ts`, `pipeline.ts`, `result.ts`; `src/lib/rag/query/filters.ts`; `src/lib/rag/config.ts`; `src/lib/rag/deps.ts`; `src/lib/rag/ingest/deps.ts`; `src/lib/rag/retrieval/as-of-check.ts`; `src/lib/env.ts`
- `eval/harness/pglite-supabase.mts`, `fake-edge.mts`, `two-tenant.mts`
- The tests listed in Part 1.3; `.github/workflows/pr-smoke.yml`; `scripts/ci/test-shards.mjs`, `scripts/ci/test-durations.json`
- `09-22-SUMMARY.md`, `09-22-PLAN.md`, `09-GATES.md`, `09-PLAN-INDEX.md`, `09-15-SUMMARY.md`, `09-30-PLAN.md`
- Four probe scripts run from the session scratchpad (PGlite, both modes); their output is summarised above and is not kept in the repository

No web source was used.

## Metadata

- Harness: HIGH (run in both modes).
- Per-list setup: HIGH for ten list ids (run); MEDIUM for the control leg (read only).
- Run time: HIGH locally; MEDIUM for CI.
- Research date: 2026-12-08. Valid until `search.ts`, `binding-legs.ts`, `deps.ts` or the harness files change; plan 09-24 (not on this tree) edits `search.ts` and may add a second leg run that the matrix should then see.
