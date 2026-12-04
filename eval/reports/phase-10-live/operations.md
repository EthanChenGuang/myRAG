# Phase 10 (Legal) operations log

Append-only. One line per Management API or Vercel call made by a session for Phase 10.

- Purpose: operate Legal's pre-launch database `myrag-legal` and read the Vercel project `rag-leg` for the legal domain site (SITE-01).
- Owner exception: the standing exception of 2026-11-26 12:05Z (non-production databases operated through the Supabase Management API with a personal access token, every operation logged in the ledger), extended to Legal's pre-launch database by OWNER-STEPS Part 1 step 2 (plan set v2, approved by the owner 2026-11-29 about 23:33Z).
- Legal reference: sha256 prefix `aa0159ea` (the plain reference is sent to the orchestrator for the ledger, never written here).
- Target check before every call: the reference equals the legal reference and is neither the production nor the medical reference. Result 2026-11-30: passed.
- Token: proxy-injected network secret for `api.supabase.com`; the request carries a placeholder header only. No key was read or printed.

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-11-30T10:31:07Z | GET | Supabase Management API: project list | list the projects the token reaches; assert production is not listed (it is not) | 200 |
| 2026-11-30T10:31:07Z | GET | Supabase Management API: one project (legal reference) | status, region, Postgres version of the legal project | 200 |
| 2026-11-30T10:31:14Z | GET | Supabase Management API: organisation | plan of the organisation that owns the legal project | 200 |
| 2026-11-30T10:31:30Z | GET | Vercel connector: get_project `rag-leg` | framework, git link, production branch, protection | 200 |
| 2026-11-30T10:31:30Z | GET | Vercel connector: filter_project_envs `rag-leg` (names only, no decrypt) | environment variable names | 200 |
| 2026-11-30T10:33:20Z | GET | Vercel connector: filter_project_envs `rag-leg` (names only, no decrypt) | re-read after the owner answers: still no variables | 200 |
| 2026-12-04T00:13:49Z | POST (write) | Vercel: create env NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY on `rag-leg` (plain; production, preview, development) | made by the orchestrator session at the owner's request ("你帮我做…我给你所有的权限"); source: orchestrator ledger; times from the variables' createdAt | not recorded (variables present on re-read) |
| 2026-12-04T00:15:50Z | owner action | Vercel dashboard: create env SUPABASE_SERVICE_ROLE_KEY on `rag-leg` (sensitive; production, preview) | added by the owner in person; source: orchestrator ledger; time from createdAt | n/a |
| before 2026-12-04T00:18:50Z | owner action | Vercel dashboard: Git link to `EthanChenGuang/myRAG`, Production Branch | set by the owner in person; source: orchestrator ledger | n/a |
| 2026-12-04T00:16Z | GET | Vercel connector: project and env names `rag-leg` (no decrypt) | orchestrator read-only check; source: orchestrator ledger | 200 |
| 2026-12-04T00:19Z | GET | Vercel connector: get_project `rag-leg` | framework, domains, protection, latest deployment | 200 |
| 2026-12-04T00:19Z | GET | Vercel connector: filter_project_envs `rag-leg` (decrypt false) | variable names and targets; values not recorded | 200 |
| 2026-12-04T00:19Z | GET | Vercel connector: list_deployments `rag-leg` | which builds exist (two git-triggered, none started by a session) | 200 |
| 2026-12-04T00:19Z | GET | Vercel connector: get_git_deployment_context (team) | git link of `rag-leg` | 200 |
| 2026-12-04T00:19Z | GET | Vercel connector: get_deployment `dpl_J5cnFo4vE5byqm5TU9QgsNXZukp7` (git info) | target and branch of the production build | 200 |
| 2026-12-04T00:28Z | PATCH (write) | Vercel: project setting `commandForIgnoringBuildStep = "exit 0"` on `rag-leg` (skip every git build) | made by the orchestrator under the owner's grant for the `rag-leg` setup, so that creating the branch builds nothing; source: orchestrator ledger | not recorded |
| 2026-12-04T00:28Z | git push | GitHub: branch `legal-site-release` = `main` `20c6b1f8` | made by the orchestrator, because Vercel refused the branch name before it existed (deviation D-03); no build ran; source: orchestrator ledger | n/a |
| about 2026-12-04T00:30Z | owner action | Vercel dashboard: Environments → Production → Branch Tracking = `legal-site-release` | set by the owner in person ("保存好了"); source: orchestrator ledger | n/a |
| 2026-12-04T00:29:37Z | GET | Vercel connector: get_project `rag-leg` | re-read after the branch change: protection, latest deployment | 200 |
| 2026-12-04T00:29:37Z | GET | Vercel connector: list_deployments `rag-leg` (10) | targets of builds after 00:18:50Z (all preview) | 200 |
| 2026-12-04T00:29:37Z | git ls-remote | GitHub: refs `legal-site-release`, `main` | branch exists at `20c6b1f8` | ok |

No write call was made by an executor session. The write rows above are the orchestrator's (env variables, build rule, branch push) and the owner's, copied from the orchestrator ledger. The git-triggered builds of 2026-12-04 00:18Z to 00:29Z were started by Vercel on push, not by a session; none was cancelled.
