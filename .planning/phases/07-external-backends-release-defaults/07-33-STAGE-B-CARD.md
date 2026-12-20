# 07-33 Task 3, Stage B: owner card (prepared 2026-12-20, not started)

**What it decides:** the release defaults (ADM-02) for the finance site. This is a per-site reading, under the orchestrator's provisional ruling. The run writes the non-provisional `eval/config/release-defaults.json` and `eval/decisions/defaults-<date>.md`; Task 4 then applies them. pgvector stays the backend: under defer-external, Weaviate and Qdrant are recorded as `backend_not_provisioned` (07-32).

**Inputs:**
- Stage A decision: `eval/decisions/regression-plan-live-a2.decision.json`. Its top two are c1 = v2/voyage and c2 = v2/local_bm25.
- Golden: finance golden v1, **test split, 384 items**. Every run consumes one test-split use, recorded in `eval/decisions/test-split-ledger.jsonl`. The budget is 21, one per registered config.

## Plan (dry run, $0, not registered)

Command: `regression plan --stage b --split test --stage-a-decision eval/decisions/regression-plan-live-a2.decision.json --backends pgvector --out eval/decisions/regression-plan-live-b.json`. The dry run produced 21 configs, and the registration is made on the go.

| # | Config | What it sets on rag-fin Preview |
|---|---|---|
| 1 | `b.incumbent` | the shipped values: RAG_PIPELINE=legacy, RAG_RERANKER=none, RAG_CONTEXT_TAGGING=false, RAG_INJECTION_CHECK=off, everything else default |
| 2 | `b.pgvector.c1` | the Stage A c3 env: v2, voyage, context tagging true, injection check drop |
| 3 | `b.pgvector.c2` | the Stage A c2 env: v2, local_bm25, the same overlay |
| 4-20 | `ablate.<switch>` (17) | the stage-B winner with one switch flipped, resolved by the tool at run time: pipeline, lexical search, refusal threshold, edge order, compression, parent-child, HNSW iterative scan, lexical translation, query layer, query framework, HyDE, citations, groundedness, context tagging, injection check, ingest pipeline, embedding profiles |
| 21 | `confirm` | the final default map |

The runner prints each config's full env before it runs (`--interactive-env`); the orchestrator applies it and redeploys. An ablation the tool resolves as identical to its comparator is skipped and costs no deploy.

## Deploys, time, cost

- **Deploys:** up to 21 (fewer when consecutive configs share an env or an ablation is skipped). About 3 min each, plus about 5 min per run, so roughly 3 hours end to end.
- **Cost (retrieval only, the pair primary metric as in Stage A):**
  - Voyage rerank is about 35k tokens a query, about 13.4M tokens a run, about $0.67 a run at rerank-2.5.
  - If c1 (voyage) wins, about 19 runs carry Voyage: **about $13**.
  - The query-layer and HyDE ablations add under $0.20 of query-model calls; embeddings are under $0.05.
  - **Estimate $13–14, cap $20.**
  - If c2 (local_bm25) wins, about $1.
- **Not covered by this card:** the three judge runs named in plan Task 3 step 2 need generated answers. On `--base-url` runs the regression harness asks for retrieval only, so this card uses the pair primary metric (recall@10 plus correct refusal). A judged Stage B is a separate decision, adding about $5–15 for answers and judge calls.

## Prerequisites

1. **Merge, or run from, `exec/07-33-prep`.** It carries three tool fixes: `--backends`, `run --org`, and reranker arms under v2.
2. **Re-open the rag-fin Preview eval setup** as for Stage A:
   - the eval domain on owner-test/11-11;
   - the Preview-only lock entries;
   - RAG_EVAL_ENDPOINT_ENABLED=true and RAG_EVAL_ALLOWED_SCOPES;
   - the bypass and eval-secret network secrets. They are still saved; revoke the bypass after the run.
3. **No database write.** Ingestion-side ablations (ingest pipeline, embedding profiles) are inert at query time and are read as such.

## Owner start sentence

> 07-33 Stage B: run pgvector-only on the finance test split, cap $20

After the run comes the blocking-human review of the record (Task 3 step 3), then Task 4 (apply the defaults; automated).
