---
phase: 08-python-retrieval-service
plan: 15
subsystem: query-rewrite
tags: [python, parity, stage-3, eval-harness, query-layer, phase-compare]
status: complete

requires:
  - phase: 08
    provides: "08-13/08-14 transform package and NativeQueryTransformer (fake query LLM); 08-01/08-03/08-04 eval worker, seam pattern and --python-retrieval accounting; 08-05 phase_compare HarnessFlag and equal_retrieval; 08-12 decisions ts-computes and plain-httpx"
provides:
  - "Eval worker routes POST /v1/eval/query/condense and POST /v1/eval/query/group (rag_sidecar.retrieval.transform.wire), fake query LLM only"
  - "RagDeps.queryTransformerOverride (absent by default), read by getQueryTransformer only for profile eval"
  - "createPythonEvalTransformer: eval-only QueryTransformer over the worker, one shared group call per request, python_transform marker, no fallback"
  - "Harness flag --python-transforms (run-smoke, run-eval), installPythonTransforms, python-transforms.json accounting"
  - "phase_compare: HarnessFlag --python-transforms, equal_retrieval require_when; eval/config/phase8-stage3-comparison.json"
affects: [08-16]

actuals:
  tokens: 20600
  tasks: 3
  commits: 3
plan_head_before: 84431aa04be8ba6988669e4e9f43ecebc321305d
plan_head_after: b87389eb620aa75496f49487c17542794dcf4752

tech-stack:
  added: []
  patterns:
    - "Eval-only seam selected per request: RagDeps member absent from defaults, consulted only when the request profile is eval"
    - "Batched parallel transforms: calls made in the same event-loop turn join one worker call (setImmediate), each awaits its own result"
    - "No-vacuous-pass accounting beside traces.jsonl, checked after the item loop"

key-files:
  created:
    - rag-sidecar/src/rag_sidecar/retrieval/transform/wire.py
    - src/lib/rag/query/python-transformer.ts
    - tests/eval-python-transforms.test.ts
    - tests/rag/query/python-transformer-seam.test.ts
    - eval/config/phase8-stage3-comparison.json
  modified:
    - rag-sidecar/src/rag_sidecar/retrieval/eval_app.py
    - rag-sidecar/tests/test_retrieval_wire.py
    - src/lib/rag/deps.ts
    - src/lib/rag/query/transformer.ts
    - src/lib/rag/query/run-layer.ts
    - eval/harness/python-retrieval.mts
    - eval/harness/run-eval.mts
    - eval/harness/run-smoke.mts
    - eval/src/rag_eval/phase_compare.py
    - eval/tests/test_phase_compare.py

key-decisions:
  - "getQueryTransformer takes an optional request ({ profile, collector }); runQueryLayer passes its profile. Without a request or for any profile other than eval the result is unchanged"
  - "The worker builds FakeQueryLlm from the default fixture table (eval/fixtures/query-llm/transforms.json), the same file the TS harness fake reads; no setting or env variable was added"
  - "The stage-3 spec requires python_transform only on traces that rewrote their query (new equal_retrieval field require_when); 369 of 571 fixture items are not rewritten by the gate and make no worker call"
  - "The LangChain framework never reads the override; a run whose rewrites were served by another transformer fails the accounting (rewrite_without_python)"

requirements-completed: [PYR-03]

metrics:
  duration: "about 45 min (resume after a container restart)"
  completed: 2026-12-03
---

# Phase 8 Plan 15: Python transformer behind the TS QueryTransformer contract (harness arm) Summary

An in-process eval run can now rewrite its queries in the loopback Python worker behind the TS `QueryTransformer` contract. On the whole prechunked fixture set (571 items, 202 rewritten) the Python arm gives the same query plans, candidates, kept chunks, context and report as the native query layer.

## Restart and resume

The first executor was killed by a container restart before it made any commit. Its uncommitted work stayed in the tree; a copy is in `.git/wip-08-15.patch` (left untouched). This executor resumed from it:

- Kept after review and a test run: the worker routes and `wire.py`, the TS adapter, the seam in `deps.ts` and `transformer.ts`, the `run-layer.ts` call-site change, the worker's transform client and `installPythonTransforms`, and the end-to-end test. Task 1 tests passed as found: 87 sidecar wire and boundary tests, 8 vitest.
- Written fresh: Task 2 (seam tests) and Task 3 (harness flag, accounting, `phase_compare`, the spec, and their tests).

## Tasks

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 | One multi-turn fixture item rewritten by Python behind the TS contract | 75804cc5 | eval_app.py, wire.py, test_retrieval_wire.py, deps.ts, transformer.ts, run-layer.ts, python-transformer.ts, python-retrieval.mts, eval-python-transforms.test.ts |
| 2 | The seam is inert by default and cannot fall back | c3a6babb | tests/rag/query/python-transformer-seam.test.ts |
| 3 | The `--python-transforms` flag and the stage-3 spec | b87389eb | run-eval.mts, run-smoke.mts, python-retrieval.mts, phase_compare.py, test_phase_compare.py, phase8-stage3-comparison.json, eval-python-transforms.test.ts |

