# Phase 8.1 plan 08.1-07: tracer record (one arm against both references)

This record holds commit ids, hashes, counts, switch names and metrics only: no question, no answer, no corpus text, no prompt text and no secret value. Run directories, baseline files and paired files stay private (git-ignored).

registered before run
gates commit: ec13860ab377a32e1cbcfcaba1bfb2875e7da4b0
golden v1 sha256: a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f
manifest in force: v2 sha256 43d7210bd5b6898ae6a2d86f72cfcabe8670c5b93479a840be7d51e1a6400fca files=1018
Cap of that registration: $3.00 (2026-11-30), superseded by gates paragraph 53 (A5).

Re-registration of 2026-12-06 under gates paragraph 53 (A1): this record now runs from branch `exec/08.1-07-r2`, cut at the commit that holds paragraph 53 and last changed the gates file or `configs/`; the registration of 2026-12-05 above is superseded by the block below (R0-3: the last line counts).

registered before run
gates commit: f694c327aa750b1f118217f548e5732d0b9e2dd0
TRACER cap approved: $6.00 (2026-12-06)

E1 evaluation use: allowed (2026-11-29)
E3 evaluation use: allowed (2026-11-30)

## Automatic step the session started (free read)

TRACER step 1 estimate: $0.00 (read; vercel; items=1; certain; read-only; run=values-read)
TRACER step 1 actual: $0.00

## Owner start

The owner typed the start phrase of gates paragraph 53 (A5) with the cap USD 6.00 in the executing session on 2026-12-06.

TRACER owner start: 2026-12-06

deployment values recorded: 38 names sha256 5cd34f5f6bacc40232ab4283132944b758f9ac7fb09e135a3524f7c0e8322470
preview deployment: id=dpl_oJQpUgiCksVaotvy1sdiWXHpTzWq commit=f694c327aa750b1f118217f548e5732d0b9e2dd0
production deployment: id=dpl_3nbRee3dd79uVo9pDQcoDYAjqaLS commit=036062be
VOYAGE_API_KEY on preview: set
production differs from the control: RAG_CITATIONS

Read note: the values above are the preview's shared values on 2026-12-06 before any change, the restore target. Production's `RAG_CITATIONS` is stored as a non-plain value and was not read; it is named because it cannot be shown equal to the control (plan 08.1-30 research: true since 2026-12-04). Every other key of the control equals production's value or its default.

