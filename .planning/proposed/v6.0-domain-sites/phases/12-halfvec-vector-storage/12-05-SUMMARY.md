---
phase: 12-halfvec-vector-storage
plan: 05
status: complete
branch: exec/12-05
migration: supabase/migrations/1049_halfvec_legacy_rpcs.sql (+ .single-tenant.sql, .multi-tenant.sql)
requirements: [VEC-05]
---

# 12-05 SUMMARY: legacy dense RPCs read the halfvec copy (migration 1049, role M3)

## What was built

- `supabase/migrations/1049_halfvec_legacy_rpcs.sql`: header-only common file (what the mode files change and why, VEC-05/D-09; re-run rule "after re-running 0930 (common or mode file), 0425's multi-tenant file or 1046, re-run this migration's files, then 0410"; rollback; idempotent; not folded).
- `1049_halfvec_legacy_rpcs.single-tenant.sql`: precheck (55000) for `rag_chunk_halfvec` and `rag_halfvec_state`; every overload of `match_document_chunks` dropped by catalog lookup; recreated as
  `match_document_chunks(query_embedding vector, similarity_threshold double precision, match_count integer, p_access_keys text[] DEFAULT NULL, p_access_all boolean DEFAULT false, p_dense_storage text DEFAULT 'float4')`, **SECURITY INVOKER**, `SET search_path = ''`, `SET statement_timeout = '15s'`. Tenant key `s:default`.
- `1049_halfvec_legacy_rpcs.multi-tenant.sql`: same precheck and drop for `match_documents_by_workspace`; recreated as
  `match_documents_by_workspace(p_query_embedding vector, p_match_count integer, p_min_similarity double precision, p_org_id uuid, p_user_id uuid, p_access_keys text[] DEFAULT NULL, p_access_all boolean DEFAULT false, p_dense_storage text DEFAULT 'float4')`, **SECURITY DEFINER**, `SET search_path = ''`, `SET statement_timeout = '15s'`. Tenant key `'o:' || p_org_id`, else `'u:' || p_user_id`. Each of the body's three branches (no keys/admin; keys with at most 1000 visible rows, exact; above that, ANN with the iterative scan) has a copy-path twin.
- Behaviour in both: the access guard and empty-keys check run first, as in 0930; then the whitelist (`invalid_dense_storage`, 22023, for any value other than `float4`/`halfvec`, NULL included); for `halfvec`, `halfvec_not_ready` (55000) unless the tenant's state is `ready` and `rag_chunk_halfvec_hnsw` is `indisvalid AND indisready`; the copy path joins `rag_chunk_halfvec` to `document_chunks` with every predicate of the body, `h.tenant_key` equal to the derived key, and no `embedding IS NOT NULL`. The float4 branches are character-for-character the 0930 text (checked by script).
- REVOKE from PUBLIC, anon, authenticated and GRANT to service_role on each new signature in its mode file. No 0410 row, no allow-list entry. Other legacy functions are untouched (the test checks that the multi-tenant three-argument `match_document_chunks` is unchanged).
- `tests/rag-db/halfvec-legacy-rpcs.test.mts`: 12 tests single-tenant, 15 multi-tenant, 27 pass.

## Number claim (D-11)

I fetched every origin branch and scanned `supabase/migrations/`. The highest number in use was 1047 (`halfvec_store`, only on exec/12-02), and nothing held 1048–1050 yet. I took **1049**. Placeholder commit `chore(12-05): claim migration number 1049` was pushed before the RED and body commits. `check-migration-numbers` passes.

## Grants test and other tests changed

