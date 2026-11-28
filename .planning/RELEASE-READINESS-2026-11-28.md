# Release readiness: main to Vercel prod (2026-11-28)

Read-only check. Nothing was deployed, no env var changed, prod Supabase untouched.

- Base: `main` at `3f26dcaff8f6eb2a384520e5c746dc4e884b7524` (trains 38–45, NF-1, UF-1, composer fix, README), branch `ops/release-readiness`.
- Prod now: project `myrag` (`prj_3cwM4FgAY5E2iqf7EBicZ9vXTecQ`), deployment `dpl_6PB9HxaqvBHDWeX1Qc9RxoPJsymW`, commit `00afa6d9` (train 37, #134), state READY, aliased to `myrag.laoxiang.app`.
- Prod Supabase `ppvywaxrycaxrtrrditl`: migrations through train 43 applied (as told by the orchestrator; not re-verified here). Train 44 pending owner approval.
- Diff 00afa6d9..main: 1729 files, 63 migration files (51 added, 12 modified).
- Env values were not read. Names and types only (`filter_project_envs`, `decrypt=false`). Values of plain vars were not inspected, so "default is safe" below assumes the prod value is not set to something unusual.

## 1. Env var names

Prod has 64 names in Production (mostly `sensitive` or `encrypted`). Code on main reads 452 `process.env.*` names under `src/`. Nearly all are optional with a default in `src/lib/env.ts`.

### 1.1 New env names since 00afa6d9

Only 13 names are new in code. All are in `src/lib/env.ts` with an off or neutral default, and none is set in prod. All are safe to leave unset.

| Name | Code default | Verdict |
| --- | --- | --- |
| RAG_SOURCE_RECHECK | `false` | safe, equals today |
| RAG_SOURCE_RECONCILE_INTERVAL_DAYS / _MAX_AGE_DAYS / _MAX_DELETE_SHARE | `7` / `7` / `0.3` | safe, only used by the reconcile route (needs `RAG_SIDECAR_SECRET`) |
| RAG_SOURCE_PURGE_DAILY_CAP | `0` (no cap) | safe while Nango is off. Owner decision 13: set `200` before any connection goes to purge mode |
| RAG_ROLLOUTS | `false` | safe, route 404 |
| RAG_LEXICAL_DF_MODE | `raw` | safe, equals today |
| RAG_RERANK_LOCAL_STATS | `pool` | safe, equals today |
| RAG_LANG_CONFIDENCE | `mapped` | safe, equals today |
| RAG_BGE_M3_VIA | `deepinfra` | safe |
| NEXT_PUBLIC_NANGO_SHAREPOINT_ENABLED, NANGO_SHAREPOINT_INTEGRATION_KEY, NANGO_ONEDRIVE_INTEGRATION_KEY | `false`, empty, empty | safe, Nango is off |

### 1.2 Defaults that changed for an existing name (behaviour flips)

1. `NEXT_PUBLIC_SIDEBAR_BUTTON_URL`: default changed from `https://myrag.laoxiang.app/` to empty. **Prod does not set this name** (it sets `NEXT_PUBLIC_SIDEBAR_BUTTON_TEXT`). After deploy the sidebar button has no URL. This is a `NEXT_PUBLIC_*` value, inlined at build time, so it can only be fixed by adding the var before the build. **At risk (cosmetic).** Decision for the owner: set `NEXT_PUBLIC_SIDEBAR_BUTTON_URL` in Production before the build, or accept an empty link.
2. `NEXT_PUBLIC_SIDEBAR_BUTTON_TEXT`: default `myRAG` to empty. Prod sets it, so no change.
3. `RAG_RERANKER=auto`: voice is dropped from `AUTO_HOSTED_PROFILES` (`src/lib/rag/rerank/select.ts`), so voice uses `local_bm25`. Prod has no `COHERE_API_KEY`, so there is no change for prod.

I compared `src/lib/env.ts` and `select.ts` only. Code defaults written outside `env.ts` for existing names were not audited line by line.

### 1.3 Names read by code, missing in Production, that matter

None of these is new, so train 37 already runs without them. A deploy does not change them, but the smoke test depends on them.

| Name | Needed when | State on prod now / effect |
| --- | --- | --- |
| LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET | voice token route | missing, and `NEXT_PUBLIC_VOICE_MODE_ENABLED` is set. `GET /api/livekit/token` returns 500 today (observed). Voice cannot work |
| RAG_VOICE_TOKEN_SECRET (32+ chars) | voice with scope token | missing. Needed together with the LiveKit trio |
| RAG_SIDECAR_SECRET | sidecar, ingest worker, `/api/internal/rag/source-reconcile` | missing. Default empty means those routes refuse. Safe with the sidecar off |
| RAG_EMBED_TENANT | embed chat in multi-tenant mode | missing. Embed is off in prod anyway (`NEXT_PUBLIC_EMBED_ENABLED` unset; observed "Embed functionality is disabled") |
| EXA_API_KEY | webSearch (Exa) | **missing while `NEXT_PUBLIC_WEB_SEARCH_ENABLED` is set.** The webSearch smoke check may fail. Same on train 37, so confirm it on the old build first |
| NEXT_PUBLIC_NANGO_ENABLED, NANGO_SECRET_KEY, NANGO_HOST | Nango | unset on purpose. `NANGO_WEBHOOK_SECRET` is set. Webhook answers 503 "Nango not enabled" (see section 3) |
| SUPABASE_SERVICE_ROLE_KEY | retrieval (service-role client) | **set** (sensitive). OK |
| NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE | tenant mode | set. Value not read. Runbook says live project is multi-tenant |
| COHERE_API_KEY, DEEPINFRA_API_KEY, ANTHROPIC_API_KEY, WEAVIATE_*, QDRANT_*, REDIS_URL, RAG_*_SECRET (vector sync, eval, embed feedback) | only with the matching feature on | missing, features off. Safe. Note `DEEPINFRA_API_KEY` is needed only if `bge-m3` serving is activated |

Set in prod and relevant to behaviour: `RAG_PIPELINE`, `RAG_LEXICAL_SEARCH`, `RAG_RERANKER`, `RAG_REFUSAL_FLOOR`, `RAG_CITATIONS`, `RAG_INGEST_PIPELINE`, `RAG_SUPPORTED_LANGUAGES`, `RAG_PRIMARY_LANGUAGE`, `RAG_HISTORY_NOT_EVIDENCE`. The two language names mean `RAG_PIPELINE=v2` will not return `languages_not_configured`. The deploy does not change this: v2 is already served by train 37 if it is set.

Preview-only note: some names (`NEXT_PUBLIC_VOICE_MODE_ENABLED`, `RAG_INGEST_PIPELINE`) also exist in Preview. Not relevant to prod.

## 2. Migrations the new app needs

Train mapping (first-parent merges on main, migrations each adds):

| Train / PR | Merge | Migrations |
| --- | --- | --- |
| 38 (#135) | a0c5ca17 | 0741, 0930, 0933, 0981, 0984 |
| 39 (#139) | aceb31f6 | 0982, 0983, 0985, 1010 |
| 40 (#140) | eb85c07f | 0723, 0724, 0726, 0727, 0986, 0988 |
| 41 (#141) | e6afe8a2 | 0720, 0721, 0722, 0728, 0937, 0987, 0990, 1011 |
| 42 (#142) | cbc51d53 | 0729, 0746, 0905, 0935, 0936, 0938, 0992 |
| 43 (#144) | 28db7a7b | 0742, 0743, 0744, 0745 |
| **44 (#145)** | baeef547 | **0747, 0906, 1012, 1013, 1014, 1015** |
| 45 (#146) | 3f26dcaf | none |
| NF-1 fix (#138) | 021b640b | 0989 (chats shared RLS). Not in a train |
| UF-1 fix (#137) | 639f8791 | 0991 (block direct document insert). Not in a train |

Also modified in this range: 0409, 0410, 0425, 0440, 0863, 0944, 0950, 0967, 0974 and the two setup files (setup files are for fresh projects only).

DB objects called by new app code (new since 00afa6d9), and where they come from:

| Object (called from) | Migration | Train |
| --- | --- | --- |
| rag_scope_status, rag_scope_example_add/delete/list (`lib/rag/scope`, scope-gate admin routes) | 0983 | 39 |
| rag_red_team_open_cases (red-team routes) | 0741 | 38 |
| rag_source_reconcile_runs, rag_source_reconcile_run_record, rag_nango_owner_tenant_key (`monitor/source-alert.ts`) | 0721 | 41 |
| rag_source_purge_reserve/hold/release (`nango/source-deletions.ts`) | 0729 | 42 |
| rag_purge_lineage, rag_purge_verify, rag_purge_admin_target, rag_purge_audit_* (`ingest/purge.ts`) | 0726 (audit), 0727 (lineage, verify), 0746 (42), 0747 and 1015 (44) | 40 / 42 / **44** |
| rag_language_quality_cells (language-quality route, rollout, drop monitor) | 0743 | 43 |
| rag_rollouts (`rollout/promote.ts`) | 0744 | 43 |
| rag_finetune_list_models (`embeddings/finetune-*.ts`) | 0651 (older), 0410 | already live |
| rag_lexical_rerank_stats (`rerank/local-stats.ts`) | **0906** | **44** |
| rag_monitor_stale_index_drop (monitor) | **1013** | **44** |
| connector provider values `sharepoint-online`, `one-drive` | **1012** | **44** |
| shared chats RLS (share routes) | 0989 | NF-1 |
| direct `documents` insert block | 0991 | UF-1 |

### What needs train 44 or later before the app deploy

**With prod's current switches, nothing hard-blocks the deploy on train 44.** Each train 44 object sits behind a switch that is off or a feature that is off in prod:

- 0906 `rag_lexical_rerank_stats`: only called when `RAG_RERANK_LOCAL_STATS=tenant` (default `pool`).
- 1013 `rag_monitor_stale_index_drop`: only with `RAG_MONITOR=true` (default off).
- 1012 provider check: only SharePoint and OneDrive, behind `NEXT_PUBLIC_NANGO_SHAREPOINT_ENABLED` and Nango (off).
- 1014 lexstats tenant guard: only with `RAG_LEXICAL_SCORING=bm25` statistics.
- 0747 and 1015 purge gap closure and hardening: the app signature `rag_purge_lineage(p_tenant_key, p_lineage_id, p_actor, p_reason, ...)` is the same in 0727, 0746, 0747 and 1015, so the call works on the pre-0747 body. The effect is that an admin purge (`POST /api/rag/admin/documents/[id]/purge`, and Nango purge-mode deletions) would leave the stores that 0747 adds. **Do not use admin purge in prod until train 44 is applied.** 1015 stops with 55000 unless 0721, 0726, 0727, 0746 and 0747 are applied first, so apply 0747 first.

Order rules if train 44 is applied: 0747, then 0906, 1012, 1013, 1014, then 1015 (AGENTS.md: after 0747 re-run 1015; after 0902 or 0905 re-run 1014).

### Things to confirm before the deploy (not verifiable from the repo)

1. **0989 (NF-1) and 0991 (UF-1) are not part of any train.** Confirm both are applied on prod Supabase. 0991 blocks direct `documents` inserts, which the UF-1 app fix goes with. If 0991 is already applied, **the current train 37 app may already fail uploads** that insert directly, which also decides how urgent this deploy is. If it is not applied, the new app works without it but the guard is missing.
2. Confirm the train 38–43 migrations are applied in prod, including mode-specific files (`.multi-tenant.sql` for the live project). Train 41's 0937 and 0990, train 42's 0936 and 0938, and train 43's 0742–0745 are the ones with ordering notes in AGENTS.md. After any re-run of an older file, re-run 0930–0933, then 0932/0936/0938 in that order.
3. Startup check: `verifyAccessGroupsStartup` (`src/instrumentation.ts`) runs on boot. With `RAG_DOC_ACCESS_GROUPS` unset (default `off`) it sends no access argument, so 0930 to 0934 are not required for retrieval. I did not trace the instrumentation path line by line.

## 3. Post-deploy smoke checklist (https://myrag.laoxiang.app)

Baseline was measured on the current train 37 deployment on 2026-11-28 with curl and no secrets, so the expected values below are what it returns today.

### 3.1 Automated (curl, no secrets)

| # | Check | Command | Expect |
| --- | --- | --- | --- |
| A1 | Site up, new commit | `curl -sI https://myrag.laoxiang.app/` | 200; Vercel deployment id header matches the new deployment (see rollback section) |
| A2 | Config UI not exposed | `curl -s -o /dev/null -w '%{http_code}' https://myrag.laoxiang.app/config-ui` | today **500** (file not in lambda, "Error loading configuration UI"). Must not be 200 with HTML. `/config-ui/index.html` returns 308 (rewrite to 404 route). `/config` returns 200 but serves the not-found page (rewrite to `/404`), so check body for the not-found text, not the status |
| A3 | Nango webhook rejects unsigned | `curl -s -X POST -H 'content-type: application/json' -d '{}' -w '%{http_code}' https://myrag.laoxiang.app/api/nango/webhook` | today **503** `Nango not enabled` (Nango is off). A 401 `Invalid signature` appears only when `NEXT_PUBLIC_NANGO_ENABLED=true`. Anything 200 is a fail |
| A4 | Voice token route answers | `curl -s -w '%{http_code}' https://myrag.laoxiang.app/api/livekit/token` | today **500** (LiveKit env missing; handled error, not a crash). A 200 without a session would be a fail. After LiveKit env is set it should be 401/403 or 503 without a session |
| A5 | Admin readiness gated | `curl -s -o /dev/null -w '%{http_code}' https://myrag.laoxiang.app/api/rag/admin/index-compat` and `/api/rag/access-groups/status` | **401** both (observed). `/api/rag/admin/monitor/run` GET returns 405 (POST-only) |
| A6 | Embed chat state | `curl -s -X POST -H 'content-type: application/json' -d '{}' https://myrag.laoxiang.app/api/embed/chat` | today body "Embed functionality is disabled" |
| A7 | Runtime errors | Vercel MCP `get_runtime_errors` for the new deployment, 15 min after traffic | no new error class vs the old deployment |

### 3.2 Manual (needs a logged-in session; use a non-admin and an admin account)

| # | Check | Expect |
| --- | --- | --- |
| M1 | Chat, strict mode, a question with no answer in the knowledge base (webSearch off) | the localized "information not available" reply, no citations, no model general-knowledge answer |
| M2 | Chat, strict mode, a question that has an answer | answer with sources (`RAG_CITATIONS` is on in prod: citation markers resolve, none shown invalid) |
| M3 | Chat with webSearch on | Exa results appear in sources. If `EXA_API_KEY` is missing this fails on train 37 too: compare with the old build before calling it a regression |
| M4 | Image knowledge base question | `source_images` shown above the answer |
| M5 | Chat balanced or flexible mode | still answers from general knowledge with the knowledge-base context |
| M6 | Share a chat, open the link in a private window | NF-1: share works, another user cannot read it; only runs after 0989 is confirmed |
| M7 | Upload a document in the knowledge base | UF-1: succeeds, goes through the unified path, no 503 |
| M8 | Voice button | UI renders; connection fails cleanly until LiveKit env exists |
| M9 | Admin: Config UI (`npm run config` is local-only, not on prod) and `/api/rag/admin/*` readiness (index-compat, access-groups status) as admin | 200 for admin, 401/403 otherwise |
| M10 | Sidebar button | link target is empty unless `NEXT_PUBLIC_SIDEBAR_BUTTON_URL` was set before the build (section 1.2) |
| M11 | Composer | new composer fix (#136) renders and sends |

Pass rule: A1 to A7 and M1, M2, M4, M5 are the gate. M3, M6, M7 depend on the open items above and should each be marked pass, fail, or "same as train 37".

## 4. Rollback

Target: **`dpl_6PB9HxaqvBHDWeX1Qc9RxoPJsymW`** (`myrag-k95xzyacs-chenguangregis-gmailcoms-projects.vercel.app`, commit `00afa6d9`, train 37, READY, production).

Exact step (instant rollback, no rebuild):

1. Vercel MCP `request_rollback` with `projectId=prj_3cwM4FgAY5E2iqf7EBicZ9vXTecQ`, `teamId=team_tHRDIP8AtALXIH4nKvMjUBwg`, `deploymentId=dpl_6PB9HxaqvBHDWeX1Qc9RxoPJsymW`.
   Equivalent CLI: `vercel rollback dpl_6PB9HxaqvBHDWeX1Qc9RxoPJsymW --scope team_tHRDIP8AtALXIH4nKvMjUBwg`.
   Equivalent dashboard: Project myrag, Deployments, `dpl_6PB9...`, "Instant Rollback".
2. Verify: `get_deployment` for the production alias shows `dpl_6PB9...`; run A1 to A5.
3. Note that an instant rollback pauses auto-assign of production domains: new pushes to `main` will not go live until the owner re-promotes or deploys again.

Rollback limits:

- The DB is **not** rolled back. Migrations here are one-way (`LIVE-RUNBOOK.md`: the backup is the only rollback). Train 37 app against a DB with trains 38–43 applied is the current state already, so rolling back is safe for the app. Applying train 44 before deploy and then rolling back is also safe (train 44 objects are additive), but 0991 and 0989 behaviour should be checked against the old app (section 2, item 1).
- `NEXT_PUBLIC_*` values are build-time. If a `NEXT_PUBLIC_*` var is added before the new build, the rollback target keeps its own baked values.
- Env vars are not versioned per deployment on rollback to an existing deployment: the old deployment keeps the env it was built with. Do not change env vars between deploy and rollback decision without noting it.

## 5. Summary for the orchestrator

- Env: no required name is missing that the code newly requires. The 13 new names are off or neutral. **At risk:** `NEXT_PUBLIC_SIDEBAR_BUTTON_URL` default flips to empty (cosmetic, build-time). **Pre-existing gaps:** LiveKit trio and `RAG_VOICE_TOKEN_SECRET` (voice token 500 today), `EXA_API_KEY` with webSearch enabled, `RAG_SIDECAR_SECRET`, `RAG_EMBED_TENANT` (embed disabled anyway).
- Migrations: **none block the deploy** with prod's current switches. Train 44 (0747, 0906, 1012–1015) is needed only for admin purge completeness and for features that are off. Confirm 0989 and 0991 (not in any train) are applied.
- File: `.planning/RELEASE-READINESS-2026-11-28.md`.
