# Plan 08.1-12: dictionary arm (medical site)

Executor session: session_01X342skBZAe9wzR9jvSque7, branch `exec/08.1-12` from `exec/08.1-11` 387a140c6. Target: the medical site's database (Supabase `fsgaeysipkukqoocgzbx`, shown as `e9539992`) and Vercel project `rag-med`. Counts, ids, hashes and dollars only; no dictionary entry or product name.

## Registration

registered before run
gates commit: c2f0bd7b7327f928a1b457c1ddb8dc2591ca06d9
gates file sha256: 99f495920c3c1690ea02f55707d9a9ca597939de842db6e15873529faa4f5857
SHA256SUMS sha256: 92cea85385eefb90338f071b42ab06a12b8ecfda66f61269a08d0a1588b03808
golden v1 sha256: a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f
manifest in force: v2 sha256 43d7210bd5b6898ae6a2d86f72cfcabe8670c5b93479a840be7d51e1a6400fca files=1018
baseline ref-a sha256: c8f0d6ba664b3fd1f6b463939446b06b1daf58a5c3417255a12cb93c4af0cecb
baseline ref-b sha256: fc5268f41e0a2a177b958edf788805fa4b1563bb5238e16be53a128f6988ca0f
TERMS cap approved: $3.00 (2026-12-21)
T1: use: yes (2026-11-30)
licence rows checked: T1

## Task 1
listing source (prose): the private copy of plan 08.1-06 is not in this session's private directory, so the listing is downloaded again (step 1).

TERMS step 1 estimate: $0.00 (download; agency; items=1; certain; read-only; run=listing-download)
listing source: download (2026-12-21) sha256 ba950ead9b792588b2e258819bf1990e591a78998ebd5f85d5e58fa58e93af79
TERMS step 1 actual: $0.00


gates commit: 4fa2d72e54398aec76c889dbe82793854e87726d
gates file sha256: 55d7b246836887f0350603e345c9e3848fe5fb13c68e8c560f621de860bbd138
SHA256SUMS sha256: 92cea85385eefb90338f071b42ab06a12b8ecfda66f61269a08d0a1588b03808

dictionary build: entries=483 variants=2729 dropped ambiguous=197 dropped long=32 batches=1
dictionary csv sha256: 4f229af212e92e066db2825fd16f9c7ca46503acbbb2bb899ff27a13b982839a

- Build (prose): `build_terms_csv.py --names-json` over the downloaded listing (159,938 rows) for the 282 classification codes of the 1015 current documents (485 substances, 3,329 names), then `finalize_terms_csv.mts` with the import's own normalisation (gates paragraph 81): 1 substance merged by letter case, 4 names equal to their substance or repeated, 2 names under two substances (counted with the ambiguous ones), 1 chain, 593 names beyond 16 per substance, 1 substance left without names. The batch stays under `eval/golden/private/medical/tenant-data/terms/`. The first build (554 rows, several rows per substance) gave 76 dry-run issues and was not applied.

gates commit: fa2a4139c3754dfec46bab8e4abf00c69892a7bd
gates file sha256: 5df2ca3d2b9da06d42533fcb836e278d8f065c89faf20b7105821f0972db97d9
SHA256SUMS sha256: 92cea85385eefb90338f071b42ab06a12b8ecfda66f61269a08d0a1588b03808

TERMS owner start: 2026-12-21
import: batches applied=1 create=483 update=0 unchanged=0 layer_version=1 entries_sha256=b2a5e47d2feb29ff5ee9cdb675eb2223d925edd20a231553222c677db7add5b6
layer: workspace

