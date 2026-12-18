# Phase 4 Plan Index

45 plans in 14 waves. Plans in the same wave share no file in `files_modified`, and every file touched by two plans in different waves is ordered by a `depends_on` path. Every plan runs after Phase 3 is complete (cross-phase dependencies are named in each plan's objective). The phase tracer is 04-19 Task 1 (eval route to runRetrieval v2 to the pgvector backend to RRF to the renderer). Live-service checks are the three checkpoints of 04-43; everything else is automated (see `04-VALIDATION.md`).

Execution note for wave 1: 04-05, 04-06 and 04-07 share no file, but each runs tests that build PGlite databases through createFixtureDatabase, which applies every file in `supabase/migrations/` and the role shim 04-05 changes. Run them in separate worktrees. `.planning/config.json` sets `workflow.use_worktrees` to false, so in one working tree run 04-05 to completion first, then 04-06, then 04-07, never two at once; 04-01 to 04-04 may run alongside. Each of the three plans carries the same note.

## Waves

| Wave | Plans | Theme |
|------|-------|-------|
| 1 | 04-01, 04-02, 04-03, 04-04, 04-05, 04-06, 04-07 | Contracts and mintScope lower-casing; env switches and config; tokenizer v2; Pydantic contracts and initial config files; PGlite roles; lexical index SQL; parents, chunking-profile schema, tenant-key guard |
| 2 | 04-08, 04-09, 04-10, 04-11, 04-12, 04-13, 04-14, 04-15, 04-16 | Trace counts; Cohere and Voyage adapters; local_bm25 and fake reranker; RRF and dedupe; context helpers and compression; refusal gate and floor; query filters; `hybrid_search_chunks`; `rag:relex` |
| 3 | 04-17, 04-18, 04-44, 04-45 | pgvector adapter, registry, conformance suite, startup checks; selective-filter database and its report mode; retrieval params, profile settings, config hash and active chunking cache; rerank text and reranker selection |
| 4 | 04-19 | Tracer: first end-to-end v2 path (uses the 04-44 params and hash) and the search-group behaviour |
| 5 | 04-20, 04-21, 04-22 | Query group and refusal stage with strict routing; eval route, harness run configs, chat and embed filters; context stage |
| 6 | 04-23, 04-24, 04-25, 04-26, 04-27 | Rerank stage; translation seam; retrieval sweep; report slices, bounds and latency budgets; expand_parents |
| 7 | 04-28, 04-29, 04-30, 04-31, 04-37 | Voice under v2; exact-id third list and invoice filters; refusal calibration tool; parent-child chunker, writer, dual-write; doc types and selective_filter golden items |
| 8 | 04-32, 04-38, 04-41 | `rag:rechunk`; no-answer, cross-language and clause golden items with re-baseline; two-tenant matrix over every v2 path |
| 9 | 04-33, 04-39 | Chunking activation and rollback gates, validator parity, `rag:chunking`; fixture sweep and calibration runs |
| 10 | 04-35 | Chunking sweep, decide command, fixture report and decision |
| 11 | 04-34, 04-40 | Admin routes (chunking profiles, report, refusal status); final D-28 comparison tool and run |
| 12 | 04-36, 04-46 | Config UI panels (chunking profiles, refusal calibration); gap closure for 04-40 rule (b) (refusal at matched false refusal, paired category rule) |
| 13 | 04-42 | Fold migrations into setup files, full gates with defaults, AGENTS.md |
| 14 | 04-43, 04-47 | Live verification checkpoints (autonomous: false); gap closure for 04-VERIFICATION (search_path '' migration 0425 folded after 0424, frontend design gate scoped to UI plans, 04-02 design record) |

## Requirement coverage

| Requirement | Plans |
|-------------|-------|
| RET-01 | 04-01, 04-17, 04-19, 04-40, 04-41, 04-42 |
| RET-02 | 04-06, 04-11, 04-15, 04-17, 04-19, 04-29, 04-40, 04-42 |
| RET-03 | 04-03, 04-06, 04-15, 04-16, 04-17, 04-40, 04-42, 04-43 |
| RET-04 | 04-01, 04-05, 04-07, 04-15, 04-17, 04-41, 04-42, 04-43, 04-47 |
| RET-10 | 04-02, 04-04, 04-15, 04-18, 04-26, 04-37, 04-40, 04-42, 04-43 |
| DATA-08 | 04-02, 04-04, 04-14, 04-15, 04-17, 04-20, 04-21, 04-29, 04-37, 04-41, 04-42 |
| RNK-01 | 04-09, 04-10, 04-23, 04-40, 04-42, 04-43, 04-45 |
| RNK-02 | 04-04, 04-21, 04-25, 04-39, 04-42, 04-43, 04-44 |
| RNK-03 | 04-12, 04-22, 04-40, 04-42 |
| RNK-04 | 04-12, 04-22, 04-40, 04-42 |
| RNK-05 | 04-04, 04-08, 04-13, 04-20, 04-21, 04-26, 04-30, 04-34, 04-36, 04-38, 04-39, 04-40, 04-42, 04-43, 04-46 |
| RNK-06 | 04-02, 04-09, 04-13, 04-23, 04-26, 04-42 |
| CHK-03 | 04-07, 04-27, 04-31, 04-33, 04-35, 04-38, 04-40, 04-41, 04-42 |
| CHK-04 | 04-04, 04-07, 04-31, 04-32, 04-33, 04-34, 04-35, 04-36, 04-42, 04-43, 04-47 |
| CHK-05 | 04-04, 04-26, 04-34, 04-35, 04-36, 04-42, 04-43 |
| LAT-01 | 04-08, 04-11, 04-19, 04-24, 04-25, 04-28, 04-39, 04-42, 04-44 |
| LAT-02 | 04-02, 04-23, 04-26, 04-28, 04-40, 04-42, 04-43, 04-44, 04-45 |
| XLG-03 | 04-10, 04-13, 04-14, 04-20, 04-23, 04-24, 04-30, 04-38, 04-39, 04-40, 04-41, 04-42, 04-43, 04-45, 04-46 |

## Decision coverage (04-CONTEXT.md)

| Decision | Implemented in | Decision | Implemented in |
|----------|----------------|----------|----------------|
| D-01 | 04-01, 04-17, 04-41 | D-18 | 04-04, 04-30, 04-38, 04-39 |
| D-02 | 04-11, 04-19 | D-19 | 04-01, 04-08, 04-13, 04-20, 04-21 |
| D-03 | 04-17 | D-20 | 04-07, 04-27, 04-31, 04-41, 04-42 |
| D-04 | 04-05, 04-06, 04-07, 04-15, 04-42 | D-21 | 04-04, 04-07, 04-31, 04-32, 04-33, 04-34, 04-35, 04-36, 04-44 |
| D-05 | 04-14, 04-15, 04-20, 04-21, 04-29, 04-37, 04-41 | D-22 | 04-01, 04-10, 04-12, 04-15, 04-23, 04-24 |
| D-06 | 04-02, 04-15, 04-18, 04-40 | D-23 | 04-02, 04-03, 04-11, 04-17, 04-19, 04-21, 04-31, 04-35, 04-42 |
| D-07 | 04-03, 04-06, 04-17 | D-24 | 04-01, 04-02, 04-13, 04-19, 04-27, 04-29, 04-44 |
| D-08 | 04-03, 04-06, 04-16 | D-25 | 04-19, 04-26, 04-28, 04-44 |
| D-09 | 04-01, 04-09, 04-10, 04-23, 04-45 | D-26 | 04-04, 04-26, 04-37, 04-38 |
| D-10 | 04-02, 04-23, 04-45 | D-27 | 04-09, 04-10 |
| D-11 | 04-09, 04-13, 04-23 | D-28 | 04-21, 04-39, 04-40, 04-42, 04-46 |
| D-12 | 04-02, 04-04, 04-19, 04-25, 04-39, 04-44 | D-29 | rollout order across all plans |
| D-13 | 04-08, 04-11, 04-19, 04-24 | D-30 | 04-13, 04-20, 04-23, 04-34, 04-42 |
| D-14 | 04-04, 04-21, 04-25, 04-39 | D-31 | 04-20, 04-41 |
| D-15 | 04-12, 04-22, 04-27 | D-32 | 04-26, 04-38 |
| D-16 | 04-12, 04-22 | D-33 | 04-01, 04-41 |
| D-17 | 04-04, 04-13, 04-30, 04-34, 04-36, 04-39 | | |

Deferred ideas (filter UI, stemming, MMR, removing legacy voice heuristics, per-tenant chunking pointers, SQL BM25) appear in no plan.

## ROADMAP success criteria

| # | Shown by |
|---|----------|
| 1 | 04-15, 04-17 (zh/en/it exact terms on `legs.lexical`, filters before search, anon refused); 04-43 Task 1 live |
| 2 | 04-09, 04-10, 04-45, 04-23 (switchable rerankers, enlarged pool, failure keeps fused order and turns refusal off) |
| 3 | 04-12, 04-22 (edges, merge, budget; compression only when on) |
| 4 | 04-25, 04-30 (tools), 04-39 (fixture runs and refusal outcome); 04-43 Task 3 live |
| 5 | 04-17 (conformance), 04-40 (no language slice beyond noise) |
| 6 | 04-27, 04-31, 04-38 (clause items), 04-40 (clause-slice gain, no other drop) |
| 7 | 04-11, 04-44, 04-19, 04-24, 04-28 (parallel variants, dedupe, cap, voice budget) |
| 8 | 04-24, 04-38, 04-39, 04-40 (translated lexical path and local_bm25; cross-lingual calibration) |
| 9 | 04-31 to 04-36 (configure, validate, build side by side, activate, roll back, sweep report, recorded decision) |
| 10 | 04-18 (including its `--report` mode), 04-37, 04-40 (selective_filter category, iterative scan off and on, exact path equals exact search) |
| Live | 04-43 |

## Audit notes (this revision)

- 04-01 to 04-32: structure, frontmatter and endings valid (no truncation). Fixed: 04-03 and 04-12 acceptance greps whose literal tripped the exact-count rule; 04-31 now depends on 04-19 (it reads `src/lib/rag/chunking/active.ts`); 04-04 ChunkingSweepReport gains a per-profile gate block and ChunkingDecision gains gate_passed, regressions and build_run_id (needed by the 04-33 activation gate); 04-18 and 04-27 now point to 04-40 as the final comparison.
- New: 04-33 to 04-43 close D-21 (activation, admin routes, sweep, Config UI), D-26 and D-32 (golden additions in two plans), success criterion 4 runs, D-28 (comparison), a cross-tenant matrix over every v2 path, phase close and live verification.
- Admin auth follows the Phase 3 plan-check W1 decision: every `/api/rag/admin/*` route in 04-34 gates with the merged S7 guard (`checkAdmin` / `requireAdminOrDeny` in `src/lib/admin-route-auth.ts`: signed `admin_session` cookie, else the `requireRagAdmin` session or Bearer path); the Config UI panels in 04-36 use the 03-43 `rag-fetch.js` helper with that cookie. No other credential path.
- Golden and corpus changes (04-37, 04-38) prove "zero paired differences on old items" by comparing `.items[id]` between the previous and the re-recorded baselines in both modes, because the gate refuses any run whose corpus or golden hash differs from its baseline.
- Remaining warnings: 04-07, 04-15, 04-31 and 04-42 carry `one-way` reversibility without a `checkpoint:decision`; D-04 and D-20 settle those one-way doors in CONTEXT, so no checkpoint is added.

## Revision after plan-check pass 1

- Blocker 1 (04-33 and `maxInputTokens`): 04-33 now owns the field. `src/lib/rag/embeddings/registry.ts` and `tests/rag/embeddings/registry.test.ts` are in its `files_modified`; Task 2 adds `maxInputTokens` to each of the three registered providers (OpenAI 8191, Voyage 32000, Qwen3 32768) and `maxInputTokensFor`, with no conditional wording; acceptance `grep -cE "maxInputTokens:[[:space:]]*[0-9]+" registry.ts` >= 3. To keep every task at five files or fewer, profile-ops moved from Task 2 to Task 3 (tested in `tests/rag-db/chunking-cli.test.mts`). No other plan touches `registry.ts`; wave 9 partner 04-39 does not.
- Warning 2 (04-42): Task 1 now has named per-mode cases (`single-tenant setup ...`, `multi-tenant setup ...`) for clean apply on fresh PGlite, equality with the migrated schema and idempotent re-application; acceptance runs each mode alone through `--test-name-pattern` and requires `# fail 0` and at least 3 passed. 04-42 Task 2 records both runs in its SUMMARY and 04-43 Task 1 has that as a precondition.
- Warning 1 (context pressure): the flagged plans had 3 tasks each, not 4 (`verify plan-structure` reports task_count 3 for each; a count of 4 matches counting the `<tasks>` wrapper too), but 04-19 (95K estimate), 04-23 and 04-40 split cleanly without moving any existing wave. 04-19 Task 2 became 04-44 (wave 3, 2 tasks), 04-23 Task 1 became 04-45 (wave 3, 2 tasks), and 04-40 Task 2 (selective-filter `--report` mode) moved to 04-18 as Task 3 next to the builder it reports on. 04-19, 04-23 and 04-40 now have 2 tasks each. Dependents now name 04-44 or 04-45 where they read those modules (04-22, 04-28, 04-31, 04-33, 04-34). 04-44 exports `refreshActiveChunkingProfiles`, so 04-33 no longer edits `active.ts`.
- Info 1: the wave-1 execution note above is also in 04-05, 04-06 and 04-07.
- Acceptance gates checked against HEAD 525dae5: four negative `grep -v | grep -c` gates (04-06, 04-09, 04-17, 04-24) printed 0 on a missing file and passed vacuously; each now starts with `test -f` (HEAD=error:1). The 04-34 guard gate has the same existence check. Two test-run lines that passed at HEAD (04-01 tenant-brand, 04-02 config) now require new named cases and more passing tests. The 04-26 baseline annotation was corrected (the file exists: HEAD=0).
- Legacy gating (D-23, "with RAG_PIPELINE=legacy nothing in this phase runs"): chat and embed routes read `retrievalFilters` only under v2 (04-21); ingestion dual-write runs only under v2 (04-31; 04-35 run configs that seed profiles must set v2); named legacy cases or legacy-differential guards were added to 04-01, 04-02, 04-08, 04-17 and 04-19. Two stored-data changes run on every path by locked decision and are proven by parity instead of a switch: tokenizer v2 lexical_text (D-07, D-08; 04-03 now runs both legacy smoke tiers and sends only whole and joined identifier forms to the exact-id lookup) and mintScope lower-casing (D-33). Operator commands (`rag:relex`, `rag:rechunk`, `rag:chunking`), admin routes and the Config UI panels are explicit actions, not request paths.
- Security scan: no plan adds `Access-Control-Allow-Origin: *` or any CORS header, prints a key value, or logs query or chunk text. 04-43 now also keeps real queries, terms, chunk text, document names and tenant ids out of its SUMMARY.
- Cross-wave ordering: 04-33 now depends on 04-21 (both edit `src/lib/rag/index.ts`) and 04-35 on 04-24 (both edit `eval/harness/run-eval.mts`); before, only wave numbers ordered them.

## Revision after plan-check pass 2

- Warning 1 (an active non-legacy chunking profile could silently miss documents uploaded while RAG_PIPELINE was legacy: activate under v2, switch to legacy, upload, return to v2). Orchestrator decision: do both prevention and detection.
  - Retrieval never drops a current document: hybrid_search_chunks (04-15, migration 0407) serves a current document that has no current chunk in the effective profile (active pointer or eval override) from its own legacy rows, on both legs, under the same tenant and filter predicates; partial index `idx_document_chunks_document_profile` backs the probe, and with every doc type on legacy the fallback branch is never evaluated. Named tests: `legacy fallback for a document missing from the active profile` (hybrid-filters) and `legacy fallback stays inside the tenant` (hybrid-tenant).
  - Detection: `rag_chunking_coverage()` in 0409 (04-33 Task 1, service-role, counts only) and `getChunkingCoverage` (04-33 Task 3); `rag:chunking status` prints the missing count; GET /api/rag/admin/chunking-profiles adds `missing_from_active` per doc type (04-34 Task 1); the v2 startup check logs one `[RAG Chunking]` warning per affected doc type with doc type, profile id and count only (04-34 Task 3, which now also edits `src/lib/rag/v2/startup.ts` and its test; 04-34 depends on 04-17); the Config UI panel shows the count with a rebuild hint (04-36 Task 2).
  - Repair: `rag:rechunk` on an active profile keeps it active and processes only documents missing from it (04-32 Task 1, `rechunk repairs an active profile in place`).
  - The exact sequence is the named test `legacy-mode upload under an active profile stays retrievable and is counted missing` in 04-33 Task 3 (tests/rag-db/chunking-cli.test.mts): the document stays retrievable for its tenant only, is counted missing, and is filled by rag:rechunk.
  - 04-31 and the 04-42 AGENTS.md step mention the fallback and the repair command. Waves unchanged; no new same-wave overlap; every file shared across waves is ordered by a depends_on path.

## Gap closure

- 04-46 (2026-11-25, `gap_closure: true`, depends on 04-40): 04-40 rule (b) failed on measurement, not on production logic (`.planning/debug/04-40-rule-b.md`). Correct refusal is compared at matched false refusal (research D-28 row), category slices count as drops only with paired support, and the strict refusal gain stays open for 04-43. Touches only the eval comparison tool, its tests, the regenerated report and 04-CONTEXT.md; shares no file with 04-36.
- 04-47 (2026-11-25, `gap_closure: true`, depends on 04-42; base also merges 03.1-52): closes both 04-VERIFICATION gaps. Migration 0425 (next free number after 0424 on every branch) gives every public SECURITY DEFINER function, every trigger function and every function created from 0301 on `SET search_path = ''` with schema-qualified bodies and is folded after the 0420-0424 section; the frontend design gate checks only UI plans, 04-02 gets its Design skills record and its Config UI controls the web-design-guidelines fixes. Shares no file with 04-43.
- 04-48 to 04-52 (2026-12-06, `gap_closure: true`, decision D-34; source: debug record `.planning/debug/cross-lingual-similarity-floor.md` on `fix/cross-lingual-floor`, owner decision 2026-12-06): calibrated similarity floor for the active embedding profile, behind `RAG_REFUSAL_FLOOR_CALIBRATED` (default `false`, off equals today). Planned as one plan, split into five by the planner for budget (the translated floor alone took 06.2-44, 45 and 47).

| Plan | Wave | Depends on | Scope | Autonomous |
|---|---|---|---|---|
| 04-48 | 15 | 04-47 | Evidence contract, migration 1034 (`rag_record_similarity_floor`, `rag_rollback_similarity_floor`, `rag_similarity_floor_status`), `rag:embedding -- record-floor / rollback-floor / floor-status` | yes |
| 04-49 | 15 | 04-47 | `RAG_REFUSAL_FLOOR_CALIBRATED` in every config location, effective rule, one Config UI checkbox; no behaviour | yes |
| 04-50 | 16 | 04-30, 04-48 | Floor-only live fit (text and translated), holdout, gate spec `eval/config/similarity-floor-gate.json`, registration, decision record at `pending_owner` | yes |
| 04-51 | 16 | 04-13, 04-20, 04-48, 04-49 | Serve path (also with `RAG_EMBEDDING_PROFILES=off`), fallbacks, `calibrated_floor` hash block, off-state proofs | yes |
| 04-52 | 17 | 04-48 to 04-51 | AGENTS.md and README, blocking owner checkpoint (`START 04-52 FLOOR LIVE FIT`), outcome record | no |
| 04-54 | 19 | 04-53 | Paged, resumable lexical statistics rebuild and check (run tables, run triggers with chunk ids, page and finish RPCs), `rag:lexstats --paged`, equality with the one-shot functions, local bench gate | yes |
| 04-56 | 21 | 04-53 | Tenant-aware gather term order (migration 1059, `lexical_gather_term_order`); merged train 104d; bench gate `FAIL (TO-5)`, switch stays off | yes |
| 04-59 | 21 | 04-55 | 1045 advice function and `rag:lexstats -- index` (migration 1062, read-only); merged train 104d | yes |
| 04-57 | 22 | 04-56, 04-59 | Lexical floor: per-call profile, H sweep with the pg_stats term order (D-35; PF-5 candidate H, PF-7 isolation reading), identity-only cuts (1060, only if worth 10% at S1), floor reading that decides 04-58; revised 2026-12-18, planned on Opus (Fable at limit) | yes |
| 04-58 | 23 | 04-57 | Narrow lexical copy for the gather (migration 1061); runs only if the 04-57 floor reading is `heap_bound` or `mixed` | yes |
| 04-60 | 24 | 04-57, 04-58 | Truncated-call rescoring reuse (C-d) in both lexical legs: `strip()` once per row and `@@` per token instead of `tsvector_to_array` and `= ANY`; migration 1063, `rag_runtime_settings` key `lexical_rescore_match` (default off, same results on and off); PGlite identity and re-run suite, chain tests, AGENTS.md re-run rules (D-36); 3 tasks; planned on Opus (Fable at limit) | yes |
| 04-62 | 25 | 04-60 | Bench of 1063: gate RS-1..RS-5 registered alone before any timed run, rescore harness, record with `04-62 gate:` and `04-62 ship:` lines; body kept when RS-1 and RS-5 pass, else 1063 header-only and the 04-60 entries removed (D-36); numbered 04-62 so 04-61 stays the unwritten tenant-order plan of D-37; 3 tasks | yes |

  - Plan check (gsd-plan-checker, 2026-12-06): round 1 found 0 blockers and 2 warnings (04-49 file budget; the restart rule of 04-52 against the registered outcome rule of 04-50), both revised; round 2 passed with no blocker or warning. Round 2 did not open every symbol in the read_first list of 04-51 (`query-embedding.ts`, `rank.ts` internals) or the 0410 grants file.
  - Orchestrator rulings recorded in the plans: a deployment with the query layer on and the translated floor off is void for the fit (`basis_unverified`); the false-answer bound is the net rule against the incumbent floor, the strict 0.05 cap is report-only and is shown to the owner before the start phrase; `record-floor`, the hosted apply of 1034, the ship check and the switch change are owner-run.
  - Not updated here: ROADMAP.md and STATE.md (plan list and counts for Phase 4).
- 04-61 (cost fix of the tenant term order, migration 1064) was not written: D-37. The 1059 helper's reads cost about 0.1 ms per call while the TO-5 misses are 2.2 to 174 ms, driven by one query's order-dependent first term and tail drift, so no cost fix can pass TO-5. 1064 is not reserved; the owner's three options (I-2 hygiene as a quick task, a measurement-only re-read at H 10000, a debug of q4) are listed in D-37, and nothing is scheduled until the owner picks one.
- 04-60 and 04-62 (2026-12-18, D-36; split after plan check) share no wave with another plan. 04-60 rewrites `hybrid_search_chunks` and `rag_bm25_search_chunks` after 1059 and edits the AGENTS.md re-run chains; 04-62 may revert those files on its header-only path, so any later plan that edits either function or a re-run chain in AGENTS.md runs after 04-62. 04-60 documents the switch in AGENTS.md before the 04-62 gate, so 04-60 must not reach main alone: merge 04-60 and 04-62 in the same train. The bench plan is 04-62, not 04-61: 04-61 stays the unwritten tenant-order plan of D-37.
