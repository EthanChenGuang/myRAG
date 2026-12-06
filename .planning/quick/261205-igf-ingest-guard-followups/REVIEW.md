---
phase: quick-261205-igf-ingest-guard-followups
reviewed: 2026-12-05T00:00:00Z
depth: deep
diff: 320ca897..HEAD (branch ci/merge-train-77, merge of exec/quick-ingest-guard-followups)
files_reviewed: 18
files_reviewed_list:
  - src/lib/rag/ingest/writer.ts
  - src/lib/rag/ingest/callbacks/common.ts
  - src/lib/rag/ingest/callbacks/advance.ts
  - src/lib/rag/ingest/status.ts
  - src/lib/rag/security/rescan.ts
  - rag-sidecar/src/rag_sidecar/ingest/app_client.py
  - rag-sidecar/src/rag_sidecar/ingest/process_job.py
  - supabase/migrations/1028_ingest_retry_resume.sql
  - supabase/migrations/1029_ingest_writer_guards.sql
  - AGENTS.md
  - rag-sidecar/tests/test_ingest_clients.py
  - rag-sidecar/tests/test_ingest_process_job.py
  - tests/rag-db/ingest-writer-guards.test.mts
  - tests/rag-db/rescan-injection-rules.test.mts
  - tests/rag/ingest/advance-outcomes.test.ts
  - tests/rag/ingest/advance-writer-error.test.ts
  - tests/rag/ingest/runner.test.ts
  - src/app/api/internal/rag/ingest/jobs/[id]/{advance,detect-vlm,parse-external,translate}/route.ts (context)
findings:
  blocker: 0
  high: 1
  medium: 0
  low: 4
  info: 4
  total: 9
status: issues_found
---

# Quick 261205-igf: Code Review Report

**Verdict:** `status: issues_found`, with 0 BLOCKER, 1 HIGH, 0 MEDIUM, 4 LOW and 4 INFO findings.

The HTTP contract between the app and the sidecar is correct. The SQLSTATE classification is correct. The rescan skip is tenant-safe.

The HIGH finding concerns what happens after a refusal. The sidecar (LR-01) and the advance rehydrate path both end a refusal in a terminal ledger fail, and that call goes through `rag_fail_ingestion_job` (0810). That function still moves a non-current **deleted** version to `failed` without any status check. The 1028 retry then revives the version. This reopens the hole that HR-01 of 261205-iwg closed in `rag_mark_document_failed`, and LR-01 now reaches it on the first refusal.

**Context read:** the four callback routes and handlers; `mapError`; `writerErrorOf`; `callRpc` and the code sets; `rehydrateFromStore`; `resumeIngest` and its only caller (`POST /api/rag/ingest/{id}/resume`); the sidecar `AppClient`, `process_job`, `tiered`, `l3`, `worker` and `ray_runner` error paths; and the newest SQL bodies of `rag_set_document_fields` (1029), `rag_mark_document_failed` (1029), `rag_retry_ingestion_job` (1028), `rag_fail_ingestion_job` and `rag_advance_ingestion_job` (0810), `rag_soft_delete_document` (0357), `rag_publish_document_version` (0806) and the chunk and indexer writers (0801, 0812, 0860).

**Ran:** sidecar `pytest tests/test_ingest_clients.py -k "409 or 500_callback"` (10 passed).

## Contract checks that passed

- **Routes the sidecar calls** (advance, parse-external, translate, detect-vlm): all of them answer 409 `writer_refused` only from `mapError`, and only when `isWriterRefusalCode` is true. Anything else that is an `IngestWriterError` answers 500 `callback_failed`. `IngestLedgerError` and `ParseCacheError` are mapped before the writer branch and are unchanged (`lease_lost`, `job_refused`, `document_not_linked`, `ledger_error`, `cache_error`). No other code path produces the body `writer_refused`.
- **Sidecar side:** `_raise_if_writer_refused` fires only when the status is 409 **and** the JSON body's `error` is exactly `writer_refused`. Any other 409 still becomes `AppTransientError` → `callback_transient`, retryable, exactly as before. That covers `lease_lost`, `job_refused`, `kind_mismatch`, `document_not_processing`, `cursor_invalid`, `version_not_started`, `provisional_not_allowed`, `vlm_not_enabled`, `begin_not_allowed` and `document_not_linked`, as well as a non-JSON or list body. The tests pin this.
  - `AppRefusedError` is not a subclass of `AppTransientError`.
  - No code in `tiered.py` catches `AppTransientError` or a bare `Exception` around `parse_external` or `advance`, so the refusal reaches `process_job`'s handler on the fixed, tiered, native, premium, begin and translate paths alike.
  - In detect-vlm, the l3 caller deliberately swallows every error (see IN-01).
