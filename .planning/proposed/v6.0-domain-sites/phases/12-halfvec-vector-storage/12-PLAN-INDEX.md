# Phase 12 Plan Index (PROPOSED, v1)

Written 2026-12-08 on branch `plan/halfvec` (base `main` at `d3c920bb`; planning head `4983bf458`), with `12-GATES.md`, by the planning run on Opus (D-01). Revised the same day, before any execution, on the orchestrator's update: 1046 is taken by `exec/quick-search-rpc-timeout`, so the candidates move to 1047 to 1050, and the redefinitions of M2 and M3 keep that migration's 15 s statement timeout (section "Rules that hold for every plan"). Sources: `12-CONTEXT.md` (D-00 to D-12, orchestrator decisions under the owner's standing authority), `12-RESEARCH.md` (including the read-only medical measurement of 2026-12-08), `12-PATTERNS.md`, and the orchestrator's guidance to this run.

13 plans in eight waves (ids 12-01 to 12-13). Plans of one wave share no owned file; every file touched by two or more plans is ordered by wave (section "Hot files"). Each plan is sized for one executor session, two or three tasks, the first of them the tracer of that plan.

## Rules that hold for every plan

- **Gate of the phase (D-21).** Plan 12-01 ends in a blocking owner decision (`owner decision Q1:` in `12-MEASUREMENT.md`). No code plan (12-02 to 12-12) starts before Q1 reads an option that includes the half-precision copy (`Q1-ii` or `Q1-iii`). Reason: the medical read shows halfvec saves about 145 MiB of index and, at today's size, little storage, while a rewrite of `document_chunks` returns about 6 GB; the owner's answer `Q1-iv` (expression index only) would change the search plans' design itself, and D-02 sends a change of storage option back to the planner. The alternative not taken: let the code plans run before the decision because they change nothing with the switch off; the orchestrator may still lift the gate under the owner's standing authority, accepting that an answer without the copy returns those plans to the planner, and must write a line saying so in `12-MEASUREMENT.md`.
- **Off equals today (D-05).** `RAG_DENSE_STORAGE` defaults to `float4`; with it, and with no tenant state row, every write and read is today's (rules G12-OFF-1 to G12-OFF-6). The gates are those of `12-GATES.md`, registered before any run; no plan edits that file.
- **Search function rule (D-04, AGENTS.md).** Only plan 12-04 redefines `hybrid_search_chunks` and `rag_bm25_search_chunks`, on the newest bodies on `main` at execution time (1043 on the planning base); only plan 12-05 redefines `match_document_chunks` (single-tenant) and `match_documents_by_workspace` (multi-tenant), on their 0930 bodies. No plan edits a chunk writer, an object of 1031, 1032 or 1033, or adds a column or an index to `document_chunks` or `documents`.
- **Statement timeouts of the search functions (orchestrator update, D-11).** Migration 1046 (`exec/quick-search-rpc-timeout`) sets `statement_timeout = 15s` by `ALTER FUNCTION` on `hybrid_search_chunks`, `rag_bm25_search_chunks`, `hybrid_search_translations`, `match_chunks_by_profile`, `match_document_chunks` and `match_documents_by_workspace`. A halfvec migration that recreates one of them (M2 in plan 12-04, M3 in plan 12-05) carries `SET statement_timeout = '15s'` in the definition, a test asserts it in `pg_proc.proconfig` (`tests/rag-db/halfvec-search.test.mts`, `tests/rag-db/halfvec-legacy-rpcs.test.mts`, the `lexstats-statement-timeout.test.mts` form), and its header and the AGENTS.md lines of plan 12-12 carry "after re-running 1046, re-run this migration". No plan of the phase touches `hybrid_search_translations` or `match_chunks_by_profile`.
- **Security (D-10).** Every new SQL function is SECURITY INVOKER, `SET search_path = ''`, tenant asserted first, service role only with its own REVOKE and GRANT; the two trigger functions are SECURITY DEFINER revoked in their file (the 0901 pattern). No plan adds a row to 0410 or an entry to `tests/helpers/security-definer-allow-list.ts`. Tests run in both deployment modes.
- **Domain neutrality.** No site, tenant, project or deployment profile value in `src/`, `scripts/`, `tests/`, `config/`, `supabase/` or `eval/`; site values appear only in `.planning` run sheets and records.
- **No UI plan.** The switch appears as a generated Config UI row from `scripts/rag/env-manifest.json`; no file under `scripts/config-ui/`, `src/components/` or `src/app/` changes, so no UI-SPEC is needed.
- **Live steps.** Only plans 12-01 (read-only) and 12-13 touch a hosted project. Every write to a site's database and every deployment value is an owner-started step of `12-GATES.md` section "Steps"; the session never reads or uses `SUPABASE_SERVICE_ROLE_KEY`; the general production site is never touched before the owner says so.
- **Migration numbers (D-11).** Each migration plan's first task fetches every origin branch, scans their migrations and the plan text of `.planning/`, takes the smallest free number at or above its candidate, pushes a header-only placeholder before any body, and runs `node scripts/ci/check-migration-numbers.mjs`. 1044 and 1045 are reserved elsewhere, 1046 is taken by `exec/quick-search-rpc-timeout` (statement timeouts of six search functions); 1019 stays reserved.

## Waves

| Wave | Plans | Theme |
|------|-------|-------|
| 1 | 12-01 | Measurement on the first site and the owner decision (blocking) |
| 2 | 12-02, 12-03 | The store with its trigger and empty index; the switch, inert |
| 3 | 12-04, 12-05, 12-06 | The two v2 search functions; the two legacy functions; conversion and the command |
| 4 | 12-07 | The v2 read path and the Python argument mirror |
| 5 | 12-08 | The legacy read path |
| 6 | 12-09, 12-10 | The reading tools; the isolation, access, reach and rollback sweep |
| 7 | 12-11, 12-12 | The fixture proof; the documentation |
| 8 | 12-13 | Live steps on one site at a time (owner) |

## Plans

"Migration" names the role (section "Migrations by role"); the number in a path is a candidate.

| Plan | Title | Wave | Depends on | Requirements | Auto | Migration | Owned files | Owner checkpoint |
|------|-------|------|------------|--------------|------|-----------|-------------|------------------|
| 12-01 | Measurement first: run sheet, the medical read, the four options side by side, owner decision Q1 (storage option), Q2 (lexical-hit similarity source), Q3 (VEC-04 build path) | 1 | none | VEC-01 | no | none | `.planning/.../12-RUNSHEET-MEASURE.md` (new), `.planning/.../12-MEASUREMENT.md` (new) | Task 3: `checkpoint:decision` Q1 to Q3 |
| 12-02 | Store: copy table, state table, guard and sync triggers, empty HNSW, enable/disable/status, purge inventory rows | 2 | 12-01 | VEC-02, VEC-03, VEC-04, VEC-08 | yes | M1 (candidate 1047) | `supabase/migrations/1047_halfvec_store.sql` (new), `tests/rag-db/halfvec-store.test.mts` (new), `tests/rag-db/purge-store-coverage.test.mts` | none |
| 12-03 | Switch `RAG_DENSE_STORAGE` inert in every config location, typed reader, hash key only at halfvec, eval pins | 2 | 12-01 | VEC-02 | yes | none | `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js`, `scripts/rag/env-manifest.json`, `config/rag/settings-classification.json`, `eval/config/rag-eval-env.json`, `src/lib/rag/config-gate/rag-affecting.generated.json` (generated), `README_RAG_PIPELINE.md` (generated region only), `src/lib/rag/config.ts`, `src/lib/rag/deps.ts`, `src/lib/rag/v2/config-hash.ts`, `eval/harness/run-config.mts`, `tests/rag/config.test.ts`, `tests/ui/config-phase12-switches.test.ts` (new), `tests/rag/v2/config-hash-phase12.test.ts` (new), `tests/rag-db/eval-v2-overlay.test.mts`, `tests/rag-e2e/defaults-equal-phase9.test.mts`, `tests/rag-e2e/defaults-equal-phase54.test.mts`, `tests/rag-e2e/defaults-equal-phase53.test.mts` | none |
| 12-04 | Search: `hybrid_search_chunks` and `rag_bm25_search_chunks` with `p_dense_storage`, copy branch, lexical-hit similarity per Q2, readiness refusal | 3 | 12-02 | VEC-05, VEC-02 | yes | M2 (candidate 1048) | `supabase/migrations/1048_halfvec_search.sql` (new), `tests/rag-db/halfvec-search.test.mts` (new), `tests/rag-db/halfvec-off-equals-today.test.mts` (new) | none |
| 12-05 | Legacy functions `match_document_chunks` and `match_documents_by_workspace` with `p_dense_storage` | 3 | 12-02 | VEC-05 | yes | M3 (candidate 1049, common header plus two mode files) | `supabase/migrations/1049_halfvec_legacy_rpcs.sql` (new), `supabase/migrations/1049_halfvec_legacy_rpcs.single-tenant.sql` (new), `supabase/migrations/1049_halfvec_legacy_rpcs.multi-tenant.sql` (new), `tests/rag-db/halfvec-legacy-rpcs.test.mts` (new), `tests/rag-db/search-rpc-grants-pglite.test.mts` (only if it names the old signature after every migration) | none |
| 12-06 | Conversion functions and `npm run rag:halfvec` (status, enable, convert, check, ready, disable, clear, removal-report), report first | 3 | 12-02 | VEC-03, VEC-04, VEC-07 | yes | M4 (candidate 1050) | `supabase/migrations/1050_halfvec_convert.sql` (new), `src/lib/rag/halfvec/admin.ts` (new), `src/lib/rag/halfvec/cli.ts` (new), `package.json`, `tests/rag-db/halfvec-convert.test.mts` (new), `tests/rag-db/halfvec-convert-cli.test.mts` (new), `tests/rag-db/access-catalog-sentinel.test.mts` | none |
| 12-07 | v2 read path: readiness cache, argument, one retry, stage codes, startup line; Python contract field, argument mirror, parity case, seam unsupported code | 4 | 12-03, 12-04, 12-05, 12-06 | VEC-05, VEC-02 | yes | none | `src/lib/rag/halfvec/readiness.ts` (new), `src/lib/rag/backend/pgvector.ts`, `src/lib/rag/backend/types.ts`, `src/lib/rag/v2/stages/search.ts`, `src/lib/rag/v2/startup.ts`, `src/lib/rag/v2/python-core.ts`, `config/rag/python-runtime-capabilities.json`, `rag-sidecar/config/rag/python-runtime-capabilities.json`, `rag-sidecar/src/rag_sidecar/contracts/retrieve.py`, `rag-sidecar/src/rag_sidecar/retrieval/args.py`, `rag-sidecar/schemas/RetrieveSearchPayload.schema.json` (generated), `src/lib/rag-eval/contracts.generated.ts` (generated), `tests/fixtures/python-parity/rpc-args.json`, `tests/rag/v2/python-parity-args.test.ts`, `tests/rag/halfvec/readiness.test.ts` (new), `tests/rag/backend/dense-storage.test.ts` (new), `tests/rag-e2e/halfvec-v2-retrieval.test.mts` (new) | none |
| 12-08 | Legacy read path: `vectorSearch` and its four call sites | 5 | 12-07 | VEC-05, VEC-02 | yes | none | `src/lib/rag/backend/supabase-rpc.ts`, `src/lib/rag/pipeline.ts`, `src/lib/rag/legacy/enhanced-retrieval.ts`, `tests/rag/backend/legacy-dense-storage.test.ts` (new), `tests/rag-e2e/halfvec-legacy-retrieval.test.mts` (new) | none |
| 12-09 | Reading tools: `dense-leg-run.mts`, `rag_eval.dense_compare`, run configurations, fixture preparation, comparison spec | 6 | 12-06, 12-07, 12-08 | VEC-06 | yes | none | `eval/harness/dense-leg-run.mts` (new), `eval/src/rag_eval/dense_compare.py` (new), `eval/tests/test_dense_compare.py` (new), `tests/rag-db/dense-leg-run.test.mts` (new), `eval/harness/pglite-supabase.mts`, `eval/harness/run-config.mts`, `eval/config/runs/halfvec-on.json` (new), `eval/config/runs/v2-halfvec-on.json` (new), `eval/config/runs/halfvec-not-ready.json` (new), `eval/config/phase12-comparison.json` (new), `tests/eval-phase12-run-configs.test.ts` (new) | none |
| 12-10 | Isolation, access, reach and rollback sweep (G12-X-1 to G12-X-5) | 6 | 12-04, 12-05, 12-06, 12-07, 12-08 | VEC-08, VEC-07 | yes | none | `tests/rag-db/halfvec-two-tenant.test.mts` (new), `tests/rag-db/access-canary-matrix.test.mts`, `tests/rag-db/access-catalog-sentinel.test.mts`, `tests/rag-db/halfvec-reach.test.mts` (new), `tests/rag-db/halfvec-rollback.test.mts` (new) | none |
| 12-11 | Fixture proof run and record | 7 | 12-09, 12-10 | VEC-02, VEC-06 | yes | none | `eval/reports/phase-12/proof.md` (new), `eval/reports/phase-12/comparison.json` (new), `eval/reports/phase-12/dense-leg-fixture.json` (new) | none |
| 12-12 | Documentation: AGENTS.md subsection and section 16 row; README operator section | 7 | 12-06, 12-07, 12-08, 12-09 | VEC-02, VEC-03, VEC-04, VEC-05, VEC-07 | yes | none | `AGENTS.md`, `README_RAG_PIPELINE.md`, `tests/rag/agents-guide.test.ts` | none |
| 12-13 | Live steps per site (owner): measure again, apply, convert, index check, reading, switch, float4 index drop; step 2 deferred | 8 | 12-11, 12-12 | VEC-01, VEC-03, VEC-04, VEC-06, VEC-07 | no | none (applies M1 to M4) | `.planning/.../12-RUNSHEET-LIVE.md` (new), `.planning/.../12-LIVE-RECORD.md` (new), `.planning/.../12-MEASUREMENT.md` | Task 2: `checkpoint:human-action` S12-1, W12-1, S12-2, S12-3; Task 3: `checkpoint:decision` S12-4, S12-5 |

`.planning/...` stands for `.planning/proposed/v6.0-domain-sites/phases/12-halfvec-vector-storage`.

## Hot files

| File | Plans, in wave order | Why it is safe |
|------|----------------------|----------------|
| `tests/rag-db/access-catalog-sentinel.test.mts` | 12-06 (W3: EXEMPT entries), 12-10 (W6: derived table) | different waves |
| `eval/harness/run-config.mts` | 12-03 (W2: allowed values), 12-09 (W6: `halfvecPrepare` key) | different waves |
| `README_RAG_PIPELINE.md` | 12-03 (W2: generated region only), 12-12 (W7: prose section only) | different waves, disjoint regions |
| `.planning/.../12-MEASUREMENT.md` | 12-01 (W1), 12-13 (W8: appended site sections) | different waves |

## Migrations by role

| Role | Slug | Candidate | Plan | Redefines | Re-run rule written in its header |
|------|------|-----------|------|-----------|-----------------------------------|
| M1 | `halfvec_store` | 1047 | 12-02 | `rag_purge_store_inventory` (newest body; 1038 on the planning base) | after re-running the file that last defined the inventory, re-run M1 |
| M2 | `halfvec_search` | 1048 | 12-04 | `hybrid_search_chunks`, `rag_bm25_search_chunks` (1043 bodies) | after 1026 (or 0932, 0936, 0938): 1035, 1036, 1043, then M2; after 1035, 1036, 1043 or 1046: M2; a later redefinition builds on M2 and keeps `SET statement_timeout = '15s'` |
| M3 | `halfvec_legacy_rpcs` (common header plus `.single-tenant` and `.multi-tenant`) | 1049 | 12-05 | `match_document_chunks` (single-tenant), `match_documents_by_workspace` (multi-tenant) (0930 bodies) | after re-running 0930, 0425's multi-tenant file or 1046: M3, then 0410; both definitions keep `SET statement_timeout = '15s'` |
| M4 | `halfvec_convert` | 1050 | 12-06 | `rag_halfvec_enable` (M1) | after re-running M1: M4 |

None is folded into the setup files; each is idempotent and service role only. Prechecks raise 55000 when the objects they build on are missing.

## Names fixed at planning time

Switch `RAG_DENSE_STORAGE` (`float4` | `halfvec`, query side). Table `rag_chunk_halfvec` (`chunk_id`, `tenant_key`, `embedding halfvec(1536)`), indexes `rag_chunk_halfvec_hnsw` (HNSW `halfvec_cosine_ops`, m 64, ef_construction 200) and `rag_chunk_halfvec_tenant_idx`; table `rag_halfvec_state` (`converting` | `ready` | `disabled`); trigger `rag_chunk_halfvec_sync` on `document_chunks` with function `rag_halfvec_copy_sync()`; guard `rag_chunk_halfvec_guard()`. Functions `rag_halfvec_enable`, `rag_halfvec_disable`, `rag_halfvec_status`, `rag_halfvec_convert_batch`, `rag_halfvec_orphan_batch`, `rag_halfvec_check`, `rag_halfvec_mark_ready`, `rag_halfvec_clear_batch`, `rag_halfvec_removal_report`. Parameter `p_dense_storage text DEFAULT 'float4'`. SQL refusals `halfvec_not_ready` (55000), `invalid_dense_storage` (22023), `halfvec_not_enabled`, `halfvec_cursor_mismatch`, `halfvec_not_converted`, `halfvec_enabled` (55000). Trace codes `dense_storage_halfvec`, `dense_storage_unavailable`. Command `npm run rag:halfvec`. Log prefix `[RAG Halfvec]`. Eval: `eval/harness/dense-leg-run.mts`, `python -m rag_eval.dense_compare`, run configurations `halfvec-on`, `v2-halfvec-on`, `halfvec-not-ready`, spec `eval/config/phase12-comparison.json`, harness key `halfvecPrepare`. A plan that alone owns a name may rename it in the commit that writes it, correcting this list.

## Requirement coverage

| Requirement | Plans |
|-------------|-------|
| VEC-01 measurement first, per site | 12-01 (first site), 12-13 (each site, S12-0) |
| VEC-02 storage behind a switch, off equals today, config mirrored | 12-02, 12-03, 12-04, 12-07, 12-08, 12-11, 12-12 |
| VEC-03 conversion by cast, report first, batched, resumable; dual write from one provider call | 12-02 (trigger), 12-06 (conversion), 12-12, 12-13 (W12-1) |
| VEC-04 index build on a live site, validity check, rebuild | 12-02 (empty index), 12-06 (fill and check), 12-12, 12-13 (S12-2); wording per owner decision Q3 |
| VEC-05 read switch on every dense leg, fallback traced | 12-04, 12-05, 12-07, 12-08, 12-12 |
| VEC-06 pre-registered reading, storage and latency beside it | `12-GATES.md` (this run), 12-09, 12-11, 12-13 (S12-3) |
| VEC-07 rollback and reclaim per site | 12-06 (`disable`, `clear`, `removal-report`), 12-10, 12-12, 12-13 (S12-4, S12-5) |
| VEC-08 isolation and reach | 12-02, 12-10 |

## Decision coverage

| Decision | Where |
|----------|-------|
| D-00 a new phase | this index; no plan of 8.1, 9, 10 or 11 is touched |
| D-01 planning on Opus | every plan's objective |
| D-02 measurement first, options side by side | 12-01 (tasks 1 to 3), 12-13 task 1 |
| D-03 storage option | 12-01 Q1; built as option B/D (12-02); alternative (a) recorded below |
| D-04 criteria | 12-02 (profile id kept, HOT flip), 12-04 (1043 bodies, parity, Q2), 12-07 (one provider call by construction) |
| D-05 off equals today, separate write and read sides | 12-02 (state row as write side), 12-03 (read switch) |
| D-06 conversion by cast, report first | 12-06; extended to every row with a float4 value (below) |
| D-07 live index build | 12-01 Q3, 12-02 (empty index), 12-06 (fill, validity), 12-13 (S12-2 rebuild path) |
| D-08 registered reading | `12-GATES.md`; 12-09, 12-11, 12-13 |
| D-09 float4 removal as a separate owner step | 12-06 (`removal-report`), 12-13 (S12-5); step 2 deferred below |
| D-10 isolation and reach | 12-02, 12-04, 12-05, 12-06, 12-10 |
| D-11 migration numbers from 1047 (orchestrator update: 1046 taken) | every migration plan's first task |
| D-12 site order is the owner's | 12-13 |
| D-13 storage option B/D (owner point Q1) | 12-01 Q1; 12-02 to 12-08 |
| D-14 lexical-hit similarity from the copy (owner point Q2) | 12-01 Q2; 12-04 |
| D-15 incremental build, CONCURRENTLY recovery sheet (owner point Q3) | 12-01 Q3; 12-02, 12-06, 12-13 |
| D-16 float4 removal: step 1 in this phase, step 2 deferred | 12-06, 12-13; section "Deferred" |
| D-17 dense-leg metrics computed by the dense-leg tool | 12-09; `12-GATES.md` |
| D-18 legacy RPC coverage | 12-05, 12-08, 12-10 |
| D-19 fallback without the degraded mark; SQL refusal and one retry | 12-04, 12-05, 12-07, 12-08 |
| D-20 Python mirror that refuses halfvec | 12-07 |
| D-21 code plans gated on Q1 | 12-01; section "Rules that hold for every plan" |
| D-22 write side = per-tenant state row | 12-02, 12-03, 12-06 |
| D-23 every row with a float4 value copied | 12-02, 12-06 |

## Owner points

| Point | Plan | What the owner decides or does |
|-------|------|--------------------------------|
| Q1 storage option (reclaim / copy / both / expression index) | 12-01 task 3 | releases or stops the code plans |
| Q2 lexical-hit similarity under the switch (copy or float4) | 12-01 task 3 | implemented by 12-04 |
| Q3 VEC-04 wording: incremental build in the migration and conversion, CONCURRENTLY from the run sheet as recovery and above about 200,000 vectors; or CONCURRENTLY as the primary path | 12-01 task 3 | the planner built path A; an answer B adds a CONCURRENTLY build step to 12-13 and leaves 12-02's index creation as it is (an empty index is still valid) |
| S12-1 apply, W12-1 conversion, S12-2 rebuild if invalid, S12-3 reading | 12-13 task 2 | owner-started per site |
| S12-4 site switch, S12-5 float4 index drop | 12-13 task 3 | only after `site <slug>: halfvec equivalent` |

## Planner's choices with the alternative not taken

Each choice is recorded as a decision D-13 to D-23 in `12-CONTEXT.md` (session decisions under the orchestrator's standing authority; the owner may overturn any of them). The open questions of `12-RESEARCH.md` each carry a disposition line (RESOLVED or OWNER) that points to them.

| Choice | Alternative not taken | Why |
|--------|-----------------------|-----|
| Option B/D: profile id kept, dedicated copy table, trigger-maintained (D-03, D-13) | (a) a new same-model profile in `chunk_embeddings` | (a) changes the active profile id and moves about 12 profile-keyed consumers, needs `RAG_EMBEDDING_PROFILES=on` on every site, makes two provider calls per chunk under today's `embed-write.ts`, and returns NULL similarity for lexical hits; choose it only if several sites will retire the float4 column soon (12-RESEARCH.md, Storage Option Comparison) |
| Write side = per-tenant state row, set by `rag:halfvec enable` (D-05, D-22) | an ingestion-side environment switch | a database trigger cannot read the application's environment; a writer-side switch means editing 12+ writers |
| Copy every row with a float4 value (D-06 extended, D-23) | copy only current and ready rows | approval, retry and deferred publish make earlier rows current without touching `embedding` (Pitfall 4); copying at publish would undo the 1033 HOT flip |
| Index created empty in M1 and filled by the batches (D-07, D-15, Q3-A) | CONCURRENTLY bulk build from psql on every site | keeps every statement under the two-minute API limit at medical's size; the run sheet keeps CONCURRENTLY as recovery and for large sites |
| SQL refuses `halfvec_not_ready`; the application retries once without the argument (D-19) | SQL silently serves float4 | a result then always says truthfully which form served; the cluster-statistics refusal is the precedent |
| Fallback recorded as a stage detail code; stage status not `degraded` (D-19) | mark the stage `degraded` (the orchestrator's guidance wording) | `degraded` with no documents turns strict mode's "information not available" into "knowledge base temporarily unavailable", a behaviour change for a correct float4 answer; Phase 4.4's ladder records a detail only |
| Python core: argument mirror and parity case; the eval-only seam refuses halfvec (`dense_storage_halfvec`) (D-20) | the core forwards halfvec requests | the core has no readiness ladder; a refused request would fail with no fallback |
| Code plans gated on owner decision Q1 (D-21) | code plans run in parallel with the decision | see "Gate of the phase" |
| VEC-04 wording change as an owner acceptance point (Q3, D-15) | silently build incrementally | the requirement says CONCURRENTLY; the change is the owner's to accept |

## Assumption delta

This phase adds a second storage form for the same vectors (float4 in `document_chunks.embedding`, halfvec in `rag_chunk_halfvec`). Decision: **add alongside** (recorded as `assumption_delta_decision` in plan 12-02's front matter). What would force a later **promote** (halfvec as the only form): step 2 of the float4 removal, which needs every reader of the deferred list below to read "float4 or copy" and the read switch to be unable to fall back.

## Deferred (not planned as a build in this phase)

- **Step 2 of the float4 removal (clearing float4 values, then a rewrite).** A one-way door for precision (the way back is a cast up from fp16 or a paid re-embed). Blocked until each of these readers reads "has a vector" as "float4 or copy" or is listed unaffected: `rag_validate_chunks` (0704) and `rag_validate_chunks_for_groups` (0742) (would drop every external-backend hit); `rag_vector_sync_chunk_row`, `rag_vector_sync_document_rows` (0742), `rag_vector_sync_bucket_rows`, `rag_vector_sync_reconcile_summary` (0707) and the outbox trigger's float4 compare (0742); `rag_finetune_export_vectors` (1022) and the predicate of `idx_document_chunks_tenant_current_id` (1033); `rag_scope_centroids_rebuild` and `rag_scope_centroids_on_chunks_update` (0987); `rag_dup_candidates` (0857); `rag_vectors_complete` and `rag_deferred_embed_chunks` (0359: their failure mode is paid re-embedding); `rag_fingerprint_backfill_page` (0808); `rag_activate_embedding_profile` (0706) and `rag_rollback_embedding_profile` (0425); `rag_rebuild_activate`, `rag_rebuild_rollback`, `rag_rollout_rebuild_publish_tenant`, `rag_rollout_rebuild_restore_tenant` (1032); `rag_recaption_candidates`, `rag_recaption_rollback_run` (0813). Also needed: a session flag so the sync trigger does not delete copies while float4 is cleared, and a config-gate rule that refuses `RAG_DENSE_STORAGE=float4` on a site after step 2. At medical's size step 2 frees about 0.16 GB net; it becomes an owner decision, possibly its own phase, when a site's live float4 TOAST is material.
- **Reclaiming free space alone** (pg_repack or VACUUM FULL): a deferred idea of 12-CONTEXT.md; offered to the owner by 12-01's options table (Q1-i, Q1-iii) as an owner operation outside this phase's builds.
- From 12-CONTEXT.md: quantization beyond halfvec, shortened embeddings, other index types and HNSW parameters; moving `chunk_translation_embeddings` or the semantic cache.
- The Python retrieval core serving halfvec requests (needs its own readiness ladder).
- pgvector upgrades (0.8.3 and 0.8.4 HNSW-vacuum fixes, 1.0's default iterative scan): a Supabase-managed upgrade; the run sheet records each site's version and keeps the REINDEX CONCURRENTLY recovery step.

## Multi-source coverage audit

| Source | Item | Covered by |
|--------|------|------------|
| GOAL | vectors kept as `halfvec(1536)`, index about half, no change of answers at the default | 12-02, 12-04 to 12-08; gates G12-OFF, G12-SITE |
| GOAL | float4 copy removed only by an owner decision per site | 12-06, 12-13 (step 1); step 2 deferred with its reader list |
| REQ | VEC-01 to VEC-08 | section "Requirement coverage" |
| RESEARCH | medical measurement, reorder decision | 12-01 |
| RESEARCH | storage option B/D, alternative (a), expression index (e) | 12-01 options, 12-02, this index |
| RESEARCH | trigger-maintained copy, cast identity, no `l2_normalize` | 12-02 |
| RESEARCH | keyset report-first conversion, timeouts | 12-06 |
| RESEARCH | index build path (empty index, CONCURRENTLY recovery) | 12-02, 12-06, 12-13 |
| RESEARCH | reader inventory, must-switch set, blocks-removal set | 12-04, 12-05, 12-07, 12-08, 12-10 (reach test), Deferred |
| RESEARCH | Pitfalls 1 to 12 | 1: 12-04 (Q2); 2: 12-04; 3: 12-04, 12-07; 4: 12-02, 12-06; 5: 12-02; 6: 12-02, 12-06; 7: 12-13; 8: 12-06, 12-10; 9: 12-09 (pinned iterative scan); 10: Deferred; 11: 12-07; 12: every plan |
| RESEARCH | precision and noise band, gate layering | `12-GATES.md` |
| RESEARCH | Wave 0: pgvector version of the PGlite harness | 12-02 task 1 (first assertion; GATES "known in advance (3)") |
| CONTEXT | D-00 to D-12 | section "Decision coverage" |

No item is unplanned. Excluded as not gaps: the deferred ideas of 12-CONTEXT.md.

## Threat-id ranges

| Plan | Range |
|------|-------|
| 12-01 | T-12-01 to T-12-04 |
| 12-02 | T-12-05 to T-12-12 |
| 12-03 | T-12-13 to T-12-16 |
| 12-04 | T-12-17 to T-12-23 |
| 12-05 | T-12-24 to T-12-28 |
| 12-06 | T-12-29 to T-12-36 |
| 12-07 | T-12-37 to T-12-43 |
| 12-08 | T-12-44 to T-12-46 |
| 12-09 | T-12-47 to T-12-50 |
| 12-10 | T-12-51 to T-12-55 |
| 12-11 | T-12-56 to T-12-58 |
| 12-12 | T-12-59 to T-12-60 |
| 12-13 | T-12-61 to T-12-67 |

`T-12-SC` (no package installed) is carried by every plan. Security: ASVS level 1, block on high (`.planning/config.json`).

## Plan-check revision 1 (2026-12-08)

What changed, on the checker's four issues:

1. **Research resolution (blocker).** `12-CONTEXT.md` gained the decisions D-13 to D-23 (section "Resolutions of the planning run"). Each is a session decision under the orchestrator's standing authority that the owner may overturn, and each names its owner point where there is one (12-01 Q1, Q2, Q3). Every open question of `12-RESEARCH.md` now carries a disposition line: 1 and 2 are OWNER (checkpoint Q1, Q3); 3 to 7 are RESOLVED (D-17, D-16, D-18, plans 12-01, 12-13, D-13). Plan 12-04 cites D-14 together with the 12-01 checkpoint Q2, and D-19 for the refusal. The other plans cite the decisions they apply (D-13, D-15 to D-23).
2. **Task completeness (warning).** No change was needed. Every task, tracer and checkpoint tasks included, has its own `<read_first>`; per plan the count of `<task type="...">` elements equals the count of `<read_first>` blocks (3 and 3 in eleven plans, 2 and 2 in 12-08 and 12-12). The reported off-by-one comes from counting the `<tasks>` wrapper element as a task. There is no pure human-verify checkpoint in the phase (`workflow.human_verify_mode` is `end-of-phase`), so no exemption is claimed.
3. **Scope sanity (warning), the planner's call.** No plan has four tasks: eleven have three and two have two. The "4 tasks" count also includes the `<tasks>` wrapper, so nothing is split. The two heaviest plans, 12-04 (both search functions from the 1043 bodies) and 12-05 (two mode files), stay one plan each. 12-04 keeps both functions in one migration because the BM25 signature-parity test (`bm25-filter-parity.test.mts`) needs `p_dense_storage` on both in the same file, and its tracer task reuses the copied body that task 2 completes. 12-05 is small: the two 0930 bodies are about 40 lines (single-tenant) and 110 lines (multi-tenant).
4. **Automated and fails_when (info).** Checked: every `<automated>` is immediately followed by its own `<fails_when>` in all 13 plans; none is unpaired.
