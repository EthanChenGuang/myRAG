---
phase: 08-python-retrieval-service
plan: 04
subsystem: eval-harness
tags: [python, eval-harness, parity, fake-edge, refusal-list, d-06, d-31]

requires:
  - phase: 08-01
    provides: "startPythonRetrievalWorker, installPythonRetrieval, RagDeps.retrievalCore seam, assertStage1Supported (25 conditions), runPythonRetrievalCore"
provides:
  - "run-smoke.mts --python-retrieval (refused with --base-url: exit 2 and the fixed stderr line; refused with --phase52)"
  - "RunEvalOptions.pythonRetrieval; prepareInProcessEval({ pythonRetrieval, recordRpcArgs }); InProcessEval.pythonRetrieval.calls()"
  - "python-retrieval.json beside traces.jsonl (worker_calls, python_traces, search_without_python) and the post-loop accounting failure"
  - "FakeEdgeOptions.recordRpcArgs / FakeEdgeCall.args (opt-in, in memory only)"
  - "PYTHON_CORE_UNSUPPORTED_CODES (closed list of 25), PythonCoreUnsupportedCode, SEARCH_INPUT_DISPOSITION"
  - "input-member guard and runSearchStages body guard (config reads, spec stage names)"
affects: [08-05, 08-06, 08-08, stage-4]

actuals:
  tokens: 9800
  tasks: 3
  commits: 3
commits_ledger_raw: 8
plan_head_before: b2d8de46d5425a6d9d352769d79d9aeba7b15f2d
plan_head_after: 834540d8f80fafde9269f3f17bcb2fa1806e82b9

tech-stack:
  added: []
  patterns:
    - "Harness-only arm selection: a CLI flag becomes a runEval option; no env variable, no run-config key"
    - "No vacuous pass: worker call count must equal the traces carrying python_runtime ok, and no trace may search without it"
    - "Same-calls proof by slicing the fake edge call log around each arm's request, with opt-in in-memory argument recording"
    - "Closed refusal list as an exported const tuple; a satisfies Record<keyof SearchStagesInput, ...> map fails the type check when the input gains a member"

key-files:
  created: []
  modified:
    - eval/harness/run-smoke.mts
    - eval/harness/run-eval.mts
    - eval/harness/python-retrieval.mts
    - eval/harness/fake-edge.mts
    - src/lib/rag/v2/python-core.ts
    - tests/eval-python-arm.test.ts
    - tests/fixture-edge.test.mts
    - tests/rag/v2/python-core-seam.test.ts

key-decisions:
  - "The worker is started last in prepareInProcessEval (after the edge, env, fake query LLM, clock and floor are set); a failed start closes the session it built and rethrows"
  - "runEval measures worker calls as a delta over the item loop, so a retained session (retainInProcess) is accounted correctly; a retained session without a worker is refused"
  - "runEval also refuses pythonRetrieval with --base-url and with cache pairs (the arm measures the item run only)"
  - "The refusal and reply tests start from the real search input the pipeline built for an all-off eval request (captured by a pass-through vi.mock wrapper), not a hand-built context"

patterns-established:
  - "firstCallDifference(ts, py): first differing call index and argument key, or null"

requirements-completed: [PYR-01]

coverage:
  - id: D1
    description: "--python-retrieval runs the item loop on the Python core; python-retrieval.json records 3/3/0 for three items; a removed delegate fails the run with the accounting mismatch"
    requirement: PYR-01
    verification:
      - kind: integration
        ref: "npx vitest run tests/eval-python-arm.test.ts"
        status: pass
      - kind: cli
        ref: "run-smoke.mts --python-retrieval --base-url http://127.0.0.1:9 --no-gate (exit 2, fixed stderr line)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Both arms send the same edge calls in the same order with deep-equal RPC argument bodies (key order included) for en-general-001, zh-general-001, en-selective-filter-001"
    requirement: PYR-01
    verification:
      - kind: integration
        ref: "npx vitest run tests/eval-python-arm.test.ts (D-06 cases)"
        status: pass
      - kind: unit
        ref: "node --import tsx --test tests/fixture-edge.test.mts"
        status: pass
    human_judgment: false
  - id: D3
    description: "One refusal case per code (25 codes, 33 cases), two drift guards, no fallback on delegate error or four malformed replies, negative control"
    requirement: PYR-01
    verification:
      - kind: unit
        ref: "npx vitest run tests/rag/v2/python-core-seam.test.ts"
        status: pass
    human_judgment: false

