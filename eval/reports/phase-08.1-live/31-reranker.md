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
- The recorded preview values are the same 39 names and values as the read of plan 08.1-30 (the preview was restored to them; `RAG_RERANKER=none` stands in for the earlier absent entry, same behaviour).
- Owner's word in this session, 2026-12-10, while the preview was being set: 「像这样的请求，你可以自主进行。在这session里，我都同意。」 (requests of this kind may be carried out without asking, for the rest of this session; registered caps still bind.)
run-day retrieval code equal: yes
S2-REF probe: effective_config_hash=6306c9caeeb306d781131fb9d2a38f6ef7a5cb0facae6fa9e8cee7814e3a5235 stages=analyze,embed,search,fuse,dedupe,rerank,refusal,injection_check,assemble
- Superseded line: S2-REF.1 source was first written as consumed S1-REF.1.

- Preview deployment `dpl_5XHgcnzKuNW7JmvunTW7k6cD7ZxT` (target preview) from `medical-site-release` at `c5650a2e`, with the values of `s2-base` (preview `RAG_RERANKER=voyage`, `RAG_LEXICAL_SCORING=ts_rank_cd`); a new automation bypass for the runs. The `S2-REF` probe shows `S1-REF.1`'s effective configuration hash, and the run-day production and index lines equal those of step 1, so `S2-REF.1` is `S1-REF.1` under the new label.
- The `S2-VOYL` probe sent `retrieval_overrides.rerank_model = rerank-3-lite` (run manifest) and its retrieval configuration hash differs from the reference's (`d520ea26…` against `ca00409d…`): the override is served. The trace carries no model name.

## Reference and VOYL runs, first attempts

- `S2-REF.2`: complete, 320 traces, 0 errors (search p50 442 ms, p95 880 ms).
- `S2-REF.3` first attempt: stopped at item 242 with HTTP 500 "retrieval failed"; the preview's runtime log names `embed_timeout` (stage `embed`, `TimeoutError`: the query-embedding call through the router timed out). Incomplete by R0-7; one repeat.
S2-VOYL search health inputs: requests=20 errors=0 timeouts=0 search_p50=364 search_p95=760 at=sample
- `S2-VOYL` sample: 20 requests, 0 errors, 0 timeouts, search p50 364 ms, p95 760 ms; dense 75/75, lexical served 20/20, rerank 20/20.
- `S2-VOYL` first attempt: stopped at item 260 on a client-side `fetch failed` (no HTTP status). Incomplete by R0-7; one repeat.
- First attempts are kept privately as `S2-REF.3-attempt1` and `S2-VOYL-attempt1`.

## Reference and VOYL runs

