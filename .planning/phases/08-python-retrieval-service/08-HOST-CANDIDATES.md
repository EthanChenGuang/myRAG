# 08 Host candidates for the Python retrieval sidecar (D-22, D-30, D-37)

Read on 2026-12-04, after the owner's go-ahead (「approved: tools」, 2026-12-04). Only region strings and public vendor facts are recorded here. Vendor facts come from each vendor's own pages; anything those pages do not state is marked "unconfirmed". Monthly prices assume 730 h. The vendor page reads were done by a research sub-agent and passed to this file unchanged.

## Measured regions

| Deployment | Component | Region | How read |
|---|---|---|---|
| PROD (`myrag`) | Vercel functions | dub1 (Dublin, Ireland; AWS eu-west-1) | Vercel tool, latest production deployment `regions` |
| PROD | Supabase | eu-west-1 (Ireland) | Supabase tool, project list |
| medical (`rag-med`) | Vercel functions | dub1 | Vercel tool, latest deployment `regions` |
| medical | Supabase | eu-west-1 (Ireland) | The session's Supabase tool refused the read (permission denied; the project is not in the account the tool can see). The orchestrator relayed eu-west-1 from the Management API. The owner confirmed it in the executor session on 2026-12-04: 「确认：eu-west-1」 |

Both deployments are in eu-west-1 / dub1, so one sidecar in Ireland is next to both Vercel deployments and both Supabase projects. No cross-region hop is needed.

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

## Second pass: cheaper options (owner request, 2026-12-04)

Read on the vendors' own pages and price APIs on 2026-12-04 by a research sub-agent. Monthly figures assume 730 h; anything not on a vendor page is unconfirmed.

| Option | Region | Smallest 512 MB option, monthly | Always on? | Unit | Ops burden | Sources |
|---|---|---|---|---|---|---|
| AWS Lambda on demand + Function URL, pinged every 5 min | eu-west-1 | ≈ $0 inside the free tier (1M requests, 400k GB-s); free-tier terms for new credit-based accounts unconfirmed | No (scale to zero; concurrent requests still cold-start; SnapStart for Python 3.12+ costs extra) | zip or container | none; HTTPS URL | https://aws.amazon.com/lambda/pricing/ ; https://docs.aws.amazon.com/lambda/latest/dg/urls-configuration.html ; https://docs.aws.amazon.com/lambda/latest/dg/snapstart.html |
| AWS Lightsail instance, IPv6-only | eu-west-1 | $3.50 (512 MB, 2 vCPU, 20 GB) | Yes | VM | OS patching, TLS; IPv6 reachability from Vercel and to Supabase unconfirmed | https://aws.amazon.com/lightsail/pricing/ ; https://docs.aws.amazon.com/lightsail/latest/userguide/understanding-regions-and-availability-zones-in-amazon-lightsail.html |
| AWS EC2 t4g.nano, IPv6-only | eu-west-1 | $3.36 + EBS (unconfirmed) | Yes | VM | as above + VPC IPv6 setup | AWS EC2 price feed, EU (Ireland) |
| AWS Lightsail instance, public IPv4 | eu-west-1 | $5.00 | Yes | VM | OS patching, TLS | https://aws.amazon.com/lightsail/pricing/ |
| Azure Functions Flex, 1 always-ready instance | northeurope | ≈ $5.26 baseline + usage | Warm | code package (containers in preview) | rewrite into the Functions model | https://learn.microsoft.com/en-us/azure/azure-functions/flex-consumption-plan ; https://prices.azure.com/api/retail/prices |
| AWS EC2 t4g.nano, public IPv4 | eu-west-1 | $7.01 + EBS | Yes | VM | OS patching, TLS | https://aws.amazon.com/vpc/pricing/ |
| **AWS Lightsail container service, Nano** | eu-west-1 | **$7.00** (512 MB, 0.25 vCPU) | **Yes** | **container image** | **none**: managed HTTPS, env vars | https://aws.amazon.com/lightsail/pricing/ ; https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-container-services-deployments.html |
| Azure VM B1ls + IPv4 | northeurope | $7.81 + disk | Yes | VM | OS patching, TLS | Azure retail price API |
| Azure App Service B1 Linux | northeurope | $13.14 | Yes | container | none | Azure retail price API |

Ruled out: Azure App Service F1 (no Always On, 60 CPU minutes per day); Cloudflare Workers Python (no Irish region, placement only near eu-west-1; Pyodide runtime, httpx/Pydantic support unconfirmed).

Rejected, no Irish region on the vendor's page: Google Cloud (London, Belgium), Oracle OCI, Hetzner, DigitalOcean, Akamai/Linode, Vultr, Scaleway, Render, Northflank. OVHcloud has a Dublin marketing page, but no Dublin region in its Public Cloud list, so unconfirmed. Contabo, UpCloud and Clever Cloud could not be checked (pages blocked). Small Irish VPS hosts appear only in third-party listings.

Note: only AWS eu-west-1 is the same provider and region as Vercel dub1 and both Supabase projects. Azure North Europe is in Ireland but crosses providers, so the probe decides whether that matters.
