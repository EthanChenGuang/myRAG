---
review: sidecar-prefetch-pool-errors
branch: fix/sidecar-prefetch-pool-errors
range: 179fe26c2ef430c30b04db1b38e2c5b5569b85ea..8ca0bb428e6607042cc7fc09882c8fd223552d55
depth: standard
status: clean
findings: { blocker: 0, warning: 0, info: 5 }
---

# Code review: sidecar prefetch and pool error classes

One commit (`8ca0bb42`): bake the layout model(s) every parse and preset path loads, make `_preset_document_converter`
fall back to `RAG_SIDECAR_DOCLING_ARTIFACTS`, and stop reporting ordinary job exceptions as `pool_crashed`.

Files: `rag-sidecar/src/rag_sidecar/{ingest/pool.py, ingest/tiered.py, main.py, parse/docling_adapter.py,
parse/model_prefetch.py}`, tests `test_ingest_tiered.py`, `test_ingest_worker.py`, `test_model_prefetch.py`.

**Verdict: CLEAN.** No blocker or warning. Five info items below; none needs a change before merge.

## Focus questions

1. **Converter cache key and artifacts fallback with `RAG_SIDECAR_DOCLING_ARTIFACTS` unset.** Identical to before.
   `baked_artifacts_path()` returns `None` for an unset or blank variable, so `artifacts_path` stays the caller's
   value (`None` for every current caller), and `presets.pipeline_options` gets the same arguments as before. The cache
   key gains the artifacts path, so it is a different string but maps one-to-one to the old key when the path is
   `None`; the cache is in-process only. Routing is untouched: `range_options` / `range_options_hash` do not read the
   artifacts path, so parse-cache keys and the tiered plan do not move. The test
   `test_range_conversions_load_from_the_baked_directory` covers both the set and unset cases.
   With the variable set (the Dockerfile sets it to `/opt/docling-models`), range and whole-file conversions now load
   the baked checkpoints instead of the hub cache: the intended fix. `layout_repos()` resolves to
   `[('docling-project/docling-layout-heron', 'main')]` with docling 2.150.1, the same repo and revision the hub path
   used, so output should not change (see IN-04 on the `main` ref).
2. **Worker deaths and job exceptions.** In production both `PriorityPool`s are built without an executor
   (`main.py:140,157`), so `_owns_executor` was always true and before this change *every* job exception became
   `PoolCrashed(str(exc))` → `pool_crashed`. Now only `PoolCrashed` and `concurrent.futures.BrokenExecutor`
   (`BrokenProcessPool`, `BrokenThreadPool`) map to `PoolCrashed`; every other exception propagates as itself and
   `_blocking` turns it into `TieredFailure("job_error", retryable=True)`. Real deaths are still `pool_crashed`
   (`test_a_dead_pool_worker_still_reports_pool_crashed`). The dispatcher loop catches the job exception and keeps
   serving the queue (`test_an_ordinary_job_exception_is_not_reported_as_a_pool_crash` submits again and gets `ok`),
   so no stuck queue. Retry behaviour is unchanged: the old class was retryable, the new one is retryable, and
   `rag_fail_ingestion_job` bounds retries by the job's `max_retries`; `_fail` → `fail_job_bounded` is the same path. No
   new retry loop (IN-01). `CancelledError` is a `BaseException` and still passes through `_blocking` untouched.
3. **No text or secrets in logs or responses.** The three new log lines carry the exception type name only
   (`kind=%s`). The previous code put `str(exc)` into `PoolCrashed`, which is now gone. Neither the `TieredFailure`
   chain nor the preflight 500/503 is logged with `exc_info` anywhere in `ingest/`, so the chained message (for example a
   path holding a document name) is never printed. Responses carry fixed codes only (`pool_crashed`,
   `preflight_failed`). The tiered test asserts the message stays out of the captured log.
