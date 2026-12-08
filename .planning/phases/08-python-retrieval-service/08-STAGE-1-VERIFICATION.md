---
phase: 08-python-retrieval-service
scope: "stage 1 only (PYR-01; plans 08-01..08-06). Stages 2-5 (plans 08-07..08-31) are not judged; the phase is not complete."
verified: 2026-12-02T20:05:00Z
status: human_needed
score: 17/18 must-haves verified (1 pending owner decision)
covered_files: [".planning/phases/08-python-retrieval-service/08-01-PLAN.md",".planning/phases/08-python-retrieval-service/08-01-SUMMARY.md",".planning/phases/08-python-retrieval-service/08-02-PLAN.md",".planning/phases/08-python-retrieval-service/08-02-SUMMARY.md",".planning/phases/08-python-retrieval-service/08-03-PLAN.md",".planning/phases/08-python-retrieval-service/08-03-SUMMARY.md",".planning/phases/08-python-retrieval-service/08-04-PLAN.md",".planning/phases/08-python-retrieval-service/08-04-SUMMARY.md",".planning/phases/08-python-retrieval-service/08-05-PLAN.md",".planning/phases/08-python-retrieval-service/08-05-SUMMARY.md",".planning/phases/08-python-retrieval-service/08-06-PLAN.md",".planning/phases/08-python-retrieval-service/08-07-PLAN.md",".planning/phases/08-python-retrieval-service/08-08-PLAN.md",".planning/phases/08-python-retrieval-service/08-09-PLAN.md",".planning/phases/08-python-retrieval-service/08-10-PLAN.md",".planning/phases/08-python-retrieval-service/08-11-PLAN.md",".planning/phases/08-python-retrieval-service/08-12-PLAN.md",".planning/phases/08-python-retrieval-service/08-13-PLAN.md",".planning/phases/08-python-retrieval-service/08-14-PLAN.md",".planning/phases/08-python-retrieval-service/08-15-PLAN.md",".planning/phases/08-python-retrieval-service/08-16-PLAN.md",".planning/phases/08-python-retrieval-service/08-17-PLAN.md",".planning/phases/08-python-retrieval-service/08-18-PLAN.md",".planning/phases/08-python-retrieval-service/08-19-PLAN.md",".planning/phases/08-python-retrieval-service/08-20-PLAN.md",".planning/phases/08-python-retrieval-service/08-21-PLAN.md",".planning/phases/08-python-retrieval-service/08-22-PLAN.md",".planning/phases/08-python-retrieval-service/08-23-PLAN.md",".planning/phases/08-python-retrieval-service/08-24-PLAN.md",".planning/phases/08-python-retrieval-service/08-25-PLAN.md",".planning/phases/08-python-retrieval-service/08-26-PLAN.md",".planning/phases/08-python-retrieval-service/08-27-PLAN.md",".planning/phases/08-python-retrieval-service/08-28-PLAN.md",".planning/phases/08-python-retrieval-service/08-29-PLAN.md",".planning/phases/08-python-retrieval-service/08-30-PLAN.md",".planning/phases/08-python-retrieval-service/08-31-PLAN.md","eval/config/phase8-stage1-comparison.json","eval/harness/fake-edge.mts","eval/harness/python-retrieval.mts","eval/harness/run-eval.mts","eval/harness/run-smoke.mts","eval/harness/sidecar-worker.mts","eval/reports/phase-08/stage-1/comparison.json","eval/reports/phase-08/stage-1/comparison.md","eval/reports/phase-08/stage-1/latency.json","eval/src/rag_eval/phase_compare.py","eval/tests/test_phase_compare.py","rag-sidecar/src/rag_sidecar/retrieval/__init__.py","rag-sidecar/src/rag_sidecar/retrieval/args.py","rag-sidecar/src/rag_sidecar/retrieval/core.py","rag-sidecar/src/rag_sidecar/retrieval/eval_app.py","rag-sidecar/src/rag_sidecar/retrieval/fusion.py","rag-sidecar/src/rag_sidecar/retrieval/models.py","rag-sidecar/src/rag_sidecar/retrieval/rpc_client.py","rag-sidecar/src/rag_sidecar/retrieval/stages.py","rag-sidecar/tests/test_ingest_boundary.py","rag-sidecar/tests/test_ingest_package_lazy.py","rag-sidecar/tests/test_retrieval_args.py","rag-sidecar/tests/test_retrieval_core.py","rag-sidecar/tests/test_retrieval_fusion.py","rag-sidecar/tests/test_retrieval_wire.py","src/lib/rag/deps.ts","src/lib/rag/v2/pipeline.ts","src/lib/rag/v2/python-core.ts","tests/eval-python-arm.test.ts","tests/fixture-edge.test.mts","tests/fixtures/python-parity/dedupe.json","tests/fixtures/python-parity/legs.json","tests/fixtures/python-parity/rpc-args.json","tests/fixtures/python-parity/rrf.json","tests/helpers/python-worker-parent.mts","tests/rag/v2/python-core-seam.test.ts","tests/rag/v2/python-parity-args.test.ts","tests/rag/v2/python-parity-fusion.test.ts"]
covered_digest: "v4:sha256:25ac72bb35fd0d9b9c61329dbd4ef8020bd463b2699bba94465495c08363d52d"
behavior_unverified: 0
overrides_applied: 0
deferred:
  - truth: "A Python failure, timeout or abort on the seam is recorded with the TS stage vocabulary (StageError / python_runtime failure marker) instead of rejecting the request (review WR-03; stage-1 equality covers the success path only)"
    addressed_in: "Phase 8 stage 4 (plans 08-19, 08-25)"
    evidence: "08-25 truth: 'The fallback marker does not enter the result-status derivation (D-35, as decided in plan 08-19)'; ROADMAP Phase 8 SC 4: 'a Python failure or timeout falls back to TS v2 and marks the trace degraded'"
