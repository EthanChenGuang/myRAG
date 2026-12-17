# Phase 8 (v6.0) domain map audit (ENV-08)

Read-only audit run on 2026-12-16 by plan v6-08-02. Nothing was changed on Vercel, Supabase or DNS. Vercel reads went through the Vercel connector (team `team_tHRDIP8AtALXIH4nKvMjUBwg`); only the keys `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE` were read. Supabase reads went through the Management API token account, keeping only `site_url` and `uri_allow_list` from `config/auth` (extracted with `jq` in the same command). The general production database (`ppvywaxrycaxrtrrditl`) received no request; the general site is audited on the Vercel side only.

## Vercel side and public address

| Site | Vercel project | Attached domains (verified) | Production branch | `NEXT_PUBLIC_SITE_URL` (Production) | Deployment mode (Production) | HTTP status | Read (UTC) |
|---|---|---|---|---|---|---|---|
| general | myrag | `myrag.laoxiang.app` (yes), `myrag-beige.vercel.app` (yes) | `prod-site-release` | `https://myrag.laoxiang.app` (encrypted type; Production only) | `multi-tenant` (encrypted type; Production only) | 200 | 2026-12-16T21:58Z |
| medical | rag-med | `rag-med.laoxiang.app` (yes), `myrag-medical-eval.vercel.app` (yes) | `medical-site-release` | `https://rag-med.laoxiang.app` | `multi-tenant` | 200 | 2026-12-16T21:58Z |
| legal | rag-leg | `rag-leg.laoxiang.app` (yes), `rag-leg.vercel.app` (yes) | `legal-site-release` | `https://rag-leg.laoxiang.app` | `multi-tenant` | 200 | 2026-12-16T21:58Z |
| finance | rag-fin | `rag-fin.laoxiang.app` (yes), `rag-fin.vercel.app` (yes), `rag-fin-eval.laoxiang.app` (yes, git branch `owner-test/11-11`, preview) | `finance-site-release` | `https://rag-fin.laoxiang.app` | `multi-tenant` | 200 | 2026-12-16T21:58Z |

The rows use the project names `| myrag |`, `| rag-med |`, `| rag-leg |`, `| rag-fin |` in the second column.

Production branch: the branch of the latest READY production deployment, equal to the project's `SITE_RELEASE_BRANCH` value in every project (general `prod-site-release` 2026-12-16T12:50Z sha `b8253eab`; medical 2026-12-14T14:37Z sha `c5650a2e`; legal 2026-12-15T09:09Z sha `451566a7`; finance 2026-12-14T14:42Z sha `c6ca5041`). The project's Git production-branch setting itself was not readable (the session's direct Vercel REST token has no access to the team scope; the connector's project read does not return it).

vercel read: 4 projects, 2026-12-16T21:58Z

## Supabase Auth URLs of the three domain projects

| Domain | Supabase project | Auth Site URL | Redirect URLs contain the subdomain | Read (UTC) |
|---|---|---|---|---|
| `rag-med.laoxiang.app` | `myrag-medical` (`fsgaeysipkukqoocgzbx`) | `https://rag-med.laoxiang.app` | yes (`https://rag-med.laoxiang.app/**`) | 2026-12-16T21:58:58Z |
| `rag-leg.laoxiang.app` | `myrag-legal` (`qxtrsysycjypvnamozzt`) | `https://rag-leg.laoxiang.app` | yes (`https://rag-leg.laoxiang.app/**`) | 2026-12-16T21:58:58Z |
| `rag-fin.laoxiang.app` | `myrag-finance` (`muqcvcufvtfwhmrhqdjc`) | `https://rag-fin.laoxiang.app` | yes (`https://rag-fin.laoxiang.app/**`) | 2026-12-16T21:58:58Z |

All three projects are `ACTIVE_HEALTHY` in `eu-west-1` (project list, 2026-12-16T21:58:50Z).

## Verdicts

domain map medical: follows
domain map legal: follows
domain map finance: follows

Each subdomain is attached to its domain's Vercel project and verified, answers 200, `NEXT_PUBLIC_SITE_URL` equals `https://<subdomain>`, the Auth Site URL equals it and the Redirect URLs contain it.

## Fix list

fix list: empty

## Observations (not differences; no fix required by ENV-08)

These do not change a verdict. They are offered to the owner in plan 08-06 as optional tidy-ups, answer `obs <n>: done | later | no`.

| # | Observation | Who, where |
|---|---|---|
| 1 | Each of the three Redirect URL lists also holds a wildcard for preview hosts of an older Vercel account scope (`https://*-<old account slug>.vercel.app/**`), not of the current team scope `chenguangregis-gmailcoms-projects`. It lets sign-in redirect to preview deployments of that older scope; previews of the current team are not covered by it. Removing it narrows the redirect list to the production domain (and, for finance, `rag-fin.vercel.app`). | owner: https://supabase.com/dashboard/project/fsgaeysipkukqoocgzbx/auth/url-configuration, https://supabase.com/dashboard/project/qxtrsysycjypvnamozzt/auth/url-configuration, https://supabase.com/dashboard/project/muqcvcufvtfwhmrhqdjc/auth/url-configuration |
| 2 | Finance has a second custom domain `rag-fin-eval.laoxiang.app` bound to the preview branch `owner-test/11-11` (answers 302, protected preview). Its project's Auth Redirect URLs do not contain it, so sign-in on it redirects to `rag-fin.laoxiang.app`. If the 11-11 owner test is over, the domain can be detached. | orchestrator or owner: https://vercel.com/chenguangregis-gmailcoms-projects/rag-fin/settings/domains |
| 3 | On `myrag` both keys are stored as type `encrypted` for Production only; on the three domain projects they are `plain` for Production and Preview. No behaviour difference (both are inlined at build); noted for the registry of plan 08-03. | none |

Any future change to a `NEXT_PUBLIC_*` value is made by the orchestrator under the standing rule of 2026-11-26 and needs a redeploy the owner approves, because it is inlined at build time and is also the host the link allow-list trusts. An Auth URL change is the owner's, at the page above. A change on medical waits for the end of the remaining v5.0 live checks on that deployment.

## Deployment modes

| Site | `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE` |
|---|---|
| general | `multi-tenant` |
| medical | `multi-tenant` |
| legal | `multi-tenant` |
| finance | `multi-tenant` |

All four sites run multi-tenant, so a multi-tenant `myrag-staging` covers the mode of every site; the research assumption that general is single-tenant (`08-RESEARCH.md` section 2) is not true, and no site-mode check is left uncovered by staging (the single-tenant path stays covered only by `ts-db` in CI).
