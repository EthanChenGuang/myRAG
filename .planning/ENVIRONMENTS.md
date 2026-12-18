# Environments

The one place that says which environment is which. The table below is generated from `scripts/ops/environments.json`, the registry that `scripts/ops/env-guard.mjs` reads; when the registry changes, regenerate the table so that both say the same.

## Environments

| Slug | Role | Supabase project | Organisation | Region | Vercel project | Release branch | Domain | Holds |
|---|---|---|---|---|---|---|---|---|
| `general` | production | `myRAG` (`ppvywaxrycaxrtrrditl`) | free | eu-west-1 | `myrag` | `prod-site-release` | `myrag.laoxiang.app` | real users and documents |
| `staging` | staging | `myrag-staging`, reference pending (plan 08-06) | free | eu-west-1 | `myrag-staging` | `staging-release` | pending (plan 08-06) | synthetic and test data only; no domain corpus, no real user data |
| `medical` | pre-launch | `myrag-medical` (`fsgaeysipkukqoocgzbx`) | pro | eu-west-1 | `rag-med` | `medical-site-release` | `rag-med.laoxiang.app` | the medical corpus and its test residue |
| `legal` | pre-launch | `myrag-legal` (`qxtrsysycjypvnamozzt`) | pro | eu-west-1 | `rag-leg` | `legal-site-release` | `rag-leg.laoxiang.app` | the legal corpus and its test residue |
| `finance` | pre-launch | `myrag-finance` (`muqcvcufvtfwhmrhqdjc`) | pro | eu-west-1 | `rag-fin` | `finance-site-release` | `rag-fin.laoxiang.app` | the finance corpus and its test residue |

All Supabase projects are in eu-west-1. `free` is the production account's Free organisation (general production and staging); `pro` is the Pro organisation that holds every domain project. Exactly one entry has the role `production`: general.

## Lifecycle of a domain

A domain starts in **pre-launch**: its project is created when its phase starts, and its corpus, golden set, arms and settings decisions are worked out there; test data is allowed. At **go-live** a new, clean production project is built from the setup file plus the ordered migrations of one trunk commit, and the corpus is ingested fresh under an owner-approved cap; nothing is copied from the pre-launch database except through the normal import commands. **After go-live** the pre-launch project serves as that domain's staging: domain changes (a new corpus batch, a rule or settings change) are verified there before production. Legal (`rag-leg` on `myrag-legal`) and finance (`rag-fin` on `myrag-finance`) follow this path. For medical (`rag-med` on `myrag-medical`), whether a separate clean production project is built at go-live is open, an owner decision that is pending; until then the present project is the medical customers' database and deployment.

## Domain map

| Subdomain | Points to now | Points to after go-live |
|---|---|---|
| `myrag.laoxiang.app` | `myrag` (general production) | unchanged |
| `rag-med.laoxiang.app` | `rag-med` | the medical production deployment: `rag-med` itself, or a separate clean project if the owner decides so |
| `rag-leg.laoxiang.app` | `rag-leg` | the legal production deployment |
| `rag-fin.laoxiang.app` | `rag-fin` | the finance production deployment |

The owner re-points a subdomain as a step of `.planning/GO-LIVE-RUNBOOK.md`: the subdomain is attached to the production Vercel project and removed from the pre-launch one, which keeps its `*.vercel.app` address and serves as the domain's staging. The deployment that holds a subdomain uses it everywhere: `NEXT_PUBLIC_SITE_URL` of that Vercel project, and the Supabase Auth Site URL and Redirect URLs of its database. `NEXT_PUBLIC_SITE_URL` is also the host the link allow-list trusts, so a change of it is recorded with the deployment's switch values. Staging has no public subdomain until plan 08-06 records one.

## How a release moves

1. A commit lands on `main` through a merge train.
2. The candidate commit is fast-forwarded onto `staging-release` and deployed by `myrag-staging`, where the code-level checks run; plan 08-07 records the first such release.
3. The verified commit is merged into a site's release branch (`prod-site-release`, `medical-site-release`, `legal-site-release`, `finance-site-release`), which that site's Vercel project deploys.

The owner approves each production deploy, one site at a time. The release gate and the nightly workflow are parked by the owner and reopen only on the owner's own word; they are not part of this path.

## Isolation rules

- Staging work runs only in a cloud environment used for staging alone. It holds two credentials and no other Supabase credential: a personal access token scoped to `myrag-staging` as the network secret for `api.supabase.com`, and the staging `service_role` key as the network secret for the staging project's own host. No connector of the production account, no Pro-organisation token.
- `node scripts/ops/isolation-test.mjs --env staging --out <file>` shows that those credentials reach staging and are refused for general production; its record holds status codes only.
- Every operation on a non-production Supabase project runs `node scripts/ops/env-guard.mjs assert --env <slug> --ref <ref> --op <word> --log <file>` first; it exits 3 on the production reference, an unknown environment, a pending reference or a mismatch, and logs one line per call.
- General production (`ppvywaxrycaxrtrrditl`) is written only with the owner's word in the executing session.
- No session reads or uses the service-role key variable of the app's environment; keys are entered by the owner in secure forms or settings pages, never in chat or a file.

## Transition

The v5.0 owner live checks and red-team plan 07-42 stay on the medical deployment (`rag-med` on `myrag-medical`) until `myrag-staging` exists, because medical is not live yet. From the first release after that, code-level checks (deployment smoke, owner live checks, red-team runs, migrations ahead of production) run on `myrag-staging`, and the medical and legal projects are used only for their own domain's work.

## Related

- `.planning/GO-LIVE-RUNBOOK.md`: the per-domain go-live checklist (plan 08-04)
- `.planning/ENVIRONMENT-COSTS.md`: prices, Free-plan limits and creation order (plan 08-05)
- `.claude/rules/supabase-access.md`: how each Supabase project is reached
- `scripts/ops/environments.json`: the registry this file is generated from