human_verification:
  - test: "Owner stop after stage 1 (plan 08-06 Task 3, D-17): read 08-STAGE-1-REPORT.md and eval/reports/phase-08/stage-1/comparison.md; answer approved / approved with changes / rejected; say whether stage 2 (plan 08-07, token and request contract decision) may start"
    expected: "The owner's answer is recorded verbatim with its date in 08-06-SUMMARY.md; no stage-2 plan starts before it"
    why_human: "Blocking owner checkpoint by design (gate=blocking-human); not a code gap"
  - test: "Review the judgment-tier prohibitions of plans 08-01..08-06 (no fallback to TS search in the eval delegate; no live project / key / paid API; no score rounding or tolerance; no hand-edited parity expected values; no tolerance in runners or equal_retrieval; no framework owning stage scheduling; no request-content logging; no app env var / run-config key / production path for the arm; no recorded RPC bodies on disk; no loosened check or edited report; no stage-2 start before the answer)"
    expected: "Each holds. Verifier's non-authoritative verdict: all hold (evidence in the Prohibitions section)"
    why_human: "unverified-prohibition — human review recommended (judgment tier, no wired negative test is authoritative)"
---

# Phase 8 Stage 1 (PYR-01): Verification Report

**Stage goal (ROADMAP Phase 8 SC 1 / PYR-01):** a non-production Python dense-only retriever calls `hybrid_search_chunks` for the fixture tenant on the in-process fixture database, emits a `RagTrace`, and `rag_eval.phase_compare` against TS v2 with every sub-switch off shows zero per-item differences with per-stage latency reported; no production system touched; the owner confirms before stage 2.
**Reading applied:** D-31 hybrid arm, owner-confirmed 2026-12-02 (「同意阶段 1 按混合方式做」): Python does RPC args, the `hybrid_search_chunks` call, leg split, RRF, dedupe/cap; TS keeps embedding, refusal, context and fills the TS-only trace fields; one eval-only seam, absent by default.
**Branch / head:** `exec/08-python-retrieval` @ `28057353`
**Verified:** 2026-12-02
**Status:** human_needed (the only open item is the owner checkpoint of plan 08-06 Task 3, plus the standard judgment-prohibition review flag)
**Re-verification:** No (initial verification of stage 1)

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC1: Python retriever (async, Pydantic v2) calls `hybrid_search_chunks`, dense leg only, fixture tenant, in-process fixture DB, under the D-31 hybrid split | ✓ VERIFIED | `rag_sidecar/retrieval/core.py` `run_core` (gather per variant -> `split_legs` -> `lists_from_legs` -> `rrf` -> `dedupe_and_cap`, each through `run_stage`); `rpc_client.py` `ALLOWED_FUNCTIONS={"hybrid_search_chunks"}`; seam refuses `lexical_search`/`lexical_scoring`/etc. so the arm is dense-only; worker reaches PGlite through `fake-edge.mts` on 127.0.0.1 with key `fixture-service-role-key-placeholder` |
| 2 | SC1: emits a `RagTrace` that validates (route `RagTraceSchema` + `rag_eval` Pydantic `RagTrace`) | ✓ VERIFIED | TS fills the trace from Python stage records (`runPythonRetrievalCore` records `search`/`fuse`/`dedupe` + `python_runtime`); independent re-run of the spec loaded and compared all 571 python-dense traces (a schema failure would be harness exit 3 / load error) |
| 3 | SC1: zero per-item differences vs TS v2 all-off, exact (ids, order, every score, outcome, kept, context, used_documents, stage_status/counts minus `python_runtime`) | ✓ VERIFIED | Independent re-run `phase_compare --spec eval/config/phase8-stage1-comparison.json --out <scratchpad>`: exit 0, PASS; `equal_runs` 571/0, `equal_retrieval` 571 compared / 0 differing / 0 missing trace / 0 without `python_runtime` / 0 reference traces with it. Verdict tree identical to committed `comparison.json` (latency measures excluded). Trace scores are not rounded anywhere in `src/lib/rag/trace/` |
| 4 | SC1: per-stage latency of both arms reported against the chat profile (p50/p95/n, `retrieval_total`, `python_runtime` hop) | ✓ VERIFIED | Plan jq gate on `latency.json` -> `true`; `latency.json` is byte-for-byte (sorted) equal to a rebuild from the run's `harness/*/report.json` latency blocks and `python-retrieval.json`; python_runtime p50 3.82 / p95 5.76 ms n=571; retrieval_total p95 37 vs 37 |
| 5 | SC1 / D-13 / D-29: no production contact, no key, no paid API, $0 | ✓ VERIFIED | `RetrievalRpcClient` refuses non-loopback hosts (38 wire tests pass); harness `assertLoopback`; fixture placeholder service key; no env var, no deploy, no external URL in new code |
| 6 | SC1 / D-17: owner confirms the stage-1 report before stage 2 starts | ? PENDING (human) | 08-06 Task 3 is a blocking-human checkpoint awaiting the owner; no 08-06-SUMMARY yet (expected); no 08-07..08-31 commit or SUMMARY exists on the branch |
| 7 | 08-01: seam inert by default — `retrievalCore` absent from `defaults`, read from no env, consulted only for profile `eval`; absent -> `runSearchStages` exactly as before | ✓ VERIFIED | `deps.ts` adds an optional member only; `pipeline.ts:479` `deps.retrievalCore && profile === 'eval'`; only `setRagDepsForTests` can set it and nothing under `src/` calls it; seam tests (eval without delegate, chat/embed/voice with delegate, reset) pass; default smoke gate re-run `paired.all_zero == true` |
| 8 | 08-01/08-04: closed refusal list of 25 codes, one test per code, two drift guards (input members, `runSearchStages` config reads and stage names) | ✓ VERIFIED | `PYTHON_CORE_UNSUPPORTED_CODES` (25) + `SEARCH_INPUT_DISPOSITION satisfies Record<keyof SearchStagesInput, ...>`; seam test file passes (refusal per code, guard tests). Post-wave `0ba11f97` serves the *ignored* version scope (TS ignores it too) and still refuses honoured scopes |
| 9 | 08-01/08-03: `eval_app` imports with no Supabase env/secret; client built lazily or injected; 401/503/422/200 contract; fixed error bodies | ✓ VERIFIED | `eval_app.py` `create_eval_app(settings, *, rpc_client=None)` with sync `client_or_none`; pytest `test_retrieval_core.py` + `test_retrieval_wire.py` + `test_ingest_package_lazy.py` pass |
| 10 | 08-03: `run_stage` reproduces TS `runStage` vocabulary (ok / timeout / error for throw stages, skipped+reason for dedupe with `slice_cap` fallback), `asyncio.timeout` per stage, concurrent variant RPCs in index order, perf_counter offsets, request size bounds | ✓ VERIFIED | `stages.py`, `core.py`, `models.py`; 137 retrieval pytest cases pass |
| 11 | 08-02: `build_hybrid_args` and `rrf`/`lists_from_legs`/`split_legs`/`map_row`/`dedupe_and_cap`/`slice_cap` equal TS on shared vectors with exact scores; expected recorded from TS; p_-name drift guard | ✓ VERIFIED | vitest parity runners + pytest runners over `tests/fixtures/python-parity/*.json` pass; no `toBeCloseTo`/`approx`/rounding in runners or core |
| 12 | 08-04: arm selected only by `--python-retrieval`; refused with `--base-url` (exit 2, fixed stderr line, nothing started) | ✓ VERIFIED | Ran `run-smoke.mts --python-retrieval --base-url http://127.0.0.1:9 --no-gate`: exit 2, exact line, no out dir created; no run-config key or env read selects the arm |
| 13 | 08-04: no vacuous pass — accounting fails unless worker_calls > 0, == python traces, and no trace searched without `python_runtime`; counts in `python-retrieval.json` | ✓ VERIFIED | `pythonRetrievalAccounting/Problem` wired in `runEval`; re-run wrote 571/571/0; arm test covers the rejection case |
| 14 | 08-04 / D-06: same edge calls, same order, deep-equal RPC argument bodies (key order included) in both arms; recording opt-in, memory only | ✓ VERIFIED | `tests/eval-python-arm.test.ts` D-06 cases (incl. personal tenant with access groups on, WR-04) pass; `recordRpcArgs` only reachable via `prepareInProcessEval` option, never set by `runEval`; `fixture-edge.test.mts` 49/49 |
| 15 | 08-01/08-04: delegate error or malformed reply fails the request, never falls back; negative control (swapped hits) shows in candidates | ✓ VERIFIED | `runPythonRetrievalCore` has no `runSearchStages` call; `checkReply` fails closed; seam tests (delegate error, four malformed replies, negative control) pass |
| 16 | 08-05: `equal_retrieval` exact and non-vacuous (missing trace, `min_items`, `require_stages` both sides); `latency_budget.allow_extra_stages` + `budgets_report_only`; `--python-retrieval` in closed `HarnessFlag`; spec selects arm by `harness_flags` only; existing tests unchanged | ✓ VERIFIED | `phase_compare.py` (+164/-5); `test_phase_compare.py` 154 passed, only an import line changed in existing lines; spec has no `switches` |
| 17 | 08-06: with the seam absent nothing changed — default smoke gate `paired.all_zero == true` against committed baselines | ✓ VERIFIED | Re-ran `npm run test-rag -- --out <scratchpad>/smoke --gates-report-only false_refusal_rate`: exit 0, gate PASS (9 skipped), absolute gate PASS, jq `true` |
| 18 | Hygiene: no SQL, package, lockfile or env var change since `358d870f`; baselines/noise untouched; STATE.md/state.json touched only by `9f7ffa77`; tool-written reports not hand-edited; no `eval_app` process left | ✓ VERIFIED | `git diff --name-only 358d870f..HEAD` has no `supabase/`, `package*.json`, `uv.lock`, `pyproject.toml`, `env.ts`, `init-env.js`, `config-server.js`, Config UI, `env-manifest`, `settings-classification`, `eval/baselines`, `noise.json`; `git log -- STATE.md state.json ROADMAP.md REQUIREMENTS.md` = `9f7ffa77` only; evidence commit `dde99c75` holds exactly the three report files; `pgrep -af eval_app` empty after every run |

