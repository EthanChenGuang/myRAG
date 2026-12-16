# Phase 9: Structure, Time & Reference Capabilities - Research, part C (reference resolution)

**Researched:** 2026-12-06
**Part:** C of three parallel parts (A unit integrity, B version awareness, C reference resolution). A fourth pass synthesises the parts into `09-RESEARCH.md`.
**Requirements owned:** CAP-06, CAP-07, CAP-08, CAP-09, and the parts of CAP-10 that prove C
**Domain:** deterministic reference resolution in a Postgres + Next.js retrieval pipeline (tenant regular expressions in a time-boxed worker, a derived key store, an exact retrieval leg fused by RRF, bounded one-hop context expansion)
**Base read:** branch `plan/phase-09` at `2f6532d03` (trunk ends at migration 1033)
**Confidence:** HIGH for what exists today (read in source this session); MEDIUM for the proposed mechanisms (design recommendations, not yet built); LOW for latency on the deployed runtime (one local measurement only)

<user_constraints>
## User Constraints (from 09-CONTEXT.md)

Decisions D-01 to D-09 belong to the delivered plan 09-01 and are not repeated here (`09-CONTEXT.md`, section "Request 22"). D-10 to D-34 are copied verbatim.

### Locked Decisions

#### Phase scope and order (orchestrator decision of 2026-12-06; D-11, D-12 and D-18 are this session's reading of it)

