# Phase 9: Structure, Time & Reference Capabilities - Research

**Researched:** 2026-12-06
**Kind:** synthesis of three finished research parts: `09-RESEARCH-C.md` (reference resolution), `09-RESEARCH-B.md` (version awareness), `09-RESEARCH-X.md` (measurement of A, the proof CAP-10, cross-cutting machinery). This file is an index plus decisions. The code research is in the parts; this file points to their sections by heading and does not repeat them.
**Domain:** deterministic reference resolution, import-supplied validity and point-in-time retrieval, and their proof, in a Postgres + Next.js retrieval pipeline
**Base read:** branch `plan/phase-09` at `471ba7af9` (trunk ends at migration 1033; 1034 is taken on `origin/plan/calibrated-similarity-floor`)
**Confidence:** HIGH for what exists today (read in source by the parts; the points on which two parts disagreed were opened again in this session and are cited below); MEDIUM for the chosen mechanisms and the plan list (designs, not yet built); LOW where marked `[ASSUMED]`

Tags: `[VERIFIED: path:line]` means the lines were opened in this session. `[CITED: part X, <heading>]` means the claim is taken from a part, which verified it in source; the part holds the line reference. `[ASSUMED]` means not verified.

This run wrote this one file. No product file was created or edited, no hosted database, bucket or deployment was called, no paid call was made, no package was installed, nothing was committed.

<user_constraints>
## User Constraints (from 09-CONTEXT.md)

Decisions D-01 to D-09 belong to the delivered plan 09-01 and are not repeated here (`09-CONTEXT.md`, section "Request 22 (plan 09-01)"), and neither are that plan's own discretion and deferred items. D-10 to D-47 and the phase's discretion and deferred items are copied verbatim. The block "Adjustments after research" (D-35 to D-47) overrides the rest where they differ, and it overrides the parts.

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

#### Adjustments after research (2026-12-06; this session's recommendations; they override the rest where they differ)

Source: `09-RESEARCH-C.md`, `09-RESEARCH-B.md`, `09-RESEARCH-X.md`, open questions.

- **D-35: `as_of` rides on the Phase 4.2 version scope.** `as_of = D` is served as the range scope from D to D. No search function is redefined. The four request-side corrections research part B lists (binding legs, translations, the effective-date argument, a new additive check in place of the source recheck for superseded hits) apply only under an effective `as_of`.
- **D-36: Stated limits of `as_of`.** An undated version starts on its creation date, as the existing rule says; this is documented, not changed. A request that carries both `as_of` and `versions` is refused as invalid. The request key follows the spelling convention of the existing retrieval filter keys.
- **D-37: Proposing `as_of` from the question has its own switch, default off.** With it off only an explicit filter applies, so a request without `as_of` retrieves as today (D-28).
- **D-38: Validity fields on an upload are admin-only,** as effective dates are today. A command that sets import validity on versions already stored is planned (report first), because a manifest re-run skips existing source keys.
- **D-39: Reference keys live in a store of their own,** not in columns of `document_chunks` (migration 1033). Terminology aliases are read live. Tenant patterns run only in the worker (D-26 stands); the worker gets an additive option for capture groups and a query lane.
- **D-40: A resolved reference never prevents a refusal by itself.** Hits that only the reference leg returns carry no similarity. A resolve timeout counts as unresolved, is recorded on the trace and marks the result degraded, as the existing precedent does. With a switch off its stages write no stage record at all.
- **D-41: Voice gets neither the reference leg nor the expansion in this run.**
- **D-42: One plan adds every switch of this run, inert, in wave 1** (reference keys, reference expansion, as-of filter, as-of proposal, import validity), through the generated Config UI rows; no file under `scripts/config-ui/` is edited unless research shows a control cannot be generated.
- **D-43: The fixture is an isolated fixture tenant with its own golden file,** so no committed baseline is re-recorded. The proof of B and C shares one set of fixture and gate plans. One plan owns each shared registration body (purge store inventory, access readiness, the sentinel test).
- **D-44: The reading of A rests on retrieval;** the citation-need figure is report only. The lead-in cap of the simulation is 128 tokens. The paid part has a hard cap of USD 2.00 in the script and runs automatically (D-21). Uploading result files to the private bucket is a write to a hosted bucket and is the owner's step.
- **D-45: The real-data readings of A, B and C are one plan,** one scripts directory and one check helper (`checks/phase9_checks.py` in the phase directory, written by this planning run with the gates). If the session's proxy does not hold the embedding key or the egress decision does not cover the use, the paid part stops and waits for the owner.
- **D-46: Documentation corrects what research found stale,** including the sentence of `AGENTS.md` on the newest search function bodies (they are in 1026).
- **D-47: Found outside the phase, not planned here:** with `RAG_SOURCE_RECHECK=true` a non-current `versions` scope drops superseded hits today. It is reported to the orchestrator as a debug item.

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
## Phase Requirements

| ID | Description (short; full text in `.planning/proposed/v6.0-domain-sites/REQUIREMENTS.md`, lines 24 to 33) | Research support |
|----|-------------|------------------|
| CAP-01 | Inline units in section rule sets (`RAG_UNIT_LOCATORS`) | Measurement only (D-14). Part X, "M-1" to "M-6", gate group G9A. Build declared as not planned |
| CAP-02 | Chunks record the units they hold; a citation names the unit | Measurement only: need figure S6, report only (D-44). Part X, "M-3" |
| CAP-03 | Later pieces of a split section repeat the lead-in | Measurement only: free structure counts and a paid in-memory simulation under a cap of USD 2.00. Part X, "M-4", rule G9A-6 |
| CAP-04 | Import-supplied validity with origin `import` | Part B, sections 1 and 2, patterns 2 and 3; D-38 |
| CAP-05 | Point-in-time retrieval (`RAG_AS_OF_FILTER`) | Part B, sections 3 to 7; D-35, D-36, D-37 |
| CAP-06 | Tenant reference patterns and the document-key alias table | Part C, findings 2, 3, 8, patterns 1 and 2; D-39 |
| CAP-07 | Reference keys on chunks, with a report-first rebuild | Part C, findings 1 and 4, patterns 3 and 4; D-39 |
| CAP-08 | Exact reference leg fused by RRF | Part C, findings 5, 7, 9, patterns 5 and 6; D-40, D-41 |
| CAP-09 | One-hop reference expansion | Part C, finding 6, pattern 7; D-27, D-41 |
| CAP-10 | The proof: off equals today, the synthetic fixture, registered gates, two-tenant tests | Part X, "P-1" to "P-6"; part B, section 9; part C, "Pre-registered gates for C"; D-43; the gate outline in this file |
</phase_requirements>

## Summary

The three parts agree on the mechanisms and none of them needs a change to a search function. C adds a key store beside the chunks, a rule set and an alias table per tenant, one access-filtered lookup function, one cited-units function, three v2 stages and two commands. B adds one request field that becomes the existing Phase 4.2 range scope, four request-side corrections that apply only under an effective `as_of`, one additive check function, the origin `import` on the existing effective-date setter, and the carriers that take three values from a manifest row or an upload to the version row. A is measured, not built. The proof reuses the isolated fixture tenant of Phase 6.2, the gate-module shape of Phase 3.3 and the defaults-equal test family.

What the parts could not settle alone is where their plans collide. Both B and C proposed a switches plan, a contracts plan, a fixture plan, a gates set, a documentation plan and a live checkpoint; both wanted to redefine or extend the same registration bodies; and C reserved a `p_as_of` argument that D-35 makes unnecessary. This file resolves each of those under D-35 to D-47 and gives one plan list. Reading the registration code again in this session showed that the three shared bodies can each be owned by one wave-1 plan, because all three tolerate a name that does not exist yet: the sentinel skips an absent function name, the readiness function skips an absent optional function, and the purge coverage test only requires that found tables are listed. That removes every cross-capability edit of those bodies.

Two findings of the synthesis change what a plan must contain. First, adding the three validity keys to the manifest contract makes the generated schema accept them, so the plan that changes the contract must also refuse such a row unconditionally, or off stops equalling today between wave 1 and the plan that reads the switch. Second, a fixture item that carries `as_of` cannot run in a run whose configuration leaves `RAG_AS_OF_FILTER` off (the key is refused), so the harness must strip the key in such runs for the control reading to exist.

**Primary recommendation:** plan 32 small plans, `09-02` to `09-33`, in nine waves: four shared scaffolding plans and the readings plan in wave 1, eleven plans for C, eight for B, six for the proof, one documentation and hand-off plan, one owner checkpoint plan. Five migrations by role, numbered from 1035 by each executor's scan. The build of A is declared and not planned.

## Architectural Responsibility Map