- **SQLSTATE matching:**
  - Exact codes: P0001, P0002, 42501 and 55000.
  - Class prefixes: the regex `^(22|23|54)[0-9A-Z]{3}$` is anchored, so it matches whole five-character SQLSTATEs only. It never matches `PGRST…`, `55P03` (stays transient), `57P0x`, `08xxx` or `53xxx`.
  - `null`, `undefined` and `''` all return false, so they stay retryable. `db_unavailable` (status.ts:129) is now a 500 rather than a 409, which is correct.
  - `TRANSIENT_CODES` and the refusal sets do not overlap.
  - P0001 covers every bare `RAISE EXCEPTION` in the writer functions (`tenant_mismatch`, `document_not_writable`, `invalid_*`, `not_holdable`, `document_not_publishable`). 22023 covers `invalid_status_transition` and the 0860 indexer argument checks. 42501 covers the 0860 `tenant_mismatch: …` raises. 22000 covers `embedding_profile_mismatch`.
- **Rescan skip:**
  - `changedMeanwhile` is limited to `rag_set_document_fields` with the code 22023 or P0001 **and** one of two reason words. The write uses the tenant key read from the candidate row (`rag_rescan_candidates` filtered by `p_tenant_key`), so the skip never writes elsewhere and cannot widen scope.
  - Only the leading reason word is logged.
  - A dry run behaves exactly as before.
- **AGENTS.md line vs the migrations:**
  - `rag_set_document_fields` is created in 0310, 0314, 0319, 0425, 0801, 1028 and 1029.
  - `rag_retry_ingestion_job` is created in 0353, 0422 and 1028.
  - `rag_mark_document_failed` is created in 0310, 0425 and 1029.
  - 0410 only grants.
  - So the re-run rule "after 0310, 0314, 0319, 0353, 0422, 0425, 0801 or a setup file, re-run 1028 and then 1029" is complete and correct, and the 1028 and 1029 headers agree with it. The sentence about the 409 contract matches the code, apart from the detect-vlm nuance in IN-01.

## HIGH

### HR-01: A refusal now fails the job terminally through `rag_fail_ingestion_job`, which still turns a soft-deleted version into `failed`; the 1028 retry then revives it

**Files:**
- `supabase/migrations/0810_chunk_translations.sql:1186-1189`: `rag_fail_ingestion_job`, the newest body. The same unguarded update is at `:1112-1116` in `rag_advance_ingestion_job` (`p_status = 'failed'`).
- `rag-sidecar/src/rag_sidecar/ingest/process_job.py:352-353`
- `src/lib/rag/ingest/callbacks/advance.ts:595-604`
- `supabase/migrations/1028_ingest_retry_resume.sql:196-210`
- `tests/rag-db/ingest-writer-guards.test.mts:243-258`

**Issue:** 1029 made `rag_mark_document_failed` a no-op on `deleted` and `failed` versions so that a source-deleted version is never revived through `failed`. The ledger's terminal fail does not have that guard:

```sql
UPDATE public.documents d SET status = 'failed', processing_status = 'failed'
 WHERE d.id = v_job.document_id AND d.tenant_key = v_job.tenant_key AND NOT d.is_current;
```

Both refusal paths in this diff end in that statement:

1. **Sidecar path (LR-01):** a 409 `writer_refused` becomes `_fail(…, "writer_refused", retryable=False)`, which calls `rag_fail_ingestion_job` with `p_retryable = false`, which is terminal on the first attempt.
2. **Advance rehydrate path:** `markFailed` is a no-op on `deleted`. Then `failJob(jobId, …, rebuilt.failed, false)` runs `rag_fail_ingestion_job` and flips the version to `failed` anyway. The comment at advance.ts:595-596 says the deleted version "keeps its status", which is false.

**Failure scenario:**
1. A version V is `processing` and its queued job J is mid-slice.
2. The source deletes the file. `rag_soft_delete_document` (0357) sets every version of the lineage to `deleted, is_current=false` and nulls the chunk embeddings. It does not touch J.
3. J's slice writes chunks. `rag_write_chunks` raises `document_not_writable` (P0001). The app answers 409 `writer_refused`, and the sidecar fails J terminally. `rag_fail_ingestion_job` sets V to `failed`.
4. The job list shows J as failed, so an admin clicks Retry. `rag_retry_ingestion_job` (1028) moves V (`status = 'failed' AND is_current IS NOT TRUE`) back to `processing` and re-queues J. The worker advances V to publish.
5. V becomes current again. A document deleted at the source is back in the document list and in retrieval: lexical and BM25 legs read the restored chunk text.

