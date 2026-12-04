---
phase: 06-query-layer-llamaindex-langchain
plan: 47
subsystem: testing
tags: [eval-harness, query-layer, query-llm, openrouter, live-run, call-cap]
gap_closure: true

requires:
  - phase: 06-query-layer-llamaindex-langchain
    provides: "createQueryLlm (06-10), the fake query LLM install rule D-39, phase close-out 06-45"
provides:
  - "createQueryLlm onUsage observer and the QueryLlmUsage type"
  - "eval/harness/live-query-llm.mts: createLiveQueryLlm behind a fail-closed call cap, an unreachable stop and a numbers-only per-call record"
  - "npm run test-rag -- --live-query-llm --live-query-llm-cap <n>: refusals with exit 2, exit 20 cap_reached, exit 21 unreachable"
  - "run_config_hash marker query_llm { mode: live, model } and the record-reports refusal"
affects: [06-48, 06-50, 06-52, A-15 flip test]

actuals:
  tokens: 15882
  tasks: 3
  commits: 5  # measured before the SUMMARY commit; the docs commit adds one
plan_head_before: 63e89e9de9ccb7c1baac7d3ea98113dc3dc919ae
plan_head_after: 0025e201550b40674d00275492ecae756726ff16

tech-stack:
  added: []
  patterns:
    - "Live client behind the same QueryLlm interface as the fake, installed through setRagDepsForTests and restored on close"
    - "Fail-closed cap decided synchronously before any await, so parallel calls cannot pass it together"
    - "Harness module imports the client module lazily, so the app env is pinned before llm.ts reads it"

key-files:
  created:
    - eval/harness/live-query-llm.mts
    - tests/rag/query/live-query-llm.test.ts
    - tests/rag-db/eval-live-query-llm.test.mts
    - tests/helpers/live-query-llm-run.mts
  modified:
    - src/lib/rag/query/llm.ts
    - eval/harness/run-eval.mts
    - eval/harness/run-smoke.mts
    - eval/src/rag_eval/baseline.py
    - eval/tests/test_baseline.py
    - tests/rag/query/llm.test.ts

key-decisions:
  - "A refused call after a stop (cap or unreachable) is recorded with outcome capped, null tokens, wall_ms 0 and error_kind set to the stop reason (cap_reached or unreachable)"
  - "The unreachable rule counts only outcome error among the first ten finished calls; a timeout or any success disarms it for the rest of the run"
  - "onUsage fires only after generateText returns, so an invalid_output call is recorded with null tokens (the plan's observer contract); its spend is not in the usage totals"
  - "The live-run configuration refusal (layer off, langchain) is computed from the pinned eval env plus the overlays before the fixture database is built, in run-smoke, runEval and prepareInProcessEval, so no out directory is created"
  - "Under a live run the LangChain chat-model factory is replaced by one that throws, so a LangChain path can never bypass the cap"

patterns-established:
  - "A live harness option = same interface as the fake + required cap + numbers-only record + hash marker + baseline refusal"

requirements-completed: [QRY-05, QRY-04]

