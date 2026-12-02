---
phase: 08-python-retrieval-service
plan: 03
subsystem: rag-retrieval
tags: [python, asyncio, fastapi, httpx, pydantic, stage-runner, loopback-guard]

requires:
  - phase: 08-python-retrieval-service
    provides: "plan 08-01: rag_sidecar.retrieval package (run_core, RetrievalRpcClient, eval_app, models)"
provides:
  - "run_stage, StageFailed, SKIPPED in rag_sidecar/retrieval/stages.py (TS runStage vocabulary)"
  - "run_core on run_stage: search (variants concurrent, index order) and fuse throw, dedupe skip with slice_cap fallback"
  - "assert_loopback_url in rpc_client.py; RetrievalRpcError(status, code) with code always a short identifier or unknown"
  - "eval worker fixed error bodies: 422 invalid_request, 422 unsupported_argument, 500 stage_failed, 502 rpc_failed, 504 rpc_unavailable, 503 rpc_not_configured"
  - "size bounds on CoreRequest, VariantSearch, CoreParams, StageTimeouts"
affects: [08-04, 08-06, 08-08, stage-2, stage-3, stage-4]

actuals:
  tokens: 12500
  tasks: 2
  commits: 2
plan_head_before: ec2c6924e2de684aee75ef8e8fd95fe2bda9da87
plan_head_after: 09a8c02b

tech-stack:
  added: []
  patterns:
    - "Project-owned stage runner: asyncio.timeout per stage, timeout told from failure by the deadline's expired(), one StageRecord per call, CancelledError re-raised"
    - "Contract refusals (unsupported arguments) are raised before any stage; stage failures keep the original error as __cause__ so the worker maps RPC causes to their own codes"
    - "Worker error replies are fixed code bodies; FastAPI's input-echoing 422 is replaced"

key-files:
  created:
    - rag-sidecar/src/rag_sidecar/retrieval/stages.py
    - rag-sidecar/tests/test_retrieval_wire.py
  modified:
    - rag-sidecar/src/rag_sidecar/retrieval/core.py
    - rag-sidecar/src/rag_sidecar/retrieval/rpc_client.py
    - rag-sidecar/src/rag_sidecar/retrieval/eval_app.py
    - rag-sidecar/src/rag_sidecar/retrieval/models.py
    - rag-sidecar/tests/test_retrieval_core.py
    - rag-sidecar/tests/test_ingest_package_lazy.py

key-decisions:
  - "Worker error contract reconciled with plan 08-01: RPC errors stay 502 {error: rpc_failed, code, status} and transport failures 504 {error: rpc_unavailable}; StageFailed with any other cause is 500 {error: stage_failed, stage, reason}"
  - "The loopback guard runs on the raw URL before assert_supabase_api_url and again on its normalised result, so every non-loopback host raises NonLoopbackUrlError"
  - "RPC args are built before the search stage: an unsupported argument is a 422 contract refusal with no RPC sent and no stage record"
  - "Request validation failures answer a fixed 422 {error: invalid_request} instead of FastAPI's body, which echoes the input"

requirements-completed: [PYR-01]

coverage:
  - id: D1
    description: "run_core stage semantics: statuses, offsets and counts, search timeout and error, dedupe skip with slice_cap, concurrency and index order, zero rows, rpc_calls"
    requirement: PYR-01
    verification:
      - kind: unit
        ref: "rag-sidecar/tests/test_retrieval_core.py"
        status: pass
    human_judgment: false
  - id: D2
    description: "Loopback guard, allow-list, error mapping, key absence, worker authentication, size bounds, worker error bodies"
    requirement: PYR-01
    verification:
      - kind: unit
        ref: "rag-sidecar/tests/test_retrieval_wire.py"
        status: pass
    human_judgment: false
  - id: D3
    description: "Importing rpc_client, core, eval_app in a fresh interpreter with no environment loads no docling, docling_core, torch or transformers"
    requirement: PYR-01
    verification:
      - kind: unit
        ref: "rag-sidecar/tests/test_ingest_package_lazy.py#test_importing_the_retrieval_modules_loads_no_heavy_module"
        status: pass
    human_judgment: false

duration: 40min
completed: 2026-12-02
status: complete
---

# Phase 8 Plan 03: Stage Semantics and Hardened Wire Summary

**The Python retrieval core now runs search, fuse and dedupe through its own `run_stage` with the TS `runStage` status and reason pairs under `asyncio.timeout`, and its wire is loopback-only, code-only on errors, authenticated and size-bounded, each under its own test.**

