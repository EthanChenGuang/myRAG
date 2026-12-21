# Plan 08.1-11: structure and attribute arms (medical site)

Executor session: session_01X342skBZAe9wzR9jvSque7, branch `exec/08.1-11` from `exec/08.1-10` 7b0d90f3d. Target: the medical site's database (Supabase `fsgaeysipkukqoocgzbx`, shown as `e9539992`) and Vercel project `rag-med`. Counts, ids, hashes and dollars only.

## Registration

registered before run
gates commit: 5a81edcc889be2edf49977cc197f15a2a54ea353
gates file sha256: f9c4dcde73fee7abe836179f694eab7d9f808db85076b78c92abc66cbcea55e3
SHA256SUMS sha256: 42dca1cc5930e82cfaba7e3668bf9224fa30e61f164bf3fa58b873d618e76005
golden v1 sha256: a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f
manifest in force: v2 sha256 43d7210bd5b6898ae6a2d86f72cfcabe8670c5b93479a840be7d51e1a6400fca files=1018
baseline ref-a sha256: c8f0d6ba664b3fd1f6b463939446b06b1daf58a5c3417255a12cb93c4af0cecb
baseline ref-b sha256: fc5268f41e0a2a177b958edf788805fa4b1563bb5238e16be53a128f6988ca0f
STRUCT cap approved: $7.50 (2026-12-20)
child tokens: 448

## Task 1

STRUCT step 1 estimate: $0.00 (read; supabase; items=1; certain; read-only; run=ready-count)
current ready documents: 1015
STRUCT step 1 actual: $0.00
STRUCT owner start: 2026-12-20

gates commit: df948a8f8702daffa43da73c02ddf650e4ca346e
gates file sha256: c3db36e8c35d2e1e4cfe4ea2ffa6ab8701e51a4dfacf33d981827d3238732e8f
SHA256SUMS sha256: 92cea85385eefb90338f071b42ab06a12b8ecfda66f61269a08d0a1588b03808
dry run site-ctl-a: documents=1015 of 1015 projected cost=$2.66
dry run site-rules-a: documents=1015 of 1015 projected cost=$0.31
dry run site-rules-header-a: documents=1015 of 1015 projected cost=$0.33

- Dry runs (prose): site-ctl-a 156557 children, 132933234 tokens; site-rules-a 38856 children, 15474228 tokens; site-rules-header-a 38856 children, 16259907 tokens; parents 0 and documents without parse output 0 in each. Together $3.30, inside the STRUCT cap of $4.00 (G11-2 met), which would leave about $0.70 of the cap for the arm runs.

gates commit: 646dc52e0d7b53c72a22be4fe707f295dc7e15d9
gates file sha256: 2919e06eb778f7b1db6855f6786c3dcbdc94998df14aa1bd35392d0e6bb3ac99
SHA256SUMS sha256: 92cea85385eefb90338f071b42ab06a12b8ecfda66f61269a08d0a1588b03808

- Cap (prose): this record first copied `$4.00 (2026-11-30)`; the owner raised the STRUCT cap to $7.50 on 2026-12-20, after the dry runs of part A and before any spend, and the cap line above now copies the decisions record's last STRUCT cap line (R0-5).
profile site-rules-a: documents=1015 chunks=38856 spend=$0.31
profile site-rules-header-a: documents=1015 chunks=38856 spend=$0.33
profile site-ctl-a: documents=1015 chunks=156531 spend=$2.66

- site-ctl-a (prose): the run was cut twice by the session's 2-hour job limit (at 470 and about 987 documents, 0 gaps each time) and resumed with `--resume 56070b13-76d0-42ed-9c63-9cc9dd18cad8`; it completed at 22:02Z. Read at 22:03Z: 1015 documents, 156531 children, every child with a vector, every document's chunk indexes contiguous from 0 with no repeat. The dry run projected 156557 children; the 26 fewer (0.017%) are not a partial write. The spend is the dry run's projection, $2.66.
STRUCT step 2 estimate: $0.00 (read; supabase; items=7; certain; read-only; run=profile-reads)
conformance site-rules-a: by rule=839 section_rules_not_satisfied=176 boilerplate_above_threshold=0 tenant_pattern_timeout=0
conformance site-rules-header-a: by rule=839 section_rules_not_satisfied=176 boilerplate_above_threshold=0 tenant_pattern_timeout=0
probe site-rules-a: chunk ids in profile: yes
probe site-rules-header-a: chunk ids in profile: yes
active profile unchanged: yes
STRUCT step 2 actual: $0.00

