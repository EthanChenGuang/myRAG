---
phase: 08-python-retrieval-service
plan: 06
subsystem: eval-comparison
tags: [python, eval, phase-compare, parity, latency, owner-gate]

requires:
  - phase: 08
    provides: "08-01..08-05 Python retrieval core, eval seam, harness arm, parity vectors, equal_retrieval check and stage-1 spec"
provides:
  - "eval/reports/phase-08/stage-1/comparison.json, comparison.md (tool-written stage-1 verdict)"
  - "eval/reports/phase-08/stage-1/latency.json (per-stage latency of both arms plus python_retrieval accounting)"
  - ".planning/phases/08-python-retrieval-service/08-STAGE-1-REPORT.md (owner report, Chinese)"
  - "the owner's stage-1 confirmation (below), precondition of every stage-2 plan"
affects: [08-07, 08-11, stage-2, stage-5]

actuals:
  tasks: 3
  commits: 2
plan_head_before: 58192183
plan_head_after: 28057353

tech-stack:
  added: []

key-files:
  created:
    - eval/reports/phase-08/stage-1/comparison.json
    - eval/reports/phase-08/stage-1/comparison.md
    - eval/reports/phase-08/stage-1/latency.json
    - .planning/phases/08-python-retrieval-service/08-STAGE-1-REPORT.md

key-decisions:
  - "Owner approved stage 1 on 2026-12-02 (verbatim: \"approved\"); stage 2 may start with plan 08-07"
  - "D-31 hybrid arm reading confirmed earlier on 2026-12-02: 「同意阶段 1 按混合方式做」"
---

# Phase 8 Plan 06: Stage-1 gate and owner stop — Summary

The stage-1 gate passed on the first run, and the owner approved stage 1. The Python-served arm and TS v2 with every sub-switch off produced zero per-item differences on all 571 prechunked fixture items, scores compared exactly.

## Tasks

| Task | Commit | Result |
|---|---|---|
| 1 Run the stage-1 gate and commit the evidence | `dde99c75` | `rag_eval.phase_compare` exit 0; `comparison.json`, `comparison.md`, `latency.json` committed; the per-run `harness/` directory is untracked |
| 2 Owner's stage-1 report | `28057353` | `08-STAGE-1-REPORT.md`, 9 sections, in Chinese |
| 3 Owner stop (blocking-human) | — | approved (below) |

## Gate result

- `equal_runs:v2-all-off`: 571 compared, 0 differing
- `equal_retrieval:v2-all-off`: 571 compared, 0 differing, 0 missing traces, 0 Python traces without `python_runtime`, 0 reference traces with it
- Python accounting: `worker_calls` 571, `python_traces` 571, `search_without_python` 0
- Latency: `retrieval_total` p50/p95 is 20/37 ms (TS) and 26/37 ms (Python); the `python_runtime` hop is 3.819/5.755 ms. The `against` rule passed and no stage exceeded its chat budget (report-only on fixtures).

## Command groups (exit codes)

1. rag-sidecar pytest (CI extras): 0 (3144 passed, 13 skipped); eval pytest: 0 (3298 passed)
2. `npm test`: 0 (19580 passed, 177 skipped)
3. `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0
4. `check-rag-boundary`: 0; `gen:schemas` with `git diff --exit-code`: 0
5. default smoke gate: 0; `paired.all_zero == true`
6. `phase_compare --spec eval/config/phase8-stage1-comparison.json`: 0

Baselines and the noise file are unchanged. No `eval_app` process was left after any run.

## Owner checkpoint

- Date: 2026-12-02
- Answer (verbatim): "approved"
- Outcome: `approved`. Stage 2 may start; its first step is the decision on the signed tenant token and request contract (plan 08-07).

## Deviations

None in this plan. Before it ran, two things were fixed that the gate depends on, both recorded in their own files:
- `0ba11f97`: the seam serves the ignored version scope the way TS does (see the post-wave note in `08-04-SUMMARY.md`).
- Code review fixes WR-01, WR-02 and WR-04 (`9f073d3c`, `5bc53aa5`, `5b75b5b4`; see `08-REVIEW.md`).

## Open items

- WR-03: the seam's failure, timeout and abort paths do not reproduce the TS stage records, so the equality evidence covers the success path only. Deferred to stage 4 (D-35).
- IN-01 to IN-09 (info) from `08-REVIEW.md`, for the stage-2 contract and stage 4.
- The `.gitignore` rule `eval/reports/*/harness/` does not match `eval/reports/phase-08/stage-1/harness/`; the per-run output stays uncommitted.

## Self-Check: PASSED