The owner delegated the whole sheet to this session in the executing session on 2026-12-06 (owner's words: run it yourself; and all such tests from now on). The session set the preview's values, redeployed, probed and ran each state; every step is a line of `operations-08.1-07.md`. Under R0-11 as written these steps are the owner's; the owner's delegation stands for them, and the SUMMARY states the deviation.

## Runs (preview deployment of f694c327, in the order the states ran)

REF-A probe: effective_config_hash=c79ab15d10c710622c37d49874dd0c8807ca7390d80132ec51a217787aa092fd stages=analyze:ok,embed:ok,search:ok,legacy_rank:ok,post_filter:ok,assemble:ok
REF-A.1 run: id=8a03d046-a796-4606-9f74-39eff67b88b2 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=1aeb84581a3bad3ffd0c2673acdcce6b1bb69811c6b12172abbc64e64c9f0ed4 effective_config_hash=c79ab15d10c710622c37d49874dd0c8807ca7390d80132ec51a217787aa092fd items=476 valid=yes
REF-A.2 run: id=4c326922-c309-468a-9ddd-bee87eb31925 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=1aeb84581a3bad3ffd0c2673acdcce6b1bb69811c6b12172abbc64e64c9f0ed4 effective_config_hash=c79ab15d10c710622c37d49874dd0c8807ca7390d80132ec51a217787aa092fd items=476 valid=yes
REF-A.3 run: id=250fa209-ad10-43c6-8ab6-96f1580d389e golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=1aeb84581a3bad3ffd0c2673acdcce6b1bb69811c6b12172abbc64e64c9f0ed4 effective_config_hash=c79ab15d10c710622c37d49874dd0c8807ca7390d80132ec51a217787aa092fd items=476 valid=yes
REF-B probe: effective_config_hash=6d3a25f24b8757b0ba83c125558d34b8db079ede3d71dae29db188cb21d839f0 stages=analyze:ok,translate:disabled,terminology:disabled,attribute_resolve:disabled,embed:ok,search:ok,fuse:ok,dedupe:ok,rerank:ok,refusal:ok,diversify:disabled,expand_parents:disabled,injection_check:ok,assemble:ok,compress:disabled
REF-B.1 run: id=66081d11-bce5-466c-b954-edfe615603e9 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=b6433c80c02beb674eab521477d18ec0e1e345395ba506924378214a8ac3e661 effective_config_hash=6d3a25f24b8757b0ba83c125558d34b8db079ede3d71dae29db188cb21d839f0 items=476 valid=yes
REF-B.1 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
REF-B.2 run: id=0e7286d4-954a-43a0-a7f4-89be748117a1 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=b6433c80c02beb674eab521477d18ec0e1e345395ba506924378214a8ac3e661 effective_config_hash=6d3a25f24b8757b0ba83c125558d34b8db079ede3d71dae29db188cb21d839f0 items=476 valid=yes
REF-B.2 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
REF-B.3 run: id=3ceef22e-a34f-4c06-9ad0-a92a38afa240 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=b6433c80c02beb674eab521477d18ec0e1e345395ba506924378214a8ac3e661 effective_config_hash=6d3a25f24b8757b0ba83c125558d34b8db079ede3d71dae29db188cb21d839f0 items=476 valid=yes
REF-B.3 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
V0 probe: effective_config_hash=5d803912dfe87e6031238cb12561c7df52218b59a93237174ab58dca9a75472c stages=analyze:ok,translate:disabled,terminology:disabled,attribute_resolve:disabled,embed:ok,search:ok,fuse:ok,dedupe:ok,rerank:ok,refusal:ok,diversify:disabled,expand_parents:disabled,injection_check:ok,assemble:ok,compress:disabled
V0 run: id=e6442271-3694-45f2-b5e5-f48644a567ae golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=dbdd1b042debbe35a50c3fa5b76851cb1bf736fb68f435a3e99d93c809a33dc8 effective_config_hash=5d803912dfe87e6031238cb12561c7df52218b59a93237174ab58dca9a75472c items=476 valid=yes
V0 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
DEP probe: effective_config_hash=67b8eb76465c482aebcc83ae8c3c50808a8d5145f9dc5a964abb763208facbd3 stages=analyze:ok,translate:disabled,terminology:disabled,attribute_resolve:disabled,embed:ok,search:ok,fuse:ok,dedupe:ok,rerank:disabled,refusal:ok,diversify:disabled,expand_parents:disabled,assemble:ok,compress:disabled
DEP run: id=5bed9308-6311-4186-a655-b6d31595fd40 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=2e3566aa62f98eca45a536a23a5fd4f7cbac893152d9678d64840f8fdbfe57e6 effective_config_hash=67b8eb76465c482aebcc83ae8c3c50808a8d5145f9dc5a964abb763208facbd3 items=476 valid=yes
DEP vs REF-B recall_at_10: shown worse
DEP vs REF-A recall_at_10: shown worse
REF-A run-to-run: identical
REF-A spread: recall_at_5=0.000000 recall_at_10=0.000000 mrr=0.000000 correct_refusal_rate=0.000000 false_refusal_rate=0.000000
REF-A items differing between runs: 0 of 476
REF-A stability: stable
REF-B run-to-run: differs
REF-B spread: recall_at_5=0.000000 recall_at_10=0.000000 mrr=0.000181 correct_refusal_rate=0.000000 false_refusal_rate=0.000000
REF-B items differing between runs: 4 of 476
REF-B stability: stable
baseline ref-a sha256: f6a0a7e5195360509a26912ff6f4504400fe146ad476bdf434cc987001413587
baseline ref-b sha256: d380c3385a821d5d4b9ddd45fea806ccb34376209c59d290994b218343fa887d
V0 vs REF-B recall_at_10: no difference shown
V0 vs REF-A recall_at_10: shown better
deployment restored: yes

Restore note: the preview's values were set back to the step-1 read, the eight entries shared by Preview and Production were merged back to their original shape, the automation bypass was revoked and the temporary alias is gone; a probe of the restored preview read every registered value equal to the step-1 read.

## Automatic step 2 (free read)

TRACER step 2 estimate: $0.00 (read; usage+vercel; items=2; certain; read-only; run=usage-read)
TRACER step 2 actual: $0.00
production values unchanged: yes
measured cost per run: embeddings $0.01 rerank $0.81
TRACER spend: $3.24

Basis note: the site's provider keys (OpenRouter for embeddings, Voyage for the reranker) are not readable from this session, so the usage figures are computed from the traffic the traces show, not read from the provider consoles: 3,815 embedded queries at about 29 tokens and USD 0.02 per million tokens; 1,906 reranked queries, each counted at the full rerank input cap of 75 candidates of about 452 tokens at USD 0.05 per million tokens. The rerank figure is therefore an upper bound. A console reading can replace these lines.

## Readings

stable manifest: yes
V0 identity with REF-B: equal within band

| Arm | recall@5 | recall@10 | MRR | all-evidence recall@10 | correct refusal | false answer | false refusal | p50 ms (budget 1000) | p95 ms (budget 2000) | Stability (G07-8) |
|---|---|---|---|---|---|---|---|---|---|---|
| Reference A (3 runs) | 0.504 | 0.605 | 0.391 | n/a (no sub-question items) | 0.000 | 1.000 | 0.008 | 447 | 700 | stable |
| Reference B (3 runs) | 0.678 | 0.708 | 0.577 | n/a (no sub-question items) | 0.648 | 0.352 | 0.113 | 1697 | 2822 | stable |
| Arm V0 | 0.678 | 0.708 | 0.576 | n/a (no sub-question items) | 0.648 | 0.352 | 0.113 | 1727 | 2797 | n/a |
| Control DEP | 0.493 | 0.561 | 0.381 | n/a (no sub-question items) | 0.648 | 0.352 | 0.117 | 481 | 1097 | n/a |

latency REF-A: inside budgets
latency REF-B: outside budgets
latency V0: outside budgets
latency DEP: inside budgets

REF-B.1 vs REF-A recall_at_10: shown better

Control note: the control DEP reads shown worse against both references on recall@10; it is the backbone without the lexical leg and the reranker, and with the injection check off. Its difference to V0 holds that backbone and the injection drop, beside V0's count of 0 dropped chunks, so the whole gap comes from the lexical leg and the reranker. The control changes no line of the verdict.

Expectation notes: the first expectation written in advance (V0 ranks as REF-B does) held, as the identity line shows. The second (REF-B and the arms may lose candidates to injection drops) did not matter here: the four checked runs dropped 0 chunks.

Latency note: REF-B and V0 run outside the text-chat budgets (retrieval p95 near 2.8 s, mostly the hosted reranker and the lexical leg); the budgets are report-only until live measurements ratify them.

tracer: pass

Rebuild of the two baselines (gates paragraph 64, label REBASE, record `09-rebase.md`): the original files are lost; the lines below supersede the two baseline hash lines above for every reading written after this marker.

baselines rebuilt: REBASE (amendment paragraph 64)
baseline ref-a sha256: c8f0d6ba664b3fd1f6b463939446b06b1daf58a5c3417255a12cb93c4af0cecb
baseline ref-b sha256: fc5268f41e0a2a177b958edf788805fa4b1563bb5238e16be53a128f6988ca0f
