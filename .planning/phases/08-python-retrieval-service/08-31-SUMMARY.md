---
phase: 08-python-retrieval-service
plan: 31
status: in_progress
requirements: [PYR-05]
---

# 08-31 Summary (in progress)

## Task 1: owner choice
- 2026-12-21, owner's words: "08-31 no-cost run". Approved cost ceiling: 0 USD. No eval run on the private real set was started.

## Task 2: ship check and report
- `rag_eval.ship_check` on 9 TS/Python pairs of the stage-4 spec reports (fixture, prechunked, 571 items each), target `recall_at_10`: every pair `FAIL`, exit 1, reason `not_real_population` (D-36). Results in `eval/golden/private/ship/` (git-ignored, not committed).
- `eval/reports/phase-08/stage-5/ship-check.md` written. `08-STAGE-5-REPORT.md` written, with the live latency of plan 08-30 (2026-12-25).

## Task 3: scope decision
- Open. Recommendation: `keep-optional-off` and tear the Lambda down. No default changed.

## Production state (2026-12-25)
- `rag-fin`: `RAG_RETRIEVAL_RUNTIME=python` and `RAG_RETRIEVAL_LOG=ids` still set after the measurement; the switch back to `ts` is requested and waits for the owner's consent.
- Every other deployment: `ts` (unset). The Lambda is running.
