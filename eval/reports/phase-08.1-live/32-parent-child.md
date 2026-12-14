# Plan 08.1-32 (revision of 2026-12-09, gates paragraph 59): the sequence, step 3, parent-child chunking profiles

Executor session: session_01X342sisPyvkxYHEjd5Pw7U, branch `exec/08.1-32` from `exec/08.1-31` @337e29ce. Target: the medical site's database (Supabase `fsgaeysipkukqoocgzbx`, shown as `e9539992`) and Vercel project `rag-med` (team `chenguangregisit-1979`). Counts, ids, hashes and dollars only.

## Registration

registered before run
gates commit: 309aeab1d56da0118114783158e8a533fda6ff89
gates file sha256: 3b12838ce183332e201127fd03e514a09f39a0d9b9d9c93ddf46b7604607f6d5
SHA256SUMS sha256: 852f3b621c0f92cb473d121df2f5c8e35c7f9fee746744bc1e46054ed434c184
results: provisional (no reviewer)
test-split ledger lines added: 0
E1 evaluation use: allowed (2026-11-29)
E3 evaluation use: allowed (2026-11-30)
E4 evaluation use: allowed (2026-11-30)

## What step 2 left

RERANK outcome: none
reranker winner: none
sequence base after step 2: s2-base
PCHUNK cap approved: $6.00 (2026-12-10)

## Free reads (label LIVE-32)

LIVE-32 step 1 estimate: $0.00 (read; ledger; items=0; certain; read-only; run=ledger-read)
LIVE-32 step 1 actual: $0.00
LIVE-32 step 2 estimate: $0.00 (read; vercel; items=0; certain; read-only; run=values-read)
LIVE-32 step 2 actual: $0.00
LIVE-32 step 3 estimate: $0.00 (read; supabase; items=0; certain; read-only; run=registry-reads)
LIVE-32 step 3 actual: $0.00

transition check: clear (2026-12-12T15:15Z)
production values read: 42 names sha256 5c60c29ec9e5de453068668ec7b577f226739ad6a8fd2adf39424585f81a710e
publish write on production: active
profiles in the registry: 7
retired profiles: 6
retired profile med-c2-struct2048: child=300 parent=structure/2048 doc type=general
retired profile med-b2-fixed2048: child=300 parent=fixed/2048 doc type=general
retired profile med-d2-qrd2048: child=300 parent=structure/2048 doc type=general
migration 1027: applied
phase 9 request 22: met on trunk (migration 1027)
index before build: chunk rows=50604 vector index bytes=307331072 database bytes=8255379123 compute=Small
activation blocked by: 222 documents without stored parse output in 1 tenants

- Registry: 7 distinct profile ids (`legacy`, active for six doc types, and six retired `med-*` ids: the three of 2026-12-04 and their `2` copies). The retired rows are the parameters the new `med-c3-struct2048`, `med-b3-fixed2048` and `med-d3-qrd2048` copy. Production values: the 42 names read for plans 08.1-30/31, unchanged on 2026-12-10 (`RAG_CHUNKING_PUBLISH_WRITE=active`, so a publish writes only the active profile). Compute read from the Management API add-ons: `Small` (2 cores, 2 GB). The 222 documents without stored parse output belong to one tenant (the red-team organisation), as the inventory counted.

## The owner's word (task 1)

profiles to build: 1 (2026-12-12)

Owner's words in this session, 2026-12-12: 「父子块先建一个」. Files of step 3: gates paragraph 62.

gates commit: b11959bd58bd4d35b829149c69044f668a556899
gates file sha256: 4ac945fc3501f2b15b6acb226b356e53164730da973dd0701e453f8785dd26e4
SHA256SUMS sha256: 54bf4ea43177e06627640a0b2964c45a50fa10a16e08fb51045688ff456af4be

## The owner's start (task 2)

PCHUNK owner start: 2026-12-12
PCHUNK step 1 estimate: $1.00 (database write; supabase; items=1015; uncertain; site change; run=profile-builds)

Owner's words in this session, 2026-12-12: 「开始建父子块配置 med-c3-struct2048，上限 6」. The profile is created and built by the owner at the owner's desk (the session holds no service-role key); the session gives the commands and reads their counts. The estimate is the session's (embeddings of the new children through the router); the dry run gives the projected cost.

## Profile created and dry run (owner's desk)

profile med-c3-struct2048: status=building child=300 parent=structure/2048
LIVE-32 step 4 estimate: $0.00 (dry run; supabase; items=1015; certain; read-only; run=dry-run-c3)
dry run med-c3-struct2048: documents=1015 gaps=0 projected cost=$2.68
dry run opened a run: no
LIVE-32 step 4 actual: $0.00

