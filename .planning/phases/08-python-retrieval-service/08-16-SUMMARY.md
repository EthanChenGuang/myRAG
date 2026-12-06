---
phase: 08-python-retrieval-service
plan: 16
subsystem: stage-gate
tags: [gate, parity, stage-3, query-layer, owner-report, pyr-03]
status: complete

requires:
  - phase: 08-python-retrieval-service
    provides: "08-13/08-14 Python transforms and group, 08-15 --python-transforms arm and phase8-stage3-comparison.json, stage-3 review fixes 1c7b35ee, 6036cffd, 9fdd78c1"
provides:
  - "eval/reports/phase-08/stage-3/comparison.json and comparison.md: the stage-3 gate (PASS, 571 compared, 0 differing, 202 rewritten items Python-served)"
  - ".planning/phases/08-python-retrieval-service/08-STAGE-3-REPORT.md: the owner's stage-3 report in Chinese"
affects: [08-17, 08-19]

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - eval/reports/phase-08/stage-3/comparison.json
    - eval/reports/phase-08/stage-3/comparison.md
    - .planning/phases/08-python-retrieval-service/08-STAGE-3-REPORT.md
  modified: []

key-decisions:
  - "Stage-3 gate PASS on all eight command groups; no file was changed to make a check pass"

requirements-completed: [PYR-03]

actuals:
  tokens: 7671      # chars/4 over the three committed files (30685 chars)
  tasks: 2
  commits: 2        # measured before this SUMMARY's own commit
plan_head_before: 40af6a2642cde1467a6eea1df040cf9a867ad392
plan_head_after: dc784e4b4475bb257ca7d2ec73ee5f80d60d64bd

duration: 43min
completed: 2026-12-03
---

# Phase 8 Plan 16: Stage-3 gate and Chinese report Summary

**Gate result: PASS. All eight command groups exited 0. The stage-3 comparison compared 571 items with 0 differing in both `equal_runs` and `equal_retrieval`; all 202 rewritten items carry `python_transform` and none is native-served. The stage-1 re-check is 571/0 and the default smoke gate shows `paired.all_zero == true`. The Chinese report is `08-STAGE-3-REPORT.md`; the owner sees it, gate result first, at plan 08-17 Task 1 and plan 08-19 Task 1.**

## Gate (Task 1)