`commits: 3` is measured from the ledger (`git rev-list --count 84431aa0..HEAD`). This SUMMARY's own commit follows.

## What was built

- **Worker routes.** `POST /v1/eval/query/condense` takes a `CondenseInput`. `POST /v1/eval/query/group` takes a `TransformGroupCall` with one to four of expand, hyde, decompose and translate, and runs them concurrently (`asyncio.gather`).
  - Each transform answers `{outcome: result}` or `{outcome: error, error: {transform, kind}}`. A `QueryLlmError` keeps its kind. `UnsupportedTransformInput` is `unsupported`.
  - Any other exception fails the call, so a bug never becomes a skip.
  - Error replies carry codes only. The secret is required.
  - The routes use `NativeQueryTransformer` over `FakeQueryLlm`, built on the first request or injected by tests. There is no HTTP model client.
- **Seam.**
  - `RagDeps.queryTransformerOverride?: (request) => QueryTransformer` is absent from `defaults`.
  - `getQueryTransformer(framework, request?)` returns the override only when it is set and `request.profile === 'eval'`.
  - `runQueryLayer` passes `{ profile, collector }` for the llamaindex framework. The adapter is built per request, so it records on that request's collector.
- **Adapter** (`src/lib/rag/query/python-transformer.ts`).
  - `condense` posts once.
  - expand, hyde, decompose and translate called in the same event-loop turn join one group body, sent on `setImmediate`. A transform called again after its group was sent starts a new group.
  - Replies are parsed with strict Zod schemas that mirror the Pydantic models, using `QueryPlanSchema` parts for language, completeness and filter trace. A refused reply, or one that does not answer exactly the transforms sent, throws `PythonTransformReplyError`.
  - Error outcomes are thrown as `QueryLlmError(kind, transform)`, or as `PythonTransformUnsupported`. `runQueryLayer` maps them to the same skip reasons as a native failure.
  - Sub-question filters and the translation glossary are refused before any call (08-14 deviation 3).
  - Each served worker call records a `python_transform` stage with status `ok`. There is no fallback to the native transformer.
  - The shared call is aborted only when every waiting transform's signal has aborted. Each transform still times out on its own through `runTransform`'s `raceSignal`.
- **Harness.**
  - `--python-transforms` works on `run-smoke.mts` and `runEval`, in-process only. It is refused with `--base-url`, with cache pairs, with a retained session prepared without it, and inside `--phase52`.
  - `prepareInProcessEval({ pythonTransforms })` starts the worker, or reuses it when `pythonRetrieval` is also set, and installs the adapter. `close()` restores the dependency before the worker stops.
  - After the loop, `python-transforms.json` records:
    - `worker_calls`;
    - `python_traces`;
    - `rewrite_traces` (a condense, expand, hyde, decompose or translate stage `ok`);
    - `rewrite_without_python`.

    The run fails when:
    - the worker served no call;
    - no trace carries the marker;
    - `worker_calls < python_traces`;
    - any rewrite has no marker.
- **phase_compare.**
  - `HarnessFlag` accepts `--python-transforms`.
  - `EqualRetrievalSpec` gains `require_when`. When it is set, `require_stages` must be `ok` on every trace of the run where one of those stages is `ok`, and at least one such trace must exist. It is validated:
    - it needs `require_stages`;
    - names must be unique;
    - none may be required or ignored.

    The measure `items_requiring_stage` is added only when it is set. Stage-1 behaviour without it is unchanged.
- **Spec.** `eval/config/phase8-stage3-comparison.json`: schema 2, phase `08`, prechunked. It has two runs on base `eval/config/runs/query-layer-llamaindex.json`:
  - `query-layer-llamaindex` with `report_only`;
  - `python-transforms` with `--python-transforms`, `equal_runs` and `equal_retrieval`. `equal_retrieval` sets `ignore_stages` and `require_stages` to `["python_transform"]`, `require_when` to the five rewrite stages, and `min_items` to 50.

## Checks run

