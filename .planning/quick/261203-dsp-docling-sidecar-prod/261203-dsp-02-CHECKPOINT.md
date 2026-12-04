# 261203-dsp-02 checkpoint: Railway host created, waiting on GitHub access and the secret (2026-12-04)

Owner approved the Railway API writes directly in the executor session (「你用这个权限来做上面的事情」) and set the budget: at most 20 USD a month, with idle (App Sleeping) to keep cost down. No secret was generated, read or stored by the agent. Vercel untouched.

## Done by API

| Item | Value |
|---|---|
| Workspace | Hobby plan |
| Usage limits | email alert **15 USD**, hard limit **19 USD** (owner ceiling 20 USD/month) |
| Project | `rag-sidecar` (id f7492227-fd64-422d-a24f-a689ba12ff22), environment `production` |
| Service | `docling-sidecar` (id 6e873bd0-a1ee-4af3-a059-a179bed4af32) |
| Root Directory | `rag-sidecar` |
| Dockerfile | `Dockerfile.railway` (set on the service) |
| Watch paths | `/rag-sidecar/**` |
| Healthcheck | `/ready`, timeout 300 s |
| Restart | ON_FAILURE, 10 retries |
| Region / replicas | `europe-west4-drams3a` (EU West, Amsterdam), 1 replica requested (the API reads it back as null until the first deploy; check after deploy) |
| Resources | limits 4 GB RAM / 2 vCPU |
| App Sleeping | **on** (owner budget decision, replaces the plan's always-on) |
| Variables | `PORT=8000` (plain); no secret, no REDIS_URL, no worker or Supabase variables |
| Domain | `https://docling-sidecar-production.up.railway.app` -> port 8000 |

Deviations from the plan:
- The Railway config file path `/rag-sidecar/railway.json` is refused by the API ("Config as Code is deprecated"). The same settings are set directly on the service. `railway.json` stays in the repo and the service no longer relies on it.
- Sleeping on instead of always-on. Effect: after about 10 minutes without traffic the container sleeps and costs almost nothing. The first parse after sleeping waits for start-up and model load. The app's `parse_pending` and resume loop covers that, though the first upload is slower. A parse job held in memory during a sleep is lost, and the app resubmits it once. Always-on at about 2 GB idle would cost about 20 USD/month for RAM alone, which exceeds the ceiling.
- Usage limits 15/19 instead of 25/30 (owner ceiling).

## Blocked: GitHub access

`serviceConnect` (repo EthanChenGuang/myRAG, branch main) answers "User does not have access to the repo": the Railway GitHub app is not installed on the repo yet.

## Owner steps left

1. **GitHub app:** open https://github.com/apps/railway-app/installations/new (or Railway -> Account Settings -> Integrations -> GitHub), install it on account EthanChenGuang, "Only select repositories" -> `myRAG`.
2. **Secret:** run `openssl rand -hex 32` locally and save the output in your password manager as "rag-sidecar MED". Then go to https://railway.com/project/f7492227-fd64-422d-a24f-a689ba12ff22 -> service `docling-sidecar` -> Variables -> New Variable `RAG_SIDECAR_SECRET_MED` = that value -> menu -> **Seal**. Never paste it into chat or git.
3. Tell Claude "GitHub 已授权、密钥已加". Claude then connects the repo (branch main), which starts the first build, and checks the build log (Dockerfile.railway steps, Docling/torch, `docling-tools models download`), `/health`, `/ready`, the 401 checks, the region, the replica count, the variable names, build time and memory.

Without step 2 the first deploy builds but fails its `/ready` healthcheck (503 "sidecar secret not configured"). That is expected.

## Later (D2, owner only)

Vercel rag-med Production: `RAG_SIDECAR_URL=https://docling-sidecar-production.up.railway.app` and `RAG_SIDECAR_SECRET` (Sensitive, same value as MED), then redeploy.

## Cost estimate with sleeping

While awake: about 2 GB idle RAM (about 0.0139 USD/h) plus CPU during parses. With low traffic (a few hours awake a day), expect about 5-10 USD/month on top of the Hobby plan's included 5 USD. The hard limit of 19 USD stops the service before 20. If the hard limit is hit, the service goes offline: medical goes back to no parser, production to LlamaParse only.
