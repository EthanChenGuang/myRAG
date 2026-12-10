# Plan 08.1-31 (revision of 2026-12-09, gates paragraph 59): the sequence, step 2, rerankers against production

Executor session: session_01X342sisPyvkxYHEjd5Pw7U, branch `exec/08.1-31` from `exec/08.1-30` @bd56cfa9. Target: the medical site's database (Supabase `fsgaeysipkukqoocgzbx`, shown as `e9539992`) and Vercel project `rag-med` (team `chenguangregisit-1979` since 2026-12-10). Counts, ids, hashes and dollars only.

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
E1 customer data: pending (2026-11-30)

## What step 1 left

step 1 record: 30-keyword.md
KW outcome: read
sequence base after step 1: s1-ref-site
step 1 dense leg: full
step 1 lexical leg: healthy

## Free reads (label LIVE-31)

LIVE-31 step 1 estimate: $0.00 (read; ledger; items=0; certain; read-only; run=ledger-read)
LIVE-31 step 1 actual: $0.00
LIVE-31 step 2 estimate: $0.00 (read; vercel; items=0; certain; read-only; run=values-read)
LIVE-31 step 2 actual: $0.00
LIVE-31 step 3 estimate: $0.00 (read; web; items=0; certain; read-only; run=prices-read)
LIVE-31 step 3 actual: $0.00

transition check: clear (2026-12-10T21:25Z)
production values read: 42 names sha256 5c60c29ec9e5de453068668ec7b577f226739ad6a8fd2adf39424585f81a710e
voyage key on the preview: set
cohere key on the preview: not set
price rerank-3: $0.05 per million tokens (2026-12-10)
price rerank-3-lite: $0.02 per million tokens (2026-12-10)
rerank prices read: voyage yes cohere no (2026-12-10)

- Prices from Voyage's own pricing page on the day; the page also states the first 200 million tokens of `rerank-3` and `rerank-3-lite` are free per account, so the dollars of this record are list-price estimates and the billed amount may be lower. Cohere's prices were not read: Cohere is not run.
- The production values are the 42 names read for plan 08.1-30 (unchanged; the hash covers names and non-secret values).

## The owner's words (task 1)

RERANK cap approved: $6.00 (2026-12-10)
cohere arm decided: not run (2026-12-10)
refusal reading decided: measured, not applied (2026-12-10)
lexical ablation decided: not run (2026-12-10)
sequence continues: yes (not asked)

Owner's words in this session, 2026-12-10: 「开始重排对比，上限 6」, then 「不测 Cohere，拒答阈值只测不用」. Files of step 2: gates paragraph 61.
