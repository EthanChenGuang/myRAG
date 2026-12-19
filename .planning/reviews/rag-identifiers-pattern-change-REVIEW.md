# Code review: debug/rag-identifiers-pattern-change

- Head: `e514b917` (base `ab30167`); merges cleanly onto main `d3c5d8fb` (git merge-tree, no conflict; main adds no migration above 1063, so no 1064 number clash).
- Scope: `supabase/migrations/1064_identifier_pattern_stamp.sql`, `src/lib/rag/identifiers/{cli,patterns}.ts`, `src/lib/rag/ingest/{lookup-backfill,lookup-backfill-cli,write-indexers,writer}.ts`, `tests/rag-db/identifier-index.test.mts`, `tests/rag-db/access-catalog-sentinel.test.mts`.
- Verdict: **WARN** (0 BLOCK, 3 WARN, 4 INFO). The fix is correct and tenant-safe; the warnings are about lock duration on the live `documents` table, the one-time full re-index after apply, and a missing guard test.

## Checks run (local only, $0, no remote DB)

| Check | Result |
| --- | --- |
| `node --test tests/rag-db/identifier-index.test.mts` | 21 pass, 0 fail |
| `tests/rag-db/schema-equality.test.mts` | 45 pass, 0 fail |
| `tests/rag-db/schema-migrations.test.mts` | 28 pass, 0 fail |
| `tests/rag-db/access-catalog-sentinel.test.mts` | 16 pass, 0 fail |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `node scripts/ci/check-rag-boundary.mjs` | ok, no violations |
| Ad hoc probe (not committed): authenticated `UPDATE documents SET identifiers_patterns_stamp = ...` in both modes | refused 42501 by `rag_guard_identifier_stamp`; owner's ordinary edit still allowed |

## Findings

### WARN-1: CHECK constraint is validated with a full scan of `documents` under ACCESS EXCLUSIVE, and the migration sets no `lock_timeout`
`1064_identifier_pattern_stamp.sql:36-48`. `ADD COLUMN` without a default is metadata-only, but `ADD CONSTRAINT ... CHECK (...)` (no `NOT VALID`) scans every row of `documents` to validate, and because the whole file is one transaction the ACCESS EXCLUSIVE lock from the `ALTER TABLE` is held through that scan, the trigger creation and the function definitions until `COMMIT`. On legal, finance and medical, where `documents` is large, every read of `documents` (chat retrieval joins, publishes) queues behind it; and with no `lock_timeout`, the `ALTER` itself waits behind any long-running transaction while blocking everything after it (the 1052 lesson). The column is new and all NULL, so there is nothing to validate.
Fix: `ADD CONSTRAINT ... NOT VALID` (optionally `VALIDATE CONSTRAINT` in a separate statement/transaction, which takes only SHARE UPDATE EXCLUSIVE), and `SET LOCAL lock_timeout = '5s'` at the top of the transaction so an apply that cannot get the lock fails fast and can be retried. Alternatively drop the CHECK: both writers already validate the format.

### WARN-2: after 1064 is applied, the first `rag:identifiers` run lists every already-indexed version of the tenant as stale
Every version indexed before 1064 has `identifiers_patterns_stamp IS NULL`, which `IS DISTINCT FROM` any stamp, so the first run re-extracts and rewrites identifiers for the whole tenant (current and superseded), and the dry-run/run lines report them as "built with older identifier patterns" although most were built with the current ones. Correct by design (an unstamped version cannot be proven fresh). Cost on large tenants: every chunk of every ready version is read and re-extracted, and one `documents` UPDATE per version writes the stamp; `rag_write_chunk_identifiers` (0860) updates only chunks whose values differ, so with unchanged patterns the chunk writes are few. Where patterns really changed, each changed chunk is a non-HOT update (GIN `idx_document_chunks_identifiers_norm`, 0854), which re-inserts the row into every index of `document_chunks`, HNSW included (about 3.4 ms a row live, per AGENTS.md 1031): pre-existing writer behaviour, but 1064 is what makes a tenant-wide pattern-change re-index reachable, so `--batch-size` and an off-peak window matter. The operator should know before running it. Suggest: say so in the 1064 header and in the hand-off (dry run first, it prints the count), or word the stale note as "not stamped or built with other patterns".