Merged from the three parts (each part's own map has the rationale per row).

| Capability | Primary tier | Secondary tier | Rationale |
|------------|-------------|----------------|-----------|
| Rule sets, aliases, reference keys (C) | Database / Storage | — | Tenant data and derived per-chunk data; RLS on with no policy, service role only, tenant asserted in SQL (D-26) |
| Validating and matching tenant patterns (C) | API / Backend (Node worker thread) | — | A regular expression has no timeout on its own thread; only a worker that can be terminated bounds it |
| Building keys at ingestion and on rebuild (C) | API / Backend (ingest write stage, CLI) | Database (writer function) | The seam of the identifier and table-row indexers |
| Resolving a reference in a question, the exact leg (C) | API / Backend (v2 query and search groups) | Database (one filtered function) | The state must exist before the semantic cache key is built; tenant, access, version and profile predicates belong in SQL |
| One-hop expansion (C) | API / Backend (v2 context group) | Database (one filtered function) | Budgeting and rendering are app logic; visibility is SQL |
| Validation of import validity (B) | API / Backend (backfill CLI, upload routes, `src/lib/rag/ingest/`) | Database (check constraints, setter) | Inputs are checked where they enter; the constraints repeat the rule |
| Storing validity with origin `import`, precedence over extraction (B) | Database (setter function) | API / Backend (stage hook, `extract` skip) | Precedence must hold whatever the order of calls |
| `as_of` request field, switch, channel rules (B) | API / Backend (`src/lib/rag/query/filters.ts`, routes) | — | Tenant and channel are known only server side |
| Restricting each leg to the valid version (B) | Database (the existing range predicate) | API / Backend (the search stage passes the scope to every leg) | "Before ranking" means in the SQL filter |
| Proposing `as_of` from the question (B) | API / Backend (query layer, pure rule) | — | Deterministic text rule, no model call |
| Admin surface of C and B | API / Backend (admin routes, CLIs) | — | Config UI gets switch controls only (D-30) |
| Switch definitions and Config UI rows | API / Backend and config tooling | — | Generated rows from the manifest (D-42) |
| Real-data readings of A, B, C | Scratch scripts outside the product | Private bucket (read), committed record of counts | D-31, D-45; no product file changes |
| Fixture, gates, off-identity proof | Eval harness and tests | — | Proof only; nothing in `src/` |
| Live verification | Owner (hosted database of the legal pre-launch project) | Session records only | D-21, D-32 |
| Browser / Client | none | — | No client change in this run |

## Requirement to mechanism

Names of new objects are proposals; the planner fixes them, and once fixed they must not change, because the wave-1 registration lists them before they exist (see "Conflicts", row 4).

| Req | Chosen mechanism | Part and section | Migration by role | Plans |
|-----|------------------|------------------|-------------------|-------|
| CAP-01 | Not built. Structure counts S1 to S8 over the 10-07 export with private pattern files whose hashes are recorded before any count | X, "M-2", "M-3" | none | 09-25 |
| CAP-02 | Not built. Need figure S6 (chunks that hold two or more top-level units), report only | X, "M-3"; D-44 | none | 09-25 |
| CAP-03 | Not built. Paired in-memory simulation of the repeated lead-in (cap 128 tokens), primary pair RRF with and without it on 233 items; outcome rule G9A-6 | X, "M-4", "G9A" | none | 09-25 |
| CAP-04 | Origin `import` on `rag_set_document_effective_dates`; values applied when the version row begins, before any chunk is written; the `extract` stage returns before the extraction; carriers: `IngestInput`, the queued-input record, the job settings snapshot; label through `rag_set_document_version_label`; admin-only on uploads; a report-first command for stored versions | B, "1. Effective dates today", "2. Where manifest rows and upload requests are validated", patterns 2 and 3, pitfalls 5, 7 to 10 | "import origin for effective dates" | 09-03, 09-17, 09-18, 09-20, 09-21, 09-23 |
| CAP-05 | `as_of = D` becomes the version scope `{ from: D, to: D }` plus a marker; scope passed to the binding legs and `effectiveOn = D` on the translation legs only under an effective `as_of`; `rag_as_of_valid_chunks` on the capped candidates in place of the source recheck; cache bypass, backend routing, embed and voice rules follow from the effective scope; proposal from one explicit date behind its own switch | B, "3. The version scope of Phase 4.2", "4. The key design question", "5. Request plumbing", "6. The query layer" | "as-of check for candidate chunks" | 09-03, 09-19, 09-22, 09-24 |
| CAP-06 | One rule set per tenant (`rag_reference_rule_sets`: key template, document-key attribute, reference patterns, unit patterns, version), an alias table (`rag_reference_aliases`), terminology `alias` and `abbreviation` entries read live, patterns matched only in the worker with named-group captures and a query lane | C, findings 2, 3, 8, patterns 1 and 2 | "reference tenant data" | 09-03, 09-06, 09-08, 09-09, 09-11 |
| CAP-07 | Key rows beside the chunks (`rag_reference_keys`, `rag_reference_key_state`), `doc_key` and `unit_path text[]` in separate columns, role `holds` or `cites`; built from `section_path` by one pure builder, called by the ingest-time indexer and by `rag:reference-keys rebuild` | C, findings 1, 4, patterns 3 and 4 | "reference key store and phase registration" | 09-07, 09-12, 09-14 |
| CAP-08 | Stage `reference_resolve` in the closure of `attribute_resolve`, before `semantic_cache`; one call of `rag_reference_lookup`; rows fused as list `ref:0` with null similarity on leg-only hits; nearest stored ancestor; external backends routed to pgvector, degraded | C, finding 5, patterns 5 and 6 | "reference read functions" | 09-10, 09-13, 09-15 |
| CAP-09 | Stage `reference_expand` after `expand_parents` and before `injection_check`; `rag_reference_cited`; second budget pass that never displaces a retrieved block; marked blocks outside `candidates` and outside the survivor count | C, finding 6, pattern 7 | "reference read functions" | 09-10, 09-16 |
| CAP-10 | Defaults-equal probe with a reference recorded at the base commit; `phase32-all-off` unchanged; a fifth isolated fixture tenant with its own golden file; `eval/config/phase9-comparison.json` on the main set and `eval/config/phase9-gates.json` with `rag_eval.phase9_gate` on the fixture set; two-tenant, canary and purge tests | X, "P-1" to "P-6", "C-1"; B, section 9; C, "Pre-registered gates for C" | the registration bodies in "reference key store and phase registration" | 09-02, 09-04, 09-05, 09-07, 09-26 to 09-31 |

## Conflicts between the parts and their resolution

Every row names what disagreed, the decision that settles it, and the evidence opened in this session.

| # | Conflict | Resolution | Evidence |
|---|----------|------------|----------|
| 1 | The brief and `AGENTS.md` name 0936 and 0938 as the newest bodies of `hybrid_search_chunks` and `rag_bm25_search_chunks`. Parts B and C both say 1026 | 1026 is right. No plan of this run redefines either function (D-35), so nothing rebases. The documentation plan corrects the sentence (D-46) | `[VERIFIED: supabase/migrations/1026_medical_lexical_latency.sql:13, 17-18]`: "Bodies: hybrid_search_chunks from 0936, rag_bm25_search_chunks from 0938; the only edits are the variable and the added test." and "A later file that redefines either function builds on these bodies and keeps the live-profile test." A listing of the files that define either function ends with 1026 (this session) |
| 2 | Part C reserves `p_as_of date DEFAULT NULL` on `rag_reference_lookup` and `rag_reference_cited`, refuses a non-null value, and plans a seam migration (its C-12) after B. Part B says a function that takes `p_version_scope` and uses the two period helpers needs no seam | D-35 decides: the two read functions take `p_version_scope jsonb DEFAULT NULL`, with the predicate block of `rag_table_lookup`, which part C copies anyway. The leg and the expansion pass the effective version scope from their first day, as the exact-id leg does. No `p_as_of`, no refusal, no seam migration, no seam plan. The read-functions plan tests both functions with a one-day range directly in SQL; the per-leg test of 09-22 lists `ref:0` | `[VERIFIED: supabase/migrations/0936_identifier_document_filter.sql:950-958]`: `p_version_scope jsonb DEFAULT NULL` is the fifth argument of `rag_table_lookup`. `[VERIFIED: 0936:1097-1100, 1112]`: `(d.is_current AND c.is_current) OR (v_widen AND NOT c.is_current AND NOT c.provisional AND public.rag_version_history_ok(c.document_id, p_tenant_key))` and `AND (NOT v_range OR public.rag_version_period_ok(c.document_id, p_tenant_key, v_range_from, v_range_to))`. `[VERIFIED: src/lib/rag/v2/stages/search.ts:1146-1151]`: the exact-id leg is called with `...versionScopeArg` |
| 3 | Three switch plans: C-02 edits `scripts/config-ui/index.html` and `rag-panels/*` and adds a rebuild mechanism `reindex_references`; B-1 edits `scripts/config-ui/*` for a third origin text; X1 uses generated rows only | D-42 decides: one plan, wave 1, five switches, generated rows, no file under `scripts/config-ui/`. Two consequences follow, rows 3a and 3b | `[VERIFIED: grep this session]`: `RAG_INJECTION_RULE_SET` appears in no file under `scripts/config-ui/` (the Phase 5.4 route), while `RAG_VERSION_SCOPE` appears in `scripts/config-ui/index.html` and `rag-panels/retrieval-tuning-switches.js` (the older hand-written route) |
| 3a | The rebuild mechanism of `RAG_REFERENCE_KEYS`: part C adds `reindex_references`; part X says a new mechanism is a contract in sixteen files, one of them a Config UI panel, and recommends `both` with a mechanism | No new mechanism in this run. `RAG_REFERENCE_KEYS` is classified `query` with no mechanism. Staleness of keys is tracked by the store's own stamp (`rag_reference_key_state`), which depends on tenant data the ingestion fingerprint does not see; the rebuild's dry-run report and the admin GET answer carry the stale count. Stated limit: the ingest-impact dialog does not count documents without keys. A mechanism can be added with the deferred management panel (D-30). See open question 4 | `[VERIFIED: scripts/config-ui/rag-panels/ingest-impact.js:353]`: `const INGEST_IMPACT_MECHANISMS = ['reparse', 'rechunk', 'relex', 'reembed', 'recaption', 'retranslate', 'reindex_tables', 'reindex_identifiers', 'recluster', 'rescan'];` with a label per mechanism in three languages (lines 42-44, 141-143, 256-258), so a new mechanism edits a file under `scripts/config-ui/`. `[VERIFIED: scripts/ci/check-settings-classification.mjs:12-13, 48-54]`: sides `'ingestion', 'query', 'both'`; "a query entry names no mechanism"; any other side needs one of the ten. Precedent `[VERIFIED: config/rag/settings-classification.json:140-141]`: `"name": "RAG_DOC_ATTRIBUTES", "side": "query"`. A listing of the files that name `reindex_identifiers` gives 16 outside `AGENTS.md` (this session) |
| 3b | The third origin text for `import` in the Versions and dates panel (part B, open question 7) | Not added in this run. An import-set origin shows no badge; it is not an error. The admin list API returns `import` once the application type learns it (09-18). Stated limit in the documentation; the text can come with the deferred panel | `[VERIFIED: scripts/config-ui/rag-panels/versions-dates.js:1464-1466]`: `if (row.origin === 'extracted') return ...; if (row.origin === 'admin') return ...; return null;` |
| 4 | Shared registration bodies. C redefines `rag_purge_store_inventory` (from 1021) and `rag_access_readiness` (from 0986) in two different plans and edits the sentinel test in two plans; B adds a reader that the sentinel must classify. Part X lets "each SQL plan" edit the sentinel | D-43 decides: one plan owns each body, and it can be the same wave-1 plan (09-07) for all three, with every function name of the phase listed in advance. The inventory gets the four new table rows; the readiness function gets `rag_reference_lookup`, `rag_reference_cited` and `rag_as_of_valid_chunks` in its optional list; the sentinel gets the three FILTERED names, the EXEMPT writer names and the derived table. No later plan edits any of the three | `[VERIFIED: tests/rag-db/access-catalog-sentinel.test.mts:18-19]`: "Lists hold function names; a name that is absent in a mode is skipped." (and `if (overloads.length === 0) continue;` at lines 480 and 513). `[VERIFIED: supabase/migrations/0986_tenant_doc_types_access.sql:137-143]`: a name with zero overloads adds `function_missing` only when it is in `v_required`, then `CONTINUE`. `[VERIFIED: tests/rag-db/purge-store-coverage.test.mts:61-64, 82]`: the test fails only for a found table that the inventory does not list. Newest bodies `[VERIFIED: listing this session]`: `rag_access_readiness` in 0933 and 0986; `rag_purge_store_inventory` in 0728, 0747 and 1021 |
| 5 | Contracts. C changes generated contract files in three plans (C-02, C-04, C-09); B wants "one contracts plan per capability, in sequence" | One contracts plan for the run, wave 1 (09-03): the three manifest fields, the snapshot field, `as_of` on the filter contract, the tenant reference file, the optional reference block of the eval trace. Regenerated once. A later contract change, if one turns out to be needed, must be the only regenerating plan of its wave | Part B, "Seams with C and with the shared plans"; part C, pitfall 11 |
| 5a | Found by the synthesis: the manifest schema is generated and strict, so once the contract has the three keys, a row that carries them is accepted and the values are dropped until a later plan reads the switch. Off would not equal today for such a row between wave 1 and wave 3 | 09-03 also adds an unconditional refusal in `parseManifestLine`: a row that carries any of the three keys gets `manifest_schema`, as today. 09-20 makes the refusal conditional on the switch. The defaults-equal probe of 09-04 holds such a row | `[CITED: part B, "Backfill manifest"]`: the generated schema is strict with exactly five keys (`src/lib/rag-eval/contracts.generated.ts:112-128`) and a failure is `manifest_schema` (`src/lib/rag/ingest/backfill/sources.ts:426-434`) |
| 6 | Fixture validity dates. Part B: the fixture-meta has no `effective_to`, so the harness must learn it. Part X: the isolated tenants carry both dates in `manifest.json` | Both are true of different loaders. The phase fixture is an isolated tenant (D-43), so the dates live in its `manifest.json`; `eval/harness/corpus.mts` is not changed. The loader writes them with origin `import` (prechunked mode) or sends them as ingest input (ingest mode), and only in runs whose configuration turns the import switch on | `[VERIFIED: eval/harness/corpus.mts:130, 153-172]`: fixture-meta keys `'filename', 'lineage', 'version', 'version_label', 'effective_from'`. `[VERIFIED: eval/fixtures/q62-compare-corpus/manifest.json:31-33]`: `"effective_dates": { "en/q62c-rules-tarn.v1.en.md": { "from": "2024-01-01", "to": "2024-12-31" }, ... }`. `[VERIFIED: eval/harness/q62-fixtures.mts:251-255]`: written through `rag_set_document_effective_dates(..., 'extracted', NULL, NULL)` |
| 6a | Found by the synthesis: part X registers a control reading of the point-in-time items with the switches off, but with `RAG_AS_OF_FILTER` off the key is unrecognised and the request is refused | The fixture harness strips `as_of` from an item's filters in a run whose configuration leaves the filter off, and the run record counts the stripped items. The control reading is then "what today returns for the question" | `[CITED: part B, "5. Request plumbing"]`: the body key is accepted only while the switch is effective; off gives today's unrecognised-key answer |
| 7 | Gate tooling and thresholds. B: one `phase_compare` spec, Recall@10 and `version@1` at 1.0. C: a gates file, every item in the first 10, a floor for `ref_exact@1` that depends on a weight. X: two files, 95% at rank 5, first for 95% | Two committed files as part X proposes (main set through `rag_eval.phase_compare`, fixture set through `rag_eval.phase9_gate`). One threshold scheme: structural rules are absolute (zero wrong-version candidates, retrieved blocks unchanged, refusals unchanged, leg list correct); rank rules are at least 95% at rank 10; `ref_exact@1` at least 95% under the registered reference configuration with list weight 2. Wording in "Proposed content of 09-GATES.md" | Part X, "P-5", "P-6"; part B, "GB-3", "GB-4"; part C, "Pre-registered gates for C". The weight argument is open question 1 |
| 8 | Resolve timeout. Part C, open question 2, weighs "degraded" against "unresolved, status ok" | D-40 decides: unresolved, recorded on the trace, result degraded | D-40 |
| 9 | Where "resolved" is decided. Part C says the state digest must come from what the leg returns to this caller, yet places the lookup call in the search group, after the cache key is built | The lookup call runs inside `reference_resolve`, before `semantic_cache`; the search-group stage `reference_lookup` builds list `ref:0` from the rows it already has and makes no second call. The resolve plan (09-13) therefore depends on the read-functions migration (09-10) and owns the lookup client. See open question 2 | Part C, finding 5 (recommendation, point c) and finding 11 |
| 10 | External backends. C adds a capability `referenceKeys`; B needs no adapter or registry change | Both stand. Only 09-15 edits `src/lib/rag/backend/registry.ts`; `src/lib/rag/backend/types.ts` is edited by 09-19 (the filter field) and later by 09-15 (the capability), in different waves | Part C, finding 9; part B, "Around the search" |
| 11 | Readings. C-01, B-10 and X3 are three plans with three caps | D-45 decides: one plan (09-25), one scripts directory, one helper, one spend counter. The cap of USD 2.00 (D-44) covers every paid call of the plan, the fallbacks included | D-44, D-45; part X, "M-6" |
| 12 | Documentation. C-13, B-11 and X8 each edit `AGENTS.md` and `README_RAG_PIPELINE.md` | One documentation and hand-off plan (09-32), a justified merge of D-33: both capabilities end within two waves of each other, edit the same two files and the same doc test, CAP-08's `as_of` wording needs B, the correction of D-46 is one sentence of the same section, and the hand-off note needs the gate record. The generated switch tables of the README are regenerated by 09-02, not here | Part X, pitfall 8; `tests/rag/agents-guide.test.ts` |
| 13 | Live verification. C-14, three checkpoints of B, X9 | One checkpoint plan (09-33) with ordered owner steps, each with its estimate | D-32; part X, "C-4" |
| 14 | Order on shared v2 files. D-10 puts C before B; B's request plan and C's resolve plan both edit `pipeline.ts` and `stages/query.ts` | B's request plan (09-19) is in wave 2 because it needs only the switches and the contracts; C's resolve plan (09-13) cannot start before wave 3 for its own reasons. C never waits for B: if 09-19 slips, 09-13 and 09-15 run without it and 09-19 rebases after 09-15. On `stages/search.ts` C is first (09-15, then 09-22, then 09-24) | Plan table below |
| 15 | The executor brief's standing note says every new privileged function gets an entry in migration 0410; part C says the new functions need none | Every new function of C and the as-of check are SECURITY INVOKER and carry their own REVOKE and GRANT, as 1027 and 0860 do; 0410 gains no row. B's redefined setter keeps its signature, so its existing 0410 entry holds. Each SQL plan says so in its text | `[CITED: part C, finding 7]` (0410 is the lock for SECURITY DEFINER functions); `[CITED: part B, "The setter"]` (0410:209-211) |
| 16 | Who writes `checks/phase9_checks.py` (part X, open question 5) | D-45 decides: this planning run, with `09-GATES.md` | D-45 |
| 17 | Fixture items in the main golden file or their own (C, B and X each raise it) | D-43 decides: their own. 09-05 proves in wave 1, before any item is written, that a custom `--golden` run loads the isolated tenant in both modes (assumption A4 of part X) | D-43 |

## Project Constraints (from CLAUDE.md, AGENTS.md and .claude/CLAUDE.md)

These bind every plan with the authority of a locked decision.

- **Config sync:** a new variable goes into `.env.local`, `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js`, the Config UI, `scripts/rag/env-manifest.json` and `config/rag/settings-classification.json`; `node scripts/check-config.mjs` and `node scripts/ci/check-settings-classification.mjs` pass.
- **Behaviour to preserve** (`AGENTS.md` section 14): strict "information not available", webSearch with Exa, `source_images`, the `{{context}}` placeholder of `RAG_SYSTEM_PROMPT`, voice and embedded chat.
- **Tenant safety:** both deployment modes; RLS and tenant isolation never weaker; every `rag_*` function service_role only; external vector stores always filter by tenant.
- **Reversible and proven:** every new component has a switch and off returns today's behaviour; every phase is compared with the baseline, and a layer that gets clearly worse means the phase is not done.
- **Contracts:** structured formats are Pydantic v2 models in the sidecar; the Zod schemas are generated (`npm run gen:schemas`) and CI checks both sides. App code stays on `zod/v3` (`node scripts/ci/check-zod-isolation.mjs`).
- **Retrieval boundary:** all knowledge-base retrieval goes through `@/lib/rag`; `node scripts/ci/check-rag-boundary.mjs` fails otherwise; `rag_term_*` only inside `src/lib/rag/terminology/`. Language codes and per-language literals live in the registry (`node scripts/ci/check-language-literals.mjs`).
- **Stage order:** the terminology slot of `src/lib/rag/v2/stages/query.ts` stays; prompt assembly keeps the question last.
- **Migrations:** idempotent, not folded into the setup files, each with its re-run rule. A whole-version writer keeps `SET statement_timeout = '60s'` (1031, 1032). No index on `document_chunks` may name `is_current` or `status` (1033). `hybrid_search_chunks` and `rag_bm25_search_chunks` keep filter parity (`tests/rag-db/bm25-filter-parity.test.mts`); this run redefines neither.
- **API and logs:** inputs validated with `zod/v3`, structured JSON errors; log lines carry a bracketed prefix with ids, counts and codes only; no secret, phone number or customer data in tests or docs.
- **Quality checklist:** `npx next typegen && npx tsc --noEmit -p tsconfig.json` with zero errors; lint and the relevant scripts before hand-off; comments minimal; documentation only by explicit request (D-33 is that request).
- **UI work** under `scripts/config-ui/`, `src/components/` or `src/app/` follows the frontend design pipeline; this run touches no such file (D-42), so the frontend gate reads SKIP. A plan that must touch one carries a `## Design skills` section and runs the gate.
- **GSD workflow:** file changes only through a GSD command; executors work under `briefs/executor-brief.md` of `origin/ops/orchestrator-briefs` (the list every plan must state is in part X, "C-2. What the executor rules require of every plan"). The brief names another trunk and `.planning/phases/`; this phase's base is `main` and its plans live under `.planning/proposed/v6.0-domain-sites/phases/09-structure-time-reference-capabilities/`, so the assignment text must say so.

## Recommended plan list (one list for the whole run)

Numbered from `09-02`. Within the list the order is shared scaffolding, then C, then B, then A and the readings, then the proof, the documentation and the owner checkpoint. Waves follow dependencies and file ownership: no two plans of one wave own the same file. "Auto" is `autonomous`. Each plan is sized for one executor session (two or three tasks); the two widest are named below the table.

| Plan | Title | Wave | depends_on | Requirements | Owned files | Auto |
|------|-------|------|------------|--------------|-------------|------|
| 09-02 | Switches of the run, inert (D-42): `RAG_REFERENCE_KEYS`, `RAG_REFERENCE_EXPANSION`, `RAG_AS_OF_FILTER`, the as-of proposal switch, the import-validity switch; typed readers, one `[RAG Config]` warning per unmet need, hash keys only at a non-default value, the three stage names, the run-config table, the eval pins | 1 | none | CAP-04 to CAP-10 | `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js`, `scripts/rag/env-manifest.json`, `config/rag/settings-classification.json`, `eval/config/rag-eval-env.json`, `src/lib/rag/config-gate/rag-affecting.generated.json`, the generated region of `README_RAG_PIPELINE.md`, `src/lib/rag/config.ts`, `src/lib/rag/deps.ts`, `src/lib/rag/types.ts`, `src/lib/rag/ingest/config.ts`, `src/lib/rag/ingest/deps.ts`, `src/lib/rag/v2/tuning-params.ts`, `src/lib/rag/v2/config-hash.ts`, `eval/harness/run-config.mts`, `tests/rag-e2e/defaults-equal-phase54.test.mts` (the `LATER_PIN_ADDITIONS` map), `tests/rag/query/stage-names.test.ts`, `tests/rag/config.test.ts`, new `tests/ui/config-phase9-switches.test.ts`, `tests/eval-phase9-run-configs.test.ts`, `tests/rag/v2/config-hash-phase9.test.ts` | yes |
| 09-03 | Contracts of the run: three optional fields and an order rule on `BackfillManifestEntry`; the validity field of `JobSettingsSnapshot` (omitted at its default); `as_of` on `RetrievalFilters` (refused together with `versions`); the tenant reference file; the optional reference block of the eval trace; regenerated once. Also the unconditional refusal of a manifest row that carries one of the three keys (conflict 5a) | 1 | none | CAP-04, CAP-05, CAP-06, CAP-08 | `rag-sidecar/src/rag_sidecar/contracts/parse_eval.py`, `queue.py`, `retrieval.py`, `eval_run.py`, `samples.py`, one new contract module, `rag-sidecar/schemas/*`, `src/lib/rag-eval/contracts.generated.ts`, `tests/fixtures/contracts/samples.json`, the sidecar contract tests, `src/lib/rag/ingest/backfill/sources.ts` | yes |
| 09-04 | Off reference: the defaults-equal probe, its reference recorded at the base commit in a detached worktree, the test | 1 | none | CAP-10 | `tests/rag-e2e/phase9-defaults-probe.mts`, `tests/rag-e2e/defaults-equal-phase9.reference.json`, `tests/rag-e2e/defaults-equal-phase9.test.mts` | yes |
| 09-05 | Fixture tenant wiring and tracer: the fifth isolated tenant in both fixture modes with a stub corpus and a one-item golden file; a tracer run with `--golden`; parity of the main set. Stop `plan 09-05 stopped: custom golden does not load the isolated tenant` if assumption A4 of part X fails | 1 | none | CAP-10 | `eval/harness/cap-fixtures.mts`, `eval/harness/run-eval.mts`, stub files under `eval/fixtures/cap-corpus/` and `eval/fixtures/cap/`, `tests/eval-cap-routing.test.ts`, `tests/rag-db/cap-fixture-tenant.test.mts` | yes |
| 09-06 | Migration "reference tenant data": `rag_reference_rule_sets`, `rag_reference_aliases`, admin functions with `p_actor`, the pipeline read, the tenant-data delete | 1 | none | CAP-06 | one migration (candidate 1035), `tests/rag-db/reference-rules.test.mts`, `tests/rag-db/reference-aliases.test.mts` | yes |
| 09-07 | Migration "reference key store and phase registration": `rag_reference_keys`, `rag_reference_key_state`, `rag_write_reference_keys`, the state read; the inventory rows of all four tables; the three reader names in the readiness function; every function name of the phase in the sentinel (conflict 4) | 1 | none | CAP-07, CAP-10 | one migration (candidate 1036), `tests/rag-db/reference-keys-writer.test.mts`, `tests/rag-db/phase9-purge.test.mts`, `tests/rag-db/access-catalog-sentinel.test.mts`, `tests/rag-db/access-readiness.test.mts`, `tests/rag-db/access-migrations-apply.test.mts`, `scripts/ci/check-rag-boundary.mjs` | yes |
| 09-08 | Reference rules core: template grammar, marker and document-key normalization, save-time validation on the 04.2-14 validator and probe, worker matching with named-group captures, a query lane and an abortable queue; the numbers file | 1 | none | CAP-06 | `src/lib/rag/references/{rules,validate,match}.ts`, `src/lib/rag/identifiers/probe-worker.ts`, `config/rag/reference-keys.json` and its loader, `scripts/ci/identifier-domain-words.json` (scan list), `tests/rag/references/{rules,validate,worker-captures}.test.ts` | yes |
| 09-09 | Reference service, rule-set loader, admin routes (`reference-rules`, `reference-rules/test`, `reference-aliases`; 404 while the switch is off), the terminology alias map | 2 | 09-02, 09-03, 09-06, 09-08 | CAP-06 | `src/lib/rag/references/{service,load}.ts`, `src/app/api/rag/admin/reference-rules/route.ts`, `src/app/api/rag/admin/reference-rules/test/route.ts`, `src/app/api/rag/admin/reference-aliases/route.ts`, `src/lib/rag/terminology/aliases.ts`, `src/lib/rag/index.ts`, `tests/rag/references/{routes,load,aliases}.test.ts` | yes |
| 09-10 | Migration "reference read functions": `rag_reference_lookup`, `rag_reference_cited`, one overload each, the access guard, `p_version_scope`; tests with the current version, a one-day range, an active non-legacy profile, access groups | 2 | 09-06, 09-07 | CAP-08, CAP-09 | one migration (candidate 1038), `tests/rag-db/reference-lookup.test.mts`, `tests/rag-db/reference-cited.test.mts` | yes |
| 09-11 | `npm run rag:references -- import|export` (report first, exit codes of `rag:rules`) | 3 | 09-03, 09-09 | CAP-06 | `src/lib/rag/references/{transfer,cli}.ts`, `package.json`, `tests/rag/references/transfer.test.ts` | yes |
| 09-12 | Key builder and ingest-time indexer | 3 | 09-02, 09-07, 09-08, 09-09 | CAP-07 | `src/lib/rag/references/build.ts`, `src/lib/rag/ingest/write-indexers.ts`, `src/lib/rag/ingest/stages/embed-write.ts`, `src/lib/rag/ingest/writer.ts`, `tests/rag/references/build.test.ts`, `tests/rag-e2e/reference-keys-ingest.test.mts` | yes |
| 09-13 | Resolve stage, lookup client, hash block, result summary; the "unresolved changes nothing" proof | 3 | 09-02, 09-08, 09-09, 09-10 | CAP-08 | `src/lib/rag/references/{resolve,lookup}.ts`, `src/lib/rag/v2/stages/query.ts`, `src/lib/rag/v2/config-hash.ts`, `src/lib/rag/v2/result.ts`, `src/lib/rag/v2/pipeline.ts`, `tests/rag/references/resolve.test.ts`, `tests/rag/v2/params-hash.test.ts`, `tests/rag-e2e/reference-unresolved.test.mts` | yes |
| 09-14 | `npm run rag:reference-keys -- rebuild` (report first, resume, second run does nothing, no parser or embedding call) | 4 | 09-11, 09-12 | CAP-07 | `src/lib/rag/references/{rebuild,rebuild-cli}.ts`, `package.json`, `tests/rag-db/reference-rebuild.test.mts` | yes |
| 09-15 | Exact reference leg: list `ref:0`, null similarity on leg-only hits, the reserve, the stand-down rule, backend routing, the eval trace block; chat, embed and eval only (D-41) | 4 | 09-10, 09-13 | CAP-08 | `src/lib/rag/v2/stages/search.ts`, `src/lib/rag/v2/pipeline.ts`, `src/lib/rag/backend/registry.ts`, `src/lib/rag/backend/types.ts`, `src/app/api/internal/rag/run/route.ts`, `tests/rag/v2/reference-leg.test.ts`, `tests/rag/backend/registry.test.ts` | yes |
| 09-16 | One-hop expansion: `reference_expand`, second budget pass, marked blocks, the registry notice, exclusion from `candidates` and from the survivor count. The orchestrator may hold this plan back without touching the others | 5 | 09-02, 09-10, 09-12, 09-15 | CAP-09 | `src/lib/rag/references/expand.ts`, `src/lib/rag/v2/stages/context.ts`, `src/lib/rag/context/assemble.ts`, `src/lib/rag/types.ts`, `config/rag/language-packs.json`, `rag-sidecar/config/rag/language-packs.json`, the text reader under `src/lib/rag/lang/`, `tests/rag/v2/reference-expand.test.ts` | yes |
| 09-17 | Migration "import origin for effective dates": the origin check accepts `import`; `rag_set_document_effective_dates` and `rag_propose_document_effective_dates` rebuilt on their 0807 bodies | 1 | none | CAP-04 | one migration (candidate 1037), `tests/rag-db/effective-dates-import.test.mts`, `tests/rag-db/large-version-writer-timeout.test.mts` | yes |
| 09-18 | Import validity through ingestion: the validation module, the `IngestInput` field, the write when the version row begins (inline and progressive), the queued-input record, the `extract` skip, the application origin type | 2 | 09-02, 09-03, 09-17 | CAP-04 | a new module under `src/lib/rag/ingest/versions/`, `src/lib/rag/ingest/versions/effective-dates.ts`, `src/lib/rag/ingest/stages/dedup.ts`, `stages/extract.ts`, `callbacks/advance.ts`, `queued-context.ts`, `enqueue.ts`, `src/lib/rag/ingest/types.ts`, `tests/rag/ingest/import-validity.test.ts`, `tests/rag-e2e/import-validity.test.mts` | yes |
| 09-19 | The `as_of` request: the body key known only while the switch is effective (`asOf` in the body, `as_of` in the contract, D-36), date rules, refusal together with `versions`, the effective-scope helper, `effectiveOn = D`, the eval run mapping, the chat route condition | 2 | 09-02, 09-03 | CAP-05 | `src/lib/rag/query/filters.ts`, `src/lib/rag/backend/types.ts`, `src/lib/rag/types.ts`, `src/app/api/chat/route.ts`, `src/app/api/embed/chat/route.ts`, `src/app/api/internal/rag/run/route.ts`, `src/lib/rag/v2/pipeline.ts`, `src/lib/rag/v2/stages/query.ts`, `tests/rag/query/filters-as-of.test.ts` | yes |
| 09-20 | Backfill manifest validity: the refusal becomes conditional on the switch, per-row snapshot values, dry-run counts (rows with validity, overlapping periods), the ingestion trace field | 3 | 09-18 | CAP-04 | `src/lib/rag/ingest/backfill/sources.ts`, `backfill/run.ts`, `routing/settings-snapshot.ts`, `wire-defaults.ts`, `tests/rag/ingest/backfill-validity.test.ts` | yes |
| 09-21 | Upload routes: the three form fields, off not read, on validated, an admin of the tenant only (D-38), refused on the legacy pipeline | 3 | 09-18 | CAP-04 | `src/app/api/upload/route.ts`, `src/app/api/process-document/route.ts`, `tests/rag/routes/upload-validity.test.ts` | yes |
| 09-22 | `as_of` on every leg: migration "as-of check for candidate chunks" (`rag_as_of_valid_chunks`), the scope on the binding legs, the date on the translation legs, the check in place of the source recheck, trace codes, the per-leg purity test (it lists `ref:0`) | 5 | 09-15, 09-19 | CAP-05, CAP-10 | one migration (candidate 1039), `src/lib/rag/v2/stages/search.ts`, `src/lib/rag/v2/stages/binding-legs.ts`, a new client beside `src/lib/rag/retrieval/source-recheck.ts`, `tests/rag-db/as-of-legs.test.mts`, `tests/rag/v2/search-as-of.test.ts`, `tests/rag-db/embed-version-scope.test.mts` | yes |
| 09-23 | Validity for stored versions (D-38): a report-first command keyed by source key and version; without `--apply` it stops after the report (exit 2) | 5 | 09-14, 09-17, 09-18 | CAP-04 | a new CLI beside `src/lib/rag/ingest/attributes/`, `package.json`, its tests | yes (its live run is a step of 09-33) |
| 09-24 | Proposal of `as_of` from one explicit date in the question (own switch, D-37): the caller's filter wins, one retry without it when the restricted search is empty, trace code, nothing for voice or with the layer off | 6 | 09-22 | CAP-05 | `src/lib/rag/query/run-layer.ts`, `src/lib/rag/query/plan.ts`, `src/lib/rag/v2/stages/search.ts`, `tests/rag/query/as-of-proposal.test.ts` | yes |
| 09-25 | Real-data readings of A, B and C (D-45): setup and hash checks, the free readings, the paid simulation of A under one cap, a closing checkpoint | 1 | `09-GATES.md` and `checks/phase9_checks.py` pushed (planning artefacts) | CAP-01, CAP-02, CAP-03 (measurement); CAP-05, CAP-08 (evidence) | `eval/reports/phase-09-live/measurements.md`, `eval/reports/phase-09-live/prices-09-25.md`, `eval/reports/phase-09-live/operations.md`; scripts on `ops/orchestrator-briefs` under `eval-legal/phase-09/` | no: tasks 1 to 3 need no owner; the closing task is a checkpoint (see "Owner checkpoints") |
| 09-26 | Gate registration files and gate module: the comparison spec for the main set, the gates file and `rag_eval.phase9_gate` for the fixture set, the run configs, report-only latency budgets for the new stages | 2 | 09-02 | CAP-10 | `eval/config/phase9-comparison.json`, `eval/config/phase9-gates.json`, `eval/src/rag_eval/phase9_gate.py`, `eval/tests/test_phase9_gate.py`, `eval/config/runs/cap-*.json`, `eval/config/latency-budgets.json` | yes |
| 09-27 | Fixture corpus and tenant data: per language one document in three versions of one lineage and two single-version documents with cross-references; `manifest.json` with validity, the rule set, aliases and the per-version quotes | 2 | 09-03, 09-05 | CAP-10 | `eval/fixtures/cap-corpus/{en,it,zh}/*.md`, `eval/fixtures/cap-corpus/manifest.json` | yes |
| 09-28 | Fixture golden items in their own golden file, with manifest and split | 3 | 09-03, 09-27 | CAP-10 | `eval/fixtures/cap/golden.jsonl`, `eval/fixtures/cap/golden.manifest.json`, `eval/fixtures/cap/split-manifest.json` | yes |
| 09-29 | Fixture seeding in both modes: tenant data through the phase's writers, validity as ingest input, keys through the builder; only in runs whose configuration turns the switch on; `as_of` stripped from items in runs that leave the filter off (conflict 6a) | 4 | 09-05, 09-09, 09-12, 09-17, 09-18, 09-27 | CAP-10 | `eval/harness/cap-fixtures.mts`, `eval/harness/run-eval.mts`, `eval/harness/pglite-supabase.mts`, `tests/eval-cap-seeding.test.ts` | yes |
| 09-30 | Isolation, access and purge sweep: the two-tenant test in both modes, the canary rows and the two-tenant matrix rows for the leg, the expansion and the as-of path | 6 | 09-15, 09-16, 09-22 | CAP-10 | `tests/rag-db/phase9-two-tenant.test.mts`, `tests/rag-db/access-canary-matrix.test.mts`, `tests/rag-db/v2-two-tenant-matrix.test.mts` | yes |
| 09-31 | Proof run and record: the comparison on the main set and the gate runs on the fixture set, both fixture modes | 7 | 09-04, 09-14, 09-24, 09-26, 09-28, 09-29, 09-30 | CAP-10 | `eval/reports/phase-09/` | yes |
| 09-32 | Documentation and hand-off (D-33 merged, D-46, D-16): `AGENTS.md` section 6, the prose of `README_RAG_PIPELINE.md`, the hand-off note for Phase 10 arm 7 | 8 | 09-31 | CAP-04 to CAP-10 | `AGENTS.md`, `README_RAG_PIPELINE.md`, `tests/rag/agents-guide.test.ts`, a hand-off note in the phase directory | yes |
| 09-33 | Live verification on the legal pre-launch project (D-32) | after the merge | 09-32 | CAP-04 to CAP-09 | `eval/reports/phase-09-live/live-verification.md`, `eval/reports/phase-09-live/operations.md` | no: every task is `checkpoint:human-action` |

**Waves in short.** 1: 09-02, 09-03, 09-04, 09-05, 09-06, 09-07, 09-08, 09-17, 09-25. 2: 09-09, 09-10, 09-18, 09-19, 09-26, 09-27. 3: 09-11, 09-12, 09-13, 09-20, 09-21, 09-28. 4: 09-14, 09-15, 09-29. 5: 09-16, 09-22, 09-23. 6: 09-24, 09-30. 7: 09-31. 8: 09-32. Then 09-33.

**Declared, not planned (D-14).** The build of capability A: CAP-01 (inline units and `RAG_UNIT_LOCATORS`), CAP-02 (units held by a chunk, unit citations), CAP-03 (the repeated lead-in). It waits for the line `A: confirmed` of rule G9A-6 in `eval/reports/phase-09-live/measurements.md`; a later planning run writes its plans. `RAG_UNIT_LOCATORS` is not added by 09-02. Also not planned: CAP-11, CAP-12, the capability arms on the legal site (D-16, D-18).

**Widest plans.** 09-02 touches about twenty files, most of them one-line edits and two of them generated; the precedent is plan 05.4-05, and because it changes `src/lib/env.ts` it runs the full vitest suite. 09-07 is the heaviest SQL plan (two tables, a writer, two bodies copied from 1021 and 0986, five test files); if the planner splits it, the registration bodies stay together in one of the halves.

**How the parts' plans map.** C-01, B-10 and X3 are 09-25. C-02, B-1 and X1 are 09-02. C-03 is 09-06 and 09-07. C-04 is 09-08, and its contract goes to 09-03. C-05 is 09-09 and 09-11. C-06 is 09-12 and 09-14. C-07 is 09-10, and its registration goes to 09-07. C-08 is 09-13. C-09 is 09-15, and its matrix rows go to 09-30. C-10 is 09-16. C-11, B-9 and X4 to X6 are 09-05 and 09-26 to 09-29. C-12 is dropped (conflict 2). B-2 is 09-03. B-3 is 09-17. B-4 is 09-18 and 09-20. B-5 is 09-21. B-6 is 09-19. B-7 is 09-22. B-8 is 09-24. B-12 is 09-23. X2 is 09-04. X7 is 09-30. X8 is 09-31 and 09-32. C-13 and B-11 are 09-32. C-14, the checkpoints of B and X9 are 09-33.

### Hot files and their sequence

| File | Plans, in order | Rule |
|------|-----------------|------|
| The config sync set (`src/lib/env.ts`, `scripts/init-env.js`, `scripts/config-server.js`, the manifest, the classification, the eval pin, the generated JSON, `src/lib/rag/config.ts`, `deps.ts`, `eval/harness/run-config.mts`, the `LATER_PIN_ADDITIONS` map) | 09-02 only | Every later plan reads a typed config field |
| Generated contracts (`rag-sidecar/schemas/*`, `src/lib/rag-eval/contracts.generated.ts`, `tests/fixtures/contracts/samples.json`) | 09-03 only | Regenerate, never hand-merge |
| `tests/rag-db/access-catalog-sentinel.test.mts`, `rag_access_readiness`, `rag_purge_store_inventory` | 09-07 only | Names fixed at planning time (conflict 4) |
| `src/lib/rag/v2/pipeline.ts` | 09-19 (wave 2), 09-13 (3), 09-15 (4) | C does not depend on 09-19 (conflict 14) |
| `src/lib/rag/v2/stages/query.ts` | 09-19 (2), 09-13 (3) | The terminology slot stays |
| `src/lib/rag/v2/stages/search.ts` | 09-15 (4), 09-22 (5), 09-24 (6) | C first |
| `src/lib/rag/v2/config-hash.ts` | 09-02 (1), 09-13 (3) | Switch keys, then the per-request reference block |
| `src/lib/rag/backend/types.ts` | 09-19 (2), 09-15 (4) | |
| `src/lib/rag/types.ts` | 09-02 (1), 09-19 (2), 09-16 (5) | |
| `src/app/api/internal/rag/run/route.ts` | 09-19 (2), 09-15 (4) | |
| `src/lib/rag/ingest/backfill/sources.ts` | 09-03 (1), 09-20 (3) | Unconditional refusal, then conditional |
| `package.json` | 09-11 (3), 09-14 (4), 09-23 (5) | One script line each, added with its file |
| `eval/harness/run-eval.mts`, `eval/harness/cap-fixtures.mts` | 09-05 (1), 09-29 (4) | B and C pass their harness needs as items of 09-29 |
| `eval/fixtures/cap-corpus/`, `eval/fixtures/cap/` | 09-05 (1, stubs), 09-27 (2), 09-28 (3) | |
| `tests/rag-db/access-canary-matrix.test.mts`, `tests/rag-db/v2-two-tenant-matrix.test.mts` | 09-30 only | The leg, expansion and as-of rows land together |
| `README_RAG_PIPELINE.md` | 09-02 (generated tables), 09-32 (prose) | |
| `AGENTS.md` | 09-32 only | `[ASSUMED]` that `tests/rag/agents-guide.test.ts` does not require a line for a switch that `src/lib/env.ts` gains in 09-02; if it does, 09-02 adds the default lines and 09-32 the prose |
| `eval/reports/phase-09-live/operations.md` | 09-25 (1), 09-33 (last) | |

### Owner checkpoints and paid steps

| Where | Step | Who starts it | Written estimate (upper bound) | Price source |
|-------|------|---------------|-------------------------------|--------------|
| 09-25, task 1 | Scratch install of three pinned packages outside the repository (Package Legitimacy Audit: all three flagged) | `checkpoint:human-verify`; the orchestrator may answer it in advance (open question 12) | USD 0 | — |
| 09-25, task 3 | The paid part of the readings: the lead-in simulation of A, and, only if the cached files of plan 10-07 are missing, the arm-0 vectors of superseded chunks and of the questions | The session, automatically (D-21 exception, D-44): it changes no site, database or bucket | One hard cap of USD 2.00 for every paid call of the plan, counted before each call. Bounds inside it: simulation at most USD 1.41 (70.6 M tokens if every exported chunk were a later piece with a full lead-in); fallback vectors at most USD 0.03 (1,257,369 tokens). The estimate line is the exact local token count times the day's price times 1.05; an estimate of USD 2.00 or more starts nothing and reads `waiting for the owner: A simulation above the cap`. The step is never split | `eval/reports/phase-10-live/prices-10-07.md`, line E-02: USD 0.00000002 a token of `openai/text-embedding-3-small` `[CITED: part X, "M-4"; part B, "Cost"]`; read again on the vendor page on the day and written to `prices-09-25.md` before the first call |
| 09-25, task 3 | The same step when the session's proxy does not hold the embedding key, or the egress decision does not cover the use | The owner (D-45): the task ends `waiting for the owner: embedding access` | As above | As above |
| 09-25, task 4 | Upload of the result files to the private bucket | The owner's `go` (D-44); without it the record reads `upload: not made (no owner go)` with the table of container-only files | No metered spend; the file sizes are listed in the checkpoint | D-21 ("any write to a hosted database or bucket") |
| 09-33, step 1 | Apply list on the legal pre-launch database, after the target check and a backup note: the trunk migrations it lacks (a free read decides which of 1027 to 1033), then the five migrations of the phase in number order; one re-apply to prove idempotence; then the catalog check of grants and search paths by read queries | The owner | USD 0 metered. New tables take no lock on existing rows beyond the foreign-key reference; the origin constraint validates `documents` (699 version rows) under a short exclusive lock; function definitions are instant. The trunk migrations it lacks carry their own guidance (1033 is not this phase's) | Row counts `[CITED: part B, checkpoint CP-B1, from eval/reports/phase-10-live/baseline-eval.md:27]`; method `[CITED: part X, "C-4"]` |
| 09-33, step 2 | Import of the tenant reference file (rule set and aliases) as a write run: report, `go <write id>`, write | The owner | USD 0 metered; at most one rule set and the alias rows the dry run counts (the private seed has 677 rows before its joined spellings are split) | `09-CONTEXT.md`, Specifics |
| 09-33, step 3 | Key rebuild with `--apply` after its dry-run report | The owner | USD 0 metered: no parser, no embedding, no chunk row written. At most 64 held and 32 cited key rows a chunk over 62,797 chunks; time bounded by the worker deadline, about 35 minutes if every one of the 699 versions used its full 3 s `[ASSUMED: derived from the default deadline of the line-pattern worker]` | Part C, findings 2 and 4; `09-CONTEXT.md`, Specifics |
| 09-33, step 4 | Sidecar image with the new contract, deployed before the import switch is used anywhere | The owner | USD 0 metered; one image build and deploy | Part B, pitfall 10 |
| 09-33, step 5 | Validity on the 699 stored versions with the command of 09-23 and `--apply`, after its dry-run report; or the owner's decision to ingest afresh instead | The owner | Command: USD 0 paid, about 15 minutes of database time; the largest version (3,284 chunks) takes about 49 s of the 60 s limit when its rows are not updated in place, so a larger version written before 1033 can time out and then waits for the row move of the owner desk `[ASSUMED: part B, assumption A7]`. Fresh ingest instead: about USD 0.23 for 11,377,045 current tokens, about USD 0.31 for all 15,682,333 | `supabase/migrations/1033_publish_hot_flip.sql:8-9`; `baseline-eval.md:25-28`; `prices-10-07.md:15` `[CITED: part B, checkpoint CP-B3]` |

No step of this run sets a value on the deployed site: turning a switch on there belongs to the capability arms of Phase 10 (D-16). The commands of steps 2, 3 and 5 read their switches from the operator's own environment.

## Migrations by role

Numbers start at 1035 and are decided by each executor's scan of every origin branch, with a placeholder pushed at once (D-23). A placeholder must be valid SQL, because the test databases apply every file of the directory in name order `[CITED: part C, finding 7]`. Three executors pick numbers in wave 1, so the candidates below are only an order.

| Order | Role | Candidate | Plan | Contents | Redefines | Re-run rule the file states |
|-------|------|-----------|------|----------|-----------|------------------------------|
| 1 | Reference tenant data | 1035 | 09-06 | `rag_reference_rule_sets`, `rag_reference_aliases` (RLS on, no policy, service role only, the tenant guard trigger); admin functions with `p_actor`; the pipeline read; the tenant-data delete. Every function SECURITY INVOKER with its own REVOKE and GRANT | nothing | none |
| 2 | Reference key store and phase registration | 1036 | 09-07 | `rag_reference_keys` (cascading foreign key to `document_chunks`), `rag_reference_key_state` (cascading foreign key to `documents`), `rag_write_reference_keys`, the state read | `rag_purge_store_inventory` from its 1021 body (four rows: the two key tables as `cascade`, the two tenant-data tables as `exempt`); `rag_access_readiness` from its 0986 body (three names added to the optional list) | After re-running 0728, 0747 or 1021, re-run this file. After re-running 0933, 0981 or 0986, re-run this file |
| 3 | Import origin for effective dates | 1037 | 09-17 | The check `documents_effective_dates_origin_values` accepts `import` | `rag_set_document_effective_dates` and `rag_propose_document_effective_dates` from their 0807 bodies, signatures unchanged (no 0410 edit); the service path accepts `import`; an `extracted` write or proposal is kept out by `admin` and by `import`; an admin write replaces an import; the setter's definition carries `SET statement_timeout = '60s'` | After re-running 0807, re-run this file. A re-run of 0801 keeps the widened check (0801 adds the constraint only when no constraint of that name exists). The documentation plan adds this file to the list of the 1031 rule |
| 4 | Reference read functions | 1038 | 09-10 | `rag_reference_lookup`, `rag_reference_cited`: one overload each, `p_version_scope`, `p_access_keys`, `p_access_all`, the access guard, the predicate block of `rag_table_lookup` | nothing | none; it needs files 1 and 2 applied first |
| 5 | As-of check for candidate chunks | 1039 | 09-22 | `rag_as_of_valid_chunks(p_tenant_key, p_chunk_ids, p_as_of, p_access_keys, p_access_all)`, at most 500 ids, built on `rag_version_history_ok` and `rag_version_period_ok` | nothing | none |

No migration of the run adds a column or an index to `documents` or `document_chunks`, redefines a search function, a chunk writer or a 1031, 1032 or 1033 object, or needs a 0410 row. "No new column holds a value" is therefore proven as "the four new tables hold no row and no document has origin `import` after an all-off ingest".

## Proposed content of 09-GATES.md

This is the complete outline with final wording, merged from part C ("Pre-registered gates for C"), part B ("Proposed wording for 09-GATES.md") and part X ("Proposed text for `09-GATES.md`"). The planning run writes the file from it and pushes it with the plans (D-20). Rule ids are one scheme; the ids of the parts are named in brackets so that nothing is lost. Nothing below was chosen with a Phase 9 result in view; none exists.

### 0. Header and the convention "What was registered when"

- Status line, the branch, and the sentence that the file is registered before any run of the phase.
- **What was registered when:** one dated entry per registration or revision, each with the branch and commit, the state at that moment (the first entry reads "before any run existed"), what was restated, and what changed in substance, stated exactly. Closing rule, verbatim from the Phase 10 file: "A rule that turns out wrong is changed by a new commit made before the affected run, with the reason; never after a result." An amendment made while some results exist is written in full: the state when it was made, the reason, what moved, what did not move, what it costs in meaning. `[CITED: part X, "C-3"]`
- Known amendment in advance: if the orchestrator holds back plan 09-16 (expansion), rule G9-C-5 and its items are removed by a dated entry before any run.

### 1. Common definitions

- Paired difference, "shown better", "shown worse", "no difference shown": per-item metric of an arm minus that of the reference arm, mean over items, 95% interval by paired bootstrap with 10,000 resamples and seed 20261128; better when the lower bound is above 0, worse when the upper bound is below 0.
- Real-data metrics: those of `eval-legal/phase-10/scripts/common.py`, unchanged (`doc@1`, `doc@10`, `unit@10`, `Recall@10`, `Recall@50`, `MRR`, `nDCG@10`, `version@1`, `ref_exact@1`). Real-data items: golden v1, DEV half only (dev file sha256 `88139ac6570ac357ea8e1dc8b95462d5ae52a5ed0767dbe6a48cfdc968ff53f8`), 233 answerable items, machine-read with no human review; every record that reads it copies the two Phase 10 lines on human review and machine errors.
- A real-data slice of fewer than 30 items is report only (D-15).
- **Registered period rule:** a version is valid from its `effective_from`, or from its creation date (UTC) when it has none, to its `effective_to` inclusive, or to the day before its successor's start when it has none, or without end (D-36).
- Fixture metrics: Recall@10 over the candidates of the run report; "the named unit" is a chunk whose key row has role `holds` and the asked document key and unit path; "wrong-version candidate" is a candidate whose document version is not valid on the asked date by the period rule.
- Noise band: `eval/config/noise.json` with the no-slice-drop rule version 2, `min_gate_n` 10.

### 2. Registered configurations, numbers and fixture composition

- **Run configurations** (`eval/config/runs/cap-*.json`): `cap-reference` (v2, lexical search on, version scope on, reranker none, query layer off, languages pinned; every switch of the phase off); `cap-all-on` (the reference plus reference keys, reference expansion, the as-of filter and import validity on); one configuration per single switch; `cap-proposal` (all on, plus the query layer with date normalisation and the proposal switch, every other transform off).
- **Numbers fixed here and copied into `config/rag/reference-keys.json`, never tuned after a result:** the weight of list `ref:0`, the rerank-input reserve, the number of top results whose cited keys are read, the maximum number of appended units and the expansion token budget. Proposed values: weight 2.0, reserve 2, top results 3, appended units at most 3, budget 800 tokens (open question 1).
- **Fixture composition, `dev` split, per feature tag:** `feature:point_in_time` at least 21 (per language: one date inside each of the three periods, the last day of the first and of the second period, the first day of the second and of the third); per language one item dated before the first period and one control without `as_of`; `feature:reference_lookup` at least 30 (two spellings of each reference as two items with one gold span; per language at least one through an alias of the document key and one combined with `as_of`); `feature:reference_unresolved` at least 12; `feature:reference_expansion` at least 15, and per language one no-answer item whose only link to the corpus is a cited unit; `feature:as_of_proposal` at least 12. At least two documents of the fixture tenant share their unit numbering, and at least half of the reference items name the document by an alias that does not occur in the unit's text, so that the leg and not the lexical search has to find the unit. Every asked unit states an invented value that differs in every version. Fixtures use invented neutral nouns (D-25).

### 3. G9-OFF: off identity (gating)

| Rule | Criterion | Merges |
|------|-----------|--------|
| G9-OFF-1 eval | With no switch of the phase set, `npm run test-rag` in `prechunked` and in `ingest` mode gives `paired.all_zero == true` against `eval/baselines/fixture-baseline.json` and `eval/baselines/fixture-ingest-baseline.json` as they stand on the phase base. No plan of the phase rewrites a baseline, a golden file of the main set or a file of `eval/fixtures/corpus/` | G9P-1, GB-1.1, G-C-OFF |
| G9-OFF-2 entry points | `tests/rag-e2e/defaults-equal-phase9.test.mts` passes against a reference recorded on the base commit in a detached worktree: eval, chat, embed and voice-rag results, the retrieval configuration hash under the default environment and under one existing recommended configuration, and an ingest of rows that carry the validity fields, in both deployment modes. The reference is never recorded on a tree that holds the phase. The two older defaults-equal tests pass with only the new pins added | G9P-2, GB-1.5, G-C-OFF |
| G9-OFF-3 inputs | A request body that carries the `as_of` key gets the unrecognised-key answer it got before the phase. A manifest row that carries `effective_from`, `effective_to` or `version_label` is refused with `manifest_schema`. An upload that carries form fields of those names is handled as an upload without them | GB-1.2 |
| G9-OFF-4 storage | After an all-off ingest (inline and queued) the four new tables hold no row, no row of `documents` has `effective_dates_origin = 'import'`, and the phase added no column (`tests/rag-e2e/phase32-all-off.test.mts`). The phase adds no entry to that test's exception lists; an entry it must add is named here with its reason before the plan that needs it runs | G9P-3, GB-1.3, G-C-OFF |
| G9-OFF-5 hash and trace | The retrieval configuration hash of the default environment and of `eval/config/runs/v2-default.json` is byte-identical before and after the phase; each new switch adds one key, and only at a non-default value. No trace of a switch-off run names a `reference_*` stage (D-40) | G9P-4, GB-1.4, G-C-OFF |
| G9-OFF-6 config | Every new switch is in each config location; `node scripts/check-config.mjs` and `node scripts/ci/check-settings-classification.mjs` pass; the Config UI shows each switch as a generated row and no file under `scripts/config-ui/` changed | G9P-5 |

### 4. G9-MAIN: switches on, main set (gating)

| Rule | Criterion | Merges |
|------|-----------|--------|
| G9-MAIN-1 | On the main golden set, a run with the reference configuration and every switch of `cap-all-on` on equals the same configuration with them off: `retrieval_unchanged` and `refusals_unchanged` in both fixture modes. The main tenant holds no rule set, alias, key or `as_of` request, and no worker call is made for it | G9P-6, G-C-NORULES, GB-5 |
| G9-MAIN-2 (report only) | The same pair with the query layer and the proposal switch on: the items whose retrieval changed are counted and listed by id. A date in a question of the main set may propose `as_of`; that is behaviour, not a defect | new |

### 5. G9-B: version awareness on the fixture (gating)

| Rule | Criterion | Merges |
|------|-----------|--------|
| G9-B-1 import validity | With the import switch on, for each fixture version ingested with validity: the document row holds the given dates and label with origin `import`; every chunk of the version holds the same dates; the count of calls to the rule extraction and to the model extraction for that document is 0; a later extraction call on that row changes nothing. A row with a bad date, `effective_from` later than `effective_to`, a label over 40 characters or with a control character is refused with a typed reason and nothing is written for it. The same holds inline, queued and progressive, in both deployment modes | GB-2 |
| G9-B-2 leg purity (absolute zero) | With the as-of filter effective, on pgvector, for every as-of request of the three-version fixture and for every leg and list the search stage runs (dense, lexical under `ts_rank_cd`, lexical under BM25, `term:0`, `attr:0`, the domain binding legs, the translation legs, exact id, `table:0`, `ref:0`): the number of wrong-version candidates returned is 0, and the number among those handed to rerank is 0. A leg the test does not know fails the test. The test runs with `RAG_EFFECTIVE_DATES` on and off, with `RAG_SOURCE_RECHECK` on and off, in both deployment modes, with a second tenant and with a restricted access group present | GB-3 |
| G9-B-3 point-in-time items | On the items tagged `feature:point_in_time`, with `cap-all-on`, in both fixture modes: the gold span, a quote that occurs only in the asked version, is at rank 10 or better for at least 95% of the items, and for no item does a kept chunk of the lineage hold the quote of another version. `version@1`, computed from the trace, is reported beside it. An item dated before the first period gets retrieval status `empty` and, in strict mode with web search off, the unchanged "information not available" text. The control item without `as_of` returns what the reference run returns for it | GB-4, G9P-7 |
| G9-B-4 channel and backend rules | (1) A request with an effective `as_of` is neither checked against nor stored in the semantic cache; the bypass reason is `version_scope`. (2) With Weaviate or Qdrant selected it is served by pgvector, the search stage is `degraded` and its detail holds `backend_field_unsupported`. (3) Embedded chat honours `as_of` only while `RAG_VERSION_SCOPE` and `RAG_EMBED_VERSION_SCOPE` are both effective; otherwise it reads current versions and the trace holds the ignored code; voice never honours it. (4) A superseded version reached under `as_of` adds `superseded_dense_unavailable` to the trace. (5) A request that carries both `as_of` and `versions` is refused as invalid | GB-6, D-36 |
| G9-B-5 proposal | On the items tagged `feature:as_of_proposal`, with `cap-proposal`: the gold span of the version valid on the date written in the question is at rank 10 or better for at least 95% of the items, with zero kept chunks of another version. With the proposal switch off the same items retrieve as in `cap-all-on` without a filter. Unit tests show that the caller's own filter wins and that an empty restricted search is retried once without the proposal and recorded | new (part B, section 6; D-37) |

### 6. G9-C: reference resolution on the fixture (gating)

| Rule | Criterion | Merges |
|------|-----------|--------|
| G9-C-1 keys | Each pair of spellings of one reference resolves to one key (all pairs), and the count of resolved references equals the count registered in the fixture manifest. A terminology alias and an imported alias of one document resolve to the same document key | G-C-KEY |
| G9-C-2 leg | On the items tagged `feature:reference_lookup`, with reference keys on: the first chunk of list `ref:0` holds the named unit on every item, and the two spellings of one reference give the same first chunk; the named unit is among the first 10 candidates for at least 95% of the items and is the first candidate for at least 95% of them under `cap-all-on`; a reference combined with `as_of` returns the unit of the version valid on that date | G-C-LEG, G9P-8 |
| G9-C-3 unresolved | On the items tagged `feature:reference_unresolved` (a reference that names no stored unit, or an unknown alias): candidates, refusal decision and retrieval configuration hash equal the run with reference keys off, item by item; the trace counts the reference as unresolved | G-C-UNRES |
| G9-C-4 refusal | On every no-answer item of the fixture set, the refusal decision with the leg on equals the decision with it off, item by item (D-40) | G-C-REFUSAL |
| G9-C-5 expansion | On the items tagged `feature:reference_expansion`, with expansion on: the cited unit is in the context, marked as referenced, inside the token budget, for at least 95% of the items. On every item of the fixture set: the retrieved blocks equal the blocks of the run with expansion off, the refusal decision is equal, the appended tokens are within the budget, and the invalid citation rate is 0. The no-answer item whose only link is a cited unit is refused (D-27) | G-C-EXP, G9P-9 |

### 7. G9-X: across the capabilities (gating)

| Rule | Criterion | Merges |
|------|-----------|--------|
| G9-X-1 no other slice | Between the `cap-all-on` run and the `cap-reference` run of the fixture set, no gated slice outside the feature tags moves beyond the noise band | G9P-10, GB-5, G-C-LEG (last clause) |
| G9-X-2 isolation | `tests/rag-db/phase9-two-tenant.test.mts` passes in both deployment modes: no rule set, key template, alias, document key, held key, cited key or version of tenant B is returned, resolved or changed by a call made with tenant A's scope, even when B holds the same key string; the rebuild for A changes no row of B; every new function is refused to `anon` and `authenticated`; a key of the other deployment mode is refused. An assertion about a second tenant runs in multi-tenant mode and has the key-mode refusal as its single-tenant counterpart | G-C-ISO, G9P-11 |
| G9-X-3 access | Every new function that can return content is FILTERED in `tests/rag-db/access-catalog-sentinel.test.mts`; `tests/rag-db/access-canary-matrix.test.mts` has a row for the leg, the expansion and the as-of path; an outsider of an access group gets no restricted unit, id or marker through the leg or the expansion; every id `rag_reference_cited` returns is kept by the source recheck for a current-version request | G9P-12, G-C-ISO |
| G9-X-4 purge | `tests/rag-db/purge-store-coverage.test.mts` passes with every new store classified; a lineage purge and a chunk deletion leave no held key, cited key or validity value of the removed documents in any new store | G9P-13 |
| G9-X-5 unit citation | Not registered in this run: fixture items for unit citation are written with the build of capability A | G9P-14 |

### 8. R9: readings (report only, D-15)

Nothing in this group gates a plan, a merge or a default.

- **R9-B, the `version@1` reading of B** `[part B, RB-1, taken whole]`. Items: the 26 `point_in_time` DEV items; the asked date is the item's `version_date` tag; the asked version and gold chunks are resolved exactly as in plan 10-07. Corpus: the 10-07 export (62,797 chunks), read only, in memory. Candidate set: for each item, the chunks of the document versions valid on the asked date by the registered period rule, applied to the validity dates of the document map; the number of the 699 versions without an `effective_from` is reported. Rows: R1 lexical only (BM25 as arm 1 of plan 10-07); R2 dense (stored arm-0 vectors and the cached vectors of superseded chunks); R3 fusion as a site serves it under D-58 (RRF, k 60, top 100 of each list, of R1 with the dense ranking over current chunks only); R4 fusion with vectors for superseded versions (RRF of R1 with R2). Metrics: `version@1`, Recall@10, unit@10 and MRR per row; paired differences R4 minus R3. Counts: A, the items whose asked version is in the candidate set; the items whose candidate set holds more than one version of the gold lineage; the items whose asked version is superseded. Registered values to compare with (same items, unrestricted candidate set): `version@1` arm 0 0.115, BM25 0.462, RRF of BM25 with arm 0 0.308; Recall@10 arm 0 0.673, BM25 0.712. Expectation written in advance: `version@1` at least 0.80 (21 of 26) for R1 and R2; R4 minus R3 positive with an interval that includes zero. Outcome names: `as_of: effective` (`version@1` of R1 at least 0.80); `as_of: limited by dates` (A below 21; the causes are counted); `as_of: limited by retrieval` (A at least 21 and `version@1` of R1 below 0.80); and `history vectors: shown better`, `no difference shown` or `shown worse` by the interval of R4 minus R3 on Recall@10, which is the measured evidence CAP-12 asks for. Weight: 26 items, machine-read, a type with a high machine error rate.
- **R9-C, the reference reading of C** `[part C, R-C-REAL]`. Items: the 27 `norm_reference` DEV items. Arms: arm 0, and arm 0 with the reference leg fused by RRF at the registered weight. Keys are built in memory from the stored section paths with the legal tenant's private reference and unit patterns; the SHA-256 of that private file is in the record before any count. Registered values: arm 0 `ref_exact@1` 0.741 (20 of 27) and Recall@10 0.889 (24 of 27); at most 7 items can change the first and at most 3 the second. Reported with n = 27, the paired interval and the words `shown better`, `no difference shown`, `shown worse`, the count of items whose reference resolved, and the sentence that no gain is promised (D-11).
- **R9-P, proposal agreement** `[part B, RB-1, last paragraph]`: P, the number of the 26 point-in-time items whose question holds exactly one explicit date equal to the item's `version_date`; F, the number of the other 267 DEV items whose question holds exactly one explicit full date. Named `proposal agreement P of 26` and `false proposals F of 267`.
- **R9-LAT, stage latency** `[part C, R-C-LAT]`: `reference_resolve`, `reference_lookup`, `reference_expand` and the as-of check on the fixture, against report-only budgets added to `eval/config/latency-budgets.json`.
- **R9-CTL, control reading**: the feature-tagged fixture items under `cap-reference`, with `as_of` stripped from the items (conflict 6a); the count of stripped items is in the run record.

### 9. G9A: the measurement of capability A

`[part X, "G9A", taken whole with the two fixes of D-44]` The outcome line decides whether a later planning run writes the build plans of A. It gates no plan, merge or default of this run.

| Rule | Criterion |
|------|-----------|
| G9A-1 inputs | Every downloaded file of `eval-artifacts/legal-eval/10-07/` has the SHA-256 its `MANIFEST.json` names; the DEV half equals the frozen one; the arm-0 rank file passes the read-only `miss-causes` check against the 10-07 record. A difference is the stop `plan 09-25 stopped: inputs` |
| G9A-2 patterns | The section heading patterns are the level-6 entries of the tenant rule file of plan 10-10; the inline marker patterns are a new private file. The SHA-256 of both is in the record before any count. Validity: among unit sections with two or more top-level inline markers, the markers are in increasing order (integers, with the registered suffix order) in at least 95% of the sections; below that the record reads `A: not read (inline patterns do not fit the corpus)`, and the patterns change only by a new registration of their hash before a new run, with the reason |
| G9A-3 structure (report only) | S1 to S8 of part X, "M-3", for current versions and for all versions, per corpus tier. No threshold |
| G9A-4 DEV association (report only) | R1 to R5 of part X, "M-3". No threshold; never an outcome |
| G9A-5 simulation | Later pieces with a non-empty lead-in get the lead-in inserted after the repeated heading, cut at 128 `cl100k_base` tokens (D-44); control and treatment are embedded with `openai/text-embedding-3-small` by the same text builder; rankings dense, BM25 and RRF (k 60, top 100 each), each as control and treatment, candidate sets as in plan 10-07. Variant L1 is the lead-in of CAP-03 as written; variant L2 is the lead-in of the enclosing unit. One cap of USD 2.00 for every paid call of the plan, counted before each call; an estimate of USD 2.00 or more starts nothing and reads `waiting for the owner: A simulation above the cap` |
| G9A-6 outcome | Primary pair: RRF with the L1 lead-in against RRF without it, on the 233 answerable DEV items. `A: confirmed` when all three hold: (a) the pair is shown better on Recall@10 or on unit@10; (b) the control's misses that the treatment turns into hits, minus the control's hits that it turns into misses, are at least 10% of the control's misses, rounded up; (c) the pair is not shown worse on Recall@10, doc@1 or unit@10, overall or on any type slice of at least 30 items. Otherwise `A: not confirmed by the measurement`. When no later piece has a non-empty L1 lead-in, no call is made and the line reads `A: not confirmed by the measurement (no later piece carries a lead-in)` |
| G9A-7 lines beside the outcome (report only) | `lead-in variant L2: shown better`, `no difference shown` or `shown worse`; the dense-only and BM25-only pairs for L1 and L2; the pair on the items whose gold chunk is a later piece with a lead-in; `A-citation need: <S6 for current versions>, <share of DEV gold chunks that hold two or more top-level units>` (D-44: report only) |
| G9A-8 consequence | On `A: confirmed` a later planning run writes the build plans of CAP-01, CAP-02 and CAP-03. Otherwise the build stays unplanned. `lead-in variant L2: shown better` beside `A: not confirmed by the measurement` is put to the owner as a question about the wording of CAP-03. The need figure confirms nothing; the owner may order CAP-01 and CAP-02 on it as a decision outside this reading |
| G9A-9 spend | `actual 09-25: $<amount>` equals the usage file at the committed prices and is at most USD 2.00 |

Beside the table the file keeps part X's paragraphs "Why these thresholds", "Expectation, written before any run" and "What the measurement cannot show" unchanged.

### 10. V9: vocabulary rules

`[part X, "Vocabulary rules", taken whole]` V9-1 registration (`09-GATES.md` and `checks/` committed, unchanged and on the remote branch before a run; each script writes its starting commit before its first call). V9-2 target (the reference's SHA-256 prefix is `aa0159ea` and the reference is neither the production nor the medical one; one line per call in `eval/reports/phase-09-live/operations.md`). V9-3 spend (a price file committed and pushed before the first paid call; usage lines from the provider's response; estimate line before, actual line after). V9-4 who starts (a paid step that changes no site with a certain estimate under USD 3.00: the session; a migration apply, a deployment, a deployment value, any write to a hosted database or bucket, and any paid step of USD 3.00 or more or with an uncertain estimate: the owner; a step is never split). V9-5 no text (no question, answer, quote or corpus text in a commit). V9-6 exits (closed, `waiting for the owner: <what>`, a registered not-run reading, or `plan <id> stopped: <rule or check>`).

### 11. What gates and what is report only

| Group | Gates | Report only |
|-------|-------|-------------|
| G9-OFF, G9-MAIN-1, G9-B, G9-C, G9-X-1 to G9-X-4 | yes: the synthetic fixture, the main-set comparison and the tests | G9-MAIN-2 |
| R9-B, R9-C, R9-P, R9-LAT, R9-CTL | no | all of them (D-15) |
| G9A | no plan of this run; G9A-6 decides whether the build of A is planned later | G9A-3, G9A-4, G9A-7 |

## Standard Stack

No library is added to the repository by any plan of the run. Everything is on trunk.

| Building block | Where | Used for | Detail in |
|----------------|-------|----------|-----------|
| `node:worker_threads` through `runPatternInWorker` | `src/lib/rag/identifiers/probe-worker.ts` | Time-boxed matching of tenant patterns, with the additive capture option | C, finding 2, pattern 2 |
| The 04.2-14 validator and probe, `validateTenantLinePattern` | `src/lib/rag/identifiers/validate.ts`, `patterns.ts`, `src/lib/rag/patterns/tenant-line-pattern.ts` | Save-time validation of reference and unit patterns | C, finding 2 |
| The Phase 4.2 version scope (`p_version_scope`, `rag_version_history_ok`, `rag_version_period_ok`) | 0856, 0936, 1026 | `as_of` on every main leg and in the two reference read functions | B, sections 3 and 4 |
| `rag_set_document_effective_dates`, `rag_set_document_version_label`, `isIsoDate`, `isValidWindow`, `normalizeVersionLabel` | 0807, 0941, `src/lib/rag/ingest/versions/effective-dates.ts` | Import validity | B, section 1 |
| Pydantic v2 contracts with generated Zod (`npm run gen:schemas`), `zod/v3` in app code | `rag-sidecar/src/rag_sidecar/contracts/`, `src/lib/rag-eval/contracts.generated.ts` | Every contract change of 09-03 | B, pattern 2 |
| PGlite fixture database, `node:test` through `tsx`, vitest, pytest through `uv` | `eval/harness/pglite-supabase.mts`, `tests/`, `eval/tests` | All tests | X, "Validation Architecture" |
| The isolated fixture tenant, `rag_eval.phase_compare`, the Phase 3.3 gate-module shape | `eval/harness/q62-fixtures.mts`, `eval/src/rag_eval/` | The proof | X, "P-3", "P-5" |
| The scripts of plan 10-07, copied unchanged | `origin/ops/orchestrator-briefs`, `eval-legal/phase-10/scripts/` | The readings | X, "M-5" |

**Installation:** none in the repository.

## Package Legitimacy Audit

No plan installs a package into the repository. Plan 09-25 installs three pins into a scratch virtual environment outside the repository, as plan 10-07 did: `numpy==2.2.6`, `tiktoken==0.9.0`, `snowballstemmer==2.2.0` `[CITED: part X, "Standard Stack", from eval/reports/phase-10-live/baseline-eval.md:68, 70]`. The names come from that record, not from official documentation read in this session, so they are `[ASSUMED]` under the provenance rule. The legitimacy seam was run on them in this session (`gsd-tools query package-legitimacy check --ecosystem pypi`):

| Package | Registry | Age | Downloads | Source repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| `numpy` [WARNING: flagged as suspicious — verify before using.] | PyPI | not reported; the latest release is dated 2026-11-15 | not reported by the seam | none in the metadata the seam read | [SUS] (`too-new`, `unknown-downloads`, `no-repository`) | Flagged: planner adds a checkpoint |
| `tiktoken` [WARNING: flagged as suspicious — verify before using.] | PyPI | not reported; the latest release is dated 2026-08-17 | not reported by the seam | none in the metadata the seam read | [SUS] (`unknown-downloads`, `no-repository`) | Flagged: planner adds a checkpoint |
| `snowballstemmer` [WARNING: flagged as suspicious — verify before using.] | PyPI | not reported; the latest release is dated 2026-12-02 | not reported by the seam | github.com/snowballstem/snowball | [SUS] (`too-new`, `unknown-downloads`) | Flagged: planner adds a checkpoint |

**Packages removed due to [SLOP] verdict:** none.
**Packages flagged as suspicious [SUS]:** all three. The verdicts rest on the date of each package's latest release and on download counts the seam could not read; the plan pins older versions that a recorded run used on 2026-12-06. Under the protocol the planner puts a `checkpoint:human-verify` before the scratch install of 09-25. Whether the orchestrator answers it in advance under the owner's standing authority, citing the 10-07 run, is its decision (open question 12). The plan's final verify fails when `package.json`, `package-lock.json`, `eval/pyproject.toml` or `eval/uv.lock` differs from HEAD, as in plan 10-07.

## Architecture Patterns

The data-flow diagrams are in the parts and are not redrawn: part C, "Data flow" (ingestion and query sides of C); part B, "Data flow" (import and retrieval sides of B). How they join:

```
 INGESTION                                            QUERY (v2)
 manifest row / upload ──(import switch)──> validity  standalone query
        │ applied when the version row begins            │ terminology -> attribute_resolve
        v                                                v
 extract (skipped when validity is present)           reference_resolve ── worker (query lane)
        v                                                │   └─ rag_reference_lookup (tenant, access, version scope)
 write chunks (dates copied from the document row)      │        state digest from visible rows only
        v                                                v
 reference indexer ── worker ── rag_write_reference_keys  config hash ──> semantic_cache (bypassed under as_of)
        v                                                v
 publish                                              as_of? ── scope { from: D, to: D } ──> every leg
                                                         v
 rag:reference-keys rebuild ──> same builder          search legs + ref:0 ──> RRF ──> dedupe
 validity command for stored versions ──> same setter    v
                                                      as-of check (in place of the source recheck, only under as_of)
                                                         v
                                                      rerank ──> refusal (reads what it reads today) ──> diversify
                                                         v
                                                      expand_parents ──> reference_expand ──> injection_check
                                                         v                └─ rag_reference_cited (same predicates)
                                                      assemble (retrieved pass, then referenced pass) ──> label ──> answer
```

### Recommended structure

```
src/lib/rag/references/          # C: rules, validate, match, load, service, transfer, cli, build, rebuild, rebuild-cli, resolve, lookup, expand
src/lib/rag/terminology/aliases.ts
src/lib/rag/ingest/versions/     # B: the import-validity module beside effective-dates.ts
src/lib/rag/retrieval/           # B: the as-of check client beside source-recheck.ts
config/rag/reference-keys.json   # numbers only
eval/fixtures/cap-corpus/, eval/fixtures/cap/, eval/harness/cap-fixtures.mts
eval/config/phase9-comparison.json, phase9-gates.json, runs/cap-*.json; eval/src/rag_eval/phase9_gate.py
```

The module is `references`, never `refs`: `src/lib/rag/refs/` is the user mention resolver `[CITED: part C, anti-patterns]`.

### Patterns the plans follow (index)

| Pattern | Where it is written out |
|---------|-------------------------|
| One rule set per tenant; marker and document-key normalization | C, pattern 1 |
| Worker matching with named-group captures and a query lane | C, pattern 2 |
| Key rows beside the chunks, and how A extends them | C, pattern 3; finding 4 |
| One builder for the ingest-time indexer and the report-first rebuild | C, pattern 4 |
| The filtered lookup function (with `p_version_scope` in place of the `p_as_of` of the part, conflict 2) | C, pattern 5; "The guard and predicate block of a FILTERED derived-store reader" |
| Stage placement; no stage record while a switch is off | C, pattern 6; pitfall 1 |
| Expansion as a second budget pass | C, pattern 7 |
| A request key that exists only while its switch is on | B, pattern 1 |
| An optional contract field that leaves today's wire unchanged | B, pattern 2 |
| A per-upload value written when the version row begins | B, pattern 3 |
| An unmet need turns the feature off with one warning | B, pattern 4 |
| The version scope argument, spread in only when set | B, pattern 5 |
| Switch scaffolding through generated rows | X, "C-1" |
| The isolated fixture tenant and its own golden file | X, "P-3" |
| Gate files committed once and a gate module that reads run directories | X, "P-5" |
| The measurement conventions (target check, operations line, price file, fake mode, spend counter) | X, "M-5" |
| The owner checkpoint for a live step | X, "C-4" |

### Anti-patterns to avoid

The full lists are in part C ("Anti-patterns to avoid") and part B ("Anti-patterns to avoid"). The ones the synthesis adds or sharpens:

- **A `p_as_of` argument on a read function.** The version scope carries it (conflict 2).
- **A second plan editing a registration body.** The names are registered once, in 09-07 (conflict 4).
- **A contract field without its off guard.** A generated strict schema that learns a key accepts it at once (conflict 5a).
- **A new rebuild mechanism, or any edit under `scripts/config-ui/`.** It turns the plan into a UI plan (conflict 3a).
- **Deciding "resolved" from the alias table,** or building the state digest before the filtered lookup has run (conflict 9).
- **Tuning the list weight, a budget or a threshold after a fixture run.** They are registered numbers (D-20).

## Don't Hand-Roll

The three parts each carry a table; they do not overlap and all apply: part C, "Don't Hand-Roll" (regex safety and timeout, tenant check, access arguments, the visibility predicate, the report-first CLI, chunk reads for an index build, terminology access, tenant file validation, token counting); part B, "Don't Hand-Roll" (the valid-version predicate, date and label validation, the label setter, the date parser, backend routing, cache bypass, context labels, the per-row carrier, fixture isolation); part X, "Don't Hand-Roll" (metrics and bootstrap of the readings, off-identity tooling, the all-off storage test, the fixture loader, Config UI controls, a version-aware metric, spend control).

**Key insight:** every safety property of the run (tenant, access, worker, purge, grants, off identity) is already checked by a test that walks the catalog or compares a recorded reference and fails on an unregistered object. Reusing the existing shapes is what makes those tests pass without special cases.

## Runtime State Inventory

Not a rename phase; part B carries the table ("Runtime State Inventory") and part C a note. For the planner:

| Category | Items found | Action required |
|----------|-------------|-----------------|
| Stored data | `documents.effective_dates_origin` cannot hold `import` today (check constraint). The 699 versions of the legal site were ingested without import validity. Documents that exist when `RAG_REFERENCE_KEYS` is turned on have no keys | Migration 3 (code path). Data steps: the command of 09-23 and the rebuild of 09-14, both owner-started on a site (09-33) |
| Live service config | The sidecar reads `JobSettingsSnapshot` with `extra="forbid"` | Deploy the sidecar image with the new contract before the import switch is used (09-33, step 4). Off writes no new field |
| OS-registered state | None: no scheduler entry, cron or unit is added (verified by the designs: no new job kind) | none |
| Secrets and env vars | Five new variable names, no secret | 09-02 |
| Build artifacts | The generated contract files and `rag-affecting.generated.json`; the generated region of `README_RAG_PIPELINE.md` | Regenerated by 09-03 and 09-02 |

## Common Pitfalls

Each part has its own numbered list; all apply. Index by what a plan must check:

| Risk | Part and pitfall | Plan that carries the check |
|------|------------------|-----------------------------|
| A stage record appears with the switch off | C 1 | 09-13, 09-15, 09-16; G9-OFF-5 |
| New pins break the eval environment pin or an older defaults-equal test | C 2, X 9 | 09-02 |
| The worker queue starves the query path | C 3 | 09-08 (query lane, abortable queue), 09-13 |
| The leg never runs where effective dates are on | C 4 | 09-10, 09-15 |
| The leg returns chunks of the wrong chunking profile | C 5 | 09-10 |
| Marker normalization merges different units | C 6 | 09-08 |
| Expansion changes the retrieved context, the result status or the prompt budget | C 7, C 8 | 09-16; G9-C-5 |
| The source recheck is current-only | C 9, B 4 | 09-22 (the as-of check replaces it only under `as_of`; D-47 stays outside) |
| Two capabilities redefine the same catalog functions; generated files edited by several plans | C 10, C 11 | 09-07, 09-03 (conflicts 4 and 5) |
| The semantic cache replays an answer about another unit | C 12 | 09-13 (the resolved-key digest) |
| A rule-set or alias change leaves cited keys stale | C 13 | 09-07 (the stamp), 09-14 (the report) |
| The newest search bodies are in 1026 | C 14, B 1 | no plan redefines them; 09-32 corrects the guide |
| Today's date fights `as_of`; legs that never get the scope | B 2, B 3 | 09-19, 09-22; G9-B-2 |
| A whole-version date write near the 60 s limit; an index on the chunk dates | B 5, B 6 | 09-17, 09-23; 09-33 step 5 |
| A resumed or progressive run forgets the import values | B 7 | 09-18 |
| A later version of the same file loses the dates | B 8 | open question 7 |
| Versions imported in the wrong order | B 9 | 09-29, 09-32 (hand-off note) |
| The sidecar rejects the new snapshot field | B 10 | 09-33 step 4 |
| The main baselines move; items appended to the main golden file | B 11, X 6 | 09-05, 09-27, 09-28 |
| An `as_of` that silently does nothing | B 12 | 09-02, 09-19 |
| The Phase 10 preflight used for a Phase 9 step; a record written into the Phase 10 directory | X 1, X 2 | 09-25 |
| The lead-in treatment compared with stored vectors; an empty lead-in read as "no help"; a numbered line counted as a section; the DEV association read as a cause | X 3, X 4, X 5, X 12 | 09-25 |
| The defaults-equal reference recorded at HEAD | X 7 | 09-04 |
| A manifest change without the regenerated files | X 8 | 09-02 |
| A column default the all-off test cannot read | X 10 | not reached: the run adds no column |
| A rebuild mechanism added casually | X 11 | conflict 3a |
| A paid step split to stay under the limit | X 13 | 09-25 |

## Code Examples

No new example is needed beyond the parts; the planner copies from: part C, "Code Examples" (the guard and predicate block, the stage that feeds the hash, the list fused by RRF); part B, "Code Examples" (the period rule, the source recheck the as-of check mirrors, the setter's two lines); part X, "Code Examples" (the control and treatment texts, a fixture version, an off-identity run). One correction applies to part C's first example: the line marked "the as_of seam replaces this line" is written from the first day as the block of `rag_table_lookup` quoted in conflict 2, with `v_widen` and `v_range` read from `p_version_scope`.

## State of the Art

| Old approach | Current approach | Since | Impact on the run |
|--------------|------------------|-------|-------------------|
| Newest search bodies in 0936 and 0938 | Newest in 1026 (live-profile test) | migration 1026 | No redefinition in this run; the guide is corrected (D-46) |
| Whole-version chunk updates re-inserted into HNSW | In-place flips, `fillfactor = 50`, no index naming `is_current` or `status` | migration 1033 | Keys in a store of their own (D-39); no index on the chunk dates |
| `p_effective_on` as the only time filter | Version scope with a date range on every main leg | Phase 4.2 | `as_of` is one more caller of the same predicate (D-35) |
| Lookup legs without access groups | Every reader takes `p_access_keys`, `p_access_all`; sentinel and readiness | Phase 4.3 | The registration of conflict 4 |
| Tenant patterns matched in process | Line patterns matched only in the worker | Phase 3.3 | The regime D-26 locks for C |
| Hand-written Config UI rows per switch | Generated rows from the manifest | Phase 5.4 | No UI contract for the run (D-42) |
| Fixture documents for a feature in the main corpus | Isolated fixture tenants | Phase 6.2 | The phase fixture cannot disturb existing items (D-43) |
| Session-started live steps on the pre-launch database | Owner-started | D-21, D-32 | 09-33 |

## Validation Architecture

`workflow.nyquist_validation` is `true` in `.planning/config.json` `[VERIFIED: .planning/config.json, this session]`.

### Test Framework

| Property | Value |
|----------|-------|
| Frameworks | `node:test` through `tsx` with PGlite for `tests/rag-db/*.test.mts`, `tests/rag-e2e/*.test.mts` and `tests/*.test.mts`; vitest for `tests/**/*.test.ts`; pytest through `uv` for `eval/tests` and `rag-sidecar/tests`; the eval harness (`npm run test-rag`, `rag_eval.phase_compare`, `rag_eval.phase9_gate`); a self-test for the check helper under `.planning` |
| Config file | `vitest.config.ts`; none for `node:test` |
| Quick run, SQL plan | `node --import tsx --test tests/rag-db/<new file> tests/rag-db/search-path-empty.test.mts tests/rag-db/definer-search-path-pglite.test.mts`, plus the `*grants*` files and `schema-equality`, in the foreground, both modes |
| Quick run, app plan | `npx vitest run <the test files added or changed and those that import a changed module>` and `npx next typegen && npx tsc --noEmit -p tsconfig.json` |
| Quick run, switches plan | `node scripts/check-config.mjs && node scripts/ci/check-settings-classification.mjs && npx vitest run tests/ui/config-phase9-switches.test.ts tests/rag/v2/config-hash-phase9.test.ts tests/eval-env-pin.test.ts tests/rag/rag-pipeline-doc.test.ts`, then the full `npx vitest run` because `src/lib/env.ts` changed |
| Quick run, contracts plan | `npm run gen:schemas && git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts tests/fixtures/contracts/samples.json`, and the sidecar pytest |
| Quick run, fixture plan | `npm run test-rag -- --golden eval/fixtures/cap/golden.jsonl --run-config eval/config/runs/<cap run>.json --out eval/out/<plan>` |
| Full suite | `npx vitest run`; `node --import tsx --test tests/rag-db/*.test.mts` (CI only, 12 shards); `npm run test-rag -- --out eval/out/<P>` and `npm run test-rag -- --fixture-mode ingest --out eval/out/<P>-ingest`; `uv run --directory eval pytest -q`; CI `pr-smoke` |
| Static checks, every plan | `node scripts/check-config.mjs`, `node scripts/ci/check-settings-classification.mjs`, `node scripts/ci/check-rag-boundary.mjs`, `node scripts/ci/check-language-literals.mjs`; CI adds `check-migration-numbers`, `check-identifier-domain-words`, `check-zod-isolation`, `check-release-defaults` |
| Measured runtimes | `[CITED: part X, from scripts/ci/test-durations.json]` `schema-equality` 314 s, `defaults-equal-phase54` 269 s, `v2-two-tenant-matrix` 99 s, `phase33-two-tenant` 81 s, `search-path-empty` 50 s, `phase32-all-off` 47 s; `schema-migrations` 862 s is left to the merge train |

### Phase Requirements → Test Map

| Req | Behaviour | Test type | Automated command | File exists? |
|-----|-----------|-----------|-------------------|--------------|
| CAP-01, CAP-02, CAP-03 | The measurement scripts run end to end in fake mode with no network and write the files the helper reads | script self-test | `python -I <scripts>/measure_a.py --fake --out <scratch>` | no, Wave 0 (09-25) |
| CAP-01, CAP-02, CAP-03 | Every outcome line of the record is recomputed from the saved numbers by the registered rule; spend equals usage times the committed price file and is under the cap | helper | `python3 -I checks/test_phase9_checks.py`; `phase9_checks.py reading-a`, `spend` | no, Wave 0 (planning run) |
| CAP-01, CAP-02, CAP-03 | No private file tracked; no product or package path changed | static | `test -z "$(git ls-files eval/golden/private)"` | pattern exists |
| CAP-04 | The check accepts `import`; the setter stores it; `extracted` is kept out by `import` and `admin`; admin replaces import; the timeout setting is present | database | `node --import tsx --test tests/rag-db/effective-dates-import.test.mts tests/rag-db/large-version-writer-timeout.test.mts` | first no (09-17), second yes |
| CAP-04 | Validation of dates, order and label; the origin type | unit | `npx vitest run tests/rag/ingest/import-validity.test.ts` | no (09-18) |
| CAP-04 | A run with validity: document and chunks carry the dates, origin `import`, label stored, zero extraction calls; inline, queued, progressive | e2e on PGlite | `node --import tsx --test tests/rag-e2e/import-validity.test.mts` | no (09-18) |
| CAP-04 | Manifest row: off refused `manifest_schema`, on validated, bad row refused with a typed reason; per-row snapshot; dry-run counts | unit | `npx vitest run tests/rag/ingest/backfill-validity.test.ts` | no (09-03 for the refusal, 09-20) |
| CAP-04 | Upload routes: off ignores the fields; on validates; a non-admin and the legacy pipeline are refused | route | `npx vitest run tests/rag/routes/upload-validity.test.ts` | no (09-21) |
| CAP-04 | The command for stored versions: report first, exit 2 without `--apply` | CLI | its test file | no (09-23) |
| CAP-05 | Parse: key unknown while off; date rules; refused with `versions`; effective rules for chat, embed, voice | unit | `npx vitest run tests/rag/query/filters-as-of.test.ts` | no (09-19) |
| CAP-05 | Every leg returns only the valid version (G9-B-2) | database | `node --import tsx --test tests/rag-db/as-of-legs.test.mts` | no (09-22) |
| CAP-05 | The search stage: scope to the binding legs only under `as_of`; translation date; the check replaces the recheck; trace codes; cache bypass; backend route degraded | unit | `npx vitest run tests/rag/v2/search-as-of.test.ts` | no (09-22) |
| CAP-05 | Embedded chat honours `as_of` only with both version switches | database | `node --import tsx --test tests/rag-db/embed-version-scope.test.mts` | yes, extend (09-22) |
| CAP-05 | Proposal: one explicit date proposes; the caller's filter wins; retry when empty; nothing with the layer off or for voice | unit | `npx vitest run tests/rag/query/as-of-proposal.test.ts` | no (09-24) |
| CAP-06 | Unsafe pattern refused with its finding codes; group and template rules; limits; markers not merged | unit | `npx vitest run tests/rag/references/validate.test.ts tests/rag/references/rules.test.ts` | no (09-08) |
| CAP-06 | The worker returns named groups only when asked; without the option the message is unchanged | unit | `npx vitest run tests/rag/references/worker-captures.test.ts` and the existing probe-worker tests | no (09-08) |
| CAP-06 | Rule set and alias functions: service role only, empty search path, tenant asserted, the other mode's key refused, `p_actor` enforced | database | `node --import tsx --test tests/rag-db/reference-rules.test.mts tests/rag-db/reference-aliases.test.mts` | no (09-06) |
| CAP-06 | Routes answer 404 while the switch is off and never echo a pattern; the alias map; the loader cache | unit | `npx vitest run tests/rag/references/routes.test.ts tests/rag/references/load.test.ts tests/rag/references/aliases.test.ts` | no (09-09) |
| CAP-06 | Import and export: report first, exit codes, file caps | unit | `npx vitest run tests/rag/references/transfer.test.ts` | no (09-11) |
| CAP-07 | Keys of a document from its section paths; free-text headings ignored; caps counted | unit | `npx vitest run tests/rag/references/build.test.ts` | no (09-12) |
| CAP-07 | The writer replaces a document's key rows, refuses a chunk of another document or tenant, touches no chunk row; cascade on purge and chunk deletion | database | `node --import tsx --test tests/rag-db/reference-keys-writer.test.mts tests/rag-db/phase9-purge.test.mts tests/rag-db/purge-store-coverage.test.mts` | first two no (09-07), third yes |
| CAP-07 | Rebuild: report first, exit 2 without `--apply`, resume, second run does nothing, no parser or embedding call | database and CLI | `node --import tsx --test tests/rag-db/reference-rebuild.test.mts` | no (09-14) |
| CAP-08 | The lookup returns the unit's chunks for the current version and for a one-day range, in the effective profile, under access groups; nearest ancestor | database | `node --import tsx --test tests/rag-db/reference-lookup.test.mts` | no (09-10) |
| CAP-08 | Two spellings resolve to one key; an unresolved reference: same candidates, refusal and hash, counted on the trace | unit and e2e | `npx vitest run tests/rag/references/resolve.test.ts tests/rag/v2/params-hash.test.ts`; `node --import tsx --test tests/rag-e2e/reference-unresolved.test.mts` | no (09-13); the hash test exists, extend |
| CAP-08 | The leg does not change the refusal decision; reserve; stand-down; an external backend is routed to pgvector, degraded | unit | `npx vitest run tests/rag/v2/reference-leg.test.ts tests/rag/backend/registry.test.ts` | first no (09-15), second yes, extend |
| CAP-09 | The cited function under access groups and a one-day range; every id it returns is kept by the source recheck | database | `node --import tsx --test tests/rag-db/reference-cited.test.mts` | no (09-10) |
| CAP-09 | Appended units within the budget, marked, after the retrieved blocks; retrieved blocks unchanged; never candidates; pass the injection check | unit | `npx vitest run tests/rag/v2/reference-expand.test.ts` | no (09-16) |
| CAP-10 | Off: smoke tier, both modes, paired differences all zero | eval | `npm run test-rag -- --out eval/out/<P>` then `jq -e '.paired.all_zero == true' eval/out/<P>/gate.json`; the same with `--fixture-mode ingest` | yes |
| CAP-10 | Off: entry points, config hash, rows that carry the new fields | e2e | `node --import tsx --test tests/rag-e2e/defaults-equal-phase9.test.mts` | no (09-04) |
| CAP-10 | Off: no new table holds a row | e2e | `node --import tsx --test tests/rag-e2e/phase32-all-off.test.mts` | yes |
| CAP-10 | Config: each switch in every location; generated rows; run-config table; hash keys | static and unit | `node scripts/check-config.mjs`; `npx vitest run tests/ui/config-phase9-switches.test.ts tests/eval-phase9-run-configs.test.ts tests/rag/v2/config-hash-phase9.test.ts` | no (09-02) |
| CAP-10 | The fixture tenant loads in both modes with a custom golden file; routing; seeding | unit and database | `npx vitest run tests/eval-cap-routing.test.ts tests/eval-cap-seeding.test.ts`; `node --import tsx --test tests/rag-db/cap-fixture-tenant.test.mts` | no (09-05, 09-29) |
| CAP-10 | The fixture golden file validates against the contract and its manifest | static | `uv run --directory eval python -m rag_eval.golden_set verify --golden eval/fixtures/cap/golden.jsonl --manifest eval/fixtures/cap/golden.manifest.json` | no (09-28) |
| CAP-10 | The gate module | pytest | `uv run --directory eval pytest -q tests/test_phase9_gate.py` | no (09-26) |
| CAP-10 | Main set with the switches on | eval | `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase9-comparison.json --out eval/reports/phase-09` | no (09-26, run by 09-31) |
| CAP-10 | The fixture gates | eval | `uv run --directory eval python -m rag_eval.phase9_gate evaluate --spec eval/config/phase9-gates.json --reports <dir>` | no (09-26, run by 09-31) |
| CAP-10 | Isolation, canary and matrix rows | database | `node --import tsx --test tests/rag-db/phase9-two-tenant.test.mts tests/rag-db/access-catalog-sentinel.test.mts tests/rag-db/access-canary-matrix.test.mts tests/rag-db/v2-two-tenant-matrix.test.mts` | first no (09-30), the others yes, extend |
| all | Grants and search path | database | the `*grants*` and `*search-path*` files and `schema-equality` | yes |
| all | The guide and the pipeline document | doc test | `npx vitest run tests/rag/agents-guide.test.ts tests/rag/rag-pipeline-doc.test.ts` | yes, extend (09-32, 09-02) |

### Sampling Rate

- **Per task commit:** the quick run of the plan's area (under 180 s; `schema-equality` and the defaults-equal test are per plan, not per commit).
- **Per plan:** the gates of the executor brief for the plan's area; both smoke tiers for any plan that touches retrieval, ingest or a golden file.
- **Per wave merge:** the merge train's `pr-smoke`, which holds the full `tests/rag-db` suite.
- **Phase gate:** `rag_eval.phase_compare` on `eval/config/phase9-comparison.json`, `rag_eval.phase9_gate evaluate`, `pr-smoke` green, before `/gsd-verify-work`.

### Wave 0 Gaps

- [ ] `09-GATES.md`, `checks/phase9_checks.py` and `checks/test_phase9_checks.py` in the phase directory: written by the planning run (D-45), before 09-25 starts.
- [ ] The measurement scripts with their fake mode, copied to `eval-legal/phase-09/scripts/` on `ops/orchestrator-briefs` (09-25, task 1).
- [ ] `tests/rag-e2e/phase9-defaults-probe.mts`, `defaults-equal-phase9.reference.json` (recorded at the base commit), `defaults-equal-phase9.test.mts` (09-04).
- [ ] `tests/ui/config-phase9-switches.test.ts`, `tests/eval-phase9-run-configs.test.ts`, `tests/rag/v2/config-hash-phase9.test.ts` (09-02).
- [ ] The fixture tenant wiring and its tracer run, before any fixture item is written (09-05).
- [ ] `eval/config/phase9-comparison.json`, `eval/config/phase9-gates.json`, `eval/src/rag_eval/phase9_gate.py`, `eval/tests/test_phase9_gate.py`, the run configs (09-26).
- [ ] Every test file marked "no" in the map above; each is created RED by the plan named beside it.
- [ ] No framework install: everything is in `package.json` and the two `pyproject.toml` files. The executor runs `npm ci`; this planning container has no `node_modules`.

### Rows `09-VALIDATION.md` needs

The file covers plan 09-01 only. The planner adds the framework rows for the eval harness, pytest and the helper self-test; one row of the per-task map for each line of the map above, with task ids; the Wave 0 list; and three manual-only rows: the live verification (09-33), the owner's go for the bucket upload (09-25, task 4), the package verification before the scratch install (09-25, task 1).

## Security Domain

`security_enforcement` is `true`, ASVS level 1, block on high `[VERIFIED: .planning/config.json, this session]`. The tables of the parts are merged here: part C, "Security Domain"; part B, "Security Domain"; part X, "Security Domain".

### Applicable ASVS Categories

| ASVS category | Applies | Standard control |
|---------------|---------|------------------|
| V1 Architecture | yes (B, C) | Tenant key only from a verified `TenantScope`; SQL re-checks it with `rag_assert_tenant_key`; service-role-only functions with `SET search_path = ''` |
| V2 Authentication | no new surface | Existing admin guard `checkAdminOrOrgAdmin` on the new routes; Supabase session on uploads; internal routes by shared secret |
| V3 Session Management | no | unchanged |
| V4 Access Control | yes (B, C) | `p_actor` admin check in SQL for writers; `p_access_keys` and `p_access_all` on every reader; RLS on with no policy on every new table; the catalog sentinel, the readiness function and the canary matrix; admin-only validity on uploads (D-38); the embed rule of `effectiveVersionScope` |
| V5 Input Validation | yes (A measurement, B, C) | `zod/v3` strict schemas on routes; generated contracts for the tenant file, the manifest row and the filter; the pattern validator and probe; length and count caps in SQL (22023); check constraints for dates, order and label; a run config accepts only allow-listed switch names and values |
| V6 Cryptography | no | SHA-256 digests for stamps, the hash block and file identity, through `node:crypto` and `hashlib`; nothing hand-rolled |
| V7 Error Handling and Logging | yes | Fixed code words; logs and traces carry ids, counts and codes only, never a pattern, key, alias, label or question |
| V8 Data Protection | yes | Tenant files and corpus text outside the repository; exports written mode 0600 outside the working directory; the measurement record holds counts only |
| V11 Business Logic | yes (C) | Caps on references per question, keys per chunk, expansion count and tokens; one hop |
| V12 Files | yes (C) | Import file size cap (2 MB), export refuses an existing path |

### Known Threat Patterns

| Pattern | Part | STRIDE | Standard mitigation |
|---------|------|--------|---------------------|
| Regex denial of service through a tenant pattern, at save time and on the query path | C | Denial of service | Static rules and the probe at save; worker-only matching with a deadline; a static re-check before every run; input caps; a query lane and an abortable queue; no worker for a tenant without a rule set; a timed-out stage is never retried in the request |
| A key, pattern, alias or version read across tenants | B, C | Information disclosure | `tenant_key` in every predicate and primary key; the row guard trigger; `rag_assert_tenant_key` first; two-tenant tests in both modes, the other mode's key included (G9-X-2) |
| Two documents of one tenant sharing a key through template separators | C | Tampering | `doc_key` and `unit_path` in separate columns; a marker cannot contain `=`; one alias with two keys is reported and treated as unresolved |
| Access-group bypass through the exact leg or the expansion | C | Information disclosure | The access predicate on chunk and document in SQL; the `access_scope_required` guard; canary rows; a visible chunk that cites a restricted unit yields nothing restricted (G9-X-3) |
| Existence oracle: the trace, the hash or the cache key reveals that a restricted unit exists | C | Information disclosure | The state digest is computed from the filtered lookup result, never from the alias table (conflict 9); counts only on the trace |
| Prompt injection through a cited unit | C | Tampering, Elevation of privilege | One hop; a fixed count and token budget; `injection_check` on appended units; the context tagging wrapper; `d.status = 'ready'` only; appended context is never refusal evidence |
| Superseded, quarantined or held text served through a new path | B, C | Information disclosure | `d.status = 'ready'`; current, or history only through `rag_version_history_ok` and the period rule; quarantine and pending-review exclusions stay in the shared filter |
| An anonymous embed visitor sends `as_of` to read superseded text | B | Information disclosure | Honoured only with `RAG_AS_OF_FILTER`, `RAG_VERSION_SCOPE` and `RAG_EMBED_VERSION_SCOPE` all effective; it opens nothing that `versions: 'all'` does not already open for that widget |
| `as_of` used to step outside a restriction; a forged proposal | B | Elevation of privilege, Spoofing | The field only removes versions; the as-of check repeats tenant and groups; the proposal is computed server side, can only narrow, and the caller's filter wins |
| An import-supplied label as a prompt-injection channel | B | Tampering | At most 40 characters, no control characters (constraint and `normalizeVersionLabel`); rendered through `escapeAttr` and `escapeTags` under context tagging. Optional hardening: the shared injection matcher on the label while `RAG_INJECTION_SCAN` is on |
| A non-admin uploader hides or relabels content with validity fields | B | Tampering | Admin-only on the upload routes; refused with a reason otherwise (D-38) |
| A date write on a very large version times out; a malformed date reaches SQL | B | Denial of service | `SET statement_timeout = '60s'` on the setter; dates written before chunks at ingestion; validation before the call; SQL raises 22023, reported as a backend error, never as "information not available" |
| Unauthorised change of rules or aliases | C | Elevation of privilege | The admin guard on routes, the `p_actor` check in SQL, 404 while the switch is off, audit columns |
| Corpus, question, quote or tenant data reaches a commit or a log | A, B, C | Information disclosure | Private directory and bucket; records hold counts; the tracked-file check; fixtures use invented neutral nouns; `check-language-literals` and `check-identifier-domain-words` with the new directory in its scan list |
| A call to the wrong hosted project; a session starts a live step | A, live | Tampering, Elevation of privilege | The target check before every call; one operations line per call; D-21 and D-32: the checkpoint task stops |
| A reading rule or a pattern is changed after a result | A, B, C readings | Tampering | Gates and the private pattern file hashes registered before the run; the helper recomputes every outcome line |
| Provider spend runs away | A | Denial of service | Reservation before each call against one cap of USD 2.00 that the script refuses to raise |
| A scratch package is a look-alike | A | Tampering | Pinned versions of a recorded run; the legitimacy verdicts above; a verification checkpoint before the install; nothing added to the repository |
| `documents.version_label` writable by a client role | outside B | Tampering | An existing gap (no guard trigger names the column) `[CITED: part B, section 1]`; reported to the orchestrator for the security pass, not planned here |

## Environment Availability

| Dependency | Required by | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | every TypeScript plan | yes | v22.23.5 `[VERIFIED: this session]` | — |
| Python, `uv` | contracts, eval gates | yes | Python 3.13.18, uv 0.11.32 `[VERIFIED: this session]` | — |
| `node_modules` (tsx, vitest, PGlite) | running tests | no in this planning container `[VERIFIED: this session]` | — | the executor runs `npm ci` |
| The private bucket of the legal pre-launch project | 09-25 | not reachable from a planning run | — | none: without the Phase 10 access route the readings wait |
| A proxy that holds the embedding key, and an egress decision that covers the use | 09-25, task 3 | not checked `[ASSUMED]` | — | the paid part waits for the owner (D-45); the free readings still close |
| The hosted database of the legal pre-launch project | 09-33 | owner only | — | none |
| Weaviate, Qdrant | none (D-29 routes away) | not needed | — | — |

**Missing dependencies with no fallback:** bucket access for 09-25 (an executor precondition, as for plan 10-07).
**Missing dependencies with fallback:** `node_modules` (install); the embedding key (wait for the owner).

## Assumptions Log

The parts carry their own logs (part C, A1 to A9; part B, A1 to A7; part X, A1 to A9). The ones the plan list rests on, and the ones the synthesis adds:

| # | Claim | Section | Risk if wrong |
|---|-------|---------|---------------|
| S1 | With list weight 2 and the reference configuration (one variant, two lists, reranker none), the named unit is first on at least 95% of the reference items. The arithmetic holds (a first place in `ref:0` at weight 2 scores at least what a chunk first in both other lists scores, `rrf_k` 60); the fixture has not been run | Gates, G9-C-2; open question 1 | The gate fails as a result, not as a reason to tune; the amendment route of D-20 applies only before the run |
| S2 | `tests/rag/agents-guide.test.ts` does not require a line of `AGENTS.md` for a switch that `src/lib/env.ts` gains | Hot files | 09-02 also edits `AGENTS.md` (default lines only) and 09-32 rebases on it |
| S3 | The key rebuild on the legal site ends within about 35 minutes (699 versions at the worker's 3 s deadline) | Owner checkpoints | The checkpoint estimate is recomputed from the dry-run report before the owner starts it |
| S4 | The function names of the phase can be fixed at planning time and do not change during execution | Conflict 4 | A renamed function is unclassified in the sentinel; the renaming plan would have to edit a file 09-07 owns, in a later wave |
| S5 | The eval harness can run the fixture with the query layer on and only date normalisation active (`cap-proposal`) without a paid call | Gates, G9-B-5 | The proposal items move to a unit and e2e test, and G9-B-5 is amended before the run |
| S6 | The harness can strip `as_of` from an item's filters per run configuration with a small change in `eval/harness/run-eval.mts` | Conflict 6a | The control reading R9-CTL is dropped by a dated entry; no gate depends on it |
| S7 | Rule-set and alias functions of migration 1 read no content table, so the sentinel does not see them; if it does, their names are among those 09-07 lists as EXEMPT | Conflict 4 | A red sentinel in 09-06 until 09-07 merges in the same wave |
| C-A1 | A worker thread per query is acceptable on the deployed runtime (22 to 48 ms measured locally) | part C | The resolve stage times out in production and marks requests degraded |
| C-A2, C-A3 | The marker normalization fits real tenants, and tenants can express their units with start-anchored patterns over path elements | part C | Keys merge or stay apart; cheap to change before any tenant has keys |
| B-A1, B-A2 | The cached arm-0 vectors are in the bucket, and the document map holds the validity dates of all 699 versions | part B | A paid fallback of about USD 0.03 inside the cap; or the reading names `as_of: limited by dates` |
| B-A3 | A run started by a type change or a re-parse knows the file hash of the version it replaces | part B | Open question 7 becomes a stated limit |
| B-A7 | About 15 minutes of database time bounds the date write on the stored versions | part B | The checkpoint estimate is wrong; recomputed from the dry run |
| X-A1 | The executor's proxy still injects the Management API token and the OpenRouter key, and the egress decision covers a Phase 9 use | part X | The paid part waits for the owner (D-45) |
| X-A4 | A custom `--golden` run loads an isolated tenant in both fixture modes | part X | 09-05 stops in wave 1; the fallback is items in the main golden file with the re-record procedure of plan 06.2-52, an orchestrator decision |
| X-A5 | `kept` or `context` of a trace is enough for the gate module to see another version's quote | part X | The check of G9-B-3 moves to a `tests/rag-e2e` test |

## Open Questions

These are the points D-35 to D-47 do not answer. Each has a recommendation the planner can take as the default; the orchestrator may overturn any of them before `09-GATES.md` is pushed.

1. **The registered numbers of C: list weight, reserve, expansion limits, and the floor of the first-place rule.**
   - What we know: lists are `dense:<i>` and `lexical:<i>` per variant at weight 1.0 each, and `rrf_k` is 60 `[VERIFIED: src/lib/rag/v2/port.ts:167-183; eval/config/retrieval-params.json, "leg_weights" and "rrf_k"]`. A leg-only first hit at weight 1 scores 1/61, below any chunk that both lists of one variant hold in their top 60 or so; at weight 2 it scores 2/61, level with a chunk that is first in both. Part C wants the weight out of `RetrievalParams` and fixed before the run.
   - Recommendation: weight 2.0, reserve 2 rerank-input places (the terminology default), cited keys read from the top 3 results, at most 3 appended units, 800 tokens. First-place floor 95% under `cap-all-on`. With the query layer on there are more lists and no weight guarantees first place; that case is reported, not gated.

2. **Where "resolved" is decided.**
   - What we know: the state digest must come from the access-filtered result and must exist before the cache key (part C, findings 5 and 11).
   - Recommendation: the lookup call runs in `reference_resolve`; `reference_lookup` reuses its rows. The cost is one indexed SQL call before the cache on requests whose question matches a pattern; R9-LAT reports it.

3. **The reference leg under a plain `versions` scope (`all` or a range).**
   - What we know: CAP-08 names the current version and the `as_of` version. With `p_version_scope` the functions serve any scope, as the exact-id and table legs do.
   - Recommendation: the leg and the expansion follow the effective scope whatever its origin; only the current and the `as_of` case are gated; the documentation says so. D-47 then applies to the leg as it applies to every history hit.

4. **Classification of `RAG_REFERENCE_KEYS`.**
   - Recommendation: `query`, no mechanism (conflict 3a). The alternative, a new mechanism `reindex_references`, needs one plan with a file under `scripts/config-ui/` and the design gate; it fits the deferred management panel.

5. **Filters the leg honours.** Recommendation as part C, open question 4: `effective_on`, `document_ids`, the identifier document filter and the chunking override in SQL; stand down for date range, sources, document types, languages, scopes and invoice filters. The interplay with `RAG_IDENTIFIER_FILTER` is a documented limit.

6. **References without a document name, and numbering that restarts inside containers.** Recommendation as part C, open questions 5 and 6: a reference without a `doc` group is stored as a cited key with the citing chunk's document key and is left unresolved (counted) in questions; restarting numbering is the tenant's modelling choice in its template; no suffix matching in this run.

7. **A new version of unchanged bytes loses its import validity** (part B, pitfall 8).
   - What we know: nothing copies effective dates to a new version today; a type change or a re-parse starts one.
   - Recommendation: one task in 09-23: when a new version of a lineage has the file hash of the version it replaces and that version's origin is `import`, the dates and the label are copied, behind the import switch, with a test. If assumption B-A3 fails, it becomes a stated limit and the command of 09-23 is the repair.

8. **Are appended blocks citable?** Recommendation: yes (part C, assumption A7): they are context blocks, and citation validation only checks that a marker names a block of the request. If the owner wants them non-citable, the labeler skips them and G9-C-5 changes before the run.

9. **Names of the two switches without a fixed name.** Recommendation: `RAG_IMPORT_VALIDITY=false` and `RAG_AS_OF_PROPOSE=false`; the second is effective only with `RAG_AS_OF_FILTER`, `RAG_QUERY_LAYER` and `RAG_QUERY_DATE_NORMALIZE`. Values of `RAG_REFERENCE_EXPANSION`: `off | on`. All five are classified `query`.

10. **Whether 09-16 (expansion) is held back.** The discussion log leaves this to the orchestrator. The plan list isolates it: only 09-30 and 09-31 read it, and G9-C-5 is removed by a dated entry.

11. **The fixture in three languages.** Parts B and X assume `en`, `it`, `zh`; the composition of the gates asks for about 100 items and fifteen documents. Recommendation: keep three (the canary matrix runs three, and marker patterns differ by script); if authoring proves too large for 09-27 and 09-28, the planner splits each by language rather than dropping one.

12. **The scratch package verification** (Package Legitimacy Audit). Recommendation: the orchestrator answers the checkpoint in advance, citing the recorded run of plan 10-07 with the same pins, so that 09-25 does not wait on it.

13. **The assignment text for executors.** The executor brief names another trunk and `.planning/phases/`. Recommendation: the orchestrator's assignment gives the base (`main`) and the phase directory explicitly (part X, open question 6).

## Sources

### Primary (HIGH confidence)

- The three parts, read whole: `09-RESEARCH-C.md`, `09-RESEARCH-B.md`, `09-RESEARCH-X.md`. Their own source lists name every repository file they read.
- `09-CONTEXT.md` (D-10 to D-47), `09-DISCUSSION-LOG.md`, `09-VALIDATION.md` (header), the phase brief.
- `.planning/proposed/v6.0-domain-sites/REQUIREMENTS.md` (CAP-01 to CAP-13, lines 24 to 36), `ROADMAP.md` (Phase 9, lines 109 to 126).
- Opened in this session for the points on which the parts or the brief disagreed: `supabase/migrations/1026_medical_lexical_latency.sql` (11-19, and the list of files that define the two search functions); `supabase/migrations/0936_identifier_document_filter.sql` (950-964, 1085-1112); `supabase/migrations/0986_tenant_doc_types_access.sql` (92-161); `tests/rag-db/access-catalog-sentinel.test.mts` (9-21, 440-470, 480, 513); `tests/rag-db/purge-store-coverage.test.mts` (14-138); `tests/rag-db/access-migrations-apply.test.mts` (20-48); `scripts/ci/check-settings-classification.mjs` (1-60); `scripts/ci/check-rag-boundary.mjs` (165-183); `scripts/config-ui/rag-panels/ingest-impact.js` (mechanism lines); `scripts/config-ui/rag-panels/versions-dates.js` (1458-1470); `config/rag/settings-classification.json` (entries of eight switches); `src/lib/rag/v2/stages/search.ts` (1138-1152, 1228-1247); `src/lib/rag/v2/port.ts` (167-183); `src/lib/rag/fusion/rrf.ts` (24-58); `eval/config/retrieval-params.json`; `eval/fixtures/q62-compare-corpus/manifest.json` (31-37); `eval/harness/q62-fixtures.mts` and `eval/harness/corpus.mts` (the date lines); `.planning/config.json`; the list of migrations that define `rag_access_readiness`, `rag_purge_store_inventory`, `rag_set_document_effective_dates`, `rag_source_recheck`; `git ls-tree origin/plan/calibrated-similarity-floor supabase/migrations` (1034).
- `CLAUDE.md`, `AGENTS.md` (section 6), `.claude/CLAUDE.md`.

### Secondary (MEDIUM confidence)

- Counts, prices and bucket contents taken by the parts from the record of plan 10-07 (`eval/reports/phase-10-live/`); the bucket was not read by any planning run.
- The legitimacy seam's verdicts on the three scratch packages (one run, this session).

### Tertiary (LOW confidence)

- None. No web source was used; the questions are about this repository.

## Metadata

**How this file was made.** The three parts were read whole. Where two parts, or a part and the brief, disagreed on a fact, the file was opened and the lines are quoted in "Conflicts". Claims taken from one part without a disagreement keep that part's verification and are tagged `[CITED]`. The GSD init, graph, research-plan and confidence seams were not used: the brief states the tooling cannot resolve this phase, and no library or web lookup was needed. The package legitimacy seam was used once.

**Confidence breakdown:**
- Standard stack: HIGH. Nothing new; every building block is on trunk and was read by a part.
- Architecture and mechanisms: MEDIUM. Consistent with the precedents and with D-35 to D-47; not built. The registration design of conflict 4 and the off guard of conflict 5a rest on lines read in this session.
- Plan list, waves and file ownership: MEDIUM. File lists come from the parts' own lists; a plan may find one more file, and the hot-file table says who yields.
- Gate wording: MEDIUM. Structural rules are certain to be checkable; the 95% rules and the weight are registered design targets (assumption S1).
- Pitfalls: HIGH for the ones the parts verified in source.
- Estimates of the owner checkpoints: MEDIUM to LOW (assumptions S3 and B-A7); each is recomputed from a dry-run report before the owner starts the step.

**Research date:** 2026-12-06
**Valid until:** the next merge that touches `supabase/migrations/` above 1033, `src/lib/rag/v2/stages/search.ts`, `src/lib/rag/query/filters.ts`, `tests/rag-db/access-catalog-sentinel.test.mts` or the `LATER_PIN_ADDITIONS` map; otherwise 30 days for the design and 14 days for the repository mechanisms. The vendor price is read again on the day of the paid step.
