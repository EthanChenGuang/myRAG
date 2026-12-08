# Phase 9: Structure, Time & Reference Capabilities - Context

**Status:** PROPOSED. Decisions D-01 to D-09 are the context of plan 09-01, the chunking-profile retire and purge command (Phase 9 request 22 of `08.1-PHASE9-REQUESTS.md`), gathered on 2026-12-04; they stand unchanged. Decisions D-10 to D-52 are the phase's own detailed planning (CAP-01 to CAP-12), added on 2026-12-06 after plan 10-07 delivered the baseline failure report (D-52 on 2026-12-07).
**Gathered:** 2026-12-04, by the planning session of branch `plan/chunking-cleanup` (base `plan/medical-chunking` at `0f0352fa`)
**Mode:** auto (no question asked). The decisions are the orchestrator's brief to this session (`session_01Jf64a4whAqBZZohmEdvkMm`, 2026-12-04), which relays the owner's acceptance of recommendation C-S7 (`08.1-OWNER-POINTS.md`, relayed answers table: "a domain-neutral cleanup command (Phase 9 request 22); the deletion itself stays an owner checkpoint"). They are recorded as relayed, not as the owner's direct words.
**Phase planning gathered:** 2026-12-06, by the planning session of branch `plan/phase-09` (base `main` at `3fa5ed01`, plus the merge of `exec/10-07` at `3a55c145` for the evidence: its SUMMARY and its checkpoint record `34a42f32`)
**Phase planning mode:** auto (no question asked). D-10, D-13 to D-17 and D-19 to D-24 are the orchestrator's brief to this session (`session_01Jf64a4whAqBZZohmEdvkMm`, 2026-12-06), an orchestrator decision under the owner's standing authority (the owner said at 11:43Z that they are away and that the sessions go on by their own recommendations). It is not an owner signature and the owner may overturn it. D-11, D-12 and D-18 are this session's reading of that brief, and D-25 to D-34 are this session's recommendations on points the brief left open; each of them is listed in `09-DISCUSSION-LOG.md` with the alternative that was not taken.

<domain>
## Phase Boundary

Plan 09-01 is product code on trunk: one operator command, its SQL functions in one new migration, and their tests. It is domain-neutral: no site, tenant, corpus or profile id of any deployment appears in `src/`, `scripts/`, `tests/`, `config/` or `supabase/`. It is planned ahead of the rest of Phase 9 because the owner accepted C-S7; it depends on no CAP requirement and no CAP requirement depends on it.

Why it exists (from `08.1-30-RESEARCH.md`, sections "Cleanup: what exists and what does not", "Runtime State Inventory", pitfalls 1 and 6): the product has no command or function that retires a chunking profile or deletes its rows. `retired` is a status value nothing writes. `chunking_profiles` is keyed `(id, doc_type)` and has no tenant column. On one deployment, by counts relayed on 2026-12-04 and not verified by this session, roughly six sevenths of the rows in the one `document_chunks` HNSW index are variant rows of six inactive profiles plus rows that are not current, and the dense leg, which filters after the index scan, likely comes back short. Those numbers size the problem; they are not a test input and never enter the repository as fixtures.

This planning session wrote plans only: no product code, no database access, no paid call, no pull request.

### The phase (CAP-01 to CAP-12), planned on 2026-12-06

Phase 9 is product code on trunk: generic, domain-neutral capabilities for documents made of numbered units that exist in several dated versions and cite one another. Three capabilities come from the legal gap analysis (`.planning/research/legal/GAP-ANALYSIS.md`, section 4): A, unit integrity (CAP-01 to CAP-03); B, version awareness (CAP-04, CAP-05, optional CAP-12); C, reference resolution (CAP-06 to CAP-09). CAP-10 is the proof. Every pattern, template, alias and key is tenant data kept outside the repository.

What the baseline of plan 10-07 showed (`eval/reports/phase-10-live/baseline-eval.md`; golden v1 DEV, 233 answerable items, machine-read, no human review):

