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

Revised on 2026-12-05. The owner asked to prefer free options during development and agreed (「同意。」) to probe three free items: AWS Lambda on demand with a Function URL (eu-west-1), Azure Container Apps scaled to zero (northeurope), and the Vercel probe project (dub1). Fargate and Lightsail are dropped from the probe. The owner also agreed (「同意连接我的电脑，你来执行。」) that AWS and Azure run from the owner's computer through Remote Control. That is pending: no folder was shared yet.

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

### Vercel dub1 to candidate

Pending: AWS and Azure are not deployed yet. The probe project stays up for this direction and is deleted afterwards.

## Resources created

| Resource | Platform | Created | Deleted |
|---|---|---|---|
| Lambda function `rag-latency-probe`, its Function URL, IAM role `rag-latency-probe-lambda`, log group (run by the owner with `probe/aws.sh`) | AWS eu-west-1 | 2026-12-05 | pending |
| project `rag-latency-probe` (Vercel Authentication on all deployments, dub1, one env var holding the two REST root URLs, no key) | Vercel, owner's team | 2026-12-05 | pending (kept for the reverse direction) |

Cost so far: $0. One function run of about 40 s fits inside the plan's included usage.
