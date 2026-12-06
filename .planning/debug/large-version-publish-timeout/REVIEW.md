---
phase: debug-large-version-publish-timeout
reviewed: 2026-12-05T11:46:42Z
depth: standard
files_reviewed: 10
files_reviewed_list:
  - supabase/migrations/1031_large_version_writer_timeouts.sql
  - tests/helpers/large-version-writers.ts
  - tests/rag-db/large-version-writer-timeout.test.mts
  - tests/rag-db/effective-dates.test.mts
  - tests/rag-db/ingestion-schema.test.mts
  - tests/rag-db/phase32-columns-checks.test.mts
  - tests/rag-db/phase32-migrations-apply.test.mts
  - tests/rag-db/quarantine-reasons.test.mts
  - tests/rag-db/supersession.test.mts
  - tests/rag-db/upload-approval.test.mts
findings:
  blocker: 0
  high: 2
  medium: 3
  low: 4
  critical: 0
  warning: 5
  info: 4
  total: 9
status: issues_found
---

# Migration 1031 (large-version writer timeouts): Code Review Report

**Reviewed:** 2026-12-05T11:46:42Z
**Depth:** standard (with targeted cross-file tracing of SQL callers)
**Files Reviewed:** 10 (change range `65a1c030^1..HEAD`)
**Status:** issues_found

Severity mapping: Blocker = critical; High and Medium = warning; Low = info. Necessity was not assessed (`.claude/gsd-core/references/necessity-review.md` was not loaded for this review), so the frontmatter has no `necessity:` count.

## Summary

1031 is correct for what it does. All 14 `ALTER FUNCTION` signatures match the newest body. It is idempotent. Its re-run list, as corrected in 93cdca95, is exact. The tests the train updated are consistent with it. No blocker.

The problem is the scope. The migration header (line 1) and AGENTS.md:108 describe the 14 as "the writers that change every chunk of one version", and that is not true. At least seven other RPC-reachable functions run the same non-HOT whole-version `document_chunks` UPDATE. Every function that publishes several versions from SQL in one statement is also uncovered: rebuild activate and rollback, and the rollout functions. These paths still fail with 57014 under the 8 s role timeout, for the same cause the debug fixed. In the rebuild and rollout case, 60 s would not fix it either.

On the ingest path, the 60 s value equals the route's `maxDuration` (60), and the publish stage can start with almost no slice time left. So Vercel, not Postgres, sets the real limit. The new "behaviour" test only repeats the catalog test. It never touches the HNSW index, which is the cause it describes.

### Answers to the five questions

1. **Signatures and overloads.** All 14 match the newest CREATE. One overload exists per name across all migrations and both setup files, so none is left unaltered. Newest bodies:
   - publish 0806:521
   - deferred publish 0801:1479
   - approve 0806:614
   - release-reasons 0804:83 (0804:81 drops and recreates it)
   - reject 0803:224
   - set_document_fields 1029:30
   - mark_failed 1029:181
   - effective_dates 0807:44 (`real, uuid` with defaults; the type list matches)
   - hold 0803:130
   - upload_scopes 0818:16
   - retry 1030:228
   - soft_delete 0357:6
   - write_chunks 0812:13
   - write_profile_chunks 0801:507

   No migration uses `RESET ALL`, a dynamic `ALTER FUNCTION`, or a proconfig assertion that 1031 would trip. No file numbered above 1031 exists.