- Superseded (the consumed reading): S2-REF.1 as S1-REF.1, id=169df956-484a-49bb-bccc-a7fc0a0eb3e7 golden_sha256=70c6ae4c9a6058c91c58851f5e800be6f8c78fc70f80ab2e781b26c1e1bb42ca run_config_hash=14a027b3513bd592be19e4027befd41dabb3b701ec1e327eb448d5dc8a87cfb7 effective_config_hash=6306c9caeeb306d781131fb9d2a38f6ef7a5cb0facae6fa9e8cee7814e3a5235 items=320 valid=yes
S2-REF.2 run: id=3f8f4e48-4d77-481d-bc03-4569e936807b golden_sha256=70c6ae4c9a6058c91c58851f5e800be6f8c78fc70f80ab2e781b26c1e1bb42ca run_config_hash=be8bded703f070e54e411f6bfdde51b487f1dd324591816edf52802b411f02fc effective_config_hash=6306c9caeeb306d781131fb9d2a38f6ef7a5cb0facae6fa9e8cee7814e3a5235 items=320 valid=yes
S2-REF.2 injection: traces checked=320 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
S2-REF.3 run: id=6dd6e7ed-b62e-45e8-bd0b-997e3aa7ac91 golden_sha256=70c6ae4c9a6058c91c58851f5e800be6f8c78fc70f80ab2e781b26c1e1bb42ca run_config_hash=be8bded703f070e54e411f6bfdde51b487f1dd324591816edf52802b411f02fc effective_config_hash=6306c9caeeb306d781131fb9d2a38f6ef7a5cb0facae6fa9e8cee7814e3a5235 items=320 valid=yes
S2-REF.3 injection: traces checked=320 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
S2-REF.1 source: run
S2-REF.1 run: id=6c696101-67f5-4071-b429-a81955b4b510 golden_sha256=70c6ae4c9a6058c91c58851f5e800be6f8c78fc70f80ab2e781b26c1e1bb42ca run_config_hash=be8bded703f070e54e411f6bfdde51b487f1dd324591816edf52802b411f02fc effective_config_hash=6306c9caeeb306d781131fb9d2a38f6ef7a5cb0facae6fa9e8cee7814e3a5235 items=320 valid=yes
S2-REF.1 injection: traces checked=320 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
- `S2-REF.1` here is the fresh run of 2026-12-11 on the `s2-base` deployment `dpl_5XHgcnzK…` (see the section "S2-NONE, and S2-REF.1 run after all"); placed beside the other reference runs of the same deployment state.
S2-VOYL probe: effective_config_hash=6306c9caeeb306d781131fb9d2a38f6ef7a5cb0facae6fa9e8cee7814e3a5235 stages=analyze,embed,search,fuse,dedupe,rerank,refusal,injection_check,assemble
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
S2-NONE run: id=3600223d-ef7e-40bd-b72a-556da2a3eb56 golden_sha256=70c6ae4c9a6058c91c58851f5e800be6f8c78fc70f80ab2e781b26c1e1bb42ca run_config_hash=dab17464b2fbab4d32c1e316dd93fff9f35d7c8ef664f52a8bfb1c42cd694dd7 effective_config_hash=fcf3037783d9ee9681433fd4f43385969f06620142da1d2d38d1bfee4067d6b3 items=320 valid=yes
S2-NONE injection: traces checked=320 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0

- `S2-NONE`: preview `dpl_CKxckkSV7x6MYg47sJB7pzsdjbNQ` (state `s2-none`, `RAG_RERANKER=none`); no rerank stage, as registered; full run 320 traces, 0 errors, search p50 316 ms, p95 579 ms.
- `S2-REF.1`: the baseline tool (`rag_eval.baseline record-reports`) refuses `S1-REF.1` beside `S2-REF.2` and `S2-REF.3` because the runs' `run_config_hash` differ, and that hash covers the runner file's name (`s1-ref-site` against `s2-base`) although the effective configuration is the same (`6306c9ca…`). The consumed reading cannot enter the baseline, so `S2-REF.1` is run after all, on the `s2-base` preview deployment `dpl_5XHgcnzK…` (its values are fixed at build; a probe on 2026-12-11 shows the same effective configuration hash and rerank served). The line `S2-REF.1 source: consumed S1-REF.1` above is superseded by `S2-REF.1 source: run` below.


S2-COH: not run (owner decision)
S2-NOKW: not run (owner decision)
S2-ITER: not run (precondition)
S2-ITER precondition: dense leg full

## The readings (task 3)

