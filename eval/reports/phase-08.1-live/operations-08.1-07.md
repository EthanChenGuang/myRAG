# Phase 8.1 plan 08.1-07: operations log

One line per call. Ids, names and counts only; no value of a secret.

target ref8: e9539992

- 2026-12-05 transition check (arm procedure step a): main 496b390e; preconditions of task 1 read from the four records (eval route ready; manifest in force v2; TRACER cap approved $3.00; reference (b) confirmed, `check_record.sh refb` ok); E1 and E3 evaluation use allowed. No other plan of the phase holds the deployment lock in these records. The R0-6 deployment lock is not taken (orchestrator instruction; no deployment change in this session).
- 2026-12-05 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query/read-only: pg_indexes for `idx_document_chunks_live_profile` and `idx_document_chunks_tenant_current_id` (both present; pre-1033 definitions)
- 2026-12-05 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query/read-only: md5 of `hybrid_search_chunks` and `rag_bm25_search_chunks` bodies and the presence of the live-profile test (present in both: migration 1026 live)
- 2026-12-05 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query/read-only: `document_chunks` reloptions (none: migration 1033 not applied; no bearing on this plan, which writes nothing)
- 2026-12-05 vercel rag-med, GET /v2/teams (team id)
- 2026-12-05 vercel rag-med, GET /v10/projects/rag-med/env (step 1, run values-read: 44 entries, 36 with a production target; values kept privately for non-secret registered switches only)
- 2026-12-05 vercel rag-med, GET /v6/deployments target=production state=READY limit=1 (commit 036062be, branch medical-site-release)
- 2026-12-06 re-cut (gates paragraph 53, A1): branch `exec/08.1-07-r2` at f694c327 (holds paragraph 53; last change of the gates file and `configs/`); `check_record.sh registration` ok there. Current main f9bfe522 fails it (11 product files changed after f694c327 by trains 87 to 91), so it is not the base. The R0-6 deployment lock is not taken (no deployment change in this session).
- 2026-12-06 vercel rag-med, GET /v2/teams (team id)
- 2026-12-06 vercel rag-med, GET /v10/projects/rag-med/env (names and targets only, no value: 46 entries, 38 names with a preview target, 37 with a production target; `VOYAGE_API_KEY` present on preview and production; `RAG_EVAL_SECRET` present on both)
- 2026-12-06 vercel rag-med, GET /v9/projects/rag-med (build settings: ignore command from `vercel.json`)
- 2026-12-06 vercel rag-med, GET /v6/deployments limit=5 (production READY commit 036062be, branch medical-site-release)
- 2026-12-06 owner start: the owner typed 「开始 08.1-07 TRACER（预览部署，上限 $6.00）」 in this executing session; `TRACER cap approved: $6.00 (2026-12-06)` appended to the decisions record, `TRACER owner start: 2026-12-06` written in the record.
- 2026-12-06 transition check (arm procedure step a): branch exec/08.1-07-r2 on f694c327, registration ok; preconditions of task 1 as on 2026-12-05; no operations log on any origin branch ends with an open `deployment lock: taken`.
deployment lock: taken
- 2026-12-06 vercel rag-med, GET /v10/projects/rag-med/env (step 1, run values-read, step c: preview 38 names, production 37 names; values of plain registered switches only, kept privately under eval/out/phase-08.1/values-read-r2/; `RAG_CITATIONS` on production is not a plain value and was not read)
- 2026-12-06 vercel rag-med, GET /v6/deployments limit=8 (no preview deployment of f694c327 yet; production READY dpl_3nbRee3dd79uVo9pDQcoDYAjqaLS commit 036062be)
- 2026-12-06 vercel rag-med, GET /v13/deployments/dpl_oJQpUgiCksVaotvy1sdiWXHpTzWq (preview built by the orchestrator: target preview, ref owner-test/08.1-07-r2, commit f694c327, state BUILDING at read)