- Import (prose): owner words "Start 08.1-12", "Okay, do as you are suggested" and "Add me as org admin" (2026-12-21). Through `importTerminology` (gates paragraph 80), actor the owner's operator-admin account, layer the eval organisation's tenant key, mode merge; the dry run reported 483 creates, no issue and layer version 0, and the apply with expected version 0 wrote layer version 1. The shared layer was not written. The TERMS cap was raised by the owner to $3.00 before any spend (the first cap line above copies the decisions record's last).

## Task 2

transition check: clear (2026-12-21T18:50Z)
E1 evaluation use: allowed (2026-11-29)
E3 evaluation use: allowed (2026-11-30)
TERMS step 2 estimate: $0.00 (read; vercel; items=1; certain; read-only; run=values-read)
deployment values recorded: 44 names sha256 25eb1ec13428903147ff2b626791f9166386f1518c63198bbce164ffefe02ce1
TERMS step 2 actual: $0.00

- Task 2 (prose): the arms run on a preview deployment of the production commit `c5650a2e` under the branch-scoped preview values of `owner-test/08.1-09-rebase`, as in plan 08.1-11 (the shared preview and production values are not changed); the requests carry the deployment-protection bypass header and pass through the client retry wrapper of gates paragraph 79.
V5 probe: effective_config_hash=f12dbef648013d24735f60278a3db42c615c1253b65a97e14f298f1b8c0cab08 stages=analyze:ok,translate:disabled,terminology:ok,attribute_resolve:disabled,embed:ok,search:ok,fuse:ok,dedupe:ok,rerank:ok,refusal:ok,diversify:disabled,expand_parents:disabled,injection_check:ok,assemble:ok,compress:disabled
V5 run: id=12af512c-8bb4-4211-9e20-b6667eadf00e golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=de2dda91ee4d7186dba9ea9545a9cc68e51835640baadc901f841a62022dfc84 effective_config_hash=f12dbef648013d24735f60278a3db42c615c1253b65a97e14f298f1b8c0cab08 items=476 valid=yes
V5 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
V5 vs REF-B recall_at_10: no difference shown
V5 vs REF-A recall_at_10: shown better
V5 traces with an expansion: 323 of 476
V5 no-answer slice vs REF-B: correct_refusal_rate +0.000 [+0.000, +0.000] within band

- V5 (prose): state V5 (deployment dpl_FHGRAXEaFwY35YDW8x7wnRuTaNJ7), 18:51Z–19:07Z, 476 of 476 traces, no resend. Validity (G12-3, R0-7): the terminology stage ran on 476 of 476 (layer version 1 of the workspace layer); 323 traces carry at least one dictionary match (expansion); rerank served on 476; injection mode `drop` on all 476, no unavailable detector. Golden hash and item count equal REF-B.1's. Against REF-B: recall@10 +0.004 [−0.008, +0.015], MRR +0.000 [−0.010, +0.010]; report means recall@10 0.727, MRR 0.588. On the 54 no-answer items the correct refusal rate equals REF-B's on every item (no item changed), so under the sibling rule no answer drawn from another document of the same group appeared where REF-B refused. The terminology stage took p50 0 ms and p95 4 ms, inside its 5 ms budget.
L5 probe: effective_config_hash=7c3c32c90403650df6dd02ea7291a0fd6dfe620e9b9262235dcb57ee25e5ea32 stages=analyze:ok,translate:disabled,terminology:ok,attribute_resolve:disabled,embed:ok,search:ok,fuse:ok,dedupe:ok,rerank:ok,refusal:ok,diversify:disabled,expand_parents:disabled,injection_check:ok,assemble:ok,compress:disabled
L5 run: id=e918f564-c777-4683-b12c-40029a608935 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=5074a45651a3186a066810b617e3c963e5c63c302ab2ebc9f10f0a248fcb5f92 effective_config_hash=7c3c32c90403650df6dd02ea7291a0fd6dfe620e9b9262235dcb57ee25e5ea32 items=476 valid=yes
L5 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
L5 vs REF-B recall_at_10: shown worse
L5 vs REF-A recall_at_10: shown worse
L5 traces with an expansion: 323 of 476
L5 no-answer slice vs REF-B: correct_refusal_rate +0.000 [+0.000, +0.000] within band

- L5 (prose): state L5 (deployment dpl_7BzbK7XTfhAVQCYpKbDbjcEURVXK), 19:13Z–19:27Z, 476 of 476 traces, no resend. Validity: terminology ran on 476 of 476 with 323 expansions; the local reranker served on 476; injection mode `drop` on all 476, no unavailable detector. Against REF-B: recall@10 −0.422 [−0.478, −0.366], MRR −0.423 [−0.476, −0.370]; report means recall@10 0.301, MRR 0.165. No-answer slice equal to REF-B on every item. Terminology stage p50 0 ms, p95 2 ms.

latency V5: outside budgets
latency L5: outside budgets

Report means and paired recall@10 differences against REF-B by category slice (selection population, 476 items; latency is the retrieval total; V0 from the tracer record, L0 from the record of plan 08.1-09):

| Arm | recall@10 | MRR | correct refusal | false refusal | p50 / p95 ms | recall@10 vs REF-B by category |
|---|---|---|---|---|---|---|
| arm V0 | 0.708 | not in the tracer record | 0.648 | 0.113 | 1727 / 2797 | earlier record |
| arm L0 | 0.310 | 0.156 | 0.648 | 0.109 | 789 / 1165 | earlier record |
| arm V5 | 0.727 | 0.588 | 0.648 | 0.109 | 1790 / 3210 | colloquial +0.000; general +0.004 |
| arm L5 | 0.301 | 0.165 | 0.648 | 0.109 | 1422 / 2663 | colloquial -0.419; general -0.423 |

- Readings (prose): the dictionary arm moves neither family beyond the band: V5 against REF-B +0.004 recall@10 (V0 0.708 in the tracer), L5 −0.422 at the local-reranker level (L0 0.310). The no-answer slice is unchanged in both, so expansion made no absent product look answerable. Both arms are outside the text-chat budgets (retrieval p50 at most 1000 ms, p95 at most 2000 ms), as the earlier arms on this site.

deployment restored: yes
TERMS step 3 estimate: $0.00 (read; usage; items=1; certain; read-only; run=usage-read)
TERMS step 3 actual: $0.00
imported layer kept: yes (inert while the switch is off)
TERMS spend: $0.86

- Restore (prose): the four branch-scoped preview values are back at the recorded read; RAG_TERMINOLOGY and RAG_TERMINOLOGY_DENSE, which this plan created, are parked in the development target with `false`; the restore deployment dpl_HqUoAbFYkyLdiKL5ddQWgB4dPM2o (the branch's own commit f694c327) was probed at 19:33Z with every recorded value and the terminology stage `disabled`; the automation bypass is revoked (none left). The shared preview and production values were never changed. The workspace layer (version 1, 483 entries) stays in the database and is read only while the switch is on.
- Spend (prose): computed from the traces, as in the tracer record (the provider keys are not readable here). Voyage rerank-3: 17,100,300 billed tokens over the V5 probe and run, $0.86 at $0.05 per million tokens (V5 searched the legacy chunks, smaller than the profiles of plan 08.1-11). Query embeddings about 950 queries, under $0.01. The local arm makes no paid rerank call. Total $0.86, inside the TERMS cap of $3.00.
dictionary arm recorded
