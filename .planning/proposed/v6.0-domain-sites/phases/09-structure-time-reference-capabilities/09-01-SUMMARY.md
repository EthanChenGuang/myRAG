# Plan 09-01 summary: chunking profile retire and purge (migration 1027)

Closed 2026-12-05 on branch `exec/09-01` (code head 7fb1b5b1, before this summary). Tasks 1 to 5 were built, tested and pushed before the checkpoint; task 6 (the live apply) is closed with the answer `not-now`. Nothing was applied to a live database.

## Hand-off lines (cited by plan 08.1-32)

phase 9 request 22: delivered by plan 09-01 at 7fb1b5b1
command: npm run rag:chunking -- usage | retire | hold | release | purge
migration: 1027_chunking_profile_retire_purge.sql at cba7042c; applied to no live database by any session
report totals: inactive profile rows; not-current rows with vector; parents of inactive profiles; vector index bytes; database bytes
stale default: failed only; superseded only with --include-superseded
left alone: serving chunks, the active profile, legacy, other profiles, other tenants, documents rows
tests: single-tenant and multi-tenant, 13 files, 268 tests: 267 pass, 0 fail, 1 existing skip (two-tenant case of lexical-stats-triggers in its single-tenant run); 196 s
live apply: owner step behind the checkpoint; answer: not-now; backup note: not given

## Task 6 answer

**not-now**: merge the command, apply nothing live. The owner typed 「09-01 第 6 步你的建议是什么？按照你的建议做。」 in the orchestrator session (session_01Jf64a4whAqBZZohmEdvkMm) on 2026-12-05; the orchestrator recommended `not-now` and relayed it to this session as the owner's answer. Reasons given:

- no live database has a measured need for the cleanup yet;
- the legal database has a bulk ingest in flight (10-05 resume), which fails precondition 3 (no measured run or bulk import in flight);
- `owner-applies` needs a backup note and a destructive-actions ledger line that nobody has written.

The answer approves no live step. Migration 1027 is **merged, not applied live**. Apply it later only through an owner-desk session that states the four preconditions of `09-01-CHECKPOINT.md` (backup note, ledger line in `handoff/ledger/destructive-actions.md`, no measured run or bulk import in flight, dry-run report of the same database read first), then follows the checkpoint's owner steps 5 to 10. No `--apply` was run by any session.

No default was changed by the owner (the nine defaults of the checkpoint stand, including `--apply` needing `--database-host`).

## What was built

- Migration number **1027**, claimed by the placeholder commit `135f25a3` after the scan of 2026-12-04 found no file numbered 1027 to 1039 on any of the 1,361 origin branches; body in `39e5ffbf`, `d9e4ebfb`, `342eb3cb`, `cba7042c`. One common file, idempotent, not folded, redefines nothing (no re-run rule); precheck (55000); four nullable columns on `chunking_profiles` (`retired_at`, `retired_by`, `hold_reason`, `held_at`); partial index `rag_dup_clusters_representative_chunk_idx`; eight functions, all SECURITY INVOKER, empty `search_path`, service_role only, tenant key checked by `rag_assert_tenant_key`; `rag_chunking_purge_batch` has `statement_timeout = '120s'`.
- Subcommands `usage`, `retire`, `hold`, `release`, `purge --profile | --stale` on `npm run rag:chunking`: report first, exit 2 without `--apply`; `--apply` needs `--database-host` equal to the reported host; refusals exit 3.
- Guide: README_RAG_PIPELINE.md, section "Chunking profile retire and purge"; AGENTS.md section 6 bullet and section 16 row.

## Gates (re-run 2026-12-05 at 7fb1b5b1, local only, no live database)