4. **`error_class` and `/v1/preflight` contract with the app.** No TS code depends on `pool_crashed`: `grep` over `src/`
   finds no use of `pool_crashed`, `worker_error`, `job_error` or `preflight_failed`. The app stores `error_class` as an
   opaque string (`ledger.ts:300` → `rag_fail_ingestion_job`, which only refuses NULL/blank), `status.ts` passes any
   code matching `REASON_CODE` (`job_error` matches), and `queue-trace.ts` reports it verbatim. The Config UI status
   monitor localises `reason.<code>` and falls back to the raw code; neither `pool_crashed` nor `job_error` has a label,
   so nothing regresses (IN-03). No app or eval caller of `POST /v1/preflight` exists (tiered preflight runs in-process
   through `_blocking`), so the new 503 `pool_crashed` branch has no consumer to break (IN-02).

## Info

### IN-01: unclassified job exceptions are retryable `job_error`

`tiered.py:151-156`. A deterministic bug (`TypeError`, `KeyError`) in a parse job now fails as `job_error`,
retryable, and is retried up to `max_retries` (default 3) before dead-lettering. That is the same count it had as
`pool_crashed`, so it is not a regression; it only spends a few retries on a job that cannot succeed. A later change
could mark well-known deterministic kinds permanent, if the ledger data shows them.

### IN-02: the preflight 503 branch has no test

`main.py:349-350`. `except PoolCrashed: return _error(503, "pool_crashed")` is new behaviour (before, every failure was
500 `preflight_failed`) and no test in `tests/test_preflight_route.py` drives it. No caller depends on it today; a small
route test with a pool that raises `BrokenProcessPool` would pin the contract.

### IN-03: no Config UI label for `job_error`

`scripts/config-ui/document-processing/status-monitor.js:525-530` shows the raw code for a reason without a label.
`job_error` (and `pool_crashed`, already) appear untranslated in the status monitor. Cosmetic.

### IN-04 (pre-existing): layout revision `main` is a moving ref; cache key ignores `document_timeout_seconds`

`model_prefetch.layout_repos_of` returns the revision Docling's model spec names, `main` for Heron, so a rebuild of the
image can bake a different checkpoint than the one verified earlier. Separately, `_preset_document_converter` keys on
preset, OCR codes and (now) the artifacts path but not `document_timeout_seconds`, so the first timeout wins for a
key. Both predate this diff.

### IN-05 (pre-existing): a broken executor is never rebuilt

`pool.py:98-102`. After a `BrokenExecutor` the pool sets `_crashed`, which nothing reads, and keeps using the same
executor. With the owned `ThreadPoolExecutor` a `BrokenThreadPool` happens only on initializer failure (none is set),
so this is not reachable today; with an injected `ProcessPoolExecutor` every later job would fail `pool_crashed` until
restart. Same as before the change. The test `test_pool_crashed_is_retryable_and_pool_recovers` raises
`BrokenProcessPool` from the job on a thread pool, so it shows the classification, not a real recovery.

## Tests run

All with `env -u SUPABASE_SERVICE_ROLE_KEY -u NEXT_PUBLIC_SUPABASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN
-u FT_ANTHROPIC_API_KEY`, tiktoken cache filled by `scripts/ci/fill-tiktoken-cache.py`, no network call by tests, $0.

- pr-smoke extras (`--extra chunking --extra preflight --extra hidden-text`), full sidecar suite at `8ca0bb42`:
  **4906 passed, 18 skipped, 0 failed.**
- With `--extra docling` added (so the docling-gated prefetch tests run): `tests/test_model_prefetch.py` 7 passed,
  2 skipped (no baked artifacts here), including `test_prefetch_covers_every_layout_model_the_parse_and_preflight_paths_load`.
  The full suite in that environment has 10 failures, the same 10 at the base `179fe26c` (tests that assume docling
  or torch is absent: `test_dependency_boundary`, `test_health`, `test_groundedness`, `test_parse_jobs`,
  `test_auth`), so none comes from this diff.

---
_Reviewed by Claude Code (gsd-code-review, standard depth)_
