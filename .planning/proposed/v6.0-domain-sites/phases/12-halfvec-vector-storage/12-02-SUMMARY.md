---
phase: 12-halfvec-vector-storage
plan: 02
status: complete
branch: exec/12-02
migration: supabase/migrations/1047_halfvec_store.sql
requirements: [VEC-02, VEC-03, VEC-04, VEC-08]
---

# 12-02 SUMMARY: half-precision copy store (migration 1047, role M1)

## What was built

- `supabase/migrations/1047_halfvec_store.sql` (common file, idempotent, not folded):
  - `public.rag_chunk_halfvec` (`chunk_id` PK, FK to `document_chunks (id) ON DELETE CASCADE`, `tenant_key`, `embedding halfvec(1536) NOT NULL`).
  - `rag_chunk_halfvec_hnsw` (`USING hnsw (embedding public.halfvec_cosine_ops) WITH (m = 64, ef_construction = 200)`, built on the empty table) and `rag_chunk_halfvec_tenant_idx (tenant_key, chunk_id)`.
  - `public.rag_halfvec_state` (`converting | ready | disabled`, named check `rag_halfvec_state_status_check`, four timestamps plus `updated_at`), with the `rag_row_tenant_key_guard` trigger.
  - Guard trigger `rag_chunk_halfvec_guard()`, which copies `tenant_key` from the chunk (23502 when the chunk has none). Sync trigger function `rag_halfvec_copy_sync()` on trigger `rag_chunk_halfvec_sync AFTER INSERT OR UPDATE OF embedding, tenant_key ON document_chunks FOR EACH ROW`. Both are SECURITY DEFINER with `search_path=''`, and EXECUTE is revoked from PUBLIC, anon and authenticated in the file itself.
  - `rag_halfvec_enable(text)`, `rag_halfvec_disable(text)`, `rag_halfvec_status(text)`: SECURITY INVOKER, `search_path=''`, `rag_assert_tenant_key` first, service_role only.
  - `rag_purge_store_inventory()` redefined from its newest body (1038) with two added rows: `rag_chunk_halfvec` as `cascade` and `rag_halfvec_state` as `exempt`.
  - Both tables have RLS on with no policy; all privileges are revoked from PUBLIC, anon and authenticated; service_role has DML.
- `tests/rag-db/halfvec-store.test.mts`: 26 tests per mode (52 in all: 51 pass, 1 skipped by design in single-tenant).
- `tests/rag-db/purge-store-coverage.test.mts`: `rag_chunk_halfvec` added to CASCADES.

No writer, publish function, search function, or 1031/1032/1033 object was edited. No column or index was added to `document_chunks` or `documents`. `git diff --name-only origin/main -- supabase/migrations` lists only 1047.

## Number claim (D-11)

I fetched every origin branch and listed `supabase/migrations/` on each. The highest number in use anywhere is 1046 (`1046_search_rpc_statement_timeout`). The candidates named in `.planning` text are 1047 `halfvec_store`, 1048 `halfvec_search`, 1049 `halfvec_legacy_rpcs` and 1050 `halfvec_convert`, all reserved for phase 12. I took **1047**. The placeholder commit `b3c98cb63` (header + BEGIN/COMMIT) was pushed before the RED commit `b982ac1aa` and the body commit `7a21f5736`. `check-migration-numbers` passes.

## Harness facts

- pgvector in the PGlite harness: **0.8.7** (≥ 0.7.0 for halfvec; ≥ 0.8.0, so iterative scans are available).
- The HNSW halfvec index **is used**: with `enable_seqscan = off`, EXPLAIN names `rag_chunk_halfvec_hnsw` in both modes, and the exact-vector query returns the written chunk first. GATES "known in advance (3)" therefore does not apply.

## Writers tested (enabled tenant, both modes)

| Writer | Result |
|---|---|
| `rag_write_chunks` (insert with NULL vectors, then upsert with vectors, then upsert with new vectors) | exactly one copy per chunk, equal to the cast |
| `rag_write_chunks` identical upsert | copy `xmin` unchanged (no update) |
| `rag_write_deferred_vectors` (full batch → claim → defer → write flow) | copy equal to the cast |
| `rag_reembed_write_batch` | **does not write `document_chunks.embedding` at all** (see deviations); copy unchanged |
| `rag_recaption_write_chunk` (published image chunk, recaption run) | copy equal to the cast of the new vector |
| direct INSERT into `document_chunks` (legacy TS path) | copy equal to the cast |
| direct UPDATE of `embedding`; UPDATE to NULL | copy follows; NULL removes it |
| `rag_publish_document_version` superseding a version (D-58 demotion) | old copies gone, new copies present |
| `rag_soft_delete_document` | cleared 3 of 3 float4 values; no copy left for them |
| tenant key move to a non-enabled key | copy removed (single-tenant: `s:moved`, applied; multi-tenant: tenant B) |
| tenant key move to an enabled key (multi-tenant only) | copy moves under the new key |

