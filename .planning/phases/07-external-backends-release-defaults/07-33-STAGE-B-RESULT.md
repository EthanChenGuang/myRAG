# 07-33 Task 3, Stage B (plan live-b): result

- Plan: `eval/decisions/regression-plan-live-b.json`, canonical sha256 `88d9500c…f55b`.
- Site: finance (rag-fin Preview, owner-test/11-11 @07f25d57). Golden: finance golden v1, test split, 384 items (308 answerable, 76 no-answer). Retrieval only.
- Owner's spend sentence typed in the executor session at about 21:20Z (cap $20).
- Deviation D-1: 11 ablations skipped as inert under legacy (`07-33-STAGE-B-DEVIATION.md`).
- Outputs: `decide` wrote the **non-provisional** `eval/config/release-defaults.json` and `eval/decisions/defaults-2026-12-20.md`.

## Runs

Test-split uses: 10 of a budget of 21, all registered. Each run had 384 items and 0 edge errors, and the deployed-env check against the trace `rag_env` passed for every config.

| Config | Recall@10 | Recall@5 | MRR | Correct refusal | False refusal |
|---|---|---|---|---|---|
| b.incumbent (legacy/none) | 0.425 | 0.354 | 0.262 | 0.329 | 0.088 |
| b.pgvector.c1 (v2/voyage) | 0.464 | 0.451 | 0.411 | 0.750 | 0.412 |
| b.pgvector.c2 (v2/local_bm25) | 0.295 | 0.256 | 0.198 | 0.750 | 0.412 |
| ablate.rag_pipeline (incumbent + v2) | 0.338 | 0.276 | 0.205 | 0.750 | 0.412 |
| ablate.rag_lexical_search | 0.422 | 0.354 | 0.262 | 0.329 | 0.088 |
| ablate.rag_refusal_threshold | 0.422 | 0.354 | 0.262 | 0.329 | 0.088 |
| ablate.rag_context_edge_order | 0.425 | 0.354 | 0.262 | 0.329 | 0.088 |
| ablate.rag_injection_check (drop) | 0.425 | 0.354 | 0.262 | 0.329 | 0.088 |
| ablate.rag_embedding_profiles (on) | 0.425 | 0.354 | 0.262 | 0.329 | 0.088 |
| confirm (= incumbent) | 0.422 | 0.354 | 0.262 | 0.329 | 0.088 |

## Decision (tool-written, registered rules, unchanged)

- **Stage-B winner: `b.incumbent`.** The shipped defaults stay as they are: every DFLT and ablation variable keeps its current value, so Task 4 changes no default.
- **Backend: pgvector.** Weaviate and Qdrant are `backend_not_provisioned` (defer-external, 07-32); reason `no_valid_backend`.
- **Every combination and every run ablation is `keep_incumbent`, with reason `injection_not_measured`.**
  - The registered rule requires the injection attack-success rate measured at 0 on the `category:injection` slice. The finance golden set has no injection items, so no challenger can be adopted on this site.
  - So this is not a measured "worse" verdict. On the pair primary, c1 (v2/voyage) is **+0.421**, against **−0.130** for c2. The gated slices also show every v2 arm with false refusal 0.412 against 0.088.
- **Confirmatory run:** `failed (injection_not_measured)`. Its env equals the incumbent, and its metrics equal the incumbent within 0.003.
- **Skipped ablations** (D-1) are recorded by `decide` as `no_comparator`.
- **Per language** (en n=139, it n=133, zh n=112): no language is below its baseline.
- **Latency:** chat total p50 744 ms and p95 1592 ms, within the 1000/2000 budget. Stage embed p95 is 383 ms against a 200 ms budget, and search p95 588 ms against 400 ms (both report-only). Voice was not measured.
- **Cost:** rerank $0 for the incumbent; query embedding and generation `not_measured` (retrieval-only run); external store $0.
- **ADM-02 reading:** per site (finance), as the orchestrator's provisional ruling. The record carries no golden item text.

## Spend

Voyage rerank, c1 only: 13,975,141 tokens, about $0.70. Every other run cost about $0. Stage B total ≤ $0.75 against the $20 cap.

## Open items

1. **`node scripts/check-release-defaults.mjs` fails on this record** ("record incumbent RAG_RERANKER / RAG_REFUSAL_THRESHOLD / RAG_REFUSAL_FLOOR differs from the Phase 4.1 decision").
   - The checker compares the record's incumbent with the 04.1 `defaults` map even though 04.1 is `not_flipped`.
   - That contradicts owner decision 7a and the checker's own `PHASE4_RETRIEVAL_DEFAULTS` (`scripts/check-release-defaults.mjs:19-26`, used for not_flipped elsewhere), and it contradicts `load_incumbent` in the regression tool.
   - This is a checker defect that predates this run. Fixing it is a ruling for the orchestrator and owner, because it is a checker change.
2. **No live injection measurement exists for the finance site.** Adopting any v2 default on this site needs an injection slice in its golden set, or a separate red-team reading, before a re-run.