- Both commands were run by the owner on main `e48361dd` against the medical database and relayed by the dispatcher (2026-12-13). `create` printed the warning `top_k_parent_over_budget` and then `23505` (unique violation): the profile had already been created on 2026-12-12 at 15:50Z by the first `create`; the read of 2026-12-13 shows one row, `building`, child 300, parent structure/2048, doc type `general`, no rows in `document_chunks` and no row in `chunking_build_runs` for it (so the dry run opened no run).
- Dry run figures: 1015 documents, 9,896 parents, 178,046 children, 133.8M tokens, embedding profile `openai-3-small-1536`, no document without parse output, estimated $2.68.
- `top_k_parent_over_budget`: top-k times 2048 parent tokens exceeds the 6,000-token context budget, so assembly keeps only as many parents as fit (about two of 2,048 tokens). It is a warning of the profile validator, the same parameters carried it on 2026-12-04, and paragraph 59 changes no budget; the run configuration is not changed for it.
- Size: 178,046 children against 34,436 serving rows is about 5.2 times the serving index (paragraph 59 assumed "about as many"). On the `Small` compute (2 GB) the HNSW index would grow from about 0.3 GB to about 1.8 GB; the debug record of 2026-12-04 saw a 2.2 GB HNSW index that did not fit 1 GB of shared buffers make the dense leg short and slow. The guard after the build reads exactly this; the owner is told before the build.
- Owner's choice, typed in the dispatcher session and relayed on 2026-12-13 (information, not a start in this session): 「先临时升到 Medium 再跑正式切块」 — the medical database is raised to `Medium` compute before the build, and goes back to `Small` after the readings of step 3 (to be confirmed in the closing block: `compute back to Small: <yes|no>`).

## Build attempt 1 (owner's desk, 2026-12-13, Medium compute)

- Run `612756bf-591a-4d5f-bac2-d12919b630ed`: failed with `embed_failed` before any document (0 written, 0 gaps); the profile stays `building`. Medium compute confirmed by a read of the Management API add-ons (`compute_instance: Medium`, status `ACTIVE_HEALTHY`).
- Cause, from the code: with `RAG_EMBEDDING_PROFILES` off the profile (storage `legacy_column`) embeds through `embedBatch`, which calls OpenAI unless `RAG_OPENAI_EMBEDDINGS_VIA=openrouter` (then it needs `OPENROUTER_API_KEY`); the site runs with `RAG_OPENAI_EMBEDDINGS_VIA=openrouter`, and its `OPENAI_API_KEY` is a placeholder. The rechunk job hides the provider's message behind `embed_failed`. A read-only probe (`eval-medical/phase-08.1/scripts/s32_embed_probe.ts`: variable names set/not set, the host used, one embedding of the word "test") prints the provider's status and message; run by the owner with the same `.env.local`.
- The probe, run by the owner (relayed by the dispatcher, 2026-12-13): the local `.env.local` held a second `RAG_OPENAI_EMBEDDINGS_VIA=openai` line that overrode `openrouter` (OpenAI then answered 429 `credit_balance_exhausted`), and a stale duplicate `OPENROUTER_API_KEY` line (401 "API key expired"). The owner removed the duplicates and resumed run `612756bf…` on Medium compute.

## Build (owner's desk, 2026-12-13, Medium compute)

build med-c3-struct2048: run=612756bf-591a-4d5f-bac2-d12919b630ed documents=1015 children=178046 parents=9896
coverage med-c3-struct2048: with children=1015 of 1015
evidence documents med-c3-struct2048: with children=1015 of 1015
PCHUNK step 1 actual: $2.68

- Read of 2026-12-13 (Management API, read statements only): run `612756bf…` `completed`, 1015 of 1015 documents; 178,046 rows in `document_chunks` for the profile, status `variant`, every one with a vector; 9,896 rows in `document_parents`. The registry row of the profile still reads `building`. The vector index grew from 307,331,072 to 1,121,959,936 bytes. The actual is the dry run's projection; the provider's bill was not read.

## The guard (PCHUNK step 2)

PCHUNK step 2 estimate: $0.05 (runner; e1+e3+e4; items=20; certain; no site change; run=guard-samples)
dense guard after med-c3-struct2048: limit=75 median=64 errors=0
dense guard med-c3-struct2048: fails
PCHUNK step 2 actual: $0.05

- The sample of 20 on the reference state (preview `dpl_3UKofyxoMMyGACAuUmxGQAmeATKG`, values of `s3-base`): 18 of 20 requests had fewer dense candidates than the limit (p10 32, min 13); search p50 1004 ms, p95 1868 ms (step 1 read 419/751 ms on production with the dense leg full). The lexical leg stayed full (median 75). The limit is 75 and nine tenths of it 67.5: the guard fails.
- After a failing guard nothing more is built or run. Production answers from the same vector index, so production's dense search is short now; the owner was told at once and asked to retire and purge `med-c3-struct2048` (task 3's cleanup, now).