| # | Command group | Exit | Result |
|---|---|---|---|
| 1 | `uv run --locked --extra chunking --extra preflight --extra hidden-text pytest -q` (in `rag-sidecar/`) | 0 | 3626 passed, 13 skipped |
| 1 | `uv run --directory eval pytest -q` | 0 | 3309 passed (869 s) |
| 2 | `npm test` (vitest run) | 0 | 1045 files passed, 4 skipped; 19979 tests passed, 177 skipped |
| 3 | `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 | clean |
| 4 | `node scripts/ci/check-rag-boundary.mjs`, `node --test scripts/tests/check-rag-boundary.node-test.mjs`, `node scripts/ci/check-zod-isolation.mjs` | 0 / 0 / 0 | ok, 3195 files, 0 violations; 99/99 pass; ok |
| 5 | `npm run gen:schemas` then `git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts src/lib/rag/lang/texts.generated.ts tests/fixtures/contracts/samples.json` | 0 / 0 | no diff |
| 6 | `npm run test-rag -- --out eval/out/smoke --gates-report-only false_refusal_rate` then `jq -e '.paired.all_zero == true' eval/out/smoke/gate.json` | 0 / 0 | gate PASS (9 skipped), absolute gate PASS, `all_zero` true |
| 7 | `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase8-stage1-comparison.json --out eval/out/p8-stage1-recheck` | 0 | PASS |
| 8 | `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase8-stage3-comparison.json --out eval/reports/phase-08/stage-3` | 0 | PASS |

Stage-3 comparison, from `comparison.json`:
- `equal_runs:query-layer-llamaindex`: 571 compared, 0 differing.
- `equal_retrieval:query-layer-llamaindex`: 571 compared, 0 differing, 0 missing trace, 202 requiring the marker, 0 without it, 0 reference items with it.
- `python-transforms.json` (harness output, not committed): worker_calls 212, worker_failures 0, unsupported 0, transform_errors 0, python_traces 202, rewrite_traces 202, rewrite_without_python 0.
- Both arms: Recall@5 0.8444, Recall@10 0.8580, MRR 0.7983, correct refusal 1.0000, false refusal 0.0492.
- Latency, reported only: `retrieval_total` p95 63 ms (Python arm) vs 56 ms; `python_transform` p95 4 ms (n=202).

Stage-1 re-check (`eval/out/p8-stage1-recheck`, not committed): `equal_runs` and `equal_retrieval` of `python-dense` vs `v2-all-off` 571 compared, 0 differing; 0 missing trace, 0 without `python_runtime`, 0 reference with it; latency `against` rule passed (`retrieval_total` p95 41 vs 32 ms, `python_runtime` p95 7.16 ms); `python-retrieval.json` 571 worker calls, 0 searches without Python.

Concurrency: `rag-sidecar/tests/test_transform_group.py` 30 passed when run alone (also inside group 1): overlap of four 200 ms transforms under 500 ms, fixed order under reversed delays, timeout and error skips without sibling cancel, group cancel, group-deadline cut.

Other checks:
- `pgrep -af eval_app` after the stage-1 re-check and after the gate: nothing (exit 1).
- `git status --porcelain eval/baselines eval/config/noise.json supabase` is empty.
- `git ls-files eval/reports/phase-08/stage-3` lists only `comparison.json` and `comparison.md`; `harness/` is gitignored.
- Cost: 0 USD. Fixtures and the fake query LLM only; no live database, real LLM, paid API, deploy or key.

## Report (Task 2)

`08-STAGE-3-REPORT.md` (Chinese, stage-2 format) covers:
- **做了什么:** the five transforms behind the `QueryTransformer` contract, the vectors, the concurrent group, the eval seam and arm, what stayed in TS and why (`ts-computes`, D-34), the `plain-httpx` framework decision, and the two unported switches.
- **评估结果:** the eight-group gate table with exit codes, the 571/0 comparison table and the accounting, the stage-1 re-check, the concurrency tests, cost 0.
- **遇到的问题:** the stage-3 review (0 BLOCKER, WR-01..03 fixed, IN-01..05 open with IN-01 and IN-02 explained), the owner's 2026-12-03 option (c) deferring `HttpQueryLlm`, the container restart during 08-15 and its resume, stage-1 WR-03 still open, and the stage-4 prerequisites (HttpQueryLlm, sub-question filter port, glossary port).
- **下一步:** host and region with a latency probe (D-22, D-30), context stage location (D-24), Python fallback marking (D-35), the production transform endpoint (D-34); hosting probes may cost, free options first.

The items-differing count in the report (0) equals `items_differing` of the `equal_retrieval` check in `comparison.json`.

## Commits

- `1daa5bde` test(08-16): stage-3 gate — Python transformer equals the TS query layer on the fixture set
- `dc784e4b` docs(08-16): stage-3 report for the owner in Chinese

## Deviations from Plan

None. The plan was executed as written; every check passed on the first run and no stage-3 file was changed. The command groups follow 08-06 Task 1 plus the boundary node test and the zod-isolation check, as in 08-11. `npm test` prints `fatal: invalid object name 'origin/main'` (and a short sha) on stderr from tests that probe git refs absent in this checkout; the suite exits 0, as before.

## Open items

- IN-01..IN-05 of `08-STAGE-3-REVIEW.md` are open (IN-01 Unicode 15 vs 17; IN-02 the group runner is held by vectors only).
- Stage-1 WR-03 (`08-REVIEW.md`, failure-path parity) is open, planned for stage 4.
- If Python serves transforms in production (stage 4): `HttpQueryLlm`, the sub-question filter port and the glossary port.
- Stage 3's end is confirmed by the owner at plan 08-17 Task 1 / plan 08-19 Task 1, not here.

## Known Stubs

None.

## Threat Flags

None. T-08-71 is mitigated: `require_stages` with `require_when`, the accounting file (0 without Python, 0 failures, 0 unsupported) and tool-written reports only. T-08-SC: no install.

## Self-Check: PASSED

- FOUND: eval/reports/phase-08/stage-3/comparison.json
- FOUND: eval/reports/phase-08/stage-3/comparison.md
- FOUND: .planning/phases/08-python-retrieval-service/08-STAGE-3-REPORT.md
- FOUND: 1daa5bde, dc784e4b (ancestors of HEAD)