**Score:** 17/18 truths verified (0 present-behavior-unverified); truth 6 is the owner checkpoint, pending by design.

### Deferred Items

| # | Item | Addressed In | Evidence |
|---|------|-------------|----------|
| 1 | Seam failure/timeout/abort paths in TS stage vocabulary (WR-03; D-35 `python_runtime` failure marker) | Phase 8 stage 4, plans 08-19 / 08-25 | 08-25 truth on the D-35 fallback marker; ROADMAP Phase 8 SC 4 |

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `rag-sidecar/src/rag_sidecar/retrieval/core.py` | `async def run_core` | ✓ VERIFIED | search/fuse/dedupe via `run_stage`; used by `eval_app` |
| `rag-sidecar/src/rag_sidecar/retrieval/rpc_client.py` | `class RetrievalRpcClient`, loopback-only, sole RPC path module | ✓ VERIFIED | `RPC_CLIENTS` boundary test passes |
| `rag-sidecar/src/rag_sidecar/retrieval/eval_app.py` | `create_eval_app`, lazy/injected client | ✓ VERIFIED | not imported by `main.py` |
| `rag-sidecar/src/rag_sidecar/retrieval/stages.py` | `async def run_stage`, `StageFailed` | ✓ VERIFIED | |
| `rag-sidecar/src/rag_sidecar/retrieval/{args,fusion,models}.py` | arg mirror, fusion mirrors, bounded Pydantic models | ✓ VERIFIED | |
| `rag-sidecar/tests/test_retrieval_{core,wire,args,fusion}.py` | core, wire, vector runners | ✓ VERIFIED | 137 passed |
| `tests/fixtures/python-parity/{rpc-args,rrf,dedupe,legs}.json` | shared vectors, TS-recorded expected | ✓ VERIFIED | |
| `tests/rag/v2/python-parity-{args,fusion}.test.ts` | vitest runners/recorders, drift guard | ✓ VERIFIED | |
| `src/lib/rag/v2/python-core.ts` | `runPythonRetrievalCore`, `assertStage1Supported`, `RetrievalCoreDelegate`, codes | ✓ VERIFIED | WIRED from `pipeline.ts` |
| `eval/harness/python-retrieval.mts` | `startPythonRetrievalWorker`, `installPythonRetrieval`, accounting | ✓ VERIFIED | WIRED from `run-eval.mts` |
| `eval/harness/run-smoke.mts` / `run-eval.mts` / `fake-edge.mts` | flag, lifecycle, accounting, `recordRpcArgs` | ✓ VERIFIED | |
| `eval/src/rag_eval/phase_compare.py` | `equal_retrieval`, latency options, flag | ✓ VERIFIED | |
| `eval/config/phase8-stage1-comparison.json` | schema-2 spec, `python-dense` vs `v2-all-off` | ✓ VERIFIED | |
| `eval/reports/phase-08/stage-1/{comparison.json,comparison.md,latency.json}` | tool-written evidence | ✓ VERIFIED | re-run and rebuild match |
| `.planning/phases/08-python-retrieval-service/08-STAGE-1-REPORT.md` | owner report (Chinese, 9 sections) | ✓ VERIFIED | numbers match `latency.json` / `comparison.json`; states D-31 and D-36 |
| `tests/eval-python-arm.test.ts`, `tests/rag/v2/python-core-seam.test.ts` | arm and seam tests | ✓ VERIFIED | 169 tests across the four vitest files pass |

