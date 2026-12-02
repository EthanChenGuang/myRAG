---
phase: 08-python-retrieval-service
plan: 01
subsystem: rag-retrieval
tags: [python, fastapi, httpx, pydantic, rrf, pgvector, eval-harness, parity]

requires:
  - phase: 04
    provides: "TS v2 search stages (runSearchStages, buildRpcArgs, rrf, dedupeAndCap) mirrored by the Python core"
provides:
  - "rag_sidecar.retrieval package: models, loopback-only RetrievalRpcClient, build_hybrid_args, fusion mirrors, async run_core, eval_app"
  - "eval-only loopback worker: GET /health, POST /v1/eval/retrieve-core (503 rpc_not_configured without a client)"
  - "eval/harness/python-retrieval.mts: startPythonRetrievalWorker, installPythonRetrieval"
  - "RagDeps.retrievalCore seam (absent by default), runPythonRetrievalCore, assertStage1Supported (25 refusal codes)"
  - "python_runtime trace stage marker"
affects: [08-02, 08-03, 08-04, 08-05, 08-06, 08-08, 08-10, stage-4]

actuals:
  tokens: 16904
  tasks: 3
  commits: 3
plan_head_before: 9f7ffa775ffc8a2a4ab90003af6f88e85e82d849
plan_head_after: 6e96e976d8487138985f0ff720643cf338f2c3fd

tech-stack:
  added: []
  patterns:
    - "TS resolves, Python executes: TS sends the vector, tokens, resolved scan args, params and timeouts; Python has no config loader"
    - "Eval-only RagDeps seam, inert by default, consulted only for profile eval; no fallback to runSearchStages"
    - "Python stage records travel back as offsets and are recorded on the TS collector, plus a python_runtime marker"

key-files:
  created:
    - rag-sidecar/src/rag_sidecar/retrieval/__init__.py
    - rag-sidecar/src/rag_sidecar/retrieval/models.py
    - rag-sidecar/src/rag_sidecar/retrieval/rpc_client.py
    - rag-sidecar/src/rag_sidecar/retrieval/args.py
    - rag-sidecar/src/rag_sidecar/retrieval/fusion.py
    - rag-sidecar/src/rag_sidecar/retrieval/core.py
    - rag-sidecar/src/rag_sidecar/retrieval/eval_app.py
    - rag-sidecar/tests/test_retrieval_core.py
    - eval/harness/python-retrieval.mts
    - src/lib/rag/v2/python-core.ts
    - tests/eval-python-arm.test.ts
    - tests/rag/v2/python-core-seam.test.ts
  modified:
    - rag-sidecar/tests/test_ingest_boundary.py
    - eval/harness/sidecar-worker.mts
    - src/lib/rag/deps.ts
    - src/lib/rag/v2/pipeline.ts

key-decisions:
  - "Stage 1 hybrid arm (D-31) as planned: Python computes RPC args, the hybrid_search_chunks call, leg split, RRF, dedupe and cap; TS keeps embed, refusal, context and the TS-only trace fields"
  - "The eval worker maps core failures to fixed codes (422 unsupported_argument, 502 rpc_failed, 504 rpc_unavailable) so the harness error carries status and code only"
  - "backend_not_pgvector also refuses when the registered backend's id is not pgvector, so a test double never gets bypassed silently"

patterns-established:
  - "Worker lifecycle: free port on 127.0.0.1, async spawn (detached), 100 ms health poll for at most 30 s, killTree on close"
  - "Refusal list as ordered guard function with one code per condition; codes are plain strings for plan 08-04 to export"

requirements-completed: [PYR-01]