duration: 62min
completed: 2026-12-02
status: complete
---

# Phase 8 Plan 04: Python Retrieval Harness Arm Summary

**`run-smoke.mts --python-retrieval` serves the whole in-process item loop from the loopback Python worker and fails the run unless the worker served exactly the traces that searched; both arms are proven to send the same database calls with the same argument bodies, and the seam refuses each of its 25 unsupported conditions with its own code.**

## Performance

- **Duration:** about 62 min
- **Started:** 2026-12-02T16:58Z
- **Completed:** 2026-12-02T18:00Z
- **Tasks:** 3 of 3
- **Files modified:** 8

## Accomplishments
- `--python-retrieval` (strict `parseArgs` boolean) passes `pythonRetrieval: true` to `runEval`; with `--base-url` it exits 2 before anything starts and prints `[Eval Harness] --python-retrieval applies to in-process runs only; omit --base-url`. It is also in the `--phase52` conflict list.
- `prepareInProcessEval({ pythonRetrieval: true })` starts one worker on the session's edge with the fixture service key, installs the delegate, exposes `pythonRetrieval.calls()`, and in `close()` restores the previous `retrievalCore` and awaits `worker.close()` before the edge closes. Async `spawn`/`fetch` only, as in 08-01.
- `runEval` counts, after the item loop next to the edge-error check, the worker calls of the loop, the traces with `stage_status.python_runtime === 'ok'` and the traces with `search` but no `python_runtime`; writes `python-retrieval.json` (counts only) and throws `python retrieval accounting mismatch: ...` when calls are 0, differ from the python traces, or any trace searched without Python.
- `FakeEdgeOptions.recordRpcArgs` (off by default, never set by `runEval`) adds `args` (the parsed body, key order kept) to both `/rest/v1/rpc/` record sites; nothing is written to disk or logs.
- `PYTHON_CORE_UNSUPPORTED_CODES` exported as the readonly tuple of the 25 codes in check order; `PythonCoreUnsupportedError.code` and `refuse` are typed by it. `SEARCH_INPUT_DISPOSITION` classifies all 26 members of `SearchStagesInput` with `satisfies Record<keyof SearchStagesInput, SearchInputDisposition>` (checked: removing one entry fails `npm run typecheck:new` with TS1360).

## Final refusal code list (for the stage 4 capability declaration)

Input-driven (17): `filters_missing`, `multiple_variants`, `variant_kind`, `variant_filters`, `version_scope`, `bindings`, `search_delegate`, `translations`, `terminology`, `lexical_options`, `attributes`, `speculative`, `track_standalone`, `track_translated`, `max_searches`, `rollout`, `stage_overrides`.
Configuration-driven (8): `backend_not_pgvector`, `lexical_search`, `lexical_scoring`, `identifier_filter`, `table_lookup`, `exact_id_lookup`, `source_recheck`, `stage_disabled`.

Input dispositions: `sent` for `input`, `scope`, `config`, `profile`, `params`, `embedding`, `signal`, `collector`, `variantEmbeddings`, `access`; `inert` for `terminologyDenseWeight`; `stageOverrides` → `stage_overrides`, `stage_disabled`; `variants` → `multiple_variants`, `variant_kind`, `variant_filters`, `version_scope`; `filters` → `filters_missing`; `rolloutChunkingOverride` and `rolloutDetail` → `rollout`; `lexical` → `lexical_options`; each other member → the code named after it.

Classified `config` reads of `runSearchStages` (10): `config.exactIdLookup` (exact_id_lookup), `config.sourceRecheck` (source_recheck), `config.v2.domainEmbeddings.timeoutMs` (binding legs only; bindings), `config.v2.embedVersionScope` (comment; rule inside `effectiveVersionScope`; version_scope), `config.v2.identifierFilter` (identifier_filter), `config.v2.lexicalDictionary` (with `lexical` only; lexical_options), `config.v2.lexicalSearch` (lexical_search), `config.v2.parentChild` (sent as `dedupe_by_parent`), `config.v2.refusalFloorTranslated` (with `trackTranslated` only; track_translated), `config.v2.tableLookup` (table_lookup).
Classified stage names of `spec(...)` (6): `search`, `fuse`, `dedupe` (performed by Python; dedupe disabled → stage_disabled), `exact_id_lookup`, `table_lookup`, `source_recheck` (refused).
The tree matched the planning-time lists exactly: no read, stage or input member was added.