| Gate | Result |
|------|--------|
| `tests/rag-db/schema-migrations.test.mts` (first recorded finished run) | running at the time of this commit; result in the follow-up commit |
| Task 5 PGlite list, 13 files (schema-equality, purge-store-coverage, access-catalog-sentinel, chunking-activation, chunking-cli, rechunk, lexical-stats-triggers, vector-sync-triggers, live-profile-filter, chunking-retire, chunking-purge, chunking-stale-purge, chunking-retire-cli) | 268 tests: 267 pass, 0 fail, 1 existing skip (two-tenant case of lexical-stats-triggers in its single-tenant run); 196 s |
| vitest `tests/rag/rag-pipeline-doc.test.ts tests/rag/agents-guide.test.ts tests/rag/chunking` | 5 files, 514/514 |
| `npm run typecheck:new` | 0 errors |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | exit 0, 0 `error TS` lines |
| eslint on the files this plan touched | 0 errors (8 warnings). The repo-wide `npm run lint` has about 16,900 errors on trunk already (unchanged, as at the checkpoint). |
| check-migration-numbers, check-rag-boundary, check-zod-isolation, check-language-literals, check-identifier-domain-words, check-config, check-settings-classification | all exit 0 |
| `test-shards.mjs --plan=12 tests/rag-db/*.test.mts` | exit 0 |
| pushed-branch check (a commit of the 1027 file on `origin/exec/09-01`) | passed |
| new-function grep outside the four chunking modules | exit 1 (no file), passed |
| Task 3 supabase diff | passed against the trunk parent `b55958f5`. The plan's command uses `git merge-base HEAD origin/main`, which now has two answers because `2a7fe55b` merged the plan branch: `git merge-base` returns `24dd6954` (plan branch, before `1026_medical_lexical_latency.sql` reached trunk), and against it 1026 shows as a difference. Against `b55958f5` the only difference under `supabase/` is the 1027 file. |

## Executor notes

**A7: can anything revive a failed, not-current version?** Searched `supabase/migrations`, `src/` and `rag-sidecar/src` before writing the stale branch. No unguarded path; the stop rule did not trigger.
- `rag_retry_ingestion_job` (0422): failed or needs_review job back to `queued`; writes no `documents` row.
- `rag_claim_ingestion_job(s)` (0865): resumes the in-progress status mapped from the stage, never a terminal one; writes no `documents.status`.
- `rag_advance_ingestion_job` (0810): ready and needs_review branches set `documents.status = 'ready'` with no status test (they need the job lease). Guarded in TS: `callbacks/advance.ts` advances only when the row is `ready`, `quarantined` or `pending_review` (or `processing` under a batch hold) at the publish position; `startProgressiveFinal` continues unless the row is `ready`; everything else goes through `buildQueuedContext`, which refuses `document_not_processing` (409); `parse-external` advances to `parsing` only. Pinned by the SQL retry test and the in-process `buildQueuedContext` test.
- Sidecar (`ledger_client.py`, `tiered.py`): the three direct `ready` endings fire only when `cache_id is None`, which holds only for `kind = dry_run`. **dry_run jobs never carry a document id**: `rag_enqueue_backfill_jobs` (0801) inserts `document_id = NULL`; TS `enqueueJob` passes a document id only with the default kind `ingest`; the sidecar dry path sends no `document_id` and never calls the app begin callback.
- `rag_fail_ingestion_job` and the failed and quarantined advance branches only set `failed` or keep `quarantined`.
- `rag_publish_document_version` (0806) refuses `failed`/`deleted` (`document_not_publishable`); `rag_publish_deferred_ingestion_job` (0801) calls it first and needs an `embedding/embed_deferred` job.
- `rag_write_chunks` (0812) and `rag_write_profile_chunks` (0801) refuse `failed`/`deleted` (`document_not_writable`).
- `rag_begin_document_version` (0425) resumes only `processing` versions; `resumeIngest` returns a failed document as settled.
- `rag_approve_upload` (from `pending_review`), `rag_hold_document_for_review` (from `processing`), `rag_release_quarantine` (from `quarantined`): none starts from `failed`. The two SQL updates to `processing` (0803, 0806) act on held and pending versions.
- `rag_rebuild_rollback` (0809) and `rag_rollout_rebuild_restore_tenant` (0744) skip a previous version whose status is `deleted`, `failed` or `quarantined`.
- 0358 progressive functions point a job at a `processing` version or the current one only.
- Not named in the plan: `rag_set_document_fields` (0801) accepts `status` in (`processing`, `quarantined`, `failed`, `deleted`, `pending_review`) with no SQL transition guard. Callers: `dedup` sets `deleted` on a version it just began; `scan_injection` sets `quarantined` on its ingest-context version (new or resumed `processing`, or passed `buildQueuedContext`); security rescan sets `quarantined` only on `rag_rescan_candidates` (0822: `is_current AND status = 'ready'`). No caller targets a failed version. Same SQL-open, TS-guarded shape the plan accepted for the advance function. See Deferred.
- No TS code writes `documents.status` directly (the only `.from('documents').update` writes source-seen stamps).