coverage:
  - id: D1
    description: "Python retrieval core runs search, fuse and dedupe over a stubbed PostgREST wire; client refuses non-loopback URLs"
    requirement: PYR-01
    verification:
      - kind: unit
        ref: "rag-sidecar/tests/test_retrieval_core.py#test_retrieval_core_runs_search_fuse_dedupe_over_a_stubbed_wire"
        status: pass
      - kind: unit
        ref: "rag-sidecar/tests/test_retrieval_core.py#test_retrieval_rpc_client_refuses_a_non_loopback_url"
        status: pass
    human_judgment: false
  - id: D2
    description: "Eval worker app imports and builds with no environment; 503 rpc_not_configured without a client; 200 with an injected client and no lifespan"
    requirement: PYR-01
    verification:
      - kind: unit
        ref: "rag-sidecar/tests/test_retrieval_core.py (three eval_app cases)"
        status: pass
    human_judgment: false
  - id: D3
    description: "One fixture item (en-general-001) served by the Python core through the eval route; trace equals the TS-served trace exactly"
    requirement: PYR-01
    verification:
      - kind: integration
        ref: "npx vitest run tests/eval-python-arm.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Seam inert by default: eval without delegate and chat/embed/voice with delegate reach hybrid_search_chunks; eval with delegate calls it once"
    requirement: PYR-01
    verification:
      - kind: unit
        ref: "npx vitest run tests/rag/v2/python-core-seam.test.ts"
        status: pass
      - kind: integration
        ref: "npm run test-rag -- --out eval/out/smoke --gates-report-only false_refusal_rate && jq -e '.paired.all_zero == true' eval/out/smoke/gate.json"
        status: pass
    human_judgment: false

duration: 24min
completed: 2026-12-02
status: complete
---

# Phase 8 Plan 01: Python Retrieval Core Tracer Summary

**Async Python retrieval core in `rag_sidecar.retrieval` (loopback-only PostgREST client, buildRpcArgs mirror, RRF and dedupe) served to the TS v2 pipeline through an inert eval-only `RagDeps.retrievalCore` seam; for `en-general-001` the Python-served trace equals the TS-served trace exactly.**

## Performance

- **Duration:** about 24 min
- **Started:** 2026-12-02T16:41Z
- **Completed:** 2026-12-02T17:05Z
- **Tasks:** 3 of 3
- **Files modified:** 16 (12 created, 4 edited)

## Accomplishments
- `rag_sidecar.retrieval`: Pydantic v2 wire models (`CoreRequest`, `VariantSearch`, `SearchFilters`, `HybridRow`, `Hit`, `FusedHitOut`, `DedupeCounts`, `StageRecord`, `CoreResult`), `RetrievalRpcClient` (loopback-only, `ALLOWED_FUNCTIONS = {hybrid_search_chunks}`, errors carry status and PostgREST code only, `response.json()` used as parsed), `build_hybrid_args` (base keys of `buildRpcArgs` in order; conditional keys raise `UnsupportedArgumentError`), `map_row`/`split_legs`/`lists_from_legs`/`rrf`/`dedupe_and_cap`/`slice_cap`, and `run_core` (one RPC per variant via `asyncio.gather`, three `ok` stage records timed with `perf_counter`).
- `eval_app.py`: `create_eval_app(settings=None, *, rpc_client=None)` and module-level `app`; no client is built and no URL validated at import or construction; a client is built on the first retrieve-core request (or injected) and closed in the lifespan; missing or refused URL answers 503 `{"error": "rpc_not_configured"}`.
- Harness: `startPythonRetrievalWorker` (loopback edge check, free port, async detached spawn of `uvicorn rag_sidecar.retrieval.eval_app:app` on 127.0.0.1, 64-hex per-run secret, health wait, delegate with `AbortSignal.any`, call counter, `close()` via `killTree`) and `installPythonRetrieval` (install and restore of `retrievalCore`). `buildChildEnv`, `resolvePythonLaunch`, `killTree` are exported from `sidecar-worker.mts`, nothing else changed there.
- TS seam: `src/lib/rag/v2/python-core.ts` with the wire types, `RetrievalCoreDelegate`, `PythonCoreUnsupportedError` (with `code`), `PythonCoreReplyError`, `assertStage1Supported` (the closed list of 25 codes in plan order) and `runPythonRetrievalCore` (request built from `variantSearchRequest`, `denseScanArgs`, `stageSpec` timeouts and `scopeKey`; structural reply check, fail closed; `search`/`fuse`/`dedupe` recorded from the Python records with `backendAttributes` on search, then `python_runtime` with `{ rpc_calls }`; no fallback). `deps.ts` gains the optional member only; `pipeline.ts` builds `searchInput` once and branches on `deps.retrievalCore && profile === 'eval'`.

