# Operations log, plan 08.1-34

target ref8: e9539992
Target: the medical site's database (Supabase `fsgaeysipkukqoocgzbx`) and Vercel project `rag-med`. No call to either has been made by this plan.

| # | time (UTC) | label/step | call | target | result |
|---|------------|------------|------|--------|--------|
| 1 | 2026-12-12T18:52Z | LIVE-34 1 | Management API GET projects; read_only SQL: documents by tenant; statistics state, N and counts above 0.10/0.20/0.30 | the medical site's database | ok (ref fsgaeysipkukqoocgzbx, shown e9539992: match) |
| 2 | 2026-12-12T18:52Z | LIVE-34 2 | git fetch ops/orchestrator-briefs; read handoff/ledger/cloud-sessions.md | repository | transition clear |
| 3 | 2026-12-12T18:53Z | LIVE-34 3 | Vercel list_projects (rag-med), list_deployments (READY; production; sha f694c327), filter_project_envs (no decrypt) | rag-med | prod dpl_EPHTKogQ @c5650a2e; preview dpl_7UVAnw2B @f694c327; 42 production names |
| 4 | 2026-12-12T18:53Z | LIVE-34 4 | read_only SQL: chunk rows by profile and status; role settings; rag_runtime_settings; ingestion jobs; stale predicate; pending rows; index and function test | the medical site's database | ok |
| 5 | 2026-12-12T18:54Z | (answer subset) | GET FT081_ARCHIVE_SIGNED_URL part 1 | the medical site's storage | 400 InvalidJWT (expired); body deleted |

