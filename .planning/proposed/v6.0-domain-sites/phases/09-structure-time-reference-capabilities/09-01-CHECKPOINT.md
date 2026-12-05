# 09-01 checkpoint: owner decision on the live apply (Task 6)

Status: **waiting for the owner.** Tasks 1 to 5 are done, tested and pushed on `exec/09-01`. No session has applied migration 1027 to a live database or run `--apply` on one, and none will. The SUMMARY is written only after the owner answers.

## What is built

- Migration number **1027** (`supabase/migrations/1027_chunking_profile_retire_purge.sql`). The scan of 2026-12-04 found no file numbered 1027 to 1039 on any of the 1,361 origin branches. The planning text names 1027 only for this plan. Number claim: commit `135f25a30` (placeholder, pushed first). The body followed in `39e5ffbf0`, `d9e4ebfb2`, `342eb3cbf` and `cba7042c9`.
- Shape: one common file, idempotent, not folded into the setup files. It redefines nothing and needs no re-run rule. It has a precheck (55000), four nullable columns on `chunking_profiles` (`retired_at`, `retired_by`, `hold_reason`, `held_at`), one partial index `rag_dup_clusters_representative_chunk_idx`, and eight functions. All eight are SECURITY INVOKER with an empty `search_path` and service_role only. Every function that takes a tenant key calls `rag_assert_tenant_key` first. `rag_chunking_purge_batch` carries `SET statement_timeout = '120s'`.
- Five subcommands on `npm run rag:chunking`: `usage`, `retire`, `hold`, `release`, `purge` (`--profile` or `--stale`). Every subcommand that writes prints its report first and exits 2 without `--apply`. `--apply` also needs `--database-host <host>`, equal to the host the report prints. Refusals exit 3.
- Guide: README_RAG_PIPELINE.md, section "Chunking profile retire and purge" (operator order, locks, serving effects, limits). AGENTS.md has a section 6 bullet and a section 16 row.

## Test results (local PGlite only, both tenancy modes)

| Gate | Result |
|------|--------|
| `tests/rag-db/chunking-retire.test.mts` (retire, hold, usage, tenants, storage) | 24/24 (12 per mode) |
| `tests/rag-db/chunking-purge.test.mts` (profile purge) | 16/16 (8 per mode) |
| `tests/rag-db/chunking-stale-purge.test.mts` (stale purge, job retry) | 14/14 (7 per mode) |
| `tests/rag-db/chunking-retire-cli.test.mts` (CLI: in-process two-tenant run plus a single-tenant child process) | 19/19 |
| Task 5 DB list (schema-equality, purge-store-coverage, access-catalog-sentinel, chunking-activation, chunking-cli, rechunk, lexical-stats-triggers, vector-sync-triggers, live-profile-filter plus the four files above) | 268 tests: 267 pass, 0 fail, 1 existing skip (a two-tenant case of lexical-stats-triggers in its single-tenant run) |
| `tests/rag-db/schema-migrations.test.mts` | see the final report (it runs about 15 minutes) |
| vitest `tests/rag/chunking`, `rag-pipeline-doc`, `agents-guide` | 514/514 |
| vitest `chunking-profile-routes`, `config-chunking-panel`, `lexical-stats-cli` (importers) | 156/156 |
| `npx next typegen && npx tsc --noEmit`, `npm run typecheck:new` | 0 errors |
| check-migration-numbers, check-rag-boundary, check-zod-isolation, check-language-literals, check-identifier-domain-words, check-config, check-settings-classification, test-shards plan | all exit 0 |
| `npm run lint` on the touched files | 0 errors. The repo-wide lint has about 16,900 errors on trunk already. |

## Owner steps, in order (by hand, from the README section)

Before any `--apply` on a live database, the owner states these four things:

1. **Backup note**, one of: `point-in-time recovery available`, `dump sha256 <64 hex>`, or `none, accepted by the owner`.
2. **Ledger line** in `handoff/ledger/destructive-actions.md` on `ops/orchestrator-briefs`, written by the owner or the orchestrator. Form: `<UTC date time>; chunking profile retire and purge; <database host from the report>; migration 1027 applied: yes; profiles retired: <ids>; per purge run: <scope>, <tenant hashes>, chunks=<n>, parents=<n>; backup: <note>; started by: owner`.
3. **No measured run and no bulk import is in flight** on that database.
4. **The dry-run report of the same database was read first**: `usage`, then each `retire` and `purge` without `--apply`, including the effect lines (scope centroids, vector sync, lexical statistics, duplicate clusters). The host line of the report is the value for `--database-host`.

