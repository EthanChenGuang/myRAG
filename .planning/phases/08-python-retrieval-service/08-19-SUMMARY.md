---
phase: 08-python-retrieval-service
plan: 19
subsystem: owner-decisions
tags: [owner-checkpoint, stage-4, pyr-04]
status: complete

requires:
  - phase: 08-python-retrieval-service
    provides: "08-16 stage-3 gate PASS and 08-STAGE-3-REPORT.md"
provides:
  - "D-24 context-in-ts, D-35 stage-record-only, D-34 retrieve-only: preconditions for every stage-4 plan"
affects: [08-20, 08-21, 08-22, 08-23, 08-24, 08-25]

key-files:
  created:
    - .planning/phases/08-python-retrieval-service/08-19-SUMMARY.md
  modified:
    - .planning/phases/08-python-retrieval-service/08-CONTEXT.md

key-decisions:
  - "D-24: context-in-ts"
  - "D-35: stage-record-only"
  - "D-34: retrieve-only"

completed: 2026-12-04
---

# 08-19 Summary: stage-4 owner decisions

The stage-3 gate result and `08-STAGE-3-REPORT.md` were shown to the owner in the executor session first (shared with 08-17 Task 1), then the three decisions, each with a recommendation. The orchestrator's relay was not taken as the owner's answer.

Owner's words, typed in the executor session on 2026-12-04:

> 验收；approved: tools；context-in-ts、stage-record-only、retrieve-only

| Task | Decision | Option id | Date |
|---|---|---|---|
| 1 | Where the context stage lives (D-24) | `context-in-ts` | 2026-12-04 |
| 2 | How a Python fallback is marked (D-02, D-35) | `stage-record-only` | 2026-12-04 |
| 3 | Production endpoints (D-34) | `retrieve-only` | 2026-12-04 |

Consequences for later plans:
- Parent expansion, injection check and token-budget assembly stay in TS; the Python service returns ranked candidates only.
- A Python failure or timeout is recorded as a `python_runtime` stage record (`skipped` with a reason) that `statusRecords` excludes from the result-status derivation, like `semantic_cache` and `scope_gate`; a strict question with no answer still gets "information not available" after a fallback.
- Production gets `POST /v1/retrieve` only. `/v1/query/transform` and `HttpQueryLlm` are not built; the plans as written (08-20 onward) need no re-plan.

The decisions are also in `08-CONTEXT.md`, "Owner decision log".

Gates: none apply (planning records only; no code changed).

## Deviations
None.
