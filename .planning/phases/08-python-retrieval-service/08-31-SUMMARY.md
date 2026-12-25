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
- Option: `keep-optional-off`, 2026-12-25. Owner's words, given in the orchestrator session (session_01X342shLsAZx6PYph2vA7hc) and relayed to the executor: "按你的建议，选先关着，继续自主进行". They were not typed in the executor session.
- Meaning: the code and the parity job stay, the runtime stays off everywhere, the Lambda is torn down. No default changed.
- Open: the owner deletes the five variables on `rag-fin`, `rag-fin` is redeployed with the owner's consent, then the owner runs the teardown.

## Production state (2026-12-25)
- `rag-fin`: `RAG_RETRIEVAL_RUNTIME=ts`, `RAG_RETRIEVAL_LOG=off` since 10:44:17Z; the three sidecar variables are still set.
- Every other deployment: `ts` (unset).
- The Lambda is deployed and receives no chat traffic. While the sidecar URL stays set, a document uploaded on `rag-fin` is still sent to it before the parser falls back.
