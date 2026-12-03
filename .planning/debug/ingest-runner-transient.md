---
status: resolved
trigger: "Plan 08.1-06 medical backfill (Ray runner): a ledger.fail lock timeout aborted the whole pass"
created: 2026-12-02
updated: 2026-12-02
---

## Symptoms
- expected: a transient DB error while recording one job's failure is retried (bounded) or left to lease expiry; the pass continues.
- actual: one large document's embed slice outlasted the 240 s callback read timeout; its retries ended in IngestWriterError
  (`callback_transient`), then `rag_fail_ingestion_job` hit "canceling statement due to lock timeout" (SQLSTATE 55P03, HTTP 500
  -> `Transient`). The Ray runner stopped; remaining jobs were left leased/queued and later dead-lettered.
- repro: fake ledger whose `fail()` raises `Transient` (tests/test_ingest_ray_runner.py).

## Root cause
Every `ledger.fail` call site caught only `LeaseLost`:
- `process_job._fail` (the `callback_transient` path): `Transient` escaped `process_job`;
- `ray_runner.run_job` then classified it as `ledger_error` and called `ray_runner._fail`, which raised `Transient` again;
- the exception left the Ray actor's `__call__`, `map_batches(...).take_all()` raised, `run()` caught it and exited 1.
`worker.py` had the same pattern (one job task died; the worker loop survived).

## Fix
- `ledger_client.fail_job_bounded`: retries `Transient` on `fail` with backoff (1 s, 3 s, 8 s; 4 attempts), returns the row,
  `lease_lost`, or `fail_unrecorded` (job left to its lease, which expires and a later pass re-offers it); never raises
  `Transient`. Logs `[Ingest] fail not recorded after N attempts ... job_id=... error_class=...` (ids only).
- Used by `process_job._fail`, `ray_runner._fail`, and both `IngestWorker` fail sites.
- `_map_error`: SQLSTATE 55P03, 57014, 40001, 40P01 and class 08 map to `Transient` whatever the HTTP status.

## Embed checkpoint (note only)
`RAG_INGEST_EMBED_CHECKPOINT=true` (default false) stores each embedded batch before its chunk write and reuses it when an
aborted slice is retried, so a retried large document doesn't re-embed from scratch and its version stays writable
(src/lib/rag/ingest/stages/embed-write.ts, runner.ts). For the medical backfill it should be on together with the raised
callback timeout; that addresses the slow slice, while this fix keeps the pass alive when recording the failure hits a lock.
Not redesigned here.

## Verification
- New: 3 runner tests (retry then record; persistent transient -> fail_unrecorded, lease kept; one bad job does not stop the
  next), 6 SQLSTATE mapping cases, 1 helper test. Red before the fix (Transient raised), green after.
- Full sidecar pytest: 2498 passed; the 13 failed / 13 errors match origin/main (missing optional deps `regex` etc. here).
- No TypeScript changed; tsc/vitest not run (no node_modules in this container).