The same path existed before for jobs that dead-lettered after `document_not_processing` 409s. This diff makes it the immediate outcome of every refusal.

The DB test "a retried job never revives a soft-deleted version…" does not catch this. It inserts the job row directly with `status = 'failed'` (ingest-writer-guards.test.mts:250), so it never runs `rag_fail_ingestion_job`.

**Fix:**
1. Add a new migration (1030, common file) that redefines `rag_fail_ingestion_job` and `rag_advance_ingestion_job` from their 0810 bodies. Restrict their document update to versions still in flight: `… AND NOT d.is_current AND d.status IN ('processing', 'pending_review', 'quarantined')`, or at least `AND d.status NOT IN ('deleted', 'failed')`.
2. Optionally, also make `rag_retry_ingestion_job` refuse, or skip the document update, when the lineage has a newer `kind = 'delete'` job or any version of the lineage is `deleted`.
3. Add the re-run rule "after 0810, 0353, 0422, 0425, 0426 or 0801, re-run 1030" to the migration header and to the AGENTS.md bullet.
4. Fix the advance.ts:595 comment.
5. Add a DB test that drives the real chain: begin, soft delete, `rag_fail_ingestion_job(…, p_retryable => false)`, `rag_retry_ingestion_job`, then assert the version is still `deleted`. Run it for both `rag_fail_ingestion_job` and `rag_advance_ingestion_job(p_status => 'failed')`.

## LOW

### LR-01: An inline resume can answer `failed` for a version that is actually published (or still deleted)

**File:** `src/lib/rag/ingest/status.ts:486-498`

**Issue:** On a refusal during rehydrate, `resumeIngest` calls `markFailed` and returns `failed('rehydrate_write_refused')` whether or not the mark took effect. `rag_mark_document_failed` refuses a current version (`document_is_current`) and is a no-op on `deleted` and `failed`. Both cases are caught and only logged, and the caller is still told `failed`.

**Failure scenario:** Two concurrent `POST /api/rag/ingest/{id}/resume` calls arrive for the same picture document, for example from a double click or a client retry after a network timeout.
1. Call A finishes and publishes the version, which is now current and `ready`.
2. Call B's rehydrate re-runs the images stage, and its chunk write gets `document_not_writable` (P0001). B tries to mark the version failed; `markFailed` is refused with `document_is_current`.
3. B answers `{status: 'failed', reason: 'rehydrate_write_refused'}` for a document that is `ready`.

Before this change, B answered `processing` and the next poll showed `ready`.

**Fix:** After a refusal, re-read the row (`writer.getDocument`). If `settledResult(row, …)` is non-null, return it. Return `failed` only when the row is still `processing` and `markFailed` reported `failed`.

### LR-02: The classification boundary handles some deterministic codes poorly in both directions

**File:** `src/lib/rag/ingest/writer.ts:351, 375-379`

**Issue:** The rule is: positive refusal → 409 and terminal; anything else → 500 and retried. Two kinds of code end up on the wrong side.

- **Bare 42501 is terminal.** It is a refusal by design for the 0860 indexers (`tenant_mismatch: …`). But it is also what PostgREST answers when the service role loses EXECUTE on a writer, for example after a partial grant re-apply. In that case every in-flight queued job is failed terminally (`writer_refused`) during the misconfiguration window, and each one needs a manual retry afterwards.
- **Some deterministic codes are retried.** `21000` (ON CONFLICT affecting the same row twice: duplicate chunk ids in one batch), `42883`/`42P01`/`42703`/`PGRST202` (missing migration) and `P0004` all count as unknown, so they become 500.
  - Each 500 is re-POSTed three times at once by `_call_with_retries`. The job is then requeued up to `max_retries`.
  - Each replay can re-run paid embedding calls before the write fails again.
  - This is not a regression: the sidecar retried every 4xx before LR-01. But it is the cost side of the "unknown → retryable" choice.

**Fix:**
- Treat 42501 as a refusal only when `reason` is a `KNOWN_REASONS` word (`tenant_mismatch`); leave a bare 42501 retryable.
- Add `21000` to `REFUSAL_SQLSTATES`.
- Consider making `42883`/`PGRST202` an explicit, non-terminal "deployment" class that the worker backs off on longer.

### LR-03: Sidecar coverage pins only the advance call; the cross-language contract test greps Python source

**Files:** `rag-sidecar/tests/test_ingest_clients.py:571-609`, `tests/rag/ingest/advance-writer-error.test.ts:135-143`