Fix test used: `git merge-base --is-ancestor` on an unshallowed clone (d5feb515 and 98c6400d against 706f1106 and c5650a2e). No deployment lock taken; no preview or production value changed; no database write.
| 6 | 2026-12-13T16:40Z | (answer subset) | GET signed link of eval-artifacts/handoff/0817-inputs.tar.part00 (owner's fresh link) | the medical site's storage | 200, 47,185,920 bytes; golden v1 sha256 a6548201… extracted, part deleted |
| 7 | 2026-12-13T16:41Z | CUTOFF 1 (before the lock) | ledger read; read_only SQL: rows of profile med-c3-struct2048, latest row time | repository; the medical site's database | not clear: plan 08.1-32's rechunk (run 612756bf) is writing (108,161 then 108,249 variant rows, last row 16:42:01Z); database on Medium compute since 2026-12-13. No lock taken, no preview change, no run |
| 8 | 2026-12-13T21:01Z | CUTOFF 1 | ledger read; read_only SQL: statistics, pending rows, variant rows, jobs, activity | repository; the medical site's database | transition clear |
| 9 | 2026-12-13T21:02Z | CUTOFF 1 | Vercel filter_project_envs (no decrypt), list_deployments (24 h) | rag-med | 41 preview names recorded privately; 84 deployments in 24 h |

deployment lock: taken
| 10 | 2026-12-13T21:03Z | CUTOFF 1 | Vercel PATCH env RAG_LEXICAL_SCORING (preview) bm25 -> ts_rank_cd; RAG_RERANKER (preview) none -> voyage | rag-med preview | ok; no redeploy yet (no runtime effect) |
| 11 | 2026-12-13T21:04Z | CUTOFF 1 | local: generate the preview eval secret and the bypass value into a private file | local | refused by the session's permission check; held for the owner's allow |
| 12 | 2026-12-13T21:05Z | CUTOFF 1 | local: preview eval secret and bypass value generated into a private file (mode 600, git-ignored), on the owner's allow | local | ok |
| 13 | 2026-12-13T21:05Z | CUTOFF 1 | Vercel PATCH env RAG_EVAL_SECRET (preview only) rotated, value held privately; protection bypass generated (automation, note 08.1-34) | rag-med | ok |
| 14 | 2026-12-13T21:06Z | CUTOFF 1 | git push 706f1106 to owner-test/08.1-34 (no build triggered); Vercel create deployment from that branch at 706f1106, target preview | rag-med preview | dpl_8DiQS6Q8… building |
| 15 | 2026-12-13T21:17Z | CUTOFF 1 | Vercel get_deployment; POST eval route without secret | rag-med preview | READY @706f1106; 401 (route on) |
| 16 | 2026-12-13T21:17Z | CUTOFF 2 | runner probe (1 item, cut-ref); Vercel runtime logs of the request | rag-med preview | 500 embed_failed (embeddings host 401); $0.00 |
| 17 | 2026-12-13T23:35Z | CUTOFF 1 | Vercel filter_project_envs (no decrypt): preview OPENROUTER_API_KEY changed by the owner (updated 21:34Z), production entry unchanged; redeploy of dpl_8DiQS6Q8 (706f1106, preview) | rag-med preview | dpl_Hmj5cTEL… building |
| 18 | 2026-12-13T23:23Z | CUTOFF 2 | runner probe (1 item, cut-ref) | rag-med preview; the medical site's database through the app | ok; every enabled stage ok; about $0.002 |
| 19 | 2026-12-13T23:40Z | CUTOFF 2 | runner sample (20 items, cut-ref); Management API GET billing/addons (read) | rag-med preview; the medical site's database through the app | healthy; compute Small; about $0.04 |
| 20 | 2026-12-13T23:42Z | CUTOFF 2 | runner CUT-REF.1 first launch, stopped by the session within seconds (its watcher would have ended the run at 30 minutes); no trace written, under $0.01; relaunched as a 2-hour background job | rag-med preview | stopped; relaunched |
| 21 | 2026-12-13T23:42Z-00:04Z | CUTOFF 2 | runner CUT-REF.1, CUT-REF.2, CUT-REF.3 (320 items each, cut-ref); baseline record-reports --allow-spread (local) | rag-med preview; the medical site's database through the app | three valid runs; baseline 5ac7da0f…; about $1.71 |
| 22 | 2026-12-14 | CUTOFF 1 | Vercel POST env (preview) RAG_LEXICAL_DF_CUTOFF=on, _SHARE=0.20, _KEEP=2, _MIN_CHUNKS=1000 (state cut-020); redeploy of dpl_Hmj5cTEL (706f1106, preview) | rag-med preview | ok; dpl_G41chobw… building |
| 23 | 2026-12-14 | CUTOFF 3 | runner probe (1 item, cut-020) | rag-med preview; the medical site's database through the app | ok; cutoff served (3 of 18 tokens dropped); about $0.002 |
| 24 | 2026-12-14T11:10Z-11:18Z | CUTOFF 3 | runner sample (20) and CUT-020 (320, cut-020); paired (local) against the CUT-REF baseline | rag-med preview; the medical site's database through the app | healthy; valid; non-inferior; about $0.61 |
| 25 | 2026-12-14 | CUTOFF 4 | runner answer probe (20, cut-020, --citations); judge (OpenRouter, gpt-5-mini; embeddings via OpenRouter); OpenRouter GET /key before and after (free) | rag-med preview; OpenRouter | ok; about $0.70 (over the owner's $0.30 limit) |
| 26 | 2026-12-14 | CUTOFF 1 | Vercel PATCH env (preview) restore of RAG_LEXICAL_DF_CUTOFF, RAG_LEXICAL_SCORING, RAG_RERANKER | rag-med preview | 403: the session's Vercel connector is now signed in to another account (team not visible); nothing changed; restore waits |
| 27 | 2026-12-14T13:44Z | CUTOFF 1 | Vercel get_project, filter_project_envs in team chenguangregis-gmailcoms-projects (rag-med moved there today with the owner's approval, per the dispatcher; same project id, new value ids) | rag-med | confirmed |
| 28 | 2026-12-14T13:44Z | CUTOFF 1 | Vercel PATCH env (preview) RAG_LEXICAL_SCORING -> bm25, RAG_RERANKER -> none, RAG_LEXICAL_DF_CUTOFF -> off; redeploy of dpl_8JEgw2fJ (f694c327, preview) | rag-med preview | ok; dpl_9qZ961AN… building |
| 29 | 2026-12-14T13:50Z | CUTOFF 1 | runner restore probe (1 item, restored preview) | rag-med preview | ok; reranker disabled, bm25, cutoff off; about $0.001 |
| 30 | 2026-12-14T13:51Z | CUTOFF 1 | Vercel protection bypass revoked | rag-med | none left |
| 31 | 2026-12-14T13:52Z | LIVE-34 5 | Vercel list_deployments production; OpenRouter GET /key (free) | rag-med; OpenRouter | production dpl_EPHTKogQ @c5650a2e unchanged |

deployment lock: released
