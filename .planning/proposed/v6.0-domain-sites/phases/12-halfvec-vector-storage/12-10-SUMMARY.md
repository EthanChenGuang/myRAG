---
phase: 12-halfvec-vector-storage
plan: 10
subsystem: rag-db-tests
status: complete
branch: exec/12-08
base: 841a5f1ee62f7f1c80c48d7682166e08f6c81051 (exec/12-08 tip after plan 12-09)
requirements: [VEC-08, VEC-07]
tags: [halfvec, isolation, access-groups, reach, rollback, tests-only]
requires: ["12-04 (1048 search)", "12-05 (1049 legacy RPCs)", "12-06 (1050 conversion, rag:halfvec CLI)", "12-07 (v2 read switch)", "12-08 (legacy read switch)"]
provides:
  - "tests/rag-db/halfvec-two-tenant.test.mts (G12-X-1, both modes)"
  - "half-precision rows in tests/rag-db/access-canary-matrix.test.mts and rag_chunk_halfvec in the sentinel's DERIVED_TABLES (G12-X-2)"
  - "tests/rag-db/halfvec-reach.test.mts: the COVERED and UNAFFECTED lists of D-09's readers (G12-X-4)"
  - "tests/rag-db/halfvec-rollback.test.mts (G12-X-5)"
affects: ["12-11 (G12-X rules read PASS for the fixture verdict)", "12-12 (AGENTS.md may cite the reach lists)"]
tech-stack:
  added: []
  patterns: ["catalog scan plus source scan checked against named lists with a reason per entry, with self-checks that an unlisted reader fails"]
key-files:
  created:
    - tests/rag-db/halfvec-two-tenant.test.mts
    - tests/rag-db/halfvec-reach.test.mts
    - tests/rag-db/halfvec-rollback.test.mts
  modified:
    - tests/rag-db/access-canary-matrix.test.mts
    - tests/rag-db/access-catalog-sentinel.test.mts
decisions:
  - "The reach test's COVERED list holds the four search functions, the copy trigger, every writer the trigger covers, and the four 1050 conversion functions (they read float4 to build the copy, so UNAFFECTED would misdescribe them)."
  - "rag_reembed_write_batch is UNAFFECTED, not a writer: its newest body refuses the legacy storage and writes chunk_embeddings only (12-02 deviation 1), although the research inventory lists it among the writers."
metrics:
  duration: ~70 min
  completed: 2026-12-12
  tasks: 3
  files: 5
actuals:
  tokens: 17200
  tasks: 3
  commits: 3
plan_head_before: 841a5f1ee62f7f1c80c48d7682166e08f6c81051
plan_head_after: 48f48b9a1aa9cb37c3159843888b499cf91916ab
---

# Phase 12 Plan 10: isolation, access, reach and rollback across the phase Summary

The new and extended tests prove rules G12-X-1, G12-X-2, G12-X-4 and G12-X-5 on the complete tree of code plans (12-02 to 12-08). G12-X-3 is proven by the unchanged `purge-store-coverage` passing. Everything ran on PGlite fixtures at $0, and no product code changed.

## Task 1: two tenants, identical vectors (G12-X-1)

`tests/rag-db/halfvec-two-tenant.test.mts` has 5 tests per mode, 10 in all.

**Fixture.** In multi-tenant mode there are two organization workspaces (`o:` keys). In single-tenant mode there is `s:default`. Each tenant holds one document with six chunks, and the two tenants have the same texts and the same seeded vectors, in the same order. Lexical statistics are built for each tenant. Each tenant is then enabled, converted and marked ready through the 1050 functions (`prepareFixtureHalfvec`).

**Arms.** Each arm is called with one tenant's key for each of the six vectors. All but the legacy function are called as `service_role`:
- `hybrid_search_chunks`: dense ANN, the exact scan, the dense leg with `relaxed_order` iterative scan, dense plus lexical, and lexical only (the lexical-hit similarity comes from the copy);
- `rag_bm25_search_chunks` with a query vector;
- the legacy function of the mode: `match_documents_by_workspace(p_org_id)` in multi-tenant mode, `match_document_chunks` in single-tenant mode.