## Performance

- **Duration:** about 40 min
- **Completed:** 2026-12-02T17:20Z
- **Tasks:** 2 of 2
- **Files:** 8 (2 created, 6 modified)

## Accomplishments
- `stages.py`: `run_stage(name, timeout_ms, fn, records, *, on_fail, started_at, candidates_in=None, candidates_out=None, counts=None)`. Success records `ok` with offsets from `perf_counter` and the counts; a throw stage records `timeout`/`timeout` or `error`/`failed` and raises `StageFailed(name, reason, records)` from the original error; a skip stage records `skipped` with reason `timeout` or `failed` and returns `SKIPPED`. Timeout is told from failure by the deadline's `expired()`, as TS tells it by its own timer signal, so a `TimeoutError` raised by the callee reads `failed`. `CancelledError` is re-raised and writes no record.
- `core.py`: `run_core` builds the RPC args for every variant first, then `search` (throw; `asyncio.gather` over the variants in index order), `fuse` (throw) and `dedupe` (skip; on skip `slice_cap(fused, rerank_input_cap)` gives the hits and the counts, as `runSearchStages` does). Record fields equal plan 08-01's (search: `candidates_out`, `counts {dense, lexical}`; fuse: `candidates_out`; dedupe: `candidates_in`, `candidates_out`, the dedupe counts).
- `rpc_client.py`: `assert_loopback_url(url)` (hostname must be `127.0.0.1` or `localhost`; userinfo and look-alike hosts refused); error code is the PostgREST `code` when it matches `^[A-Za-z0-9_]{1,32}$`, else `unknown`; a non-JSON 200 raises `RetrievalRpcError(status, "unexpected_shape")`.
- `models.py`: `MAX_VARIANTS=16`, `MAX_VECTOR_COMPONENTS=4096`, `MAX_LEXICAL_TOKENS=256`, limits (`dense_limit`, `lexical_limit`, `rerank_input_cap`) 0..500, stage timeouts 1..60000 ms, `allow_inf_nan=False` on `dense_vector` items, `dense_factor` and the leg weights (`rrf_k` stays an int with `ge=1`).
- `eval_app.py`: exception handlers instead of the route's try block; the client is still built on first use (no client and no URL check at import or in `create_eval_app`).

## Task Commits

1. **Task 1: Stage semantics of the core** - `dfc56a66` (feat)
2. **Task 2: Loopback guard, error mapping, worker authentication, request bounds, import cost** - `09a8c02b` (feat)

RED observed before GREEN for both tasks: Task 1's new core tests run against the plan 08-01 `core.py` failed 3 (search timeout, RPC error, dedupe skip; the offsets, concurrency and zero-row cases are characterisation tests that the old core already met); Task 2's wire tests failed at collection against the plan 08-01 `rpc_client.py` (`assert_loopback_url` missing). Each task was committed once, test and implementation together, as in plan 08-01.

## Verification results (exact counts)

