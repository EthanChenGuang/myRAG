---
phase: quick-261205-iwg-ingest-writer-guards
reviewed: 2026-12-05T00:00:00Z
depth: standard
diff: 6e57e246...HEAD (branch ci/merge-train-76)
files_reviewed: 9
files_reviewed_list:
  - supabase/migrations/1029_ingest_writer_guards.sql
  - src/lib/rag/ingest/callbacks/advance.ts
  - src/lib/rag/ingest/callbacks/common.ts
  - src/lib/rag/ingest/writer.ts
  - tests/rag-db/ingest-writer-guards.test.mts
  - tests/rag/ingest/advance-outcomes.test.ts
  - tests/rag/ingest/advance-writer-error.test.ts
  - tests/rag-db/phase32-columns-checks.test.mts
  - tests/rag-db/ingestion-schema.test.mts
findings:
  blocker: 0
  high: 1
  medium: 2
  low: 3
  info: 3
  total: 9
status: issues_found
---

# Quick 261205-iwg: Code Review Report

**Verdict:** No BLOCKER. The 1029 bodies match their predecessors exactly apart from the intended changes. One HIGH finding should be fixed before the desk applies 1029 live: the "terminal versions never move" rule has a hole in the sibling function `rag_mark_document_failed`. The two MEDIUM findings should also be fixed.

## Faithfulness check (BLOCKER criteria): passed

- **`rag_set_document_fields`:** The function was extracted and diffed against 1028. The only difference is the guard block at lines 60-70. Nothing else changed: signature `(uuid, text, jsonb)`, `RETURNS TABLE(document_id uuid, status text)`, `SECURITY DEFINER`, `SET search_path TO ''`, `#variable_conflict use_column`, the tenant `FOR UPDATE` lookup with `tenant_mismatch`, the allowed field list, every field validator, the UPDATE, and the 1028 "skip unchanged rows" chunk mirror.
- **`rag_mark_document_failed`:** Diffed against 0425, the newest prior body; 0310 and the setup files hold older `pg_catalog, public` bodies. The only difference is `AND c.status IS DISTINCT FROM 'failed'` at line 198. The `is_current` refusal, tenant guard, definer and search_path are unchanged.
- **Grants:** The REVOKE from PUBLIC/anon/authenticated and the GRANT to service_role match 1028, 0425 and 0410. The file runs in a transaction with a trailing `NOTIFY pgrst`. `CREATE OR REPLACE` keeps the file idempotent.
- **SQLSTATE:** The guard raises SQLSTATE 22023 with the message word `invalid_status_transition`. That word is now in `KNOWN_REASONS` (writer.ts:19), and 22023 is not a transient code, so the writer does not retry the write.
- **Product callers of the setter that send a status:** These are all of them in `src/`, `rag-sidecar/`, `scripts/` and `eval/`; no SQL function calls the setter. Each sends only an allowed move:
  - scan quarantine (`stages/scan-injection.ts:56`): processing→quarantined, or quarantined→quarantined (same status, a no-op) when a later caption or invoice scan quarantines again
  - invoice quarantine (`extractors/invoice.ts:72`): processing→quarantined
  - content duplicate (`stages/dedup.ts:71`): processing→deleted. It runs before the scan, and begin resumes only `processing` versions.
  - security rescan (`security/rescan.ts:478`): ready→quarantined. Candidates are `is_current AND status='ready'` (0822).
- **Paths that do not use the setter:** Upload approval and reject, release, retry (1028), purge, soft delete (0357) and publish hold (0803) all use their own SQL functions.
- **Sidecar handling of 409:** The sidecar treats a 409 from advance, parse-external, translate or detect-vlm as `AppTransientError`, which becomes `_fail(..., "callback_transient", retryable=True)` (`app_client.py:213`, `process_job.py:349`). Nothing else in `src/` or the sidecar consumes these status codes, so the summary's claim holds. See LOW-1 for what is lost.

## HIGH

### HR-01: `rag_mark_document_failed` still moves a terminal (deleted) version to failed, and the 1028 retry then resurrects it

