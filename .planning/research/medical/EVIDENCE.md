# Medical site: evidence on record before Phase 8.1

**Status:** summary of ledger entries, numbers only. Source: `handoff/ledger/cloud-sessions.md` on `ops/orchestrator-briefs`, entries of 2026-11-26 (12:02Z to 22:25Z), and `handoff/eval-medical/summary.md`. No question, answer or corpus text is in this file. The result files themselves (`exp1/RESULTS.md`, `exp2/RESULTS.md`, `exp3/RESULTS.md`) are in the session scratch directories of that day and in the private bucket backup; plan 08.1-01 checks which of them can still be read.

## Corpus and golden set

| Item | Value |
|---|---|
| Corpus | AIFA product information, Italian: 395 products, 790 PDFs (one RCP and one FI each), 100 active ingredients, 11,655 pages, about 11.16 M tokens |
| Licence | AIFA open data CC BY 4.0 for the listing; the PDFs carry no separate licence statement (kept private, not redistributed) |
| Corpus split | whole active ingredients: 80 train, 20 test (seed 42, stratified by ATC level 1) |
| Baseline ingest | started 2026-11-26 12:02Z into `myrag-medical` (default profile, no cleaning, local Docling, cap $5); the ledger does not record its completion count; exp2 reports a full index of 30,789 chunks |
| Golden v1 | 476 items (407 answerable, 69 no-answer; 69 multi-passage), machine-drafted, 45-item machine spot check with 5 errors fixed, frozen 2026-11-26 14:23Z, SHA-256 begins `a98e513b`; backup in the `eval-artifacts` bucket of `myrag-medical`; never in the repository |
| Human review | none so far |

## Experiments (all in memory, none through the application)

| Experiment | Set | Finding |
|---|---|---|
| exp1 ($2.58) | 81 dev questions, 6,120-chunk subset | Recall@10: BM25 .716, `text-embedding-3-small` .741, Qwen3-8B .716, BGE-M3 .716, RRF(BM25 + dense) .778; no difference significant |
| exp2 ($0.09) | golden v1, 407 answerable, full index | Recall@10: BM25 .766, `text-embedding-3-small` .774, Qwen3-8B at 1024 dimensions .791, RRF of three .803, the only arm significantly above the default dense arm. Qwen3-8B significantly better on doc@1 (+5.7 points); its hosted latency failed the online budget (p50 3.7 s, p95 22 s on one host; p50 0.55 s, p95 1.5 s on another). RRF scores are useless as a refusal signal |
| exp3 ($6.07) | golden v1, RRF(BM25 + default dense), top 50 | Voyage `rerank-3`: Recall@10 .793 to .897, MRR .620 to .798, nDCG +16.7 points, all-evidence@10 +27.5 points, all significant; call latency p50 0.18 s, p95 0.32 s. Refusal on the rerank score: AUROC .885 to .992; false refusal at a false-answer rate of at most 5%: 39.9% to 4.9%. `rerank-3-lite` tied. A Cohere reranker was slightly worse. Qwen3-8B added nothing after reranking |

## What this evidence is and is not

- It was measured in memory, on exported chunks, with a BM25 of the experiment script. The application's own lexical leg (`ts_rank_cd` or Phase 4.4 BM25), fusion, rerank text and refusal gate were not exercised. Phase 8.1 measures the same ideas through the application.
- Golden v1 was read by exp2 and exp3, and the arms of Phase 8.1 were chosen from those readings. It can select on DEV; it cannot give the scorecard verdict (DOM-06).
- Golden v1 is machine-drafted. Gate population `real` does not count it.
- General production: the ledger entry of 2026-11-26 22:25Z records `RAG_PIPELINE=v2`, `RAG_LEXICAL_SEARCH=true`, `RAG_RERANKER=voyage` set on the general production deployment. The planner did not read production. If that is still so, the general system customers use today is not the shipped default configuration (owner decision X3).
- The medical deployment `rag-med` (named `myrag-medical-eval` at the time): the owner states it runs the general defaults. Plan 08.1-01 records its switch values.

## Live probe of 2026-11-28 about 23:25Z (orchestrator, medical pre-launch deployment)

Relayed by the orchestrator; rows are on `ops/owner-actions` at `reports/latency/2026-11-28-voice-b4-rows.jsonl`. This is the first reading through the application.

| Item | Value |
|---|---|
| Setup | `rag-med` (named `myrag-medical-eval` at the time) on v2 with the lexical leg and reranker as set on that deployment; the medical organisation; 5 fixed Italian questions; 30 requests per profile (chat and voice) |
| Refusal threshold in the trace | 0.65, the legacy similarity floor, because the active embedding profile has no calibration; the trace's suggested threshold reads 0.35 |
| Refusals | 12 of 30 requests in each profile were refused as below the similarity floor: the same 2 of the 5 questions, both answerable, scoring about 0.60 |

Reading: on the medical corpus the uncalibrated floor refuses answerable questions. Five questions are too few to estimate a rate; this is the motive for the refusal-calibration arm, not its result. No threshold was changed; calibration goes through `rag_eval.calibrate refusal` under gates registered first.