### Key Link Verification

| From | To | Via | Status |
|------|----|-----|--------|
| `src/lib/rag/v2/pipeline.ts` | `src/lib/rag/v2/python-core.ts` | `runPythonRetrievalCore` when `deps.retrievalCore && profile === 'eval'` | ✓ WIRED |
| `eval/harness/python-retrieval.mts` | `retrieval/eval_app.py` | `POST /v1/eval/retrieve-core` on 127.0.0.1 with per-run `x-sidecar-secret`; launched as `create_parent_watched_eval_app --factory` | ✓ WIRED |
| `retrieval/rpc_client.py` | `eval/harness/fake-edge.mts` | httpx `POST /rest/v1/rpc/hybrid_search_chunks` | ✓ WIRED (D-06 same-calls tests) |
| `retrieval/core.py` | `retrieval/stages.py` | `run_stage` for search/fuse/dedupe | ✓ WIRED |
| `retrieval/args.py` / `fusion.py` | `backend/pgvector.ts` / `fusion/rrf.ts` | held to shared vectors | ✓ WIRED |
| `eval/harness/run-smoke.mts` | `eval/harness/run-eval.mts` | `values['python-retrieval']` -> `pythonRetrieval` | ✓ WIRED |
| `eval/harness/run-eval.mts` | `eval/harness/python-retrieval.mts` | start/install in `prepareInProcessEval`, restore and close in `close()` | ✓ WIRED |
| `phase_compare.py` | `run-smoke.mts` | `_spawn_harness` appends `--python-retrieval` | ✓ WIRED (re-run used it) |
| `comparison.json` | `phase8-stage1-comparison.json` | written by `phase_compare` | ✓ WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| python-dense trace candidates | fused hits + scores | Python `run_core` over PGlite fixture rows via fake edge | yes (571 items, worker_calls 571) | ✓ FLOWING |
| `latency.json` | per-stage p50/p95/n | `report.json` latency blocks of both runs | yes (rebuild identical) | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Seam, parity and arm tests | `npx vitest run tests/rag/v2/python-core-seam.test.ts tests/rag/v2/python-parity-args.test.ts tests/rag/v2/python-parity-fusion.test.ts tests/eval-python-arm.test.ts` | 4 files, 169 passed | ✓ PASS |
| Python core suites | `cd rag-sidecar && uv run --locked pytest -q tests/test_retrieval_core.py tests/test_retrieval_wire.py tests/test_retrieval_args.py tests/test_retrieval_fusion.py` | 137 passed | ✓ PASS |
| Import cost / boundary | `uv run --locked pytest -q tests/test_ingest_package_lazy.py tests/test_ingest_boundary.py` | 6 passed | ✓ PASS |
| phase_compare tool tests | `uv run --directory eval pytest -q tests/test_phase_compare.py` | 154 passed | ✓ PASS |
| Boundary rule | `node scripts/ci/check-rag-boundary.mjs` | ok, 3027 files, no violations | ✓ PASS |
| Fake edge | `node --import tsx --test tests/fixture-edge.test.mts` | 49/49 | ✓ PASS |
| Latency gate | plan jq gate on `latency.json` | `true` | ✓ PASS |
| Stage-1 gate (independent) | `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase8-stage1-comparison.json --out <scratchpad>/phase-compare-rerun` | exit 0, PASS, 571/0, accounting 571/571/0, 2m22s | ✓ PASS |
| Seam absent equals today | `npm run test-rag -- --out <scratchpad>/smoke --gates-report-only false_refusal_rate` + `jq -e '.paired.all_zero == true'` | exit 0, `true` | ✓ PASS |
| Flag conflict | `npx tsx eval/harness/run-smoke.mts --python-retrieval --base-url http://127.0.0.1:9 --no-gate --out <scratchpad>/flag-conflict` | exit 2, fixed stderr line | ✓ PASS |
| No orphan worker | `pgrep -af eval_app` after each run | no process | ✓ PASS |