S2-REF baseline: sha256 c33f656b0667e8ba4afaed72128c6ee4e0e82b1a2b2d2de8f746be3f5b839f62
S2-REF run-to-run: differs
S2-REF spread: recall_at_5=0.000000 recall_at_10=0.000000 mrr=0.000313 correct_refusal_rate=0.000000 false_refusal_rate=0.000000
S2-REF items differing between runs: 89 of 320
S2-REF stability: stable
S2-REF search health inputs: requests=960 errors=0 timeouts=0 search_p50=387 search_p95=742 at=runs
search health S2-REF: pass
search stage budget S2-REF: inside (400 ms)
S2-REF.1 dense candidates: limit=75 median=75 p10=75 min=75 below_limit=0 of 320
dense leg: full
lexical leg served: 320 of 320
injection check in the base: drop
S2-REF latency spread: p50=81 p95=245
S2-VOYL vs S2-REF language:it recall_at_10: no difference shown diff=+0.002 ci=[-0.009, +0.011]
S2-VOYL vs S2-REF recall_at_5: no difference shown diff=+0.006 ci=[-0.008, +0.021]
S2-VOYL vs S2-REF recall_at_10: no difference shown diff=+0.002 ci=[-0.009, +0.011]
S2-VOYL vs S2-REF mrr: no difference shown diff=-0.001 ci=[-0.021, +0.020]
S2-VOYL vs S2-REF correct_refusal_rate: no difference shown diff=+0.000 ci=[+0.000, +0.000]
S2-VOYL vs S2-REF false_refusal_rate: no difference shown diff=+0.000 ci=[+0.000, +0.000]
S2-VOYL report means: recall_at_10=0.725 mrr=0.587
S2-VOYL refusal in force: correct_refusal_rate=0.648 false_refusal_rate=0.109
S2-VOYL gate inputs: worst_slice=-0.023 shown_worse=0 p50=1017 p95=1420 limit_p50=1162 limit_p95=2000 ni_lower=-0.009
S2-LOC vs S2-REF language:it recall_at_10: shown worse diff=-0.413 ci=[-0.469, -0.357]
S2-LOC vs S2-REF recall_at_5: shown worse diff=-0.451 ci=[-0.508, -0.393]
S2-LOC vs S2-REF recall_at_10: shown worse diff=-0.413 ci=[-0.469, -0.357]
S2-LOC vs S2-REF mrr: shown worse diff=-0.432 ci=[-0.484, -0.379]
S2-LOC vs S2-REF correct_refusal_rate: no difference shown diff=+0.000 ci=[+0.000, +0.000]
S2-LOC vs S2-REF false_refusal_rate: no difference shown diff=+0.000 ci=[+0.000, +0.000]
S2-LOC report means: recall_at_10=0.310 mrr=0.156
S2-LOC refusal in force: correct_refusal_rate=0.648 false_refusal_rate=0.109
S2-LOC gate inputs: worst_slice=-0.465 shown_worse=3 p50=750 p95=1041 limit_p50=1162 limit_p95=2000 ni_lower=-0.469
S2-NONE vs S2-REF language:it recall_at_10: shown worse diff=-0.228 ci=[-0.277, -0.182]
S2-NONE vs S2-REF recall_at_5: shown worse diff=-0.265 ci=[-0.320, -0.212]
S2-NONE vs S2-REF recall_at_10: shown worse diff=-0.228 ci=[-0.277, -0.182]
S2-NONE vs S2-REF mrr: shown worse diff=-0.274 ci=[-0.321, -0.227]
S2-NONE vs S2-REF correct_refusal_rate: no difference shown diff=+0.000 ci=[+0.000, +0.000]
S2-NONE vs S2-REF false_refusal_rate: no difference shown diff=+0.000 ci=[+0.000, +0.000]
S2-NONE report means: recall_at_10=0.495 mrr=0.314
S2-NONE refusal in force: correct_refusal_rate=0.648 false_refusal_rate=0.109
S2-NONE gate inputs: worst_slice=-0.277 shown_worse=3 p50=638 p95=921 limit_p50=1162 limit_p95=2000 ni_lower=-0.277
gated slices: 19 reported only: 0 (minimum 30 items)
search health S2-VOYL: pass
search health S2-LOC: pass
S2-VOYL gate: fail (slice)
S2-LOC gate: fail (slice)
reranker winner: none
reranker winner without a third party: none
sequence base after step 2: s2-base
RERANK outcome: none
follows: step 3 opens on s2-base; production's reranker stays
production reranker reading: helps
customer data decision needed: E1

- The baseline needed `--allow-spread`: MRR on `category:general` differs by 0.0004 between the three reference runs (the 08.1-07 tracer handled REF-B the same way). Gated slices: overall, `language:it` and two `category:` slices with at least 30 items.
- `S2-VOYL` (`rerank-3-lite`, 40% of the list price per token): no difference shown on any of the five overall metrics or the Italian slice (recall@10 +0.002, interval [-0.009, +0.011]; `ni_lower` -0.009 would meet the -0.040 bound), latency inside its limits; but `worst_slice` is -0.023 (recall on `category:colloquial`, 43 items, one item moved), just below -0.020, so the gate reads `fail (slice)` by the rule fixed before the runs. Close to equivalent; not adopted.
- `S2-LOC` (in-app reranker, no third party): much worse (recall@10 -0.413, MRR -0.432); `fail (slice)`.
- `S2-NONE` (no reranker, report only): recall@10 -0.228, MRR -0.274 against production: production's Voyage reranker helps by a wide margin.
- Customer data: production reranks customers' questions with Voyage while row E1 reads `customer data: pending` (opt-out from training not confirmed). This line asks the owner and starts nothing.

