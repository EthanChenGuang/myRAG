# Phase 8.1 plan 08.1-27: cross-review of the selection population of golden v1

This record holds counts, hashes, dates, dollars and register copies only: no item text, no passage, no translation, no judge reason and no secret value.

registered before run
gates commit: 851c5b3b6d815d502e3b9572f71aee67761f1394
gates file sha256: 62c7c6383da5027377886d2bd0bd6d38adc2a25a3fc30455b0aed460328b22d8
SHA256SUMS sha256: adeb70888f3b32623be35b667c2b8b980edef3d2dd24b28890cc29d6e70e8ed5
review config: sha256 5a793c9e8f5f471f86102472140f9d5cc63965cb70bdf7917b1951be2cda55fd prompts=3 tool commits=28
scripts commit: 59094b87c7a2e9d3b78d80041048bdb05e6adaae

The gates commit is amendment paragraph 38 (owner decision D-57): it names the twenty-eight commits of the review tool picked from its trunk branch `quick/golden-cross-review` (`7417cc15..0abd8bd0`, picked as `13b517c8..c3295643`), a deviation of the kind R0-9 carries, and registers `configs/golden-review.medical.json`. The scripts commit is the head of `ops/orchestrator-briefs` that holds the step scripts of plan 08.1-23 (`pools.py`, `rerank.py`, `embed_pass.py`, `mem_common.py`) unchanged and the new read script `eval-medical/phase-08.1/scripts/restore_review_inputs.py` of LIVE-27 step 1.

## Task 1: registration, registers, caps

Copies of the last decision lines of the egress register for the rows this plan's steps depend on (E1 and E3 for the candidate step's embeddings and rerank, E4 the router, E11 the Anthropic account of J-A, J-B and the translator, E13 the upstream of J-G):

E1 evaluation use: allowed (2026-11-29)
E3 evaluation use: allowed (2026-11-30)
E4 evaluation use: allowed (2026-11-30)
E11 evaluation use: allowed (2026-12-03)
E11 customer data: refused (2026-12-03)
E13 evaluation use: allowed (2026-12-03)
E13 customer data: refused (2026-12-03)

Caps from the owner's word of checkpoint C-X5, typed in the orchestrator session on 2026-12-03 and relayed verbatim (`24-review-route.md`): 「批准上限：XREV-A 45，XREV-R 15，XREV-V 1，RETEST 3」 (RETEST is plan 08.1-29's).

XREV-A cap approved: $45.00 (2026-12-03)
XREV-R cap approved: $15.00 (2026-12-03)
XREV-V cap approved: $1.00 (2026-12-03)

Inside the caps (registered `budget_usd`, cumulative over the run directory): J-A `claude-fable-5-2` 26.00, J-B `claude-opus-5-5` 13.00, translator `claude-opus-5-5` 5.00, 1.00 unassigned (XREV-A); J-G `google/gemini-3.1-pro-preview` 15.00 (XREV-R).

reserve v1 (tool label test): items=156 unjudged

## Task 1: private inputs (LIVE-27 step 1, a free read)

LIVE-27 step 1 estimate: $0.00 (read; supabase; items=2; certain; read-only; run=private-restore)

Basis: reads of the private bucket cost nothing (R0-11 case (a)). The two objects known from the operations logs of plans 08.1-02 and 08.1-08 are golden v1 (`golden/golden-v1.jsonl`, the inventory's file) and its conversion with document ids (`golden/golden-v1.goldenitem.jsonl`); listings of the prefix decide whether the export in force (the formal export of 32524 chunks) and the lists and pools of MEMORY step 11 are in the bucket, and any further object read is counted in the actual's paragraph.