Then:

5. Apply `supabase/migrations/1027_chunking_profile_retire_purge.sql` to the live database (owner, through the Supabase confirmation channel).
6. `npm run rag:chunking -- usage` and record the five totals.
7. `npm run rag:chunking -- retire <id> --doc-type <type>` (report), then the same command with `--apply --database-host <host>`.
8. `npm run rag:chunking -- purge --profile <id> --doc-type <type> --tenant <key>` (report), then with `--apply --database-host <host>`. Repeat per tenant or use `--all-tenants`. Then `purge --stale` the same way.
9. `REINDEX INDEX CONCURRENTLY` on each HNSW index the report lists (set `maintenance_work_mem` first, check for a `_ccnew` leftover), then `VACUUM (ANALYZE)` on `document_chunks`, `document_parents`, `chunk_embeddings` and `rag_table_rows`.
10. Run `usage` again, then the follow-ups: `rag:lexstats -- check`, `rag:scope-centroids -- --tenant <key>` where the scope gate is on, `rag:dup-clusters` where duplicate clusters are on, `rag:vector-sync -- drain` and `status` where a target is enabled.

## Answer phrases

Reply with one of these:

- `owner-applies`, with the backup note, a confirmation of the ledger line, and a confirmation that no measured run is in flight.
- `not-now`: merge the command and apply nothing.
- `change-defaults: <which default or question, and the new value>`

## Defaults the owner may change

1. Migration number 1027.
2. Retire is deployment-wide; purge is per tenant or `--all-tenants`.
3. The stale default is `failed` only; `--include-superseded` is an opt-in. The clearing of dense vectors of superseded versions is not built.
4. Comparison arms: the automatic refusals plus the operator hold.
5. Review items keep the ids of purged chunks; there is no way back from `retired`; verdict rows are left in place.
6. No switch and no new variable.
7. REINDEX INDEX CONCURRENTLY, then VACUUM (ANALYZE).
8. The report totals map to the owner's five cleanup counts.
9. Added by the planner: `--apply` needs `--database-host`.

## Open questions (from the plan, unchanged)

1. **Not built:** an opt-in that clears the dense vectors of superseded versions without deleting the rows. No class was found where clearing is useful and also safe on every path that can revive a version. If `usage` shows superseded versions with vectors outside link lineages on a real database, reopen it.
2. If `usage` shows most not-current rows with vectors in `in_flight`, `held` or `other`, the default stale purge removes little there. The routes are to fail or delete the abandoned versions first, or a follow-up plan with an age bound.

## Executor notes for the SUMMARY (recorded now so they are not lost)