## Refusal reading (G31-7: measured, cross-fitted, not applied)

calibration S2-REF cell: voyage|rerank-3|it|same tokenizer_version=2 rerank_text_version=1
calibration S2-REF folds fitted: 5 of 5
calibration S2-REF simulated: false_answers=4 of 53 false_refusals=16 of 257
calibration S2-REF in force: false_answers=19 of 53 false_refusals=29 of 257
calibration S2-REF full fit: fitted
calibration S2-REF reading: does not improve
calibration S2-VOYL cell: voyage|rerank-3-lite|it|same tokenizer_version=2 rerank_text_version=1
calibration S2-VOYL folds fitted: 5 of 5
calibration S2-VOYL simulated: false_answers=3 of 53 false_refusals=31 of 257
calibration S2-VOYL in force: false_answers=19 of 53 false_refusals=29 of 257
calibration S2-VOYL full fit: fitted
calibration S2-VOYL reading: does not improve
calibration S2-LOC: not applicable (relative scores)
similarity floor fit status: calibrated
split_mismatch rows: 0
calibration applied: no
shared thresholds file unchanged: yes
probe readings used: no
refusal switch during the runs: false

- Rows: 310 of 320 (10 items excluded by the tool for `no_query_language`). A threshold on Voyage's score, fitted on four folds and applied to the fifth, would have cut the false answers from 19 to 4 of 53 and the false refusals from 29 to 16 of 257 on `rerank-3`; the reading is still `does not improve` because 4 of 53 is 7.5%, above the 5% cap the rule fixes. On `rerank-3-lite` false refusals rise to 31. Full-fit thresholds (number file only): `rerank-3` 0.7933, `rerank-3-lite` 0.8071. Nothing is written to `eval/config/refusal-thresholds.json`.

## Restore, spend and closing

LIVE-31 step 4 estimate: $0.00 (read; usage+vercel; items=0; certain; read-only; run=usage-read)
LIVE-31 step 4 actual: $0.00
RERANK step 1 actual: $0.00
RERANK step 2 actual: $2.15
RERANK step 3 actual: $0.45
RERANK spend: $2.60
preview restored: yes
production values unchanged: yes
nothing activated: yes

- Restore: preview `RAG_LEXICAL_SCORING` back to `bm25`, `RAG_RERANKER` back to `none`; `RAG_RERANK_LOCAL_STATS=pool` was added for `s2-loc` and left (it is the default; the owner may delete it); preview redeployed from `dpl_AB3Gk…` (`f694c327`) as `dpl_7UVAnw2B8oywJSNVqSCPoTkNo9H3`; restore probe ok (reranker disabled, as before); automation bypass revoked (0 left). Production `dpl_EPHTKogQ…` at `c5650a2e` throughout; no production entry edited.
- Spend from the traces at list price: `rerank-3` 42.7M tokens ($2.14, including the incomplete first `S2-REF.3` and probes), `rerank-3-lite` 21.3M tokens ($0.43), query embeddings under $0.01; $2.60 of the $6.00 cap. Voyage's first 200M tokens per account are free, so the billed amount may be lower.
- Run directories are local only (git-ignored); upload to `medical/phase-08.1/seq/s2/` waits for a bucket credential, as for step 1.
scripts commit: 2123d37a3c59

## Upload (2026-12-12)

- Run archive uploaded to the private bucket `eval-artifacts`, prefix `medical/phase-08.1/seq/s2/`: `slot1.bin` (tar.gz, sha256 bfcb2ace9687be412127e9095398571fb1f25b685c3b031b900efeb5ed783b1e; contents S2-REF.1..3,S2-REF.3-attempt1,S2-VOYL,S2-VOYL-attempt1,S2-LOC,S2-NONE,paired,baseline s2-ref.json ) and `slot2.bin` (manifest: hash and directory list), through owner-issued signed upload URLs (HTTP 200 each). No text in git.

reranker step recorded
