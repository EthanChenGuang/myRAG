# Phase 8.1 plan 08.1-09: isolation arm V1b, REF-B plus BM25 only (label BM25ISO, gates paragraph 67)

This record holds commit ids, hashes, counts, switch names and metrics only: no question, no answer, no corpus text, no prompt text and no secret value. Run directories and paired files stay private (git-ignored).

registered before run
gates commit: 93efc119847f1874407dfe8e725184cd9ea8420c
golden v1 sha256: a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f
manifest in force: v2 sha256 43d7210bd5b6898ae6a2d86f72cfcabe8670c5b93479a840be7d51e1a6400fca files=1018
BM25ISO cap approved: $1.00 (2026-12-14)

E1 evaluation use: allowed (2026-11-29)
E3 evaluation use: allowed (2026-11-30)

baselines rebuilt: REBASE (amendment paragraph 64)
baseline ref-a sha256: c8f0d6ba664b3fd1f6b463939446b06b1daf58a5c3417255a12cb93c4af0cecb
baseline ref-b sha256: fc5268f41e0a2a177b958edf788805fa4b1563bb5238e16be53a128f6988ca0f

## Automatic step the session started (free read)

BM25ISO step 1 estimate: $0.00 (read; vercel; items=1; certain; read-only; run=values-read)
BM25ISO step 1 actual: $0.00

## Owner start

The owner typed 「批准 08.1-09 V1b 隔离测试（REF-B 只加 BM25），标签 BM25ISO，上限 $1.00，按 2026-12-06 常设授权执行」 in this executing session on 2026-12-14.

BM25ISO owner start: 2026-12-14

deployment values recorded: 45 names sha256 6d1bddca3e873a21b209fcf848723465f570bb251132809b1bc32cc814b3db15

## Run (preview dpl_3u3mF9Ft9r4KXxXc9K9PVfdv6zpR of f694c327, branch owner-test/08.1-09-rebase, branch-scoped values)

V1b probe: effective_config_hash=37eef1396b84c39876372eee0286fa6931c84ead1d073c32b3415f1594fa7c39 stages=analyze:ok,translate:disabled,terminology:disabled,attribute_resolve:disabled,embed:ok,search:ok,fuse:ok,dedupe:ok,rerank:ok,refusal:ok,diversify:disabled,expand_parents:disabled,injection_check:ok,assemble:ok,compress:disabled
V1b run: id=836aeb7f-1357-4e3c-95c2-422ea3091ad1 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=0c37548323514de826492d65aea5d9db345ed3b348d2d57270c408e79e658dba effective_config_hash=37eef1396b84c39876372eee0286fa6931c84ead1d073c32b3415f1594fa7c39 items=476 valid=yes
V1b injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0

V1b vs REF-B recall_at_10: shown better
V1b vs REF-A recall_at_10: shown better

## Reading

Paired against the rebuilt baselines of paragraph 64, seed 20261123, 10000 resamples, `configs/noise.medical.json`; 266 answerable and 54 no-answer items.

| Arm | recall@5 | recall@10 | MRR | correct refusal | false refusal | retrieval p50 / p95 ms | search stage p50 / p95 ms | rerank stage p50 / p95 ms |
|---|---|---|---|---|---|---|---|---|
| Reference B, rebuilt (3 runs) | 0.697 | 0.723 | 0.588 | 0.648 | 0.109 | 1105 to 1146 / 1568 to 1810 | 348 to 406 / 640 to 761 | 331 to 338 / 727 to 732 |
| Arm V1 (QUERY: BM25, languages it) | 0.724 | 0.757 | 0.609 | 0.648 | 0.109 | 1724 / 3016 | 994 / 2159 | 332 / 654 |
| Arm V1b (BM25 only) | 0.724 | 0.757 | 0.609 | 0.648 | 0.109 | 1731 / 2923 | 988 / 2082 | 329 / 722 |

Paired differences of V1b against REF-B: recall@5 +0.027 [+0.008, +0.048], recall@10 +0.034 [+0.015, +0.055], MRR +0.022 [+0.005, +0.041], correct refusal +0.000, false refusal +0.000.

latency V1b: outside budgets

Attribution: the added latency of V1 over REF-B is the BM25 lexical leg (search stage about +0.6 s at p50 and +1.4 s at p95; rerank and embed unchanged), not the language settings: V1b, which keeps REF-B's languages, reads the same latency and the same metrics as V1. The quality gain of V1 over REF-B also comes from BM25 alone.

Restore: the general Preview and Production entries were not changed by this label (re-read: 57 general entries equal to the step-1 read, none edited during the label); the 30 entries scoped to branch owner-test/08.1-09-rebase are back to their step-1 values, and the branch redeployed (dpl_A1agrs9SZvNDJjV8zx3cV1C7F6eN); the restore probe served every value of the step-1 read (reranker disabled). The automation bypass of this label is revoked (none left).

deployment restored: yes

## Automatic step 2 (free read)

BM25ISO step 2 estimate: $0.00 (read; usage; items=1; certain; read-only; run=usage-read)
BM25ISO step 2 actual: $0.00

Usage basis, as in the tracer: 478 embedded queries (USD 0.0003) and 477 Voyage-reranked queries counted at the full input cap of 75 candidates of about 452 tokens at USD 0.05 per million tokens (USD 0.8085, an upper bound). Total USD 0.8088.

BM25ISO spend: $0.81
