---
phase: 09-structure-time-reference-capabilities
plan: 07
subsystem: rag-db
tags: [reference-keys, purge-inventory, access-readiness, sentinel, boundary]
requirements: [CAP-07, CAP-10]
key-files:
  created:
    - supabase/migrations/1038_reference_key_store.sql
    - tests/rag-db/reference-keys-writer.test.mts
    - tests/rag-db/phase9-purge.test.mts
  modified:
    - tests/rag-db/access-catalog-sentinel.test.mts
    - tests/rag-db/access-readiness.test.mts
    - tests/rag-db/access-migrations-apply.test.mts
    - scripts/ci/check-rag-boundary.mjs
---

# Plan 09-07 Summary: reference key store and Phase 9 registration

Executed on Opus (Fable at limit), per the owner's model rule. Branch `exec/09-07`, cut from `plan/phase-09` at 8609f6dc.

## Number claim and scans

- **Claimed number: 1038** (orchestrator assignment 09-06=1037, 09-07=1038, 09-17=1039). Scan: `git fetch origin "+refs/heads/*:refs/remotes/origin/*"`, then `git ls-tree` of `supabase/migrations/` on every origin ref. Numbers present above 1029 on any branch: 1030 to 1036, 1042, 1043. 1037 to 1041 were free. A header-only `BEGIN;`/`COMMIT;` placeholder was committed and pushed at once (e3df07bde); `node scripts/ci/check-migration-numbers.mjs` ok.
- **Newer-body scan of the two registration functions:** `git grep` of `FUNCTION public.(rag_purge_store_inventory|rag_access_readiness)(` under `supabase/migrations` on every origin ref found only 0410 (grants), 0728, 0747, 0933, 0986 and 1021. **No body newer than 1021 (inventory) or 0986 (readiness) exists on any origin branch**, so both were copied whole from those bodies.

## What 1038 adds

- `rag_reference_keys(tenant_key, chunk_id → document_chunks ON DELETE CASCADE, document_id → documents ON DELETE CASCADE, role, ordinal smallint, doc_key text, unit_path text[])`, primary key `(chunk_id, role, ordinal)`; named checks `rag_reference_keys_role_check` (`holds` | `cites`), `_ordinal_check` (0..63 holds, 0..31 cites), `_doc_key_check` (1..200 characters), `_unit_path_check` (1..8 elements, no NULL); indexes `rag_reference_keys_holds_idx (tenant_key, doc_key, unit_path) WHERE role = 'holds'` and `rag_reference_keys_document_idx (tenant_key, document_id)`.
- `rag_reference_key_state(document_id PK → documents ON DELETE CASCADE, tenant_key, stamp, held_keys, cited_keys, truncated_keys, built_at)`, stamp check `^[A-Za-z0-9._:-]{1,128}$`, counts 0 or more.
- Both tables: RLS on, no policy, revoked from PUBLIC/anon/authenticated, SELECT/INSERT/UPDATE/DELETE to service_role, `rag_row_tenant_key_guard` trigger. No index, trigger or column is added on `document_chunks`; no statement of the file updates a chunk row.

### Writer signature and contract

`rag_write_reference_keys(p_tenant_key text, p_document_id uuid, p_stamp text, p_rows jsonb, p_first boolean DEFAULT true, p_last boolean DEFAULT true, p_truncated integer DEFAULT 0) RETURNS TABLE (keys_written integer, keys_removed integer, state_written boolean)` — VOLATILE, SECURITY INVOKER, `SET search_path = ''`, service_role only on the exact signature.

- `p_rows`: JSON array of at most 1,000 objects with exactly `{ chunk_id, role, ordinal, doc_key, unit_path }`.
- **Replace contract: whole-document replace on the first call.** With `p_first` true every key row of the document is deleted before the rows are inserted (counted as `keys_removed`); later pages pass `p_first` false and add rows (a later page that names an already written `(chunk_id, role, ordinal)` raises 22023). **The state row is written on the last call** (`p_last` true): stamp, held and cited counts read from the store, `truncated_keys = p_truncated`, `built_at = now()`. `p_stamp` is checked on every call and stored only on the last, so an interrupted run keeps the old stamp. `p_rows = []` with both flags true records a document indexed with no keys and removes any it held.
- Order of checks: tenant assertion; document id; stamp form; `p_truncated` ≥ 0; flags not NULL; array and 1,000-row cap; shape walk (one EXISTS); duplicates; document in tenant (42501 `tenant_mismatch: document not found in tenant`); every chunk a chunk of that document and tenant (42501 `tenant_mismatch: chunk not in document`); then delete/insert; per-chunk cap re-check (64 held, 32 cited, 22023).

### State read signature

`rag_reference_key_state_for(p_tenant_key text, p_after uuid, p_limit integer) RETURNS TABLE (document_id uuid, version integer, is_current boolean, stamp text, held_keys integer, cited_keys integer, truncated_keys integer, built_at timestamptz)` — STABLE, SECURITY INVOKER, empty search_path, service_role only. **It lists the tenant's ready documents by keyset (document id, limit 1..1,000), current and superseded versions (status `ready`, not provisional, `is_current OR superseded_by IS NOT NULL`: the predicate of `rag_index_backfill_documents`), each with its stored stamp or null when it has no state row.** Failed, quarantined and provisional versions are not listed.

