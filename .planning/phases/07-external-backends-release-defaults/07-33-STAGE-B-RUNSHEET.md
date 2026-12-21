# 07-33 Stage B run sheet (plan live-b)

The plan is `eval/decisions/regression-plan-live-b.json`, registered before any Stage B result:
- canonical sha256 `88d9500cee52976300f2951eb9c1fd2a178244f8c34ccf2eff61bcbacecff55b`
- file sha256 `7cd3adcb72b2b3848df6f675d15cffd32f50f0969578e1a176ad8989b4cb27e4`

It has 21 configs, uses the test split (384 items) with a test-split budget of 21, and runs on pgvector only. Weaviate and Qdrant are recorded as `backend_not_provisioned`. Command: `regression plan --stage b --split test --stage-a-decision eval/decisions/regression-plan-live-a2.decision.json --backends pgvector`.

**Restored Preview baseline assumed:**
- shared production+preview entries: RAG_PIPELINE=v2, RAG_INGEST_PIPELINE=unified, RAG_QUERY_LAYER=true, RAG_QUERY_EXPAND/DECOMPOSE/DATE_NORMALIZE=false;
- every other RAG_* switch at its `src/lib/env.ts` default.

Each config also needs RAG_EVAL_ENDPOINT_ENABLED=true and RAG_EVAL_ALLOWED_SCOPES (finance org).

**Note on the query-layer sub-switches:** the registered envs leave RAG_QUERY_EXPAND, RAG_QUERY_DECOMPOSE and RAG_QUERY_DATE_NORMALIZE unset, which means the shipped default `true`. Preview has them `false` (shared entries 38EM0YENMJaIobDH, 6wn0mSKlniE33aCH, qsM2NikhQrmb9fw9). They act only when RAG_QUERY_LAYER=true, i.e. in configs 12-14. To match the registration, give Preview `true` for those three, split from production the same way as in Stage A, for the whole run. The alternative is to keep `false` and record it as a deviation.

**Order:** configs 1-3 run first. The tool then picks the stage-B winner. Configs 4-20 are the winner with one switch changed, and their env depends on which winner it picks; the runner prints it before each run. Config 21 (`confirm`) is the winner plus every adopted switch, known only after config 20.

**Redeploys:** every one of the 21 envs differs from its predecessor, so there is no grouping: 21 redeploys.

**Deploy ref:** owner-test/11-11 @07f25d57, as in Stage A. The tool fixes are on the eval side only, so no newer app ref is needed.

| # | Config | Preview env differing from the restored baseline (+ eval-route vars + RAG_QUERY_EXPAND/DECOMPOSE/DATE_NORMALIZE=true, see note) |
|---|---|---|
| 1 | `b.incumbent` | RAG_PIPELINE=legacy, RAG_QUERY_LAYER=false, RAG_INGEST_PIPELINE=legacy |
| 2 | `b.pgvector.c1` | RAG_RERANKER=voyage, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 3 | `b.pgvector.c2` | RAG_RERANKER=local_bm25, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |

### Configs 4-20 if the stage-B winner is `b.pgvector.c1` (the tool picks it after configs 1-3)