### Probe Execution

Step 7c: no `scripts/*/tests/probe-*.sh` is declared by plans 08-01..08-06; the stage-1 gate is the `phase_compare` run above, executed by the verifier.

### Requirements Coverage

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| PYR-01 | 08-01..08-06 | Non-production Python dense-only retriever, fixture tenant, RagTrace, zero per-item differences vs TS v2 all-off, per-stage latency, no live project/key/paid call | ✓ SATISFIED in code and evidence (hybrid reading D-31); owner confirmation pending (08-06 Task 3) | Truths 1-5, 17, 18 |

No orphaned requirement for stage 1 (PYR-02..05 belong to later stages).

### Prohibitions (judgment tier; verifier verdicts are non-authoritative, flagged for human review)

| Prohibition | Verdict | Evidence |
|-------------|---------|----------|
| No fallback to TS search in the eval delegate | holds | `runPythonRetrievalCore` never calls `runSearchStages`; no-fallback tests |
| No live Supabase / deployed service / paid API / real key in stage 1 | holds | loopback guards; placeholder key; no env |
| No score rounding / reformatting / tolerance | holds | `response.json()` as parsed; exact `==`/`toEqual`; grep finds no tolerance |
| No hand-edited `expected` in parity vectors | holds (not provable statically) | recorder mode `UPDATE_PARITY_VECTORS=1`; vitest runner fails if TS no longer produces it |
| No framework owning stage scheduling (D-01) | holds | `stages.py` is project code; no new package |
| No logging/returning request bodies, vectors, tokens, text, key | holds | fixed error bodies, custom 422 handler, `__repr__` base URL only |
| No app env var / run-config key / production path for the arm | holds | harness flag only; seam eval-only |
| No recorded RPC bodies on disk/logs/reports | holds | `recordRpcArgs` in-memory, test-only |
| No loosened check / edited report / re-recorded baseline | holds | reports match re-run and rebuild; baselines/noise untouched |
| No stage-2 start before owner answer | holds | no 08-07+ commits or SUMMARYs |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| (all 38 changed non-planning files) | - | TBD/FIXME/XXX/TODO/HACK/PLACEHOLDER | none found | - |
| `src/lib/rag/v2/python-core.ts` | `runPythonRetrievalCore` | failure/abort paths not in TS stage vocabulary (review WR-03, open) | ⚠️ Warning (deferred to stage 4) | equality evidence covers the success path only |
| `retrieval/core.py` | `rpc_calls=len(variants)` | computed, not measured (IN-02) | ℹ️ Info | trace count is a claim; excluded from equality |
| `retrieval/rpc_client.py` | `httpx.AsyncClient(...)` | `trust_env` default (IN-06) | ℹ️ Info | harness env allow-list prevents proxy use today |
| review IN-01, IN-03..IN-05, IN-07..IN-09 | - | open info items | ℹ️ Info | slated for stage-2 contracts / stage 4 |