**Status: FIXED** in quick 261205-24a, commit `823be652` (SQL guard in 1029 and its `1029-live.sql` mirror): `deleted` and `failed` are a silent no-op that writes nothing and returns the version's own status; `processing`, `quarantined`, `ready` and `pending_review` are marked failed as before. (The first cut also refused `ready`/`pending_review`; CI ts-db 1/12 on PR #205 showed the queued `needs_review_empty` path legitimately withdraws its own non-current, empty `ready` version through mark-failed, so the follow-up commit on train 76 narrowed the guard to `deleted`/`failed` only.) DB tests in `4b620ffb` (both modes, including "a retried job never revives a soft-deleted version"); caller logs carry rpc, code and reason in `dc51e25b`.

**File:** `supabase/migrations/1029_ingest_writer_guards.sql:175-201`. Callers: `src/lib/rag/ingest/runner.ts:124` and `src/lib/rag/ingest/callbacks/advance.ts:595`.

**Issue:** 1029 rewrites `rag_mark_document_failed` but leaves it without a status guard. It only refuses `is_current` versions. As a result, a non-current `deleted`, `quarantined` or `pending_review` version is flipped to `failed`.

**Failure scenario:** This is the "deleted version comes back" hole that 1029's own header says it closes:
1. While a queued or inline slice of a version is running, a source deletion soft-deletes the lineage. `rag_soft_delete_lineage` (0357) sets every version of the lineage to `deleted, is_current=false`.
2. The slice's next status write is a scan or invoice quarantine. The new guard now refuses it (`deleted -> quarantined`), which is correct. The resulting `IngestWriterError` goes to `failRun`, which calls `markFailed`, which runs `rag_mark_document_failed`. The version becomes `failed`. The new rehydrate-refusal path (advance.ts:595) does the same.
3. The job is `failed`, so it shows up for an admin retry. `rag_retry_ingestion_job` (1028) puts any failed non-current version back to `processing`. `rag_publish_document_version` (0806) refuses only `failed` and `deleted`, so the version can be published and made current again.

The end result is that a document deleted at the source returns to retrieval. Any stage failure after a soft delete takes the same path; that part was already possible before this train, but 1029 adds a new trigger for it.

**Fix:** Make the function refuse terminal and held states the same way the setter does, and treat the refusal as already done in the callers.

```sql
IF doc.status IN ('deleted', 'ready', 'pending_review') THEN
  RAISE EXCEPTION 'invalid_status_transition: % -> failed', doc.status USING ERRCODE = '22023';
END IF;
-- failed -> failed stays a no-op (chunk statement already skips failed rows); quarantined -> failed and processing -> failed as today
```

Alternatively, make `deleted` a silent no-op that returns `(p_document_id, doc.status)`. Then make `runner.markFailed` and `advance.ts:595` log the refusal and carry on (both already swallow errors). Add a DB test: soft-delete the lineage, call `rag_mark_document_failed`, and assert the status stays `deleted`. Add a second test asserting `rag_retry_ingestion_job` does not revive the version.

## MEDIUM

### MR-01: The rehydrate path treats every code outside a short transient allowlist as a permanent refusal, so the job and its version fail for good

**Status: FIXED** in quick 261205-igf (branch exec/quick-ingest-guard-followups), commits `a1f9827c` (red) and `60644f3f`: refusals are classified positively (`isWriterRefusalCode`: P0001, P0002, 42501, 55000, classes 22/23/54, writer-local refusals); everything else stays a retryable 500, on the rehydrate path and in `mapError`. The failover and connection codes were also added to the in-call write retry.

**File:** `src/lib/rag/ingest/callbacks/advance.ts:581-588`, `src/lib/rag/ingest/writer.ts:341`

**Issue:** Any writer error during `rehydrateFromStore` whose code is not in `TRANSIENT_CODES` now marks the version failed and calls `failJob(..., retryable=false)`. That includes the reads `getDocument` and `getOrigin` inside the stages, not only the writes. Before this change, every such error was rethrown, returned as 500, and retried by the worker.

