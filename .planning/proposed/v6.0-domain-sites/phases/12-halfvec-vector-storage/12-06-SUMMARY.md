---
phase: 12-halfvec-vector-storage
plan: 06
status: complete
branch: exec/12-06
migration: supabase/migrations/1050_halfvec_convert.sql
requirements: [VEC-03, VEC-04, VEC-07]
---

# 12-06 SUMMARY: conversion functions and `npm run rag:halfvec` (migration 1050, role M4)

## Number claim (D-11)

I fetched every origin branch and listed `supabase/migrations/` on each. The highest number in use is 1047 (`exec/12-02`). 1048 and 1049 are reserved by the plan text for 12-04 and 12-05, which run in parallel. `1050_halfvec_convert` is the only 105x name in `.planning`. I took **1050**. The placeholder (header plus BEGIN/COMMIT) was committed and pushed first as `chore(12-06): claim migration number 1050`. `check-migration-numbers` passes.

## What was built

`supabase/migrations/1050_halfvec_convert.sql` is a common file. It is idempotent and not folded into the setup files. It opens with a precheck (55000) that the 1047 store objects and `idx_document_chunks_tenant_current_id` exist.

- State columns `rag_halfvec_state.convert_cursor uuid` and `convert_started_at timestamptz` (`ADD COLUMN IF NOT EXISTS`).
- `rag_halfvec_enable(text)` is redefined with the same signature, security and grants. A new enable, or an enable from `disabled`, also clears `convert_cursor` and `convert_started_at`. An enable of a tenant that is `converting` or `ready` still changes nothing.
- New functions, as created. All are SECURITY INVOKER with `search_path=''` and `statement_timeout=120s`. Each asserts the tenant key first where it takes one, has EXECUTE revoked from PUBLIC, anon and authenticated, and is granted to service_role:
  - `rag_halfvec_convert_batch(p_tenant_key text, p_after uuid, p_limit integer, p_apply boolean) RETURNS TABLE (scanned integer, to_insert bigint, to_update bigint, unchanged bigint, next_after uuid, has_more boolean, sweep_done boolean)`
    - Keyset over `(tenant_key, id) WHERE embedding IS NOT NULL`. Limits are 1 to 1000; `apply` must not be null (22023).
    - An apply needs the state `converting` or `ready` (`halfvec_not_enabled`, 55000), and `p_after` must be the stored cursor (`halfvec_cursor_mismatch`, 55000). The state row is locked FOR UPDATE.
    - It upserts `embedding::halfvec(1536)` with an `OPERATOR(public.<>)` guard and advances the cursor. At the end of the sweep it sets `converted_at` and clears the cursor.
  - `rag_halfvec_orphan_batch(p_tenant_key text, p_after uuid, p_limit integer, p_apply boolean) RETURNS TABLE (scanned integer, orphans bigint, next_after uuid, has_more boolean)`. Keyset over `rag_chunk_halfvec_tenant_idx`.
  - `rag_halfvec_check(p_tenant_key text) RETURNS TABLE (status, float4_rows, copy_rows, missing, orphans, sample_size, mismatched_sample, index_valid, index_bytes, enabled_at, converted_at, convert_cursor)`. The sample is every copy row up to 1,000; above that, about 1,000 rows by `TABLESAMPLE BERNOULLI (…) REPEATABLE (1050)`.
  - `rag_halfvec_mark_ready(p_tenant_key text) RETURNS TABLE (status text, ready_at timestamptz)`. It raises `halfvec_not_converted` (55000) unless all of these hold:
    - the state is `converting`;
    - `converted_at` is set and not older than `enabled_at`;
    - the check reads 0 missing, 0 orphans and 0 sampled mismatches;
    - the copy index is valid.
  - `rag_halfvec_clear_batch(p_tenant_key text, p_limit integer, p_apply boolean) RETURNS TABLE (total bigint, batch_rows integer, has_more boolean)`. It raises `halfvec_enabled` (55000) while the tenant is `converting` or `ready`.
  - `rag_halfvec_removal_report() RETURNS TABLE (kind text, tenant_key text, rows bigint, bytes bigint, ok boolean, detail text)`. It returns:
    - a `float4_index` row carrying `pg_get_indexdef` of `idx_document_chunks_embedding`;
    - a `copy_index` row (`rows` is the copy row count);
    - one `tenant` row per tenant with float4 vectors, where `ok` means `ready` and `detail` is the state.
- `src/lib/rag/halfvec/admin.ts` holds the typed wrappers. `HalfvecRpcError` carries the function name, the SQLSTATE and a refusal word from a fixed list, never the message text. It also has the report and apply loops (`convertReport`, `convertApply`, which resumes from the stored cursor, and `clearApply`).
- `src/lib/rag/halfvec/cli.ts` is the CLI, run as `"rag:halfvec": "tsx src/lib/rag/halfvec/cli.ts"` in `package.json`.

Usage:

```
usage: npm run rag:halfvec -- status|check (--tenant <key> | --all)
       npm run rag:halfvec -- enable|ready|disable (--tenant <key> | --all) [--dry-run | --apply --database-host <host>]
       npm run rag:halfvec -- convert|clear (--tenant <key> | --all) [--batch-size <n>] [--dry-run | --apply --database-host <host>]
       npm run rag:halfvec -- removal-report
  --batch-size: 1 to 1000 rows a call (default 500); every writing command prints its report and writes only with --apply
exit codes: 0 done, 1 database error or missing service key, 2 wrong arguments or report only, 3 refused by a gate
```