- **D-10: Order C, B, A.** The capabilities are planned and built in this order: C, reference resolution; B, version awareness; A, unit integrity. This replaces the order the gap analysis suggested before the baseline (A, B1, C1 to C3, B2, C4).
- **D-11: C is planned in full.** CAP-06 (tenant reference patterns and the document-key alias table), CAP-07 (reference keys on chunks, with the rebuild command), CAP-08 (the exact reference leg) and CAP-09 (one-hop expansion) each get plans. C is the only capability rule G4-8 confirms, and its confirmation rests on 3 items; the plans say so and promise no gain on the real set.
- **D-12: C does not wait for A.** Reference keys are built from structure the chunks store today (the document key, and the unit path that the stored section path gives), so C works at the granularity of whole-line sections without `RAG_UNIT_LOCATORS`. When A is built later, its inline unit paths extend the same key by further elements; the key format, its storage and its functions are designed now so that this needs no second schema change. CAP-07's words "unit path from CAP-02" are met at section granularity in this run and at inline-unit granularity when A is built.
- **D-13: B is planned in full, with a registered `version@1` reading.** CAP-04 (import-supplied validity) and CAP-05 (point-in-time retrieval) each get plans. Because the misses rule G4-7 cannot see a wrong version that sits beside a current-version hit, a `version@1` reading for B is registered in `09-GATES.md` before any run: what is measured, on which items, with which candidate set, and what each outcome is called. CAP-12 (history vectors) stays an owner decision and is not planned (this session's reading); the B reading reports the lexical-only case and the case with dense vectors for superseded versions side by side, which is the measured evidence CAP-12 asks for.
- **D-14: A is a measurement plan first.** No evidence for A exists, so this run writes one measurement plan for A and no build plan. The measurement reads what the golden set cannot show (how sections of the real corpus are split into chunks, what the later pieces lose, and what a repeated lead-in changes in memory), against a reading registered in `09-GATES.md` before it runs. The build plans of CAP-01, CAP-02 and CAP-03 are written by a later planning run, and only if the registered reading says `A: confirmed`. Until then those three requirements are carried by the measurement plan, and the plan index declares the build as not planned, with the reading it waits for.
- **D-15: Small slices are report only.** The `point_in_time` and `norm_reference` DEV slices hold fewer than 30 items and are machine-read. No reading on them gates anything in this phase: they are recorded with their interval and their weight. What gates is the synthetic fixture (CAP-10) and the off-equals-today proof.
- **D-16: Phase 10 does not change.** The candidate models and plans 10-08 to 10-23 are untouched, and no plan of this phase edits a file of the Phase 10 directory, `10-GATES.md` included. The capability arms on the legal site stay Phase 10's arm 7 under its rules G17-1 to G17-6 (new caps registered there and approved by the owner before those arms run); they are planned by a later `/gsd-plan-phase 10` run. Phase 9 ends with a hand-off note that names the switches, the commands and the tenant files those arms need.
- **D-17: No plan for the reranker.** The hosted reranker is the largest measured gain and is already in the v2 site arms. This phase plans nothing for it.
- **D-18: Optional and foreign items stay out.** CAP-11 (structured markup input) stays deferred. CAP-12 stays an owner decision (D-13). CAP-13 is delivered (plan 09-01). The capability requests 1 to 21 of `08.1-PHASE9-REQUESTS.md` are not CAP requirements of this roadmap entry and are not planned here.

#### Rules every plan of the phase follows (orchestrator decision of 2026-12-06)

- **D-19: Every new behaviour sits behind a switch that defaults to off, and off equals today.** The switch names the requirements fix are kept: `RAG_AS_OF_FILTER` (CAP-05; needs an effective `RAG_VERSION_SCOPE`), `RAG_REFERENCE_KEYS` (CAP-06 to CAP-08), `RAG_REFERENCE_EXPANSION` (CAP-09; `off` by default), and `RAG_UNIT_LOCATORS` (CAP-01; not built in this run). CAP-04 names no switch; under this rule import-supplied validity gets one of its own, default off, and with it off a manifest row or upload request is handled exactly as today whether or not it carries the new fields. An unmet need (a switch whose prerequisite is off) logs one `[RAG Config]` warning and turns that feature off. Off is proven, not asserted: a defaults-equal test, both fixture modes equal to the committed baselines with paired differences zero, no new column holding a value, and a retrieval configuration hash that gains a key only for a non-default value.
- **D-20: Gates are registered before any run.** `09-GATES.md` is written by this planning run and pushed with the plans. It holds every reading and gate of the phase: the off-identity proof, the fixture gates of CAP-10, the `version@1` reading of B, the reference reading of C, and the measurement reading of A. A rule may change only before the run it governs, with the reason and the state at that moment written into the file; a rule is never changed after a result exists.
- **D-21: Paid and live steps are owner checkpoints with a written estimate.** A step that spends money, or that changes a deployed site or a hosted database (a migration apply, a deployment, a deployment value, any write to a hosted database or bucket), is started by the owner from a checkpoint that carries the estimate in writing, an upper bound, with the price source. One exception: a paid step that changes nothing on any site and whose estimate is certain and under USD 3.00 for the whole step may run automatically, with an estimate line before it and an actual-cost line after it in the plan's record. A step is never split to get under the limit. Free reads (a read-only query, a download from the private bucket, a dry run that writes nothing) may be started by a session.
- **D-22: No production writes.** No plan reads or writes general production or the medical project. Every step that touches a hosted project asserts first that the target reference equals the legal pre-launch reference recorded by plan 10-01 and differs from both of those (Phase 10 D-01), and every call is one line in an operations record.
- **D-23: Migration numbers.** Before a migration file is created, the executor fetches every origin branch, lists the numbers used on all of them, takes the next free number above 1033, and commits and pushes a placeholder file at once so that other sessions see the number. The planning scan of 2026-12-06 over 1,438 origin branches found the highest number to be 1034 (`1034_similarity_floor_calibration.sql` on `origin/plan/calibrated-similarity-floor`; trunk ends at 1033; 1019 stays reserved), so the phase's numbers start at 1035. This planning run edits `.planning/` only and creates no file under `supabase/`: the plans name each migration by its role and a candidate number, and the executor's scan decides the number that is used.
- **D-24: This planning run edits `.planning/` only.** Product code, tests, config, migrations and documentation outside `.planning/` are written by the executors of the plans.

#### Rules this session adds (recommendations)

- **D-25: Domain neutrality.** No product code, config default, prompt, rule, fixture, test or Config UI text contains a domain example string or the vocabulary of any site. Fixtures use invented neutral nouns. Reference patterns, key templates, aliases and document keys are tenant data, imported from files kept outside the repository.
- **D-26: Tenant isolation and function rules.** Every new SQL function is service_role only, with `SET search_path = ''` and schema-qualified names, revoked from PUBLIC, anon and authenticated; the tenant key comes from a verified `TenantScope` and is checked in SQL the way `rag_assert_tenant_key` does it. Every new read path takes the caller's access groups (`p_access_keys`, `p_access_all`) and is classified in the access catalog sentinel. A tenant pattern is validated when it is saved and runs only in the time-boxed pattern worker. Every new store has a purge hook or a row in the purge store inventory. Two-tenant tests in both deployment modes show that no key, pattern or alias crosses tenants.
- **D-27: What a new leg or an expansion may return.** A chunk returned by the exact reference leg or appended by reference expansion passes the same checks as a retrieved chunk: tenant, access groups, current and ready (or the `as_of` version), quarantine and pending-review exclusion, the injection check and the source recheck. Appended reference context is marked as such and never counts as evidence for the refusal decision.
- **D-28: Behaviour that must not move.** With every switch of this phase off: strict "information not available", webSearch with Exa, `source_images`, the `{{context}}` placeholder, voice and embedded chat behave exactly as today. With them on, the strict refusal and the "knowledge base temporarily unavailable" message are unchanged, an unresolved reference changes nothing, and a request without `as_of` retrieves as today.
- **D-29: External vector backends.** Weaviate and Qdrant do not serve `as_of` or the reference leg: a request that needs either is answered from pgvector and the trace is marked degraded, as CAP-05 says for `as_of`.
- **D-30: Config UI is switch controls only.** Each new switch is mirrored in every config location (`.env.local`, `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js`, the Config UI), in `scripts/rag/env-manifest.json` and in `config/rag/settings-classification.json`. The Config UI gets the switch controls and nothing else, as Phases 4.4 and 5.4 did without a UI design contract. Patterns, aliases and keys are managed through admin routes and report-first commands; a management panel is deferred.
- **D-31: Where the measurements run.** The registered readings of A, B and C on real data are computed in memory from the read-only export of plan 10-07 in the private bucket of the legal pre-launch project (`eval-artifacts/legal-eval/10-07/`), with the Phase 10 conventions: target check first, an operations line per call, counts and metrics only in the committed record, no question, quote or corpus text in any commit. Records go under `eval/reports/phase-09-live/`.
- **D-32: Live verification is an owner checkpoint.** Applying the phase's migrations to the legal pre-launch database and importing the tenant files there are owner-started steps, each with a backup note and a written estimate, followed by a catalog check of the grants. The checkpoint comes after the code of a capability has merged; no session starts it.
- **D-33: Documentation.** The last plan of each capability updates `AGENTS.md` (section 6) and `README_RAG_PIPELINE.md` with its switches, commands, migration re-run rules and limits. This is the explicit request those files need.
- **D-34: Requirement ids.** The plans carry CAP-04 to CAP-10 for the capabilities built here and CAP-01 to CAP-03 on the measurement plan of A (D-14). CAP-11 and CAP-12 appear in no plan.

### Claude's Discretion

For the phase (D-10 to D-34):

- The smallest mechanism for each requirement. In particular: whether `as_of` is served by the existing version-scope date range of Phase 4.2 or needs a new filter argument on the search functions; how a unit path is derived from the stored section path; where keys and cited keys are stored (columns on chunks or a table of their own); whether the reference leg is a new SQL function or reuses the identifier index.
- Names of tables, functions, commands, routes and of the switch for import-supplied validity.
- The number of plans, their waves and their split, within the order of D-10. Plans of B that share no file with plans of C may run in the same wave.
- Whether the measurements of A, B and C are one plan or several, and which of them needs a paid call (D-21 decides who starts it).
- The layout of the synthetic fixture and of its golden items, and whether a version-aware metric is added to the eval report or the fixture's evidence ids carry the version.

### Deferred Ideas (OUT OF SCOPE)

Deferred by the phase planning of 2026-12-06:

- The build of capability A (CAP-01, CAP-02, CAP-03): written by a later planning run if the measurement reads `A: confirmed` (D-14).
- CAP-11, structured markup input: deferred by default.
- CAP-12, history vectors for superseded versions: an owner decision, after the B reading (D-13).
- The capability arms on the legal site (Phase 10 arm 7, rules G17) and any second scorecard with them: a later `/gsd-plan-phase 10` run (D-16).
- A Config UI panel to manage reference patterns, aliases and keys (D-30).
- Reference keys and `as_of` on Weaviate and Qdrant (D-29).
- Capability requests 1 to 21 of `08.1-PHASE9-REQUESTS.md` (D-18).
- Any change of a repository default or of a site setting: this phase ships every switch off.
</user_constraints>

<phase_requirements>
## Phase Requirements (part C)

| ID | Description (from `.planning/proposed/v6.0-domain-sites/REQUIREMENTS.md`) | Research support |
|----|-------------|------------------|
| CAP-06 | Tenant reference patterns (`RAG_REFERENCE_KEYS=false` by default): per tenant, patterns with named groups plus a key template, and a document-key alias table fed by the terminology dictionary's alias and abbreviation entries and by a document attribute flagged as the document key; stored and executed under the same rules as tenant identifier patterns (validated when saved, run only in the time-boxed worker, service-role functions with an empty `search_path`, tenant key from a verified `TenantScope`) | Findings 2, 3, 8, 11; Pattern 1 (rule set), Pattern 2 (worker with captures); plans C-02 to C-04 |
| CAP-07 | Reference keys on chunks: every unit gets its own canonical key (document key plus unit path from CAP-02); every chunk stores the keys of its units and, capped, the keys it cites. Keys are rebuilt by a command with a dry-run report first, without parsing or re-embedding | Findings 1, 4; Pattern 3 (key store), Pattern 4 (builder and rebuild); plans C-02, C-05 |
| CAP-08 | Exact reference leg: a reference in the question that resolves to a key adds one deterministic leg returning the chunks that hold that unit (the current version, or the `as_of` version), under the caller's tenant and access groups, fused by RRF; an unresolved reference changes nothing and is recorded on the trace | Findings 5, 7, 9; Pattern 5 (lookup function), Pattern 6 (stage placement); plans C-06 to C-08 |
| CAP-09 | One-hop reference expansion (`RAG_REFERENCE_EXPANSION=off` by default): after rerank, units cited by the top results may be appended within a fixed token budget, marked as referenced context, passing the same tenant, access, injection and source re-validation checks as retrieved chunks; never counted as evidence for refusal | Finding 6; Pattern 7 (expansion); plan C-09 |
| CAP-10 (C's share) | Off equals the committed baselines and no new column holds a value; reference-lookup fixture items pass pre-registered gates with the switches on while no other slice drops beyond the noise band; two-tenant tests show no key, pattern or alias crossing tenants | Validation Architecture; section "Pre-registered gates for C"; plans C-10, C-11 |
</phase_requirements>

## Summary

Everything C needs to stand on is already on trunk, but nothing on trunk does C's job. Chunks store a `section_path text[]` column (and the same array in `metadata.section_path`) made of heading lines as written; the identifier index of Phase 4.2 stores literal normalized strings on `document_chunks` and answers "does this string exist", never "which unit does this spelling name"; the terminology dictionary and the Phase 3.3 attributes hold the raw material for document-key aliases but neither maps a spelling to a document. The v2 stage graph has a clean precedent for every piece C adds: a resolve stage in the query group that feeds the retrieval config hash before the semantic cache builds its key (`attribute_resolve`), deterministic lists fused by RRF (`exact_id`, `table:0`, `term:0`, `attr:0`), a post-rerank fetch with a budget (`expand_parents`), and a derived-store lookup function with the full tenant, access, version and chunking-profile predicate (`rag_table_lookup`).

Three facts found in the code decide the design. First, storage: any new **indexed** column on `document_chunks` makes every key write a non-HOT update that re-inserts the row into the HNSW index (1033 measured about 15 ms a row on the legal project), fires four statement or row triggers and must be added to two client-update guards; a table of its own touches no chunk row at all. Second, execution: tenant identifier patterns are **not** run only in the worker today: they are probed in the worker when saved, but matched in process at ingestion and at query time; the worker returns spans only, never capture groups. CAP-06 and D-26 lock "runs only in the time-boxed worker", so C follows the Phase 3.3 regime and the worker needs one additive option (named-group captures) plus a query-time lane of its own. Third, off-identity: the defaults-equal probes compare the list of stage records, so with a switch off the new stages must write **no** record, not a `disabled` one.

**Primary recommendation:** keep keys in a table of their own (`doc_key text`, `unit_path text[]`, role `holds` or `cites`, a cascading foreign key to the chunk), build them from `section_path` with tenant unit patterns run in the worker, resolve question references in the same closure that runs `attribute_resolve`, serve them from one new access-filtered SQL function modelled on `rag_table_lookup`, fuse its rows as list `ref:0` with a null similarity so the refusal floors read what they read today, and append cited units in the context stage as a second budget pass that never displaces a retrieved chunk. No existing SQL function is redefined except `rag_purge_store_inventory` and `rag_access_readiness`, which exist to be extended.

### Chosen mechanism per requirement

| Requirement | Mechanism | New objects (names are proposals) |
|---|---|---|
| CAP-06 | One reference rule set per tenant (key template, the name of the document-key attribute, reference patterns and unit patterns, a version counter), validated with the 04.2-14 validator and probe and matched only in the worker with named-group captures. An alias table for imported spellings. Terminology `alias` and `abbreviation` entries are read live at resolve time; the flagged attribute's values become the document keys of the key store | `rag_reference_rule_sets`, `rag_reference_aliases`; `src/lib/rag/references/`; `npm run rag:references -- import|export`; routes `reference-rules`, `reference-rules/test`, `reference-aliases` |
| CAP-07 | A key store beside the chunks: one row per chunk and key with role `holds` or `cites`, written by a post-write indexer at ingestion and by a report-first rebuild command that reads only `rag_index_document_chunks` and the document attributes | `rag_reference_keys`, `rag_reference_key_state`, `rag_write_reference_keys`; `npm run rag:reference-keys -- rebuild`; rebuild mechanism `reindex_references` |
| CAP-08 | Stage `reference_resolve` (query group, standalone query, before `semantic_cache`), then stage `reference_lookup` in the search group calling one FILTERED function; rows fused as list `ref:0`; nearest stored ancestor when the question names a deeper unit than chunks hold; external backends routed to pgvector, degraded | `rag_reference_lookup`; stages `reference_resolve`, `reference_lookup` |
| CAP-09 | Stage `reference_expand` in the context group after `expand_parents` and before `injection_check`; cited units fetched by one FILTERED function, budgeted in a second pass from what the retrieved selection left, rendered as marked blocks, never in the candidate list the refusal or the retrieval metrics read | `rag_reference_cited`; stage `reference_expand` |

## Architectural Responsibility Map

| Capability | Primary tier | Secondary tier | Rationale |
|------------|-------------|----------------|-----------|
| Storing rule sets, aliases, keys | Database / Storage | — | Tenant data and derived per-chunk data; RLS on with no policy, service role only, tenant asserted in SQL (D-26) |
| Validating and matching tenant patterns | API / Backend (Node worker thread) | — | JavaScript has no regex timeout; the only safe place is a worker that can be terminated (`probe-worker.ts:1-6`) |
| Building keys at ingestion and on rebuild | API / Backend (ingest write stage, CLI) | Database (writer function) | Same seam as the identifier and table-row indexers (`embed-write.ts:646`) |
| Resolving a reference in a question | API / Backend (v2 query group) | Database (alias and key lookup inside the leg function) | Must end before the semantic cache key is built (`query.ts:323-361`) |
| Exact reference leg | Database (one SQL function) | API / Backend (list building, RRF) | Tenant, access, version and profile predicates belong in SQL, as for every other leg |
| One-hop expansion | API / Backend (v2 context group) | Database (one SQL function) | Budgeting and rendering are app logic; visibility is SQL |
| Admin surface | API / Backend (admin routes, CLI) | — | Config UI gets switch controls only (D-30) |
| Browser / Client | none | — | No client change in this run beyond the switch controls of the Config UI |

## Findings (the twelve questions)

Tags: `[VERIFIED: path:line]` means the lines were opened and read this session; `[ASSUMED]` means not verified. Design proposals are marked "Recommendation" and are not factual claims.

### 1. What chunks store about structure today

- `document_chunks.section_path` is a promoted column, `text[] NOT NULL DEFAULT '{}'`. [VERIFIED: supabase/migrations/0304_chunks_promoted.sql:19] The chunk writers also write the same array into the chunk's `metadata` under the key `section_path` (`'section_path', to_jsonb(p.section_path)`). [VERIFIED: supabase/migrations/0310_ingest_writer.sql:424; 0408_profile_chunk_writer.sql:187, 511]
- Parents carry it too: `document_parents.section_path text[] NOT NULL DEFAULT '{}'`. [VERIFIED: supabase/migrations/0404_document_parents.sql:13]
- Search hits carry the column as `RankedHit.sectionPath` (`sectionPath: row.section_path ?? []`). [VERIFIED: src/lib/rag/backend/pgvector.ts:104-106] The context block and therefore the citation snapshot read the **metadata** copy: `sectionPathOf(metadata)` reads `metadata?.section_path`, and `CitationRecord.sectionPath` is `block.sectionPath ? [...block.sectionPath] : null`. [VERIFIED: src/lib/rag/context/assemble.ts:244-249, 566; src/lib/rag/generation/citations/record.ts:29]
- Shape per chunker (every element is a string taken from the document, outermost first):
  - `markdown_sections`: the titles of the open Markdown headings, `stack.map((entry) => entry.title)`, the text after the `#` marks. [VERIFIED: src/lib/rag/ingest/chunkers/markdown-sections.ts:56-80]
  - `rule_sections` (Phase 3.3): "Path elements are the heading lines as written (the hit name is a rule key, not document text)"; each label is cut to 80 code points (`VARIANT_LABEL_MAX = 80`, `labelOf`); a variant's label leads the path. [VERIFIED: src/lib/rag/ingest/chunkers/rule-sections.ts:52, 65-69, 157-167] The rule name (`hit.name`) and level are known during the walk but are **not** stored on the chunk.
  - `legal_clauses`: `fullPath = [...span.outer, label]`, where `label` is the clause's display line, or the matched marker cut to `labelCap` tokens when the line is too long (`labelCap = Math.max(8, Math.floor(options.maxTokens / 4))`). [VERIFIED: src/lib/rag/ingest/chunkers/legal-clauses.ts:150-152, 228-231, 373]
- With `RAG_SECTION_PATH_FIT` on, any of the three may shorten elements (`fitSectionPath` cuts each element to a token share and keeps its start). [VERIFIED: src/lib/rag/ingest/chunkers/markdown-sections.ts:162-177, 184; legal-clauses.ts:231] The start of an element survives, so a pattern anchored at the start still matches.
- Every piece of a split section carries the same path (`section_path: path.slice()`), so at today's granularity every chunk holds exactly one unit path, and several chunks can hold the same one. [VERIFIED: src/lib/rag/ingest/chunkers/markdown-sections.ts:257-268; legal-clauses.ts:256-263]
- Image chunks have an empty path or the path of the text chunk on their page. [VERIFIED: src/lib/rag/ingest/stages/images.ts:120, 192 (grep), not read in full]

**Recommendation (D-12, the smallest domain-neutral derivation).** A tenant supplies *unit patterns*: each is a line pattern anchored at the start (the existing heading rule `heading_not_anchored`) with exactly one named group whose name is a level of the tenant's key template. The builder sends a document's distinct path elements to the worker; an element that matches yields one `(level, marker)`; elements that match nothing (free-text headings) are ignored. The chunk's unit path is the list of `level=marker` strings in template order for the levels found. The key is the pair `(doc_key, unit_path)`. When A is built, its inline unit paths append further `level=marker` elements to the same array: longer arrays, same columns, same functions, so no second schema change. A question that names a deeper unit than chunks hold today is served by the nearest stored ancestor (Pattern 5), which is exactly D-12's "met at section granularity in this run".

### 2. The identifier index of Phase 4.2: what C can reuse and what it cannot

What exists:

- Storage is **columns on the content tables**, not a table: `document_chunks.identifiers_norm text[]`, `identifiers_raw text[]`, the same two on `documents`, with GIN indexes `idx_document_chunks_identifiers_norm` and `idx_documents_identifiers_norm`. [VERIFIED: supabase/migrations/0854_identifier_index.sql:20-26]
- `rag_identifier_patterns`: `name` at most 80 characters, `pattern` 1 to 200, `flags IN ('u', 'iu')`, unique `(tenant_key, name)`, RLS on, service role only, tenant key guard trigger `rag_row_tenant_key_guard`. [VERIFIED: supabase/migrations/0854_identifier_index.sql:28-52] The limit of 20 per tenant is counted in SQL under an advisory lock (`IF v_count >= 20 THEN RAISE EXCEPTION 'limit_reached' USING ERRCODE = '54000'`). [VERIFIED: supabase/migrations/0858_identifier_functions.sql:68-73]
- App limits and finding codes, verbatim: `IDENTIFIER_PATTERN_LIMITS = { maxPatterns: 20, maxPatternLength: 200, maxNameLength: 80, maxSampleLength: 10_000, maxMatches: 500 }`; finding codes `'too_long', 'invalid_regex', 'invalid_flags', 'backreference', 'lookbehind', 'nested_unbounded_quantifier', 'matches_empty', 'probe_too_slow', 'no_alphanumeric'`. [VERIFIED: src/lib/rag/identifiers/validate.ts:6-24]
- Validation at save has two steps. Static (`validateIdentifierPattern`): length, flags, compiles with `u`, no backreference, no lookbehind, no repeating group that contains a quantifier, cannot match the empty string. Named groups are accepted: the parser skips a `(?<name>` prefix and only `\k<name>` is refused as a backreference. [VERIFIED: src/lib/rag/identifiers/validate.ts:86-98, 243-245, 316-346] Then the probe (`checkIdentifierPattern`): runs of 10,000 characters per character class in the worker, refused over 50 ms measured inside the worker or at the 1,000 ms outer deadline (`PROBE_LIMIT_MS = 50`, `PROBE_DEADLINE_MS = 1_000`, `TEST_DEADLINE_MS = 2_000`). [VERIFIED: src/lib/rag/identifiers/patterns.ts:125-128, 205-233]
- Admin routes: `GET/POST /api/rag/admin/identifier-patterns`, `/[id]`, and `POST /api/rag/admin/identifier-patterns/test` (a sample of at most 10,000 characters and an optional draft; the answer is matches with offsets; "The sample is neither stored nor logged"). [VERIFIED: src/app/api/rag/admin/identifier-patterns/test/route.ts:11-24; src/lib/rag/identifiers/patterns.ts:415-483]
- The worker ("04.2-14 worker") is `runPatternInWorker` in `src/lib/rag/identifiers/probe-worker.ts`: a fresh `worker_threads` worker per call, source inline (`eval: true`), terminated on completion, at the deadline or on abort; `DEFAULT_DEADLINE_MS = 1000`; at most `MAX_CONCURRENT_WORKERS = 4` in the process, later callers wait in a queue; resource limits 64 MB old generation, 16 MB young, 4 MB stack. It returns `spans` (`patternId`, `inputIndex`, `start`, `end`), `counts`, `alphanumeric` and `elapsedMs`. **It returns no capture groups.** [VERIFIED: src/lib/rag/identifiers/probe-worker.ts:25-53, 55-91, 93-113, 117-125]
- Where tenant patterns execute today, two regimes:
  - **Identifier patterns:** the worker is used only for the save-time probe and the test route. At ingestion and at query time `loadTenantIdentifierPatterns` returns compiled `RegExp` objects (60 s cache, 256 tenants, re-validated statically at load) and they are matched **in process** with `text.matchAll` on input capped at `MAX_IDENTIFIER_INPUT_CHARS = 32_768`. [VERIFIED: src/lib/rag/identifiers/patterns.ts:130-132, 278-316; src/lib/rag/ids/shapes.ts (collectSpans, splitAtIdentifiers); src/lib/rag/ids/normalize.ts:4, 61-62; src/lib/rag/retrieval/identifiers.ts:122-136, 153-161]
  - **Phase 3.3 line patterns:** `matchTenantLinePatterns` sends every pattern that passes the static re-check to the worker in one call with a deadline (default 3,000 ms, clamped 100 to 30,000), lines cut to a 200 code unit window, at most 100 patterns and 20,000 lines; "A tenant pattern is never matched on the calling thread". A timeout answers `{ kind: 'timeout' }`; the ingest prepare stage turns it into the review code `tenant_pattern_timeout` and falls back to the unruled path. [VERIFIED: src/lib/rag/patterns/tenant-line-pattern.ts:11-15, 133-141, 197-243; src/lib/rag/ingest/prepare/index.ts:54, 327]
- Index writes: `rag_index_document_chunks(p_tenant_key, p_document_id, p_after, p_limit)` pages one document's chunks of every chunking profile and returns `id, chunking_profile_id, chunk_index, section_path, content`; `rag_write_chunk_identifiers` writes at most 1,000 rows a call, 256 identifiers a chunk of at most 200 characters, then the document union capped at 2,048; `rag_index_backfill_documents` lists the tenant's ready, non-provisional, current or superseded documents by keyset. All SECURITY INVOKER, empty `search_path`, tenant asserted first, service role only. [VERIFIED: supabase/migrations/0860_write_indexers.sql:1-16, 31-58, 60-155]
- At ingestion the write stage calls `indexDocumentForLookup` after the chunks are written; a failure only warns ("the document is published without it"). [VERIFIED: src/lib/rag/ingest/stages/embed-write.ts:646; src/lib/rag/ingest/write-indexers.ts:8-9, 61-68]
- `npm run rag:identifiers`: usage `[--tenant <key>] [--dry-run] [--batch-size 100] [--resume-after <documentId>]`; exit codes "0 done, 1 database or indexing failure, 2 bad arguments, 130 interrupted". It **writes unless `--dry-run` is given**; it is not the report-first `--apply` shape. [VERIFIED: src/lib/rag/identifiers/cli.ts:11, 45; src/lib/rag/ingest/lookup-backfill-cli.ts:24-28]
- `rag_exact_id_documents` (newest body in 0936): arguments `p_tenant_key, p_tokens, p_limit, p_version_scope jsonb DEFAULT NULL, p_identifiers_norm text[] DEFAULT NULL, p_access_keys text[] DEFAULT NULL, p_access_all boolean DEFAULT false`; it raises `access_scope_required` (42501) without keys while enforcement is on and `access_keys_empty` (22023) for an empty key array; it matches invoice columns or a whole word of `lexical_text` by a regular expression over each chunk; it reads only `c.status = 'ready'` rows. [VERIFIED: supabase/migrations/0936_identifier_document_filter.sql:825-944]
- The identifier filter (0936) keeps every chunk of a document that has a ready chunk carrying an asked identifier, one predicate text between the markers `identifier-document-filter:begin` and `:end` in four functions. [VERIFIED: supabase/migrations/0936_identifier_document_filter.sql:1-19] The near-miss guard runs in the app after refusal (`guardNearMisses`). [VERIFIED: src/lib/rag/retrieval/identifiers.ts:229-254; src/lib/rag/v2/stages/rank.ts:699-719]

What C **can** reuse unchanged or with an additive change:

| Reuse | How |
|---|---|
| `validateIdentifierPattern`, `checkIdentifierPattern` | Save-time validation of reference and unit patterns, same limits (200 characters, flags `u` or `iu`) |
| `validateTenantLinePattern('heading', ...)` | The anchoring rule for unit patterns (matched against one path element) |
| `runPatternInWorker` | Matching, with one additive request option that returns named groups per span (see Pattern 2) |
| `rag_index_document_chunks`, `rag_document_attributes_read` | The rebuild's only reads: path, content, attributes. No parser, no embedding |
| `indexDocumentForLookup` call site, `lookup-backfill` runner shape | Where the ingest-time indexer hooks in and how a keyset backfill reports |
| `rag_table_lookup` body | The predicate block of the new lookup function (tenant, access on chunk and document, `status IN ('ready', 'variant')`, current or history, effective chunking profile) |
| The per-tenant cache shape (60 s, 256 tenants, generation counter) | Rule-set loader |

What C **cannot** reuse:

| Not reusable | Why |
|---|---|
| `identifiers_norm` columns as key storage | An indexed column on `document_chunks`: every write is a non-HOT update (finding 4). And the index holds literal strings: two spellings are two entries, and a chunk that *is* the unit usually does not contain its own citation (gap analysis, item 6) |
| `normalizeIdentifier` for unit markers | It removes `. / - _` and whitespace, so a marker `1.2` and a marker `12` collapse to one string. [VERIFIED: src/lib/rag/ids/normalize.ts:6, 17-19] |
| `rag_identifier_patterns` as the pattern store | No kind, no template, and the 20-row limit would be shared with identifier patterns; adding columns means redefining the 0858 functions and their re-run chain |
| `rag_exact_id_documents` as the leg | It scans `lexical_text` with a regular expression, reads `status = 'ready'` rows only (legacy-profile chunks: a non-legacy profile's rows have status `variant`, finding 5), takes no `effective_on` argument, and returns five columns only, so the app has to fetch the rest |
| `rag_identifier_resolve` | It answers existence of a normalized string; C needs spelling to key to chunks |
| In-process matching, as identifier patterns do at query time | D-26 and CAP-06 lock worker-only execution |

### 3. The alias side: terminology and document attributes

- Terminology entries (`rag_term_effective`, loaded by `loadEffectiveDictionary` with a 60 s per-tenant cache of 256 tenants): `entryId, layer ('shared' | 'workspace'), canonical, variants[], normalizedVariants[], language, kind, mode`; kinds, verbatim: `'synonym' | 'abbreviation' | 'alias' | 'identifier' | 'translation' | 'misspelling'`. [VERIFIED: src/lib/rag/terminology/matcher.ts:4-20; src/lib/rag/terminology/load.ts:6-27, 64-80; supabase/migrations/0471_terminology_schema.sql:38]
- `getTerminologyLexicon` (the stable read API exported from `@/lib/rag`) "Reads no switch", so it works with `RAG_TERMINOLOGY` off. But its projection is **flat**: each term is `{ normalized, language, kind }`, and a canonical and its variants are added as separate terms. The relation "this variant means that canonical" is not in the lexicon. [VERIFIED: src/lib/rag/terminology/lexicon.ts:115-127, 183-187; src/lib/rag/index.ts:150]
- The `rag_term_*` functions may be called only from `src/lib/rag/terminology/` (the boundary check enforces it). [VERIFIED: scripts/ci/check-rag-boundary.mjs:167-171]
- Attributes (Phase 3.3): `rag_attribute_definitions (tenant_key, key, type, filterable, in_header, in_identifier_index, soft)` with `key ~ '^[a-z][a-z0-9_]{0,39}$'`, `type IN ('text', 'text_list', 'code')`, at most 30 definitions per tenant; values live in `documents.attributes jsonb` (copied to `document_chunks.attributes`), each value at most 200 characters, a `text_list` at most 50 values; `rag_document_attributes_read(p_tenant_key, p_document_ids)` reads them; `rag_attribute_documents` (newest body 1010) resolves filter values to document ids under access groups. [VERIFIED: supabase/migrations/1001_phase33_schema.sql:97-114, 187-191; 1003_attribute_definitions.sql:7-9; 1005_attribute_writers.sql:40-105, 279; 1010 (function list read by grep)]

**Recommendation (where the alias table lives and how both feeds reach it).**

1. *The document key* of a document is the value of one attribute the tenant names in its rule set (`document_key_attribute`, which must be an existing definition of type `code` or `text`). This meets "a document attribute flagged as the document key" without adding a column to `rag_attribute_definitions` or redefining the four 1003 functions. The builder normalizes the value and writes it as `doc_key` on every key row of that document, so "the document keys that exist in this tenant" is simply the distinct `doc_key` of the key store: the attribute feed is materialized by the rebuild, and it is access-filtered for free because the lookup joins the chunks.
2. *Imported aliases* live in `rag_reference_aliases (tenant_key, alias_norm, doc_key)`, written by the report-first import and the admin route. An alias that maps to two document keys is reported by the import and treated as ambiguous at resolve time (unresolved, counted).
3. *Terminology* is read live, not copied: a new function in `src/lib/rag/terminology/` (for example `getTerminologyAliasMap(scope)`) returns, from the cached effective dictionary, normalized variant to normalized canonical for the kinds `alias` and `abbreviation`, with the same workspace-wins rule the lexicon applies. At resolve time the captured document name is looked up as written and through that map; every candidate name is passed to the lookup function, which matches it against the alias table and the key store. A terminology edit therefore takes effect within the cache time for questions; for cited keys stored on chunks it shows up as a stale stamp until the rebuild runs.

The shared terminology layer is deployment-wide by design; resolution to a document key still happens only inside the caller's tenant, so a shared alias cannot move a key across tenants.

### 4. Storage for CAP-07: columns on `document_chunks` against a table of its own

| Fact | Columns on `document_chunks` | A table of its own |
|---|---|---|
| HOT updates. "an UPDATE is HOT ... only when no column named by any index (key, expression or predicate) changes and the page has room"; before 1033 each flipped row cost "about 15 ms a row on the legal project" in the HNSW index. [VERIFIED: supabase/migrations/1033_publish_hot_flip.sql:4-9] | A key column must be indexed to be looked up, so every write of it is non-HOT: the whole tenant's chunks are re-inserted into every index, HNSW included. For the 62,797 chunks of the legal export that is in the order of 15 minutes of index work per rebuild, plus bloat | No chunk row is touched. The rebuild writes only key rows |
| 1033's guard: "stops with 55000 if any other index on document_chunks names is_current or status". [VERIFIED: supabase/migrations/1033_publish_hot_flip.sql:70-79] | A partial index "current, ready chunks by key" is forbidden; an unpartial GIN is allowed but see the row above | The rule is about `document_chunks` only; the key table may index what it likes |
| Publish swap (whole-version update of `is_current`, `status`) | Unaffected if the key columns do not change, but the row is bigger | Unaffected: the key table stores neither flag; the lookup joins the chunk and reads them there |
| Triggers on a chunk UPDATE: vector sync (statement level, compares fifteen synced columns including `embedding::text`), duplicate clusters, lexical statistics, scope centroids, and two BEFORE UPDATE client-column guards (0937, 1001). [VERIFIED: supabase/migrations/0702_vector_sync_triggers.sql:99-112, 385-389; trigger list by grep of `ON public.document_chunks`] | No outbox row is produced (a key column is not among the synced columns), but every statement still runs the comparison, with the vector cast, while any target is enabled. The new columns must also be added to the client-update guards | None fire |
| 1031 and 1032 writer timeouts (`SET statement_timeout = '60s'` on whole-version writers) | A whole-document key write is a chunk UPDATE of up to thousands of rows and inherits the problem those files solve | The writer inserts at most 1,000 small rows a call |
| Label triggers (access groups copied from documents to chunks, parents and derived stores) | Not needed | Not needed if the table stores no label: the lookup joins `document_chunks` and `documents` and filters there, as `rag_identifier_resolve` does. [VERIFIED: supabase/migrations/0858_identifier_functions.sql:186-196] |
| Purge | A hook that nulls the columns (as `rag_purge_hook_identifiers` does) | `ON DELETE CASCADE` from `document_chunks`; one inventory row with handling `cascade` |
| "No new column holds a value" (CAP-10) | Needs a test that the columns are NULL everywhere | No column is added to any existing table; the proof is "the new tables hold zero rows" |
| Rechunk, profile purge (09-01), soft delete | Keys travel with the row | Cascade removes keys with their chunk; a new profile's chunks get keys from the indexer or the rebuild |

**Recommendation:** a table of its own. Proposed shape:

```
rag_reference_keys        (tenant_key, chunk_id -> document_chunks(id) ON DELETE CASCADE, role 'holds'|'cites', ordinal smallint,
                           doc_key text, unit_path text[], PRIMARY KEY (chunk_id, role, ordinal))
                          index (tenant_key, doc_key, unit_path) WHERE role = 'holds'
rag_reference_key_state   (tenant_key, document_id -> documents(id) ON DELETE CASCADE, stamp text, held integer, cited integer,
                           truncated integer, built_at timestamptz, PRIMARY KEY (document_id))
```

`rag_reference_key_state` gives the rebuild its dry-run counts, the "indexed with none" state (a row with zero keys, the role the empty array plays for identifiers) and the stale test (a stamp that differs from the tenant's current stamp: rule-set version, alias version, terminology version, numbers-file version). Caps (proposed, in a numbers-only file `config/rag/reference-keys.json`): held keys per chunk 64, cited keys per chunk 32, `doc_key` at most 200 characters, a marker at most 40, a unit path at most 8 elements.

The rebuild reads `rag_index_document_chunks` (path and content) and `rag_document_attributes_read` (document key), matches in the worker, and calls `rag_write_reference_keys(p_tenant_key, p_document_id, p_stamp, p_rows jsonb)`, which replaces the key rows of the listed chunks of that document. No parse, no embedding, no chunk write.

### 5. The exact reference leg (CAP-08)

How the v2 graph adds and fuses deterministic legs today:

- Stage order: `runQueryStages` (refs, analyze, the query layer's transforms, then `terminology` and `attribute_resolve` in one closure, then `semantic_cache` inside the layer, translate), `embed`, optional `scope_gate`, `runSearchStages` (identifier_resolve, search, exact_id_lookup, table_lookup, fuse, dedupe, source_recheck), `runRankStages` (rerank, refusal, identifier_guard, diversify), `runContextStages` (expand_parents, injection_check, assemble, compress, labelling). [VERIFIED: src/lib/rag/v2/pipeline.ts:300-324, 373-391, 431-474, 484-527, 594-615]
- The closure `terminologyStage` in `query.ts` runs "after the last query transform and before semantic_cache and embed, on the standalone query only"; the attribute stage "runs right after the terminology stage, in the same closure, so semantic_cache keys on its state"; it reports its state through `ctx.onAttributeFilter`, which the pipeline stores and feeds into both retrieval config hashes. With the layer on it is passed as `afterTransforms`; with the layer off it runs after translate. [VERIFIED: src/lib/rag/v2/stages/query.ts:323-361, 376, 417-418; src/lib/rag/v2/pipeline.ts:176-178, 245-264, 317-319, 699]
- List ids: `'exact_id'`, `TABLE_LIST_ID = 'table:0'`, `TERMINOLOGY_LIST_ID = 'term:0'`, `ATTRIBUTE_LIST_ID = 'attr:0'`. [VERIFIED: src/lib/rag/v2/stages/search.ts:234, 237, 351, 1161]
- A lookup leg: the stage calls a Supabase function on the admin client (whatever the retrieval backend is), `lookupRankedList` turns rows into a `RankedList`, reusing the hit of a chunk a variant leg also found and otherwise building one with `hitFromLookupRow`; the lists are appended to the variant lists and fused with `rrf(lists, params.rrf_k)`. [VERIFIED: src/lib/rag/v2/stages/search.ts:473-548, 1137-1163, 1231-1237, 1250-1277]
- `hitFromLookupRow` gives a leg-only hit `similarity: 1`, `sectionPath: []`, `chunkIndex: null`, `parentId: null`, `docType: null`, `language: null`. [VERIFIED: src/lib/rag/v2/stages/search.ts:479-500]
- `rrf` adds `list.weight / (k + hit.rank)` per list and breaks ties by chunk id. [VERIFIED: src/lib/rag/fusion/rrf.ts:24-58] The `exact_id` weight comes from `params.leg_weights?.exact_id ?? 1`; `leg_weights` is part of the generated `RetrievalParams` contract. [VERIFIED: src/lib/rag/v2/stages/search.ts:1161]
- `reserve_slots`: `reserveTerminologyHits` lets up to `reserveSlots` `term:0`-only hits that fell outside the rerank input replace its lowest entries, never more than half of it. [VERIFIED: src/lib/rag/terminology/reserve.ts:12-52; src/lib/rag/v2/stages/search.ts:1279-1300]
- Filters: both existing lookup legs "take no filter arguments", so they stand down whenever `hasNarrowingFilters(appliedFilters)` is true, and that function counts `filters.effectiveOn !== undefined`. With `RAG_EFFECTIVE_DATES=true` every request carries `effectiveOn`, so `exact_id_lookup` and `table_lookup` never run on such a deployment. [VERIFIED: src/lib/rag/v2/stages/search.ts:433-447, 1139-1142, 1165-1174; src/lib/rag/v2/stages/query.ts:423-431]
- Chunk status and chunking profiles: the status check is `status IN ('processing', 'ready', 'variant', 'quarantined', 'failed', 'deleted')`, and a trigger turns `ready` into `variant` for every chunk whose `chunking_profile_id` is not `legacy`. Retrieval reads `status IN ('ready', 'variant')` and then keeps the rows of the effective profile of each document type (the active profile, or the request's override, or `legacy`; legacy rows also serve a document that has no row in the active profile). [VERIFIED: supabase/migrations/0404_document_parents.sql:47-62; 1026_medical_lexical_latency.sql (hybrid body, the `v_filter` text); 0936_identifier_document_filter.sql:1059-1066, 1089-1112]
- The newest bodies of the two search functions are in **1026**, not 0936 and 0938: "Bodies: hybrid_search_chunks from 0936, rag_bm25_search_chunks from 0938 ... A later file that redefines either function builds on these bodies and keeps the live-profile test". [VERIFIED: supabase/migrations/1026_medical_lexical_latency.sql:13-18, 61, 445] C redefines neither; part B must rebase on 1026 if it does.
- Refusal: with no calibrated rerank threshold the similarity floor reads `floorSimilarity(row, ...)` of **every** fused hit, which without the query layer is `row.hit.similarity` and under the layer is `row.standaloneSimilarity ?? 0`. A leg-only hit built by `hitFromLookupRow` therefore passes the floor without the layer (similarity 1) and counts for nothing under it (0). The `legacy_rule` floor admits `exact_id` rows on purpose and nothing else synthetic. [VERIFIED: src/lib/rag/v2/stages/rank.ts:180-186, 286-290, 406-418; src/lib/rag/refusal/floor.ts:55-93; src/lib/rag/v2/stages/search.ts:580-596]
- Semantic cache: the key holds the retrieval config hash; check-time bypass rules are a closed list (`version_scope`, `retrieval_filters`, `protected_tokens`, ...). A stage's state enters the hash as a block that is "present only while the stage is enabled for the request", for example the attribute filter's `state` digest (`ATTRIBUTE_STATE_NONE = 'attribute:none'`, `ATTRIBUTE_STATE_SKIPPED = 'attribute:skipped'`). [VERIFIED: src/lib/rag/cache/bypass.ts:8-20, 149-162; src/lib/rag/v2/config-hash.ts:269-283, 400-407]
- Stage records: a disabled stage run through `runStage` **does** write a record with status `disabled`; the defaults-equal reference files hold each entry's `stages` list (name, status, reason, candidate counts). `exact_id_lookup` and `table_lookup` write nothing while their switch is off because the call sits inside `if (config...)`. [VERIFIED: src/lib/rag/pipeline.ts:184-188; tests/rag-e2e/defaults-equal-phase54.reference.json (head read); src/lib/rag/v2/stages/search.ts:1138, 1169]
- `deriveStatus`: any record with status `skipped`, or `degraded`, makes the result `degraded`; `error`, `timeout` or `aborted` make it `error`. [VERIFIED: src/lib/rag/pipeline.ts:258-266]

**Recommendation.**

- *Where the reference is resolved:* a stage `reference_resolve` inside the same closure as `attribute_resolve`, after it. It reads the standalone query and the original query (the condense step may respell a reference), cut to 4,000 characters (the `MAX_QUERY_CHARS` of the exact-id extractor). It loads the tenant's rule set from the cache; **no rule set, no worker and no record beyond the stage's own `ok` with zero counts**. With a rule set it runs the reference patterns in the worker (query lane, own deadline), renders each match to `(candidate document names, unit_path)`, and reports its state to the pipeline through a callback like `onAttributeFilter`.
- *What the trace records:* counts only: `matched`, `resolved`, `unresolved`, `ambiguous`, `doc_only`, `capped`; fixed detail codes; never a spelling, a key or an alias. A summary on `RetrievalResult` (as `identifierFilter` is today) and one optional block on the eval trace.
- *What "an unresolved reference changes nothing" requires:* (a) the leg adds no list; (b) the hash block's `state` is the same fixed word for "no reference" and "nothing resolved" (for example `reference:none`), so the retrieval config hash and the semantic-cache key of such a request equal those of a request without a reference under the same configuration; (c) for a resolved reference the state is a digest of the resolved keys, which also stops a cached answer for one unit from being replayed to a near-paraphrase that names another (the protected-token rule does not catch a bare number); (d) the stage ends `ok`, so the result status is untouched. "Resolved" should be decided from what the leg returns to this caller, not from the alias table, so that a key whose units the caller may not see behaves exactly like an unresolved one (finding 11).
- *The leg:* stage `reference_lookup` in the search group, next to `exact_id_lookup`, calling `rag_reference_lookup` once for all resolved references. The function returns full hit rows (the column list of `hybrid_search_chunks` minus `leg`, `similarity`, `lexical_score`, `dense_mode`, plus `ref_index` and `match_depth`), so leg-only hits are first-class `RankedHit`s with path, chunk index, parent id, language and document fields, mapped by the existing row mapper; no second fetch. Leg-only hits carry `similarity: null`, so both floors read exactly what they read today; a chunk another list also found keeps that list's hit. The list id is `ref:0`; its weight and an optional reserve of rerank-input places come from the numbers file, not from `RetrievalParams` (whose file only the sweep tools write).
- *Tenant, access, current and ready, quarantine:* in SQL, copied from the predicate block of `rag_table_lookup`: tenant on key row, chunk and document; `c.status IN ('ready', 'variant')`; `d.status = 'ready'` (which excludes quarantined, pending-review, failed and deleted versions); access keys overlapping the chunk's and the document's labels unless `p_access_all`; `d.is_current AND c.is_current`; the effective-profile test. The app passes `accessRpcArgs(access)` with the filter `runRetrieval` computed once. [VERIFIED: src/lib/rag/tenant/access-filter.ts:27-32]
- *Filters:* the function takes `p_effective_on date` and `p_document_ids uuid[]` with the predicates of the search functions, plus `p_identifiers_norm` with the marker-comment predicate, plus `p_chunking_override`; for any other narrowing filter the stage stands down with a fixed detail code and no list, as the other lookup legs do. Without `p_effective_on` the leg would never run on a deployment with `RAG_EFFECTIVE_DATES=true`.
- *The `as_of` seam with part B (stated only):* `rag_reference_lookup` and `rag_reference_cited` carry `p_as_of date DEFAULT NULL` in their signature from their first migration, so no overload is ever created. Until B's validity predicate exists a non-null `p_as_of` raises a fixed refusal and the app never sends it. One seam plan, after B's filter has merged, replaces the refusal with B's predicate (the version whose validity period contains the date, instead of `is_current`), and adds the test "the exact leg returns the `as_of` version". Keys of superseded versions stay in the store (they hang on chunk rows, which D-58 does not delete), so the leg can serve a past version that has no vector.

### 6. One-hop expansion (CAP-09)

Where things sit today, in order: rerank, refusal, identifier guard and diversify run in the rank group; the context group then slices the top `final_top_k`, runs `expand_parents`, then `injection_check` ("sits after expand_parents and before budget selection and aliasing ... so nothing dropped is budgeted or cited"), then `assemble` (budget selection, adjacency merge, edge order, rendering; with a caller's document budget it lowers the packing budget until the rendered context fits), `compress`, and labelling with the citation labeler. The source recheck already ran at the end of the search group, on the rerank input. [VERIFIED: src/lib/rag/v2/stages/context.ts:331, 435-458, 463-519, 550-681, 689-751; src/lib/rag/v2/stages/search.ts:1302-1322]

- The refusal decision is taken in the rank group from `rankedHits`; on `refuse` the survivors are `[]` and the context group gets nothing. [VERIFIED: src/lib/rag/v2/stages/rank.ts:657-662] Anything added in the context group is therefore outside the refusal's input by construction. The result status, however, is derived later from the number of surviving candidates of the assembly, so appended units must not be counted there (see pitfalls).
- `selectWithinBudget` takes candidates in rank order and **skips** one that does not fit, continuing with later ones. [VERIFIED: src/lib/rag/context/budget.ts:51-110]
- The Phase 5.2.1 prompt budget reaches retrieval as `input.options.documentTokenBudget`; `fitRendered(documentBudget, assembleWithin, ...)` re-selects at a lower packing budget until the rendered context, labels and suggestion line included, fits. [VERIFIED: src/lib/rag/v2/stages/context.ts:327-329, 648-655]
- `rag_source_recheck` keeps an id only when chunk and document are in the tenant, **current**, `c.status IN ('ready', 'variant')`, `d.status = 'ready'`, and visible to the access keys. [VERIFIED: supabase/migrations/1023_source_recheck_access_groups.sql:58-71]
- Duplicate collapse happens in `diversify` before the context group; kept chunks carry `dupClusterId`. [VERIFIED: src/lib/rag/v2/stages/rank.ts:729-771; src/lib/rag/v2/stages/context.ts:613-624]

**Recommendation.**

- A stage `reference_expand` in the context group, **after `expand_parents` and before `injection_check`**, only for the text profiles (chat, embed, eval); voice is left out (it has its own assembly and a tighter latency budget). It takes the chunk ids of the top results (a small fixed number from the numbers file), calls `rag_reference_cited` once, and gets the chunks that hold the units those chunks cite, each with the id of the citing chunk.
- The function applies the predicates of the lookup function **and** those of `rag_source_recheck` (they coincide), so "passing the source re-validation" holds by construction on pgvector; a test asserts that every id it returns is kept by `rag_source_recheck`. No second round trip.
- Appended units go into `injection_check` with the retrieved candidates (their document rows are added to the stage's document map so released rules and uploader ids are read the same way); `drop` removes a flagged one, `downweight` leaves it last, where it already is.
- Budget: a second pass **after** the retrieved selection of each `assembleWithin` attempt, into `min(fixed expansion budget, what the packing budget and, when set, the document budget leave)`, at most a fixed number of units, skipping a unit already present by chunk id or by duplicate cluster. The retrieved selection is computed exactly as with the switch off; this gives the invariant "the retrieved blocks with expansion on are the blocks with expansion off, and appended blocks follow", which is cheap to gate.
- Marking: appended chunks are rendered as their own blocks (kept out of the adjacency merge, no parent expansion) with one registry line that says the block is referenced context and names the citing block, and `ContextBlock` gains an optional flag. They are citable (they are context blocks, and citation validation only checks that a marker names a block of the request), but they are **not** in `candidates` (the list retrieval metrics and the refusal read) and they do not count as survivors when the result status is derived.
- One hop only: cited keys of appended units are never followed.

### 7. Access-group and readiness machinery a new read function must register with

- `tests/rag-db/access-catalog-sentinel.test.mts`: every public function whose source names one of `CONTENT_TABLES` (`'documents', 'document_chunks', 'document_parents', 'chunk_embeddings', 'chunk_translations', 'chunk_translation_embeddings', 'rag_table_rows', 'rag_dup_clusters'`) or `DERIVED_TABLES` (`'rag_review_items', 'rag_retrieval_log', 'rag_answer_records', 'rag_semantic_cache', 'rag_golden_evidence_index', 'rag_scope_centroids'`) and whose result can carry content (a set, a row, text or JSON) must be in `FILTERED`, `GUARDED`, `PENDING` or `EXEMPT`, or the test fails. A FILTERED function must have exactly one overload, the arguments `p_access_keys` and `p_access_all`, the word `access_groups` in its source, and must raise `access_scope_required` when called with NULL keys while enforcement is on. [VERIFIED: tests/rag-db/access-catalog-sentinel.test.mts:9-19, 22-66, 450-500]
  - The lookup and cited functions read `document_chunks` and return sets: FILTERED.
  - The writer, the rebuild listing and the admin functions that touch `documents` or `document_chunks` and return sets or JSON: EXEMPT, each with a reason, as `rag_write_chunk_identifiers` and `rag_index_backfill_documents` are. [VERIFIED: same file, EXEMPT group "Writer or ingestion step"]
  - Recommendation: add `rag_reference_keys` to `DERIVED_TABLES` (it carries chunk ids and document keys), with its row in the self-check map, so a later reader of it is caught.
- `rag_access_readiness()` (newest body 0986) checks a **fixed list of names**: required functions, `v_optional` (`'hybrid_search_translations', 'rag_cache_check', 'rag_table_lookup', 'rag_identifier_resolve', 'rag_identifier_candidates', 'rag_dup_cluster_sources', 'rag_bm25_search_chunks', 'rag_attribute_filter_values', 'rag_attribute_documents', 'rag_tenant_doc_types'`) and tables. For each named function it reports `function_overloaded`, `function_missing_access_parameters`, `function_missing_guard`. [VERIFIED: supabase/migrations/0986_tenant_doc_types_access.sql:92-177] **An unregistered function does not make readiness fail; it is simply not checked.** To be covered, a new reader must be added to `v_optional` by redefining the function from the 0986 body, with the re-run rule 0986 states for itself ("after re-running 0981 or 0933, re-run this file"). [VERIFIED: supabase/migrations/0986_tenant_doc_types_access.sql:11-13] `tests/rag-db/access-readiness.test.mts` and `tests/rag-db/access-migrations-apply.test.mts` (an ordered list of the access block's files) are the tests to extend. [VERIFIED: tests/rag-db/access-migrations-apply.test.mts:22-46]
- Grants: 0410 is the lock for **SECURITY DEFINER** functions (allow-list `tests/helpers/security-definer-allow-list.ts`). SECURITY INVOKER functions carry their own `REVOKE ALL ... FROM PUBLIC, anon, authenticated` and `GRANT EXECUTE ... TO service_role` in their migration and need no 0410 row (1027, 1009, 0858 and 0860 do this). [VERIFIED: supabase/migrations/0410_security_definer_rpc_grants.sql:1-14; 1027_chunking_profile_retire_purge.sql:7; 0858_identifier_functions.sql:5, 248-259] Recommendation: every C function SECURITY INVOKER, no trigger function, so 0410 gains no row and no re-run rule; the one exception is the inventory function below, which is already INVOKER.
- Search path and grant tests that scan the catalog: `tests/rag-db/search-path-empty.test.mts` (every function created by migration 0301 or later has an empty `search_path`), `definer-search-path-pglite.test.mts`, `search-rpc-grants-pglite.test.mts`, `base-invoker-grants.test.mts`, `hybrid-grants.test.mts`, `purge-grants.test.mts`. [VERIFIED: file heads read] Migrations are applied to the PGlite fixture straight from the directory in name order, so a placeholder file must be valid SQL (`0935` is an empty placeholder on trunk). [VERIFIED: eval/harness/migrations.mts:10-36]
- Purge: `tests/rag-db/purge-store-coverage.test.mts` finds every public table with a foreign key to `documents`, `document_chunks` or `document_parents`, or a column named like `(^|_)(document|chunk|lineage)_ids?$` or `source_key`, and requires each to have a row in `rag_purge_store_inventory()` with handling `purge_step`, `cascade` or `exempt` and a reason. [VERIFIED: tests/rag-db/purge-store-coverage.test.mts:31-52, 78-83, 104-130] The newest inventory body is in 1021, which copied the three purge functions "whole from their newest bodies (0747)" and states "after re-running 0728 or 0747, re-run this file". [VERIFIED: supabase/migrations/1021_injection_verdicts.sql:9-13, 198-270] With cascading foreign keys only the inventory needs new rows (`rag_reference_keys` and `rag_reference_key_state` as `cascade`; the rule-set and alias tables as `exempt`, like `rag_identifier_patterns` and the Phase 3.3 rule tables); `rag_purge_foreign_stores` and `rag_purge_verify` stay as they are.
- Boundary check: `TABLE_LOOKUP_RPCS` lists the deterministic lookup functions that may be called only inside `src/lib/rag`; the new read functions belong in it. [VERIFIED: scripts/ci/check-rag-boundary.mjs:173-181, 735]
- Canary matrices to extend with the new leg and the expansion: `tests/rag-db/access-canary-matrix.test.mts` (every leg, both modes, three languages; a per-path environment map) and `tests/rag-db/v2-two-tenant-matrix.test.mts` (a `Path` list and a list of functions called with the other tenant's key). [VERIFIED: tests/rag-db/access-canary-matrix.test.mts (head and `PATH_ENV`); tests/rag-db/v2-two-tenant-matrix.test.mts:65-89, 168-213]

### 8. Admin surface for tenant data

- Phase 3.3 routes share `src/app/api/rag/admin/_tenant-data/lib.ts`: `admit(request)` (query parse, `checkAdminOrOrgAdmin`, admission: the tenant key and the actor come only from the admission) and `notFoundUnless(enabled)`, which answers 404 `{ success: false, error: 'Not found' }` "before any lookup" while the switch is off; failures map to fixed code words and never echo a pattern. [VERIFIED: src/app/api/rag/admin/_tenant-data/lib.ts:10-30, 38-62; src/app/api/rag/admin/section-rules/route.ts:33-34, 46-47]
- The SQL side takes `p_actor` and admits only an admin of that tenant (`rag_upload_approval_keys`); limits are counted under a per-tenant advisory lock; a rule set is **one row** with `rules jsonb` and a `version` counter. [VERIFIED: supabase/migrations/1002_tenant_rule_functions.sql:1-17; 1001_phase33_schema.sql:32-57]
- `npm run rag:rules`: `import --tenant <key> --actor <uuid> --file <path> [--dry-run | --apply]` and `export --tenant <key> --actor <uuid> --out <path>`; "The import report always runs first. Without --apply, or with --dry-run, the command stops after the report (exit 2)"; "Exit codes: 0 done, 1 failed, 2 report only, 3 file refused, 64 usage"; the file is at most 2 MB and kept outside the repository; the export refuses an existing path and writes mode 0600 outside the working directory; with the switch off the command prints one line and exits 64. [VERIFIED: src/lib/rag/ingest/rules/cli.ts:12-20, 30-32, 96-100]
- The rules file follows a generated contract (`TenantRulesFile`): the Pydantic model in `rag-sidecar/src/rag_sidecar/contracts/templated.py`, exported to `rag-sidecar/schemas/TenantRulesFile.schema.json`, generated into `src/lib/rag-eval/contracts.generated.ts`, with samples in `tests/fixtures/contracts/samples.json`. [VERIFIED: file list by grep of `TenantRulesFile`]

**Recommendation (no Config UI panel, D-30).**

| Surface | Shape |
|---|---|
| `GET / PUT / DELETE /api/rag/admin/reference-rules` | The tenant's one rule set; 404 while `RAG_REFERENCE_KEYS` is off; PUT validates and probes every pattern before the write and answers `invalid_tenant_pattern` with the pattern's path and finding codes |
| `POST /api/rag/admin/reference-rules/test` | A sample text and an optional draft rule set; answers the matches with offsets, the group values and the rendered key; nothing stored or logged (the identifier test route's contract) |
| `GET / POST / DELETE /api/rag/admin/reference-aliases` | Keyset page, batch import (report with `dry_run`), delete by alias |
| `npm run rag:references -- import --tenant <key> --actor <uuid> --file <path> [--dry-run \| --apply]` and `export ... --out <path>` | One file with the rule set and the aliases (a new contract, for example `TenantReferenceFile`), exit codes as `rag:rules` |
| `npm run rag:reference-keys -- rebuild --tenant <key> [--dry-run \| --apply] [--batch-size <n>] [--resume-after <documentId>]` | Report first (exit 2 without `--apply`): documents to index (current and superseded), documents without a document key, chunks with and without a unit path, held keys, references found, resolved, unresolved and cut by the cap, stale documents, pattern timeouts. Counts and tenant-key hashes only |

### 9. External backends (D-29)

- `backendForRequest(request, selected)` returns the selected backend "when it declares every optional field the request carries, otherwise the pgvector backend ... with reason backend_field_unsupported"; today the fields are `versionScope` (when not current) and `identifiersNorm`, and the capability flags are `versionScope`, `identifierFilter`, `accessFilter`. [VERIFIED: src/lib/rag/backend/registry.ts:23-51; src/lib/rag/backend/types.ts (BackendCapabilities)]
- The search stage calls it only when the request has such a field; a rerouted request sets `versionDegraded`, the search record's status becomes `degraded` and its detail carries `backend_field_unsupported`. [VERIFIED: src/lib/rag/v2/stages/search.ts:713-730, 1105-1112]
- The existing lookup legs are Supabase calls made by the stage itself, so today they run beside an external backend without any rerouting. [VERIFIED: src/lib/rag/v2/stages/search.ts:1144-1152, 1181-1187]

**Recommendation:** add one capability (for example `referenceKeys`) that only pgvector declares, and have the search stage pass "a reference resolved" to `backendForRequest`; a request with a resolved reference on Weaviate or Qdrant is then served by pgvector for every leg and marked degraded with the existing code, which is what D-29 says. A request with no resolved reference is routed as today. `registry.ts`, `backend/types.ts` and the routing lines of `search.ts` are also where part B adds `as_of`: a shared hot spot.

### 10. The tenant input a real site would bring (shapes only)

Read from `git show origin/ops/orchestrator-briefs:eval-legal/tenant_files.py`, function `cmd_phase9` (no corpus text is in that script). [VERIFIED: that file, lines 285-330]

- `unit-addresses.jsonl`: one JSON object per document lineage: `source_key` (string), `versions` (a list or null), `units` (a list). Each unit has `unit` (the heading label as written, at most 200 characters) and, when the unit is numbered, two normalized address strings in two styles, an optional resource name, optional `valid_from` and `valid_to` dates, and an optional list of `spellings`.
- `alias-seed.csv`: header `doc_key, short_citations, customary_name`; one row per document; the second column is a list of alternative short spellings joined by `' | '`; the third may be empty.
- The same generator writes the attribute schema with a `code` attribute named `doc_key` (and it asserts that the document key equals the manifest's `source_key`), flagged for the identifier index.

What this means for the product formats (neutral): a site brings (a) per document one document key and zero or more alternative spellings, (b) per document a list of unit labels with a normalized marker. The product needs (a) as alias rows `alias, document_key` (one alias per row; splitting a joined list is the site's own tooling) and does **not** need (b) as an import: unit paths are derived from the stored section path by the tenant's unit patterns (D-12). Per-unit validity belongs to part B and capability A.

### 11. Security (ASVS level 1)

See "Security Domain" below for the table. The findings behind it:

- Regex denial of service: the static rules and the probe refuse the known catastrophic shapes; the remaining risk is a pattern that passes the probe and is slow on real text, which only worker-only execution with a deadline bounds. Two weaknesses of the worker matter once it is on the query path: the 4-slot semaphore is shared with ingestion, and `acquire()` cannot be cancelled by the caller's signal, so a caller that timed out still spawns its worker later. [VERIFIED: src/lib/rag/identifiers/probe-worker.ts:93-113]
- Cross-tenant keys: every table has `tenant_key` in its primary key or in every predicate, the row guard trigger rejects a key of the other deployment mode, and every function calls `rag_assert_tenant_key` first; a key template cannot move a key across tenants because keys are never compared without the tenant key.
- Collision **inside** a tenant: if the stored key were one string rendered through a tenant template with tenant-chosen separators, a document key that contains a separator could be read as another document's unit. Storing `doc_key` and `unit_path` in separate columns removes the ambiguity.
- Access bypass: the alias table is tenant settings and unfiltered, so "resolved" must be decided from the access-filtered lookup result, never from the alias match, or the trace and the hash would tell an outsider that a restricted unit exists.
- Injection through cited units: expansion lets the author of one chunk pull another unit of the same tenant into the context whenever that chunk ranks high. Bounds: one hop, a fixed count and token budget, the injection check on every appended unit, the "data, not instructions" wrapping when context tagging is on, and `d.status = 'ready'` (held and quarantined uploads never qualify).

### 12. Sizing

See "Recommended plan list for C" at the end.

## Standard Stack

No new library. Everything C needs is in the repository and in Node 22 and Postgres.

| Building block | Where | Purpose in C |
|---|---|---|
| `node:worker_threads` through `runPatternInWorker` | `src/lib/rag/identifiers/probe-worker.ts` | Time-boxed matching of tenant patterns |
| 04.2-14 validator and probe | `src/lib/rag/identifiers/validate.ts`, `patterns.ts` | Save-time validation |
| `zod/v3`, generated contracts | `src/lib/rag-eval/contracts.generated.ts` (from Pydantic models in `rag-sidecar/src/rag_sidecar/contracts/`) | The tenant file contract and any new trace block (project constraint: Pydantic is the source, Zod is generated, CI checks both) |
| PGlite fixture database | `eval/harness/pglite-supabase.mts` | Database tests in both deployment modes |
| `node:test` through `tsx`, vitest | `tests/rag-db/*.test.mts`, `tests/**/*.test.ts` | Test frameworks already in use |

**Installation:** none.

## Package Legitimacy Audit

Part C installs no external package. **Packages removed due to [SLOP] verdict:** none. **Packages flagged as suspicious [SUS]:** none.

## Architecture Patterns

### Data flow

```
 INGESTION (RAG_REFERENCE_KEYS on)                         TENANT DATA (admin routes, rag:references)
 write stage --> indexDocumentForLookup                    rule set (template, key attribute, patterns) --+
      |              |                                     aliases (alias_norm -> doc_key) --------------+ |
      |              v                                                                                   | |
      |        reference indexer: path elements + chunk text --> worker (unit + reference patterns) <----+-+
      |              |                                                   ^ terminology alias map (live, cached)
      |              v
      |        rag_write_reference_keys --> rag_reference_keys (holds / cites), rag_reference_key_state
      |
 rag:reference-keys rebuild --(rag_index_document_chunks, rag_document_attributes_read)--> same indexer

 QUERY (v2)
 standalone query --> terminology --> attribute_resolve --> reference_resolve --(state digest)--> config hash --> semantic_cache
                                                               | worker (query lane)
                                                               v
                              resolved? --no--> nothing added, state "none", trace counts only
                                 |yes
                                 v
 embed --> search legs (pgvector; external backend -> pgvector, degraded) ---+
           reference_lookup --> rag_reference_lookup (tenant, access, ready,  +--> RRF (list ref:0) --> dedupe --> source_recheck
                                current | as_of, effective profile)          |
                                                                             v
 rerank --> refusal (reads what it reads today) --> identifier_guard --> diversify
                                                                             |
 top-k --> expand_parents --> reference_expand --> injection_check --> assemble (retrieved pass, then referenced pass) --> compress --> label
                                   |  rag_reference_cited (same predicates)
                                   v
                              appended blocks, marked, citable, not candidates, not refusal evidence
```

### Recommended structure (proposal)

```
src/lib/rag/references/          # NOT src/lib/rag/refs/, which is the @mention resolver
├── rules.ts                     # template grammar, group rules, normalization of markers and document keys
├── validate.ts                  # save-time validation built on the 04.2-14 validator and probe
├── match.ts                     # worker calls (ingest lane, query lane), spans + groups -> references
├── load.ts                      # per-tenant rule-set cache
├── service.ts                   # admin operations (rule set, aliases)
├── transfer.ts, cli.ts          # rag:references import | export
├── build.ts                     # keys of one document from path elements and chunk text
├── rebuild.ts, rebuild-cli.ts   # rag:reference-keys rebuild
├── resolve.ts                   # question -> resolved references (stage body)
├── lookup.ts                    # rag_reference_lookup, rag_reference_cited clients
└── expand.ts                    # selection of appended units within the budget
src/lib/rag/terminology/aliases.ts   # variant -> canonical for kinds alias and abbreviation
config/rag/reference-keys.json       # numbers only: caps, weights, budgets, deadlines
```

### Pattern 1: one reference rule set per tenant

**What:** one row per tenant with `rules jsonb` and a `version` counter (the Phase 3.3 shape), holding: `key_template` (for example `{doc}/{level_a}/{level_b}`: `{doc}` first, then one to eight level names, each used once), `document_key_attribute`, `reference_patterns` (at most 20; named groups limited to `doc` and the template's levels; at least one level group), `unit_patterns` (at most 20; anchored at the start; exactly one level group).
**Why this shape:** the template, the attribute name and the patterns are one coherent unit that must change together, and one integer version gives the stale stamp. The template fixes the canonical order of the levels, so "item 3 of part 2" and "part 2, item 3" render the same path; it is also the display form for reports. The stored key does not depend on the template's separators.
**Normalization (recommendation, to be fixed in the plan and covered by tests):** a marker is NFKC, lower case, with whitespace, hyphens and underscores removed and `.` kept, at most 40 characters, never containing `=`; a document key or alias is NFKC, lower case, whitespace collapsed to one space, trimmed, at most 200 characters.

### Pattern 2: worker matching with named-group captures

**What:** an additive option on `RunPatternRequest` (for example `captureGroups: true`) that makes the worker return, per kept span, the named groups of the match (values cut to a fixed length, at most a fixed number of groups). Without the option the message is byte-identical to today's. A second concurrency lane for query-time calls, and an `acquire()` that leaves the queue when the caller's signal aborts.
**When to use:** every match of a reference or unit pattern: the rebuild, the ingest-time indexer, the test route, and the resolve stage.
**Measured here:** a fresh worker with 20 patterns over a short question took 22 to 48 ms (p50 about 32 ms) on Node v22.23.5 in this container; four in parallel took 24 to 38 ms each. [VERIFIED: local run of a script shaped like `WORKER_SOURCE`, this session] This is a local number, not the deployed runtime's.

### Pattern 3: key rows beside the chunks

**What:** `rag_reference_keys` rows `(chunk_id, role, ordinal, doc_key, unit_path)`; a unit path element is `level=marker`. Equality on `(tenant_key, doc_key, unit_path)` is a btree lookup; "descendants of a unit" and "nearest stored ancestor" are array-prefix tests inside one document's keys, bounded by `(tenant_key, doc_key)`.
**How A extends it:** inline units append elements to `unit_path`; a chunk that holds several inline units gets several `holds` rows (the ordinal exists for this); nothing else changes.

### Pattern 4: builder, ingest-time indexer and report-first rebuild

**What:** one pure function builds a document's key rows from `(document key, chunks[{id, section_path, content}], rule set, alias resolver)` and is called by the write-stage indexer and by the rebuild. A worker timeout for a document writes no keys for it and counts it (fail closed, visible in the report), as `tenant_pattern_timeout` does for section rules.
**Rebuild contract:** dry-run report first; exit 2 without `--apply`; keyset resume; counts only; runs for current and superseded versions; a second run finds nothing to do (state stamp equal).

### Pattern 5: the lookup function

**What:** one FILTERED function for all references of a request. For each reference it resolves the candidate names through the alias table and the key store, then finds key rows with role `holds` whose path equals the asked path, else (a) the rows of the deepest stored ancestor, else (b) when the asked path is a container, the rows of its stored descendants in chunk order; it joins chunk and document with the predicate block of `rag_table_lookup`, and returns hit rows with `ref_index` and `match_depth`, capped per reference and in total.
**Signature (proposal):** `rag_reference_lookup(p_tenant_key text, p_refs jsonb, p_limit integer, p_effective_on date DEFAULT NULL, p_document_ids uuid[] DEFAULT NULL, p_chunking_override jsonb DEFAULT NULL, p_identifiers_norm text[] DEFAULT NULL, p_as_of date DEFAULT NULL, p_access_keys text[] DEFAULT NULL, p_access_all boolean DEFAULT false)`.

### Pattern 6: stage placement and off behaviour

**What:** the three stage names are added to `OPTIONAL_STAGES`; `applyV2DisabledStages` disables them while their switch is off; **and** the call sites are wrapped in `if (config.v2.referenceKeys)` / `if (config.v2.referenceExpansion !== 'off')`, so no record is written while off. Dependency rules in `loadRagConfig`, one `[RAG Config]` warning each: `RAG_REFERENCE_KEYS` needs `RAG_PIPELINE=v2` for its query side (ingestion writes keys under the unified pipeline regardless); `RAG_REFERENCE_EXPANSION` needs an effective `RAG_REFERENCE_KEYS`.

### Pattern 7: expansion as a second budget pass

**What:** see finding 6. The retrieved selection is never recomputed because of expansion; appended blocks are selected from what is left, rendered after the retrieved blocks, and excluded from `candidates`, from the survivor count and from the context-k metrics unless reported separately.

### Anti-patterns to avoid

- **Key columns on `document_chunks`:** every write becomes a non-HOT update of indexed rows; see finding 4.
- **Copying `rag_exact_id_documents`' predicate:** `c.status = 'ready'` returns legacy-profile chunks only; under an active non-legacy profile the leg would return the wrong chunks.
- **Building leg hits with `hitFromLookupRow`:** `similarity: 1` lets a leg-only hit pass the similarity floor without the query layer and not with it; the leg must not change the refusal decision by accident.
- **Recording a `disabled` stage while the switch is off:** the defaults-equal probes compare stage lists.
- **Matching a tenant pattern on the request thread "because the text is short":** D-26 forbids it, and the static rules do not prove linear time.
- **One rendered key string with tenant separators:** ambiguous inside a tenant when a document key contains a separator.
- **Deciding "resolved" from the alias table:** an existence oracle for restricted documents.
- **Naming the module `refs`:** `src/lib/rag/refs/resolve.ts` is the user @mention resolver, and "references" in `injection_check` means those mentions. [VERIFIED: src/lib/rag/refs/resolve.ts:1-183]
- **Putting the leg weight into `RetrievalParams.leg_weights`:** that contract's file is written only by the sweep tools.

## Don't Hand-Roll

| Problem | Don't build | Use instead | Why |
|---------|-------------|-------------|-----|
| Regex safety checks | A new static analyser | `validateIdentifierPattern`, `checkIdentifierPattern`, `validateTenantLinePattern` | The nine finding codes and the probe are tested and already shown in two admin surfaces |
| Regex timeout | `Promise.race` around `matchAll` | `runPatternInWorker` (terminates the thread) | A synchronous match cannot be interrupted on its own thread |
| Tenant check in SQL | A comparison written by hand | `rag_assert_tenant_key`, the `rag_row_tenant_key_guard` trigger | They also reject a key of the other deployment mode |
| Access arguments | A custom filter object | `scopeAccessFilter(scope)`, `accessRpcArgs(filter)` | The Phase 7 seam; renaming or bypassing it breaks the external backends |
| Visibility predicate of a derived-store leg | A fresh predicate | The block of `rag_table_lookup` (0936:1089-1112) | It already encodes status, history, access on both rows and the effective profile |
| Report-first CLI | A new argument parser and exit scheme | The `rag:rules` shape (exit codes 0, 1, 2, 3, 64) | Operators already know it; the tests have a pattern |
| Reading a document's chunks for an index build | A table read on the admin client | `rag_index_document_chunks` | Keyset paging, tenant asserted, every profile |
| Terminology access | A direct read of `rag_term_*` | A function inside `src/lib/rag/terminology/` | The boundary check fails any other caller |
| Tenant file validation | A handwritten Zod schema | A Pydantic model, exported and generated | Project rule; CI compares the two sides |
| Token counting for the budget | A character estimate | `countContextTokens`, `selectWithinBudget` conventions | The rendered context is measured this way everywhere |

**Key insight:** every safety property C needs (tenant, access, worker, purge, grants) is checked by a catalog-walking test that fails on an unregistered object. Reusing the existing shapes is what makes those tests pass without special cases.

## Common Pitfalls

### Pitfall 1: a new stage record appears with the switch off
**What goes wrong:** `tests/rag-e2e/defaults-equal-phase53.test.mts` and `-phase54.test.mts` fail, or a v2 baseline changes.
**Why:** `runStage` writes a `disabled` record for a disabled stage.
**How to avoid:** guard the call sites with the config flag; assert in a test that no trace of a switch-off run names a `reference_*` stage.

### Pitfall 2: the new switches break the eval environment pin and the defaults-equal reference
**What goes wrong:** `tests/eval-env-pin.test.ts` and the phase 5.4 defaults-equal test fail.
**Why:** every RAG switch is pinned in `eval/config/rag-eval-env.json`, and the phase 5.4 test lists pins added after its reference in `LATER_PIN_ADDITIONS`. [VERIFIED: tests/rag-e2e/defaults-equal-phase54.test.mts:55-61, 169-173]
**How to avoid:** the switch plan adds both pins and both `LATER_PIN_ADDITIONS` entries; part B's switches go through the same lines, so one plan should own them.

### Pitfall 3: the worker queue starves the query path
**What goes wrong:** during a backfill the four worker slots are taken by ingestion (up to 3 s each); `reference_resolve` times out, is recorded `skipped`, and the whole result turns `degraded`; in strict mode a degraded result without documents answers "knowledge base temporarily unavailable".
**How to avoid:** a separate lane for query-time calls; an abortable `acquire()`; no worker call at all for a tenant without a rule set; a registered latency reading for the stage.
**Warning signs:** `reference_resolve` skipped with reason `timeout` in traces; `degraded` share rising with ingest load.

### Pitfall 4: the leg never runs where effective dates are on
**What goes wrong:** the stage copies `hasNarrowingFilters` and stands down for every request, because `effectiveOn` counts as narrowing.
**How to avoid:** the function takes `p_effective_on` (and `p_document_ids`); the stand-down test ignores those two.

### Pitfall 5: the leg returns chunks of the wrong chunking profile
**What goes wrong:** after a profile activation the leg returns legacy chunks (or both sets).
**How to avoid:** copy the effective-profile test; a database test with an active non-legacy profile and one with a rollout override.

### Pitfall 6: marker normalization merges different units
**What goes wrong:** `1.2` and `12`, or a range such as `1-2`, become one key.
**How to avoid:** do not use `normalizeIdentifier`; fix the marker rule in the plan; fixture units with dotted and suffixed markers; the test route shows the rendered key so an admin sees a merge before saving.

### Pitfall 7: expansion changes the retrieved context or the result status
**What goes wrong:** an appended unit takes the room of a retrieved chunk, merges into a retrieved block as an adjacent chunk and loses its mark, or is the only thing left after an injection `drop`, so the result reads `ok` instead of `empty/injection_filtered`.
**How to avoid:** second-pass budgeting inside `assembleWithin`; appended chunks never enter the adjacency merge; the survivor count ignores them; a gate that the retrieved blocks equal the expansion-off blocks on every fixture item.

### Pitfall 8: the prompt budget is measured without the appended blocks
**What goes wrong:** with `RAG_PROMPT_BUDGET` on, the rendered context exceeds the planned document budget.
**How to avoid:** the appended pass reads what the document budget leaves after the retrieved rendering, inside the same `fitRendered` attempt; a test at a tight budget.

### Pitfall 9: the source recheck is current-only
**What goes wrong:** once part B serves a past version, `rag_source_recheck` drops every superseded chunk, including the leg's and the expansion's.
**How to avoid:** this is B's decision for ordinary candidates; C's functions follow it. The seam plan must test the leg under `as_of` with `RAG_SOURCE_RECHECK=true`.

### Pitfall 10: two capabilities redefine the same catalog functions
**What goes wrong:** part B and part C both redefine `rag_purge_store_inventory` (from the 1021 body) or `rag_access_readiness` (from the 0986 body) in the same wave; the later file silently drops the earlier one's rows.
**How to avoid:** order the two migrations (C first, per D-10) and make the second copy the first's body; or give the phase one shared registration migration. Each file states its re-run rule.

### Pitfall 11: generated contract files and the config sync set are edited by several plans at once
**What goes wrong:** merge conflicts in `contracts.generated.ts`, `samples.json`, `env-manifest.json`, `settings-classification.json`, `rag-eval-env.json`, `config.ts`, `env.ts`.
**How to avoid:** one switch plan for the phase in wave 1; contract changes of one capability in one plan; regenerate, never hand-merge.

### Pitfall 12: the semantic cache replays an answer about another unit
**What goes wrong:** two questions that differ only in the unit number are within the cache distance.
**How to avoid:** the resolved-key digest in the hash block (finding 5); a cache-pair fixture item for it.

### Pitfall 13: a rule-set or alias change leaves cited keys stale without anyone noticing
**How to avoid:** the per-document stamp and a stale count in the rebuild's report and in the admin GET answer; the switch's rebuild mechanism (`reindex_references`) appears in the ingest-impact answer.

### Pitfall 14: `AGENTS.md` names 0936 and 0938 as the newest search bodies
**What goes wrong:** a plan that adds a filter argument rebases on the wrong body and drops the live-profile test of 1026.
**How to avoid:** C redefines neither function. The synthesis should pass this to part B.

## Code Examples

Skeletons only. Names of new objects are proposals; every existing value in them is quoted in the findings above (`'ready'`, `'variant'`: 0404:47-49 and 1023:66; `access_scope_required` with 42501 and `access_keys_empty` with 22023: 0936:854-859; `'legacy'`: 0936:1061-1063).

### The guard and predicate block of a FILTERED derived-store reader

```sql
-- Source: supabase/migrations/0936_identifier_document_filter.sql:993-1002 and 1089-1112 (rag_table_lookup)
PERFORM public.rag_assert_tenant_key(p_tenant_key);
IF p_access_keys IS NULL AND public.rag_access_enforced() THEN
  RAISE EXCEPTION 'access_scope_required' USING ERRCODE = '42501';
END IF;
IF p_access_keys IS NOT NULL AND (pg_catalog.cardinality(p_access_keys) = 0 OR pg_catalog.array_position(p_access_keys, NULL::text) IS NOT NULL) THEN
  RAISE EXCEPTION 'access_keys_empty' USING ERRCODE = '22023';
END IF;
v_restrict := p_access_keys IS NOT NULL AND NOT COALESCE(p_access_all, false);
-- ... per qualifying chunk c of document d, for a key row k:
--   k.tenant_key = p_tenant_key AND c.tenant_key = p_tenant_key AND d.tenant_key = p_tenant_key
--   AND c.status IN ('ready', 'variant') AND d.status = 'ready'
--   AND (NOT v_restrict OR (c.access_groups OPERATOR(pg_catalog.&&) p_access_keys AND d.access_groups OPERATOR(pg_catalog.&&) p_access_keys))
--   AND d.is_current AND c.is_current                      -- the as_of seam replaces this line
--   AND EXISTS (SELECT 1 FROM eff ep WHERE ep.doc_type = c.doc_type AND ( ... effective-profile test ... ))
```

### A stage that feeds the hash before the semantic cache

```typescript
// Source: src/lib/rag/v2/stages/query.ts:338-360 (attribute_resolve) and src/lib/rag/v2/pipeline.ts:176-178, 317-319
// Inside the terminologyStage closure, after the attribute stage; nothing runs and nothing is recorded while the switch is off.
if (config.v2.referenceKeys) {                       // proposed config field
  const outcome = await runReferenceResolveStage({ standalone, original: input.query, scope, spec: spec('reference_resolve', 'skip'), signal, collector });
  ctx.onReference?.(outcome === null ? { enabled: true, state: 'reference:skipped' } : { enabled: true, state: outcome.stateDigest ?? 'reference:none' });
}
```

### A lookup list fused by RRF

```typescript
// Source: src/lib/rag/v2/stages/search.ts:1231-1237, 1260-1262
const otherLists = [
  ...(exactList ? [exactList] : []),
  ...(tableList ? [tableList] : []),
  // ...(referenceList ? [referenceList] : []),      // proposed: { id: 'ref:0', weight, hits } with similarity null on leg-only hits
  ...domainLists,
  ...translationLists,
  ...(termList ? [termList] : []),
];
```

## Runtime State Inventory

Not a rename or migration phase. One note for the planner: turning `RAG_REFERENCE_KEYS` on for a tenant that already has documents leaves those documents without keys until `rag:reference-keys rebuild` runs; the leg then simply finds nothing for them (unresolved). No stored data, service configuration, OS registration, secret or build artifact carries an old name.

## State of the Art

| Old approach | Current approach | Since | Impact on C |
|---|---|---|---|
| Whole-version chunk updates re-inserted into HNSW | HOT flips, `fillfactor = 50`, no index naming `is_current` or `status` | migration 1033 | Decides the storage question |
| `hybrid_search_chunks` newest body in 0936 | Newest body in 1026 (live-profile test) | migration 1026 | C must not redefine it; B rebases on 1026 |
| Lookup legs ignore access groups | Every reader takes `p_access_keys`, `p_access_all`; sentinel and readiness | Phase 4.3 (0930, 0933, 0986, 1010, 1023) | The registration list of finding 7 |
| Tenant patterns matched in process | Phase 3.3 line patterns matched only in the worker | Phase 3.3 | The regime D-26 locks for C |

## Security Domain

### Applicable ASVS categories

| ASVS category | Applies | Standard control |
|---------------|---------|------------------|
| V1 Architecture | yes | Tenant key only from a verified `TenantScope`; SQL re-checks it (`rag_assert_tenant_key`); service-role-only functions |
| V2 Authentication | no (no new authentication surface) | Existing admin guard `checkAdminOrOrgAdmin` on the new routes |
| V3 Session Management | no | — |
| V4 Access Control | yes | `p_actor` admin check in SQL for writers; `p_access_keys` / `p_access_all` on every reader; RLS on with no policy on every new table; catalog sentinel and readiness |
| V5 Input Validation | yes | Zod on routes, generated contract for the tenant file, pattern validator and probe, length and count caps in SQL (ERRCODE 22023), jsonb arguments never concatenated into SQL text |
| V6 Cryptography | no (SHA-256 digests for stamps and the hash block only, via `node:crypto`) | Never hand-rolled |
| V7 Error Handling and Logging | yes | Fixed code words; logs and traces carry ids, counts and codes only, never a pattern, key, alias or question |
| V8 Data Protection | yes | Tenant files outside the repository; export writes mode 0600 outside the working directory |
| V11 Business Logic | yes | Caps on references per question, keys per chunk, expansion count and tokens; one hop |
| V12 Files | yes | Import file size cap (2 MB, the `rag:rules` limit), export refuses an existing path |

### Known threat patterns

| Pattern | STRIDE | Standard mitigation |
|---------|--------|---------------------|
| Regex denial of service through a tenant pattern (save time) | Denial of service | Static rules (no backreference, no lookbehind, no nested unbounded quantifier, not empty-matching), probe over 10,000-character runs with a 50 ms limit and a 1 s kill |
| Regex denial of service on the query path | Denial of service | Worker-only matching with a deadline, static re-check before every run, input caps (question 4,000 characters, path element window 200, chunk text 32,768), a query lane, abortable queueing, per-request cap on references |
| Worker pool exhaustion by many requests | Denial of service | Bounded concurrency; a timed-out stage is skipped, never retried in the request; no worker for tenants without a rule set |
| A key, pattern or alias read across tenants | Information disclosure | `tenant_key` in every predicate and primary key, row guard trigger, `rag_assert_tenant_key` first; two-tenant tests in both modes including the other mode's key |
| A tenant's key colliding with another tenant's | Spoofing | Keys are never compared without the tenant key |
| Two documents of one tenant sharing a key through template separators | Tampering | `doc_key` and `unit_path` stored separately; markers cannot contain `=`; ambiguity (one alias, two keys) reported and treated as unresolved |
| Access-group bypass through the exact leg | Information disclosure | Access predicate on chunk and document in SQL; `access_scope_required` guard; canary matrix rows for the leg; "resolved" decided from the filtered result |
| Access-group bypass through expansion | Information disclosure | The same predicates in `rag_reference_cited`; a canary where a visible chunk cites a restricted unit: the outsider gets no restricted text, id or marker |
| Existence oracle (trace, hash, cache key reveal that a restricted unit exists) | Information disclosure | State digest computed from visible results only; counts only on the trace |
| Prompt injection through a cited unit (context stuffing by cross-reference) | Tampering, Elevation of privilege | One hop, fixed count and token budget, `injection_check` on appended units with the configured action, context tagging wrapper, `d.status = 'ready'` only, appended context never refusal evidence |
| Superseded, quarantined or held text served through the leg | Information disclosure | `d.status = 'ready'`, current-only until the `as_of` seam, `rag_version_history_ok` semantics reused by the seam |
| Tenant data leaking into logs or the repository | Information disclosure | Counts and hashes in reports; fixtures use invented neutral nouns; `check-language-literals` and the domain-neutrality review |
| Unauthorised change of rules or aliases | Elevation of privilege | Admin guard on routes, `p_actor` check in SQL, 404 while the switch is off, audit columns (`updated_by`, `version`) |

## Validation Architecture

### Test framework

| Property | Value |
|----------|-------|
| Framework | `node:test` through `tsx` with PGlite for `tests/rag-db/*.test.mts` and `tests/rag-e2e/*.test.mts`; vitest for `tests/**/*.test.ts` (as `09-VALIDATION.md` records for plan 09-01) |
| Config file | `vitest.config.ts`; none for `node:test` |
| Quick run command | `node --import tsx --test tests/rag-db/reference-*.test.mts` (new files) and `npx vitest run tests/rag/references` |
| Full suite command | `node --import tsx --test tests/rag-db/*.test.mts` and `npx vitest run`; CI `pr-smoke` |
| Static checks | `npx next typegen && npx tsc --noEmit -p tsconfig.json`, `node scripts/check-config.mjs`, `node scripts/ci/check-rag-boundary.mjs`, `node scripts/ci/check-settings-classification.mjs`, `node scripts/ci/check-migration-numbers.mjs`, `node scripts/ci/check-language-literals.mjs`, `node scripts/ci/check-zod-isolation.mjs` |

### Phase requirements to test map (part C)

| Req | Behaviour | Test type | Automated command (new file names are proposals) | Exists? |
|-----|-----------|-----------|-------------------|---------|
| CAP-06 | A rule set with an unsafe pattern is refused with its finding codes; a safe one is stored; limits hold | unit | `npx vitest run tests/rag/references/validate.test.ts` | Wave 0 |
| CAP-06 | Group and template rules (unknown group, missing `doc`, duplicate level) are refused | unit | same | Wave 0 |
| CAP-06 | The worker returns named groups only when asked; without the option the message is unchanged | unit | `npx vitest run tests/rag/references/worker-captures.test.ts` and the existing probe-worker tests | Wave 0 |
| CAP-06 | Rule set, alias and key functions: service role only, empty search path, tenant asserted, the other mode's key rejected, `p_actor` enforced | database | `node --import tsx --test tests/rag-db/reference-rules.test.mts` | Wave 0 |
| CAP-06 | Two spellings of one reference render one key; a terminology alias and an imported alias resolve to the same document key | unit + database | `tests/rag/references/resolve.test.ts`, `tests/rag-db/reference-aliases.test.mts` | Wave 0 |
| CAP-06 | Routes answer 404 while the switch is off and never echo a pattern | unit | `npx vitest run tests/rag/references/routes.test.ts` | Wave 0 |
| CAP-07 | Keys of a document from its section paths; free-text headings ignored; caps counted; markers normalized without merging dotted markers | unit | `npx vitest run tests/rag/references/build.test.ts` | Wave 0 |
| CAP-07 | The writer replaces a document's key rows, refuses a chunk of another document or tenant, touches no chunk row (no outbox row, `xmin` of chunks unchanged) | database | `node --import tsx --test tests/rag-db/reference-keys-writer.test.mts` | Wave 0 |
| CAP-07 | Rebuild: report first, exit 2 without `--apply`, resume, second run does nothing, no parser or embedding call | database + CLI | `node --import tsx --test tests/rag-db/reference-rebuild.test.mts` | Wave 0 |
| CAP-07 | Purge and chunk deletion remove keys; the inventory lists the new tables | database | `tests/rag-db/purge-store-coverage.test.mts` (existing, must stay green) plus a cascade test | existing + Wave 0 |
| CAP-08 | The leg returns the unit's chunks for the current version, in the effective profile, under access groups; nearest ancestor for a deeper reference | database | `node --import tsx --test tests/rag-db/reference-lookup.test.mts` | Wave 0 |
| CAP-08 | An unresolved reference: same candidates, same refusal, same config hash as the request without it; counted on the trace | e2e | `node --import tsx --test tests/rag-e2e/reference-unresolved.test.mts` | Wave 0 |
| CAP-08 | The leg does not change the refusal decision (leg-only hits carry no similarity) | unit | `npx vitest run tests/rag/v2/reference-leg.test.ts` | Wave 0 |
| CAP-08 | External backend selected and a reference resolved: served by pgvector, search stage degraded | unit | `npx vitest run tests/rag/backend/registry.test.ts` (extend) | extend |
| CAP-08 | Sentinel, readiness, canary matrix, two-tenant matrix include the new functions and leg | database | the four existing files of finding 7 | extend |
| CAP-09 | Appended units within the budget, marked, after the retrieved blocks; retrieved blocks equal the expansion-off blocks | unit + e2e | `npx vitest run tests/rag/v2/reference-expand.test.ts` | Wave 0 |
| CAP-09 | Appended units pass injection check, are never candidates, never change the refusal or the survivor count | unit | same | Wave 0 |
| CAP-09 | A visible chunk citing a restricted unit: nothing restricted is appended for an outsider | database | canary matrix (extend) | extend |
| CAP-10 | Switches off: no `reference_*` stage record, zero rows in the new tables after a fixture ingest, hash unchanged | e2e | `node --import tsx --test tests/rag-e2e/defaults-equal-phase9.test.mts` | Wave 0 (shared with B) |
| CAP-10 | Fixture gates of C | eval | the gate command registered in `09-GATES.md` | Wave 0 (shared with B) |

### Sampling rate

- **Per task commit:** the new test files of the task plus `npx vitest run tests/rag/references` (under 180 s).
- **Per wave merge:** the files above, the four registration tests (sentinel, readiness, purge coverage, canary matrix), `search-path-empty`, `tests/eval-env-pin.test.ts`, the two defaults-equal tests, and the static checks.
- **Phase gate:** `pr-smoke` green and the registered fixture gates before `/gsd-verify-work`.

### Wave 0 gaps

- [ ] Every test file marked "Wave 0" above; none exists.
- [ ] A neutral fixture for C: documents with nested numbered units, cross-references between them and two spellings per reference style, a fixture rule set and alias file, golden items for reference lookup, unresolved references and expansion (shared layout decision with part B; the Phase 6.2 precedent of a separate corpus directory keeps the main fixture's hash and baselines untouched).
- [ ] Harness seeding of the fixture tenant's rule set and aliases only when a run turns the switch on (the precedent is `eval/fixtures/identifier-patterns.json`, inserted "only when a run turns RAG_IDENTIFIER_INDEX on"). [VERIFIED: eval/fixtures/identifier-patterns.json:2; eval/harness/pglite-supabase.mts:385-386, 452]

## Environment Availability

| Dependency | Required by | Available here | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | everything | yes | v22.23.5 | — |
| `uv`, Python | eval gates | yes | uv 0.11.32, Python 3.13.18 | — |
| `node_modules` (tsx, vitest, PGlite) | running tests | **no** in this planning container | — | Executors install; this run may not |
| Legal pre-launch bucket (`eval-artifacts/legal-eval/10-07/`) | the report-only real-data reading | not probed (no hosted call in this run) | — | The reading plan asserts the target first and stops at a checkpoint without credentials |
| Weaviate, Qdrant | none (D-29 routes away) | not needed | — | — |

**Missing dependencies with no fallback:** none for planning. **Missing with fallback:** `node_modules` (executor environment).

## Recommended plan list for C

Local ids `C-01` to `C-14`; the synthesis assigns `09-NN` numbers. "Hot" marks a file that more than one plan of the phase (C or B) is likely to touch.

| Plan | Wave | Depends on | Requirement | What it delivers | Files it owns (hot files in bold) | Autonomous |
|---|---|---|---|---|---|---|
| C-01 Real-data reference reading | 1 | `09-GATES.md` | CAP-08 (evidence, report only) | In memory from the 10-07 export: keys from section paths with the legal tenant's private patterns, the leg applied to arm 0 by RRF; `ref_exact@1` and Recall@10 on the 27 items; record under `eval/reports/phase-09-live/` with counts only | scripts on `ops/orchestrator-briefs` (not trunk), the record file | Yes if the session holds the read credential and the estimate is zero or certain under USD 3.00; otherwise a checkpoint (D-21, D-22) |
| C-02 Switches and config sync | 1 | — | CAP-06 to CAP-09 | `RAG_REFERENCE_KEYS`, `RAG_REFERENCE_EXPANSION`, dependency warnings, stage names, the numbers file and its loader, mechanism `reindex_references`, Config UI switch controls, eval pins | **`src/lib/env.ts`**, **`src/lib/rag/deps.ts`**, **`src/lib/rag/config.ts`**, **`src/lib/rag/types.ts`**, **`scripts/init-env.js`**, **`scripts/config-server.js`**, **`scripts/config-ui/index.html`**, `scripts/config-ui/rag-panels/*`, **`scripts/rag/env-manifest.json`**, **`config/rag/settings-classification.json`**, **`src/lib/rag/config-gate/rag-affecting.generated.json`**, **`eval/config/rag-eval-env.json`**, **`tests/rag-e2e/defaults-equal-phase54.test.mts`**, `tests/rag/query/stage-names.test.ts`, `src/lib/rag/ingest/fingerprint/impact.ts`, **`rag-sidecar/src/rag_sidecar/contracts/ingest_settings.py`** and the generated schema and contract files, `config/rag/reference-keys.json` | Yes. Best merged with part B's switch plan into one phase plan |
| C-03 Migration: reference schema, tenant-data functions, key writer, purge registration | 1 | — | CAP-06, CAP-07 | Tables, admin functions with `p_actor`, the pipeline read, `rag_write_reference_keys`, the rebuild listing, tenant-data delete, inventory rows; database tests in both modes | one new migration (role "reference schema"), `tests/rag-db/reference-rules.test.mts`, `reference-aliases.test.mts`, `reference-keys-writer.test.mts`, **`tests/rag-db/access-catalog-sentinel.test.mts`** (EXEMPT entries, DERIVED table) | Yes |
| C-04 Pattern rules, worker captures, rule-set loader, file contract | 1 | — | CAP-06 | `src/lib/rag/references/{rules,validate,match,load}.ts`, the additive worker option and query lane, the tenant file contract | **`src/lib/rag/identifiers/probe-worker.ts`**, `src/lib/rag/references/*` (first four), `rag-sidecar/src/rag_sidecar/contracts/*` (new model), **`src/lib/rag-eval/contracts.generated.ts`**, **`tests/fixtures/contracts/samples.json`** | Yes |
| C-05 Admin routes, service, import and export command, terminology alias map | 2 | C-02, C-03, C-04 | CAP-06 | The three routes, `rag:references`, `src/lib/rag/terminology/aliases.ts`, exports from `@/lib/rag` | `src/app/api/rag/admin/reference-*`, `src/lib/rag/references/{service,transfer,cli}.ts`, `src/lib/rag/terminology/aliases.ts`, **`src/lib/rag/index.ts`**, **`package.json`** | Yes |
| C-06 Key builder, ingest-time indexer, rebuild command | 2 | C-02, C-03, C-04 | CAP-07 | `build.ts`, the indexer step, `rag:reference-keys rebuild`, the mechanism command | `src/lib/rag/references/{build,rebuild,rebuild-cli}.ts`, **`src/lib/rag/ingest/write-indexers.ts`**, **`src/lib/rag/ingest/stages/embed-write.ts`**, **`src/lib/rag/ingest/writer.ts`**, **`package.json`**, `tests/rag-db/reference-rebuild.test.mts` | Yes |
| C-07 Migration: read functions and access registration | 2 | C-03 | CAP-08, CAP-09 | `rag_reference_lookup`, `rag_reference_cited` (with the reserved `p_as_of`), `rag_access_readiness` redefined from the 0986 body, sentinel FILTERED entries, boundary list, database tests | one new migration (role "reference read functions"), `tests/rag-db/reference-lookup.test.mts`, **`tests/rag-db/access-catalog-sentinel.test.mts`**, **`tests/rag-db/access-readiness.test.mts`**, **`tests/rag-db/access-migrations-apply.test.mts`**, **`scripts/ci/check-rag-boundary.mjs`** | Yes |
| C-08 Resolve stage and hash block | 3 | C-02, C-04, C-05 | CAP-08 | `reference_resolve`, the hash block, the callback wiring, the result summary | `src/lib/rag/references/resolve.ts`, **`src/lib/rag/v2/stages/query.ts`**, **`src/lib/rag/v2/config-hash.ts`**, **`src/lib/rag/v2/result.ts`**, **`src/lib/rag/v2/pipeline.ts`**, `tests/rag/v2/params-hash.test.ts` | Yes |
| C-09 Exact reference leg | 4 | C-07, C-08 | CAP-08 | `reference_lookup`, list `ref:0`, null similarity, reserve, stand-down rule, backend routing, eval trace block, canary and two-tenant matrix rows | `src/lib/rag/references/lookup.ts`, **`src/lib/rag/v2/stages/search.ts`**, **`src/lib/rag/v2/pipeline.ts`**, **`src/lib/rag/backend/registry.ts`**, **`src/lib/rag/backend/types.ts`**, **`src/app/api/internal/rag/run/route.ts`**, **`tests/rag-db/access-canary-matrix.test.mts`**, **`tests/rag-db/v2-two-tenant-matrix.test.mts`** | Yes |
| C-10 One-hop expansion | 5 | C-02, C-06, C-07, C-09 | CAP-09 | `reference_expand`, second budget pass, marked blocks, registry text, exclusion from candidates and survivor count | `src/lib/rag/references/expand.ts`, **`src/lib/rag/v2/stages/context.ts`**, **`src/lib/rag/context/assemble.ts`**, **`src/lib/rag/types.ts`**, **`config/rag/language-packs.json`** and its sidecar copy, `src/lib/rag/lang/texts*` | Yes. Can be held back without touching the others (discussion log, point 2) |
| C-11 Fixture, golden items, run configs, gate run for C | 6 | C-09 (C-10 for the expansion gates) | CAP-10 | Fixture documents, rule set and aliases, golden items, harness seeding, run configs, the gate spec and its report, the defaults-equal test of the phase | **`eval/harness/pglite-supabase.mts`**, `eval/fixtures/*` (new directory), `eval/config/runs/*` (new), `eval/config/phase9-gates.json`, `eval/src/rag_eval/*` (gate module), **`eval/config/latency-budgets.json`**, `tests/rag-e2e/defaults-equal-phase9.test.mts` | Yes. Shared with part B: one CAP-10 plan or two is a synthesis decision |
| C-12 Seam with B: `as_of` in the reference functions | after B's filter | C-07, C-09, B's `as_of` plan | CAP-08, CAP-05 | The validity predicate in both read functions, the test "the exact leg returns the `as_of` version", the interplay with the source recheck | one new migration (role "reference read functions, as_of") or a section of B's, tests | Yes |
| C-13 Documentation and hand-off | last | all code plans of C | CAP-06 to CAP-09 | `AGENTS.md` section 6, `README_RAG_PIPELINE.md`, the hand-off note for Phase 10 arm 7 (switches, commands, tenant file formats) | **`AGENTS.md`**, **`README_RAG_PIPELINE.md`**, a hand-off file under `.planning/` | Yes |
| C-14 Live verification | after merge | C-13 | CAP-06 to CAP-09 | Owner-started: apply the two (or three) migrations on the legal pre-launch database with a backup note, catalog check of grants and search paths, import the tenant files, run the rebuild with its report | an operations record | **No** (owner checkpoint, D-32) |

**Waves in short:** 1: C-01, C-02, C-03, C-04. 2: C-05, C-06, C-07. 3: C-08. 4: C-09. 5: C-10. 6: C-11. Then C-12 (when B's filter has merged), C-13, C-14.

**Hot files by cluster (flag for the synthesis):**

- *Config sync set:* `src/lib/env.ts`, `src/lib/rag/deps.ts`, `src/lib/rag/config.ts`, `scripts/init-env.js`, `scripts/config-server.js`, `scripts/config-ui/index.html`, `scripts/rag/env-manifest.json`, `config/rag/settings-classification.json`, `eval/config/rag-eval-env.json`, `tests/rag-e2e/defaults-equal-phase54.test.mts`: C-02 and part B's switch plan.
- *v2 pipeline:* `src/lib/rag/v2/pipeline.ts` (C-08, C-09, and B), `v2/stages/query.ts` (C-08, and B if date normalisation proposes `as_of` there), `v2/stages/search.ts` (C-09 and B), `v2/stages/context.ts` (C-10 and B if version labels move), `v2/config-hash.ts` and `v2/result.ts` (C-08 and B), `backend/registry.ts` and `backend/types.ts` (C-09 and B).
- *Generated contracts:* `rag-sidecar/src/rag_sidecar/contracts/*`, `rag-sidecar/schemas/*`, `src/lib/rag-eval/contracts.generated.ts`, `tests/fixtures/contracts/samples.json`: C-02, C-04, C-09 (trace block) and B.
- *Catalog registration:* `rag_purge_store_inventory` (C-03, and B if it adds a store), `rag_access_readiness` (C-07, and B if it adds a reader), `tests/rag-db/access-catalog-sentinel.test.mts` (C-03, C-07, B).
- *Others:* `package.json` (C-05 and C-06 add one script line each), `src/lib/rag/types.ts`, `src/lib/rag/index.ts`, `AGENTS.md`, `README_RAG_PIPELINE.md`, `eval/harness/pglite-supabase.mts`.

**Migrations by role (numbers from 1035, decided by each executor's scan, placeholder pushed at once):**

| Role | Candidate | Contents | Redefines | Re-run rule to state in the file |
|---|---|---|---|---|
| Reference schema | 1035 | Four tables (RLS on, no policy, service role only, tenant guard trigger), admin functions, the pipeline read, the key writer, the rebuild listing, tenant-data delete | `rag_purge_store_inventory` from the 1021 body (four new rows) | After re-running 0728, 0747 or 1021, re-run this file |
| Reference read functions | 1036 | `rag_reference_lookup`, `rag_reference_cited` (one overload each, access guard, `p_as_of` reserved) | `rag_access_readiness` from the 0986 body (two names added to the optional list) | After re-running 0933 or 0986, re-run this file |
| Seam with B | assigned later | The validity predicate in the two read functions | Those two functions | After re-running the read-functions file, re-run this file |

No migration of C touches `document_chunks`, `documents`, `hybrid_search_chunks`, `rag_bm25_search_chunks`, the chunk writers or any 1031, 1032 or 1033 object, and none needs a 0410 row if every function is SECURITY INVOKER.

### Pre-registered gates for C (proposed text for `09-GATES.md`)

| Id | Kind | What is measured | Rule |
|---|---|---|---|
| G-C-OFF | gating | `RAG_REFERENCE_KEYS=false`, `RAG_REFERENCE_EXPANSION=off` | Both fixture modes equal the committed baselines (`eval/baselines/fixture-baseline.json`, `fixture-ingest-baseline.json`), paired differences zero for retrieval and refusal; the four new tables hold zero rows after the fixture ingest; no trace names a `reference_*` stage; the retrieval config hash of a request equals its pre-phase value; the existing defaults-equal tests pass with only the two pins added |
| G-C-NORULES | gating | Switch on, a tenant without a rule set (the main fixture) | Paired differences zero against the switch-off run on every item; no worker call is made |
| G-C-KEY | gating | The fixture's reference items, two spellings per unit | Each pair of spellings resolves to one key (all pairs); the count of resolved references equals the registered count |
| G-C-LEG | gating | Reference-lookup items (at least 30) with the switch on | The named unit is among the first 10 candidates on every item; `ref_exact@1` at or above the floor the plan registers before the run (the floor depends on the list weight chosen, see open question 3); no other slice of the phase fixture drops beyond the noise band against the switch-off run |
| G-C-UNRES | gating | Items with a reference that names no stored unit or an unknown alias (at least 10) | Candidates, refusal decision and config hash equal the switch-off run item by item; the trace counts the reference as unresolved |
| G-C-REFUSAL | gating | Every no-answer item of the phase fixture | The refusal decision with the leg on equals the decision with it off, item by item |
| G-C-EXP | gating | Expansion items (at least 15: the answer is in a unit cited by the top result), expansion on | The cited unit is in the context on every item; the retrieved blocks equal the expansion-off blocks on every fixture item; refusal decisions equal on every item; appended tokens within the budget on every item; invalid citation rate 0 |
| G-C-ISO | gating | Two tenants, both deployment modes | No rule set, alias or key of one tenant is readable, resolvable or returned for the other; the other mode's key is refused; an outsider of an access group gets no restricted unit through the leg or the expansion |
| R-C-REAL | report only (D-15) | The 27 `norm_reference` DEV items of the 10-07 export, in memory: arm 0 against arm 0 with the reference leg fused by RRF | Registered before the run: arm 0 `ref_exact@1` 0.741 (20 of 27) and Recall@10 0.889 (24 of 27); at most 7 items can change the first and at most 3 the second. Reported with n = 27, the paired bootstrap interval and the words `shown better`, `no difference shown`, `shown worse`. Weight: machine-read, below 30 items; it gates nothing and no gain is promised (D-11) |
| R-C-LAT | report only | Stage latency of `reference_resolve`, `reference_lookup`, `reference_expand` on the fixture | Reported against report-only budgets added to `eval/config/latency-budgets.json` |

## Assumptions Log

| # | Claim | Section | Risk if wrong |
|---|-------|---------|---------------|
| A1 | A worker thread per query is acceptable on the deployed runtime (the 22 to 48 ms measured here is local) | Pattern 2, pitfall 3 | The resolve stage times out in production and marks requests degraded; a persistent worker or a different lane design would be needed |
| A2 | The marker normalization rule (remove whitespace, hyphens and underscores; keep the dot) fits real tenants' numbering | Pattern 1, pitfall 6 | Two spellings stay two keys, or two units merge; the rule is cheap to change before any tenant has keys, expensive after |
| A3 | Tenants can express their units with start-anchored patterns over path elements, and their references name the same levels the paths carry | Finding 1 | A corpus whose numbering restarts inside containers that references omit resolves poorly at section granularity |
| A4 | The 10-07 export and its stored arm-0 ranking suffice for R-C-REAL without a paid call | Plan C-01 | A small embedding call is needed (certain and far under USD 3.00); the plan then prints the estimate line first |
| A5 | No test requires a `package.json` script to point at an existing file at the time the line is added | Plan list | The two CLI plans must add their script lines in the same commit as the file |
| A6 | Adding a rebuild mechanism needs no SQL change (no database check lists the mechanism names) | Plan C-02 | One more migration; a grep of `*.sql` for `reindex_identifiers` found nothing |
| A7 | Appended blocks may be cited like any other context block | Finding 6 | If the owner wants them non-citable, the labeler must skip them and the fixture gate changes |
| A8 | `images.ts` gives image chunks an empty path or their page's text path (read by grep only) | Finding 1 | Image chunks would need an explicit rule in the builder |
| A9 | The access canary and two-tenant matrices can take a new leg by adding a path entry, as the identifier and table legs did | Finding 7 | More test scaffolding in C-09 |

## Open Questions

1. **Should a resolved reference alone be able to prevent a floor refusal?**
   - What we know: `exact_id` hits pass the similarity floor without the query layer and count for nothing under it; the identifier filter has an explicit `identifier_match` reason; D-27 forbids it only for expansion; D-28 says the strict refusal is unchanged.
   - Recommendation: no. Leg-only hits carry no similarity, the leg changes ranking only, and gate G-C-REFUSAL proves it. If the owner wants the other behaviour it should be an explicit reason code with its own gate, not a synthetic similarity.

2. **Does a failed or timed-out resolve stage degrade the request?**
   - What we know: every optional stage that is skipped makes the result `degraded` (the terminology and identifier precedents); "an unresolved reference changes nothing" speaks of references, not of failures.
   - Recommendation: follow the precedent (`skipped`, so degraded), keep the worker off the path for tenants without rules, and register the latency reading. The alternative (count a timeout as unresolved, status `ok`) hides an outage.

3. **How strongly should the leg rank?**
   - What we know: RRF with weight 1 puts a leg-only hit level with any single rank-1 hit; a chunk found by several lists outranks it; CAP-08 says "fused by RRF", not "first".
   - Recommendation: a weight and a small rerank-input reserve in the numbers file, both fixed and registered in `09-GATES.md` before the fixture run, with `ref_exact@1` gated at a floor that the chosen weight can reach without a reranker; the plan must not tune the weight after seeing the result.

4. **Which filters does the leg honour and when does it stand down?**
   - Recommendation: `effective_on`, `document_ids`, the identifier document filter and the chunking override in SQL; stand down for date range, sources, document types, languages, scopes and invoice filters. The interplay with `RAG_IDENTIFIER_FILTER` (the cited document may not carry the asked identifier, so the filter can remove the leg's own hits) should be written into the documentation as a known limit.

5. **References without a document name.**
   - A reference in a chunk without a `doc` group plausibly means "the same document" and can be stored as a cited key with the citing chunk's document key. In a question it has no anchor. Recommendation: resolve it at build time, leave it unresolved (counted) in questions in this run.

6. **Numbering that restarts inside containers.**
   - If references omit the container level, the key cannot be built from the reference. Recommendation: document it as the tenant's modelling choice (leave the container out of the template when numbering is document-wide, include it when references carry it); do not add suffix matching in this run.

7. **Voice and embedded chat.**
   - Recommendation: the leg runs for chat, embed and eval; expansion for the same three; voice gets neither in this run (latency), stated in the documentation. Embedded chat gets the leg under the widget's verified tenant and access group like every other leg.

8. **One CAP-10 plan or one per capability, and where the fixture lives.**
   - A separate fixture directory (the Phase 6.2 precedent) keeps the main golden hash and baselines untouched; adding items to `eval/fixtures/golden.jsonl` forces every committed baseline and both defaults-equal references to be recorded again. This is a decision for the synthesis with part B.

9. **Who owns the shared registration bodies when B also adds a store or a reader** (pitfall 10): order C before B and rebase, or one phase-wide registration migration.

10. **Is the alias map from terminology wanted live, or materialized by the import?**
    - Live reading needs no sync step and follows the dictionary's versions; a materialized copy is simpler to audit. Recommendation: live for questions, stamp for stored cited keys (finding 3).

11. **Does the documentation correction about 1026 belong to this phase?** `AGENTS.md` still names 0936 and 0938 as the newest search bodies; C-13 can correct the sentence when it edits section 6, since D-33 gives it the explicit request.

## Sources

### Primary (HIGH confidence): repository files read this session, branch `plan/phase-09` at `2f6532d03`

- Planning: `09-CONTEXT.md`, `09-DISCUSSION-LOG.md`, `09-VALIDATION.md`, the phase brief, `.planning/proposed/v6.0-domain-sites/REQUIREMENTS.md`, `ROADMAP.md` (Phase 9), `.planning/research/legal/GAP-ANALYSIS.md`, `AGENTS.md` section 6
- v2 pipeline: `src/lib/rag/v2/pipeline.ts`, `v2/stages/query.ts`, `v2/stages/search.ts` (425-575, 655-785, 1050-1421), `v2/stages/rank.ts`, `v2/stages/context.ts`, `v2/config-hash.ts`, `src/lib/rag/pipeline.ts` (100-300), `src/lib/rag/config.ts` (1-60, 1236-1335), `src/lib/rag/fusion/rrf.ts`, `src/lib/rag/refusal/floor.ts`, `src/lib/rag/terminology/reserve.ts`, `src/lib/rag/context/budget.ts`, `src/lib/rag/parents/expand.ts`, `src/lib/rag/cache/bypass.ts`, `src/lib/rag/backend/registry.ts`, `backend/types.ts`, `backend/pgvector.ts` (30-125), `backend/source-recheck.ts`, `src/lib/rag/retrieval/exact-id.ts`, `retrieval/identifiers.ts`, `retrieval/source-recheck.ts`, `src/lib/rag/refs/resolve.ts`, `src/lib/rag/tenant/access-filter.ts`
- Patterns and identifiers: `src/lib/rag/identifiers/validate.ts`, `patterns.ts`, `probe-worker.ts`, `extract.ts`, `cli.ts`, `backfill.ts`, `src/lib/rag/patterns/tenant-line-pattern.ts`, `src/lib/rag/ids/shapes.ts`, `ids/normalize.ts`, `src/lib/rag/ingest/lookup-backfill-cli.ts`, `ingest/write-indexers.ts` (1-80)
- Chunkers and citations: `src/lib/rag/ingest/chunkers/rule-sections.ts`, `markdown-sections.ts`, `legal-clauses.ts`, `src/lib/rag/context/assemble.ts` (236-258), `src/lib/rag/generation/citations/record.ts`, `src/lib/rag/types.ts` (140-200)
- Terminology and attributes: `src/lib/rag/terminology/lexicon.ts`, `matcher.ts` (1-70), `load.ts` (1-80)
- Admin and CLI: `src/app/api/rag/admin/_tenant-data/lib.ts`, `identifier-patterns/test/route.ts`, `src/lib/rag/ingest/rules/cli.ts`, `src/lib/rag/ingest/fingerprint.ts` (1-90), `fingerprint/impact.ts` (14-27, 350-371)
- Migrations: 0304, 0310 (grep), 0404 (8-69), 0410 (1-60), 0471 (grep), 0702 (80-130, 375-395), 0853 (70-100), 0854, 0856 (40-62), 0858, 0860 (1-160), 0936 (1-60, 800-1125), 0986 (1-30, 92-184), 1001 (28-150), 1002 (1-22), 1003 (1-80), 1005 (31-106), 1009 (1-24), 1021 (1-56, 196-275), 1023 (1-80), 1026 (1-330), 1033
- Tests and checks: `tests/rag-db/access-catalog-sentinel.test.mts`, `access-migrations-apply.test.mts`, `purge-store-coverage.test.mts`, `tests/rag-e2e/defaults-equal-phase54.test.mts` and its reference (head), `eval/harness/migrations.mts`, `scripts/ci/check-rag-boundary.mjs` (1-185, 528-545), `scripts/ci/check-migration-numbers.mjs`, `config/rag/settings-classification.json`, `eval/config/phase42-gates.json`, `eval/fixtures/identifier-patterns.json`
- Other branch: `git show origin/ops/orchestrator-briefs:eval-legal/tenant_files.py` (shapes only), `eval-legal/phase-10/scripts/common.py` (`item_metrics`: the definition of `ref_exact@1`)

### Secondary (MEDIUM confidence)

- One local measurement of worker start-up and match time (Node v22.23.5, this container).

### Tertiary (LOW confidence)

- None. No web source was used; the questions are about this repository.

## Metadata

**How the code was read:** files were opened with the read tool or with line-ranged shell reads; a `[VERIFIED]` tag means the cited lines were read, not merely matched by a search. Where a fact came from a search only, the tag says so. The GSD init, graph and research-plan seams were not used: the brief states the tooling cannot resolve this phase, and no library or web lookup was needed.

**Confidence breakdown:**
- What exists today (storage, stages, functions, tests): HIGH: read in source.
- Storage choice and registration list: HIGH: follows from 1033, the trigger list and three catalog-walking tests.
- Proposed mechanisms (rule set shape, key model, lookup semantics, expansion budgeting): MEDIUM: consistent with the precedents, not built.
- Query-time worker latency on the deployed runtime: LOW: one local measurement.

**Research date:** 2026-12-06
**Valid until:** 30 days for the design; the line numbers and "newest body" statements hold only until a migration above 1033 or a change to the v2 stage files merges (the planning scan already knows 1034 on another branch).