The allowlist leaves out several codes that PostgREST passes through during infrastructure events:
- `57P01` admin_shutdown, `57P02` and `57P03` cannot_connect_now (Supabase restart or failover)
- `08001` and `08004` connection rejected, `08P01`
- `53200` out_of_memory, `53400`
- `58000`/`58030` I/O error, `XX000`
- `PGRST301` and `PGRST300` (JWT or secret problems during a key rotation)

**Failure scenario:** During a short Supabase failover, every queued job that resumes a slice gets 57P01 or 57P03 while rebuilding its inputs. Each of those versions is marked `failed` and each job is terminally failed. An admin then has to retry them one by one, where before the worker simply retried. A plain 500 would have recovered on its own.

**Fix:** Invert the classification on this path. Treat a writer error as a refusal only when it is positively a refusal: SQLSTATE `P0001` with a known reason word, `22023`, `22P02`, class `23xxx`, `42501`, or a local code (`no_row`, `bad_response`, `invalid_tenant_key`). Rethrow everything else so it stays a retryable 500. At minimum, add `57P01`, `57P02`, `57P03`, `08001`, `08004`, `08P01` and `53200`/`53400` to `TRANSIENT_CODES`. The same allowlist drives `mapError`'s 409 vs 500 split; that is harmless today (see LOW-1) but should use the same rule.

### MR-02: The security rescan aborts the whole multi-tenant run when one candidate changes status mid-run

**Status: FIXED** in quick 261205-igf (branch exec/quick-ingest-guard-followups), commits `5a97fc90` (red, DB test both modes) and `889b2b2f`: `invalid_status_transition` or `tenant_mismatch` from the setter counts the candidate as skipped and the run continues; other failures still stop it.

**File:** `src/lib/rag/security/rescan.ts:478` (and `rpc()` at :108-113)

**Issue:** Candidates are read a page at a time and written later. If a candidate is soft-deleted (`deleted`) between the page read and its write, the guard refuses `deleted -> quarantined`. `rpc()` throws `RescanRpcError`, the outer catch returns `{ ok: false, reason: 'unavailable' }`, and the run ends there. The remaining candidates of every tenant are never checked, and the report of what was already quarantined is thrown away. Before 1029 this race wrongly quarantined a deleted version; now it stops the whole operator command. The run starts no writes on the next pages, but an operator has to notice and re-run it.

**Fix:** Make the guard's refusal a per-candidate outcome. Have `rpc()` return the error code, or catch around the setter call. If the error is `invalid_status_transition` or `tenant_mismatch` (row purged), count it as `skipped`, log `{ documentId, reason }`, and `continue`. Keep aborting on other errors. Add a unit test that injects a 22023 for one of three candidates.

## LOW

### LR-01: The new 409 `writer_refused` code is lost before it reaches the ledger; permanent refusals still loop until dead-letter

**Status: FIXED** in quick 261205-igf (branch exec/quick-ingest-guard-followups), commit `1d435842`: the sidecar raises `AppRefusedError` on a 409 whose body is `writer_refused` (advance, parse-external, translate, detect-vlm) and fails the job with error class `writer_refused`, retryable=False. Other 4xx unchanged. Tests on both sides.

**File:** `src/lib/rag/ingest/callbacks/common.ts:76`; `rag-sidecar/src/rag_sidecar/ingest/app_client.py:211-213`; `process_job.py:349`

**Issue:** The sidecar turns every 4xx into `callback_transient` with retryable=True. A permanent refusal answered with 409, such as `tenant_mismatch` after a purge or `invalid_status_transition`, is therefore re-claimed and re-run until the dead-letter limit. The ledger records `callback_transient`, not `writer_refused`. The typed reason exists only in app logs.

Separately, a 409 skips `_call_with_retries`' in-loop retries, which happen only on 5xx. So a code wrongly classified as non-transient (see MR-01) also loses the fast retry.