| Check | Result |
| ----- | ------ |
| `npx vitest run tests/eval-python-transforms.test.ts` | 11 passed (8 equality: tracer, 3 multi-turn, 3 compound, no-override; 3 runEval/accounting) |
| `uv run --locked pytest -q tests/test_retrieval_wire.py tests/test_retrieval_boundary.py` (rag-sidecar) | 87 passed |
| `npx vitest run tests/rag/query/python-transformer-seam.test.ts tests/rag/query/parity-off.test.ts` | 2 files, 14 passed (seam: 9) |
| mutation: `getQueryTransformer` ignoring the profile | the 3 production-profile seam tests fail |
| `uv run --directory eval pytest -q tests/test_phase_compare.py` | 165 passed |
| `npx vitest run tests/rag/v2 tests/rag/query tests/eval-python-arm.test.ts` | 115 files, 2078 passed |
| full sidecar `uv run --locked --extra chunking --extra preflight --extra hidden-text pytest -q` | 3620 passed, 13 skipped, 0 failed |
| `uv run --directory eval pytest -q` | 3309 passed |
| `node scripts/ci/check-rag-boundary.mjs` | ok, 3195 files, no violations |
| `node --test scripts/tests/check-rag-boundary.node-test.mjs` | 99 pass, 0 fail |
| `node scripts/ci/check-zod-isolation.mjs`, `node scripts/ci/check-language-literals.mjs` | exit 0, ok |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no type errors |
| full-set `--python-transforms` run (`eval/out/s3-arm-08-15`) | `python-transforms.json` = 202 worker calls, 202 python traces, 202 rewrite traces, 0 without python |
| stage-3 comparison `phase_compare --spec eval/config/phase8-stage3-comparison.json --out eval/out/phase-08-stage3-08-15` | PASS: equal_runs 571 items, 0 differing; equal_retrieval 571 compared, 0 differing, 202 requiring the marker, 0 without it, 0 reference traces with it |
| stage-1 comparison `--out eval/out/phase-08-stage1-08-15` | PASS: python-dense equal_runs and equal_retrieval on 571 items, latency_budget passed |
| default smoke `npm run test-rag -- --out eval/out/smoke-08-15 --gates-report-only false_refusal_rate`, `jq -e '.paired.all_zero == true'` | exit 0, gate PASS (9 skipped), absolute gate PASS, `all_zero` true (run before Task 3 and again after it) |
| `pgrep -af eval_app` at the end | empty |
| `git status --porcelain` on pyproject, uv.lock, package.json, package-lock.json | empty |

Only fixtures and the fake query LLM were used: no real LLM, database, paid API or key. Nothing was written to `eval/reports`.

## Deviations from Plan

**1. [Rule 3 - Blocking] `src/lib/rag/query/run-layer.ts` changed (not in files_modified)**
- `getQueryTransformer` is called only from `frameworkRuntime` in `run-layer.ts`, which had no profile. The plan says to add the parameter at the call site if needed.
- `frameworkRuntime` now takes the request profile and passes `{ profile, collector }`. With no override set, or for any profile other than `eval`, the returned transformer is the same object as before. The seam and parity-off tests and the default smoke gate show this.

**2. [Design] `equal_retrieval` gained `require_when` (in `phase_compare.py`, a planned file)**
- The planned spec (`require_stages ["python_transform"]`) requires the marker on every trace, but the gate rewrites only 202 of 571 fixture items. The other 369 make no worker call.
- `require_when` narrows the requirement to rewritten traces and keeps the check non-vacuous: at least one rewritten trace is required, and the reference must never carry the marker. The plan's truth already says "with status ok when a transform ran".

**3. [Design] The fixture table is not passed through a setting**
- The plan suggested passing the table path through an existing-style setting in the child env.
- Both sides already default to `eval/fixtures/query-llm/transforms.json`, and the harness always uses the default. The worker builds `FakeQueryLlm()` with that default. No setting or env variable was added.

**4. [Scope] The stage-3 spec has no latency check**
- The plan lists only `equal_runs` and `equal_retrieval`. The reference run carries `report_only`, since a run needs at least one check.

## Known Stubs

None.

## Threat Flags

None beyond the plan's register:
- T-08-34: the override is absent from `defaults`, there is no env variable, and it is read only for profile `eval`. Seam tests cover chat, embed and voice.
- T-08-35: there is no fallback, the run fails on the accounting after the loop, and the spec uses `require_stages` with `require_when`.
- T-08-SC: no install.

The worker routes are loopback, behind the per-run secret, and their error bodies carry codes only.

## Open items

- Plan 08-16 runs the stage-3 gate on this spec. The stage-3 comparison here passed into `eval/out` only.
- Stage 4: if Python serves transforms in production, it needs `HttpQueryLlm` (deferred) and the ports of sub-question filters and the glossary (08-14 deviation 3).
- The group batching relies on the parallel transforms being called in one event-loop turn. If the awaited glossary and terminology inputs need I/O, the group splits into more worker calls. That is still correct, only less concurrent. On the fixture set, `worker_calls == python_traces`.

## Self-Check: PASSED

- All five created files exist. Commits 75804cc5, c3a6babb and b87389eb are ancestors of HEAD.
- Only plan files changed, plus `run-layer.ts` (deviation 1). STATE.md, ROADMAP.md and REQUIREMENTS.md are untouched, and `.git/wip-08-15.patch` was left alone.