## Task Commits

1. **Task 1: `--python-retrieval` flag, worker lifecycle and call accounting** - `37fbc9c5` (feat)
2. **Task 2: Same calls, same order, same argument bodies (D-06)** - `4faed4e7` (test)
3. **Task 3: Seam refusals, no fallback, negative control** - `834540d8` (test)

The plan ledger range `b2d8de46..834540d8` counts 8 commits because 08-02, 08-03 and 08-05 committed on the same branch in parallel; this plan's own commits are the 3 above.

## Verification results (exact counts)

| Command | Result |
|---------|--------|
| `npx vitest run tests/eval-python-arm.test.ts` | 1 file, 8 tests passed (tracer, 3 D-06 items, 2 comparison-helper cases, 2 runEval arm cases) |
| `npx tsx eval/harness/run-smoke.mts --python-retrieval --base-url http://127.0.0.1:9 --no-gate --out eval/out/p8-flag-conflict` | exit 2, stderr has the fixed line, nothing written |
| `node --import tsx --test tests/fixture-edge.test.mts` | 49 tests, 49 pass, 0 fail (2 new) |
| RED for Task 2 (before the edge change) | 3 run, 1 fail (`args` missing) |
| RED for Task 3 (before the exports) | 54 run, 5 fail (missing exports; delegate-error expectation) |
| `npx vitest run tests/rag/v2/python-core-seam.test.ts` | 54 tests passed (6 from 08-01 + 48 new) |
| `npx vitest run tests/eval-python-arm.test.ts tests/rag/v2/python-core-seam.test.ts tests/eval-harness.test.ts` | 3 files, 77 tests passed |
| `npx vitest run tests/rag/v2` (regression sweep) | 57 files, 943 tests passed |
| `npm run typecheck:new` | no Phase 1 type errors |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | exit 0, zero errors |
| `node scripts/ci/check-rag-boundary.mjs` | ok, 3026 files, no violations |
| `node scripts/ci/check-zod-isolation.mjs` | exit 0 |
| `npm run test-rag -- --out eval/out/smoke-08-04 --gates-report-only false_refusal_rate` | 571 traces, absolute gate PASS (enforce), gate PASS (9 skipped) |
| `jq -e '.paired.all_zero == true' eval/out/smoke-08-04/gate.json` | `true`, exit 0 |

Acceptance greps: `python-retrieval applies to in-process runs only` in `run-smoke.mts` 1; `python-retrieval` in `run-smoke.mts` 5; `pythonRetrieval` in `run-eval.mts` 18; `recordRpcArgs` in `fake-edge.mts` 6; `PYTHON_CORE_UNSUPPORTED_CODES` in `python-core.ts` 3; `satisfies Record<keyof SearchStagesInput` in `python-core.ts` 1.

## Files Created/Modified
- `eval/harness/run-smoke.mts` - the flag, its `--base-url` refusal, `--phase52` conflict, pass-through
- `eval/harness/run-eval.mts` - `RunEvalOptions.pythonRetrieval`, `InProcessEval.pythonRetrieval`, worker lifecycle in `prepareInProcessEval`, `recordRpcArgs` pass-through, post-loop accounting
- `eval/harness/python-retrieval.mts` - `PYTHON_RETRIEVAL_ACCOUNTING_FILE`, `PythonRetrievalAccounting` (+ field type), `pythonRetrievalAccounting`, `pythonRetrievalAccountingProblem`
- `eval/harness/fake-edge.mts` - `recordRpcArgs`, `FakeEdgeCall.args`
- `src/lib/rag/v2/python-core.ts` - the code tuple and type, `SEARCH_INPUT_DISPOSITION`, typed refusals
- `tests/eval-python-arm.test.ts` - arm run, accounting rejection, D-06 same-calls per item, comparison helper
- `tests/fixture-edge.test.mts` - default record has no `args`; opt-in records body with key order
- `tests/rag/v2/python-core-seam.test.ts` - per-code refusals, guards, timeouts, no fallback, malformed replies, negative control

