# 07-33 Stage B: gates deviation D-1 (ablations skipped as inert)

Written 2026-12-20 ~22:45Z, after the results of configs 1-6, before c18 runs. Plan `regression-plan-live-b.json`, canonical sha256 `88d9500c…f55b`.

## Facts

- Configs 1-3 ran. The tool kept `b.incumbent` as the stage-B winner: neither v2 combination was adopted. So the registered ablations 4-20 resolve on the incumbent, with RAG_PIPELINE=legacy.
- c5 (lexical search) and c6 (refusal threshold) gave results equal to the incumbent:
  - recall@10 0.422 against 0.425;
  - correct refusal 0.329 and false refusal 0.088, identical.
- The measurement is retrieval only. On `--base-url` runs, run-smoke generates answers only with `--answers`, which the regression never passes.

## Owner words

About 22:35Z, relayed by the orchestrator: "如果没有必要，就从适当的位置停止" ("if unnecessary, stop at an appropriate point"). The orchestrator's ruling at 22:36Z: keep c7, c18, c20 and c21; skip the rest.

## Skipped ablations

Evidence is from the code at 07f25d57, the deployed ref. The legacy path is `src/lib/rag/pipeline.ts:1106-1110`, which leads to `runLegacyPipeline` (1028) and then `runPipeline` (1131).

| Config | Switch | Why it is inert here |
|---|---|---|
| c8 `ablate.rag_context_compression` | RAG_CONTEXT_COMPRESSION | read only into RagConfig (`config.ts:430`); used only by v2 stages (`v2/stages/context.ts`); not referenced by `pipeline.ts` |
| c9 `ablate.rag_parent_child` | RAG_PARENT_CHILD | `config.ts:432`; v2 stages only |
| c10 `ablate.rag_hnsw_iterative_scan` | RAG_HNSW_ITERATIVE_SCAN | `config.ts:433, 818`; v2 search and v2 backend only (`v2/stages/search.ts`, `backend/pgvector.ts`) |
| c11 `ablate.rag_lexical_translation` | RAG_LEXICAL_TRANSLATION | `config.ts:437`; v2 lexical leg only |
| c12 `ablate.rag_query_layer` | RAG_QUERY_LAYER | `config.ts:1242`; under legacy the query layer never runs (`v2/switch.ts:19`); `runPipeline` makes no query-layer call |
| c13 `ablate.rag_query_framework` | RAG_QUERY_FRAMEWORK | needs the query layer (as c12) |
| c14 `ablate.rag_query_hyde` | RAG_QUERY_HYDE | needs the query layer (as c12) |
| c15 `ablate.rag_citations` | RAG_CITATIONS | generation only (`src/lib/rag/generation/answer-config.ts`); no answers in this run |
| c16 `ablate.rag_groundedness` | RAG_GROUNDEDNESS | generation only (`src/lib/rag/generation/groundedness*.ts`); no answers in this run |
| c17 `ablate.rag_context_tagging` | RAG_CONTEXT_TAGGING | legacy reads it at assembly (`pipeline.ts:1260`), but it only wraps the context text and changes no candidate, rank or refusal; the pair metric cannot move |
| c19 `ablate.rag_ingest_pipeline` | RAG_INGEST_PIPELINE | ingestion paths only (`process-document`, `ai-to-rag`, `src/lib/rag/ingest/*`); the eval run ingests nothing |

c7 `ablate.rag_context_edge_order` is also v2-only (`context/edge-order.ts`). It was already deploying when the ruling came, so it runs as registered.

## Kept

| Config | Switch | Why it is kept |
|---|---|---|
| c18 `ablate.rag_injection_check` | RAG_INJECTION_CHECK | the stage is shared by legacy and v2 (`pipeline.ts:334`, `runInjectionStage`); `drop` can remove chunks |
| c20 `ablate.rag_embedding_profiles` | RAG_EMBEDDING_PROFILES | read at query embed on legacy (`embeddings/query-embedding.ts:16, 76`) |
| c21 | `confirm` | |

## How it is recorded and what does not change

- The skipped configs are passed to `regression run --skip-config <name> --skip-reason inert_under_legacy`. The run index records status `skipped` with that reason. No test-split use is spent on them and no ledger line is written.
- `decide`, the thresholds, the scoring and the gates are unchanged. `decide` records the skipped switches as `no_comparator` (regression.py `ablation_verdicts`), and this paragraph is the explanation.
- `confirm` is built from the winner plus the adopted switches only (`resolve_confirm`), so a skipped switch keeps the winner's value.
- The flag is named `--skip-reason` rather than `--reason`, because `--reason` already records why a test-split run outside the plan is needed.