- `convert` reports the dry-sweep totals, the orphans and the estimate: rows × 3.4 to 15 ms of statement time and rows × 3,400 bytes of copy, marked "estimate (not a measurement)".
- `removal-report` prints blockers and exits 3, with no statement, while the float4 index is absent, the copy index is invalid or any tenant with float4 vectors is not `ready`. Otherwise it prints, and exits 0:
  - the owner confirmation line (`RAG_DENSE_STORAGE=halfvec on every deployment that reads this database`);
  - `DROP INDEX CONCURRENTLY public.idx_document_chunks_embedding;` with the note "from psql, never through the Management API or the dashboard" and lock SHARE UPDATE EXCLUSIVE;
  - the way back (the catalog definition with `CONCURRENTLY` inserted);
  - the deferred step-2 reader list.
- Output carries the `[RAG Halfvec]` prefix, `tenant:<12 hex>` hashes and counts only. `--all` takes its tenants from `rag_halfvec_removal_report`.
- Owner decision Q3-A: the 1047 index, built empty, is filled row by row by these batches. Every call is one statement bounded at 120 s. The validity check reads `indisvalid AND indisready` and `pg_relation_size` from the catalog.

## Sentinel entries

`tests/rag-db/access-catalog-sentinel.test.mts` gained one EXEMPT group for `rag_halfvec_convert_batch`, `rag_halfvec_orphan_batch`, `rag_halfvec_check`, `rag_halfvec_mark_ready`, `rag_halfvec_clear_batch` and `rag_halfvec_removal_report`. The stated reason: service_role only, operator CLI only, tenant-checked where tenant-scoped; they return counts, sizes, states, chunk ids as a paging cursor, index definitions and tenant keys, never chunk text or a vector.

## Gates (foreground, in shards)

| Gate | Result |
|---|---|
| `npm ci --ignore-scripts` | ok |
| `node scripts/ci/check-migration-numbers.mjs` | ok |
| `tests/rag-db/halfvec-convert.test.mts` (both modes) | 29 pass, 0 fail |
| `tests/rag-db/halfvec-convert-cli.test.mts` (both modes + parser) | 15 pass, 0 fail |
| `tests/rag-db/halfvec-store.test.mts` | 51 pass, 0 fail, 1 skip (by design, as in 12-02) |
| `tests/rag-db/access-catalog-sentinel.test.mts` | 16 pass |
| `tests/rag-db/search-path-empty.test.mts` | 26 pass |
| `tests/rag-db/base-invoker-grants.test.mts` | 6 pass |
| `tests/rag-db/schema-equality.test.mts` | 45 pass |
| `tests/rag-db/purge-store-coverage.test.mts` | 16 pass |
| vitest `tests/rag/chunking/cli-args.test.ts`, `tests/rag/agents-guide.test.ts` | 399 pass |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `node scripts/ci/check-rag-boundary.mjs` | ok |
| `node scripts/check-config.mjs` | ok |
| eslint on the new and changed files | 0 errors (7 warnings: interface parameter names, the existing CLI pattern) |

Acceptance greps: `"rag:halfvec"` in package.json gives 1; `SET statement_timeout = '120s'` in 1050 gives 7; `l2_normalize` outside comments gives 0; `halfvec_not_converted` and `halfvec_cursor_mismatch` are present; `rag_halfvec_` appears in the sentinel; `DROP INDEX CONCURRENTLY` appears in cli.ts.

No hosted project was touched. No test reads or uses `SUPABASE_SERVICE_ROLE_KEY`: the CLI tests inject a PGlite service-role client.

## Deviations

1. **`rag_halfvec_check` returns three extra columns** (`enabled_at`, `converted_at`, `convert_cursor`) beyond decision 2. The CLI must resume an applying sweep from the stored cursor, and 1047's `rag_halfvec_status` does not expose it. Changing that function's return type would need a DROP and would break the 1047 re-run.
2. **`applyMode` is exported from `src/lib/rag/chunking/cli.ts`** (a file not in `files_modified`) and its parameter type is made structural. Behaviour is unchanged, and the chunking CLI tests pass.
3. **A wrong `--database-host` exits 3** as the plan says (the chunking CLI exits 2). `--apply` without a host exits 2.
4. **`rag_halfvec_mark_ready` is strict.** A tenant that is already `ready` is refused (55000), as the plan's wording requires. The CLI's `ready` report shows the blocker first.
5. **New test helper `tests/helpers/halfvec-convert-fixture.mts`**, shared by the two new tests. It rebuilds the empty copy index under the same name and operator class with `m = 4, ef_construction = 10`. At m = 64 / ef 200 a WASM PGlite HNSW insert costs about 140 ms a row (42 s for 300 rows), so the suites would not finish. The migration's index parameters are unchanged; the validity and size reads still run against the real index object.
6. **`tests/rag-db/halfvec-store.test.mts` re-apply test** now re-applies 1050 after 1047, which is the new re-run rule (1050 redefines `rag_halfvec_enable`). Without that step the test failed as expected, because 1047 alone restores the old enable body.
7. **`rag_halfvec_clear_batch` returns `total`, `batch_rows` and `has_more`** (no cursor: each call deletes the next rows). The dry report of `clear` uses `total`.

## For later plans

- 12-07: tenant readiness can read `rag_halfvec_status` (unchanged). `ready` is reached only through `rag_halfvec_mark_ready`.
- 12-09: the harness can call `convertApply` and `markReady` from `src/lib/rag/halfvec/admin.ts` on fixture tenants.
- 12-12: AGENTS.md re-run line: "after re-running 1047, re-run 1050".