**What each arm must show.**
- Every row is the caller's own chunk and document.
- The own chunk with the same vector ranks first.
- Every lexical hit carries a similarity.
- The halfvec id set equals the float4 id set.

**Forged copy rows.** As `service_role`, the test deletes and re-inserts one copy row naming the other tenant's key (single-tenant uses `s:moved`), and updates another copy row's `tenant_key` the same way. Both are stored under the chunk's key. Tenant B's arms then return neither chunk.

**Other-mode keys.** Every keyed function of the phase refuses a key of the other deployment mode with 22023, and so does an insert into `rag_halfvec_state`. The keyed functions are `hybrid_search_chunks`, `rag_bm25_search_chunks` and `rag_halfvec_enable`, `_disable`, `_status`, `_convert_batch`, `_orphan_batch`, `_check`, `_mark_ready` and `_clear_batch`. In single-tenant mode the test uses `o:` and `u:` keys; in multi-tenant mode it uses `s:default`.

**Grants.** The database is built with `supabaseFunctionDefaults: true`, which is the hosted default EXECUTE grant. Anon and authenticated, and PUBLIC, cannot execute any of these: every `rag_halfvec_*` function, `rag_chunk_halfvec_guard`, `rag_halfvec_copy_sync`, the two search functions and the legacy function of the mode. They also have no SELECT, INSERT, UPDATE or DELETE on `rag_chunk_halfvec` or `rag_halfvec_state`. An actual `SET ROLE anon` or `SET ROLE authenticated` read or call gets 42501.

### Mutation record (non-change test)

1. **Mutation.** I saved `supabase/migrations/1048_halfvec_search.sql` to the scratchpad and edited the copy branch of the `hybrid_search_chunks` dense leg:
   - removed `AND h.tenant_key = $2` from the join;
   - added `v_filter := replace(v_filter, ' c.tenant_key = $2 AND ', ' ');`, which drops the chunk tenant predicate on the copy branch only.
2. **Result:** `# pass 8 # fail 2`.
   - Multi-tenant tests 2 and 3 failed, with `A hybrid_search_chunks dense (ANN) query 0: chunk 00000000-0000-4000-8000-000012100201 of another tenant`, which is tenant B's first chunk.
   - Single-tenant passed, as expected: it has no second tenant, and its counterpart is the key-mode refusal.
3. **Revert.** `git checkout -- supabase/migrations/1048_halfvec_search.sql`. `cmp` against the saved copy showed the file identical, and `git status` listed only the new test file. Re-run: 10/10 pass.

The tracer gate re-ran `<verify>` after the commit (10/10 pass) before Task 2.

## Task 2: access canaries and the sentinel (G12-X-2)

**Canary matrix.** `tests/rag-db/access-canary-matrix.test.mts` gains the describe block `half-precision copy: every arm, both pipelines, three languages (Phase 12)`.
- **Set-up.** Its `before` hook enables, converts and readies every canary tenant (`fixtureTenantKeys` + `prepareFixtureHalfvec`) and asserts they are all `ready`.
- **Rows.** For each language (zh, en, it) and each mode, it runs three rows with `RAG_DENSE_STORAGE=halfvec`:
  - v2 dense (`RAG_LEXICAL_SEARCH=false`);
  - v2 dense+lexical similarity;
  - the legacy pipeline (`match_documents_by_workspace` or `match_document_chunks`).

  That is 18 rows in all.
- **What each row must show.**
  - The outsider gets status `empty` in strict mode, with no restricted marker and no restricted chunk id, in strict and balanced mode.
  - Member-b gets no marker or id.
  - Member-a and the admin get the restricted chunk.
  - Every one of these requests records `dense_storage_halfvec` in the search stage and never `dense_storage_unavailable`, so a silent float4 fallback cannot pass.
  - In the lexical row, every candidate carries a similarity.

**Sentinel.** `rag_chunk_halfvec` is added to `DERIVED_TABLES`, and `rag_chunk_halfvec: 'chunk_id::text'` to the derived-store self-check. The self-check therefore proves that an unclassified reader of the copy fails the test. No new classification was needed. The catalog readers of the copy table in each mode are:

