# 08 Host probe (plan 08-18)

## Task 1: owner approval (2026-12-04)

The owner typed in the executor session: 「探测：azure、aws、vercel, 有没有更便宜的托管服务？你再仔细调查一下。」

| Candidate | Decision | Cost stated before approval | Account / login |
|---|---|---|---|
| Azure Container Apps (northeurope) | probe | $0, within the monthly free grant | pending: owner to confirm the account and access |
| AWS Lambda (eu-west-1) | probe | about $0, on-demand within the free tier | pending |
| AWS ECS Fargate (eu-west-1) | probe | < $0.10 for a few hours | pending (same AWS account) |
| Vercel Python function (dub1), separate probe project | probe | $0 | the session's Vercel tool is connected to the owner's team; a new probe project only, `myrag` and `rag-med` untouched |
| Heroku Private Spaces (dublin) | not probed | price unconfirmed | n/a |

The owner also asked for a deeper search for cheaper hosts. That research is in progress, and its results will be added to `08-HOST-CANDIDATES.md`.

Revised on 2026-12-05. The owner asked to prefer free options during development and agreed (「同意。」) to probe three free items: AWS Lambda on demand with a Function URL (eu-west-1), Azure Container Apps scaled to zero (northeurope), and the Vercel probe project (dub1). Fargate and Lightsail are dropped from the probe. The owner also agreed (「同意连接我的电脑，你来执行。」) that AWS and Azure run from the owner's computer through Remote Control. The desktop app refused the WSL folder ("Folders on network locations can't be added"), so the owner runs `probe/aws.sh` and `probe/azure.sh` in WSL and pastes the output. The Azure CLI is not installed there. The owner skipped Azure on 2026-12-05 (「Azure跳过」): it is in Ireland but crosses providers, and Lambda already matches the in-region baseline.

## Task 2: measurements

Method: `scripts/rag/latency-probe.mjs` (nearest rank), GET on each Supabase project's REST root without any key (answers 401 and reads no data), n = 100 per row, sequential. Target URLs are held in the probe project's environment and are not recorded here.

### Candidate to Supabase

| Candidate | Region | Target | Reuse | n | p50 ms | p95 ms | Errors | Date |
|---|---|---|---|---|---|---|---|---|
| Vercel function (probe project) | dub1 | PROD Supabase (eu-west-1) | on | 100 | 9.25 | 24.62 | 0 | 2026-12-05 |
| Vercel function (probe project) | dub1 | PROD Supabase (eu-west-1) | off | 100 | 23.30 | 37.29 | 0 | 2026-12-05 |
| Vercel function (probe project) | dub1 | medical Supabase (eu-west-1) | on | 100 | 10.56 | 23.41 | 0 | 2026-12-05 |
| Vercel function (probe project) | dub1 | medical Supabase (eu-west-1) | off | 100 | 23.08 | 38.10 | 0 | 2026-12-05 |
| AWS Lambda on demand (512 MB), run 1 | eu-west-1 | PROD Supabase | on | 100 | 8.95 | 25.70 | 0 | 2026-12-05 |
| AWS Lambda on demand (512 MB), run 1 | eu-west-1 | PROD Supabase | off | 100 | 21.58 | 36.58 | 0 | 2026-12-05 |
| AWS Lambda on demand (512 MB), run 1 | eu-west-1 | medical Supabase | on | 100 | 9.93 | 21.81 | 0 | 2026-12-05 |
| AWS Lambda on demand (512 MB), run 1 | eu-west-1 | medical Supabase | off | 100 | 20.22 | 36.60 | 0 | 2026-12-05 |
| AWS Lambda on demand (512 MB), run 2 | eu-west-1 | PROD Supabase | on | 100 | 7.19 | 19.52 | 0 | 2026-12-05 |
| AWS Lambda on demand (512 MB), run 2 | eu-west-1 | PROD Supabase | off | 100 | 18.61 | 38.46 | 0 | 2026-12-05 |
| AWS Lambda on demand (512 MB), run 2 | eu-west-1 | medical Supabase | on | 100 | 6.85 | 26.39 | 0 | 2026-12-05 |
| AWS Lambda on demand (512 MB), run 2 | eu-west-1 | medical Supabase | off | 100 | 18.97 | 33.36 | 0 | 2026-12-05 |

