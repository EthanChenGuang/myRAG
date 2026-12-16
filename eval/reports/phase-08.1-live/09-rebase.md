# Phase 8.1 plan 08.1-09: rebuild of the two baselines (label REBASE, gates paragraph 64)

This record holds commit ids, hashes, counts, switch names and metrics only: no question, no answer, no corpus text, no prompt text and no secret value. Run directories and baseline files stay private (git-ignored).

registered before run
gates commit: a4db2e17b8d8d85c6d30182351b0b54f38e4fda6
golden v1 sha256: a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f
manifest in force: v2 sha256 43d7210bd5b6898ae6a2d86f72cfcabe8670c5b93479a840be7d51e1a6400fca files=1018
REBASE cap approved: $3.00 (2026-12-14)

E1 evaluation use: allowed (2026-11-29)
E3 evaluation use: allowed (2026-11-30)

## Owner start

The owner typed 「批准重建基线，上限 $3.00」 in the executing session on 2026-12-14; the standing delegation of 2026-12-06 (run it yourself; and all such tests from now on) covers the preview's values, redeploys, probes, runs and the restore. The orchestrator cleared the label after the review of gates paragraph 64 on 2026-12-14.

REBASE owner start: 2026-12-14

## Automatic step the session started (free read)

REBASE step 1 estimate: $0.00 (read; vercel; items=1; certain; read-only; run=values-read)
REBASE step 1 actual: $0.00

deployment values recorded: 45 names sha256 5724922f397282e723991a88edba37c6837eb88bde4ac6e4a252ccc9d083551d

## Runs (preview dpl_DRuYJYZKr5z2kb4AbTF8JN4nsdGn of f694c327, branch owner-test/08.1-09-rebase, branch-scoped values)

Probe note: the effective config hash covers every RAG_* name the deployment carries. Since 2026-12-06 the deployment gained names the registered union does not hold (the four RAG_LEXICAL_DF_CUTOFF* entries of plan 08.1-34, which no file under src/ at f694c327 reads) and changed the shared language list (it,en since 2026-12-08), so a probe hash cannot equal the tracer's. The stages equal the tracer's REF-A probe; equivalence is read from the metrics of the three runs against the tracer's reference A row.

REF-A probe: effective_config_hash=90f1db2ddcff1242f540ae7d0d37cc5980330fd3fe048b66c980be5d70f472a3 stages=analyze:ok,embed:ok,search:ok,legacy_rank:ok,post_filter:ok,assemble:ok
REF-A.1 run: id=ed4eb459-38f8-41d4-b5de-f691f23cfcbc golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=6443ad0b7d381b3a619c02b68ca9104857603250a3a2de05d1778d8da74444f6 effective_config_hash=90f1db2ddcff1242f540ae7d0d37cc5980330fd3fe048b66c980be5d70f472a3 items=476 valid=yes
REF-A.2 run: id=3fceee81-5882-4651-97a1-759787dd2a60 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=6443ad0b7d381b3a619c02b68ca9104857603250a3a2de05d1778d8da74444f6 effective_config_hash=90f1db2ddcff1242f540ae7d0d37cc5980330fd3fe048b66c980be5d70f472a3 items=476 valid=yes
REF-A.3 run: id=c22edc69-636c-44e1-91b3-db8c3a8ccecb golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=6443ad0b7d381b3a619c02b68ca9104857603250a3a2de05d1778d8da74444f6 effective_config_hash=90f1db2ddcff1242f540ae7d0d37cc5980330fd3fe048b66c980be5d70f472a3 items=476 valid=yes

Difference note: reference A reads recall@5 0.512, recall@10 0.620, MRR 0.403, false refusal 0.000 in each of the three runs, against 0.504, 0.605, 0.391 and 0.008 in the tracer. The documents are unchanged since 2026-12-02 (1015 current ready versions of the eval organisation); the chunk table holds about 50,000 rows today, all of profile legacy, where on 2026-12-06 it also held the trial profiles' rows (about 254,000 chunks counted on 2026-12-02), which shared the HNSW index of the dense leg and were purged later. The rebuilt baselines therefore describe today's database, the state every later arm runs on.

