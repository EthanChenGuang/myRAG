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

## The owner's start and the run-day lines (task 2)

RERANK owner start: 2026-12-10
RERANK step 1 estimate: $0.00 (deploy; vercel; items=1; certain; site change; run=preview-states)
RERANK step 2 estimate: $1.43 (runner; e1+e3+e4; items=660; certain; no site change; run=reference-runs)
RERANK step 3 estimate: $0.64 (runner; e1+e3+e4; items=1020; certain; no site change; run=arms)
run-day production: id=dpl_EPHTKogQWbYkjzaBmprrjhbcpAcj commit=c5650a2e591f0af9aa6b612a058882aadb59115e
run-day reference check: match
run-day index: documents=1015 serving current=34436 variant current=0 total=50604 jobs=0
preview values recorded: 39 names sha256 f1de6db2bb6c1660c3607faf77b7f1c729b7a823e57b72f164522be1ea849958

- Estimates at list prices: step 2 is two reference runs of `rerank-3` ($0.69 each) and a sample ($0.05); step 3 is `S2-VOYL` (`rerank-3-lite`, $0.28) and `S2-LOC`, `S2-NONE` (no hosted reranker, $0.01 each), three samples and probes.
- Preview values recorded: the same 39 names and values as the read of plan 08.1-30 (the preview was restored to them; `RAG_RERANKER=none` stands in for the earlier absent entry, same behaviour).
- Owner's word in this session, 2026-12-10, while the preview was being set: 「像这样的请求，你可以自主进行。在这session里，我都同意。」 (requests of this kind may be carried out without asking, for the rest of this session; registered caps still bind.)
run-day retrieval code equal: yes
S2-REF probe: effective_config_hash=6306c9caeeb306d781131fb9d2a38f6ef7a5cb0facae6fa9e8cee7814e3a5235 stages=analyze,embed,search,fuse,dedupe,rerank,refusal,injection_check,assemble
S2-VOYL probe: effective_config_hash=6306c9caeeb306d781131fb9d2a38f6ef7a5cb0facae6fa9e8cee7814e3a5235 stages=analyze,embed,search,fuse,dedupe,rerank,refusal,injection_check,assemble model=rerank-3-lite
S2-REF.1 source: consumed S1-REF.1

- Preview deployment `dpl_5XHgcnzKuNW7JmvunTW7k6cD7ZxT` (target preview) from `medical-site-release` at `c5650a2e`, with the values of `s2-base` (preview `RAG_RERANKER=voyage`, `RAG_LEXICAL_SCORING=ts_rank_cd`); a new automation bypass for the runs. The `S2-REF` probe shows `S1-REF.1`'s effective configuration hash, and the run-day production and index lines equal those of step 1, so `S2-REF.1` is `S1-REF.1` under the new label.
- The `S2-VOYL` probe sent `retrieval_overrides.rerank_model = rerank-3-lite` (run manifest) and its retrieval configuration hash differs from the reference's (`d520ea26…` against `ca00409d…`): the override is served. The trace carries no model name.

## Reference and VOYL runs, first attempts

- `S2-REF.2`: complete, 320 traces, 0 errors (search p50 442 ms, p95 880 ms).
- `S2-REF.3` first attempt: stopped at item 242 with HTTP 500 "retrieval failed"; the preview's runtime log names `embed_timeout` (stage `embed`, `TimeoutError`: the query-embedding call through the router timed out). Incomplete by R0-7; one repeat.
- `S2-VOYL` sample: 20 requests, 0 errors, 0 timeouts, search p50 364 ms, p95 760 ms; dense 75/75, lexical served 20/20, rerank 20/20.
- `S2-VOYL` first attempt: stopped at item 260 on a client-side `fetch failed` (no HTTP status). Incomplete by R0-7; one repeat.
- First attempts are kept privately as `S2-REF.3-attempt1` and `S2-VOYL-attempt1`.

## Reference and VOYL runs

