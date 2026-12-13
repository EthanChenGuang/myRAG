# Plan 08.1-33 (revision of 2026-12-09, gates paragraph 59): the sequence, step 4, validation of the composition against production

Executor session: session_01X342sisPyvkxYHEjd5Pw7U, branch `exec/08.1-33` from `exec/08.1-32` @9df8c7eb9. Target: the medical site (Vercel project `rag-med`, Supabase `fsgaeysipkukqoocgzbx`, shown as `e9539992`). Counts, ids, hashes and dollars only.

## Registration

registered before run
gates commit: b11959bd58bd4d35b829149c69044f668a556899
gates file sha256: 4ac945fc3501f2b15b6acb226b356e53164730da973dd0701e453f8785dd26e4
SHA256SUMS sha256: 54bf4ea43177e06627640a0b2964c45a50fa10a16e08fb51045688ff456af4be
results: provisional (no reviewer)
test-split ledger lines added: 0

## What steps 1 to 3 left

ship reading decided: provisional (2026-12-10)
RERANK outcome: none
reranker winner: none
PCHUNK outcome: none
profile winner: legacy
sequence base after step 3: s3-base
built profiles: 1 purged: 1 kept: 0
adopted components: 0
S4 components better: 0
S4 composition: none

S4-ALL: not run (precondition)
S4 note: nothing passed
validation outcome: none

- Step 2 adopted no reranker (production's Voyage `rerank-3` stays; `S2-VOYL` failed on one slice, `S2-LOC` failed) and step 3 adopted no profile (dense guard failed, the profile purged). Nothing passed, so there is no composition to validate: no preview change, no run and no spend (G33-1, task 1).

## The owner's production decisions (task 3)

production decision publish write: not now (2026-12-13)

- Owner's words in this session, 2026-12-13: 「发布写入开关：暂不改，保持 active」. Production keeps `RAG_CHUNKING_PUBLISH_WRITE=active`. No component was adopted, so no component line is asked (G33-7). No line for keyword search.
- hand-off: `handoffs/08.1-33-production-decisions.md`.

## Closing

nothing activated: yes
production values unchanged: yes

- No preview or production value was changed by this plan; production `dpl_EPHTKogQ…` at `c5650a2e`. No run, no upload (nothing to archive under `medical/phase-08.1/seq/s4/`). Spend $0.00.

validation step recorded