| Reader | Classification |
| --- | --- |
| `hybrid_search_chunks`, `rag_bm25_search_chunks` | FILTERED |
| `match_document_chunks` (single-tenant) or `match_documents_by_workspace` (multi-tenant) | FILTERED |
| `rag_halfvec_check`, `_clear_batch`, `_convert_batch`, `_orphan_batch`, `_removal_report` | EXEMPT (the 12-06 group) |
| `rag_purge_store_inventory` | already classified |
| `rag_chunk_halfvec_guard`, `rag_halfvec_copy_sync` | not matched: they return `trigger`, which the sentinel's candidate query leaves out |

Nothing was silently exempted.

## Task 3: reach and rollback (G12-X-4, G12-X-5)

### `tests/rag-db/halfvec-reach.test.mts`, as committed

**Catalog scan, both modes.** The scan takes:
- every public function whose `prosrc` names `document_chunks` and the bare word `embedding`;
- every trigger function of `document_chunks` whose source names `embedding`.

It finds 45 common names, plus 2 single-tenant-only and 3 multi-tenant-only names.

**COVERED:**

| Entries | Reason |
| --- | --- |
| `hybrid_search_chunks`, `rag_bm25_search_chunks`, and `match_document_chunks` (single-tenant) or `match_documents_by_workspace` (multi-tenant) | search functions that read the copy under the switch. The test asserts that each takes `p_dense_storage text` and reads `public.rag_chunk_halfvec h`. |
| `rag_halfvec_copy_sync` | the trigger itself. The test asserts that it fires `AFTER INSERT OR UPDATE OF embedding, tenant_key ... FOR EACH ROW` and is enabled. |
| `rag_write_chunks`, `rag_write_profile_chunks`, `rag_write_deferred_vectors`, `rag_recaption_write_chunk` | writers covered by the trigger. Each writer's source is asserted to `INSERT INTO` or `UPDATE public.document_chunks`. |
| `rag_recaption_rollback_run`, `rag_rebuild_rollback`, `rag_rollout_rebuild_restore_tenant` | writers covered by the trigger; they restore saved float4 vectors (reads float4, unaffected while float4 exists; blocks step 2) |
| `rag_publish_document_version` | writer covered by the trigger (the D-58 demotion to NULL) |
| `rag_soft_delete_document`, `rag_reject_upload` | writers covered by the trigger; they clear float4 values |
| `rag_halfvec_convert_batch`, `_orphan_batch`, `_check`, `_removal_report` | the 1050 conversion, which is the copy's source |

**UNAFFECTED, each with its reason.** "Blocks step 2" stands for the registered note "reads float4, unaffected while float4 exists; blocks step 2".

| Entries | Reason |
| --- | --- |
| `match_chunks_by_profile`, `hybrid_search_translations`, `rag_write_chunk_translations`, `rag_chunk_embeddings_guard`, `rag_vector_sync_embeddings_update` | they read or write other vector tables |
| `rag_reembed_write_batch` | refuses the legacy storage |
| `rag_reembed_derive_batch` | writes chunk_embeddings |
| `rag_dup_assign`, `rag_dup_write_hashes` | name the word only in a refusal |
| `rag_dup_candidates`, `rag_validate_chunks`, `rag_validate_chunks_for_groups` | blocks step 2 |
| `rag_vector_sync_chunk_row`, `_document_rows`, `_bucket_rows`, `_reconcile_summary`, `rag_vector_sync_chunks_update` (trigger) | the external stores stay copies of float4; blocks step 2 |
| `rag_finetune_export_vectors`, `rag_scope_centroids_rebuild`, `rag_scope_centroids_on_chunks_update` (trigger) | blocks step 2 |
| `rag_vectors_complete`, `rag_deferred_embed_chunks` | blocks step 2 (clearing float4 would trigger paid re-embedding) |
| `rag_fingerprint_backfill_page`, `rag_activate_embedding_profile`, `rag_rollback_embedding_profile` | blocks step 2 |
| `rag_chunking_usage_page`, `rag_chunking_purge_batch` | the counts change after step 2 |
| `rag_rebuild_activate`, `rag_rollout_rebuild_publish_tenant`, `rag_recaption_candidates` | they save float4 vectors; blocks step 2 |
| `match_documents`, `match_document_chunks_optimized` (single-tenant); `match_document_chunks`, `match_document_chunks_by_org`, `match_documents_by_organization` (multi-tenant) | unused legacy functions; blocks step 2 |