| Command | Result |
|---------|--------|
| `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_core.py` | 15 passed (5 of plan 08-01 unchanged + 10 new: 7 core behaviours, 3 direct `run_stage` cases) |
| `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_wire.py` | 38 passed |
| `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_wire.py tests/test_retrieval_core.py tests/test_ingest_package_lazy.py tests/test_ingest_boundary.py` | 59 passed |
| `uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q` (full sidecar suite, CI form) | 3095 passed, 13 skipped, 2 warnings (warnings not from this plan's files), exit 0 |
| `npx vitest run tests/eval-python-arm.test.ts` after Task 2 | 1 file, 3 tests passed |
| `node scripts/ci/check-language-literals.mjs` | ok |
| `grep -c "asyncio.timeout" .../stages.py` | 1 |
| `grep -c "def assert_loopback_url" .../rpc_client.py` | 1 |

After Task 1, `tests/eval-python-arm.test.ts` ran with 2 passed and 1 failed: the failing case was plan 08-04's new accounting-mismatch test, added while 08-04's harness edits were still in progress. The tracer case passed. After Task 2 the same file passed 3 of 3 with 08-04's changes on disk.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Contract reconciliation] Worker RPC error codes keep the plan 08-01 contract**
- **Found during:** Task 2
- **Issue:** The plan maps `RetrievalRpcError` and `RetrievalRpcTransient` both to 502 `{"error": "rpc_failed", "code"}`. Plan 08-01 already answers 502 `{"error": "rpc_failed", "code", "status"}` and 504 `{"error": "rpc_unavailable"}`, and the harness reads status and code. Separately, once the search stage runs through `run_stage`, an RPC error becomes `StageFailed("search", "failed")` and would have surfaced as 500 `stage_failed`.
- **Fix:** kept plan 08-01's bodies. The `StageFailed` handler looks at `__cause__`: a `RetrievalRpcError` gives 502 `rpc_failed` and a `RetrievalRpcTransient` gives 504 `rpc_unavailable`; any other failure, including every timeout, gives 500 `{"error": "stage_failed", "stage", "reason"}` and nothing else. The RPC error code is now always a string (`unknown` when absent), so the harness always gets a code.
- **Files:** `eval_app.py`, `rpc_client.py` · **Commit:** `09a8c02b`

**2. [Rule 1 - Bug] Loopback guard order**
- **Found during:** Task 2
- **Issue:** With the guard called after `assert_supabase_api_url`, as the plan wrote it, `http://10.0.0.5:54321` and `https://example.com` raise a plain `ValueError` from the Supabase check, not the `NonLoopbackUrlError` the behaviour block requires.
- **Fix:** `assert_loopback_url` runs on the raw URL before the Supabase check and again on its normalised result. It is still a separate function, and `NonLoopbackUrlError` is still a `ValueError`, so the lazy builder's `except ValueError` behaves as before.
- **Files:** `rpc_client.py` · **Commit:** `09a8c02b`

**3. [Rule 2 - Information disclosure, T-08-08] Fixed 422 body**
- **Found during:** Task 2
- **Issue:** FastAPI's default validation reply lists each error's `input`, which would echo vectors or tokens back to the caller.
- **Fix:** a `RequestValidationError` handler answers 422 `{"error": "invalid_request"}`. The harness reads it as code `invalid_request`.
- **Files:** `eval_app.py` · **Commit:** `09a8c02b`

**4. [Rule 2 - Correctness] RPC args built before the search stage**
- **Found during:** Task 1
- **Issue:** Inside the stage, an `UnsupportedArgumentError` would have become `StageFailed("search", "failed")` and lost plan 08-01's 422 `unsupported_argument` code.
- **Fix:** `build_hybrid_args` runs for every variant before `search`. A refusal sends no RPC and writes no record. TS never reaches this path because `assertStage1Supported` refuses first.
- **Files:** `core.py` · **Commit:** `dfc56a66`

**5. [Rule 2 - Robustness] Error code shape and non-JSON success body**
- **Found during:** Task 2
- **Issue and fix:** a PostgREST `code` that is not a short identifier is reported as `unknown`, so error text cannot pass through the code field. A 200 whose body is not JSON raises `RetrievalRpcError(status, "unexpected_shape")` instead of an untyped decode error.
- **Files:** `rpc_client.py` · **Commit:** `09a8c02b`

**6. [Additive] `StageFailed.records`**
- `StageFailed` also carries the records written up to the failure, so tests can check that no `fuse` or `dedupe` record follows a failed search. The worker body does not include them.

**Total deviations:** 5 auto-fixed (2 Rule 1, 3 Rule 2), 1 additive. **Impact:** none on scope. Everything stays inside the plan's files, and the signatures plan 08-01 fixed are unchanged.

## Import cost
Importing `ingest.supabase_url` and `ingest.supabase_headers` from the retrieval package loads no heavy module: `rag_sidecar.ingest/__init__.py` resolves names lazily. The new test passes in the full-extras environment with module-level imports, so nothing had to move into the constructor.

## Known Stubs
None.

## Threat Flags
None beyond the plan's threat model. T-08-07 (bounds plus per-stage `asyncio.timeout`, with the httpx connect/read timeouts unchanged), T-08-08 (code-only errors and fixed bodies; tests check that message text, key, tokens and vector values are absent) and T-08-68 (separate guard, dedicated tests including `*.supabase.co`, userinfo and look-alike hosts) are mitigated.

## Open items
- Plan 08-04 (harness): the worker may now also answer 500 `stage_failed`, 422 `invalid_request` and 422 `unsupported_argument`. `errorCode()` already falls back to `error` when there is no `code`, so no harness change is needed. Nothing in `tests/eval-python-arm.test.ts` needed editing.
- Plan 08-08: the generated Zod schema should carry the new bounds (16 / 4096 / 256 / 500 / 1..60000).

## Self-Check: PASSED
- `stages.py` and `test_retrieval_wire.py` exist. Commits `dfc56a66` and `09a8c02b` are ancestors of HEAD and touch only this plan's files.