coverage:
  - id: D1
    description: "createQueryLlm onUsage observer: token counts once per successful call, observer errors swallowed, never called for failed or aborted calls"
    requirement: QRY-05
    verification:
      - kind: unit
        ref: "tests/rag/query/llm.test.ts#createQueryLlm onUsage observer"
        status: pass
    human_judgment: false
  - id: D2
    description: "In-process session answers query-LLM calls through createQueryLlm (stub model), one nine-key record line per call, previous client restored on close"
    requirement: QRY-05
    verification:
      - kind: integration
        ref: "tests/rag-db/eval-live-query-llm.test.mts#the session answers query-LLM calls through createQueryLlm with a stub model and records numbers only"
        status: pass
    human_judgment: false
  - id: D3
    description: "Call cap, unreachable stop, numbers-only record (marker and key test), usage block and price estimate"
    requirement: QRY-05
    verification:
      - kind: unit
        ref: "tests/rag/query/live-query-llm.test.ts"
        status: pass
      - kind: integration
        ref: "tests/rag-db/eval-live-query-llm.test.mts#cap 1 stops after the item in flight, writes the usage block with cap_reached and no report"
        status: pass
    human_judgment: false
  - id: D4
    description: "CLI refusals with exit 2 and no out directory; proxy notice; runEval guards"
    requirement: QRY-05
    verification:
      - kind: integration
        ref: "tests/rag-db/eval-live-query-llm.test.mts#npm run test-rag --live-query-llm refusals (exit 2, nothing run)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Live run never a baseline: hash marker, record-reports refusal; legacy tiers and voice baseline unchanged"
    requirement: QRY-04
    verification:
      - kind: unit
        ref: "eval/tests/test_baseline.py#test_record_reports_refuses_a_live_query_llm_run"
        status: pass
      - kind: integration
        ref: "tests/rag-db/eval-live-query-llm.test.mts#run_config_hash marks a live query-LLM run (never a baseline)"
        status: pass
      - kind: e2e
        ref: "npm run test-rag (legacy prechunked, legacy ingest, q62-voice-no-translate): paired.all_zero true"
        status: pass
    human_judgment: false

duration: 75min
completed: 2026-12-02
status: complete
---

# Phase 06 Plan 47: Live query-LLM option for in-process eval runs Summary

**`npm run test-rag -- --live-query-llm --live-query-llm-cap <n>` swaps the fake query LLM for the app's own `createQueryLlm` in in-process runs, behind a required call cap that fails closed (exit 20) and an unreachable stop (exit 21), with a nine-key numbers-only record per call and a usage block; a live run is marked in `run_config_hash` and refused as a baseline.**

## Performance

- **Duration:** about 75 min
- **Started:** 2026-12-02T17:03Z
- **Tasks:** 3 of 3
- **Files:** 4 created, 6 modified

## Accomplishments

- `src/lib/rag/query/llm.ts`: `QueryLlmUsage` and the optional `onUsage` observer (called once after `generateText` returns, inside a swallowing try). Production never passes it; `src/lib/rag/deps.ts` is unchanged.
- `eval/harness/live-query-llm.mts`: `createLiveQueryLlm({ model, apiKey, callCap, callsPath, languageModel? })` wraps `createQueryLlm` (imported lazily, so the harness pins the env first). The cap is checked before every send; the first ten finished calls all ending in `error` stop the run as `unreachable`; every call appends one line with exactly `seq, transform, model, wall_ms, input_tokens, output_tokens, outcome, error_kind, target_language`. `usage()` returns the model, cap, calls sent, per-transform outcome counts and token sums, totals, the stop and `estimated_usd` (`not_provided` unless `config/rag/price-table.json` holds both `query_llm:<model>:input` and `:output` with a non-null `usd_per_million_tokens`; no price entry was added). Exports `LIVE_QUERY_LLM_CALLS_FILE`, `LIVE_QUERY_LLM_USAGE_FILE`, `LIVE_QUERY_LLM_PLACEHOLDER_KEY`, `LIVE_QUERY_LLM_ERROR_STREAK_STOP`, `estimateQueryLlmUsd`, `liveQueryLlmCiActive`, `liveQueryLlmProxyNotice`.
- `eval/harness/run-eval.mts`: `RunEvalOptions.liveQueryLlm`, the `liveQueryLlm` option of `prepareInProcessEval` (installed where the fake is installed otherwise; the fake and the LangChain fake are not built; LangChain chat-model construction throws), `InProcessEval.liveQueryLlm`, `RunEvalResult.liveQueryLlmStop` and `liveQueryLlmUsagePath`. `runEval` reads `OPENROUTER_API_KEY` before the fixture pins (placeholder `proxy-injected` when absent or the fixture key), refuses `baseUrl`, `cachePairs`, `retainInProcess`, a cap outside 1 to 5000, CI without a stub model, the layer off and LangChain (`liveQueryLlmConfigRefusal`, `inProcessEnvPreview`); leaves the item loop on a stop and writes `query-llm-usage.json`. The hash input moved behind `runConfigHashInput` / `runConfigHashOf`; only a live run adds `query_llm: { mode: 'live', model }`.
- `eval/harness/run-smoke.mts`: flags `--live-query-llm` and `--live-query-llm-cap`; refusals right after `parseArgs` (base-url, baseline, cache-pairs, phase52, CI, missing or invalid cap, cap without flag) and the configuration refusal right after the run config loads, all before any file is written; forced ungated with one line saying so; proxy notice naming `NODE_USE_ENV_PROXY=1` only; usage block printed after the run; exit 20 `cap_reached`, 21 `unreachable`, no scoring and no `report.json` on a stop.
- `eval/src/rag_eval/baseline.py`: `record-reports` exits 2 with `a live query-LLM run is never a baseline` for any report whose directory holds `query-llm-usage.json`.