The Vercel row is also the baseline for the app itself: the app's functions run in dub1, so this is the round trip TS retrieval pays today. A Vercel-hosted Python function would add no network hop between the app and the sidecar, apart from the function invocation itself.

### Finding: the Supabase REST root is answered at the edge (2026-12-06)

The unauthenticated `GET /rest/v1/` that answers 401 is served by Cloudflare's edge, not by the project in eu-west-1. The response carries `server: cloudflare`, `cf-ray: …-IAD` (seen from the US cloud container) and `sb-error-code: UNAUTHORIZED_MISSING_API_KEY`. So every "candidate to Supabase" row above measures the distance to the nearest Cloudflare POP, not to eu-west-1. That explains why Vercel dub1, Lambda eu-west-1 and Railway all show 7–10 ms p50. Research assumption A15 is therefore false. The rows stay for the record but cannot rank hosts.

Railway (owner-run, 2026-12-06; label set by the probe, not verified as the actual region) to the same edge target: PROD on 7.92/19.39 and 8.59/22.72, off 23.72/34.64 and 22.82/35.60; medical on 7.41/14.22 and 9.48/24.15, off 22.96/35.52 and 21.81/38.23 (p50/p95 ms, n = 100, 0 errors).

Replacement target: a TCP handshake to Supabase's eu-west-1 connection pooler (`aws-0-eu-west-1.pooler.supabase.com:6543`, an AWS ELB in eu-west-1). No bytes and no credential are sent. `probe/probe-core.cjs` accepts `tcp://host:port`. This measures pure network distance to eu-west-1; the edge-to-origin leg of the HTTPS RPC path is the same for every host.

### Vercel dub1 to candidate

Measured from the Vercel probe project (dub1) against the candidate's public `/health` (n = 100, sequential).

| Candidate | Region | Reuse | n | p50 ms | p95 ms | Errors | Date |
|---|---|---|---|---|---|---|---|
| AWS Lambda Function URL | eu-west-1 | on | 100 | 12.39 | 16.56 | 0 | 2026-12-05 |
| AWS Lambda Function URL | eu-west-1 | off | 100 | 18.36 | 21.51 | 0 | 2026-12-05 |

| Railway (`*.up.railway.app`, region unverified) | europe-west4-drams3a requested | on | 100 | 89.95 | 110.67 | 0 | 2026-12-06 |
| Railway (`*.up.railway.app`, region unverified) | europe-west4-drams3a requested | off | 100 | 116.70 | 128.56 | 0 | 2026-12-06 |
| AWS Lambda Function URL (re-run) | eu-west-1 | on | 100 | 13.48 | 19.85 | 0 | 2026-12-06 |
| AWS Lambda Function URL (re-run) | eu-west-1 | off | 100 | 18.52 | 26.51 | 0 | 2026-12-06 |

The two Railway rows above ran in **US East (Virginia)**: the owner's dashboard showed it on 2026-12-06. The `multiRegionConfig` in `railway.json` did not apply, because multi-region needs the Pro plan. The owner then switched the single region to EU West (Amsterdam). Re-measured on 2026-12-06, together with the TCP target:

| Target from Vercel dub1 | Reuse | n | p50 ms | p95 ms | Errors | Date |
|---|---|---|---|---|---|---|
| Supabase eu-west-1 pooler, TCP handshake | n/a | 100 | 2.24 | 2.95 | 0 | 2026-12-06 |
| Railway EU West (Amsterdam) | on | 100 | 31.44 | 44.34 | 0 | 2026-12-06 |
| Railway EU West (Amsterdam) | off | 100 | 70.72 | 79.35 | 0 | 2026-12-06 |
| AWS Lambda Function URL, eu-west-1 | on | 100 | 13.80 | 17.66 | 0 | 2026-12-06 |
| AWS Lambda Function URL, eu-west-1 | off | 100 | 18.63 | 22.56 | 0 | 2026-12-06 |