### WARN-3: no committed test for the client-write guard on the new column
`rag_guard_identifier_stamp` follows the 1055 pattern and works (verified ad hoc above), but unlike 1055 (`tests/rag-db/version-label-guard.test.mts`) nothing in the branch asserts it, so a future re-creation of `documents` or a dropped trigger would go unnoticed. Add an authenticated-refused / service_role-allowed case to `identifier-index.test.mts` in both modes.

### INFO-1: listing evaluates the chunk EXISTS for every candidate row
`rag_identifier_backfill_documents` computes `unindexed` in the inner select list, so the `document_chunks` probe runs for every ready version of the tenant even when the stamp alone already decides. Steady-state cost equals the 0860 listing (which also probes every row), so no regression; a reorder (`stamp IS DISTINCT FROM p_stamp OR EXISTS (...)` in WHERE, reason computed after) would skip the probe for stale rows. Nit.

### INFO-2: attribute identifiers (TPL-04) are not part of the stamp
`identifierPatternsStamp` covers the built-in rule and the tenant's compiled patterns only. Identifiers merged from flagged document attributes change on an attribute import without changing the stamp, so such a version is not re-listed. Pre-existing behaviour (0860 never listed it either); out of scope for this fix, worth a line if someone relies on `rag:identifiers` after an attribute import.

### INFO-3: `documents.identifiers_norm` / `identifiers_raw` (0854) themselves have no client-write guard
Pre-existing, not introduced here; noticed while checking the 0320 guard coverage of the new column.

### INFO-4: AGENTS.md has no line for 1064
AGENTS.md lists the non-folded migrations and their re-run rules. 1064 redefines nothing (0860 is untouched, so no 08xx re-run rule applies) and needs 0320, 0854 and 0860 first; a one-line entry near "Retrieval tuning (Phase 4.2)" (identifier index) would keep the list complete: "Migration 1064 (common file, not folded, service role only): `documents.identifiers_patterns_stamp` and `rag_identifier_backfill_documents`; `rag:identifiers` also re-indexes versions built with other patterns; first run after apply re-indexes every unstamped version; no re-run rule." Not edited here (docs only on request).

## Focus items

1. **Migration safety**: idempotent (`ADD COLUMN IF NOT EXISTS`, constraint guarded by catalog lookup, `DROP TRIGGER IF EXISTS`, `CREATE OR REPLACE`). No default, no backfill, no index. Lock concern in WARN-1. No existing function redefined, so no 08xx/09xx/10xx re-run rule is triggered; re-running 0860 or 0854 leaves 1064 in place. Common file, works in both modes (tests run single- and multi-tenant). Grants: both functions REVOKE from PUBLIC/anon/authenticated, GRANT service_role; asserted by test. 0320 guard covers the column under its own trigger (verified). Statement triggers on `documents` UPDATE (0603/0931 semantic cache, 0702 vector sync, 0983/0987 scope centroids, 0969 golden evidence) compare specific columns, none of which is the stamp, so a stamp write flushes no cache and enqueues no sync.
2. **Tenant isolation**: both functions call `rag_assert_tenant_key` first and name `tenant_key` in every predicate (documents and the chunk probe). Stamping another tenant's id returns false and leaves the row NULL (test). The run test asserts tenant B's chunks are byte-identical.
3. **Stamp correctness**: `identifierPatternsStamp` returns null when `loadFailed`, so a version indexed with the built-in rule only is never recorded as fresh; the CLI then falls back to the 0860 listing and says so. The stamp is written only after every `rag_write_chunk_identifiers` page succeeded (a throw skips it); an abort before the stamp leaves the version listed. The indexer re-extracts all chunks of the version (not only unindexed ones), so a stale listing really rebuilds identifiers. Pattern change mid-run: the stamp reflects the patterns used, so a version built with the older set is listed again next run. Superseded versions are listed and re-indexed, as in 0860 (test covers it). Keyset paging by id means a version whose stamp write failed is not re-listed in the same run (no loop).
4. **Fallback / defaults**: missing 1064 (PGRST202 / 42883) falls back to the 0860 listing with a note in the output (test renames the function); any other error still fails the run. At ingest, a missing `rag_stamp_document_identifiers` is caught, logged once per code and process under `[Ingest]` with ids and codes only, and never fails indexing. With `RAG_IDENTIFIER_INDEX` off nothing new runs. Tables kind unchanged.
5. **Tests**: meaningful (stale/unindexed reasons, idempotent stamp, pattern change re-index end to end, second run empty, tenant B untouched, fallback, grants, format refusals). Gap in WARN-3.
6. **Docs**: INFO-4.