## Task Commits

1. **Task 1: one in-process run answered by createQueryLlm (tracer)** - `025fe628` (feat)
2. **Task 2 RED: cap, stop rules, usage block, CLI refusals** - `6f4b6f21` (test)
3. **Task 2 GREEN** - `0dd85e98` (feat)
4. **Task 3 RED: hash marker and record-reports refusal** - `90df1fd8` (test)
5. **Task 3 GREEN** - `0025e201` (feat)

Plus the SUMMARY commit (docs).

## TDD Gate Compliance

- Task 2: RED `6f4b6f21` failed on assertions against stub exports (vitest 8 failed / 4 passed; rag-db 17 failed), not on module-not-found; GREEN `0dd85e98` passes 25 vitest and 18 rag-db cases.
- Task 3: RED `90df1fd8` failed on assertions (pytest 1 failed / 23 passed; the two hash cases failed); GREEN `0025e201` passes 24 pytest and 20 rag-db cases.
- Task 1 is a tracer task: the end-to-end test and the path landed in one commit; its tracer gate (automated `<verify>`) was re-run green before Task 2.

## Verification (all offline, stub models only)

| Command | Result |
|---|---|
| `npx vitest run tests/rag/query/llm.test.ts tests/rag/query/live-query-llm.test.ts tests/rag/query/parity-off.test.ts tests/rag/characterize-defaults.test.ts` | 43 passed, 3 skipped (the pre-existing `describe.skipIf(PIN_PIPELINE === 'legacy')` block of characterize-defaults) |
| `node --import tsx --test tests/rag-db/eval-live-query-llm.test.mts` | 20 / 20 pass |
| `node --import tsx --test tests/rag-db/eval-query-layer-overlay.test.mts` (unedited) | 13 / 13 pass (after Task 1 and at the final head) |
| `node --import tsx --test tests/rag-e2e/defaults-equal-phase3.test.mts tests/rag-e2e/defaults-equal-phase53.test.mts` | 35 / 35 pass |
| `(cd eval && uv run --frozen pytest -q tests/test_baseline.py)` | 24 passed |
| `npx tsc --noEmit -p tsconfig.json` | 0 errors (base log also 0) |
| `npm run typecheck:new` | no Phase 1 type errors |
| `node scripts/ci/check-rag-boundary.mjs`, `check-language-literals.mjs`, `check-zod-isolation.mjs`, `node scripts/check-config.mjs` | ok |
| Legacy prechunked smoke tier (`pr-smoke.yml` command, `--gates-report-only false_refusal_rate`) | exit 0, `paired.all_zero == true` |
| Legacy ingest smoke tier | exit 0, `paired.all_zero == true` |
| Voice baseline (`q62-voice-no-translate.json`) | exit 0, `paired.all_zero == true` |
| `git diff 63e89e9d -- src/lib/rag/deps.ts config/rag/price-table.json eval/config eval/baselines eval/fixtures src/lib/env.ts scripts/init-env.js scripts/config-server.js scripts/rag/env-manifest.json` | empty |

No network call was made to any model host: every test passes a stub language model, the CLI refusal tests run with `OPENROUTER_API_KEY` empty, `NODE_USE_ENV_PROXY=1` and a dead proxy, and every one of them stops before a model could be reached. The flag itself was never run against a host.

