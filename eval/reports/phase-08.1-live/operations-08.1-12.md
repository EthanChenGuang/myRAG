# Operations log, plan 08.1-12 (label TERMS)

Target: the medical site's database (Supabase `fsgaeysipkukqoocgzbx`) and Vercel project `rag-med`; public download host of licence row T1 (`drive.aifa.gov.it`). Never `ppvywaxrycaxrtrrditl`, never the legal project.

target ref8: e9539992

| # | When (UTC) | Step | Call | Target | Result |
|---|---|---|---|---|---|
| 1 | 2026-12-21T13:12Z | TERMS step 1 | GET public file (T1-listing) | drive.aifa.gov.it | 200, 82483707 bytes, sha256 ba950ead9b79… |
| 2 | 2026-12-21T13:12Z | TERMS task 1 (free read) | Management API read-only: id and file name of the tenant's current ready documents (codes for the generator) | the medical site's database | 200; 1015 rows; kept privately |
| 3 | 2026-12-21T13:14Z | TERMS task 1 (dry run, gates ¶80) | local `importTerminology` dry run, actor the owner's id, layer = eval tenant key | the medical site's database (read only) | refused `not_admin`: the owner's id is not in `admin_users`; nothing written |
| 4 | 2026-12-21T14:38Z | TERMS task 1 (dry run, gates ¶80) | same, actor the owner's operator-admin account (955dcc1b…, identified by its address) | the medical site's database (read only) | refused `not_admin` (mapped from `not_admin_of_layer`): the actor must be in `admin_users` and owner or admin of the eval organisation; no account is both (955dcc1b… is not a member; c197d88c…, the eval account that owns it, is not in `admin_users`); nothing written |
| 5 | 2026-12-21T18:3xZ | TERMS task 1 (owner word "Add me as org admin") | Management API SQL insert into `organization_members`: the owner's operator-admin account as `admin` of the eval organisation (idempotent) | the medical site's database | 1 row (role admin) |
| 6 | 2026-12-21T18:3xZ | TERMS task 1 (dry run) | local `importTerminology` dry run, first build (554 rows) | the medical site's database (read only) | ok; 554 creates; 76 issues (duplicate 70, duplicate warnings 4, chain 1, conflict 1); not applied |
| 7 | 2026-12-21T18:4xZ | TERMS task 1 (dry run) | same, rebuilt batch (gates ¶81) | the medical site's database (read only) | ok; 483 creates; 1 duplicate (case); rebuilt |
| 8 | 2026-12-21T18:4xZ | TERMS task 1 (dry run) | same, final batch 4f229af2… | the medical site's database (read only) | ok; 483 creates; 0 issues; layer version seen 0 |
| 9 | 2026-12-21T18:42Z | TERMS task 1 (apply) | local `importTerminology` apply, expected version 0 | the medical site's database | applied; 483 created; layer version 1; entries sha256 b2a5e47d… |
| 10 | 2026-12-21T18:50Z | TERMS task 2 step a | transition check: ledger shows no live check or red-team run on rag-med; no operations log holds an open lock | — | clear |
deployment lock: taken
| 11 | 2026-12-21T18:51Z | TERMS step 2 | Vercel filter_project_envs (no decrypt) | rag-med | 88 entries; 44 shared preview names recorded (sha256 25eb1ec1…, equal to the read before plan 08.1-11) |
| 12 | 2026-12-21T18:56Z | TERMS task 2 step d (state V5, v5-terms) | Vercel PATCH env, branch owner-test/08.1-09-rebase (preview only): RAG_CITATIONS true→false, RAG_LEXICAL_SCORING bm25→ts_rank_cd, RAG_RERANKER none→voyage, RAG_SUPPORTED_LANGUAGES it,en→it; POST RAG_TERMINOLOGY=true, RAG_TERMINOLOGY_DENSE=false (iJr1lT1u…, CyQAcEhd…) | rag-med preview (branch-scoped) | ok; shared preview and production entries unchanged |
| 13 | 2026-12-21T18:57Z | TERMS task 2 | Vercel protection bypass generated (automation, note 08.1-12); the branch eval secret is the one rotated in plan 08.1-11 (held privately) | rag-med | ok |
| 14 | 2026-12-21T18:58Z | TERMS task 2 step d | Vercel create deployment c5650a2e on ref owner-test/08.1-09-rebase, target preview | rag-med preview | dpl_FHGRAXEaFwY35YDW8x7wnRuTaNJ7 building |
| 15 | 2026-12-21T18:50Z | TERMS task 2 step e | runner probe V5 (one item, `v5-terms.json`) on dpl_FHGRAXEa… | rag-med preview | exit 0; terminology ok (workspace version 1, 0 matches on this item) |
| 16 | 2026-12-21T18:51Z–19:07Z | TERMS task 2 step f (cap check: $0.00 + about $1.46 < $3.00) | runner run V5 (476 items) through the retry wrapper | rag-med preview; Voyage rerank | exit 0; 476 traces; no resend; valid (terminology ok 476/476; 323 with an expansion) |
| 17 | 2026-12-21T19:08Z | TERMS task 2 step d (state L5, l5-terms) | Vercel PATCH env RAG_RERANKER voyage→local_bm25 (branch, preview only); RAG_RERANK_LOCAL_STATS pool stays | rag-med preview (branch-scoped) | ok |
| 18 | 2026-12-21T19:08Z | TERMS task 2 step d | Vercel create deployment c5650a2e on ref owner-test/08.1-09-rebase, target preview | rag-med preview | dpl_7BzbK7XTfhAVQCYpKbDbjcEURVXK building |
| 19 | 2026-12-21T19:12Z | TERMS task 2 step e | runner probe L5 (one item, `l5-terms.json`) on dpl_7BzbK7XT… | rag-med preview | exit 0; terminology ok |
| 20 | 2026-12-21T19:13Z–19:27Z | TERMS task 2 step f (cap check: about $1.46 + about $0.01 < $3.00) | runner run L5 (476 items) through the retry wrapper | rag-med preview | exit 0; 476 traces; no resend; valid (terminology ok 476/476; 323 with an expansion) |
| 21 | 2026-12-21T19:29Z | TERMS task 2 step j (restore) | Vercel PATCH env, branch owner-test/08.1-09-rebase: RAG_CITATIONS→true, RAG_LEXICAL_SCORING→bm25, RAG_RERANKER→none, RAG_SUPPORTED_LANGUAGES→it,en (the recorded values); RAG_TERMINOLOGY and RAG_TERMINOLOGY_DENSE (created by this plan) parked in development with false (switch off; no delete tool) | rag-med preview (branch-scoped) | ok |
| 22 | 2026-12-21T19:29Z | TERMS task 2 step j | Vercel create deployment f694c327 (branch head) on ref owner-test/08.1-09-rebase | rag-med preview | dpl_HqUoAbFYkyLdiKL5ddQWgB4dPM2o building |
| 23 | 2026-12-21T19:33Z | TERMS task 2 step j | restore probe (one item, no override); Vercel protection bypass revoked | rag-med preview | four values as recorded, terminology disabled; 0 bypasses left |
| 24 | 2026-12-21T19:35Z | TERMS step 3 | rerank token counts from the traces | — | 17,100,300 tokens = $0.86 |
deployment lock: released
