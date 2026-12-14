# Phase 8.1 plan 08.1-09: query arms V1, L0, L1 (label QUERY)

This record holds commit ids, hashes, counts, switch names and metrics only: no question, no answer, no corpus text, no prompt text and no secret value. Run directories, baseline files and paired files stay private (git-ignored).

Branch `exec/08.1-09`, cut at `5388fb3c` (the 08.1-07 SUMMARY commit), whose product paths, gates file and `configs/` equal the gates commit below; no merge.

registered before run
gates commit: f694c327aa750b1f118217f548e5732d0b9e2dd0
golden v1 sha256: a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f
manifest in force: v2 sha256 43d7210bd5b6898ae6a2d86f72cfcabe8670c5b93479a840be7d51e1a6400fca files=1018
baseline ref-a sha256: f6a0a7e5195360509a26912ff6f4504400fe146ad476bdf434cc987001413587
baseline ref-b sha256: d380c3385a821d5d4b9ddd45fea806ccb34376209c59d290994b218343fa887d
measured cost per run: embeddings $0.01 rerank $0.81
QUERY cap approved: $1.00 (2026-11-30)

E1 evaluation use: allowed (2026-11-29)
E3 evaluation use: allowed (2026-11-30)

Re-registration of 2026-12-14 under gates paragraph 64 (rebuild of the two baselines, label REBASE): the block below supersedes the one above (R0-3: the last line counts).

registered before run
gates commit: 482a065914aed5ef6cbcddb22cb5b14d25419d45

Re-registration of 2026-12-14 after the review nit N1 of gates paragraph 64:

registered before run
gates commit: a4db2e17b8d8d85c6d30182351b0b54f38e4fda6

Baseline lines after the rebuild (gates paragraph 64): this record keeps its two copied baseline lines above and, once label REBASE is done, gets the marker line and the two new lines below them, copied from the tracer record; it does not replace the old lines, and every check reads the lower line.

Baselines rebuilt under gates paragraph 64 (record `09-rebase.md`); the lines below are copied from the tracer record and are the ones every check reads.

baselines rebuilt: REBASE (amendment paragraph 64)
baseline ref-a sha256: c8f0d6ba664b3fd1f6b463939446b06b1daf58a5c3417255a12cb93c4af0cecb
baseline ref-b sha256: fc5268f41e0a2a177b958edf788805fa4b1563bb5238e16be53a128f6988ca0f

## Preparation (session, local, no call)

Copied from the tracer record: the golden, manifest and baseline hash lines above, and the measured cost per run. Every run must carry the golden file hash and item count of REF-B.1 (476 items). Arm files: `configs/SHA256SUMS` verifies (48 entries); `validate_configs.py` prints `arm_files=21 harness_files=21 review_config=1 ok`.

Private files in this container on 2026-12-14: neither baseline file is present, so the two baseline hashes above are not yet checked against files on disk. The golden file is present in the private bucket only (`eval-artifacts`, object `medical/phase-08.1/golden/golden-v1.goldenitem.jsonl`, 379175 bytes); the two baseline files are not in that bucket. Task 1 stops at its precondition until both baselines are restored with these exact hashes.

