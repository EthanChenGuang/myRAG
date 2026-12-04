---
status: resolved
trigger: "Medical re-import (quick 261202-rlr): the Ray runner leaves its MapWorker processes behind when it exits; about 50 of them held about 7 GB and starved the next batch."
created: 2026-12-04
updated: 2026-12-04
---

## Symptoms

- expected: when `rag:backfill --runner ray` ends (normally or by SIGTERM), no Ray process of that run is left.
- actual: about 50 `ray::MapWorker(MapBatches(ProcessJobActor))` processes outlived the first runner (about 7 GB); about 30 outlived the second. The catch-up batch 73c513af lost both sample dry runs to the memory limit.
- error: none from the runner; the first runner printed a native stack trace at shutdown.
- timeline: 2026-12-02 medical re-import (log `eval/reports/phase-08.1-live/operations-medical-reimport-35.md` on `exec/medical-reimport-35`).
- repro: `uv sync --locked --extra ray` in `rag-sidecar/`, run the runner against the HTTP doubles of `tests/test_ingest_ray_runner.py`, list processes afterwards.

## Current Focus
- hypothesis: resolved.
- next_action: none.

## Evidence

- timestamp: 2026-12-04 — local reproduction (ray 2.60.1 from the lockfile): after the existing local-Ray test, three live MapWorker processes stayed, each about 260 MB RSS, parent `uv run --locked --extra ray --python 3.12.3 python …` with ppid 1. One MapWorker per actor per pass.
- timestamp: 2026-12-04 — `ray/_private/worker.py` `_maybe_modify_runtime_env`: with `RAY_ENABLE_UV_RUN_RUNTIME_ENV` (default on) and a driver started by `uv run`, Ray starts every worker through its own `uv run` wrapper. `rayRunnerCommand` (`src/lib/rag/ingest/backfill/runners.ts`) starts the driver with `uv run`. At shutdown Ray stops the wrapper; the Python worker under it is reparented to init and keeps running.
- timestamp: 2026-12-04 — with the uv hook off, MapWorkers still stayed when the driver exited. Probe: `ProcessJobActor.__del__` replaced by `pass` → no process left. `__del__` calls `close()`, which runs `_LoopThread.run(shutdown())` = `run_coroutine_threadsafe(...).result()` with no timeout. During worker exit the loop thread no longer runs, so `result()` waits forever and the process never finishes exiting.
- timestamp: 2026-12-04 — new tests fail on the old code: `test_a_local_instance_starts_its_workers_without_the_uv_run_wrapper` (`[('1', True)] == [('0', False)]`), `test_no_ray_worker_process_outlives_a_runner_started_with_uv_run` ("2 Ray worker processes outlived the runner"), `test_closing_an_actor_whose_loop_thread_has_stopped_returns_at_once` ("close() hangs when the actor's loop thread has stopped").

## Eliminated

- hypothesis: the native stack trace at shutdown alone orphans the workers. Eliminated: the leak reproduces on a clean shutdown with no stack trace.
- hypothesis: the TypeScript CLI's SIGTERM does not reach the runner. Eliminated for this leak: the runners ended on their own (the batch had no open job), and the workers belong to Ray, not to the CLI's child.

## Resolution

- root_cause: two defects, both in `rag-sidecar/src/rag_sidecar/ingest/ray_runner.py`. (1) The driver runs under `uv run`, so Ray wrapped each local worker in its own `uv run`; Ray's shutdown stopped the wrapper and orphaned the worker. (2) `ProcessJobActor.__del__` → `close()` waited without a timeout on the actor's private event loop, which no longer runs while the worker exits, so every MapWorker hung in exit. Each pass starts a new actor pool, so the leftovers grew by one or two processes per pass, each holding its Docling models.
- fix: `_init_ray` turns `RAY_ENABLE_UV_RUN_RUNTIME_ENV` off (environment and the loaded constant) before starting a local instance; a local instance shares the driver's interpreter and packages. A remote cluster (`RAY_ADDRESS`) keeps the hook. `_LoopThread.run` refuses when its thread or loop is gone and takes a timeout; `close()` waits at most `CLOSE_TIMEOUT_SECONDS` (5 s) and closes the loop only after the thread ended; `__del__` does nothing during interpreter shutdown.
- verification: `uv run --locked --extra ray python -m pytest tests/test_ingest_ray_runner.py -m "ray or not ray"` → 31 passed and no live `ray::` process left afterwards; default environment (no ray) → 29 passed, 2 skipped; sidecar ingest/ray/worker tests → 564 passed, 3 skipped.
- files_changed: rag-sidecar/src/rag_sidecar/ingest/ray_runner.py, rag-sidecar/tests/test_ingest_ray_runner.py
- commits: 32cf9e4f (RED), 81b10c7e (fix 1), 954294e1 (RED), 4a30b39c (fix 2), 17dbdf46 (lint)
- owner: no action needed for the code. Any leftover MapWorkers on the old operator container are gone with that container.