**Issue:**
- **Sidecar tests:** only `advance` is tested with 409 `writer_refused` and with other 409s.
  - `parse_external` has a different branch order (refusal check before the `>= 400 / != 401 / < 500` ladder) and is not tested.
  - `translate` is not tested either.
  - No test drives `run_tiered` (premium or native `parse_external`) to show that `AppRefusedError` reaches `process_job` without being turned into a `TieredFailure`.
- **The TS "contract" test** only checks that `app_client.py` contains the strings `error_class = "writer_refused"` and `if response.status_code != 409:`. It would still pass if `_raise_if_writer_refused` were removed from every call site.

**Fix:**
- Parametrise the sidecar test over `advance`, `parse_external` and `translate`.
- Add one `process_job` test under tiered routing with a fake app whose `parse_external` raises `AppRefusedError`.
- Replace the source grep with a shared fixture, for example a JSON file listing `{status: 409, body: {error: "writer_refused"}}` that both test suites load.

### LR-04: A rescan finding on a candidate that "changed meanwhile" disappears into `skipped`

**Files:** `src/lib/rag/security/rescan.ts:500-506`, `src/lib/rag/ingest/rebuild/cli.ts:173-177`

**Issue:** A candidate refused with `tenant_mismatch` (row purged, or moved to another tenant) or `invalid_status_transition` is counted in `skipped`. That is the same counter as "recorded clean / admin released", and the candidate is left out of `affectedIds`. The CLI prints `N skipped` and exits 0.

**Failure scenario:** A candidate with an injection finding is moved, or restored to another status, between the page read and the write. The operator's report shows no trace of the finding. A moved row is not revisited in the same run, because the cursor has passed its id.

**Fix:**
- Add a separate `changed` counter (and optionally `changedIds`) to `RescanReport`.
- Print it in the CLI.
- Consider exit code 1 when a changed candidate had `evaluation.found`, matching how `unavailable > 0` is treated.

## INFO

### IN-01: detect-vlm's refusal check is unreachable in practice, and the l3 caller swallows it anyway

**Files:** `rag-sidecar/src/rag_sidecar/ingest/app_client.py:201`, `rag-sidecar/src/rag_sidecar/preflight/l3.py:210-214`

`handleDetectVlm` calls no `IngestWriter`, so it cannot produce `writer_refused`. Even if it did, `run_l3` catches every `Exception` and keeps the L1 and L2 tiers. That is intended (D-49), but it means the AGENTS.md wording "the sidecar records [it] as error class `writer_refused` without retry" does not hold for detect-vlm. Harmless; consider dropping the call or wording AGENTS.md as "on advance, parse-external and translate".

### IN-02: `writer_refused` is not in the worker's `_PERMANENT`

**Files:** `rag-sidecar/src/rag_sidecar/ingest/worker.py:44-46, 276`, `ray_runner.py:206`

`_fail` returns `JobOutcome(status="failed", error_class="writer_refused")`. `IngestWorker._finish_outcome` and the Ray `_settle` then call `fail_job_bounded` a second time with `retryable=True`. This is benign today: the first terminal fail cleared `locked_by`, so the second call gets `lease_lost`. Existing classes such as `callback_unauthorized` behave the same way. Adding `writer_refused` to `_PERMANENT`, or skipping the second fail when the status is already `failed`, would make the intent explicit.

### IN-03: The `writer` variable is shadowed in the `resumeIngest` catch block

**File:** `src/lib/rag/ingest/status.ts:478`

`const writer = writerErrorOf(error)` shadows the outer `writer` (the `IngestWriter`), and `writer.markFailed(...)` on the outer one is called eight lines later. The code is correct thanks to block scope, but it is easy to misread. Rename the inner one to `refused`, as advance.ts:597 does.

### IN-04: `isTransientWriterCode` is still exported but has no caller outside writer.ts

**File:** `src/lib/rag/ingest/writer.ts:366`

Its only remaining use is `callRpc` (writer.ts:404). Make it module-private, or keep it exported deliberately for tests.

---

_Reviewed: 2026-12-05_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_

## Train 77 resolution

- HR-01: fixed on ci/merge-train-77 by quick 261205-4i0 (migration 1030: `rag_advance_ingestion_job` and `rag_fail_ingestion_job` leave a `deleted` version deleted; `rag_retry_ingestion_job` refuses `document_deleted`). Commits 0bced4da0, c8c0f0543, 05265d256.
- Open, not fixed in this train (no BLOCKER/HIGH): LR-01, LR-02, LR-03, LR-04, IN-01..IN-04, and the follow-up for versions an older body already moved from deleted to failed (needs the lineage delete-job check, REVIEW optional item 2).