REF-B probe: effective_config_hash=200f20c93ae76b0d38dae1df7438627943b9e6452cc13611db77c027180e5183 stages=analyze:ok,translate:disabled,terminology:disabled,attribute_resolve:disabled,embed:ok,search:ok,fuse:ok,dedupe:ok,rerank:ok,refusal:ok,diversify:disabled,expand_parents:disabled,injection_check:ok,assemble:ok,compress:disabled
REF-B.1 run: id=c4bb6558-fc8f-400a-922f-6a4675bbab2a golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=91c1ce94f17689d9aa4e4156badecff38c80005c383d65c67e4bdb98da4dec12 effective_config_hash=200f20c93ae76b0d38dae1df7438627943b9e6452cc13611db77c027180e5183 items=476 valid=yes
REF-B.1 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
REF-B.2 run: id=2eaeb8ef-23f8-44e1-ac14-bea1bb219653 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=91c1ce94f17689d9aa4e4156badecff38c80005c383d65c67e4bdb98da4dec12 effective_config_hash=200f20c93ae76b0d38dae1df7438627943b9e6452cc13611db77c027180e5183 items=476 valid=yes
REF-B.2 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
REF-B.3 run: id=769b4c00-ab93-4ece-9635-250b24b98b71 golden_sha256=a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 run_config_hash=91c1ce94f17689d9aa4e4156badecff38c80005c383d65c67e4bdb98da4dec12 effective_config_hash=200f20c93ae76b0d38dae1df7438627943b9e6452cc13611db77c027180e5183 items=476 valid=yes
REF-B.3 injection: traces checked=476 chunks flagged=0 chunks dropped=0 traces with a drop=0 refused injection_filtered=0
REF-A run-to-run: differs
REF-A spread: recall_at_5=0.000000 recall_at_10=0.000000 mrr=0.000034 correct_refusal_rate=0.000000 false_refusal_rate=0.000000
REF-A items differing between runs: 3 of 476
REF-A stability: stable
REF-B run-to-run: differs
REF-B spread: recall_at_5=0.000000 recall_at_10=0.000000 mrr=0.000181 correct_refusal_rate=0.000000 false_refusal_rate=0.000000
REF-B items differing between runs: 3 of 476
REF-B stability: stable

Baselines note: `rag_eval.baseline record-reports` refused both triples without `--allow-spread` (MRR of slice category:general differs between runs in the fifth decimal) and wrote both with it.

baseline ref-a sha256: c8f0d6ba664b3fd1f6b463939446b06b1daf58a5c3417255a12cb93c4af0cecb
baseline ref-b sha256: fc5268f41e0a2a177b958edf788805fa4b1563bb5238e16be53a128f6988ca0f

Restore: the general Preview and Production entries were never changed by this label (re-read: 57 general entries equal to the step-1 read, none edited after the label began); the 27 entries scoped to branch owner-test/08.1-09-rebase were set back to the general value of each key and the branch redeployed (dpl_6PBpdkkxvnzwYxVKpFNwf1UrrRpi); the restore probe served every value of the step-1 read (reranker disabled, lexical scoring bm25, injection check drop). The automation bypass of this label is revoked (none left). The branch-scoped entries remain for the QUERY label (the connector has no delete); they equal the general values meanwhile.

deployment restored: yes

## Automatic step 2 (free read)

REBASE step 2 estimate: $0.00 (read; usage; items=1; certain; read-only; run=usage-read)
REBASE step 2 actual: $0.00

Usage basis: the site's provider keys are not readable from this session, so usage is computed from the traffic the traces show, as in the tracer: 2,859 embedded queries at about 29 tokens and USD 0.02 per million tokens (USD 0.0017), and 1,429 reranked queries counted at the full rerank input cap of 75 candidates of about 452 tokens at USD 0.05 per million tokens (USD 2.4222, an upper bound). Total USD 2.4238.

## Upload (gates paragraph 64)

Both baselines uploaded to the private bucket `eval-artifacts` through owner-issued signed upload URLs (create only, no upsert), 2026-12-14 about 16:48Z: `medical/phase-08.1/baselines/ref-a.json` (197995 bytes, sha256 c8f0d6ba664b3fd1f6b463939446b06b1daf58a5c3417255a12cb93c4af0cecb; HTTP 200) and `medical/phase-08.1/baselines/ref-b.json` (195381 bytes, sha256 fc5268f41e0a2a177b958edf788805fa4b1563bb5238e16be53a128f6988ca0f; HTTP 200). A second write of each was refused (409 KeyAlreadyExists), and the stored sizes equal the local files. No text in git.

REBASE spend: $2.43

Re-registration of 2026-12-14: gates paragraph 64 names operations-08.1-09-rebase.md as the log of label REBASE (wording only).

registered before run
gates commit: 23f3ee0f89c09fe27fdbdcce5f50ae7cc297954f

Re-registration of 2026-12-14: gates paragraph 67 (label BM25ISO) adds configuration files; no line of this record changes.

registered before run
gates commit: 93efc119847f1874407dfe8e725184cd9ea8420c