2. **Idempotency and re-run list.** `ALTER FUNCTION … SET` replaces the entry in place: `search_path` is kept, `statement_timeout` is added or overwritten. The precheck is read-only, so a re-run is safe. The list in the header (lines 11-13) and AGENTS.md:108 is exactly the set of files that CREATE any of the 14: 0310, 0313, 0314, 0319, 0353, 0357, 0359, 0408, 0422, 0424, 0425, 0801, 0803, 0804, 0806, 0807, 0812, 0818, 1028, 1029, 1030 and the two setup files. 93cdca95 is verified: removing 0316 was right (it defines only `rag_release_quarantine`, which is not one of the 14), and adding 0314, 0319, 0357, 0422, 0804 and 0818 was right. `supabase/patches/` and `supabase/optional/` redefine none of the 14.
3. **1027 text.** No correction is required. The 1027 header (line 487) only says "at the statement timeout it is rolled back whole (57014)". The README "Time bound" paragraph (README_RAG_PIPELINE.md:550) already hedges: "or at the calling role's statement timeout where the platform does not apply the function's own setting". `purge-ops.ts` calls `rag_chunking_purge_batch` as a top-level PostgREST RPC, which is the case where the 120 s applies. The wording is imprecise (see LR-02), not wrong.
4. **Other SQL callers of the publish.** See HR-02. These are all uncovered and stay at 8 s:
   - `rag_rebuild_activate` (0809:356; publish at 0809:424) and `rag_rebuild_rollback` (0809:441), reached by RPC from `src/lib/rag/ingest/rebuild/run.ts:561,572`.
   - `rag_rollout_rebuild_publish_tenant` and `rag_rollout_rebuild_restore_tenant` (0744:126 and 0744:207), reached through the RPCs `rag_rollout_start`, `rag_rollout_set_tenant`, `rag_rollout_rollback` and `rag_rollout_finish`.

   These loop over every item of a run in one statement, so the limit applies to the run's total chunk count, not one version's. Legacy `rag_release_quarantine` (0425:3288) also nests the publish but has no app caller (LR-03).
5. **Tests.** `writerProconfig` is correct for every place it is used: proconfig order after ALTER is `search_path` first, then the timeout, and 1027 declares the same order. `OWN_TIMEOUTS` covers only 1027 (LR-01). The behaviour test proves nothing that the catalog test does not already prove (MR-03).

## Narrative Findings (AI reviewer)

## High

### HR-01: The 14-writer list misses other whole-version chunk writers that fail the same way

**File:** `supabase/migrations/1031_large_version_writer_timeouts.sql:1,19-34`; `AGENTS.md:108`; `tests/helpers/large-version-writers.ts:1-17`

**Issue:** The header says 1031 covers "the writers that change every chunk of one version". These RPC-reachable functions also UPDATE every chunk row of a document, and none of them gets a timeout:

| Function (newest file) | Column it updates | Why the update is non-HOT | App caller |
| --- | --- | --- | --- |
| `rag_confirm_supersession` (0806:261), `rag_undo_supersession` (0806:402) | `is_current` | Partial-index predicate, the same cause the debug found | `versions/admin.ts:373,407`, `versions/detect.ts:335` |
| `rag_set_document_scopes` (0805:295) | `scopes` | GIN index `document_chunks_scopes_gin`, 0801:115 | `scopes/admin.ts:239` |
| `rag_set_document_attributes` (1005:173), `rag_apply_document_attributes` (1005:107), `rag_import_document_attributes` (1005:303) | `attributes` | GIN index, 1001:214 | `attributes/apply.ts:100,223` |
| `rag_set_document_access_groups` (0927), through the trigger `rag_access_groups_propagate` (0923:57) | `access_groups` | GIN index, 0921:65 | `access/documents.ts:74` |
| `rag_mark_provisional` (0358:12), `rag_clear_provisional` (0358:105) | `provisional` | Not indexed, but with fillfactor 100 a full page cannot take a HOT tuple | `ledger.ts:248,272` (only with `RAG_PARSE_PROGRESSIVE`) |

Each of these is one statement over the whole version. Every new row version is inserted into the HNSW index again (about 3.4 ms a row live). A legal document of more than about 2,400 chunks therefore still gets 57014 when an admin confirms or undoes a supersession, relabels its access groups, sets its scope tags or imports attributes.

The catalog test pins only the hardcoded list. A future whole-version writer, or one of the above, will never be flagged.