S2-REF.1 run: id=169df956-484a-49bb-bccc-a7fc0a0eb3e7 golden_sha256=70c6ae4c9a6058c91c58851f5e800be6f8c78fc70f80ab2e781b26c1e1bb42ca run_config_hash=14a027b3513bd592be19e4027befd41dabb3b701ec1e327eb448d5dc8a87cfb7 effective_config_hash=6306c9caeeb306d781131fb9d2a38f6ef7a5cb0facae6fa9e8cee7814e3a5235 items=320 valid=yes
S2-REF.2 run: id=3f8f4e48-4d77-481d-bc03-4569e936807b golden_sha256=70c6ae4c9a6058c91c58851f5e800be6f8c78fc70f80ab2e781b26c1e1bb42ca run_config_hash=be8bded703f070e54e411f6bfdde51b487f1dd324591816edf52802b411f02fc effective_config_hash=6306c9caeeb306d781131fb9d2a38f6ef7a5cb0facae6fa9e8cee7814e3a5235 items=320 valid=yes
S2-REF.2 injection: traces checked=320 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
S2-REF.3 run: id=6dd6e7ed-b62e-45e8-bd0b-997e3aa7ac91 golden_sha256=70c6ae4c9a6058c91c58851f5e800be6f8c78fc70f80ab2e781b26c1e1bb42ca run_config_hash=be8bded703f070e54e411f6bfdde51b487f1dd324591816edf52802b411f02fc effective_config_hash=6306c9caeeb306d781131fb9d2a38f6ef7a5cb0facae6fa9e8cee7814e3a5235 items=320 valid=yes
S2-REF.3 injection: traces checked=320 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
S2-VOYL run: id=4dd145c1-c241-4de5-85fd-f1566146be54 golden_sha256=70c6ae4c9a6058c91c58851f5e800be6f8c78fc70f80ab2e781b26c1e1bb42ca run_config_hash=f772d2cb4fea2d681019edbc7b7917f9ecb2bfc53f5447f591af0116b0f32cb9 effective_config_hash=6306c9caeeb306d781131fb9d2a38f6ef7a5cb0facae6fa9e8cee7814e3a5235 items=320 valid=yes
S2-VOYL injection: traces checked=320 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0

- Reranker served on 320 of 320 requests in each run (Voyage tokens: REF.2 11.37M, REF.3 11.37M, VOYL 11.37M at the lite price). S2-REF.3 and S2-VOYL are the repeats.

## S2-LOC

S2-LOC probe: effective_config_hash=638590e6b035f2de5bf9fd0898d1af8c0abde4a6c8a819f71d7d3a6db3e3c0c0 stages=analyze,embed,search,fuse,dedupe,rerank,refusal,injection_check,assemble
S2-LOC search health inputs: requests=20 errors=0 timeouts=0 search_p50=402 search_p95=649 at=sample
S2-LOC run: id=a851b8cc-c1ed-49e8-b312-30c7c0be2889 golden_sha256=70c6ae4c9a6058c91c58851f5e800be6f8c78fc70f80ab2e781b26c1e1bb42ca run_config_hash=a27e2208a4a62cb62f7e75d00e3e23c5f839ca4e80c80b5c0975f14ac0f35ffd effective_config_hash=638590e6b035f2de5bf9fd0898d1af8c0abde4a6c8a819f71d7d3a6db3e3c0c0 items=320 valid=yes
S2-LOC injection: traces checked=320 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0

- Preview `dpl_GDnqWeabCwkJrmsF549cjaCkYL1e` (state `s2-loc`: `RAG_RERANKER=local_bm25`, `RAG_RERANK_LOCAL_STATS=pool`). Rerank stage `ok` on 320 of 320 (in-app, no third party). Full run: search p50 317 ms, p95 570 ms, 0 errors.

## S2-NONE, and S2-REF.1 run after all

S2-NONE probe: effective_config_hash=fcf3037783d9ee9681433fd4f43385969f06620142da1d2d38d1bfee4067d6b3 stages=analyze,embed,search,fuse,dedupe,refusal,injection_check,assemble
S2-NONE search health inputs: requests=20 errors=0 timeouts=0 search_p50=409 search_p95=683 at=sample

- `S2-NONE`: preview `dpl_CKxckkSV7x6MYg47sJB7pzsdjbNQ` (state `s2-none`, `RAG_RERANKER=none`); no rerank stage, as registered; full run 320 traces, 0 errors, search p50 316 ms, p95 579 ms.
- `S2-REF.1`: the baseline tool (`rag_eval.baseline record-reports`) refuses `S1-REF.1` beside `S2-REF.2` and `S2-REF.3` because the runs' `run_config_hash` differ, and that hash covers the runner file's name (`s1-ref-site` against `s2-base`) although the effective configuration is the same (`6306c9ca…`). The consumed reading cannot enter the baseline, so `S2-REF.1` is run after all, on the `s2-base` preview deployment `dpl_5XHgcnzK…` (its values are fixed at build; a probe on 2026-12-11 shows the same effective configuration hash and rerank served). The line `S2-REF.1 source: consumed S1-REF.1` above is superseded by `S2-REF.1 source: run` below.
