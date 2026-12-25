---
phase: 08-python-retrieval-service
plan: 29
status: complete
requirements: [PYR-05]
---

# 08-29 Summary

## Task 1: runbook
Done on main (`69c66040`, `68c8a271`).

## Task 2: deploy and host secrets (done, 2026-12-24)
- Approval 2026-12-14, ceiling 1 USD a month. The owner ran the deploy and entered the secrets on their own machine; no secret value reached the session, the repository or a log.
- URL host `fown7xs7rhluhobhg3caotutmy0yogsx.lambda-url.eu-west-1.on.aws`, region eu-west-1, 1024 MB, image tag `149f3c45bfee`, adapter digest `sha256:46d6625e68cbbdd2efab4a20245977664513f13ffef47915b000d431adcea0b4`.
- Checks: `/health` 200; `/ready` 200 `ready`; `POST /v1/retrieve` without the secret 401; plain HTTP: no answer within 15 s from the session's network, never a 200.
- Variables: the owner's script piped them to the AWS CLI on stdin, in place of the console form; the four variables of the runbook.
- Reserved concurrency was not set: the account's concurrency limit is too low to reserve 5.
- 1 USD budget with alerts at 50% actual and 100% forecast: created by the same script, on the owner's report (`ALL DONE`).
- Start-up after idle, seen from the session: `/health` took 7.0 s on the first call after deploy and 4.0 s later, 0.7 s warm. Plan 08-30 needs warm-up calls before each window.
- Contract check: `rag-fin` production runs `c6ca5041`, older than the image. Capability version is 1 on both sides and the retrieve contract differs only by one optional request field, so the two are compatible.

## Task 3: Vercel variables on rag-fin (done, 2026-12-24)
- `RAG_RETRIEVAL_RUNTIME` stays unset (`ts`).
- 2026-12-24: the owner saved `RAG_SIDECAR_SECRET` and `RAG_RETRIEVE_TOKEN_SECRET` (production, sensitive).
- The orchestrator added `RAG_SIDECAR_URL` and `RAG_RETRIEVAL_LOG=ids` (plan 08-30) and, with the owner's consent, redeployed `c6ca5041`: `dpl_5v2DVfjGpjaZBfiw1X8uaocbiiUF`, READY 2026-12-24T20:29:41Z.
- App check: the 36 chat rows of the TS window carry no `python_runtime` stage.
