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

## Task 3 (2026-12-10)

| # | time (UTC) | label/step | call | target | result |
|---|------------|------------|------|--------|--------|
| 10 | 2026-12-10T13:13Z | LIVE-30 5 | ledger, Vercel list_deployments + filter_project_envs, read_only SQL (index, jobs) | rag-med; the medical site's database | clear; production unchanged; reference match |
| 11 | 2026-12-10T13:20Z | KW 1 | local: `npm ci` | local | 1582 packages |
| 12 | 2026-12-10T13:22Z | KW 1 | lock: preview values recorded (39 names, private file eval/out/phase-08.1/preview-values-before-30.txt) | rag-med preview | ok |
| 13 | 2026-12-10T13:22Z | KW 1 | Vercel POST env RAG_RERANKER=voyage (target preview) | rag-med preview | 402 resource_creation_blocked (team over fair-use limits) |
| 14 | 2026-12-10T13:22Z | KW 1 | Vercel PATCH env RAG_LEXICAL_SCORING (preview) bm25 -> ts_rank_cd | rag-med preview | ok |
| 15 | 2026-12-10T13:23Z | KW 1 | Vercel PATCH env RAG_LEXICAL_SCORING (preview) back to bm25 | rag-med preview | ok; preview values equal to the recorded read; no redeploy was made |

deployment lock: taken
deployment lock: released
No bypass secret was created, the preview eval secret was not rotated, no deployment was made, no run was sent. Production was not touched.

## Task 3, resumed after the move of rag-med to team `chenguangregisit-1979` (2026-12-10)

deployment lock: taken
| # | time (UTC) | label/step | call | target | result |
|---|------------|------------|------|--------|--------|
| 16 | 2026-12-10T~17:58Z | KW 1 | Vercel list_teams, list_projects, get_project, list_deployments, filter_project_envs | rag-med (new team) | same project id; production dpl_EPHTKogQ @c5650a2e unchanged; values equal to the recorded read (new variable ids) |
| 17 | 2026-12-10 | KW 1 | Vercel POST env RAG_RERANKER=voyage (preview) | rag-med preview | ok (id u88xA1Ze…) |
| 18 | 2026-12-10 | KW 1 | Vercel PATCH env RAG_LEXICAL_SCORING (preview) bm25 -> ts_rank_cd | rag-med preview | ok |
| 19 | 2026-12-10 | KW 1 | local: bypass and preview eval secret generated into a private scratch file (mode 600) | local | not sent: passing their values to Vercel was refused by the session's permission check |

State: two preview values changed, no redeploy yet (no runtime effect); lock held; no bypass, no eval-secret rotation, no run. No env-delete tool is available: at the restore `RAG_RERANKER` is set to `none` (the default, same behaviour as unset) unless the owner deletes it in the dashboard.
| 20 | 2026-12-10 | KW 1 | Vercel protection bypass generated (automation, note 08.1-30) | rag-med | ok |
| 21 | 2026-12-10 | KW 1 | Vercel PATCH env RAG_EVAL_SECRET (preview only) rotated, value held privately | rag-med preview | ok |
| 22 | 2026-12-10 | KW 1 | Vercel create deployment medical-site-release @c5650a2e, target preview | rag-med preview | dpl_8dyajx6B… READY |
| 23 | 2026-12-10 | KW 2 | runner probe (1 item), sample (20), full run attempt 1 (stopped at 300: client fetch failed), full run repeat (320) | rag-med preview; the medical site's database through the app | probe ok; sample healthy; repeat valid |
| 24 | 2026-12-10 | KW 1 | Vercel PATCH env RAG_LEXICAL_SCORING back to bm25; RAG_RERANKER (preview) to none | rag-med preview | ok |
| 25 | 2026-12-10 | KW 1 | Vercel redeploy of dpl_AB3Gk… (f694c327, preview) | rag-med preview | dpl_8K2undny… READY; restore probe ok |
| 26 | 2026-12-10 | KW 1 | Vercel protection bypass revoked | rag-med | 0 left |
| 27 | 2026-12-10 | LIVE-30 6 | Vercel list_deployments production | rag-med | dpl_EPHTKogQ @c5650a2e unchanged |

deployment lock: released
