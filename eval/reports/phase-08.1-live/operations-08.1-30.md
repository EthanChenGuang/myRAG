# Operations log, plan 08.1-30

target ref8: e9539992
Target: the medical site's database (Supabase `fsgaeysipkukqoocgzbx`) and Vercel project `rag-med`; reference compared before the first call: match.

| # | time (UTC) | label/step | call | target | result |
|---|------------|------------|------|--------|--------|
| 1 | 2026-12-09T18:58Z | LIVE-30 1 | git fetch ops/orchestrator-briefs; read handoff/ledger/cloud-sessions.md | repository | transition clear |
| 2 | 2026-12-09T19:00Z | LIVE-30 2 | Vercel list_projects (search rag-med), list_deployments READY | rag-med | prod dpl_EPHTKogQ @c5650a2e; preview dpl_AB3Gk @f694c327 |
| 3 | 2026-12-09T19:00Z | LIVE-30 2 | Vercel filter_project_envs (no decrypt) | rag-med | 42 production names; values of non-secret switches only |
| 4 | 2026-12-09T19:00Z | LIVE-30 3 | Management API SQL read_only (pgvector version) | the medical site's database | 502 twice, then ok |
| 5 | 2026-12-09T19:01Z | LIVE-30 3 | read_only: documents by tenant; ingestion jobs by status | the medical site's database | ok |
| 6 | 2026-12-09T19:02Z | LIVE-30 3 | read_only: chunk rows by profile/current/status (eval tenant); total rows | the medical site's database | ok |
| 7 | 2026-12-09T19:03Z | LIVE-30 3 | read_only: rag_lexical_stale_count | the medical site's database | 42501 (service role only); predicate read directly instead |
| 8 | 2026-12-09T19:04Z | LIVE-30 3 | read_only: index idx_document_chunks_live_profile valid; functions carry the 1026 test | the medical site's database | yes / yes |
| 9 | 2026-12-09T19:05Z | LIVE-30 4 | GET FT081_ARCHIVE_SIGNED_URL parts 1-6 (owner archive of the private bucket) | the medical site's storage | 200 x6; golden v1 extracted from part 1; parts deleted |

Fix test used: `git merge-base --is-ancestor` (d5feb515 and 98c6400d against c5650a2e and f694c327).
No deployment lock taken; no preview value changed; production read only.
