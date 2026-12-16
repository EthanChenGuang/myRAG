# 08-29 handoff (paused at the Task 2 owner checkpoint)

Written 2026-12-15 for the move to another Claude account. Branch `exec/08-29`; no SUMMARY yet, because Tasks 2 and 3 are open.

## State
- Task 1 (auto) is done and pushed: `rag-sidecar/deploy/retrieval-service.md` (runbook), `retrieval-service.env.example` (names and `replace-me` only), `lambda.Dockerfile` (slim `runtime` image plus the AWS Lambda Web Adapter 0.9.1).
- Task 2 checkpoint: owner approved on 2026-12-14. The cost ceiling is $1 a month for the service (Lambda, Function URL, ECR, CloudWatch Logs), recorded on the runbook's Cost line.
- Nothing is deployed. No AWS resource, host secret or Vercel variable exists or was changed. Spend is $0. `RAG_RETRIEVAL_RUNTIME` is `ts` everywhere.

## Owner's AWS steps (runbook: `rag-sidecar/deploy/retrieval-service.md`)
1. Sign in to AWS (CLI v2.43 or later), then run the runbook's **Build** and **Deploy** sections from the repository root: ECR repo `myrag-retrieval`, IAM role `myrag-retrieval-lambda`, function `myrag-retrieval` (eu-west-1, x86_64, 1024 MB, 30 s), and the Function URL with auth NONE. Record the adapter image digest.
2. In the Lambda console (the direct link is in the runbook's **Variables** section), enter `RAG_SIDECAR_SECRET`, `RAG_RETRIEVE_TOKEN_SECRET`, `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Never paste a secret into a chat.
3. In the Billing console, create an AWS Budgets cost budget of $1 a month, alerting at 50% of actual spend and 100% of forecast.
4. Reply "done". The session then runs the runbook's **Checks**: `/health` 200, unauthenticated `POST /v1/retrieve` 401, plain HTTP refused or redirected, `/ready` ready. It records the URL host, region, status codes and adapter digest, and no secret.

## Task 3 needs separate approval
Setting `RAG_SIDECAR_URL`, `RAG_SIDECAR_SECRET` and `RAG_RETRIEVE_TOKEN_SECRET` on one Vercel project (team `team_tHRDIP8AtALXIH4nKvMjUBwg`) is its own blocking checkpoint. Cost is $0. Rollback is to remove the three variables and redeploy. `RAG_RETRIEVAL_RUNTIME` stays `ts`. The checkpoint text lists the sidecar clients that become "configured". Three of them have no switch (the Docling parser and invoice extraction under the unified ingest pipeline, and ingest wake under async ingest), so keep the measurement project on `RAG_INGEST_PIPELINE=legacy`.

## Next step
Wait for the owner's "done" on Task 2. Then run the Checks, ask for the Task 3 approval, verify the app side (no `[RAG Config]` runtime warning, no `python_runtime` stage in a chat trace), and write `08-29-SUMMARY.md`. Plan 08-30 (measurement window) follows.