**Fix:** Extend 1031, or a follow-up 1032 with its own re-run list, to these functions:
```sql
ALTER FUNCTION public.rag_confirm_supersession(uuid, uuid, uuid) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_undo_supersession(uuid, uuid) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_set_document_scopes(uuid, text, text[], uuid) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_set_document_attributes(text, uuid, jsonb) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_apply_document_attributes(text, uuid, jsonb) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_import_document_attributes(text, jsonb, boolean) SET statement_timeout = '60s';
-- plus rag_set_document_access_groups (exact 0927 signature), rag_mark_provisional, rag_clear_provisional
```
Also correct the "every chunk of one version" wording in the 1031 header, AGENTS.md:108 and the helper comment. If any of these is left out on purpose, say so.

### HR-02: Rebuild activation and rollback, and rollouts, publish many versions in one statement at the 8 s role timeout

**File:** `supabase/migrations/0809_rebuild_batches.sql:356-436,441`; `supabase/migrations/0744_rag_rollouts.sql:126-205,207,306,337,451,487,513`; callers `src/lib/rag/ingest/rebuild/run.ts:561,572`, `src/app/api/rag/admin/rollouts/route.ts:156-174`, `src/lib/rag/rollout/cli.ts:171-194`, `src/lib/rag/rollout/promote.ts:418`

**Issue:** The 1031 header (lines 6-8) gives the rule that "a function that calls the publish from SQL" must carry the value itself. It applies that rule to three callers only.

- `rag_rebuild_activate` loops over every `done` item of a run. For each item it copies the old version's vectors into `rag_rebuild_saved_vectors` and then calls `rag_publish_document_version` (0809:424). `rag_rebuild_rollback` reverses this with whole-version chunk UPDATEs.
- `rag_rollout_rebuild_publish_tenant` and `rag_rollout_rebuild_restore_tenant` do the same per tenant. They run inside the RPCs `rag_rollout_start`, `rag_rollout_set_tenant`, `rag_rollout_rollback` and `rag_rollout_finish`.

All of them run in one top-level statement with no function timeout, so they inherit the 8 s. The limit applies to the total chunk count of the run, about 2,400 non-HOT rows summed over all documents plus the vector copy. Any real reparse rebuild therefore cannot be activated or rolled back on the legal project, and each attempt rolls back whole. A 60 s setting would only raise the ceiling to about 17,000 rows per run, still well below a corpus-wide rebuild.

**Fix:** Short term, add `ALTER FUNCTION … SET statement_timeout` to `rag_rebuild_activate(uuid,text)`, `rag_rebuild_rollback(uuid,text)`, `rag_rollout_start`, `rag_rollout_set_tenant`, `rag_rollout_rollback` and `rag_rollout_finish`, with a larger value (for example 300 s) and documented cost. Structurally, make activation and rollback page by item: an `p_after`/`p_limit` keyset in the same style as 1027's purge batch, one transaction per page, and the CLI loops. Each document's swap stays atomic. Record it in the debug file as a known open path.

## Medium

### MR-01: 60 s equals the advance route's maxDuration, and the publish stage starts with no time floor

**File:** `supabase/migrations/1031_large_version_writer_timeouts.sql:8-9`; `src/lib/rag/ingest/stages/publish.ts:148` (`minMsNeeded: 0`); `src/lib/rag/ingest/callbacks/advance.ts:37` (`ADVANCE_SLICE_MS = 40_000`); `src/app/api/internal/rag/ingest/jobs/[id]/advance/route.ts:7` (`maxDuration = 60`)

**Issue:** The header says "60 s matches maxDuration of the internal ingest routes and leaves room for about 15,000 chunks". Both halves are wrong:

- **The publish never has 60 s.** The publish and write stages have `minMsNeeded: 0`, and the deadline is checked only between stages. A publish can therefore start up to about 40 s into a slice, which leaves about 20 s before Vercel kills the function at 60 s. That is about 5,900 chunks. Past that, the function dies first: the client sees an aborted request, while Postgres keeps running and may commit the publish. This produces exactly the `callback_transient` pattern described in the debug file: the advance is aborted, the retry gets 409, and the job goes to dead letter. The "published but terminal state not written" branch (advance.ts:526-545) helps only if the retry reaches it before the lease is lost.
- **The publish updates both versions.** It also updates the previous version (0806 body: `SET is_current = false, embedding = NULL` on `previous.id`), so a re-version of N chunks touches about 2N rows. The 15,000 estimate holds only for a first version.

**Fix:**
- Give `publishStage`, and the write stage when it publishes, a `minMsNeeded` large enough that the publish starts a fresh slice.
- Or set the function timeout below what the route can really give (`maxDuration` − slice − margin), so Postgres cancels it cleanly with 57014 and nothing commits after the client is gone.
- Correct the header numbers either way.

### MR-02: The PostgREST ≥ 12.2 prerequisite is unchecked and missing from the operator guide

**File:** `supabase/migrations/1031_large_version_writer_timeouts.sql:6-7`; `AGENTS.md:108`; `.planning/debug/large-version-publish-timeout.md:44`

**Issue:** The whole fix depends on PostgREST hoisting a function's `statement_timeout` into the request transaction, which it does from 12.2. The debug file lists this as an "assumption to confirm". On an older PostgREST, 1031 applies cleanly, the catalog test passes, and the publish still fails at 8 s. Nothing detects this: no migration check (the version cannot be read from SQL), no status command, no line in `train-live.sql`. AGENTS.md:108 says "which PostgREST hoists into the request" without naming the version.

**Fix:**
- Name the required PostgREST version (≥ 12.2, `db-hoisted-tx-settings` including `statement_timeout`) in AGENTS.md:108 and in the operator steps of `train-live.sql`.
- Add a verification step: the `Server` header of the PostgREST root response, or a one-off RPC to a probe function with `SET statement_timeout` that returns `current_setting('statement_timeout')`. Run it before decision 46 re-queues the jobs.

### MR-03: The "behaviour" test is tautological and never touches the HNSW index

**File:** `tests/rag-db/large-version-writer-timeout.test.mts:38-53,84-128` (in particular lines 43-45 and 103)

**Issue:**
- `rpcLikePostgrest` reads the function's proconfig, applies it with `set_config`, and asserts that `SHOW statement_timeout` equals it. This checks the same fact as the catalog test at lines 75-82, through a hand-written copy of what PostgREST is assumed to do. It would still pass if PostgREST did not hoist, or if hoisting did not apply to nested calls.
- The 3,000-chunk version is written with `p_embeddings => NULL` (line 103). HNSW does not index NULL vectors, so the stated cause, a non-HOT re-insert into HNSW, is never exercised.
- PGlite has no statement timer, so nothing can time out.
- The nested callers that the header argues must carry the value (approve, release, deferred publish) are not run.

What the test actually proves: the proconfig is present, and a 3,000-chunk publish and mark-failed are functionally correct. It costs about 27 s per mode for that.

**Fix:** Either reduce it to a functional large-version test and say so in its name, or make it prove the timing claim:
- Write vectors, so the HNSW index is exercised.
- Add an opt-in real-Postgres check (the debug already used a local PostgreSQL 16) that asserts two things: a nested `SET statement_timeout` does not extend a running statement, and a top-level hoisted value does.
- Add a catalog assertion that every SQL caller of `rag_publish_document_version` carries a timeout. This would have caught HR-02.

## Low

### LR-01: `OWN_TIMEOUTS` lists only 1027, so the helper is wrong for the other functions that carry 120 s

**File:** `tests/helpers/large-version-writers.ts:23-31`

**Issue:** These functions declare `SET statement_timeout = '120s'`: 0309:16 and 121, 0413:415 and 523, 0425:286 and 3508, 0441:195 and 353, 0652:214, 0654:320, 0706:16. For any of them, `writerProconfig` returns `['search_path=""']`. No current caller passes one, but the helper's name and doc comment ("the expected proconfig of a service-role function with an empty search_path") invite general use. The exact-order comparison also depends on ALTER appending the setting.