- Step 2 (prose): the review flags are kept per document (`documents.needs_review`, `metadata.review_reasons`), not per profile, and the two rule profiles carry the same rules, so their counts are the same read: of the 1015 current ready documents, 176 carry `section_rules_not_satisfied` (cut by the profile chunker), so 839 were cut by rule; no other code. The probe lines read the chunk ids of the 20:18Z and 20:19Z traces: 8 of 8 in the profile each. `npm run rag:chunking -- status` ended on `rag_chunking_coverage (57014)` (statement timeout of its coverage query over 284612 chunk rows); the active profile was read from `chunking_profiles` instead: `legacy` active for `general` since 2026-11-26. The site-ctl-a probe has no chunk ids: both attempts (22:04Z and the owner's retry at 22:07Z) ended `search_timeout` with the search stage at 15001 ms, so no `probe site-ctl-a` line is written; its form waits for a planning decision (neither `yes` nor `no`, which would be `override not honoured`, describes it).
probe site-ctl-a: no trace (search_timeout)

- Control profile (prose): gates paragraph 78 (owner word "Amend gates for ctl", 2026-12-20). Both attempts ended `search_timeout` with no chunk id; V2C and L2C are recorded `not run (precondition)` with tasks 2 and 3; hand-off `handoffs/08.1-11-ctl-search-timeout.md`.

gates commit: c66993c9ca49581b2e8a6c0397396efa8b80bf76
gates file sha256: ace10fcf01b349c5b5f4e0125cbfd8fefd1744db3b137ec2f294bb6710108eed
SHA256SUMS sha256: 92cea85385eefb90338f071b42ab06a12b8ecfda66f61269a08d0a1588b03808

## Task 2

STRUCT owner start: 2026-12-20
transition check: clear (2026-12-20T22:15Z)
E1 evaluation use: allowed (2026-11-29)
E3 evaluation use: allowed (2026-11-30)
STRUCT step 3 estimate: $0.00 (read; vercel; items=1; certain; read-only; run=values-read)
deployment values recorded: 44 names sha256 25eb1ec13428903147ff2b626791f9166386f1518c63198bbce164ffefe02ce1
STRUCT step 3 actual: $0.00
V2C: not run (precondition)

- Task 2 (prose): owner start word "Start task 2" (2026-12-20, about $3.28 for V2, V3 and V4 stated with the question). The recorded values are the rag-med preview's 44 shared names (values of non-secret switches only; private file). The arms run on a preview deployment of the production commit `c5650a2e` under the branch-scoped preview values of `owner-test/08.1-09-rebase` (30 entries; the shared preview and production entries are not changed). Skip rules: `header simulation: shown better` (08-in-memory) and `A3: holds` (10-structure-data), so no arm is skipped by them. V2C is not run by gates paragraph 78.
V2 probe: effective_config_hash=1e1ce8f051e27f093b6934e23ca864028135befd5cacb6741acb399302614ea3 stages=analyze:ok,translate:disabled,terminology:disabled,attribute_resolve:disabled,embed:ok,search:ok,fuse:ok,dedupe:ok,rerank:ok,refusal:ok,diversify:disabled,expand_parents:disabled,injection_check:ok,assemble:ok,compress:disabled
V2 first run invalid: incomplete run

gates commit: c2f0bd7b7327f928a1b457c1ddb8dc2591ca06d9
gates file sha256: 99f495920c3c1690ea02f55707d9a9ca597939de842db6e15873529faa4f5857
SHA256SUMS sha256: 92cea85385eefb90338f071b42ab06a12b8ecfda66f61269a08d0a1588b03808
V2 run: id=c8bc8e3d-1548-4fd3-a2de-52719b1d0177 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=4a7edfbe4fa697ebaa10599e6443c5c5e4e1680f2b2ed890a8ac7a0390fcbe62 effective_config_hash=1e1ce8f051e27f093b6934e23ca864028135befd5cacb6741acb399302614ea3 items=476 valid=yes
V2 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
V2 vs REF-B recall_at_10: no difference shown
V2 vs REF-A recall_at_10: shown better

- V2 (prose): the third run (gates paragraph 79), 23:05Z–23:27Z, 476 of 476 traces; the client wrapper resent one request once (ECONNRESET). Validity (R0-7): rerank served on 476 of 476 traces; the injection record shows mode `drop` on all 476 traces that reached the stage, no unavailable detector; 20 sampled traces (seed 20261220) carry 332 chunk ids, all in `site-rules-a`. Golden hash and item count equal REF-B.1's. Against REF-B: recall@10 −0.023 [−0.062, +0.017], MRR −0.024 [−0.066, +0.017]; report means recall@10 0.701, MRR 0.563.
V3 probe: effective_config_hash=1e1ce8f051e27f093b6934e23ca864028135befd5cacb6741acb399302614ea3 stages=analyze:ok,translate:disabled,terminology:disabled,attribute_resolve:disabled,embed:ok,search:ok,fuse:ok,dedupe:ok,rerank:ok,refusal:ok,diversify:disabled,expand_parents:disabled,injection_check:ok,assemble:ok,compress:disabled
V3 run: id=c0e294f3-8c3d-4372-89a1-1a1da06faf17 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=8da17ea6bc9329fee2a177ebae142539210cfbc9ff06fa3b3340f97d44a398f6 effective_config_hash=1e1ce8f051e27f093b6934e23ca864028135befd5cacb6741acb399302614ea3 items=476 valid=yes
V3 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
V3 vs REF-B recall_at_10: no difference shown
V3 vs REF-A recall_at_10: shown better

- V3 (prose): 23:29Z–00:13Z, 476 of 476 traces, no resend. Validity (R0-7): rerank served on 476 of 476; injection mode `drop` on all 476, no unavailable detector; 20 sampled traces carry 420 chunk ids, all in `site-rules-header-a`. Against REF-B: recall@10 −0.038 [−0.085, +0.011], MRR −0.040 [−0.085, +0.004]; report means recall@10 0.685, MRR 0.547. The probe's effective configuration hash equals V2's: both run on one deployment and differ only by the runner file's profile (run configuration hashes differ).
V4 probe: effective_config_hash=decadc205447fdd355a153dac4288c51d57ddaf73fdb3909f492388cf16928da stages=analyze:ok,translate:disabled,terminology:disabled,attribute_resolve:ok,embed:ok,search:ok,fuse:ok,dedupe:ok,rerank:ok,refusal:ok,diversify:disabled,expand_parents:disabled,injection_check:ok,assemble:ok,compress:disabled
V4 run: id=d0fa0a4f-85c0-4fd9-9a79-a61bfd622504 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=6c0500f55ecf60b726d880d1fbb5b7ccdf6974032185be95f04fb49698fc73cc effective_config_hash=decadc205447fdd355a153dac4288c51d57ddaf73fdb3909f492388cf16928da items=476 valid=yes
V4 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
V4 vs REF-B recall_at_10: no difference shown
V4 vs REF-A recall_at_10: shown better

- V4 (prose): state 2 (deployment dpl_E4wAZXszDpvBgqeVNxV1h1J8yG5d, the values of `configs/v4-attr-filter.json`), 00:19Z–01:01Z, 476 of 476 traces, no resend. Validity (R0-7): the attribute filter stage `attribute_resolve` ok on 476 of 476; rerank served on 476; injection mode `drop` on all 476, no unavailable detector; 20 sampled traces carry 422 chunk ids, all in `site-rules-header-a`. Against REF-B: recall@10 −0.034 [−0.081, +0.015], MRR −0.040 [−0.085, +0.004]; report means recall@10 0.689, MRR 0.547.

## Task 3

L2C: not run (precondition)

- Task 3 (prose): started on the owner's word of 2026-12-20 ("跑完 task 2 成功以后，就跑 task 3 … 按照你的推荐自主的运行"). L2C is not run by gates paragraph 78. State 3: the values of `configs/l0-it-base.json` under the same branch-scoped preview values (deployment dpl_FUk8U4exFK1QYQ39GV95pGzAda4X).
L2 probe: effective_config_hash=fe717c129a668d2aa87bf8595d667ad2180308d8c3a324df151c5e8ade113507 stages=analyze:ok,translate:disabled,terminology:disabled,attribute_resolve:disabled,embed:ok,search:ok,fuse:ok,dedupe:ok,rerank:ok,refusal:ok,diversify:disabled,expand_parents:disabled,injection_check:ok,assemble:ok,compress:disabled
L2 run: id=21d372b7-40f9-4e26-b324-2f8c3a8c0476 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=6ea1b9a27483264005855765c5589abe3d551dc3a4db4a7a3167be58a524e1f8 effective_config_hash=fe717c129a668d2aa87bf8595d667ad2180308d8c3a324df151c5e8ade113507 items=476 valid=yes
L2 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
L2 vs REF-B recall_at_10: shown worse
L2 vs REF-A recall_at_10: shown worse

- L2 (prose): 01:08Z–01:31Z, 476 of 476 traces; the client wrapper resent one request once (ECONNRESET). Validity (R0-7): the local reranker served on 476 of 476; injection mode `drop` on all 476, no unavailable detector; 20 sampled traces carry 344 chunk ids, all in `site-rules-a`. Against REF-B: recall@10 −0.426 [−0.485, −0.368], MRR −0.431 [−0.485, −0.377]; report means recall@10 0.297, MRR 0.156, the level of L0 (0.310) and L1 (0.267) of plan 08.1-09.
L3 probe: effective_config_hash=fe717c129a668d2aa87bf8595d667ad2180308d8c3a324df151c5e8ade113507 stages=analyze:ok,translate:disabled,terminology:disabled,attribute_resolve:disabled,embed:ok,search:ok,fuse:ok,dedupe:ok,rerank:ok,refusal:ok,diversify:disabled,expand_parents:disabled,injection_check:ok,assemble:ok,compress:disabled
L3 run: id=18f3ae44-1a10-4db2-b63d-474fab56d1f5 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=1aeb3ad710091a8d3979f7921e69f0b19fc86f1461b7b8fbb527de580c30d426 effective_config_hash=fe717c129a668d2aa87bf8595d667ad2180308d8c3a324df151c5e8ade113507 items=476 valid=yes
L3 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
L3 vs REF-B recall_at_10: shown worse
L3 vs REF-A recall_at_10: shown worse

- L3 (prose): 01:33Z–02:09Z, 476 of 476 traces, no resend. Validity (R0-7): the local reranker served on 476 of 476; injection mode `drop` on all 476, no unavailable detector; 20 sampled traces carry 430 chunk ids, all in `site-rules-header-a`. Against REF-B: recall@10 −0.413 [−0.472, −0.353], MRR −0.414 [−0.467, −0.362]; report means recall@10 0.310, MRR 0.173. The session was paused from about 08:42Z (an interrupt by the orchestrator cancelled two pending calls) until the owner's word of 2026-12-21 ("按照你的建议执行").
L4 probe: effective_config_hash=97a87e2055dfd4b72664e1dcfe81c82520e6bf4fe8c02000f9165bd3ead88e37 stages=analyze:ok,translate:disabled,terminology:disabled,attribute_resolve:ok,embed:ok,search:ok,fuse:ok,dedupe:ok,rerank:ok,refusal:ok,diversify:disabled,expand_parents:disabled,injection_check:ok,assemble:ok,compress:disabled
L4 run: id=50a352e1-1e8f-4a01-b9cc-9ddd83b9ea3c golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=6cfde4ef7a6ab41105e8a409a74bfdcbdfc7f7491bc8c23a71775f1271b553ef effective_config_hash=97a87e2055dfd4b72664e1dcfe81c82520e6bf4fe8c02000f9165bd3ead88e37 items=476 valid=yes
L4 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
L4 vs REF-B recall_at_10: shown worse
L4 vs REF-A recall_at_10: shown worse

- L4 (prose): state 4 (deployment dpl_BbgVDb5rfaB6UdrhjEtPNcAB9TwP, created by the orchestrator session; the values of `configs/l4-attr-filter.json`), finished 12:05Z, 476 of 476 traces; the client wrapper resent two requests once each (ECONNRESET). Validity (R0-7): `attribute_resolve` ok on 476 of 476; the local reranker served on 476; injection mode `drop` on all 476, no unavailable detector; 20 sampled traces carry 431 chunk ids, all in `site-rules-header-a`. Against REF-B: recall@10 −0.402 [−0.461, −0.342], MRR −0.415 [−0.467, −0.363]; report means recall@10 0.321, MRR 0.173.

attribution rules (V): not available
attribution header (V): recall_at_10 -0.015 mrr -0.016 within band
attribution filter (V): recall_at_10 +0.004 mrr +0.000 within band
attribution rules (L): not available
attribution header (L): recall_at_10 +0.013 mrr +0.017 within band
attribution filter (L): recall_at_10 +0.011 mrr +0.000 within band
latency V2: outside budgets
latency V3: outside budgets
latency V4: outside budgets
latency L2: outside budgets
latency L3: outside budgets
latency L4: outside budgets

Report means and paired recall@10 differences against REF-B by category slice (selection population, 476 items; latency is the retrieval total):

| Arm | recall@10 | MRR | correct refusal | false refusal | p50 / p95 ms | recall@10 vs REF-B by category |
|---|---|---|---|---|---|---|
| arm V2C | not run (precondition) | | | | | |
| arm V2 | 0.701 | 0.563 | 0.556 | 0.113 | 3387 / 5762 | colloquial +0.047; general -0.036 |
| arm V3 | 0.685 | 0.547 | 0.537 | 0.177 | 5110 / 9539 | colloquial -0.140; general -0.018 |
| arm V4 | 0.689 | 0.547 | 0.537 | 0.177 | 4790 / 9262 | colloquial -0.140; general -0.013 |
| arm L2C | not run (precondition) | | | | | |
| arm L2 | 0.297 | 0.156 | 0.556 | 0.113 | 2644 / 4848 | colloquial -0.419; general -0.428 |
| arm L3 | 0.310 | 0.173 | 0.537 | 0.177 | 4104 / 8205 | colloquial -0.419; general -0.412 |
| arm L4 | 0.321 | 0.173 | 0.537 | 0.177 | 4439 / 8627 | colloquial -0.419; general -0.399 |

- Attribution (prose): the rules parts read `not available` because V2C and L2C did not run (gates paragraph 78). The header and filter parts are differences of report means; none is beyond the band of 0.02. Every arm is outside the text-chat budgets (retrieval p50 at most 1000 ms, p95 at most 2000 ms). The plan 08.1-09 arms on the same site were outside these budgets too (V1, L1).

deployment restored: yes
STRUCT step 4 estimate: $0.00 (read; usage; items=1; certain; read-only; run=usage-read)
STRUCT step 4 actual: $0.00
STRUCT spend: $9.38

- Restore (prose): the four branch-scoped preview values are back at the recorded read (RAG_CITATIONS true, RAG_LEXICAL_SCORING bm25, RAG_RERANKER none, RAG_SUPPORTED_LANGUAGES it,en); RAG_ATTRIBUTE_FILTER and RAG_DOC_ATTRIBUTES, which this plan created, are parked in the development target with their defaults (no delete tool); the branch's RAG_EVAL_SECRET stays rotated, because its earlier value was never read. The restore deployment dpl_BKhVFFeA8kCD4sNi4J3bF8KuxZdG (the branch's own commit f694c327) was probed at 12:53Z: those four values read as recorded and neither attribute switch is set. The automation bypass is revoked (none left). The 44 shared preview names and every production value were never changed.
- Spend (prose): the provider keys are not readable from this session, so, as in the tracer record, the figures are computed from the traffic the traces show. Builds $3.30 (the three `profile` lines). Voyage rerank-3: the traces of every V probe and run, the two incomplete V2 attempts included, report 121,524,822 rerank tokens, $6.08 at $0.05 per million tokens. Query embeddings: about 4,600 queries of about 29 tokens, under $0.01. The local arms make no paid rerank call. Total $9.38, above the STRUCT cap of $7.50 by $1.88. Cause: the tracer's `measured cost per run: … rerank $0.81` counted 75 candidates of about 452 tokens per query (about 16 million tokens a run), while the traces report about 29 million billed tokens per full V run (the rerank usage counts the query with every candidate), so each V run cost about $1.46 against the $0.82 the cap check used; the two incomplete V2 attempts added about $1.69. The overrun was found at this read, after the runs; the cap line is not changed after the result.
structure arm recorded