### Stamp form and caps

Stamp `^[A-Za-z0-9._:-]{1,128}$`. Caps (22023): 1,000 rows a call; 64 held and 32 cited keys a chunk; document key 1..200 characters; unit path 1..8 elements, each `level=marker` with level `^[a-z][a-z0-9_]{0,23}$` and marker 1..40 characters with no `=` and no control character (`^[a-z][a-z0-9_]{0,23}=[^=[:cntrl:]]{1,40}$`); page size 1..1,000. These must equal `config/rag/reference-keys.json` (plan 09-08).

### Registration bodies

- `rag_purge_store_inventory()` copied whole from 1021, four rows added: `rag_reference_keys` (store `reference_keys`, `cascade`), `rag_reference_key_state` (store `reference_keys`, `cascade`), `rag_reference_rule_sets` and `rag_reference_aliases` (`exempt`, reason names tenant settings and `rag_reference_tenant_data_delete`). `rag_purge_foreign_stores` and `rag_purge_verify` not redefined.
- `rag_access_readiness()` copied whole from 0986, `'rag_reference_lookup', 'rag_reference_cited', 'rag_as_of_valid_chunks'` appended to `v_optional`.
- Re-run rules in the header: after re-running 0728, 0747 or 1021, re-run 1038; after re-running 0933, 0981 or 0986, re-run 1038.

## Registered names (exactly as written)

- Sentinel `DERIVED_TABLES`: `rag_reference_keys` (self-check column `doc_key`).
- Sentinel `FILTERED_COMMON`: `rag_reference_lookup`, `rag_reference_cited`, `rag_as_of_valid_chunks`.
- Sentinel EXEMPT "Writer or ingestion step": `rag_write_reference_keys`, `rag_reference_key_state_for`.
- Sentinel EXEMPT "Reference tenant data (Phase 9, role 1)": `rag_reference_rule_sets_list`, `rag_reference_rule_set_upsert`, `rag_reference_rule_set_delete`, `rag_reference_aliases_list`, `rag_reference_alias_upsert`, `rag_reference_alias_delete`, `rag_reference_rules_for`, `rag_reference_tenant_data_delete`.
- `access-migrations-apply` `APPLY_ORDER`: `{ stem: '1038_reference_key_store' }` after 0993; `OPTIONAL`: the three readers.
- `TABLE_LOOKUP_RPCS`: `rag_reference_lookup`, `rag_reference_cited`, `rag_as_of_valid_chunks`.

## Gates run (all foreground, both deployment modes where the file loops)

| Gate | Result |
|---|---|
| `node --import tsx --test tests/rag-db/reference-keys-writer.test.mts` | pass 14, fail 0 (RED first against the placeholder: 6 of 7 cases failed per mode) |
| `tests/rag-db/phase9-purge.test.mts` | pass 8, fail 0 |
| `access-readiness` / `access-catalog-sentinel` / `access-migrations-apply` | pass 28 (readiness); sentinel 8+8 ok; apply order 4+4 ok |
| `search-path-empty`, `definer-search-path-pglite`, `base-invoker-grants`, `purge-grants`, `purge-lineage`, `purge-store-coverage` | pass 93, fail 0, skipped 1 (pre-existing skip) |
| `tests/rag-db/schema-equality.test.mts` | pass 45, fail 0 |
| `tests/rag-e2e/phase32-all-off.test.mts` | pass 14, fail 0 (needed `scripts/ci/fill-tiktoken-cache.py` and `uv sync --frozen` in `rag-sidecar` first; environment setup only) |
| `node scripts/ci/check-rag-boundary.mjs` + inline boundary proof | ok; `ok boundary` (one `table-lookup-rpc` violation under `src/app/`, none under `src/lib/rag/`) |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 `error TS` |
| `npm run typecheck:new` | no Phase 1 type errors |
| `check-config`, `check-language-literals`, `check-settings-classification`, `check-migration-numbers` | all exit 0 |
| `git diff --quiet <merge-base> -- supabase ':(exclude)…_reference_key_store.sql'` | exit 0 |

## Deviations

- TDD order: the inventory and readiness bodies landed in the same commit as the Task 1 tables and functions, so the Task 2 and Task 3 test commits were green on first run rather than red first. The Task 1 writer test was run RED against the placeholder before the body was committed.
- "A call that would leave a chunk with more than 64 held or 32 cited rows": with ordinals capped at 63/31 and the primary key, the store cannot exceed the cap; the test covers it as 65 held / 33 cited rows in one call (22023 from the ordinal rule), and a later page that re-names a written `(chunk_id, role, ordinal)` raises 22023 instead of a 23505 unique violation. The post-insert per-chunk count check is kept as a backstop.
- The foreign keys to `document_chunks (id)` add PostgreSQL's referential-action triggers on the chunk table (required by the plan's ON DELETE CASCADE). They add no index, do not block HOT updates and do not fire the vector sync outbox; the `xmin` and outbox assertions pass.

## Deferred

- None found out of scope.

## Owner items

- None. No paid step, no live database write, no deploy.