**A7: can anything revive a failed, not-current version?** I searched `supabase/migrations`, `src/` and `rag-sidecar/src` before writing the stale branch. No unguarded path was found, so the stop rule did not trigger. One line per path:
- `rag_retry_ingestion_job` (0422): a failed or needs_review job goes back to `queued`. It writes no `documents` row.
- `rag_claim_ingestion_job(s)` (0865): resumes the in-progress status mapped from the stage, never a terminal one. It writes no `documents.status`.
- `rag_advance_ingestion_job` (0810): its ready and needs_review branches set `documents.status = 'ready'` with no status test (they need the job lease). The guard is in TS. `callbacks/advance.ts` advances only when the row is `ready`, `quarantined` or `pending_review` (or `processing` under a batch hold) at the publish position. `startProgressiveFinal` continues unless the row is `ready`. Everything else goes through `buildQueuedContext`, which refuses `document_not_processing` (409). `parse-external` advances to `parsing` only. Pinned by the SQL retry test and the in-process `buildQueuedContext` test.
- Sidecar (`ledger_client.py`, `tiered.py`): the three direct `ready` endings fire only when `cache_id is None`, and that holds only for `kind = dry_run` (`_hand_over` returns None only for dry_run; `_native_parse` is not called for dry). **dry_run jobs never carry a document id**: `rag_enqueue_backfill_jobs` (0801) inserts `document_id = NULL`; the TS `enqueueJob` passes a document id only with the default kind `ingest`; the sidecar dry path sends no `document_id` field and never calls the app begin callback.
- `rag_fail_ingestion_job` and the failed and quarantined advance branches: these only set `failed` or keep `quarantined`.
- `rag_publish_document_version` (0806) refuses `failed`/`deleted` (`document_not_publishable`). `rag_publish_deferred_ingestion_job` (0801) calls it first and also needs an `embedding/embed_deferred` job.
- `rag_write_chunks` (0812) and `rag_write_profile_chunks` (0801) refuse `failed`/`deleted` (`document_not_writable`).
- `rag_begin_document_version` (0425) resumes only `processing` versions. `resumeIngest` returns a failed document as settled.
- `rag_approve_upload` (only from `pending_review`), `rag_hold_document_for_review` (only from `processing`), `rag_release_quarantine` (only from `quarantined`): none starts from `failed`. The two SQL updates to `processing` (0803, 0806) act on held and pending versions.
- `rag_rebuild_rollback` (0809) and `rag_rollout_rebuild_restore_tenant` (0744) skip a previous version whose status is `deleted`, `failed` or `quarantined`.
- 0358 progressive functions: they point a job at a `processing` version or the current one only.
- **Not named in the plan:** `rag_set_document_fields` (0801) accepts `status` in (`processing`, `quarantined`, `failed`, `deleted`, `pending_review`) with no transition guard in SQL. Its callers set status only as follows: `dedup` sets `deleted` on a version it has just begun; `scan_injection` sets `quarantined` on the version in its ingest context, which is new or resumed `processing` (inline) or passed `buildQueuedContext` (queued); security rescan sets `quarantined` only on `rag_rescan_candidates` (0822: `is_current AND status = 'ready'`). No caller targets a failed version. This is the same SQL-open, TS-guarded shape as the advance function that the plan accepted. I record it rather than stop, and the orchestrator may want an SQL transition guard as a follow-up.
- No TS code writes `documents.status` directly (the only `.from('documents').update` writes source-seen stamps).

**A9 (PGlite)**: `pg_relation_size`, `pg_table_size`, `pg_database_size` and the `pg_am` lookup all work in PGlite. The storage test asserts the real index name and a database size above 0.

**A11 (lock statements)**, checked against: PostgreSQL REINDEX (https://www.postgresql.org/docs/current/sql-reindex.html), VACUUM (https://www.postgresql.org/docs/current/sql-vacuum.html), explicit locking (https://www.postgresql.org/docs/current/explicit-locking.html), and the pgvector README (Vacuuming, NULL vectors, `maintenance_work_mem`). One weaker statement: the docs say only that neither command can run inside a transaction block. The guide derives "so neither can run inside a function" from that.

**Limits list, and the test that pins each line:**
- Review items and answer records keep the ids of purged chunks → `chunking-purge.test.mts`, "the stores that keep ids are unchanged".
- There is no way back from `retired` → `chunking-retire.test.mts`, "after retire nothing writes, maps, activates or restores the profile".
- An eval arm that names a retired profile is answered from legacy rows → `chunking-purge.test.mts`, the override fallback test.
- A chunk delete clears the tenant's centroids → `chunking-purge.test.mts`, the apply test.
- Verdict rows are left in place → `chunking-purge.test.mts`, the stores test (the `rag_injection_verdicts` row is unchanged).
- Migration 1027 redefines nothing → the Task 3 verify (no other file under `supabase/` differs from trunk) and the function count of 8.

**Deviations:**
- The storage facts name HNSW indexes `<table>.<index>`, so the report can sum the `document_chunks` indexes only.
- The usage page adds one entry per class with a NULL profile id, carrying distinct document counts. Without it the per-class document totals would double count across profiles.
- `callChunkingRpcRaw` was added, because the lexical fold hook returns a scalar.
- `purgeExitCode` was exported from `cli.ts` for the vitest.
- The page predicate of the profile purge selects a parent-only document only when that parent has become deletable. The resumability test caught an endless no-op page without this.
- `has_more` reads one row past the page.
- Migration SQL was written before its tests within each commit point, not red-first.
