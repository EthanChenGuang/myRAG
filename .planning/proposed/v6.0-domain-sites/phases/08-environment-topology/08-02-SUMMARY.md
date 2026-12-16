---
phase: 08-environment-topology
plan: 02
id: v6-08-02
requirements: [ENV-08]
status: complete
---

# v6-08-02 SUMMARY: domain map audit

Read-only audit of the domain map. Output: `08-DOMAIN-MAP-AUDIT.md`.

## Result

- domain map medical: follows
- domain map legal: follows
- domain map finance: follows
- fix list: empty
- Deployment mode of all four sites (general included): `multi-tenant`. The research assumption "general is single-tenant" is false; a multi-tenant staging covers every site's mode.
- Optional observations for the owner (no verdict impact): (1) each domain project's Auth Redirect URLs keep a wildcard for preview hosts of an older Vercel account scope; (2) finance has an extra preview domain `rag-fin-eval.laoxiang.app` on branch `owner-test/11-11`, not in its Redirect URLs; (3) on `myrag` the two keys are type `encrypted`, Production only.

## Commits

- dcaa6155f docs(v6-08-02): domain map audit (tasks 1 and 2)
- this SUMMARY and the progress file

## Operations (outside calls, all reads)

| Time (UTC) | Target | Operation |
|---|---|---|
| 2026-12-16T21:5xZ | Vercel myrag, rag-med, rag-leg, rag-fin | list project domains |
| 2026-12-16T21:5xZ | Vercel rag-fin | get project; list env (metadata, no decrypt) |
| 2026-12-16T21:57Z | api.vercel.com (direct REST) | get project, list env: refused 403 (token has no team scope); nothing read |
| 2026-12-16T21:5xZ | Vercel rag-med, rag-leg, myrag | list env (metadata, no decrypt; via a read-only sub-agent), list latest production deployment |
| 2026-12-16T21:58Z | Vercel myrag | get env `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE` (the two allowed keys; type encrypted) |
| 2026-12-16T21:58Z | https://{myrag,rag-med,rag-leg,rag-fin,rag-fin-eval}.laoxiang.app/ | GET, status code only |
| 2026-12-16T21:58:50Z | api.supabase.com | list projects (token account) |
| 2026-12-16T21:58:58Z | fsgaeysipkukqoocgzbx, qxtrsysycjypvnamozzt, muqcvcufvtfwhmrhqdjc | GET config/auth, piped to jq (site_url, uri_allow_list only) |

The general production reference `ppvywaxrycaxrtrrditl` received no request (target check in the command). No write anywhere.

## Gates

- Task 1 verify: pass. Task 2 verify: pass.
- No code changed, so tsc, vitest and the repo checks do not apply.

## Deviations

- The project's Git production-branch setting was not returned by the connector's project read, and the direct Vercel REST call was refused (no team scope). The production branch is recorded as the branch of the latest READY production deployment, which equals `SITE_RELEASE_BRANCH` in every project.
- Variable metadata listings returned other variable names to the session context (and, on rag-fin, plain values); none was written to any file. Only the two named keys are recorded.

## Deferred

- Research section 2 and the plan index open point (3) should be corrected by plan 08-01/08-06: general is multi-tenant.
