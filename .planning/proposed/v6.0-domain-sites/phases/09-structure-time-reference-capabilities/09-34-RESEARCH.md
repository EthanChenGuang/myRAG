# Phase 9, plan 09-34 (a past version that only the lexical leg finds) - Research

**Researched:** 2026-12-08, branch `plan/09-as-of-superseded` (base `exec/09-22` at `fe4596b2`)
**Domain:** refusal evidence and ranking for superseded document versions under a version scope (`asOf: D`, or `versions` as a range) on pgvector
**Confidence:** HIGH for what the code does today (every claim read in the file named; nothing was run except `check-migration-numbers` and `git ls-remote`); MEDIUM for the recommended design (a design, not a measurement); LOW only where marked `[ASSUMED]`
**This run wrote this one file.** No product file, test, plan or migration was created or edited. No hosted database, deployment or paid service was called. Nothing was committed.

## Summary and recommendation (ten lines)

1. A superseded chunk has no vector, so it comes back from the lexical leg with `similarity: null`. `[VERIFIED: supabase/migrations/1043_lexical_gather_bounded.sql:495-497; src/lib/rag/backend/pgvector.ts:109]`
2. The similarity floor skips null values. It decides on the other candidates alone, which are current versions of other documents valid on D. They do not answer, so the floor refuses and the result is `empty`. `[VERIFIED: src/lib/rag/refusal/floor.ts:80-109; src/lib/rag/v2/stages/rank.ts:505-512, 1041]`
3. Assembly is not the cause. v2 assembly keeps every survivor (`applyRelevanceFilter: false`); the refusal empties the survivors before the context stage runs. `[VERIFIED: src/lib/rag/v2/stages/context.ts:379; src/lib/rag/context/assemble.ts:177; rank.ts:1041]`
4. A second, opposite fault exists: when no candidate at all has a similarity (query layer off), the floor is `not_applied` and the lexical-only hits pass with no evidence. `[VERIFIED: floor.ts:88; rank.ts:1041-1043]`
5. A third fault is rank: a lexical-only chunk gets one RRF contribution, a current chunk two, and only the top 8 reach the context. `[VERIFIED: eval/config/retrieval-params.json: "final_top_k": 8; eval/reports/phase-09-live/measurements.md:124-128]`
6. **Recommendation: option D as a backend decorator inside the search stage ("query-time dense scoring").** Under an effective new switch and a non-current version scope, the superseded rows of each lexical leg are embedded once per request with the serving profile's document-side embedder, scored against that variant's query vector, and merged into that variant's dense list. Every existing consumer (fusion, standalone and translated similarity, both floors, the legacy pool, assembly) then treats them as it treats a current version, with no edit in `rank.ts`, `context.ts` or `assemble.ts`.
7. No migration, no SQL change, no contract change, no new stage name, no new vendor. D-58 and the rules of D-35 and D-39 are untouched.
8. Runner-up: option E, a stored side table of history vectors. It is CAP-12 in a safe form and it is the owner's decision.
9. Switch: `RAG_VERSION_SCOPE_DENSE=off` (`query_time`), query-side, needs an effective `RAG_VERSION_SCOPE`. Off is today, byte for byte.
10. A stage failure needs one extra rule: a refusal decided while the scoring failed must read `degraded`, not `empty`, because `buildV2Result` forces `empty` on every refusal. `[VERIFIED: src/lib/rag/v2/result.ts:392-395]`

**Primary recommendation:** plan one plan, three tasks, around a decorator `withVersionDense(backend, ...)` wired at the one line where the search stage builds its per-request backend (`src/lib/rag/v2/stages/search.ts:913`).

<user_constraints>
## User Constraints (from 09-CONTEXT.md)

The verbatim text of every decision is in `09-CONTEXT.md`. The ones that bind this plan most are copied here word for word. D-18, D-36 and D-51 are read there; they bind as written.

### Locked Decisions (verbatim, the ones this plan turns on)