Candidate to Supabase eu-west-1 pooler, TCP handshake. Owner-run on 2026-12-06 after updating to the TCP script; n = 100, 0 errors:

| Candidate | Region | Run | p50 ms | p95 ms |
|---|---|---|---|---|
| Railway | EU West (Amsterdam) | 1 | 17.42 | 19.98 |
| Railway | EU West (Amsterdam) | 2 | 17.62 | 19.81 |
| AWS Lambda | eu-west-1 | 1 | 1.82 | 13.51 |
| AWS Lambda | eu-west-1 | 2 | 1.83 | 11.10 |
| Vercel function (baseline, TS today) | dub1 | 1 | 2.24 | 2.95 |

Summary: each database round trip costs about 17.5 ms from Railway Amsterdam and about 2 ms from Lambda eu-west-1. Each call from the app to the sidecar costs about 31 ms to Railway and about 14 ms to Lambda with reuse on (71 vs 19 ms with reuse off). A retrieval request makes one app-to-sidecar call plus several sequential database calls, so Railway adds about 15 ms per database call on top of about 17 ms per request.

An earlier TCP run (10:52Z) gave 2.14/3.01 ms to the pooler.

Railway responses from the cloud container carried `x-railway-edge: iad1`. Railway routes traffic through its own edge, so the Vercel-to-Railway path may not go straight to Amsterdam. The region the owner sees in the Railway dashboard is still to be recorded.

Cold starts: the function had been called a few minutes earlier, so these rows are warm. A cold start was not measured separately. On-demand Lambda scales to zero, so the first request after an idle period pays a start-up cost that these numbers do not show.

Function URL access: the owner's AWS CLI 2.24.20 did not support `--invoked-via-function-url`, so the URL answered 403 (`AccessDeniedException`: both `lambda:InvokeFunctionUrl` and `lambda:InvokeFunction` are required). After upgrading to 2.43.3 the owner added the permission, and `/health` answered 200. `probe/aws.sh` still adds this permission with a silent fallback; a deploy descriptor in stage 4 must fail loudly instead.

## Resources created and deleted

| Resource | Platform | Created | Deleted | Check |
|---|---|---|---|---|
| Lambda function `rag-latency-probe`, Function URL, IAM role `rag-latency-probe-lambda`, log group | AWS eu-west-1 | 2026-12-05 (owner, `probe/aws.sh up`) | 2026-12-06 (owner, `probe/aws.sh down`) | `functions left: 0`, `role left: no`; the old Function URL answers 403 |
| project `rag-latency-probe` (one service, public domain) | Railway | 2026-12-06 (owner, `probe/railway.sh up`) | 2026-12-06 (owner, dashboard; the CLI delete did not remove it) | the owner confirmed; the old domain answers 404 |
| project `rag-latency-probe` (Vercel Authentication on, dub1, env `PROBE_TARGETS` only), twice | Vercel, owner's team | 2026-12-05, again 2026-12-06 | the owner deleted both through the dashboard link | `get_project` answers 404 `not_found` (2026-12-06) |

No production project or Supabase setting was changed. No application secret or service key was used; Azure's one-time probe secret never existed (Azure skipped), and Railway's stayed on the owner's machine. Actual cost: Vercel $0 (included usage), Lambda $0 (free tier); Railway is billed by usage for about 20 minutes of a near-idle service, estimated well under $0.05.

## Task 3: owner's choice (D-22, D-30)

2026-12-06, typed in the executor session: 「选 lambda-eu-west-1」.

The sidecar host for the Python retrieval service in development is **AWS Lambda, on demand with a Function URL, region eu-west-1 (Ireland)**. Production may move to Lightsail container Nano in eu-west-1 (always on, $7/mo) by redeploying; no code depends on the host apart from the deploy descriptor. The Docling sidecar is not affected: it parses at ingest time and is latency-insensitive.

Consequence for stage 4: an on-demand Lambda scales to zero, so the first request after idle has a cold start. Stage 5 latency measurement must report cold and warm requests separately, or keep the function warm.
