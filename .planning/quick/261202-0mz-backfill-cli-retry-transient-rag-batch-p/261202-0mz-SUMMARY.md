---
quick_id: 261202-0mz
status: complete
commit: fa123420
---
# Quick 261202-0mz summary

**Root cause.** `monitor()` (`src/lib/rag/ingest/backfill/run.ts`) called `rag_batch_progress` with no retry; any PostgREST error (e.g. PGRST002 "Could not query the database for the schema cache") threw `[Backfill] rag_batch_progress failed`, with the code dropped. `runAndMonitor()` (`orchestrate.ts`) then ran its `finally`, `handle.stop()`, which sends SIGTERM to the Ray runner child that `startRunner` spawns with piped stdio. So one hiccup ended both the CLI and the runner.

**Fix.**
- `BackfillRpcError` keeps the function name and error code (never the message).
- `readWithRetry` wraps the monitor's `rag_batch_progress` and `rag_batch_budget_state` reads: 5 attempts, delays `MONITOR_READ_RETRY_DELAYS_MS` = 1/2/4/8 s (injectable through `readRetryDelaysMs` / `monitorReadRetryDelaysMs`). Each retry logs one line, `[Ingest] rag_batch_progress read failed; retrying { batchId, errorClass, attempt, of }`. Permanent codes (PGRST202, 42883, 42501, P0001, 22P02, 22023, PGRST301) and aborts are not retried. Once the attempts run out it throws `[Backfill] rag_batch_progress failed after 5 attempts (rpc_<code>)`, and the CLI exits 1.
- If monitoring fails with `--runner ray`, `runAndMonitor` reports it and waits for the runner to exit (its pipes stay open), then rethrows. Ctrl-C or SIGTERM still stops the runner. The always-on `worker` runner is not owned by the CLI and is unaffected.

**Tests.** There are 6 new tests in `tests/rag/ingest/backfill-progress-retry.test.ts`, and all 6 fail on the old code. The full run of `tests/rag/ingest` plus the manifest test passes: 94 files, 1614 tests. tsc passes with 0 errors and the rag boundary check passes.