## Decisions Made
- See `key-decisions` in the frontmatter. The structural reply check of 08-01 already failed closed on all four malformed cases (missing `fused_hits`, non-finite score, hit without `chunk_id`, fewer than three stage records); the tests pin that, and no code change was needed there.
- The D-06 test sends one warm-up request per item before the measured TS request, so per-process caches do not add reads to only one arm.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Correctness] `runEval` refuses arm combinations that would measure nothing or something else**
- **Found during:** Task 1
- **Issue:** `pythonRetrieval` with `baseUrl` (library callers), with cache pairs (no item loop), or with a retained session that has no worker would either do nothing or fail with an unclear error.
- **Fix:** three explicit errors before any work; `--phase52` lists `python-retrieval` as a conflicting flag.
- **Files modified:** `eval/harness/run-eval.mts`, `eval/harness/run-smoke.mts`
- **Committed in:** `37fbc9c5`

**2. [Process] `recordRpcArgs` in `prepareInProcessEval` landed in the Task 1 commit**
- The pass-through line was written with the other `prepareInProcessEval` options; the edge side and its tests are in `4faed4e7`.

**3. [Test] No-fallback through the pipeline rejects rather than returning `status: 'error'`**
- `runRetrieval` propagates the delegate error (the eval route answers 500 `retrieval failed: <name>`); the test asserts the rejection and that `hybrid_search_chunks` is never called.

---

**Total deviations:** 1 auto-fixed (Rule 2), 2 notes.
**Impact on plan:** none on scope; all inside the plan's files.

## Issues Encountered
- A test that imports `src/lib/rag/deps.ts` before `prepareInProcessEval` applies its env fixes the app env to the previous session (the route then answered 500 or 503). The arm test imports it after the session is prepared.

## Open items for later plans
- Resolved post-wave (`0ba11f97`, see below). Was: plan 08-05 / 08-06: a full fixture run on the arm (`run-smoke.mts --python-retrieval --run-config eval/config/runs/v2-all-off.json --no-gate`) stopped at `en-general-007` with `PythonCoreUnsupportedError` `version_scope` (the item asks for a version scope that TS ignores under the default `RAG_VERSION_SCOPE=false`, which stage 1 refuses by design). The stage-1 spec needs an item selection that excludes refused items, or stage 4 must implement the ignored-scope branch. No change was made here (the refusal list is closed for this plan).
- Plan 08-08: the generated Zod schema replaces the structural reply check; the four malformed-reply tests stay as its regression.

## Known Stubs
None.

## Threat Flags
None. T-08-09 (no fallback, accounting file, negative control, closed list with two drift guards), T-08-10 (argument recording opt-in, in memory only, never set by `runEval`) and T-08-11 (harness flag only, refused with `--base-url`, no env variable or run-config key) are mitigated as planned.

## Self-Check: PASSED
- All 8 modified files present; commits `37fbc9c5`, `4faed4e7`, `834540d8` are ancestors of HEAD.

## Post-wave deviation: the ignored version scope is served, not refused (`0ba11f97`)
- **What:** `assertStage1Supported` no longer refuses an asked version scope that TS ignores (`RAG_VERSION_SCOPE` off: effective scope `current`, `ignored: true`). The seam sends the same current-version request and adds `versions_ignored` to the search stage detail when the search ran (`ok` or `degraded`), after any detail the core reported, never on a failed search; a variant's own ignored `versionScope` is dropped as `runSearchStages` drops it. An honoured request scope and an honoured (or `current`) variant scope still refuse with `version_scope`; the closed list stays the same 25 codes.
- **Why:** the over-strict refusal stopped the full fixture run of the arm at `en-general-007` (41 golden items carry `versions`), which blocks the stage-1 gate of plan 08-06. 08-RESEARCH Pattern 4 already assigns `versions_ignored` to the TS seam.
- **Tests:** `tests/rag/v2/python-core-seam.test.ts` (59 tests): the "ignored version scope" refusal case became five positive cases (TS and Python search records equal, identical core request and `hybrid_search_chunks` argument bodies against the current scope, detail order, no code on a failed search, variant scope dropped); refusal cases for an honoured variant scope and a variant asking for `current`. `tests/eval-python-arm.test.ts` adds `en-general-007` to the same-calls items (with `retrieval_strategy`, `kept`, `stage_status` and `stage_counts` parity) and the accounting goes to 4. Probe on the whole prechunked set under `v2-all-off`: 571 items per arm, 571 compared, 0 differing (29 traces carry `versions_ignored` in both arms); no other refusal code was hit.
