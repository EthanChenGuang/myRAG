# 08 Host candidates for the Python retrieval sidecar (D-22, D-30, D-37)

Read on 2026-12-04, after the owner's go-ahead (「approved: tools」, 2026-12-04). Only region strings and public vendor facts are recorded here. Vendor facts come from each vendor's own pages; anything those pages do not state is marked "unconfirmed". Monthly prices assume 730 h. The vendor page reads were done by a research sub-agent and passed to this file unchanged.

## Measured regions

| Deployment | Component | Region | How read |
|---|---|---|---|
| PROD (`myrag`) | Vercel functions | dub1 (Dublin, Ireland; AWS eu-west-1) | Vercel tool, latest production deployment `regions` |
| PROD | Supabase | eu-west-1 (Ireland) | Supabase tool, project list |
| medical (`rag-med`) | Vercel functions | dub1 | Vercel tool, latest deployment `regions` |
| medical | Supabase | **not read (pending)** | The Supabase tool answered "You do not have permission to perform this action". The project is not in the account the session's tool can see. Nothing was tried after that refusal; the owner reads Project Settings → General and types the region. |

What it means if the medical project is not in eu-west-1: one sidecar in Ireland would be close to both Vercel deployments, but the medical deployment would pay a cross-region round trip to its Supabase on every retrieval RPC. The options would be a second sidecar in the medical project's region, or accepting that hop (the 08-18 probe measures it). Nothing is decided until the region is known.

## Candidates

| Platform | Region | Ireland/Dublin? | Smallest always-on option, monthly | Free option | Cold start | Deploy unit | Account / billing | Sources (read 2026-12-04) |
|---|---|---|---|---|---|---|---|---|
| AWS ECS Fargate (plain service with public IP) | eu-west-1 | Yes | 0.25 vCPU / 0.5 GB: x86 $9.01, ARM $7.21; public IPv4 $3.65; total ≈ $12.66 x86 / $10.86 ARM | No Fargate-specific free tier; new AWS accounts get $100 (up to $200) in credits for up to 6 months | No scale to zero; minimum task count set by the user | Container image | AWS account; FAQ: "A payment method isn't required to sign up for most new customers" | https://aws.amazon.com/fargate/pricing/ ; https://aws.amazon.com/free/ ; https://aws.amazon.com/free/free-tier-faqs/ ; AWS Price List API eu-west-1 (AmazonECS, AmazonVPC) |
| AWS ECS Express Mode (Fargate + ALB) | eu-west-1 | Yes | Fargate task as above + ALB $18.40 (+ $0.008/LCU-h) | As above | As above | Container image | AWS account | https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-overview.html ; AWS Price List API eu-west-1 (AWSELB) |
| AWS Lambda | eu-west-1 ("Europe (Ireland)") | Yes | Provisioned concurrency 1 at 512 MB: x86 $6.10, ARM $4.88, plus run-time charges | 1M requests and 400,000 GB-s/month (not for provisioned concurrency) | Unconfirmed on the pages read | Zip (250 MB unzipped); container image support unconfirmed on the pages read | AWS account | https://docs.aws.amazon.com/general/latest/gr/lambda-service.html ; https://aws.amazon.com/lambda/pricing/ |
| Azure Container Apps (Consumption) | northeurope ("North Europe", physical location Ireland; city not stated) | Yes (Ireland) | 0.25 vCPU / 0.5 GiB, 1 minimum replica at the idle rate: $5.91 before the free grant, ≈ $4.29 after (assumes the grant covers idle seconds); fully active ≈ $19.71 | Per subscription each month: 180,000 vCPU-s, 360,000 GiB-s, 2M requests | Can scale to zero; with min replicas, idle billing below the stated thresholds | Container image (linux/amd64) | Card and phone number for identity verification | https://azure.microsoft.com/en-us/pricing/details/container-apps/ ; https://learn.microsoft.com/en-us/azure/container-apps/billing ; https://learn.microsoft.com/en-us/azure/reliability/regions-list ; https://azure.microsoft.com/en-us/pricing/purchase-options/azure-account |
| Vercel Python Function (Fluid compute) | dub1 ("Dublin, Ireland", eu-west-1) | Yes | Not always-on (request-driven; instance paused after requests). Pro in dub1: Active CPU $0.168/h, memory $0.0139/GB-h (≈ $5.07 for 0.5 GB × 730 h); Pro $20/seat with $20 credit | Hobby: personal or non-commercial use only | Production functions pre-warmed; paused after requests complete | Function (ASGI app, Python 3.12–3.14, 500 MB bundle); Container Runtime is Beta | Pro needs a card | https://vercel.com/docs/regions ; https://vercel.com/docs/functions/usage-and-pricing ; https://vercel.com/docs/pricing/regional-pricing/dub1 ; https://vercel.com/docs/functions/runtimes/python ; https://vercel.com/docs/plans/hobby |
| Heroku Private Spaces | `dublin` ("Dublin, Ireland") | Yes | Price unconfirmed (not on the pricing page) | None | Always on | Buildpacks; container deploys unconfirmed | Verified account with a payment method | https://devcenter.heroku.com/articles/regions ; https://www.heroku.com/pricing |

Dropped by the D-30 rule (Irish region not confirmed on the vendor page, or not available):
- **AWS App Runner:** eu-west-1 is a supported region, but the vendor page says App Runner is **closed to new customers** and recommends ECS Express Mode (https://docs.aws.amazon.com/apprunner/latest/dg/apprunner-availability-change.html).
- **Heroku Common Runtime `eu`:** the regions page says only "Europe". City and AWS region are unconfirmed (https://devcenter.heroku.com/articles/regions). Heroku also moved to "a sustaining engineering model" on 2026-02-06 (https://www.heroku.com/blog/an-update-on-heroku/).

## Rejected (D-37: no Irish region)

| Platform | Nearest region | Source (read 2026-12-04) |
|---|---|---|
| Fly.io | lhr (London) | https://fly.io/docs/reference/regions/ |
| Koyeb | Paris (PAR) or Frankfurt (FRA) | https://www.koyeb.com/docs/reference/regions |
| Railway | EU West, Amsterdam | https://docs.railway.com/reference/deployment-regions |

## Notes for 08-18
- The probe (`scripts/rag/latency-probe-server.mjs`) needs an always-on or warm process. On Vercel and Lambda the first request can include warm-up time, so record it separately.
- Cheapest Irish always-on options on the vendor pages: Azure Container Apps with 1 minimum replica (≈ $4–6/mo, inside the free grant for a short probe), Lambda with provisioned concurrency (≈ $5–6/mo), Fargate (≈ $11–13/mo). A probe lasting a few hours on any of them costs well under $1, but every option needs an account; Azure and Heroku need a card on file.
