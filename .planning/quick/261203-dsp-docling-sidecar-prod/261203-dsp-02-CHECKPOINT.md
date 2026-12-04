# 261203-dsp-02 checkpoint: Railway sidecar deployed and verified (2026-12-04)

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

## GitHub link and secret (resolved)

- `serviceConnect` first failed ("User does not have access to the repo"). The workspace token has no user scope, and the owner's Railway login was Google-only with no GitHub account linked. The owner saved a personal Railway account token for backboard.railway.com (secure form), installed the Railway GitHub app on myRAG and linked GitHub `EthanChenGuang` to the Railway account. After that `serviceConnect` (EthanChenGuang/myRAG, branch main) succeeded.
- The owner added `RAG_SIDECAR_SECRET_MED` in the dashboard (staged). Claude committed the staged change (`environmentPatchCommitStaged`) without reading the value; only names were listed.

## Deployment result (Task 2 verification)

| Check | Result |
|---|---|
| Deployment | 94c65912-fc5a-4d3b-aa55-2bf22d296800, **SUCCESS**, commit 55691887 (main) |
| Build | builder DOCKERFILE, `rag-sidecar/Dockerfile.railway`; log shows torch 2.15.0+cpu, `docling-tools models download` -> "Models downloaded into: /opt/docling-models" |
| Build time | about 33 min (15:14 -> 15:47 UTC); the model download step alone took about 30 min. Later rebuilds that change `rag-sidecar/**` may take as long if the layer cache misses |
| Region / replicas | `europe-west4-drams3a` (EU West, Amsterdam), 1 replica |
| Limits | 2 vCPU, 4 GB (limitOverride) |
| Sleeping | on |
| Variables (names) | `PORT`, `RAG_SIDECAR_SECRET_MED` (+ `RAILWAY_*`); none of the forbidden names |
| `GET /health` | 200 (valid TLS) |
| `GET /ready` | 200 `{"status":"ready","reason":null}`, which proves the MED secret is loaded |
| `GET /v1/info` without header | 401 unauthorized |
| `GET /v1/info` with a 48-char placeholder | 401 unauthorized |
| Memory after start (idle) | 0.12 GB; CPU 0.025 vCPU. Docling models load on the first parse, so the peak is measured in Task 4 |
| Startup log | one warning: `[RAG Security] injection detector config unavailable`. Prompt Guard is off and its config is not shipped in the sidecar image, so the warning is harmless |

## Later (D2, owner only)

Vercel rag-med Production: `RAG_SIDECAR_URL=https://docling-sidecar-production.up.railway.app` and `RAG_SIDECAR_SECRET` (Sensitive, same value as MED), then redeploy.

## Cost estimate with sleeping

Measured idle after start: 0.12 GB RAM (models load lazily on the first parse, then about 2 GB while awake, about 0.0139 USD/h) plus CPU during parses. With low traffic (a few hours awake a day), expect about 5-10 USD/month on top of the Hobby plan's included 5 USD. The hard limit of 19 USD stops the service before 20. If the hard limit is hit, the service goes offline: medical goes back to no parser, production to LlamaParse only.