| # | Config | Preview env differing from the restored baseline |
|---|---|---|
| 4 | `ablate.rag_pipeline` | RAG_PIPELINE=legacy, RAG_RERANKER=voyage, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 5 | `ablate.rag_lexical_search` | RAG_LEXICAL_SEARCH=true, RAG_RERANKER=voyage, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 6 | `ablate.rag_refusal_threshold` | RAG_RERANKER=voyage, RAG_REFUSAL_THRESHOLD=true, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 7 | `ablate.rag_context_edge_order` | RAG_RERANKER=voyage, RAG_CONTEXT_EDGE_ORDER=true, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 8 | `ablate.rag_context_compression` | RAG_RERANKER=voyage, RAG_CONTEXT_COMPRESSION=true, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 9 | `ablate.rag_parent_child` | RAG_RERANKER=voyage, RAG_PARENT_CHILD=true, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 10 | `ablate.rag_hnsw_iterative_scan` | RAG_RERANKER=voyage, RAG_HNSW_ITERATIVE_SCAN=relaxed_order, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 11 | `ablate.rag_lexical_translation` | RAG_LEXICAL_SEARCH=true, RAG_RERANKER=voyage, RAG_LEXICAL_TRANSLATION=true, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 12 | `ablate.rag_query_layer` | RAG_RERANKER=voyage, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 13 | `ablate.rag_query_framework` | RAG_RERANKER=voyage, RAG_QUERY_FRAMEWORK=langchain, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 14 | `ablate.rag_query_hyde` | RAG_RERANKER=voyage, RAG_QUERY_HYDE=true, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 15 | `ablate.rag_citations` | RAG_RERANKER=voyage, RAG_QUERY_LAYER=false, RAG_CITATIONS=true, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 16 | `ablate.rag_groundedness` | RAG_RERANKER=voyage, RAG_QUERY_LAYER=false, RAG_GROUNDEDNESS=true, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 17 | `ablate.rag_context_tagging` | RAG_RERANKER=voyage, RAG_QUERY_LAYER=false, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 18 | `ablate.rag_injection_check` | RAG_RERANKER=voyage, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INGEST_PIPELINE=legacy |
| 19 | `ablate.rag_ingest_pipeline` | RAG_RERANKER=voyage, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop |
| 20 | `ablate.rag_embedding_profiles` | RAG_RERANKER=voyage, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy, RAG_EMBEDDING_PROFILES=on |

### Configs 4-20 if the stage-B winner is `b.pgvector.c2` (the tool picks it after configs 1-3)

| # | Config | Preview env differing from the restored baseline |
|---|---|---|
| 4 | `ablate.rag_pipeline` | RAG_PIPELINE=legacy, RAG_RERANKER=local_bm25, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 5 | `ablate.rag_lexical_search` | RAG_LEXICAL_SEARCH=true, RAG_RERANKER=local_bm25, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 6 | `ablate.rag_refusal_threshold` | RAG_RERANKER=local_bm25, RAG_REFUSAL_THRESHOLD=true, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 7 | `ablate.rag_context_edge_order` | RAG_RERANKER=local_bm25, RAG_CONTEXT_EDGE_ORDER=true, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 8 | `ablate.rag_context_compression` | RAG_RERANKER=local_bm25, RAG_CONTEXT_COMPRESSION=true, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 9 | `ablate.rag_parent_child` | RAG_RERANKER=local_bm25, RAG_PARENT_CHILD=true, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 10 | `ablate.rag_hnsw_iterative_scan` | RAG_RERANKER=local_bm25, RAG_HNSW_ITERATIVE_SCAN=relaxed_order, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 11 | `ablate.rag_lexical_translation` | RAG_LEXICAL_SEARCH=true, RAG_RERANKER=local_bm25, RAG_LEXICAL_TRANSLATION=true, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 12 | `ablate.rag_query_layer` | RAG_RERANKER=local_bm25, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 13 | `ablate.rag_query_framework` | RAG_RERANKER=local_bm25, RAG_QUERY_FRAMEWORK=langchain, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 14 | `ablate.rag_query_hyde` | RAG_RERANKER=local_bm25, RAG_QUERY_HYDE=true, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 15 | `ablate.rag_citations` | RAG_RERANKER=local_bm25, RAG_QUERY_LAYER=false, RAG_CITATIONS=true, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 16 | `ablate.rag_groundedness` | RAG_RERANKER=local_bm25, RAG_QUERY_LAYER=false, RAG_GROUNDEDNESS=true, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 17 | `ablate.rag_context_tagging` | RAG_RERANKER=local_bm25, RAG_QUERY_LAYER=false, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 18 | `ablate.rag_injection_check` | RAG_RERANKER=local_bm25, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INGEST_PIPELINE=legacy |
| 19 | `ablate.rag_ingest_pipeline` | RAG_RERANKER=local_bm25, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop |
| 20 | `ablate.rag_embedding_profiles` | RAG_RERANKER=local_bm25, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy, RAG_EMBEDDING_PROFILES=on |