**Source scan.** The scan takes files under `src/` and `scripts/` that name `document_chunks` and the bare word `embedding`, with comment lines removed. It finds 10 files.

COVERED files:

| File | Reason |
| --- | --- |
| `src/lib/supabase.ts`, `src/app/api/process-document/route.ts`, `src/app/api/ai-to-rag/route.ts`, `scripts/rag/reprocess-documents.js` | direct inserts; covered by the trigger |
| `src/lib/rag/backend/supabase-rpc.ts` | legacy RPC caller |
| `src/lib/rag/ingest/backfill/orchestrate.ts` | deferred-vector RPC caller |

The last two name no table, so the test reports them through `t.diagnostic` as "listed and not found".

UNAFFECTED files:

| File | Reason |
| --- | --- |
| `src/lib/rag/ingest/stages/embed-write.ts` | writes vectors through the covered SQL writers only |
| `src/lib/rag/ingest/fingerprint.ts` | imports the embedding-text module only |
| `src/lib/rag/voice/keyword-fallback.ts` | a query-embedding field only |
| `scripts/rag/bench-lexical-bm25.mts`, `scripts/rag/capacity-test.mts` | local PGlite only |
| `scripts/tests/check-rag-boundary.node-test.mjs` | a test title only |

**Other assertions.**
- **Lists:** the two lists are disjoint, every entry carries a reason longer than 20 characters, and each inventory step-2 blocker carries the step-2 note.
- **Self-checks:** an unlisted SQL reader, an unlisted trigger reader and an unlisted source file each fail the comparison.
- **Outbox:** the same scenario runs on deterministic ids with both vector-sync targets enabled, first with no state row and then with the tenant ready. The scenario inserts three chunks with vectors, updates one vector, nulls one and deletes one. The outbox rows (target, entity, entity_id, tenant_key, profile_id, status, attempts, cursor) are identical in the two runs. The enabled run wrote 2 copies and the plain run wrote 0.

### `tests/rag-db/halfvec-rollback.test.mts`

**v2 and legacy pipelines, multi-tenant, one process, fake edge recording RPC arguments.** The test runs these steps in order:
1. The switch unset and at `float4` send identical search-RPC arguments with no `p_dense_storage`, read no readiness, record no code and return equal results.
2. With the tenant ready, `float4` still sends those arguments and reads no readiness.
3. Each pipeline then runs the lever:
   - A `halfvec` request is served from the copy, with one status read that is cached as ready.
   - `npm run rag:halfvec -- disable --tenant ... --apply --database-host ...` runs through `runHalfvecCli` and exits 0.
   - The next request, with readiness still cached as ready, sends `p_dense_storage: 'halfvec'` first and makes no status read. The SQL refuses it, and the retry sends exactly the float4 arguments, once. The request records `dense_storage_unavailable`, the stage status equals the float4 run's (not degraded), and the result equals the float4 result.
   - The request after that reads the status again and sends no argument.

   There is no redeploy: the process and the environment are the same throughout.

**`removal-report`, both modes,** on the conversion fixture. It refuses with exit 3, prints the blockers and prints neither `DROP INDEX` nor `CREATE INDEX CONCURRENTLY` in each of these cases:
- no tenant enabled (`is absent, not ready`);
- one tenant converting;
- one tenant ready and the other absent or converting (multi-tenant);
- every tenant ready but the copy index invalid;
- after `disable` of one tenant (`is disabled, not ready`).

It exits 0, printing the step-1 `DROP INDEX CONCURRENTLY public.idx_document_chunks_embedding;`, the way back and the owner confirmation line, only when every tenant is ready and the copy index is valid.

## Gates (foreground, in shards)