**Fix:** Build `OWN_TIMEOUTS` from the migration text by regex (as `namesCreated` does). Or narrow the doc comment to "the functions the touched tests check", and compare the proconfig as a set.

### LR-02: The 1027 "Time bound" wording could name the real condition

**File:** `README_RAG_PIPELINE.md:550`; `supabase/migrations/1027_chunking_profile_retire_purge.sql:487`

**Issue:** "It is cancelled after 120 seconds, or at the calling role's statement timeout…" is accurate for the CLI, which calls `rag_chunking_purge_batch` as a top-level PostgREST RPC. Two cases are not covered:
- From the SQL editor, psql or the Management API, the session's own timeout applies, which can be 0, so the batch is not cancelled at all.
- On PostgREST < 12.2 the limit is 8 s.

No correction is required.

**Fix (optional):** "The 120 s applies when the command calls it through PostgREST 12.2 or later. Called from SQL it runs under the session's statement timeout (none, if that is 0)."

### LR-03: Legacy `rag_release_quarantine` nests the publish without a timeout

**File:** `supabase/migrations/0425_search_path_empty.sql:3288-3333`; grants in `0410_security_definer_rpc_grants.sql:601-603`

**Issue:** It is still installed and granted to service_role, and it calls `rag_publish_document_version` from SQL (0425:3333). The app now uses `rag_release_quarantine_reasons` (`quarantine-admin.ts:242`), so the impact is limited to operators who call it by hand.

**Fix:** Add it to the list, or drop the function in a later migration.

### LR-04: phase32-migrations-apply exempts all 14 writers from the "only later files change" check

**File:** `tests/rag-db/phase32-migrations-apply.test.mts:234`

**Issue:** `laterNames` now always contains the 14 names, whether or not a file in the restore set redefines them. The intermediate assertion therefore no longer flags a changed body of one of the 14 after the block is re-applied. The final `differences(final, …)` check after the restore still catches real drift, so no coverage is lost, but the message at line 235 no longer describes what is checked.

**Fix:** Compare those 14 with the proconfig removed, for example by stripping `statement_timeout=` from the snapshot's config column, instead of exempting them by name.

## Deferred

These Medium and Low items do not block the train, but should be tracked:

- **MR-01:** publish-stage time floor and alignment of the 60 s with `maxDuration`; correct the header's "about 15,000 chunks".
- **MR-02:** document and verify PostgREST ≥ 12.2 before the decision-46 re-queue.
- **MR-03:** make the large-version behaviour test prove the timing claim, or rename it.
- **LR-01:** generalise or narrow `OWN_TIMEOUTS` / `writerProconfig`.
- **LR-02:** optional precision in the README 1027 "Time bound" paragraph.
- **LR-03:** cover or drop legacy `rag_release_quarantine`.
- **LR-04:** replace the name exemption in phase32-migrations-apply with a proconfig-insensitive comparison.

---

_Reviewed: 2026-12-05T11:46:42Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Train 80 builder disposition

- HR-01, HR-02: both gaps predate 1031; 1031 does not make them worse. What 1031 did wrong was claim too much: the header and
  AGENTS.md now name the 14 writers as the ingest, approval and retry path and list what is not covered. Two separate fixes remain:
  adding the HR-01 writers to the live ALTER set, and redesigning HR-02 (paging or a higher timeout for multi-version publishes).
  Both change live SQL beyond the scope this desk approved, so they go to the orchestrator as a follow-up debug, not into train 80.
- Also fixed on the train: the 1031 re-run list (93cdca95), the test helper for 1027's 120 s purge batch (4f1e1bb3), and the
  09-01 × 1028 stale-purge hazard (871567a0, quick 261205-t80).
- MR-01..03, LR-01..04: deferred as listed above.
