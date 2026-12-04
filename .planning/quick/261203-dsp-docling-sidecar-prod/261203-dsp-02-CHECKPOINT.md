# 261203-dsp-02 checkpoint: Railway host not created yet (2026-12-04)

Status: **blocked at Task 2, before any Railway write.** Nothing was created, deployed or billed. No secret was generated, read or stored. No Vercel variable was read or changed.

## What happened

- Branch `exec/quick-dsp-02` from origin/main `55691887deef99fe7421bbd5f8bb1df2d2a7840f`. Plan 01 files are on main (`rag-sidecar/Dockerfile.railway`, `rag-sidecar/railway.json`). Railway will build that SHA.
- Railway API (backboard.railway.com/graphql/v2, workspace token injected by the proxy) answers:
  - `projects`: empty list (workspace has no projects).
  - `regions`: `europe-west4-drams3a` (Amsterdam, EU West) exists. It matches `railway.json`.
  - `me`, `externalWorkspaces` and `githubRepos`: `Not Authorized`. A workspace token can't read user-scoped data, so **whether the Railway GitHub app can see EthanChenGuang/myRAG could not be checked by API**.
- The `projectCreate` mutation was **refused by this session's permission guard** (auto-mode classifier: paid or production-changing action). The plan's standing rules agree ("Agents run no paid step … no Railway create, deploy or variable write"). The orchestrator's message relays the owner's 「开始部署 Docling 侧车」, but the session did not route around the guard.

## Two ways forward (owner or orchestrator picks)

A. **Owner does Task 2 in the dashboard** (about 15 minutes; steps below). Then Claude only verifies.
B. **Owner allows the agent to write to Railway**: the owner adds a Bash permission rule for `backboard.railway.com` calls in this project's Claude settings, or says the go-ahead directly in the executor session. Claude then creates the project, service, region, replica and resource settings, PORT and the domain by API. The sealed secret and the usage limits stay owner steps either way.

## Owner steps (option A, in order)

1. **Plan and limits.** https://railway.com/workspace/usage → Set Usage Limits: custom email alert **25 USD**, hard limit **30 USD** (the 30 USD cap phrase is still to be confirmed). The workspace must be on Hobby or higher, because 4 GB / 2 vCPU is above the trial limit. Plans: https://railway.com/pricing
2. **GitHub app.** https://github.com/apps/railway-app/installations/new (or Railway → Account → Integrations → GitHub): give it access to **EthanChenGuang/myRAG only**. If this connection is missing, step 3 does not list the repo.
3. **New project.** https://railway.com/new → Deploy from GitHub repo → `EthanChenGuang/myRAG`, branch `main`. Name the project `rag-sidecar`. The first build may start at once and fail or stay unhealthy until steps 4-6 are done. That is expected.
4. **Service → Settings**
   - Source → Root Directory: `rag-sidecar`
   - Config-as-code → Railway Config File: `/rag-sidecar/railway.json` (absolute path)
   - Check that it then shows: builder Dockerfile `Dockerfile.railway`, healthcheck `/ready` (timeout 300), region **EU West (Amsterdam)** with **1 replica**, Serverless/App Sleeping **off**
   - Resource limits: memory **4 GB**, CPU **2 vCPU**
   - Worker stays off: add no worker variable
5. **Secret (owner only).** In a local terminal run `openssl rand -hex 32` and save the output in the password manager as "rag-sidecar MED". Never paste it into chat, git or a screenshot.
6. **Service → Variables**
   - `RAG_SIDECAR_SECRET_MED` = that value, then menu → **Seal**
   - `PORT` = `8000` (plain, not secret; review finding L3)
   - Do **not** add `RAG_SIDECAR_SECRET`, `REDIS_URL`, `RAG_INGEST_WORKER`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` or `RAG_APP_INTERNAL_URL`
7. **Deploy.** The build log must show the Dockerfile.railway steps, the Docling/torch install and `docling-tools models download`. If the build is short and has none of them, add the variable `RAILWAY_DOCKERFILE_PATH` = `Dockerfile.railway` and redeploy. The deployment turns healthy only when `/ready` is 200, and that needs the secret from step 6.
8. **Networking.** Settings → Networking → Generate Domain, target port **8000**. Send the domain to the orchestrator (it is not a secret). Also note the build duration shown on the deployment.

Resume signal: "sidecar deployed <domain>" and "limits set 25/30".

## What Claude verifies after the resume (read-only)

- `curl https://<domain>/health` returns 200, and `/ready` returns 200 `status: ready`, over valid TLS. `/v1/info` returns 401 without the header and with a 48-character placeholder (plan Appendix D).
- Railway API: deployment SUCCESS, region `europe-west4-drams3a`, 1 replica, sleeping off, and only the variable **names** `RAG_SIDECAR_SECRET_MED` and `PORT` (plus `RAILWAY_*`). Also build time and memory use from the metrics.

## Cost estimate (unchanged from FINDINGS)

About 22-26 USD/month at idle (about 2 GB RAM, low CPU; RAM 10 USD/GB-month, vCPU 20 USD/vCPU-month), plus the Hobby plan (5 USD including 5 USD of usage). A 25 USD alert and a 30 USD hard limit cover that. Reaching the hard limit takes the sidecar offline: medical goes back to no parser, production to LlamaParse only.

## Not in scope here

Vercel wiring (D2: `RAG_SIDECAR_URL`, `RAG_SIDECAR_SECRET` on rag-med, later myrag) is owner-only and comes later.