## Task Commits

1. **Task 1: The Python core as a library, proven over a stubbed wire** - `c610c468` (feat)
2. **Task 2: One fixture item served by the Python core, end to end** (tracer) - `11928691` (feat)
3. **Task 3: The seam absent equals today** - `6e96e976` (test)

Tracer feedback gate after Task 2: config `auto_advance=false`, `human_verify_mode=end-of-phase`, automated-only verify; re-ran `pytest` (10 passed) and `npx vitest run tests/eval-python-arm.test.ts` (1 passed) before Task 3. No checkpoint needed.

## Verification results (exact counts)

| Command | Result |
|---------|--------|
| `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_core.py tests/test_ingest_boundary.py tests/test_ingest_package_lazy.py` | 10 passed |
| `uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q` (full sidecar suite, CI form) | 3011 passed, 13 skipped (pre-existing skips), 0 failed |
| `npx vitest run tests/eval-python-arm.test.ts tests/rag/v2/python-core-seam.test.ts` | 2 files, 7 tests passed (1 + 6; the seam file has the four behaviours, the production-profile behaviour runs for chat, embed, voice) |
| `npx vitest run tests/rag/v2` (regression sweep of the v2 directory) | 55 files, 815 tests passed |
| `npx vitest run tests/eval-harness.test.ts` (harness regression) | 1 file, 15 tests passed |
| `npm run typecheck:new` | no Phase 1 type errors |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | exit 0, zero errors |
| `node scripts/ci/check-rag-boundary.mjs` | ok, 3024 files, no violations |
| `node scripts/ci/check-zod-isolation.mjs` | exit 0 |
| `npm run test-rag -- --out eval/out/smoke --gates-report-only false_refusal_rate` | 571 traces, gate PASS (9 skipped), absolute gate PASS |
| `jq -e '.paired.all_zero == true' eval/out/smoke/gate.json` | `true`, exit 0 |

Acceptance greps: `rpc_client` in `eval_app.py` 4; the six refusal-code words in `python-core.ts` 6; `retrievalCore` in `deps.ts` 1; `runPythonRetrievalCore` in `pipeline.ts` 2; the three `export function` lines in `sidecar-worker.mts` 3; `retrieval/rpc_client.py` in `test_ingest_boundary.py` present. Task commits touch no path under `supabase/`, nor `main.py`, `pyproject.toml`, `uv.lock`, `package.json`, `package-lock.json`.

## Files Created/Modified
- `rag-sidecar/src/rag_sidecar/retrieval/{__init__,models,rpc_client,args,fusion,core,eval_app}.py` - the Python core and its eval-only worker app
- `rag-sidecar/tests/test_retrieval_core.py` - five cases: core over a stubbed wire, loopback refusal, eval app with no environment, without a client (503), with an injected client (200)
- `rag-sidecar/tests/test_ingest_boundary.py` - `RPC_CLIENTS` allow-list with both RPC client modules; the three-test structure kept
- `eval/harness/python-retrieval.mts` - worker lifecycle, delegate, call counter, install and restore
- `eval/harness/sidecar-worker.mts` - three helpers exported
- `src/lib/rag/v2/python-core.ts` - TS side of the seam and the refusal list
- `src/lib/rag/deps.ts` - optional `retrievalCore` member (not in `defaults`, not read from env)
- `src/lib/rag/v2/pipeline.ts` - the eval-only call site
- `tests/eval-python-arm.test.ts` - one item, both arms, exact equality
- `tests/rag/v2/python-core-seam.test.ts` - the seam absent equals today