### Human Verification Required

#### 1. Owner stop after stage 1 (08-06 Task 3, D-17)

**Test:** Read `08-STAGE-1-REPORT.md` and `eval/reports/phase-08/stage-1/comparison.md`; answer approved / approved with changes / rejected; say whether stage 2 (plan 08-07) may start.
**Expected:** Answer recorded verbatim with date in `08-06-SUMMARY.md`; no stage-2 plan before it.
**Why human:** Blocking owner checkpoint by design.

#### 2. Judgment-tier prohibitions

**Test:** Review the Prohibitions table above.
**Expected:** All hold (verifier's non-authoritative verdict).
**Why human:** unverified-prohibition — human review recommended.

### Gaps Summary

No gap blocks the stage-1 goal. The code on `exec/08-python-retrieval` delivers PYR-01 under the owner-confirmed D-31 hybrid arm: the Python core computes the dense-only retrieval for all 571 prechunked fixture items, an independent re-run of the stage-1 spec gives zero per-item differences with exact scores and a proven Python-served arm, per-stage latency of both arms is reported, the seam is inert by default (smoke gate paired differences zero), and nothing outside stage-1 scope changed. The open review item WR-03 (failure-path semantics) is deferred to stage 4 (plans 08-19/08-25). The remaining open item is the owner's checkpoint answer.

Notes: `eval/reports/phase-08/stage-1/harness/` (per-run output) is untracked and, during this verification, became covered by a local `.git/info/exclude` entry (not a committed change). Verifier scratch output lives under `/tmp/claude-0/-home-user-myRAG/fcc72de5-83b7-50d3-ba85-5399599a7afe/scratchpad/` only.

---

_Verified: 2026-12-02_
_Verifier: Claude (gsd-verifier)_