| Gate | Result |
| --- | --- |
| Task 1: `node --import tsx --test tests/rag-db/halfvec-two-tenant.test.mts` | 10 pass, 0 fail; output names `single-tenant` and `multi-tenant` |
| Task 1 mutation (1048 copy-branch tenant predicates removed) | 2 fail (multi-tenant), then reverted; 10/10 again |
| Task 2: `access-canary-matrix.test.mts` (full file) | 190 pass, 0 fail |
| Task 2: `access-catalog-sentinel.test.mts` | 16 pass |
| Task 2: `access-readiness.test.mts` | 28 pass |
| Task 3: `halfvec-reach` + `halfvec-rollback` + `vector-sync-triggers` + `purge-store-coverage` | 75 pass, 0 fail |
| Plan verification: `halfvec-two-tenant` + `access-catalog-sentinel` + `access-readiness` + `profile-rpc-two-tenant` | 59 pass, 0 fail |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npx tsc -p tsconfig.typecheck-new.json --noEmit` | 1 error: the known pre-existing `tests/rag-e2e/halfvec-legacy-retrieval.test.mts(156,64)` from deferred-items.md (12-08's file, not touched here); 0 in the files of this plan |
| `node scripts/ci/check-rag-boundary.mjs` | ok, 3,619 files |
| eslint on the five touched files | 0 errors, 5 warnings: parameter names in type signatures (the `Arm` call type and the `KEYED_CALLS` tuple type), the pattern 12-06 recorded |
| Acceptance greps | sentinel `rag_chunk_halfvec`: 2; canary `RAG_DENSE_STORAGE`: 3; reach `rag_deferred_embed_chunks`: 2 |
| `git diff --name-only 841a5f1e HEAD` | the five test files only |

## Deviations from Plan

1. **Precondition wording.** The precondition reads "plans 12-04 to 12-08 are merged to `main`". They are on the integration branch `exec/12-08`, which the orchestrator named as the base, so I read the precondition as met. Migrations 1047 to 1050 and the 12-07 and 12-08 code are all present.
2. **The COVERED list is wider than "the four search functions and the writers".** It also holds:
   - the copy trigger `rag_halfvec_copy_sync`;
   - the four 1050 conversion functions, which read float4 to build the copy, so "unaffected" would misdescribe them.

   Each of these entries carries its own reason.
3. **`rag_reembed_write_batch` is UNAFFECTED, not a covered writer.** This follows 12-02 deviation 1: its body refuses legacy storage and writes chunk_embeddings only.
4. **Two listed source files are not found by the scan.** `src/lib/rag/backend/supabase-rpc.ts` and `src/lib/rag/ingest/backfill/orchestrate.ts` call the covered functions by RPC name and never name the table. The test reports them as "listed and not found", which is what the plan's "a listed name not found is reported" asks for.
5. **The rollback request-path test runs in multi-tenant mode only.** It covers both pipelines. The `removal-report` part runs in both modes. G12-X-5 does not ask for both modes, and the legacy single-tenant switch path is already covered end to end by 12-08's `halfvec-legacy-retrieval`.
6. **The canary rows cover chat only.** They cover the v2 dense, v2 dense+lexical and legacy chat paths, which are the arms the plan names. They do not cover voice, media or overview under halfvec; plan 12-08 covered those paths' switch codes.
7. **No product code changed,** and no test found a defect. Nothing was stopped or reported for another plan.

## For 12-11, 12-12 and the owner (12-13)

- **12-11:** G12-X-1, G12-X-2, G12-X-4 and G12-X-5 read PASS on the fixture with the files above. G12-X-3 (`purge-store-coverage`) passes unchanged. These can go into `rag_eval.dense_compare --rule-results` for the `fixture: wiring proven` verdict.
- **12-12:** the reach lists are the record of D-09's readers and the step-2 blockers. AGENTS.md can name `tests/rag-db/halfvec-reach.test.mts` as the place a new reader or writer of `document_chunks.embedding` must be listed.
- **Owner (12-13):** this plan adds no live step. It ran nothing against a hosted project, made no paid call and applied no migration anywhere.

## Threat Flags

None. The plan adds tests only: no endpoint, no grant and no schema change.

## Known Stubs

None.

Cost: $0.

## Self-Check: PASSED

- FOUND: tests/rag-db/halfvec-two-tenant.test.mts, tests/rag-db/halfvec-reach.test.mts, tests/rag-db/halfvec-rollback.test.mts
- FOUND (modified): tests/rag-db/access-canary-matrix.test.mts, tests/rag-db/access-catalog-sentinel.test.mts
- FOUND commits: a565eb2f, e1d40b29, 48f48b9a