- 26 arm-0 misses at rank 10. Causes by rule G4-7: reference not matched 3, not retrieved at 50 9, retrieved below 10 14, wrong version 0, unit split 0.
- Rule G4-8 confirms capability C only: 3 of 26 misses (11.5%), which is every `norm_reference` miss (3 of 3). The count is small.
- Capability B is not confirmed by the misses rule, but `version@1` is 0.115 for arm 0 on the 26 `point_in_time` items (the asked past version first on 3 of 26; BM25 0.462; RRF of BM25 with `voyage-law-2` 0.577). The misses rule cannot see this, because a current-version chunk of the article in the top 10 counts as a hit.
- Capability A has no evidence: unit split reads 0 because every frozen quote fits one chunk (quotes were kept under 60 words), so the set cannot show splits.
- The `point_in_time` (26) and `norm_reference` (27) DEV slices are below 30 items and machine-read (the `point_in_time` type had a high machine error rate, G3-5). Their readings are report only.
- The largest measured gain is the hosted reranker (Voyage `rerank-3` or `rerank-3-lite`: Recall@10 up to +0.099, MRR +0.235), which the v2 site arms of Phase 10 already hold.

This planning session wrote planning files under `.planning/` only: no product code, no migration file, no database access, no paid call, no pull request.
</domain>

<decisions>
## Decisions

### Request 22 (plan 09-01)

- **D-01: One plan, on trunk, domain-neutral.** One plan delivers a retire command for a chunking profile and a purge of rows that serve nobody. It is a Phase 9 capability (request 22); the phase and plan number follow the repository's conventions.
- **D-02: Command surface.** The command extends the existing chunking CLI, in the shape `npm run rag:chunking -- retire --profile <id> [--tenant <key>] [--dry-run | --apply]`, plus a purge of stale rows (rows of versions that are not current). The exact subcommand and flag names are the planner's, within the repository's CLI conventions.
- **D-03: Report first.** Every destructive path prints a report with counts before it changes anything and counts after it has run. Without `--apply` the command stops after the report, with the exit code the repository's report-first commands use. `--dry-run` only counts.
- **D-04: Tenant guard, service role, migration.** Every new SQL function is service_role only and checks the tenant key the way the repository's tenant guard does. The schema change is one idempotent migration in the next free number; `1026` is taken on trunk. The number is reserved after a scan of every origin branch and of the migration map.
- **D-05: Derived stores and external vector stores.** The purge reaches every store that holds rows derived from the deleted chunks, through the purge hooks or the store inventory, and the copies in Weaviate and Qdrant through the vector sync outbox.
- **D-06: Refusals.** The command refuses the active profile, and any profile that a running rollout or a comparison arm reads.
- **D-07: Tests in both tenancy modes.** The tests run against the single-tenant and the multi-tenant schema.
- **D-08: Index and storage guidance.** The plan gives the operator the REINDEX and VACUUM guidance that makes the deletion effective for the vector index, and says what each step locks.
- **D-09: Owner checkpoint for the live apply.** Applying the migration to a live database and running the purge with `--apply` on it are the owner's steps, behind a checkpoint that asks for a backup note first. A purge cannot be undone. No session starts either.

### Phase scope and order (orchestrator decision of 2026-12-06; D-11, D-12 and D-18 are this session's reading of it)