- **D-13: B is planned in full, with a registered `version@1` reading.** CAP-04 (import-supplied validity) and CAP-05 (point-in-time retrieval) each get plans. Because the misses rule G4-7 cannot see a wrong version that sits beside a current-version hit, a `version@1` reading for B is registered in `09-GATES.md` before any run: what is measured, on which items, with which candidate set, and what each outcome is called. CAP-12 (history vectors) stays an owner decision and is not planned (this session's reading); the B reading reports the lexical-only case and the case with dense vectors for superseded versions side by side, which is the measured evidence CAP-12 asks for.
- **D-19: Every new behaviour sits behind a switch that defaults to off, and off equals today.** The switch names the requirements fix are kept: `RAG_AS_OF_FILTER` (CAP-05; needs an effective `RAG_VERSION_SCOPE`), `RAG_REFERENCE_KEYS` (CAP-06 to CAP-08), `RAG_REFERENCE_EXPANSION` (CAP-09; `off` by default), and `RAG_UNIT_LOCATORS` (CAP-01; not built in this run). CAP-04 names no switch; under this rule import-supplied validity gets one of its own, default off, and with it off a manifest row or upload request is handled exactly as today whether or not it carries the new fields. An unmet need (a switch whose prerequisite is off) logs one `[RAG Config]` warning and turns that feature off. Off is proven, not asserted: a defaults-equal test, both fixture modes equal to the committed baselines with paired differences zero, no new column holding a value, and a retrieval configuration hash that gains a key only for a non-default value.
- **D-26: Tenant isolation and function rules.** Every new SQL function is service_role only, with `SET search_path = ''` and schema-qualified names, revoked from PUBLIC, anon and authenticated; the tenant key comes from a verified `TenantScope` and is checked in SQL the way `rag_assert_tenant_key` does it. Every new read path takes the caller's access groups (`p_access_keys`, `p_access_all`) and is classified in the access catalog sentinel. A tenant pattern is validated when it is saved and runs only in the time-boxed pattern worker. Every new store has a purge hook or a row in the purge store inventory. Two-tenant tests in both deployment modes show that no key, pattern or alias crosses tenants.
- **D-27: What a new leg or an expansion may return.** A chunk returned by the exact reference leg or appended by reference expansion passes the same checks as a retrieved chunk: tenant, access groups, current and ready (or the `as_of` version), quarantine and pending-review exclusion, the injection check and the source recheck. Appended reference context is marked as such and never counts as evidence for the refusal decision.
- **D-28: Behaviour that must not move.** With every switch of this phase off: strict "information not available", webSearch with Exa, `source_images`, the `{{context}}` placeholder, voice and embedded chat behave exactly as today. With them on, the strict refusal and the "knowledge base temporarily unavailable" message are unchanged, an unresolved reference changes nothing, and a request without `as_of` retrieves as today.
- **D-35: `as_of` rides on the Phase 4.2 version scope.** `as_of = D` is served as the range scope from D to D. No search function is redefined. The four request-side corrections research part B lists (binding legs, translations, the effective-date argument, a new additive check in place of the source recheck for superseded hits) apply only under an effective `as_of`.
- **D-40: A resolved reference never prevents a refusal by itself.** Hits that only the reference leg returns carry no similarity. A resolve timeout counts as unresolved, is recorded on the trace and marks the result degraded, as the existing precedent does. With a switch off its stages write no stage record at all.
- **D-47: Found outside the phase, not planned here:** with `RAG_SOURCE_RECHECK=true` a non-current `versions` scope drops superseded hits today. It is reported to the orchestrator as a debug item.
- Specifics: "On the site, superseded versions have no vectors: owner-confirmed design D-58 removes them at publish (41,878 current chunks have a stored vector, 20,919 superseded chunks have none). Point-in-time retrieval of a past version is therefore lexical-only on the site until CAP-12 is decided."

The D-58 the code names is the Phase 4.2 owner decision: "(e) Superseded versions keep losing their vectors at publish. History retrieval stays lexical and deterministic only (D-40's `superseded_dense_unavailable` stands). This is the confirmed design, not an open item." `[VERIFIED: .planning/phases/04.2-retrieval-tuning-additions/04.2-CONTEXT.md:268-269]`

### Claude's Discretion

- "The smallest mechanism for each requirement." Names of functions, modules and switches, within the repository's conventions.
- The number of plans and their split.

### Deferred Ideas (OUT OF SCOPE)

- "CAP-12, history vectors for superseded versions: an owner decision, after the B reading (D-13)."
- "Reference keys and `as_of` on Weaviate and Qdrant (D-29)."
- "Any change of a repository default or of a site setting: this phase ships every switch off."
</user_constraints>

<phase_requirements>
## Phase Requirements

No requirement id was given for 09-34. The planner assigns them; these are the ones the work touches.

| ID | Description | Research Support |
|----|-------------|------------------|
| CAP-05 | Point-in-time retrieval | Part 1 shows where a past version is lost today; Part 2 recommends the fix |
| CAP-10 | Proof: off identity, isolation, gates | Parts 3, 5 and "Validation Architecture" |
| CAP-12 | History vectors (owner decision, not planned) | Options A and E in Part 2 say what it would take |
</phase_requirements>

## Project Constraints (from CLAUDE.md, AGENTS.md and .claude/CLAUDE.md)

- Every new variable is mirrored in `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js` and the Config UI (generated row). Part 3 lists every place.
- Every new component has a switch; off returns to today's behaviour. Each phase compares with the baseline.
- Strict "information not available", webSearch with Exa, `source_images`, the `{{context}}` placeholder, voice and embedded chat must not change.
- A knowledge-base failure (`error`, or `degraded` with no documents) is never reported as "information not available" (AGENTS.md, section 14).
- All retrieval goes through `@/lib/rag`; `scripts/ci/check-rag-boundary.mjs` enforces it. External vector stores always filter by tenant.
- A retrieval change in TS v2 needs the same change in the Python runtime or the capability declared unsupported (AGENTS.md, Phase 8). A non-current version scope is already unsupported there (Part 2, option D).
- Superseded versions keep losing their vectors at publish (D-58). No index on `document_chunks` may name `is_current` or `status` (migration 1033).
- Never read or use `SUPABASE_SERVICE_ROLE_KEY`; no production write; Supabase SQL needs the owner's approval.
- Domain neutrality (D-25): fixtures use invented neutral nouns; no domain word in code, tests or switch names.
- GSD workflow: product edits go through `/gsd-execute-phase`. Research runs on Fable, execution and review on Opus.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Similarity for superseded lexical hits | API / Backend (`src/lib/rag/v2`, search stage) | Embedding vendor already in use | The query vectors, the hits and the tenant scope are all in the search stage |
| Refusal decision | API / Backend (rank stage) | none | Unchanged: it reads the values the search stage hands over |
| Stored vectors | Database / Storage | none | Unchanged (D-58). Options A and E would change it and are the owner's |
| Switch and numbers | API / Backend (config) | Config UI (generated row) | D-30, D-42: switch controls only |
| "Information not available" and "temporarily unavailable" | API routes (`src/app/api/chat`, `embed/chat`) | none | Unchanged: they read the result status |

## Part 1. The exact failure chain

### 1.1 What the search stage hands over

| Step | What happens | Evidence |
|------|--------------|----------|
| Publish | The demoted version loses its vectors: `SET is_current = false, embedding = NULL` and `DELETE FROM public.chunk_embeddings ...` | `[VERIFIED: supabase/migrations/0806_supersession.sql:599-600; 1033_publish_hot_flip.sql:1-3, 24-26]` |
| Dense leg | Only rows with a vector: legacy column adds `' AND c.embedding IS NOT NULL '`; other profiles join `public.chunk_embeddings`. A superseded row can never be a dense hit. The scope widening is applied to the lexical filter only | `[VERIFIED: 1043:367-379, 428-439]` |
| Lexical leg, scope `all` or `range` | Widens to superseded rows of the tenant: `NOT c.is_current AND NOT c.provisional AND d.tenant_key = $2 AND NOT d.is_current AND d.status = 'ready' AND NOT d.provisional AND d.superseded_by IS NOT NULL`, successor's content hash distinct; the range test follows | `[VERIFIED: 1043:430-438, 342-360]` |
| Lexical match | An OR query: `string_agg(quote_literal(t.tok), ' | ')`. One shared term is a match | `[VERIFIED: supabase/migrations/0425_search_path_empty.sql:1754]` |
| Similarity of a lexical row | `CASE WHEN v_storage = 'legacy_column' AND p_query_embedding IS NOT NULL THEN (1 - (c.embedding <=> $15))::double precision ELSE 'NULL::double precision'`. So: legacy column and a stored vector gives a real cosine; a NULL embedding gives NULL; a `halfvec` profile gives NULL for every lexical row, current ones too. The BM25 function has the same expression | `[VERIFIED: 1043:492-500, 1094-1096]` |
| Mapping | `similarity: row.similarity`; `isCurrent` set from `is_current` | `[VERIFIED: src/lib/rag/backend/pgvector.ts:109, 120]` |
| Fusion | RRF keeps the first hit object of a chunk in list-id order; a lexical-only chunk keeps its lexical hit, similarity null | `[VERIFIED: src/lib/rag/fusion/rrf.ts:24-45]` |
| Query layer on | `standaloneSimilarity: similarity.get(row.hit.chunkId) ?? 0`, read from the standalone variant's dense leg only. A lexical-only row gets 0 | `[VERIFIED: src/lib/rag/v2/stages/search.ts:750-766, 1533-1539]` |
| Translated floor | Read from dense legs of `translated` variants only; a lexical-only row gets none | `[VERIFIED: search.ts:772-788]` |
| Trace | `anyHistoryScope ? SUPERSEDED_DENSE_UNAVAILABLE : undefined`, with `SUPERSEDED_DENSE_UNAVAILABLE = 'superseded_dense_unavailable'` | `[VERIFIED: search.ts:378, 923]` |
| After the cap | Under an as-of date `rag_as_of_valid_chunks` replaces the source recheck; a plain `versions` scope has no check unless `RAG_SOURCE_RECHECK=true`, which then drops every superseded hit (D-47) | `[VERIFIED: search.ts:1591-1618; supabase/migrations/1023_source_recheck_access_groups.sql:62-69]` |

The deterministic lists:

| List | Similarity of a hit only this list found | Evidence |
|------|------------------------------------------|----------|
| `exact_id`, `table:0` | Synthetic `similarity: 1` (`hitFromLookupRow`). No `isCurrent` field | `[VERIFIED: search.ts:509-537, 673-718]` |
| `ref:0` | `similarity: null` by design (D-40) | `[VERIFIED: search.ts:543-572]` |
| `term:0` | Always null: the call sends `denseVector: null`, so SQL writes `NULL::double precision` | `[VERIFIED: search.ts:983-1002; 1043:495-497]` |
| `attr:0` | The soft search's own hit: real for a dense row, the lexical rule above otherwise | `[VERIFIED: search.ts:1006-1033, 1507-1517]` |

### 1.2 What the rank stage does with it

| Step | What happens | Evidence |
|------|--------------|----------|
| Rerank gate | Applies only with `RAG_REFUSAL_THRESHOLD=true`, a reranker with `calibrated` scores, status `ok`, a known query language and a calibrated cell of the running versions. A `fixture` cell outside eval is `cell_fixture_only`. Otherwise `not_applied` | `[VERIFIED: src/lib/rag/refusal/gate.ts:80-125]` |
| Cells in the repository | 24 of 24 cells read `"source": "fixture"`. So in production the gate never applies today | `[VERIFIED: eval/config/refusal-thresholds.json, counted with grep]` |
| Value the floor reads | Layer off: `row.hit.similarity`. Layer on: `row.standaloneSimilarity ?? 0` (or the translated value when larger) | `[VERIFIED: rank.ts:316-320]` |
| Similarity floor | Null and non-finite values are skipped. No finite value at all: `not_applied`, reason `no_dense_similarity`. Else answer when the best value is above the text floor, else `refuse`, basis `similarity_floor`, reason `below_similarity_floor` | `[VERIFIED: floor.ts:72-110]` |
| Legacy rule | The pool takes only rows of the original query's dense leg with a finite similarity: `if (row.ranks[leg] === undefined \|\| similarity === null \|\| !Number.isFinite(similarity)) continue;`. An empty pool with candidates refuses (`emptyLegacyPool`). Rows of `exact_id` join for chat and embed | `[VERIFIED: rank.ts:217-269, 433-437; floor.ts:132-141]` |
| Identifier match | Only under an applied identifier filter; answers with reason `identifier_match` | `[VERIFIED: rank.ts:281-299, 430-431]` |
| Routing | `if (refusal.record.decision === 'refuse') return { ...refusal, survivors: [] ... }`. Every other decision, `not_applied` included, passes all ranked hits on | `[VERIFIED: rank.ts:1039-1044]` |

### 1.3 Context, assembly and the result status

| Step | What happens | Evidence |
|------|--------------|----------|
| Candidate | `const similarity = row.hit.similarity ?? 0;` | `[VERIFIED: context.ts:227-248]` |
| Top-k | `fusedHits.slice(0, evalFinalTopK(profile, input, params.final_top_k))`; the default is `"final_top_k": 8`, `"rerank_input_cap": 75`, `"candidate_pool_size": 75`, `"rrf_k": 60` | `[VERIFIED: context.ts:331; eval/config/retrieval-params.json]` |
| Keep rule | v2 passes `applyRelevanceFilter: false`. `filterCandidates` keeps a chunk when `!applyRelevanceFilter \|\| reason !== null`, and the `doc.similarity >= 0.6` rule runs only when the filter is on. So v2 assembly drops nothing for a missing similarity, in any `ragMode` | `[VERIFIED: context.ts:379; assemble.ts:172-178, 615-622]` |
| Status | `deriveStatus`: error, then degraded, then `empty` when nothing survived, else ok. Then: `if (refusal?.decision === 'refuse') { status = 'empty'; reason = refusedReason(refusal); }`. A refusal wins over a degraded stage | `[VERIFIED: src/lib/rag/pipeline.ts:258-266; result.ts:379-395]` |
| Chat route | `empty` in strict mode without web search: "information not available". `error`, or `degraded` with no used document: "knowledge base temporarily unavailable" in strict, an answer without context otherwise | `[VERIFIED: src/app/api/chat/route.ts:2962-2991, 3002-3009]` |
| Embed route | Same outage rule: `result.status === 'error' \|\| (result.status === 'degraded' && result.usedDocuments.length === 0)` | `[VERIFIED: src/app/api/embed/chat/route.ts:643]` |

### 1.4 The 09-22 embed row, explained

The row runs `RAG_PIPELINE=v2`, `RAG_LEXICAL_SEARCH=true`, `RAG_RERANKER=none`, the pinned `RAG_REFUSAL_FLOOR=similarity` and `RAG_QUERY_LAYER=false`, profile `embed`, `ragMode: 'balanced'`. `[VERIFIED: tests/rag-db/embed-version-scope.test.mts:214, 255-258; eval/config/rag-eval-env.json:167, 178]`

The fixture databases also hold current documents created on `2025-01-15`, with vectors. `[VERIFIED: eval/harness/corpus.mts:8, 203; eval/harness/two-tenant.mts:33]` An undated version starts on its creation date, so on `2026-02-15` those documents are inside the range and are dense candidates. They carry a similarity, the superseded chunk does not. The floor reads their values alone, finds none above the text floor and refuses: `empty`, reason `below_similarity_floor`. The model is then called without context, because the mode is balanced. That is the "mixed" row of the table below, not the "pure" row.

The same file proves the other mixed case: with `versions: 'all'` the current text of the same lineage is a dense hit above the floor, the floor answers, and the superseded text reaches the prompt (`asked.prompt?.includes('seven units')`). `[VERIFIED: tests/rag-db/embed-version-scope.test.mts:356-376]` So Phase 4.2 showed superseded text in the context only when a current chunk carried the refusal decision. No test shows a past version answering alone.

### 1.5 Truth table

Scenario: only a past version holds the answer; the scope is `{D, D}` (an as-of date or a plain range). Three candidate sets:

- **P (pure):** no candidate has a finite similarity (no current version valid on D reached the dense leg).
- **M- (mixed, none above the floor):** current versions of other documents valid on D are dense candidates and none answers. This is the normal case.
- **M+ (mixed, one above the floor):** a current chunk of another document happens to be above the floor.

Every cell was read in the code named in 1.1 to 1.3. None was run in this session; rows 1 (M-) and 1 (M+) agree with what the two existing tests of 1.4 assert.

| # | Floor | Query layer | Rerank gate | P | M- | M+ |
|---|-------|-------------|-------------|---|----|----|
| 1 | `similarity` (default) | off | not applied | passes (`not_applied`, `no_dense_similarity`); assembled; status `ok` | refused; `empty`, `below_similarity_floor` | answers; superseded chunk in the context if it is in the top 8 |
| 2 | `similarity` | on | not applied | refused (every value is 0); `empty` | refused; `empty` | answers; same top-8 condition |
| 3 | `legacy_rule` | off or on | not applied | refused (`emptyLegacyPool`), unless an `exact_id` row joins the pool | decided on the pool members only (similarity above 0.65, or a query term in a member's file name or text); the superseded text never counts | answers |
| 4 | any | any | applied (hosted reranker, `RAG_REFUSAL_THRESHOLD=true`, a calibrated cell that applies) | decided on the top rerank score; the reranker scores superseded text too (`rank.ts:656`); answers when it is above the threshold | same | same |

Notes that hold for every row:

- `RAG_RERANKER=none`, `local_bm25` (relative scores) and a hosted reranker without an applicable cell all leave the gate `not_applied`; rows 1 to 3 then decide. `local_bm25` changes the order only. Row 4 cannot happen in production today, because every cell is `fixture`.
- `ragMode` does not change the retrieval decision (only a per-mode cell lookup, `gate.ts:58-64`). It changes what the route does with `empty`: strict without web search answers "information not available"; balanced and flexible call the model without context.
- Profiles: chat honours the scope with `RAG_VERSION_SCOPE`; embed also needs `RAG_EMBED_VERSION_SCOPE`; voice never (`profile !== 'voice'`). `[VERIFIED: src/lib/rag/query/filters.ts:439-449]` Eval behaves as chat, with the harness fixture floor (`evalFloorCalibration`) and, on a refusal, the pre-refusal candidates in the result. `[VERIFIED: rank.ts:471-472; src/lib/rag/v2/pipeline.ts:687-711]` WhatsApp passes no retrieval filter: only `src/app/api/chat/route.ts`, `src/app/api/embed/chat/route.ts` and `src/app/api/internal/rag/run/route.ts` name `retrievalFilters`. `[VERIFIED: grep over src/app/api and src/lib/whatsapp]`
- Deterministic lists: an `exact_id` or `table:0` hit carries the synthetic 1, so with the layer off it passes the similarity floor by itself (row 1), with the layer on it reads 0. A `ref:0`-only hit never passes anything (D-40). A `term:0`-only hit is null in every case.

### 1.6 What the summary of 09-22 said, corrected

"It has no similarity, so the similarity floor refuses it and assembly drops it" is half right. The floor does not refuse the chunk; it ignores it and refuses on the others. Assembly never sees it. And with no other candidate the same request passes unchecked (row 1, P).

## Part 2. Options

Sizes used below, from the legal pre-launch export: 20,919 superseded chunks, 4,305,288 tokens, so about 206 tokens a chunk. `[CITED: 09-RESEARCH-B.md:290-291, quoting eval/reports/phase-10-live/baseline-eval.md]` List prices per million tokens: `text-embedding-3-small` 0.02, `voyage-4-large` 0.12, `Qwen/Qwen3-Embedding-8B` 0.01, `BAAI/bge-m3` 0.01. `[VERIFIED: config/rag/price-table.json, entries embedding:*]`

| Option | What changes | Cost | Risk | Owner decision | Off = today provable |
|--------|--------------|------|------|----------------|----------------------|
| A. Keep vectors at publish (CAP-12) | Redefine `rag_publish_document_version` and its siblings (0803, 0806, 0809 bodies), plus a paid backfill | About USD 0.09 once at 0.02 a million; about 129 MB of vectors; every demotion re-enters HNSW (`1033:24-26`) | Breaks the phase rule (no redefinition of a chunk writer or a 1031 to 1033 object). Superseded rows in the one HNSW index make the current dense search come back short, as `09-CONTEXT.md` line 14 describes for stale rows | Yes: D-58 is the owner's confirmed design | Hard: publish changes for everyone |
| B. Lexical hits bypass the floor | A few lines in `rank.ts` | None | The match is an OR over tokens. Almost every question matches something, so strict mode would stop saying "information not available" under a version scope. It is today's row 1 P, made the rule | Yes, it weakens a core promise | Yes |
| C. A lexical evidence rule | A new threshold on term coverage or lexical score in `rank.ts`, a new calibrator mode | None at run time | `ts_rank_cd` and BM25 scores depend on the corpus and the query length; no cell type exists for them; `python -m rag_eval.calibrate refusal` writes rerank cells and similarity floors only; fixture-fitted numbers never apply outside eval (AGENTS.md). The `identifier_match` precedent rests on an exact identifier, which free text is not | Yes, for the number | Yes |
| **D. Query-time dense scoring** | One new module, one wiring line, a switch | One embedding call a request, see below | The similarity must be comparable with stored ones (pitfalls 1 to 4); fusion order changes under the switch | No (default off; turning it on is the owner's, as for every switch) | Yes: the decorator is not built while off |
| E. Stored side table | New table without HNSW, a writer on the demotion path (a trigger on `document_chunks`, or a publish redefinition), a read function, purge inventory row, paid backfill | Storage as A; no query-time vendor call; exact cosine in SQL | Adds work to every publish (60 s writer limit, migrations 1031 to 1033); touches registration bodies plan 09-07 owns; a trigger on `document_chunks` is in the spirit of what D-39 forbids | Yes: it is CAP-12 | Yes for retrieval; no for publish |
| F. Rely on the rerank gate | Nothing | None | Row 4 needs a live calibrated cell; none exists. Rank before the cap still dilutes | No | n/a |

### Option D in depth

**Where it sits.** The search stage builds one backend per leg run and every call of the request goes through it: `const backend = scoring ? withLexicalScoring(route.backend, scoring, scoringOutcomes, dfOutcomes) : route.backend;`. `[VERIFIED: search.ts:890, 913]` `withLexicalScoring` is the precedent: a wrapper whose `search` calls the real one and collects outcomes for the stage record. `[VERIFIED: search.ts:427-443]` A second wrapper at the same line sees every variant search, the delegate port (`createRetrievalPort({ ..., backend, ...})`), the soft attribute search and the binding legs. `[VERIFIED: search.ts:942-957, 1012-1027, 1047-1064, 1111-1131]`

**What the wrapper does for one `search(req)`.**

1. It acts only when `req.versionScope` is not current, `req.denseVector` is set, and `req.embeddingProfileId` is the request's serving profile. Otherwise it returns the legs untouched. The `term:0` call (`denseVector: null`) and the binding legs (scoped profile, `lexicalLimit: 0`, `09-RESEARCH-B.md:189`) therefore pass through.
2. It picks the lexical rows with `isCurrent === false` and a null or non-finite similarity.
3. It rebuilds each row's embedded text, embeds the texts it has not embedded yet in this request (one call), and computes the cosine with `req.denseVector`.
4. It returns the legs with those rows merged into `dense`, sorted by similarity descending then chunk id (the SQL order is `ORDER BY dist + 0, hid`, `1043:405`), cut to `req.denseLimit`, ranks renumbered. It sets the same similarity on the lexical entries.

**Why before fusion and not after the cap.** The brief's first idea was to score the capped candidates after the as-of check and write three fields. Reading the consumers shows four problems with that placement:

- The floor would pass on a row the context may not hold. A lexical-only row has one RRF term, at best `1 / 61`. A chunk in both lists outranks it whenever `1/(60+a) + 1/(60+b) > 1/61`, for example at rank 61 or better in both. Only 8 rows reach the context. The measured effect on real data: fusion as a site serves it (row R3) has Recall@10 0.192 against 0.442 for lexical alone (R1) and 0.442 with vectors for superseded versions (R4); "R4 minus R3 (n 26): Recall@10 +0.250 [+0.154, +0.346] shown better". `[VERIFIED: eval/reports/phase-09-live/measurements.md:122-128; 09-GATES.md:166 for the row definitions]` The slice is 26 machine-read items and is report only (D-15).
- The legacy pool needs a dense-list rank (`row.ranks[leg] === undefined` skips the row), so a value written after fusion never reaches `legacy_rule`. `[VERIFIED: rank.ts:223]`
- `standaloneSimilarity` and `translatedSimilarity` are derived from the dense legs inside the fuse stage. Merged dense legs give both for free and by the existing rule (standalone variant only; translated variants only). `[VERIFIED: search.ts:1533-1539]`
- It needs edits in more hot files. The wrapper needs one line.

The price of the earlier placement: more texts (up to the pool of 75 per search instead of the capped set), a changed fusion order under the switch, and texts embedded before the as-of check. The last point is safe: the rows come from the SQL leg that already applied the tenant key, the access keys, the not-provisional rule and the range. `[VERIFIED: 1043:292, 334-336, 342-360, 430-438]`

**The text that is embedded.** Ingest embeds `buildEmbeddingText({ section_path, content, template_header, attribute_header, table_row_separator })`, "rebuilt from stored columns only". `[VERIFIED: src/lib/rag/ingest/text/embedding-text.ts:20-31; src/lib/rag/ingest/stages/embed-write.ts:447-448]` The re-embed job rebuilds it with `embeddingTextOf(chunk, warnings, attributeHeader)` and reads the stored header through `inStepHeaders`. `[VERIFIED: src/lib/rag/ingest/reembed/run.ts:163-189, 358-363]` A lexical hit carries `content`, `sectionPath` and `docType`. `[VERIFIED: src/lib/rag/backend/types.ts:62-82]` So:

| Part of the text | Can it be rebuilt from the hit | Rule for the plan |
|------------------|-------------------------------|-------------------|
| Section path and content | Yes | Use `buildEmbeddingText` through `embeddingTextOf` |
| Profile header template | Needs document columns the hit lacks. One processing profile has a header; the others read `"header": null` | Leave rows of a doc type with a header template unscored and count them. `[VERIFIED: config/rag/processing-profiles.json:38-41, 177-180]` |
| Attribute header (`RAG_ATTRIBUTE_HEADER`) | Through `chunkHeadersFor`, one read per tenant; "an empty map without any call while the switch is effectively off" | Call it as the re-embed job does. Whether the header store still holds a superseded chunk's header is not known `[ASSUMED]`; test it in Task 2 |
| Table row lines (`RAG_TABLE_ROW_SERIALIZATION`) | The re-embed job does not add them either | Same text as the re-embed job; a stated drift for table chunks while that switch is on. `[VERIFIED: embedding-text.ts:29-30; reembed/run.ts:172-177]` |

**The embedder.** Use the document side, never the query side: providers differ (`embedDocuments` and `embedQuery` are separate methods). `[VERIFIED: src/lib/rag/embeddings/types.ts:19-29]`

- Profiles off, or a `legacy_column` profile: ingest calls `ctx.deps.embedDocuments(texts, ...)`, which is `embedBatch` (batches of `BATCH_SIZE = 100`). `[VERIFIED: embed-write.ts:124-125; src/lib/rag/ingest/deps.ts:25; src/lib/rag/embeddings/openai.ts:5, 28-42]`
- Any other profile: `getEmbeddingProviderFor(profile.provider, profile.model).embedDocuments(texts, { dims: profile.dims, signal })`, then the model and length checks. `[VERIFIED: embed-write.ts:129-133]`
- The profile to use is the one on the request's query embedding (`QueryEmbedding.profile`, null with profiles off). It already reflects an eval profile or a rollout arm. `[VERIFIED: src/lib/rag/embeddings/query-embedding.ts:14-18; search.ts:256-272]`
- Add one `RagDeps` member for the document embedder beside `embedder` and `profileEmbedder`, so tests replace it with `setRagDepsForTests`. `[VERIFIED: src/lib/rag/deps.ts:44-51, 275-287, 341-343]`

**Cost and latency.** Without the query layer one search runs, so at most 75 texts: about 15,500 tokens, USD 0.0003 at 0.02 a million and USD 0.0019 at 0.12. With the layer the cap decides. Proposed numbers, both to be registered before any run: at most 150 texts a request and a deadline of 3,000 ms inside the search stage (its timeout is 15,000 ms for chat and embed). `[VERIFIED: src/lib/rag/config.ts:62-70 (LEGACY_STANDARD, "search: 15000", which the v2 table at 74-89 does not override)]` Rows over the cap stay unscored and are counted. The latency of one embedding call for 75 short texts is not measured here `[ASSUMED: 200 to 800 ms]`; Task 3 records it. Keep the wrapper's own deadline below the stage timeout, as the binding legs do (`BINDING_STAGE_MARGIN_MS`, `search.ts:310-311, 935-938`), because the search stage fails the request when it times out.

**Caching.** None in this plan. One memo per request (chunk id to pending vector) so that variants and the identifier-filter rerun never embed a text twice. A cross-request cache is a later choice; it would need the tenant key in its key.

**Failure.** On a failed or late embedding call the wrapper returns the legs unchanged and records the failure; the search stage reads `degraded` with a detail code. That alone is not enough. If the floor then refuses, `buildV2Result` sets `empty` and strict mode says "information not available" on missing evidence. The plan therefore carries one flag from the search output to `buildV2Result`: a refusal while the scoring was incomplete reads `degraded` with its own reason, and the candidates are empty as on any refusal. The routes then answer "knowledge base temporarily unavailable" in strict mode and continue without context otherwise. `[VERIFIED: result.ts:341-350, 392-395; chat route 2962-2991; embed route 643]` The alternative, throwing inside the search stage so the request ends as `error`, needs no edit in `pipeline.ts` or `result.ts` but turns a request that other candidates could have answered into an outage. Use the flag.

**Does data go anywhere new.** No. The vendor inventory already lists `chunk_text` for every embedding host (`openai`, `deepinfra`, `voyage`, `ft_endpoint`, `openrouter_embeddings`). `[VERIFIED: docs/vendor-data-flow.md, rows of those vendors]` No inventory line changes.

**Around it.**

- Python runtime: a non-current scope is refused with `version_scope`, so TS serves it: `if (versions.scope !== 'current' || variants.some(...)) return 'version_scope';`. `[VERIFIED: src/lib/rag/v2/python-core.ts:215-221; config/rag/python-runtime-capabilities.json, unsupported "version_scope"]`
- Semantic cache: a non-current scope bypasses it with reason `version_scope`. `[VERIFIED: src/lib/rag/cache/bypass.ts:155]`
- External backends: a history scope is routed to pgvector (`backendForRequest`), so the wrapper only ever wraps pgvector. `[VERIFIED: search.ts:902-912; pgvector.ts:61-66]`
- Speculative retrieval never runs under a history scope. `[VERIFIED: search.ts:135, 1108]`
- Trace: the stage record's `detail` is a free string and `counts` a free map in TS; the eval trace carries `stage_counts: dict[str, dict[str, float]]` and `stage_status: dict[str, str]`. A new detail code and new count keys need no contract change. `[VERIFIED: src/lib/rag/types.ts:64-79; rag-sidecar/src/rag_sidecar/contracts/eval_run.py:434, 446-447]` No new stage name is needed, so the `StageName` literal, the stage timeouts and the latency budgets stay as they are. `[VERIFIED: eval_run.py:64-84]`
- Retrieval log: it stores ids, ranks and scores, no text (AGENTS.md, Phase 5.1.1). The scored rows simply carry a score.
- `superseded_dense_unavailable` stays in the detail (rule G9-B-4 (4) reads it); the new code is added beside it.

### Recommendation

**Use option D, as the wrapper described above.** It is the only option that makes a past version behave like a current one in every consumer without touching SQL, publish, the floors or the phase rules, and it closes row 1 P as well: once the rows carry a similarity, the floor applies to them.

**Runner-up: option E.** It removes the per-request vendor call and gives history a true dense search. It needs the owner (CAP-12, D-58), a writer on the demotion path and a paid backfill.

**What needs the owner:** nothing blocks planning or building. Three items are the owner's and are listed under "Open Questions".

## Part 3. The switch

**Name and values.** `RAG_VERSION_SCOPE_DENSE=off` (`query_time`). An enum, so a later stored mode (option E) can become a third value without a second switch. Not `RAG_HISTORY_*`: in this repository "history" in a variable name means conversation history (`RAG_HISTORY_NOT_EVIDENCE`, `RAG_QUERY_HISTORY_FALLBACK`, `RAG_WHATSAPP_HISTORY`). `[VERIFIED: eval/config/rag-eval-env.json; AGENTS.md, Phase 6.2]` The name holds none of `KEY`, `SECRET`, `TOKEN`, which the secret-name rule would catch (the 09-02 finding). `[CITED: 09-02-SUMMARY.md:54]`

**Why not reuse `RAG_AS_OF_FILTER` or `RAG_VERSION_SCOPE`.** The fix must cover a plain range without an as-of date, and `RAG_VERSION_SCOPE` is a shipped Phase 4.2 switch whose on-behaviour may not move without a switch (D-19).

**Prerequisite.** An effective `RAG_VERSION_SCOPE` (which already needs v2 and the lexical leg). Unmet: one `[RAG Config]` warning and `off`, in `parsePhase9Switches`, as `as-of-filter-needs-version-scope` does. `[CITED: 09-02-SUMMARY.md:36]` Typed field: `config.v2.versionScopeDense: 'off' | 'query_time'`. Embedded chat needs nothing more: it reaches a history scope only through `RAG_EMBED_VERSION_SCOPE`.

**Hash.** One key in the tuning block, only at the effective non-default value, beside `as_of_filter`. `[VERIFIED: src/lib/rag/v2/tuning-params.ts:119-128]`

**Every place a new `RAG_*` switch touches** (template: plan 09-02; each place read for `RAG_AS_OF_FILTER` on this tree):

| # | File | What |
|---|------|------|
| 1 | `scripts/init-env.js` | help line, label line, `NAME=off` under `# RAG: Retrieval` (line 662 for the precedent) |
| 2 | `src/lib/env.ts` | `process.env.NAME \|\| 'off'` (line 211) |
| 3 | `scripts/config-server.js` | three templates (lines 689, 1780, 2359) |
| 4 | `scripts/rag/env-manifest.json` | managed entry: `ragAffecting: true`, group `retrieval`, type `enum`, options, `requires`, default, one neutral help line (lines 2116-2128) |
| 5 | `config/rag/settings-classification.json` | `{ "name": ..., "side": "query" }`, no mechanism (line 25) |
| 6 | `eval/config/rag-eval-env.json` | generated: `npx tsx eval/harness/eval-env.mts --write` (`eval/harness/eval-env.mts:47-62`) |
| 7 | `src/lib/rag/config-gate/rag-affecting.generated.json` | generated: `node scripts/check-config.mjs --write-rag-affecting` (`scripts/check-config.mjs:24`) |
| 8 | `README_RAG_PIPELINE.md` | generated region only: `node scripts/rag/gen-pipeline-doc.mjs` |
| 9 | `src/lib/rag/config.ts` | `RagEnvInput`, `memoKey`, `V2Config`, `parsePhase9Switches` |
| 10 | `src/lib/rag/deps.ts` | `readRagEnvInput` (line 174), and the new document-embedder member |
| 11 | `src/lib/rag/v2/tuning-params.ts`, `src/lib/rag/v2/config-hash.ts` | the conditional key and its type |
| 12 | `eval/harness/run-config.mts` | allowed values (line 182 for the precedent), only if a run configuration sets it |
| 13 | `tests/rag-e2e/defaults-equal-phase54.test.mts` | one `LATER_PIN_ADDITIONS` line (line 56) |
| 14 | `tests/rag-db/eval-v2-overlay.test.mts` | the exact allow-list, only with row 12 (line 119) |
| 15 | `tests/ui/config-phase9-switches.test.ts`, or a new file of the same shape | the generated Config UI row (line 28) |
| 16 | `tests/rag/config.test.ts`, `tests/rag/v2/config-hash-phase9.test.ts` (or a new hash test) | reader cases; pinned default hashes still equal |
| 17 | `tests/rag/v2/python-core-seam.test.ts` | `CLASSIFIED_CONFIG_READS` must name every `config.*` read inside `runSearchStages`; add `config.v2.versionScopeDense` (lines 720-730). A new member of `SearchStagesInput` would need a disposition there too |

`src/lib/rag/types.ts` needs no change `[ASSUMED, as 09-02 found for its switches]`. `tests/lib/rag-settings-hash.test.ts` got a row for one 09-02 switch only; run it. No file under `scripts/config-ui/` changes: the row is generated from the manifest. `[CITED: 09-02-SUMMARY.md:34]`

**Checks that must pass:** `node scripts/check-config.mjs`, `node scripts/ci/check-settings-classification.mjs`, `node scripts/rag/gen-pipeline-doc.mjs --check`, `node scripts/check-release-defaults.mjs`, `node scripts/ci/check-rag-boundary.mjs`, `node scripts/ci/check-language-literals.mjs`, `node scripts/ci/check-identifier-domain-words.mjs`, `node scripts/ci/check-migration-numbers.mjs`, and `git diff --quiet <base> HEAD -- scripts/config-ui src/components`.

**The off proof.**

- With the switch off the wrapper is not constructed: the backend expression at `search.ts:913` is today's. No call, no record, no code, no key.
- `tests/rag-e2e/defaults-equal-phase9.test.mts` compares every entry point with a reference recorded at `8609f6dc`, before the phase; a new off switch must leave it passing unchanged. The plan runs it and does not record again. `[VERIFIED: tests/rag-e2e/defaults-equal-phase9.reference.json:3; tests/rag-e2e/phase9-defaults-probe.mts:273-294]`
- The pinned default and `v2-default` hashes of `tests/rag/v2/config-hash-phase9.test.ts` still hold.
- `npm run test-rag -- --out <dir>` and `--fixture-mode ingest`: `paired.all_zero == true` in both.
- Its own row: the history-scope scenario with the switch unset makes the same number of `POST /v1/embeddings` calls on the fake edge as on the base, and the search detail string is unchanged. `[VERIFIED: eval/harness/fake-edge.mts:27-37, 629]`

## Part 4. Migration

**The recommended option needs no migration.** It adds no table, column, index or function and redefines nothing. The rules of D-26 for new SQL functions therefore do not come into play.

For the record, if a later plan builds option E: the highest number on this tree is 1045 (`1045_lexical_narrow_gin.sql`), so the next free number here is 1046. `node scripts/ci/check-migration-numbers.mjs` printed `ok: every migration number is used by one migration` (exit 0). That script checks only the working tree: it fails when two different slugs share a number; it does not look at other branches. `[VERIFIED: scripts/ci/check-migration-numbers.mjs:16-44]` A number is claimed by hand (D-23, D-50): fetch every origin branch, list the numbers used on all of them, take the next free one, commit and push a valid-SQL placeholder at once. `git ls-remote --heads origin` listed 1,593 branches; one name suggests a reserved number, `reserve/04-53-1043`, which is on this tree. No branch name suggests a number above 1045. A name proves nothing about file contents; only the executor's scan decides.

## Part 5. Isolation, access, strict mode

**Tenant and access.** The wrapper touches only rows a SQL leg returned to the service-role client for this request. Those legs filter by the scope's tenant key and, while access groups are on, by the caller's keys on chunk and document: `c.tenant_key = $2`, `c.access_groups && $24::text[] AND d.access_groups && $24::text[]`. `[VERIFIED: 1043:292, 334-336]` pgvector refuses a request whose access filter is not the one its scope resolves to. `[VERIFIED: pgvector.ts:454-459]` Under an as-of date the capped candidates then pass `rag_as_of_valid_chunks`, which asserts the tenant first and repeats the access guards. `[VERIFIED: supabase/migrations/1041_as_of_valid_chunks.sql:45-52, 68-81]` The per-request memo is created inside `runSearchStages`, so nothing outlives the request.

**Tests to mirror, not to edit.** `tests/rag-db/access-canary-matrix.test.mts` and `tests/rag-db/v2-two-tenant-matrix.test.mts` belong to plan 09-30 only (hot-file table). The new plan writes its own file with a two-tenant row (multi-tenant mode: tenant B holds the same words in a superseded version; nothing of B is embedded, scored or returned for A) and an access row (an outsider of a group gets no restricted superseded text and the embedder is never sent it). The two-tenant fixture of `tests/rag-db/embed-version-scope.test.mts` (`seedLineage` for two tenants, lines 118-162, 297-298) is the pattern.

**Strict "information not available".**

| Case | Expected | How option D keeps it | Proof |
|------|----------|-----------------------|-------|
| 1. Answer only in a past version, question as of D | answer with the past text | the row carries a real cosine above the floor and a dense rank | PGlite row: the text is in the prompt; result `ok` |
| 2. No answer in any version valid on D | `empty`, the same text | every candidate, stored or scored, is below the floor | PGlite row: `empty`, `below_similarity_floor`; chat route test for the unchanged text |
| 3. Lexical junk match in a past version | `empty` | its cosine is low. This also fixes row 1 P | PGlite row with no current candidate in range and the switch on: `empty` (today: `ok`) |
| 4. Stage failure | never "information not available" | the incomplete flag turns a refusal into `degraded` | unit test with a failing embedder: `degraded`, no used document; route tests for the outage text |

**Entry points.** Embed: anonymous visitors can trigger the embedding call when `RAG_VERSION_SCOPE`, `RAG_EMBED_VERSION_SCOPE` and the new switch are all on. The cap bounds one request; the embed rate limit bounds the rest. Voice: never a version scope. Eval route: as chat, and the Python arm refuses the scope. WhatsApp: no retrieval filter is passed; a sub-question scope from the query layer would act per variant, inside the caller's own scope.

**D-40 does not move.** The wrapper reads only `legs.lexical` of backend searches. A `ref:0` row is built later from the lookup rows (`hitFromReferenceRow`, `similarity: null`) and never passes through the backend. A row both `ref:0` and a lexical leg found keeps the other list's hit (`referenceRankedList`), which is then a scored hit; its evidence is the cosine, not the reference. `[VERIFIED: search.ts:543-572, 663-671]` `exact_id` and `table:0` rows keep their synthetic 1 and are not touched. Task 2 asserts both.

## Standard Stack

No new library. The plan uses what is in the repository.

| Piece | Where | Use |
|-------|-------|-----|
| Backend wrapper pattern | `src/lib/rag/v2/stages/search.ts:427-443` | shape of the decorator and of its outcome list |
| Embedded text | `src/lib/rag/ingest/text/embedding-text.ts`, `src/lib/rag/ingest/reembed/run.ts:163-189` | `buildEmbeddingText`, `embeddingTextOf`, `inStepHeaders` |
| Document embedders | `src/lib/rag/embeddings/openai.ts:28`, `src/lib/rag/embeddings/registry.ts:91` | `embedBatch`, `getEmbeddingProviderFor(...).embedDocuments` |
| Numbers file loader | `src/lib/rag/references/params.ts`, `config/rag/reference-keys.json` | pattern for a small validated numbers file |
| Prerequisite warning | `parsePhase9Switches` in `src/lib/rag/config.ts` | one warning per unmet need |

**Installation:** none. **Package Legitimacy Audit:** not applicable, the plan installs nothing.

## Architecture Patterns

### Data flow

```
request (asOf D, or versions range)
  -> query stages -> embed stage: one vector per variant
  -> search stage, per variant:
       backend.search(req)                      [pgvector: dense rows, lexical rows]
         -> withVersionDense (only: switch effective AND history scope)
              lexical rows, superseded, no similarity
                -> rebuild embedded text -> document embedder (once per chunk per request)
                -> cosine with req.denseVector
                -> merge into dense list, renumber ranks
              on failure: legs unchanged, outcome "failed"
  -> fuse (RRF) -> standalone / translated similarity -> dedupe, cap
  -> as-of check (as-of only) -> rank: rerank, refusal (unchanged code) -> context (unchanged code)
  -> result: refusal + scoring incomplete => degraded; else as today
```

### Recommended structure

```
src/lib/rag/v2/version-dense.ts          # new: the decorator, text rebuild, cosine, merge (planning-time name)
config/rag/version-scope-dense.json      # new: max texts a request, deadline in ms
src/lib/rag/v2/stages/search.ts          # one wiring line; detail code and status; the incomplete flag on the output
src/lib/rag/v2/pipeline.ts               # one line: pass the flag to buildV2Result
src/lib/rag/v2/result.ts                 # the status rule for a refusal while incomplete
```

### Pattern: wire a wrapper only while its switch is effective

```typescript
// Source: src/lib/rag/v2/stages/search.ts:913 (today's line), shape of the change
const scored = scoring ? withLexicalScoring(route.backend, scoring, scoringOutcomes, dfOutcomes) : route.backend;
const backend = config.v2.versionScopeDense === 'query_time' && anyHistoryScope
  ? withVersionDense(scored, { /* serving profile, memo, numbers, outcomes */ })
  : scored;
```

With the switch off `backend` is the same object as today.

### Anti-patterns to avoid

- **Writing similarity after fusion.** It misses the legacy pool and the standalone and translated values, and it lets the floor pass on a row outside the top 8.
- **Using the query-side embedder for chunk text.** Providers with a query instruction or separate prompts would give another vector.
- **A new stage name.** It would pull in the stage-name test, the timeouts, the latency budgets and their Python test for no gain.
- **Throwing on an embedding failure without a decision.** It ends the request as an error even when other candidates would answer.
- **A cross-request cache in the first version.** It adds a tenant-isolation surface for a small saving.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| The embedded text of a chunk | a new string builder | `embeddingTextOf` / `buildEmbeddingText` | any difference moves the similarity away from the calibrated floor |
| Document-side embedding per profile | direct vendor calls | `embedBatch`, `getEmbeddingProviderFor(...).embedDocuments` | MRL dims, the sidecar route, fine-tune prompts and model checks live there |
| A refusal rule for history | a lexical threshold | the existing floors, fed with a real similarity | nothing new to calibrate |
| Per-stage timeout handling | a second stage | a deadline inside the search stage, as the binding legs have | one record, one timeout |

**Key insight:** the missing thing is one number per row. Supplying that number at the dense-leg boundary lets all existing logic run unchanged.

## Common Pitfalls

### Pitfall 1: the query-time vector is not the stored one
**What goes wrong:** the similarity drifts from what a stored vector would give, so the calibrated floor is wrong for these rows.
**Why:** a different text (header template, attribute header, table row lines) or the query-side call.
**How to avoid:** the table in "The text that is embedded"; unscorable rows stay unscored and are counted.
**Check:** a test seeds the same text once as a current chunk and once as a superseded chunk; the two similarities agree within 1e-6 on the fixture embedder.

### Pitfall 2: BGE-M3 in sidecar mode never falls back to the hosted API
**What goes wrong:** the document embedding fails with `embedding_sidecar_unavailable`.
**How to avoid:** treat it as a scoring failure (degraded, legs unchanged). Never route around the provider the profile names.

### Pitfall 3: binding legs use a scoped profile
**What goes wrong:** rows scored with the wrong model.
**How to avoid:** the wrapper acts only when `req.embeddingProfileId` is the serving profile; the binding legs send `lexicalLimit: 0` anyway.

### Pitfall 4: `halfvec` precision
**What goes wrong:** a test expects a byte-equal similarity.
**Why:** SQL computes on `halfvec`; the wrapper computes in doubles. `[ASSUMED: the difference is far below any floor]`
**How to avoid:** compare with a tolerance.

### Pitfall 5: cap and cost
**What goes wrong:** the query layer multiplies searches; an anonymous embed visitor multiplies requests.
**How to avoid:** one cap a request, the per-request memo, a count of unscored rows in the trace, the embed rate limit.

### Pitfall 6: a refusal after a failed scoring reads `empty`
**Why:** `result.ts:392-395` overrides the derived status.
**How to avoid:** the incomplete flag (Part 2, "Failure").

### Pitfall 7: hot files with plan 09-24
**What goes wrong:** both plans edit `search.ts` near the leg runs and `pipeline.ts` near the search call.
**How to avoid:** declare the order in the hot-file table. 09-24's own check `git diff --numstat ... pipeline.ts` reads against its own base, so a line of 09-34 does not break it. 09-24's rerun without a proposal has no history scope, so the wrapper is simply absent in that run. `[CITED: 09-24-PLAN.md:128, 146]`

### Pitfall 8: the Python seam test reads the source of `runSearchStages`
**What goes wrong:** `tests/rag/v2/python-core-seam.test.ts` fails on an unclassified `config.*` read or `SearchStagesInput` member.
**How to avoid:** add the classification line (Part 3, row 17). 09-22 hit the same test (its deviation 3).

### Pitfall 9: fusion order changes under the switch
**What goes wrong:** a gate that compares ranks with the switch on against a baseline moves.
**How to avoid:** the change is confined to requests with a non-current scope; say so in the plan's gates and prove it with a current-scope row whose result is deep-equal with the switch on and off.

### Pitfall 10: `RAG_SOURCE_RECHECK=true` with a plain range still drops every superseded hit (D-47)
The wrapper scores the rows and the recheck then removes them. This is the known debug item; the plan states it and does not fix it.

## Code Examples

### The rows to score and the merge (shape, not final code)

```typescript
// Sources: src/lib/rag/backend/types.ts:62-82 (RankedHit), src/lib/rag/backend/pgvector.ts:98-123 (mapRow),
// supabase/migrations/1043_lexical_gather_bounded.sql:405 (ORDER BY dist + 0, hid)
const wanted = legs.lexical.filter(
  (hit) => hit.isCurrent === false && (hit.similarity === null || !Number.isFinite(hit.similarity)),
);
// ... embed the texts of `wanted` once per request, cosine with req.denseVector ...
const dense = [...legs.dense, ...scored]
  .sort((a, b) => (b.similarity as number) - (a.similarity as number) || (a.chunkId < b.chunkId ? -1 : 1))
  .slice(0, req.denseLimit)
  .map((hit, index) => ({ ...hit, rank: index + 1 }));
```

### The document embedder for a profile

```typescript
// Sources: src/lib/rag/ingest/stages/embed-write.ts:120-139, src/lib/rag/ingest/deps.ts:25
// profile null or legacy_column: the ingest embedder (embedBatch); else the profile's provider, then the model and length checks.
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| History is lexical and deterministic only (D-58) | unchanged by default; with the switch on, lexical-found superseded rows also get a dense score at query time | this plan, behind a switch | point-in-time answers about a past version become possible without stored vectors |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | One embedding call for up to 75 short texts takes 200 to 800 ms | Part 2, cost | the deadline of 3,000 ms may be too tight or the latency too high for chat; Task 3 measures it |
| A2 | The stored attribute header of a superseded chunk is still readable through `chunkHeadersFor` | Part 2, text | rows of tenants with a header get a text without it; the similarity drifts; Task 2 tests it or leaves such rows unscored |
| A3 | Embedding vendors return the same vector for the same text and model over time | Pitfall 1 | a silent model change moves similarities; the same risk exists for every query embedding today |
| A4 | The `halfvec` rounding difference is far below any floor | Pitfall 4 | none for decisions; only test tolerances |
| A5 | Superseded versions come only from the unified ingestion pipeline, so their embedded text follows `buildEmbeddingText` | Part 2, text | a legacy-written superseded chunk would be embedded with another text; check in planning with one grep of the legacy writer |
| A6 | `src/lib/rag/types.ts` needs no change for the switch | Part 3 | one more owned file |
| A7 | `check-rag-boundary` allows a document-embedder call from a new module inside `src/lib/rag` | Part 3 | the module must move or the boundary list gets an entry; run the check in Task 1 |

## Open Questions

For the owner:

1. **Query-time embedding beside D-58.** D-58 says history stays "lexical and deterministic only". The switch changes that sentence where it is on: superseded text is sent to the embedding vendor on each history request, at a cost of a few hundredths of a cent. It ships off. Recommendation: the owner confirms it when a site turns the switch on, not before.
2. **CAP-12 stays open.** The reading says "history vectors: shown better" on 26 report-only items. Option E is the durable form. Recommendation: decide after this switch has been read on a real set.
3. **Turning the switch on anywhere** is an owner action and, once the gate population is `real`, needs a ship check.

For the orchestrator, not the owner:

4. **Gates.** `09-GATES.md` may not be edited by a plan (D-20). The new plan needs its numbers (the cap, the deadline) and its pass rules registered before its first run, by the planning pass.
5. **Order with 09-24 and 09-32.** 09-24 shares `search.ts` and `pipeline.ts`; 09-32 alone owns the prose of `AGENTS.md` and `README_RAG_PIPELINE.md`, so the new switch's sentences go to 09-32 or the plan runs after it.
6. **Fusion order.** The recommended placement changes the order of candidates under the switch. If only the refusal may change, the post-cap variant is the fallback, with the three weaknesses named in Part 2.
7. **Proof run.** 09-31 runs the fixture gates under `cap-all-on`, which will not hold the new switch. Whether a run configuration with it joins that proof is a planning choice.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | every test and check | yes | v22.23.5 | none |
| `node_modules` | vitest, tsx, PGlite | no, not installed in this checkout | none | `npm ci --ignore-scripts` (precondition of 09-02) |
| `uv` and PyPI access | Python worker suites, `eval/` | not probed | none | 09-22 needed `SSL_CERT_FILE=/root/.ccr/ca-bundle.crt` for `uv sync` |
| git remote | migration scan (not needed) | yes | 1,593 heads listed | none |

**Missing with no fallback:** none. **Missing with fallback:** `node_modules`.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | vitest 5.1.1 for `tests/rag/**/*.test.ts`; `node --import tsx --test` for `tests/rag-db/*.test.mts` and `tests/rag-e2e/*.test.mts` on PGlite 0.5.17, both deployment modes; eval smoke through `npm run test-rag` |
| Config file | `vitest.config.ts` |
| Quick run command | `npx vitest run tests/rag/v2/version-dense.test.ts tests/rag/v2/search-version-dense.test.ts` |
| Full suite command | the gate list below |

**Gates plan 09-22 ran** (from its SUMMARY, to be repeated with the new files):

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`; `npm run typecheck:new`
- `npx vitest run` on every test that imports `v2/stages/search`, `v2/stages/binding-legs`, `retrieval/as-of-check`, `v2/python-core` or `query/filters`, plus translation-seam, binding-legs-pipeline, search-backend and source-recheck
- `node --import tsx --test`, foreground, both modes: as-of-legs, source-recheck, version-scope, version-scope-e2e, binding-leg-two-tenant, translations-two-tenant, search-path-empty, definer-search-path-pglite, base-invoker-grants, purge-grants, schema-equality, access-catalog-sentinel, access-readiness, embed-version-scope
- `npm run test-rag -- --out eval/out/<plan>` and `npm run test-rag -- --fixture-mode ingest --out eval/out/<plan>-ingest`, each with `paired.all_zero == true`
- `tests/rag-e2e/defaults-equal-phase9.test.mts`
- check-rag-boundary, check-config, check-language-literals, check-settings-classification, check-identifier-domain-words, check-migration-numbers

### Requirement to test map

| Behaviour | Test type | File (new unless noted) | Command |
|-----------|-----------|-------------------------|---------|
| The wrapper scores superseded lexical rows, merges and renumbers; passes through on current scope, null vector, other profile | unit | `tests/rag/v2/version-dense.test.ts` | `npx vitest run tests/rag/v2/version-dense.test.ts` |
| Text rebuild equals `embeddingTextOf`; unscorable rows counted; cap; memo across variants; deadline | unit | same file | same |
| Stage wiring: off means the same backend calls and the same detail; on adds the code and counts; failure is `degraded`; ref:0-only, exact_id and table:0 rows untouched | unit | `tests/rag/v2/search-version-dense.test.ts` (pattern: `tests/rag/v2/search-as-of.test.ts`) | `npx vitest run tests/rag/v2/search-version-dense.test.ts` |
| A refusal while incomplete reads `degraded`, never `empty` | unit | `tests/rag/v2/version-dense-result.test.ts` | vitest |
| The positive row 09-22 could not assert: as-of D, embed, balanced, the valid superseded text is in the prompt | PGlite, both modes | `tests/rag-db/version-dense-e2e.test.mts` (pattern: `tests/rag-db/embed-version-scope.test.mts`) | `node --import tsx --test tests/rag-db/version-dense-e2e.test.mts` |
| The plain `versions {from: D, to: D}` row answers too | PGlite | same file | same |
| Negatives: nothing valid on D answers gives `empty`; a junk lexical match gives `empty`; the pure case now refuses | PGlite | same file | same |
| Query layer on (standalone value), `legacy_rule` floor, translated floor | unit, with fakes | `tests/rag/v2/search-version-dense.test.ts` | vitest |
| Same similarity for the same text stored and scored | PGlite | same e2e file | node test |
| Two tenants; access-group outsider; nothing foreign is embedded | PGlite, multi-tenant | same e2e file | node test |
| Off: no extra `/v1/embeddings` call, same search detail | PGlite | same e2e file, read from `edge.calls` | node test |
| Switch in every location; generated row; hash key only when effective; pinned hashes equal | unit | `tests/ui/config-version-dense-switch.test.ts`, `tests/rag/v2/config-hash-version-dense.test.ts`, `tests/rag/config.test.ts` (existing) | vitest |
| Off identity on the tree | e2e | `tests/rag-e2e/defaults-equal-phase9.test.mts` (existing, run only) and both smoke tiers | as above |

**Fake embedder.** Unit tests replace the new `RagDeps` member through `installDeps` and `setRagDepsForTests` (`tests/rag/helpers/pipeline-fakes`, `fakeEmbedder`). PGlite tests need no fake: the fake edge serves `/v1/embeddings` with the fixture embedder, the same function (`embedText`) that seeds the stored vectors, so a scored similarity equals a stored one. `[VERIFIED: eval/harness/fake-edge.mts:619-640; tests/rag-db/embed-version-scope.test.mts:57-59]`

**Fixtures.** Invented neutral nouns, as the existing row uses (`vantrelquor`, "units per cycle"). The negative rows need a question whose words appear in the past version but whose meaning does not.

### Sampling Rate

- **Per task commit:** the quick run command plus `npx tsc --noEmit -p tsconfig.json`.
- **Per wave merge:** the gate list above.
- **Phase gate:** the gate list green before `/gsd-verify-work`.

### Wave 0 Gaps

- [ ] `tests/rag/v2/version-dense.test.ts`, `tests/rag/v2/search-version-dense.test.ts`, `tests/rag/v2/version-dense-result.test.ts`
- [ ] `tests/rag-db/version-dense-e2e.test.mts`
- [ ] `tests/ui/config-version-dense-switch.test.ts`, `tests/rag/v2/config-hash-version-dense.test.ts`
- [ ] `npm ci --ignore-scripts` in the executor's checkout

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | unchanged |
| V3 Session Management | no | unchanged |
| V4 Access Control | yes | rows come only from SQL legs that filtered by tenant and access keys; the as-of check repeats it; two-tenant and outsider tests |
| V5 Input Validation | yes | switch values parsed by `parseNamedChoice`; numbers file validated on load |
| V6 Cryptography | no | none |
| V8 Data Protection | yes | chunk text goes only to the embedding host that already receives it at ingest; no text in logs, traces or the retrieval log |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Text of another tenant sent to the vendor or scored | Information disclosure | the wrapper reads only its own request's legs; per-request memo; two-tenant test asserts the embedder never receives foreign text |
| Restricted text of an access group embedded for an outsider | Information disclosure | SQL filters before the wrapper; outsider test |
| Cost amplification through anonymous embed requests | Denial of service | cap a request, embed rate limit, the switch needs `RAG_EMBED_VERSION_SCOPE` for embed |
| A failed scoring read as "no information" | Tampering with the answer contract | the incomplete flag; test of case 4 |
| A switch on while version scope is off | Elevation of privilege | effective value resolved once in `loadRagConfig`; one warning |
| Cache mixing configurations | Tampering | the hash key at the effective value; history scopes bypass the semantic cache anyway |

## Part 7. Inputs for planning

### Files

| File | New or modified | Other Phase 9 owners (wave) | On this base |
|------|-----------------|-----------------------------|--------------|
| `src/lib/rag/v2/version-dense.ts` | new | none | n/a |
| `config/rag/version-scope-dense.json` | new | none | n/a |
| `src/lib/rag/v2/stages/search.ts` | modified | 09-15 (4), 09-22 (5), 09-24 (6) | 09-15 and 09-22 merged; **09-24 not executed** |
| `src/lib/rag/v2/pipeline.ts` | modified, one line | 09-19 (2), 09-13 (3), 09-15 (4), 09-24 (6) | all merged except **09-24** |
| `src/lib/rag/v2/result.ts` | modified | 09-13 (3) | merged |
| `src/lib/rag/deps.ts`, `src/lib/rag/config.ts`, `src/lib/env.ts`, `scripts/init-env.js`, `scripts/config-server.js`, `scripts/rag/env-manifest.json`, `config/rag/settings-classification.json`, `eval/config/rag-eval-env.json`, `src/lib/rag/config-gate/rag-affecting.generated.json`, `eval/harness/run-config.mts`, `tests/rag-e2e/defaults-equal-phase54.test.mts` | modified | 09-02 only (1). The index rule "Only plan 09-02 edits the config sync set" needs a second owner | 09-02 merged |
| `src/lib/rag/v2/tuning-params.ts`, `src/lib/rag/v2/config-hash.ts` | modified | 09-02 (1), 09-13 (3) for `config-hash.ts` | merged |
| `README_RAG_PIPELINE.md` | generated region only | 09-02 (1), 09-32 (8) | 09-02 merged; **09-32 not executed** |
| `AGENTS.md` | not edited by this plan | 09-32 only (8) | **not executed** |
| `tests/rag/v2/python-core-seam.test.ts` | modified, one line | none in the index (09-22 edited it outside its list) | n/a |
| `tests/rag-db/eval-v2-overlay.test.mts`, `tests/rag/config.test.ts`, `tests/ui/config-phase9-switches.test.ts` | modified, or new files of the same shape | 09-02 (1) | merged |
| the new test files of "Validation Architecture" | new | none | n/a |

Plans with a SUMMARY and commits on this base: 09-01 to 09-15, 09-17 to 09-23, 09-25 to 09-28. Not on this base: **09-16** (a branch `exec/09-16` exists on origin; it owns `context.ts`, `assemble.ts` and `types.ts`, none of which this plan touches), **09-24**, **09-29**, **09-30**, **09-31**, **09-32**, **09-33**. `[VERIFIED: git log on this branch; SUMMARY files in the phase directory; git ls-remote]`

### Proposed tasks

Each task: a RED commit that fails on an assertion, then GREEN.

1. **Task 1, tracer.** The switch through every config location, inert. The decorator with the document embedder, wired at the one line. RED: the PGlite positive row (as-of D, embed, balanced: the superseded text is in the prompt), which fails on the base with `empty`. GREEN: it passes, and so does the plain range row. Off row: no extra embedding call.
2. **Task 2, decisions and failure.** Negatives (cases 2 and 3), the pure case, the incomplete flag through `pipeline.ts` and `result.ts` (case 4), the cap and the deadline from the numbers file, trace code and counts, query layer on, `legacy_rule`, the translated floor, the untouched `ref:0`, `exact_id` and `table:0` rows, unscorable rows, the same-similarity check.
3. **Task 3, isolation and off identity.** Two-tenant and access rows in the plan's own file; the hash test; the Python seam classification; the generated files; both smoke tiers; `defaults-equal-phase9`; the measured latency and token count of the fixture rows in the SUMMARY.

## Sources

### Primary (HIGH confidence, read in this session)

- `src/lib/rag/v2/stages/search.ts`, `rank.ts`, `context.ts`; `src/lib/rag/v2/pipeline.ts`, `result.ts`, `python-core.ts`, `tuning-params.ts`
- `src/lib/rag/refusal/floor.ts`, `gate.ts`; `src/lib/rag/context/assemble.ts`, `relevance.ts`; `src/lib/rag/pipeline.ts`; `src/lib/rag/fusion/rrf.ts`, `dedupe.ts`
- `src/lib/rag/backend/pgvector.ts`, `types.ts`; `src/lib/rag/retrieval/as-of-check.ts`; `src/lib/rag/query/filters.ts`; `src/lib/rag/cache/bypass.ts`
- `src/lib/rag/ingest/text/embedding-text.ts`, `ingest/stages/embed-write.ts`, `ingest/reembed/run.ts`, `ingest/attributes/header.ts`, `ingest/deps.ts`; `src/lib/rag/embeddings/*.ts`; `src/lib/rag/deps.ts`, `config.ts`
- `supabase/migrations/1043_lexical_gather_bounded.sql`, `1041_as_of_valid_chunks.sql`, `1033_publish_hot_flip.sql`, `1023_source_recheck_access_groups.sql`, `0806_supersession.sql`, `0425_search_path_empty.sql`
- `src/app/api/chat/route.ts`, `src/app/api/embed/chat/route.ts`
- `tests/rag-db/embed-version-scope.test.mts`, `tests/rag/v2/search-as-of.test.ts`, `tests/rag/v2/python-core-seam.test.ts`, `tests/rag-e2e/phase9-defaults-probe.mts`
- `eval/config/*.json`, `config/rag/*.json`, `eval/harness/fake-edge.mts`, `corpus.mts`, `two-tenant.mts`, `eval-env.mts`
- `eval/reports/phase-09-live/measurements.md`; the phase directory: `09-CONTEXT.md`, `09-PLAN-INDEX.md`, `09-GATES.md`, `09-02-PLAN.md`, `09-02-SUMMARY.md`, `09-22-SUMMARY.md`, `09-24-PLAN.md`, `09-RESEARCH-B.md`; `.planning/phases/04.2-retrieval-tuning-additions/04.2-CONTEXT.md`
- Commands run: `node scripts/ci/check-migration-numbers.mjs` (exit 0); `git ls-remote --heads origin` (1,593 heads)

### Secondary and tertiary

None. No web source was used; the question is about this repository.

## Metadata

**Confidence breakdown:**
- Failure chain: HIGH. Every step was read; two existing tests assert the two mixed cases. Not re-run here: `node_modules` is absent.
- Recommended design: MEDIUM. It follows an existing wrapper pattern and existing embedders; its latency and its effect on a real set are not measured.
- Pitfalls: MEDIUM to HIGH. Each is tied to a line read; A1, A2 and A5 are assumptions.

**Research date:** 2026-12-08
**Valid until:** the next change of `search.ts`, `rank.ts` or `result.ts` on trunk; re-check line numbers after plan 09-24 or 09-16 merges.
