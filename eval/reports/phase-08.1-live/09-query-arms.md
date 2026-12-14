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
