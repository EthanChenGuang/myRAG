---
phase: 08-python-retrieval-service
plan: 31
status: complete
requirements: [PYR-05]
---

# 08-31 Summary

## Task 1: owner choice
- 2026-12-21, owner's words: "08-31 no-cost run". Approved cost ceiling: 0 USD. No eval run on the private real set was started.

## Task 2: ship check and report
- `rag_eval.ship_check` on 9 TS/Python pairs of the stage-4 spec reports (fixture, prechunked, 571 items each), target `recall_at_10`: every pair `FAIL`, exit 1, reason `not_real_population` (D-36). Results in `eval/golden/private/ship/` (git-ignored, not committed).
- `eval/reports/phase-08/stage-5/ship-check.md` written. `08-STAGE-5-REPORT.md` written, with the live latency of plan 08-30 (2026-12-25).

## Task 3: scope decision
- Option: `keep-optional-off`, 2026-12-25. Owner's words, given in the orchestrator session (session_01X342shLsAZx6PYph2vA7hc) and relayed to the executor: "按你的建议，选先关着，继续自主进行". They were not typed in the executor session.
- Meaning: the code and the parity job stay, the runtime stays off everywhere, the Lambda is torn down. No default changed.
- Done 2026-12-25: the owner deleted the five variables on `rag-fin`; with the owner's consent the orchestrator redeployed `c6ca5041` as `dpl_4WBTarNWuiksDVTq3GurycGuS3JV`, READY 13:02:39Z; then the owner ran the teardown (functions 0, repositories 0, roles 0 left, on the owner's output). The former URL answers 403.

## Production state (2026-12-25, final)
- `RAG_RETRIEVAL_RUNTIME` is unset (`ts`) on every deployment; `rag-fin` answers 200.
- No retrieval sidecar runs; the monthly cost is 0. The free 1 USD budget alert stays in the AWS account.
- To deploy again: `rag-sidecar/deploy/retrieval-service.md`, with new secrets.
