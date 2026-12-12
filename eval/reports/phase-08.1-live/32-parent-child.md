# Plan 08.1-32 (revision of 2026-12-09, gates paragraph 59): the sequence, step 3, parent-child chunking profiles

Executor session: session_01X342sisPyvkxYHEjd5Pw7U, branch `exec/08.1-32` from `exec/08.1-31` @337e29ce. Target: the medical site's database (Supabase `fsgaeysipkukqoocgzbx`, shown as `e9539992`) and Vercel project `rag-med` (team `chenguangregisit-1979`). Counts, ids, hashes and dollars only.

## Registration

registered before run
gates commit: 309aeab1d56da0118114783158e8a533fda6ff89
gates file sha256: 3b12838ce183332e201127fd03e514a09f39a0d9b9d9c93ddf46b7604607f6d5
SHA256SUMS sha256: 852f3b621c0f92cb473d121df2f5c8e35c7f9fee746744bc1e46054ed434c184
results: provisional (no reviewer)
test-split ledger lines added: 0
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