S3-REF.1: not run (precondition)
S3-REF.1 precondition: dense guard
S3-REF.2: not run (precondition)
S3-REF.2 precondition: dense guard
S3-REF.3: not run (precondition)
S3-REF.3 precondition: dense guard
S3-C3: not run (precondition)
S3-C3 precondition: dense guard
S3-B3: not run (owner decision)
S3-D3: not run (owner decision)
S3-CO: not run (precondition)
S3-CO precondition: dense guard
S3-E: not run (precondition)
S3-E precondition: dense guard
hand-off written: handoffs/08.1-32-dense-guard.md

## Restore (2026-12-13)

preview restored: yes
deployment lock: released

- Preview `RAG_LEXICAL_SCORING` back to `bm25`; preview `RAG_RERANKER` back to `none`; `RAG_PARENT_CHILD` was never set (the guard failed before state `s3-pc`). Preview redeployed from `dpl_AB3Gk…` (commit `f694c327`) as `dpl_8JEgw2fJ13pGJEXX2ZgwwwCBDtEA`. The automation bypass `JXVv…` is revoked (0 left), so no restore probe was sent; the values were read back from Vercel. The preview `RAG_EVAL_SECRET` keeps its rotated value.

## Readings, winner and cleanup (task 3)

profile winner: legacy
sequence base after step 3: s3-base
PCHUNK outcome: none
follows: step 4 opens on s3-base; the serving chunks stay

- The guard failed, so no arm ran and no reading exists; the four lines are written all the same (G32-6).

cleanup route decided: trunk command (2026-12-13)
hand-off written: handoffs/08.1-32-cleanup.md
cleanup owner start: 2026-12-13
LIVE-32 step 5 estimate: $0.00 (read; supabase; items=0; certain; read-only; run=cleanup-reads)
variant rows after cleanup: 0
not-current rows after cleanup: 541
parents of variants after cleanup: 0
vector index bytes after cleanup: 307290112
database bytes after cleanup: 8368117427
LIVE-32 step 5 actual: $0.00
destructive action logged: yes
backup note: none, accepted by the owner
built profiles: 1 purged: 1 kept: 0

- The owner ran at his desk, 2026-12-13, on the session's request after the failed guard: `usage` (before: inactive profile rows 178,046, parents 9,896, vector index 1,121,959,936 bytes, database 9,498,998,451 bytes); `retire med-c3-struct2048` report, then `--apply --database-host fsgaeysipkukqoocgzbx.supabase.co` (blockers none, build runs cancelled 0, status `retired`); `purge --profile med-c3-struct2048 --doc-type general --tenant <eval tenant>` report, then `--apply` (102 batches, deleted 178,046 chunks with vector and 9,896 parents, lexical rows folded 356,078, remaining 0); `REINDEX INDEX CONCURRENTLY public.idx_document_chunks_embedding`, `VACUUM (ANALYZE)` on `document_chunks` and `document_parents`; `rag:lexstats -- check` (ready, chunks 34,434, `clean=true`); `usage` again (the counts above). The other HNSW indexes the purge listed hold no row of this profile (`chunk_embeddings=0`) and were not reindexed.
- The session's own read after cleanup (Management API, read statements only): 0 rows of the profile, 0 parents, registry status `retired`, vector index 307,290,112 bytes, database 8,368,117,427 bytes. The not-current count is the purge command's (541); it counts by its own classes.
- Backup: no point-in-time recovery on the project (`pitr_enabled=false`); 12 daily backups exist. The owner ran the purge after being told it cannot be undone.
- The database bytes fall back from 9.50 GB only to 8.37 GB without a `VACUUM FULL`, a separate owner decision (not asked).

## Closing

LIVE-32 step 6 estimate: $0.00 (read; supabase+vercel; items=0; certain; read-only; run=closing-reads)
active profile unchanged: yes
LIVE-32 step 6 actual: $0.00
PCHUNK spend: $2.73
nothing activated: yes
production values unchanged: yes
compute back to Small: yes

- Registry read: `legacy` is the active profile for every doc type, as before; no `activate`, `record-decision` or rollout. Production `dpl_EPHTKogQ…` at `c5650a2e` throughout; no production entry edited.
- Spend: the owner's build at the dry run's projection, $2.68, plus the guard sample, $0.05; $2.73 of the $6.00 cap.
- Compute back to `Small` by the owner on 2026-12-13; read from the Management API add-ons (`ci_small`, `ACTIVE_HEALTHY`, shared_buffers 512MB, dense index 307,290,112 bytes).
- The guard's run directory is local only (git-ignored).

- medical DB password rotated (owner, 2026-12-13): the password had appeared in plain text in the session transcript; the owner reset it (relayed by the dispatcher).

parent-child step recorded
