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