**A9 (PGlite):** `pg_relation_size`, `pg_table_size`, `pg_database_size` and the `pg_am` lookup all work in PGlite; the storage test asserts the real index name and a database size above 0.

**A11 (lock statements),** checked against PostgreSQL REINDEX (https://www.postgresql.org/docs/current/sql-reindex.html), VACUUM (https://www.postgresql.org/docs/current/sql-vacuum.html), explicit locking (https://www.postgresql.org/docs/current/explicit-locking.html) and the pgvector README (Vacuuming, NULL vectors, `maintenance_work_mem`). One weaker statement: the docs say only that neither command can run inside a transaction block; the guide derives "so neither can run inside a function" from that.

**Limits (README list) and the test that pins each line:**
- Review items and answer records keep the ids of purged chunks → `chunking-purge.test.mts`, "the stores that keep ids are unchanged".
- No way back from `retired` → `chunking-retire.test.mts`, "after retire nothing writes, maps, activates or restores the profile".
- An eval arm naming a retired profile is answered from legacy rows → `chunking-purge.test.mts`, the override fallback test.
- A chunk delete clears the tenant's centroids → `chunking-purge.test.mts`, the apply test.
- Verdict rows are left in place → `chunking-purge.test.mts`, the stores test (the `rag_injection_verdicts` row is unchanged).
- Migration 1027 redefines nothing → the Task 3 verify (no other file under `supabase/` differs from trunk) and the function count of 8.

## Deviations

- Storage facts name HNSW indexes `<table>.<index>`, so the report sums the `document_chunks` indexes only.
- The usage page adds one entry per class with a NULL profile id carrying distinct document counts; without it the per-class document totals double count across profiles.
- `callChunkingRpcRaw` added, because the lexical fold hook returns a scalar.
- `purgeExitCode` exported from `cli.ts` for the vitest.
- The profile purge page predicate selects a parent-only document only when that parent has become deletable (the resumability test caught an endless no-op page without it).
- `has_more` reads one row past the page.
- Migration SQL was written before its tests within each commit point, not red-first.
- Closing session: `node_modules` was missing in the container, so `npm ci --ignore-scripts` was run before the gates (no lockfile change). The Task 3 supabase diff note above.

## Deferred

- **SQL status-transition guard for `rag_set_document_fields` (0801)**: today the status column it writes is guarded only by its TS callers (A7, last path). A follow-up migration could refuse a transition out of `failed` or `deleted` in SQL.
- Open question 1 (not built): an opt-in that clears the dense vectors of superseded versions without deleting the rows. No class was found where clearing is useful and safe on every path that can revive a version. Reopen if `usage` on a real database shows superseded versions with vectors outside link lineages.
- Open question 2: if `usage` shows most not-current rows with vectors in `in_flight`, `held` or `other`, the default stale purge removes little there. Routes: fail or delete the abandoned versions first, or a follow-up plan with an age bound.
- The live apply of 1027 and any `--apply` run: owner-desk session with the four preconditions.