- `tests/rag-db/search-rpc-grants-pglite.test.mts` **changed**. Its `LIVE_HOLE_GRANTS` named the seven-argument `match_documents_by_workspace` on a database holding every migration, and that signature no longer exists after 1049. The simulation is now a `DO` block that opens whichever signature exists (7 or 8 arguments). LOCKED is unchanged.
- **Deviation:** `supabase/migrations/0409_search_rpc_revoke.sql` got one more `to_regprocedure`-guarded block, for the eight-argument signature, beside the seven-argument one. Without it, the "upgraded database … locked by 0409 and 0410" simulation would leave the new definer open to anon, and the plan forbids adding it to 0410. The block is a no-op on a fresh apply, because 0409 runs before 1049 and 1049 REVOKEs in its own file.
- `tests/rag-db/access-retrieval-functions.test.mts`: argument counts updated (workspace search 7→8, single-tenant `match_document_chunks` 5→6). Plan 12-04 changes the `hybrid_search_chunks` count on the next line of the same object literal, so a trivial merge conflict is possible there.

## Off-equality mutation record

I removed `AND dc.is_current` from the float4 branch of the single-tenant mode file and ran the single-tenant suite. Test 9 ("without p_dense_storage … returns the 0930 body's rows") failed, as did tests 3 and 7, because the stale chunk appeared. I reverted with `git checkout` and the suite is green again (27/27).

## Gates (foreground, in shards)

| Gate | Result |
|---|---|
| `npm ci --ignore-scripts` | ok |
| `node scripts/ci/check-migration-numbers.mjs` | ok |
| `tests/rag-db/halfvec-legacy-rpcs.test.mts` | 27 pass, 0 fail |
| `search-rpc-grants-pglite` + `backfill-inventory` + `search-rpc-statement-timeout` | 25 pass, **2 fail (pre-existing, 12-02)** |
| `access-catalog-sentinel` + `access-readiness` + `search-path-empty` | 70 pass |
| `schema-equality` + `hybrid-tenant` | pass (in the 84-test shard) |
| `access-retrieval-functions` | 28 pass (after the count update) |
| `npx vitest run tests/rag/search-rpc-grants.test.ts tests/rag/tenant-predicate.test.ts` | 33 pass |
| `two-tenant-fixture`, `rag-search-rpc-grants`, `profile-rpc-two-tenant`, `phase32-columns-checks` | 57 pass, **2 fail (pre-existing, 12-02)** |
| `chunking-activation` | 18 pass |
| `schema-migrations` (filtered: loader and legacy-search D-08 sections; the full file exceeds the 10 min shard) | 4 pass |
| `base-invoker-grants` + `hybrid-grants` | 18 pass |
| `tests/rag-e2e/phase32-all-off.test.mts` | 14 pass |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `node scripts/ci/check-rag-boundary.mjs` | ok |

Pre-existing failures, which fail identically at base `fc2e4bef` (checked in a worktree of the base sha) and come from 1047, not from this plan:
1. `search-rpc-grants-pglite` "an upgraded database … locked by 0409 and 0410" (both modes). `rag_chunk_halfvec_guard()` and `rag_halfvec_copy_sync()` (1047's SECURITY DEFINER trigger functions) stay executable after `GRANT … ON ALL FUNCTIONS` followed by 0409/0410, because they are revoked only in 1047 itself.
2. `phase32-columns-checks` "applying 0801 a second time … leaves the catalog unchanged" (both modes). The re-run of the 08xx block puts back an older `rag_purge_store_inventory` body without 1047's two rows.

Environment: `python3 scripts/ci/fill-tiktoken-cache.py` and `uv sync --frozen` in `rag-sidecar/` before phase32-all-off. No tracked file changed.

## Deviations

1. 0409 edited (one guarded block), as described above.
2. `access-retrieval-functions.test.mts` edited (argument counts). It is not in the plan's file list but is in its verify list.
3. NULL `p_dense_storage` is refused with 22023, the same as any other non-whitelisted value.
4. In multi-tenant mode a `halfvec` call that derives no key (both `p_org_id` and `p_user_id` NULL) raises `halfvec_not_ready`. The float4 path returns no rows in that case, as before.