- **D-10: Order C, B, A.** The capabilities are planned and built in this order: C, reference resolution; B, version awareness; A, unit integrity. This replaces the order the gap analysis suggested before the baseline (A, B1, C1 to C3, B2, C4).
- **D-11: C is planned in full.** CAP-06 (tenant reference patterns and the document-key alias table), CAP-07 (reference keys on chunks, with the rebuild command), CAP-08 (the exact reference leg) and CAP-09 (one-hop expansion) each get plans. C is the only capability rule G4-8 confirms, and its confirmation rests on 3 items; the plans say so and promise no gain on the real set.
- **D-12: C does not wait for A.** Reference keys are built from structure the chunks store today (the document key, and the unit path that the stored section path gives), so C works at the granularity of whole-line sections without `RAG_UNIT_LOCATORS`. When A is built later, its inline unit paths extend the same key by further elements; the key format, its storage and its functions are designed now so that this needs no second schema change. CAP-07's words "unit path from CAP-02" are met at section granularity in this run and at inline-unit granularity when A is built.
- **D-13: B is planned in full, with a registered `version@1` reading.** CAP-04 (import-supplied validity) and CAP-05 (point-in-time retrieval) each get plans. Because the misses rule G4-7 cannot see a wrong version that sits beside a current-version hit, a `version@1` reading for B is registered in `09-GATES.md` before any run: what is measured, on which items, with which candidate set, and what each outcome is called. CAP-12 (history vectors) stays an owner decision and is not planned (this session's reading); the B reading reports the lexical-only case and the case with dense vectors for superseded versions side by side, which is the measured evidence CAP-12 asks for.
- **D-14: A is a measurement plan first.** No evidence for A exists, so this run writes one measurement plan for A and no build plan. The measurement reads what the golden set cannot show (how sections of the real corpus are split into chunks, what the later pieces lose, and what a repeated lead-in changes in memory), against a reading registered in `09-GATES.md` before it runs. The build plans of CAP-01, CAP-02 and CAP-03 are written by a later planning run, and only if the registered reading says `A: confirmed`. Until then those three requirements are carried by the measurement plan, and the plan index declares the build as not planned, with the reading it waits for.
- **D-15: Small slices are report only.** The `point_in_time` and `norm_reference` DEV slices hold fewer than 30 items and are machine-read. No reading on them gates anything in this phase: they are recorded with their interval and their weight. What gates is the synthetic fixture (CAP-10) and the off-equals-today proof.
- **D-16: Phase 10 does not change.** The candidate models and plans 10-08 to 10-23 are untouched, and no plan of this phase edits a file of the Phase 10 directory, `10-GATES.md` included. The capability arms on the legal site stay Phase 10's arm 7 under its rules G17-1 to G17-6 (new caps registered there and approved by the owner before those arms run); they are planned by a later `/gsd-plan-phase 10` run. Phase 9 ends with a hand-off note that names the switches, the commands and the tenant files those arms need.
- **D-17: No plan for the reranker.** The hosted reranker is the largest measured gain and is already in the v2 site arms. This phase plans nothing for it.
- **D-18 [informational]: Optional and foreign items stay out.** CAP-11 (structured markup input) stays deferred. CAP-12 stays an owner decision (D-13). CAP-13 is delivered (plan 09-01). The capability requests 1 to 21 of `08.1-PHASE9-REQUESTS.md` are not CAP requirements of this roadmap entry and are not planned here.

### Rules every plan of the phase follows (orchestrator decision of 2026-12-06)

- **D-19: Every new behaviour sits behind a switch that defaults to off, and off equals today.** The switch names the requirements fix are kept: `RAG_AS_OF_FILTER` (CAP-05; needs an effective `RAG_VERSION_SCOPE`), `RAG_REFERENCE_KEYS` (CAP-06 to CAP-08), `RAG_REFERENCE_EXPANSION` (CAP-09; `off` by default), and `RAG_UNIT_LOCATORS` (CAP-01; not built in this run). CAP-04 names no switch; under this rule import-supplied validity gets one of its own, default off, and with it off a manifest row or upload request is handled exactly as today whether or not it carries the new fields. An unmet need (a switch whose prerequisite is off) logs one `[RAG Config]` warning and turns that feature off. Off is proven, not asserted: a defaults-equal test, both fixture modes equal to the committed baselines with paired differences zero, no new column holding a value, and a retrieval configuration hash that gains a key only for a non-default value.
- **D-20: Gates are registered before any run.** `09-GATES.md` is written by this planning run and pushed with the plans. It holds every reading and gate of the phase: the off-identity proof, the fixture gates of CAP-10, the `version@1` reading of B, the reference reading of C, and the measurement reading of A. A rule may change only before the run it governs, with the reason and the state at that moment written into the file; a rule is never changed after a result exists.
- **D-21: Paid and live steps are owner checkpoints with a written estimate.** A step that spends money, or that changes a deployed site or a hosted database (a migration apply, a deployment, a deployment value, any write to a hosted database or bucket), is started by the owner from a checkpoint that carries the estimate in writing, an upper bound, with the price source. One exception: a paid step that changes nothing on any site and whose estimate is certain and under USD 3.00 for the whole step may run automatically, with an estimate line before it and an actual-cost line after it in the plan's record. A step is never split to get under the limit. Free reads (a read-only query, a download from the private bucket, a dry run that writes nothing) may be started by a session.
- **D-22: No production writes.** No plan reads or writes general production or the medical project. Every step that touches a hosted project asserts first that the target reference equals the legal pre-launch reference recorded by plan 10-01 and differs from both of those (Phase 10 D-01), and every call is one line in an operations record.
- **D-23: Migration numbers.** Before a migration file is created, the executor fetches every origin branch, lists the numbers used on all of them, takes the next free number above 1033, and commits and pushes a placeholder file at once so that other sessions see the number. The planning scan of 2026-12-06 over 1,438 origin branches found the highest number to be 1034 (`1034_similarity_floor_calibration.sql` on `origin/plan/calibrated-similarity-floor`; trunk ends at 1033; 1019 stays reserved), so the phase's numbers start at 1035. This planning run edits `.planning/` only and creates no file under `supabase/`: the plans name each migration by its role and a candidate number, and the executor's scan decides the number that is used.
- **D-24 [informational]: This planning run edits `.planning/` only.** Product code, tests, config, migrations and documentation outside `.planning/` are written by the executors of the plans.

### Rules this session adds (recommendations)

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

### Adjustments after research (2026-12-06; this session's recommendations; they override the rest where they differ)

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
- **D-46: Documentation corrects what research found stale,** including the sentence of `AGENTS.md` on the newest search function bodies (they are in 1026 on the planning base; D-52 names the newest file since the merge of `main` 789f50a2).
- **D-48: The remaining open questions of `09-RESEARCH.md` are decided as that file recommends** (list weight and reserve, expansion limits, switch names `RAG_IMPORT_VALIDITY` and `RAG_AS_OF_PROPOSE`, the `query` classification of `RAG_REFERENCE_KEYS`, the filters the leg honours, carry-forward of import validity). The numbers among them are registered in `09-GATES.md` before any run. The expansion plan is written and may be held back by the orchestrator without touching another plan. The scratch packages of the readings plan are checked at a verify checkpoint before they are installed.
- **D-49: Migration numbers start at 1036 (orchestrator correction of 2026-12-06, about 17:15Z; it replaces the start number of D-23).** 1034 (`exec/04-48`) and 1035 (`fix/lexical-leg-bounded-rank`: the bounded lexical leg of `hybrid_search_chunks`, on the 1026 body) are taken. This phase redefines no search function; if a plan ever did, it would build on the 1035 body. The executor's scan still decides each number and pushes the placeholder at once. D-52 updates the newest body: 1043 since 2026-12-07.
- **D-50: Migration numbers start at 1037 (orchestrator correction of 2026-12-06, about 17:43Z; it replaces the start number of D-49).** 1036 is taken by `fix/bm25-first-pass-bounded` (it redefines `rag_bm25_search_chunks` on the 1026 body). Any redefinition by this phase of `rag_bm25_search_chunks` would build on the 1036 body, and of `hybrid_search_chunks` on 1035; the phase plans none. Candidate numbers are 1037 to 1041; the executor's scan decides. D-52 updates the taken numbers (1042 and 1043) and the newest bodies (1043 for both) since 2026-12-07.
- **D-51: Superseded versions without a document key are a stated limit of this run.** The Phase 3.3 attribute import reaches current versions only, so a superseded version stored before its document key was imported has no unit keys, and the 09-14 rebuild counts it as `without document key`. A reference to such a version under `as_of` then resolves nothing and changes nothing (D-40). The documentation (09-32) and the hand-off note state it, and 09-33 records the count on the legal pre-launch project. Writing keys for superseded versions is a later decision, not planned here.
- **D-52: 1042 and 1043 are on `main` (merged into this branch with `main` 789f50a2 on 2026-12-07; orchestrator note after plan check 3, B3-1, W3-1, W3-2).** 1042 (`1042_lexstats_timeouts.sql`) sets `statement_timeout` on `rag_lexstats_rebuild` and `rag_lexstats_check`; 1043 (`1043_lexical_gather_bounded.sql`) redefines `hybrid_search_chunks` and `rag_bm25_search_chunks` on the 1035 and 1036 bodies, so 1043 now holds the newest body of both. The re-run chain on `main`: after re-running 0936 or 0938, re-run 1026; after re-running 1026 (or a file whose rule re-runs it: 0932, 0936, 0938), re-run 1035, 1036 and then 1043; after re-running 1035 or 1036, re-run 1043; a later redefinition of either function builds on the 1043 body. The candidates 1037 to 1041 are unaffected (both numbers lie above them), and no plan of this phase redefines either function, so 1043, applied later in number order, overwrites nothing of the phase. 09-32 names 1043 in the `AGENTS.md` sentences on the newest bodies; 09-33 adds 1042 and 1043 to the apply list. D-46, D-49 and D-50 stand as written for their dates; where they name the newest body, this decision replaces it.
- **D-47: Found outside the phase, not planned here:** with `RAG_SOURCE_RECHECK=true` a non-current `versions` scope drops superseded hits today. It is reported to the orchestrator as a debug item.

### Claude's discretion

- Whether retire and purge are one subcommand or two, the batch size and the batching mechanism, the report format, and the function names.
- Whether the command needs an environment switch at all: it does nothing unless an operator invokes it with `--apply`.
- The requirement id the plan carries (Phase 9 has no CAP id for request 22).

For the phase (D-10 to D-34):

- The smallest mechanism for each requirement. In particular: whether `as_of` is served by the existing version-scope date range of Phase 4.2 or needs a new filter argument on the search functions; how a unit path is derived from the stored section path; where keys and cited keys are stored (columns on chunks or a table of their own); whether the reference leg is a new SQL function or reuses the identifier index.
- Names of tables, functions, commands, routes and of the switch for import-supplied validity.
- The number of plans, their waves and their split, within the order of D-10. Plans of B that share no file with plans of C may run in the same wave.
- Whether the measurements of A, B and C are one plan or several, and which of them needs a paid call (D-21 decides who starts it).
- The layout of the synthetic fixture and of its golden items, and whether a version-aware metric is added to the eval report or the fixture's evidence ids carry the version.
</decisions>

<specifics>
## Specifics

- The registered `version@1` of plan 10-07, for the expectation written in advance: on the 26 `point_in_time` items with the superseded versions in the candidate set, arm 0 (stored `text-embedding-3-small`) 0.115, BM25 0.462, `BAAI/bge-m3` 0.308, `voyage-law-2` 0.308, `Qwen3-Embedding-8B` 0.231, RRF of BM25 with arm 0 0.308, RRF of BM25 with `voyage-law-2` 0.577. Recall@10 of the type is 0.673, the weakest of the seven types.
- `ref_exact@1` on the 27 `norm_reference` items: arm 0 0.741, BM25 0.481. Recall@10 of the type 0.889 for arm 0.
- On the site, superseded versions have no vectors: owner-confirmed design D-58 removes them at publish (41,878 current chunks have a stored vector, 20,919 superseded chunks have none). Point-in-time retrieval of a past version is therefore lexical-only on the site until CAP-12 is decided.
- The legal tenant files for the capability arms exist privately since plan 10-10 (`eval/golden/private/legal/tenant/phase9/`: `unit-addresses.jsonl` 677 rows, `alias-seed.csv` 677 rows, `validity-fields.csv` 699 rows; bucket copy `eval-artifacts/legal-tenant/2026-12-04/`). Their generator `tenant_files.py` is on `ops/orchestrator-briefs` under `eval-legal/`. They are examples of what tenant input looks like; the product formats are defined by this phase and are domain-neutral.
- The export of plan 10-07: 62,797 chunks (41,878 of 677 current document versions, 20,919 of 22 superseded versions), with chunk id, document id, lineage, version, current flag, source key, document and chunk validity dates, chunk index, section path, content and chunking profile.
</specifics>

<deferred>
## Deferred

- A Config UI panel for retire and purge.
- Any automatic cleanup at publish, at activation or on a schedule.
- Per-tenant chunking profiles (a tenant column on `chunking_profiles`).
- The cleanup of a named deployment: it is the owner's run of this command, recorded by plan 08.1-32 under rule G32-9, and no part of plan 09-01.

Deferred by the phase planning of 2026-12-06:

- The build of capability A (CAP-01, CAP-02, CAP-03): written by a later planning run if the measurement reads `A: confirmed` (D-14).
- CAP-11, structured markup input: deferred by default.
- CAP-12, history vectors for superseded versions: an owner decision, after the B reading (D-13).
- The capability arms on the legal site (Phase 10 arm 7, rules G17) and any second scorecard with them: a later `/gsd-plan-phase 10` run (D-16).
- A Config UI panel to manage reference patterns, aliases and keys (D-30).
- Reference keys and `as_of` on Weaviate and Qdrant (D-29).
- Capability requests 1 to 21 of `08.1-PHASE9-REQUESTS.md` (D-18).
- Any change of a repository default or of a site setting: this phase ships every switch off.
</deferred>

<canonical_refs>
## References

- `.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/08.1-PHASE9-REQUESTS.md`, row 22
- `.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/08.1-OWNER-POINTS.md`, section "D-58", checkpoint C-S7 and the relayed answers table
- `.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/08.1-30-RESEARCH.md`, sections "Cleanup: what exists and what does not", "Runtime State Inventory", "Common Pitfalls" 1, 3 and 6
- `.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/08.1-GATES.md`, rule G32-9 (what the owner's cleanup record reads) and G30-12
- `.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/08.1-32-PLAN.md`, task 3 (the hand-off `handoffs/08.1-32-profile-retire-purge.md`, not written yet)
- `AGENTS.md`, section 6 (chunking profiles, purge hooks and store inventory, vector sync, rollouts, migration re-run rules)

For the phase (D-10 to D-34):

- `.planning/proposed/v6.0-domain-sites/ROADMAP.md`, "Phase 9: Structure, Time & Reference Capabilities" (goal, success criteria 1 to 6, live verification)
- `.planning/proposed/v6.0-domain-sites/REQUIREMENTS.md`, section "Generic structure, time and reference capabilities (CAP)" (CAP-01 to CAP-13)
- `.planning/research/legal/GAP-ANALYSIS.md`, sections 2 to 4 (needs and coverage, item notes, capabilities A to D)
- `.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/10-07-SUMMARY.md` and `eval/reports/phase-10-live/baseline-eval.md` (the evidence: tables, misses, G4-7 and G4-8 readings, the checkpoint answer)
- `.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/10-GATES.md`, rules G4-7, G4-8, G9-6, G11-6 and G17-1 to G17-6, and the vocabulary rules V-11 to V-15 (spend, preflight, who starts a step, write runs)
- `.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/10-10-SUMMARY.md` (the tenant files prepared for the capability arms, counts and hashes)
- `.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/10-CONTEXT.md`, decisions D-01 to D-05 (projects, access route, no text in git, domain neutrality) and D-30 (canonical keys)
- `AGENTS.md`, section 6: "Templated collections (Phase 3.3)" (section rules, pattern worker, attributes), "Retrieval tuning (Phase 4.2)" (version scope, identifier index and filter, D-58), "Language support and ingestion hardening (Phase 3.2)" (effective dates, version labels of Phase 5.2), "Document access groups (Phase 4.3)", "True BM25 lexical scoring (Phase 4.4)" (filter parity of the two search functions), "Query layer and semantic cache (Phase 6)" (date normalisation, cache bypass), "Source deletion sync and purge (Phase 6.3)" (purge store inventory)
- `briefs/executor-brief.md` on `ops/orchestrator-briefs` (the rules an executor of these plans works under: gates, migration scan, security, TDD)
</canonical_refs>