### Configs 4-20 if the stage-B winner is `b.incumbent` (the tool picks it after configs 1-3)

| # | Config | Preview env differing from the restored baseline |
|---|---|---|
| 4 | `ablate.rag_pipeline` | RAG_QUERY_LAYER=false, RAG_INGEST_PIPELINE=legacy |
| 5 | `ablate.rag_lexical_search` | RAG_PIPELINE=legacy, RAG_LEXICAL_SEARCH=true, RAG_QUERY_LAYER=false, RAG_INGEST_PIPELINE=legacy |
| 6 | `ablate.rag_refusal_threshold` | RAG_PIPELINE=legacy, RAG_REFUSAL_THRESHOLD=true, RAG_QUERY_LAYER=false, RAG_INGEST_PIPELINE=legacy |
| 7 | `ablate.rag_context_edge_order` | RAG_PIPELINE=legacy, RAG_CONTEXT_EDGE_ORDER=true, RAG_QUERY_LAYER=false, RAG_INGEST_PIPELINE=legacy |
| 8 | `ablate.rag_context_compression` | RAG_PIPELINE=legacy, RAG_CONTEXT_COMPRESSION=true, RAG_QUERY_LAYER=false, RAG_INGEST_PIPELINE=legacy |
| 9 | `ablate.rag_parent_child` | RAG_PIPELINE=legacy, RAG_PARENT_CHILD=true, RAG_QUERY_LAYER=false, RAG_INGEST_PIPELINE=legacy |
| 10 | `ablate.rag_hnsw_iterative_scan` | RAG_PIPELINE=legacy, RAG_HNSW_ITERATIVE_SCAN=relaxed_order, RAG_QUERY_LAYER=false, RAG_INGEST_PIPELINE=legacy |
| 11 | `ablate.rag_lexical_translation` | RAG_PIPELINE=legacy, RAG_LEXICAL_SEARCH=true, RAG_LEXICAL_TRANSLATION=true, RAG_QUERY_LAYER=false, RAG_INGEST_PIPELINE=legacy |
| 12 | `ablate.rag_query_layer` | RAG_PIPELINE=legacy, RAG_INGEST_PIPELINE=legacy |
| 13 | `ablate.rag_query_framework` | RAG_PIPELINE=legacy, RAG_QUERY_FRAMEWORK=langchain, RAG_INGEST_PIPELINE=legacy |
| 14 | `ablate.rag_query_hyde` | RAG_PIPELINE=legacy, RAG_QUERY_HYDE=true, RAG_INGEST_PIPELINE=legacy |
| 15 | `ablate.rag_citations` | RAG_PIPELINE=legacy, RAG_QUERY_LAYER=false, RAG_CITATIONS=true, RAG_INGEST_PIPELINE=legacy |
| 16 | `ablate.rag_groundedness` | RAG_PIPELINE=legacy, RAG_QUERY_LAYER=false, RAG_GROUNDEDNESS=true, RAG_INGEST_PIPELINE=legacy |
| 17 | `ablate.rag_context_tagging` | RAG_PIPELINE=legacy, RAG_QUERY_LAYER=false, RAG_CONTEXT_TAGGING=true, RAG_INGEST_PIPELINE=legacy |
| 18 | `ablate.rag_injection_check` | RAG_PIPELINE=legacy, RAG_QUERY_LAYER=false, RAG_INJECTION_CHECK=drop, RAG_INGEST_PIPELINE=legacy |
| 19 | `ablate.rag_ingest_pipeline` | RAG_PIPELINE=legacy, RAG_QUERY_LAYER=false |
| 20 | `ablate.rag_embedding_profiles` | RAG_PIPELINE=legacy, RAG_QUERY_LAYER=false, RAG_INGEST_PIPELINE=legacy, RAG_EMBEDDING_PROFILES=on |