## Decisions Made
- Refusal list re-read by symbol against `runSearchStages`: no read or stage outside the 25 codes was found (`identifier_resolve` runs in `runIdentifierResolve`, gated by `config.v2.identifierFilter`, covered by `identifier_filter`; `config.v2.lexicalDictionary` only acts with `ctx.lexical` set, covered by `lexical_options`; `config.v2.domainEmbeddings.timeoutMs` only with binding work; `config.v2.refusalFloorTranslated` only with `trackTranslated`). No code added.
- `HybridRow` keeps `dup_cluster_id`, `is_current`, `document_version` untyped so `map_row` applies the same type tests as `mapRow` instead of letting Pydantic coerce them.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Error handling] Fixed error codes for core failures in the eval worker**
- **Found during:** Task 2
- **Issue:** The plan names the 503 case only; any other core failure would surface as an unstructured 500 from FastAPI.
- **Fix:** `UnsupportedArgumentError` answers 422 `{"error": "unsupported_argument", "code": ...}`, `RetrievalRpcError` 502 `{"error": "rpc_failed", "code", "status"}`, `RetrievalRpcTransient` 504 `{"error": "rpc_unavailable"}`. The harness delegate throws `PythonRetrievalWorkerError(status, code)` for any non-200; still no fallback.
- **Files modified:** `rag-sidecar/src/rag_sidecar/retrieval/eval_app.py`, `eval/harness/python-retrieval.mts`
- **Committed in:** `11928691`

**2. [Rule 2 - Correctness] `backend_not_pgvector` also checks the registered backend's id**
- **Found during:** Task 2
- **Issue:** `resolveRetrievalBackend(...).choice` is `pgvector` even when a test registers a backend double; the seam would then bypass that double.
- **Fix:** refuse when `resolved.choice !== 'pgvector' || resolved.backend.id !== 'pgvector'`. Same code, no new code.
- **Files modified:** `src/lib/rag/v2/python-core.ts`
- **Committed in:** `11928691`

**3. [Rule 2 - Robustness] Worker log volume and pipe draining**
- **Found during:** Task 2
- **Issue:** uvicorn access logs on a piped stdout/stderr that nobody reads can fill the pipe and stall the child.
- **Fix:** stdout ignored, stderr drained into a 2,000-character tail used only in start-failure errors; uvicorn started with `--log-level warning --no-access-log`.
- **Files modified:** `eval/harness/python-retrieval.mts`
- **Committed in:** `11928691`

**4. [Process] TDD commits**
- RED was run and observed for Task 1 (collection error, module missing) and Task 2's Python cases (import error) before the implementation, but each task was committed once (test and implementation together), as the plan's "commit after each task" rule reads; no separate `test(...)` RED commit.

---

**Total deviations:** 3 auto-fixed (Rule 2), 1 process note.
**Impact on plan:** None on scope; all inside the plan's files.

## Issues Encountered
- `ruff` is not configured for the sidecar or run in CI; only its import-order fix and one hint were applied to the new files, no reformatting.

## Known Stubs
None.

## Threat Flags
None beyond the plan's threat model: the new routes are the planned eval-only loopback routes (T-08-01..T-08-04 mitigations in place: loopback guard in the client and the starter, 127.0.0.1 bind, per-run 64-hex secret, `__repr__` with base URL only, errors with status and code only).

## Open items for later plans
- Plan 08-03: timeouts and skip semantics in `run_core`, full loopback guard tests, import-cost test.
- Plan 08-04: export `PYTHON_CORE_UNSUPPORTED_CODES` with one test per code; `--python-retrieval` harness flag and the worker-calls assertion in `runEval`.
- Plan 08-08: generated Zod schema replaces the structural reply check.

## Self-Check: PASSED
- All 12 created files present; commits `c610c468`, `11928691`, `6e96e976` are ancestors of HEAD.