Estimate inside the cap: V1 $0.82 (embeddings 0.01 + rerank 0.81), L0 $0.01, L1 $0.01, probes about $0.00; total about $0.84 against the cap of $1.00 (uncertain: the tracer's measured cost per run).

The owner gave the start word in the executing session on 2026-12-14 (standing delegation of 2026-12-06). Its start line is held back and no step is made: task 1 stops at its precondition until both baselines are restored with the hashes above. A wider search on 2026-12-14 (every bucket of the medical project) found neither file.

Re-registration of 2026-12-14: gates paragraph 64 names operations-08.1-09-rebase.md as the log of label REBASE (wording only).

registered before run
gates commit: 23f3ee0f89c09fe27fdbdcce5f50ae7cc297954f

## Automatic step the session started (free read)

QUERY step 1 estimate: $0.00 (read; vercel; items=1; certain; read-only; run=values-read)
QUERY step 1 actual: $0.00

## Owner start

The owner typed 「08.1-09 QUERY 三个臂按 2026-12-06 常设授权执行」 in this executing session on 2026-12-14 (go-sheet item 5, under the standing delegation of 2026-12-06: run it yourself, and all such tests from now on); the orchestrator released the label on 2026-12-14 after label REBASE closed.

QUERY owner start: 2026-12-14

deployment values recorded: 45 names sha256 95d3c7ff5e933eaf9b62d5b886c1b2dd8d1dd76b85e8ff6b92f8d79127fc37cb

## Runs (preview of f694c327, branch owner-test/08.1-09-rebase, branch-scoped values; in the order the arms ran)

V1 probe: effective_config_hash=90c1885ffa702d48ddcc5eb6e4fd8fa1e4318ce02eec0c61e52af6f50d58392a stages=analyze:ok,translate:disabled,terminology:disabled,attribute_resolve:disabled,embed:ok,search:ok,fuse:ok,dedupe:ok,rerank:ok,refusal:ok,diversify:disabled,expand_parents:disabled,injection_check:ok,assemble:ok,compress:disabled
V1 run: id=d649af8c-6592-4d4e-993e-9ba45bbfaa20 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=4471c4f937e72c197bad435de592caa160c216d4b8b164244b6f4b1354e1d291 effective_config_hash=90c1885ffa702d48ddcc5eb6e4fd8fa1e4318ce02eec0c61e52af6f50d58392a items=476 valid=yes
V1 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0

L0 probe: effective_config_hash=ef95b8a917a1577aecddd3ad00d45c234d8e76fce6441185969d03f7ddf0f0cf stages=analyze:ok,translate:disabled,terminology:disabled,attribute_resolve:disabled,embed:ok,search:ok,fuse:ok,dedupe:ok,rerank:ok,refusal:ok,diversify:disabled,expand_parents:disabled,injection_check:ok,assemble:ok,compress:disabled
L0 run: id=2d72e557-a852-4a16-a00e-715af4bb2d50 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=feafa4e7baed7f8efb66bae3bfa48256f924f091171fadcf34c7fc2a407da397 effective_config_hash=ef95b8a917a1577aecddd3ad00d45c234d8e76fce6441185969d03f7ddf0f0cf items=476 valid=yes
L0 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0

L1 probe: effective_config_hash=207f7e1355a44c9318596d0986d20096309cb5ac8f1ce91f838e8585addefe66 stages=analyze:ok,translate:disabled,terminology:disabled,attribute_resolve:disabled,embed:ok,search:ok,fuse:ok,dedupe:ok,rerank:ok,refusal:ok,diversify:disabled,expand_parents:disabled,injection_check:ok,assemble:ok,compress:disabled
L1 run: id=68a93d7c-ed8e-4f69-b727-36cdc9441ecf golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=ebe4521c55fa154fab9f96094303f7db8403baf1f17fdbf0c8c94b7b719c7fcd effective_config_hash=207f7e1355a44c9318596d0986d20096309cb5ac8f1ce91f838e8585addefe66 items=476 valid=yes
L1 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0

V1 vs REF-B recall_at_10: shown better
V1 vs REF-A recall_at_10: shown better
L0 vs REF-B recall_at_10: shown worse
L0 vs REF-A recall_at_10: shown worse
L1 vs REF-B recall_at_10: shown worse
L1 vs REF-A recall_at_10: shown worse

Restore: the general Preview and Production entries were not changed by this label (re-read: 57 general entries equal to the QUERY step-1 read, none edited during the label); the entries scoped to branch owner-test/08.1-09-rebase were set back to the general value of each key (three new ones, RAG_LEXICAL_BM25_B, RAG_LEXICAL_BM25_K1 and RAG_RERANK_TIER_CHAT, hold their defaults; the connector has no delete) and the branch redeployed (dpl_Ef1pSE5GDU3REhFpDyZ717D2LhH3); the restore probe served every value of the step-1 read (reranker disabled). The automation bypass of this label is revoked (none left).

deployment restored: yes

## Automatic step 2 (free read)

QUERY step 2 estimate: $0.00 (read; usage; items=1; certain; read-only; run=usage-read)
QUERY step 2 actual: $0.00

Usage basis: the site's provider keys are not readable from this session, so usage is computed from the traffic the traces show, as in the tracer: 1,432 embedded queries at about 29 tokens and USD 0.02 per million tokens (USD 0.0008), and 477 Voyage-reranked queries counted at the full rerank input cap of 75 candidates of about 452 tokens at USD 0.05 per million tokens (USD 0.8085, an upper bound); the in-app reranker of L0 and L1 has no provider charge. Total USD 0.8093.

QUERY spend: $0.81

## Readings (task 2)

Paired against the rebuilt baselines of gates paragraph 64 (`ref-b.json` sha256 fc5268f4…, `ref-a.json` sha256 c8f0d6ba…), seed 20261123, 10000 resamples, `configs/noise.medical.json`; 266 answerable items and 54 no-answer items of the selection population. Arm V0 is the tracer's row of 2026-12-06, read against the old baselines on the database of that day (before the trial profiles were purged), so it is not comparable number for number with the rows below it.

| Arm | recall@5 | recall@10 | MRR | all-evidence recall@10 | correct refusal | false answer | false refusal | p50 ms | p95 ms |
|---|---|---|---|---|---|---|---|---|---|
| Arm V0 (tracer, 2026-12-06) | 0.678 | 0.708 | 0.576 | n/a (no sub-question items) | 0.648 | 0.352 | 0.113 | 1727 | 2797 |
| Reference B, rebuilt (3 runs) | 0.697 | 0.723 | 0.588 | n/a | 0.648 | 0.352 | 0.109 | 1146 | 1639 |
| Arm V1 (BM25, Voyage rerank-3) | 0.724 | 0.757 | 0.609 | n/a | 0.648 | 0.352 | 0.109 | 1724 | 3016 |
| Arm L0 (in-app reranker) | 0.246 | 0.310 | 0.156 | n/a | 0.648 | 0.352 | 0.109 | 789 | 1165 |
| Arm L1 (BM25, in-app reranker) | 0.194 | 0.267 | 0.149 | n/a | 0.648 | 0.352 | 0.109 | 1418 | 2874 |

Mean paired differences against REF-B with 95% intervals (correct refusal on the 54 no-answer items: +0.000 [+0.000, +0.000] for every arm; false refusal: +0.000 [+0.000, +0.000] for every arm and slice):

| Arm, slice | recall@5 | recall@10 | MRR |
|---|---|---|---|
| Arm V1, overall (266) | +0.027 [+0.008, +0.048] | +0.034 [+0.015, +0.055] | +0.021 [+0.005, +0.040] |
| Arm V1, category general (223) | +0.028 [+0.007, +0.052] | +0.036 [+0.016, +0.061] | +0.023 [+0.003, +0.045] |
| Arm V1, category colloquial (43) | +0.023 [+0.000, +0.070] | +0.023 [+0.000, +0.070] | +0.012 [+0.000, +0.035] |
| Arm L0, overall (266) | -0.451 [-0.508, -0.393] | -0.413 [-0.469, -0.357] | -0.432 [-0.484, -0.379] |
| Arm L0, category general (223) | -0.448 [-0.510, -0.386] | -0.421 [-0.481, -0.361] | -0.437 [-0.494, -0.379] |
| Arm L0, category colloquial (43) | -0.465 [-0.605, -0.326] | -0.372 [-0.512, -0.233] | -0.407 [-0.538, -0.279] |
| Arm L1, overall (266) | -0.503 [-0.561, -0.442] | -0.456 [-0.515, -0.396] | -0.439 [-0.494, -0.383] |
| Arm L1, category general (223) | -0.501 [-0.566, -0.435] | -0.472 [-0.538, -0.407] | -0.443 [-0.504, -0.382] |
| Arm L1, category colloquial (43) | -0.512 [-0.651, -0.372] | -0.372 [-0.535, -0.209] | -0.415 [-0.548, -0.283] |

Budgets read as in the tracer: retrieval p50 1000 ms, p95 2000 ms (report only).

latency V1: outside budgets
latency L0: inside budgets
latency L1: outside budgets

The written expectation that the local reranker arms stand below REF-B held for L0 and L1 (both shown worse by about 0.41 to 0.46 of recall@10); the expectation that no query-side arm gains over REF-B did not hold for V1, which is shown better on recall@10 (+0.034, 11 items changed), stays a Voyage arm, egress-pending under D-28, and cannot be the candidate until the opt-out is confirmed.

L0 price of no egress: recall_at_10 -0.413 [-0.469, -0.357] mrr -0.432 [-0.484, -0.379]

query-side arms recorded

Re-registration of 2026-12-14: gates paragraph 67 (label BM25ISO) adds configuration files; no line of this record changes.

registered before run
gates commit: 93efc119847f1874407dfe8e725184cd9ea8420c