## Decisions Made

See `key-decisions` in the frontmatter. In short: refused calls after a stop are recorded `capped` with the stop reason as `error_kind`; the unreachable rule counts only `error` among the first ten finished calls; `invalid_output` calls carry null tokens because the observer fires only after `generateText` returns; the configuration refusal runs on a preview of the effective env before any fixture build; LangChain construction throws under a live run.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Lazy import of the client module in the harness**
- **Found during:** Task 1
- **Issue:** a static import of `src/lib/rag/query/llm.ts` from `run-eval.mts` would load `@/lib/env` before `applyFixtureProcessEnv` pins the eval env.
- **Fix:** `live-query-llm.mts` imports only types statically and loads `llm.ts` on the first call; `run-eval.mts` reads `DEFAULT_QUERY_LLM_MODEL_ID` through a dynamic import inside `prepareInProcessEval`.
- **Files modified:** eval/harness/live-query-llm.mts, eval/harness/run-eval.mts
- **Commit:** 025fe628

**2. [Rule 3 - Blocking] Child-process helper for the cap-1 run**
- **Found during:** Task 2
- **Issue:** one test process can host only one in-process session (the app modules keep the first fake-edge URL), and Task 1's case already uses it.
- **Fix:** `tests/helpers/live-query-llm-run.mts` (not in `files_modified`) runs `runEval` with the stub model in a child process; the cap case in `eval-live-query-llm.test.mts` spawns it.
- **Files modified:** tests/helpers/live-query-llm-run.mts
- **Commit:** 6f4b6f21

**3. [Rule 2 - Critical] Configuration refusal before the fixture build and in run-smoke**
- **Found during:** Task 2
- **Issue:** the plan places the layer-off and LangChain refusals at session setup; checking only after the fixture build would create the out directory and build a database first, and the behaviour list asks for no out directory.
- **Fix:** `liveQueryLlmConfigRefusal` runs on `inProcessEnvPreview` (pinned eval env plus overlays, as `applyFixtureProcessEnv` applies them) in run-smoke right after the run config loads, in `runEval` before any file, and at the start of `prepareInProcessEval` for direct callers. All raise `RunConfigError` (exit 2).
- **Commit:** 0dd85e98

**4. [Rule 2 - Critical] LangChain chat model fails closed under a live run**
- **Found during:** Task 2
- **Fix:** with the live client installed, `setLangChainChatModelFactoryForTests` gets a factory that throws, restored on `close()`.
- **Commit:** 0dd85e98

Total: 4 auto-fixed deviations, no architectural change.

## Issues Encountered

- `npx eslint` on the touched files reports only `no-unused-vars` warnings on parameter names inside type signatures (the same pattern as the existing `languageModel` option); 0 errors.
- `uv run ruff check` on `baseline.py` and `test_baseline.py` reports 4 findings, the same 4 as on the base files.
- The CLI exit-20 and exit-21 paths are covered at the runEval level (child process with a stub model); the CLI itself has no stub seam, so its exit codes after a stop were not exercised end to end. Plan 06-50 or 06-52 exercises them on the first paid run.

## Known Stubs

None.

## Threat Flags

None beyond the plan's register (T-06-112 to T-06-116 are mitigated as designed).

## User Setup Required

None. A paid run still needs the owner's start words and the spend rule of the 2026-12-02 owner decision; in a container run it with `NODE_USE_ENV_PROXY=1`.

## Next Phase Readiness

- Plans 06-48 (stats tool over `query-llm-calls.jsonl`), 06-50 and 06-52 can use the flag and the record format.
- For the orchestrator to record: requirement IDs QRY-05, QRY-04 (gap closure A-14); decisions as listed in `key-decisions`.

## Self-Check: PASSED

All four created files exist; commits 025fe628, 6f4b6f21, 0dd85e98, 90df1fd8 and 0025e201 are ancestors of HEAD; the overlay test passes unedited at the final head.