Further coverage, all passing:
- **Off equals today (G12-OFF-4):** with no state row, writes, upserts, a direct update and two publishes leave both tables empty.
- **HOT flip:** with the trigger present and the tenant enabled, the first publish gives updated = hot = 20 and the superseding publish gives updated = 40, hot ≥ 20.
- **Disable:** `disable` stops writes and keeps existing copies; `disable` on an absent tenant returns `absent` and writes no row.
- **Enable:** leaves `converting` and `ready` unchanged; re-enabling from `disabled` returns `converting` with `converted_at` and `ready_at` cleared.
- **Status:** reads `absent` with `index_valid` true, and `index_valid` false after `indisvalid = false`.
- **Cast identity:** the copy equals the halfvec parsed from the same JSON, and a vector with norm 3 keeps its norm (no normalisation).
- **Grants:** client roles have no access to either table or to any of the five functions, the trigger functions included; service_role can execute the three state functions.
- **Guard:** a forged key in a service_role insert or update is rewritten to the chunk's own key.
- **Other-mode keys:** each state function refuses a key of the other deployment mode with 22023, and so does the state-table guard.
- **Inventory:** has the two new rows, and the FK has `confdeltype = 'c'`.
- **Purge:** `rag_purge_lineage` leaves no copy of the purged chunks, another document keeps its copy, and every `rag_purge_verify` store reads 0.
- **Re-apply:** applying the file twice gives an equal catalog (functions with ACLs, indexes, triggers, table ACLs and RLS).

## Gates (run in the foreground, in shards)

| Gate | Result |
|---|---|
| `npm ci --ignore-scripts` | ok |
| `node scripts/ci/check-migration-numbers.mjs` | ok |
| `tests/rag-db/halfvec-store.test.mts` + `purge-store-coverage.test.mts` | 67 pass, 0 fail, 1 skip |
| `tests/rag-db/publish-hot-flip.test.mts` | 8 pass |
| `tests/rag-db/lexical-stats-triggers.test.mts` | 17 pass, 1 skip (pre-existing) |
| `tests/rag-db/bm25-filter-parity.test.mts` | 10 pass |
| `tests/rag-db/schema-equality.test.mts` | 45 pass |
| `tests/rag-db/search-path-empty.test.mts` | 26 pass |
| `tests/rag-db/base-invoker-grants.test.mts` | 6 pass |
| `tests/rag-db/access-catalog-sentinel.test.mts` | 16 pass |
| `tests/rag-e2e/phase32-all-off.test.mts` | 14 pass (unchanged) |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `node scripts/ci/check-rag-boundary.mjs` | ok |

Environment note: phase32-all-off first failed in its `before` hook for two reasons, both environmental. The tiktoken cache was missing, so I ran `python3 scripts/ci/fill-tiktoken-cache.py`. The sidecar venv was missing, so I ran `uv sync --frozen` in `rag-sidecar/`, which installs from the committed lockfile with no dependency change. After that the suite passed. Neither step touches a tracked file.

## Deviations

1. **`rag_reembed_write_batch` is not a float4 writer.** Its newest body (0425) raises `reembed_refused: legacy_storage` for the legacy profile and writes `chunk_embeddings` only. The research inventory lists it among the writers of `document_chunks.embedding`. The test therefore asserts that its definition has no `UPDATE public.document_chunks`, that it refuses legacy storage, and that the copy is unchanged; it does not assert that a copy was written. No writer escapes the trigger.
2. **The distinct check uses `OPERATOR(public.<>)` instead of `IS DISTINCT FROM`** for the embedding. Under `search_path=''`, `IS DISTINCT FROM` cannot find pgvector's `=` (error 42883), and it cannot take a schema-qualified operator. Both values are NOT NULL, so `<>` has the same meaning. `tenant_key` (text) keeps `IS DISTINCT FROM`.
3. **The plan text says "If the number is not 1046, rename"**, but its own candidate and every file path are 1047, which is what I claimed. Nothing needed renaming.
4. **The copy invariant (G12-FIX-1) is scoped to the documents each test writes.** Earlier tests leave chunks written while the tenant was not enabled, and converting those belongs to plan 12-06.
5. **Single-tenant tenant moves:** single-tenant has only one valid key. The move to another key (`s:moved`, which the table accepts) is tested in both modes. The "move to an enabled key" case runs in multi-tenant only and is skipped in single-tenant with a reason.
6. **HOT counters as deltas:** PGlite's pending xact stat counters carry over from earlier transactions in the same session, so the HOT test measures the flip as a delta inside the transaction (`publish-hot-flip.test.mts` uses a fresh database).