**Fix:** Either make the sidecar map a 409 whose body is `writer_refused` to `_fail(..., "writer_refused", retryable=False)`, or state in the summary and the AGENTS contract that 409 is informational only.

### LR-02: The re-run rule is incomplete and not documented in AGENTS.md

**Status: FIXED** in quick 261205-igf (branch exec/quick-ingest-guard-followups), commit `a11fe4c5`: header lists of 1028 and 1029 (and the 1029-live.sql mirror) complete; AGENTS.md entry added at the owner's request.

**File:** `supabase/migrations/1029_ingest_writer_guards.sql:19-20`

**Issue:** 0314 and 0319 also redefine `rag_set_document_fields` with older bodies that lack the 08xx columns and the guard, but the rule lists only 0310, 0425, 0801 and 1028. Re-running either of them silently drops the guard. 1028 has the same gap. AGENTS.md also has no entry for 1028 or 1029, although every other unfolded migration's re-run order is documented there.

**Fix:** Change the header to "after re-running 0310, 0314, 0319, 0425, 0801, 1028 or a setup file". Ask the owner whether to add the 1028→1029 rule to AGENTS.md §6; documentation edits there need an explicit request.

### LR-03: The fix covers only one of the two rehydrate callers

**Status: FIXED** in quick 261205-igf (branch exec/quick-ingest-guard-followups), commits `d41954f6` (red) and `683dd0d5`.

**File:** `src/lib/rag/ingest/status.ts:476-482`

**Issue:** The inline resume path still turns any rehydrate throw, including a permanent writer refusal, into `processing('resume_input_unavailable')`. A refused version therefore stays `processing` and is resumed again on every status poll, which is the loop that advance.ts now avoids. This was not introduced here, but the summary describes the problem as fixed.

**Fix:** Apply the same `writerErrorOf` and refusal classification as advance.ts:578-588. On a refusal, mark the version failed with `rehydrate_write_refused`.

## INFO

### IN-01: `processing -> pending_review` is allowed through the setter, but no caller uses it

**Status: DEFERRED** in quick 261205-igf (branch exec/quick-ingest-guard-followups): narrowing the guard needs a full redefinition of `rag_set_document_fields` in a new migration (1030) and one more link in the re-run chain, for a service-role-only function with no caller sending the move. Left for an owner or orchestrator decision.

**File:** `supabase/migrations/1029_ingest_writer_guards.sql:63`

**Category:** necessity

**Issue:** Holds are created only by `rag_publish_document_version` (0803/0806), which records the approval bookkeeping. No product caller sends `pending_review` to the setter; a grep of `src/`, `rag-sidecar/`, `scripts/` and `eval/` finds none. Allowing this move lets a future caller create a held version that bypasses publish. The 1029 header comment attributes the move to "publish hold", which is not accurate.

**Fix:** Consider dropping `pending_review` from the processing row of the guard. The only users are the tests in ingest-writer-guards.test.mts.

### IN-02: The grants assertion passes trivially when the role or function rows are missing

**Status: FIXED** in quick 261205-24a, commit `4b620ffb` (`assert.equal(grants.length, 6)`).

**File:** `tests/rag-db/ingest-writer-guards.test.mts:222`

**Issue:** If the query returns no rows (for example, roles missing in a harness variant), the loop asserts nothing.

**Fix:** Add `assert.equal(grants.length, 6)`.

### IN-03: The phase32 fixture no longer asserts the setter's status mirror for `pending_review`

**Status: FIXED** in quick 261205-igf (branch exec/quick-ingest-guard-followups), commit `2ed7b7f3`.

**File:** `tests/rag-db/phase32-columns-checks.test.mts:241-249`

**Issue:** The old assertion "the setter carries the status to the chunks" was replaced by a direct UPDATE. The mirror is still covered in the new test, but only for ready→quarantined.

**Fix:** Add a mirror assertion for processing→pending_review and processing→deleted in ingest-writer-guards.test.mts.

---

_Reviewer: Claude (gsd-code-reviewer), depth standard. No source files were modified, and nothing was committed._
