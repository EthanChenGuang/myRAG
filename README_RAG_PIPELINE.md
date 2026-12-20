# RAG pipeline

The operator and developer guide for the myRAG retrieval pipeline: the Python sidecar, every provider and switch, vector sync to external stores, the retrieval backends, the evaluation workflow and where data goes. [AGENTS.md](AGENTS.md) §6 holds the per-phase rules; this guide is the place to start.

Every value in this guide is a placeholder (`<APP_URL>`, `https://app.example.com`, `<secret>`). Never paste a real key, host or tenant id into this file.

## Contents

1. [Sidecar](#sidecar)
2. [Providers and switches](#providers-and-switches)
3. [Vector sync](#vector-sync)
4. [Backends](#backends)
5. [Evaluation workflow](#evaluation-workflow)
6. [Calibrated similarity floor](#calibrated-similarity-floor)
7. [Per-language monitoring](#per-language-monitoring)
8. [Rollouts](#rollouts)
9. [Language addition and removal](#language-addition-and-removal)
10. [Red-team run](#red-team-run)
11. [Chunking profile retire and purge](#chunking-profile-retire-and-purge)
12. [Half-precision vector storage](#half-precision-vector-storage)
13. [Structure, time and reference capabilities](#structure-time-and-reference-capabilities)
14. [Data flow](#data-flow)

## Sidecar

The Python sidecar (`rag-sidecar/`, FastAPI) runs the heavy or Python-only work: parsing, local embedding, groundedness scoring, the hidden-text check, the RedisVL cache and the ingestion worker. The app calls it over HTTP at `RAG_SIDECAR_URL`.

- **Build targets** (`cd rag-sidecar && docker build --target <target> .`):
  - `runtime`: the default image; health, readiness, provider tests and the light endpoints. It scores nothing locally.
  - `docling`: Docling parsing (start sizing about 4 GB RAM, 2 CPUs, one parse worker).
  - `hhem`: local HHEM groundedness scoring, weights baked and loaded offline (plan about 2 GB for the scorer).
  - `bge-m3`: the BGE-M3 embedding image for `RAG_BGE_M3_SERVING=sidecar`, weights pinned to one revision and sha256-checked (plan 4 to 5 GB RAM on CPU).
- **Extras** (`rag-sidecar/pyproject.toml`): `chunking`, `preflight`, `hidden-text`, `docling`, `ray`, `hhem`, `bge-m3` and `cache` (RedisVL; `REDIS_URL` is set on the sidecar only). Install from the lockfile only: `uv sync --locked --extra <name>`.
- **Authentication**: every call carries the shared secret `RAG_SIDECAR_SECRET` (32 characters or more) in the `x-sidecar-secret` header. The sidecar fails closed: without a configured secret, or with a wrong one, it refuses the request. The app never falls back to a hosted API when the sidecar is down; a sidecar-only feature reports itself unavailable (for example `embedding_sidecar_unavailable`).
- **Health and readiness**: `GET /health` and `GET /ready` are the only paths open without the secret. `/health` answers while the process runs; `/ready` answers 503 `not_ready` with a reason while the secret is not configured (`sidecar secret not configured`), a per-site secret is malformed (`sidecar_secret_invalid`), `REDIS_URL` is set next to per-site secrets (`shared_cache_not_isolated`), the ingestion worker's environment is missing or the Docling artifacts are absent. Point the platform's liveness check at `/health` and its readiness check at `/ready`. `/ready` is unauthenticated, so on a public domain anyone can read these reasons; they name no value and no variable. Keep the host on a private domain where the platform offers one.
- **Railway**: `Dockerfile.railway` listens on `${PORT:-8000}`, and Railway's health check probes `$PORT`. Set the service variable `PORT=8000` and generate the public domain with target port 8000; if `PORT` is left to Railway, generate the domain on the port Railway detects, or the domain points at a port nothing listens on while the health check still passes.
- **Ingestion worker**: `RAG_INGEST_WORKER=on` starts the worker in the sidecar. It needs `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RAG_APP_INTERNAL_URL` and `RAG_SIDECAR_SECRET`, and calls back into `/api/internal/rag/ingest/jobs/[id]/*`.
- **Config copies**: the sidecar image ships copies of the files under `config/rag/` it reads (`rag-sidecar/config/rag/`); a sidecar test fails when a copy differs from the original.

## Providers and switches

Every RAG setting is a `.env.local` variable described in `scripts/rag/env-manifest.json` (group, label, type, options, requirements, default, provider). The tables below are generated from that manifest by `scripts/rag/gen-pipeline-doc.mjs`, and a test fails when they drift; to change a row, change the manifest and run `node scripts/rag/gen-pipeline-doc.mjs`. The same metadata drives the Config UI "RAG pipeline" section (`npm run config`) and the `# RAG: <group>` banners in `scripts/init-env.js`.

Every switch defaults to the behaviour that shipped before it existed: with a switch off, strict mode's "information not available", webSearch with Exa, `source_images`, the `{{context}}` placeholder, voice and embed chat behave as before.

- **Test connection**: each provider card in the Config UI has a Test button. It calls `POST /api/rag/admin/providers/test` (admin only), which sends one minimal request to that provider with the keys already saved on the server. The result reads connected (with the answer time), not configured, unauthorized, timeout (10 seconds), unreachable or collection missing, and never shows a key.
- **Index compatibility warning**: the Vector backends card compares the selected backend with the active embedding profile and the sync state and lists each mismatch: a collection with other dimensions, an external backend chosen while `RAG_PIPELINE=legacy`, sync to the chosen backend off, dead letters, or a backend that is unreachable or not ready. Until a warning is cleared, questions it affects are answered from pgvector and marked degraded.

<!-- generated:switches:start -->
<!-- Generated from scripts/rag/env-manifest.json by scripts/rag/gen-pipeline-doc.mjs. Do not edit by hand; run `node scripts/rag/gen-pipeline-doc.mjs`. -->

### Providers

| Provider | Name | Variables |
| --- | --- | --- |
| `anthropic` | Anthropic | `ANTHROPIC_API_KEY`, `ANTHROPIC_BASE_URL` |
| `app` | app | `ADMIN_SESSION_SECRET`, `RAG_EMBED_FEEDBACK_SECRET`, `RAG_EVAL_SECRET`, `RAG_KEEP_WARM_SECRET`, `RAG_RETRIEVE_TOKEN_SECRET`, `RAG_VECTOR_SYNC_SECRET`, `RAG_VOICE_TOKEN_SECRET` |
| `cohere` | Cohere | `COHERE_API_KEY`, `COHERE_BASE_URL` |
| `deepinfra` | DeepInfra | `DEEPINFRA_API_KEY`, `DEEPINFRA_BASE_URL` |
| `ft_endpoint` | ft_endpoint | `RAG_FT_EMBED_API_KEY`, `RAG_FT_SLOT_A_BASE_URL`, `RAG_FT_SLOT_B_BASE_URL` |
| `lakera` | Lakera | `LAKERA_GUARD_API_KEY`, `LAKERA_GUARD_BASE_URL` |
| `langfuse` | Langfuse | `LANGFUSE_BASE_URL`, `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY` |
| `qdrant` | Qdrant | `QDRANT_API_KEY`, `QDRANT_READ_API_KEY`, `QDRANT_URL` |
| `sidecar` | sidecar | `RAG_SIDECAR_SECRET`, `RAG_SIDECAR_URL`, `REDIS_URL` |
| `voyage` | Voyage AI | `VOYAGE_API_KEY`, `VOYAGE_BASE_URL` |
| `weaviate` | Weaviate | `WEAVIATE_API_KEY`, `WEAVIATE_READ_API_KEY`, `WEAVIATE_URL` |
| `webhook` | webhook | `RAG_MONITOR_WEBHOOK_SECRET`, `RAG_MONITOR_WEBHOOK_URL` |

### Documents and ingestion (`data`)

| Variable | Label | Type | Default | Options | Requires |
| --- | --- | --- | --- | --- | --- |
| `DEEPINFRA_API_KEY` | DeepInfra API key | secret | (secret) | - | - |
| `DEEPINFRA_BASE_URL` | DeepInfra base URL | url | `https://api.deepinfra.com/v1/openai` | - | - |
| `NANGO_ONEDRIVE_INTEGRATION_KEY` | OneDrive integration key | string | (empty) | - | - |
| `NANGO_SHAREPOINT_INTEGRATION_KEY` | SharePoint integration key | string | (empty) | - | - |
| `NEXT_PUBLIC_NANGO_SHAREPOINT_ENABLED` | Enable SharePoint and OneDrive | bool | `false` | - | - |
| `NEXT_PUBLIC_RAG_INGEST_REALTIME` | Realtime job updates | bool | `false` | - | - |
| `RAG_ATTRIBUTE_HEADER` | Attribute header in search text | bool | `false` | - | `RAG_DOC_ATTRIBUTES=true` |
| `RAG_BGE_M3_SERVING` | BGE-M3 serving | enum | `hosted` | `hosted`, `sidecar` | - |
| `RAG_BGE_M3_VIA` | BGE-M3 hosted route | enum | `deepinfra` | `deepinfra`, `openrouter` | - |
| `RAG_CAPTION_LANGUAGE` | Image caption language | enum | `en` | `en`, `document` | - |
| `RAG_CHUNKING_PUBLISH_WRITE` | Chunking profiles written at publish | enum | `live` | `live`, `active` | `RAG_PIPELINE=v2` |
| `RAG_DOC_ATTRIBUTES` | Document attributes | bool | `false` | - | `RAG_INGEST_PIPELINE=unified` |
| `RAG_DOC_TRANSLATION` | Document translation | enum | `off` | `off`, `on` | - |
| `RAG_DOC_TRANSLATION_MODEL` | Translation model | string | (empty) | - | `RAG_DOC_TRANSLATION=on` |
| `RAG_DOC_TYPE_LLM_DETECT` | Model-assisted document type detection | bool | `false` | - | - |
| `RAG_DOMAIN_EMBEDDINGS` | Domain embeddings | enum | `off` | `off`, `on` | `RAG_EMBEDDING_PROFILES=on` |
| `RAG_DOMAIN_EMBEDDING_MAX_LEGS` | Domain embedding legs per query | number | `2` | - | `RAG_DOMAIN_EMBEDDINGS=on` |
| `RAG_DOMAIN_EMBEDDING_TIMEOUT_MS` | Domain embedding leg timeout (ms) | number | `800` | - | `RAG_DOMAIN_EMBEDDINGS=on` |
| `RAG_EFFECTIVE_DATE_LLM_EXTRACT` | Model-assisted effective dates | bool | `false` | - | - |
| `RAG_EMBEDDING_PROFILES` | Embedding profile registry | enum | `off` | `off`, `on` | - |
| `RAG_EMBED_BATCH_MODE` | Embedding batch mode | enum | `sync` | `sync`, `batch_api` | - |
| `RAG_FINETUNE` | Fine-tuned embeddings | enum | `off` | `off`, `on` | - |
| `RAG_FT_EMBED_API_KEY` | Slot endpoint API key | secret | (secret) | - | - |
| `RAG_FT_SLOT_A_BASE_URL` | Slot A base URL | url | (empty) | - | `RAG_FINETUNE=on` |
| `RAG_FT_SLOT_A_DOCUMENT_PROMPT` | Slot A document prompt | string | (empty) | - | `RAG_FINETUNE=on` |
| `RAG_FT_SLOT_A_MODEL` | Slot A model version | string | (empty) | - | `RAG_FINETUNE=on` |
| `RAG_FT_SLOT_A_QUERY_PROMPT` | Slot A query prompt | string | (empty) | - | `RAG_FINETUNE=on` |
| `RAG_FT_SLOT_B_BASE_URL` | Slot B base URL | url | (empty) | - | `RAG_FINETUNE=on` |
| `RAG_FT_SLOT_B_DOCUMENT_PROMPT` | Slot B document prompt | string | (empty) | - | `RAG_FINETUNE=on` |
| `RAG_FT_SLOT_B_MODEL` | Slot B model version | string | (empty) | - | `RAG_FINETUNE=on` |
| `RAG_FT_SLOT_B_QUERY_PROMPT` | Slot B query prompt | string | (empty) | - | `RAG_FINETUNE=on` |
| `RAG_IDENTIFIER_INDEX` | Identifier index | bool | `false` | - | - |
| `RAG_IMPORT_VALIDITY` | Import-supplied validity | bool | `false` | - | `RAG_INGEST_PIPELINE=unified` |
| `RAG_INGEST_ASYNC` | Queued ingestion | enum | `off` | `off`, `on` | `RAG_INGEST_PIPELINE=unified` |
| `RAG_INGEST_EMBED_CHECKPOINT` | Embedding checkpoint | bool | `false` | - | - |
| `RAG_INGEST_PIPELINE` | Ingest pipeline | enum | `legacy` | `legacy`, `unified` | - |
| `RAG_INVOICE_LLM_EXTRACT` | Model-assisted invoice extraction | bool | `false` | - | - |
| `RAG_LANGUAGE_AWARE_INGEST` | Language-aware ingestion | enum | `off` | `off`, `on` | - |
| `RAG_LANG_CONFIDENCE` | Language confidence | enum | `mapped` | `mapped`, `calibrated` | - |
| `RAG_OPENAI_EMBEDDINGS_VIA` | OpenAI embedding host | enum | `openai` | `openai`, `openrouter` | - |
| `RAG_PAGE_BOILERPLATE` | Page boilerplate removal | enum | `off` | `off`, `detect`, `rules`, `both` | `RAG_INGEST_PIPELINE=unified` |
| `RAG_PARSER` | Document parser | enum | `llamaparse` | `llamaparse`, `docling` | - |
| `RAG_PARSER_ALLOW_CLOUD` | Allow cloud parsers | bool | `true` | - | - |
| `RAG_PARSE_ESCALATION` | Parse escalation | enum | `on` | `on`, `off` | - |
| `RAG_PARSE_POLL_BUDGET_MS` | Parse wait budget (ms) | number | `45000` | - | - |
| `RAG_PARSE_PREMIUM_MAX_PAGES_PER_DOC` | Premium pages per document | number | `200` | - | `RAG_PARSE_ROUTING=tiered` |
| `RAG_PARSE_PREMIUM_PAGE_BUDGET` | Premium page budget per month | number | `0` | - | `RAG_PARSE_ROUTING=tiered` |
| `RAG_PARSE_PROGRESSIVE` | Progressive publishing | bool | `false` | - | - |
| `RAG_PARSE_ROUTING` | Parse routing | enum | `fixed` | `fixed`, `tiered` | `RAG_INGEST_PIPELINE=unified`, `RAG_INGEST_ASYNC=on` |
| `RAG_PARSE_VLM_DETECT` | Vision-model page detection | bool | `false` | - | `RAG_PARSE_ROUTING=tiered` |
| `RAG_PARSE_VLM_MODEL` | Vision model | string | (empty) | - | `RAG_PARSE_ROUTING=tiered` |
| `RAG_PDF_IMAGE_CHUNKS` | PDF image chunks | bool | `false` | - | - |
| `RAG_PRIMARY_LANGUAGE` | Primary language | string | (empty) | - | `RAG_SUPPORTED_LANGUAGES` |
| `RAG_QWEN_EMBED_FALLBACK` | Qwen embedding fallback host | enum | `openrouter` | `openrouter`, `none` | - |
| `RAG_QWEN_EMBED_PRIMARY` | Qwen embedding primary host | enum | `deepinfra` | `deepinfra`, `openrouter` | - |
| `RAG_ROLLOUTS` | Tenant or traffic-share rollouts | bool | `false` | - | - |
| `RAG_SCOPE_TAG_SUGGEST` | Scope tag suggestions | bool | `false` | - | `RAG_SCOPE_TAGS=true` |
| `RAG_SECTION_OUTLINES` | Section outline file | string | (empty) | - | - |
| `RAG_SECTION_PATH_FIT` | Shorten over-long section paths | bool | `false` | - | - |
| `RAG_SECTION_RULES` | Section rules | enum | `off` | `off`, `on` | `RAG_INGEST_PIPELINE=unified` |
| `RAG_SOURCE_PURGE_DAILY_CAP` | Daily purge limit per connection | number | `0` | - | - |
| `RAG_SOURCE_RECONCILE_INTERVAL_DAYS` | Full reconcile interval (days) | number | `7` | - | - |
| `RAG_SOURCE_RECONCILE_MAX_AGE_DAYS` | Reconcile age limit (days) | number | `7` | - | - |
| `RAG_SOURCE_RECONCILE_MAX_DELETE_SHARE` | Pause above this share of documents | number | `0.3` | - | - |
| `RAG_SUPERSESSION_DETECT` | Supersession detection | enum | `off` | `off`, `on` | - |
| `RAG_SUPPORTED_LANGUAGES` | Supported languages | string | (empty) | - | - |
| `RAG_TABLE_HEADER_REPEAT` | Table header repeat | enum | `always` | `profile`, `always` | - |
| `RAG_TABLE_ROW_SERIALIZATION` | Table row serialization | bool | `false` | - | - |
| `VOYAGE_API_KEY` | Voyage API key | secret | (secret) | - | - |
| `VOYAGE_BASE_URL` | Voyage base URL | url | `https://api.voyageai.com/v1` | - | - |

### Query (`query`)

| Variable | Label | Type | Default | Options | Requires |
| --- | --- | --- | --- | --- | --- |
| `RAG_DECOMPOSED_ANSWER` | Answer per sub-question | bool | `true` | - | `RAG_QUERY_LAYER=true` |
| `RAG_LANGID_SIDECAR` | Sidecar language detector | bool | `false` | - | `RAG_QUERY_LAYER=true` |
| `RAG_MODEL_ROUTING` | Auto model routing | enum | `off` | `off`, `auto` | `RAG_QUERY_LAYER=true` |
| `RAG_QUERY_CONDENSE` | Condense follow-up questions | bool | `true` | - | `RAG_QUERY_LAYER=true` |
| `RAG_QUERY_DATE_NORMALIZE` | Normalize relative dates | bool | `true` | - | `RAG_QUERY_LAYER=true` |
| `RAG_QUERY_DECOMPOSE` | Decompose compound questions | bool | `true` | - | `RAG_QUERY_LAYER=true` |
| `RAG_QUERY_DECOMPOSE_COMPLETENESS` | Sub-question completeness check | bool | `true` | - | `RAG_QUERY_LAYER=true` |
| `RAG_QUERY_EXPAND` | Expand with paraphrases | bool | `true` | - | `RAG_QUERY_LAYER=true` |
| `RAG_QUERY_FRAMEWORK` | Query-layer framework | enum | `llamaindex` | `llamaindex`, `langchain` | `RAG_QUERY_LAYER=true` |
| `RAG_QUERY_HISTORY_FALLBACK` | History fallback variant | bool | `true` | - | `RAG_QUERY_LAYER=true` |
| `RAG_QUERY_HYDE` | Hypothetical answer (HyDE) variant | bool | `false` | - | `RAG_QUERY_LAYER=true` |
| `RAG_QUERY_LAYER` | Query layer | bool | `false` | - | `RAG_PIPELINE=v2` |
| `RAG_QUERY_LLM_MODEL` | Query model | string | `openai/gpt-4.1-nano` | - | `RAG_QUERY_LAYER=true` |
| `RAG_QUERY_LLM_PROVIDER_ORDER` | Query model provider order | string | (empty) | - | `RAG_QUERY_LAYER=true` |
| `RAG_QUERY_SUBQ_FILTERS` | Sub-question filters | bool | `false` | - | `RAG_QUERY_LAYER=true` |
| `RAG_QUERY_TRANSLATE` | Translate for cross-language search | bool | `true` | - | `RAG_QUERY_LAYER=true` |
| `RAG_QUERY_TRANSLATE_DISABLED_PROFILES` | Profiles without translation | string | (empty) | - | `RAG_QUERY_LAYER=true` |
| `RAG_QUERY_VOICE_TRANSFORMS` | Voice transforms | string | `condense_history,normalize_dates` | - | `RAG_QUERY_LAYER=true` |
| `RAG_ROUTING_FAST_MODEL` | Routing fast model | string | `anthropic/claude-haiku-5.5` | - | `RAG_MODEL_ROUTING=auto` |
| `RAG_ROUTING_QUALITY_MODEL` | Routing quality model | string | `anthropic/claude-sonnet-5.5` | - | `RAG_QUERY_LAYER=true` |
| `RAG_SCOPE_GATE` | Scope gate | bool | `false` | - | `RAG_QUERY_LAYER=true` |
| `RAG_SEMANTIC_CACHE` | Semantic cache backend | enum | `off` | `off`, `pgvector`, `redisvl` | `RAG_PIPELINE=v2` |
| `RAG_SEMANTIC_CACHE_EMBED_STORE` | Store embed widget answers | bool | `false` | - | - |
| `RAG_SEMANTIC_CACHE_MAX_DISTANCE` | Cache hit max distance | number | `0.05` | - | - |
| `RAG_SEMANTIC_CACHE_REFUSAL_TTL` | Cached refusal lifetime (seconds) | number | `600` | - | - |
| `RAG_SEMANTIC_CACHE_TTL` | Cached answer lifetime (seconds) | number | `3600` | - | - |
| `RAG_SPECULATIVE_RETRIEVAL` | Speculative retrieval | bool | `false` | - | `RAG_QUERY_LAYER=true` |
| `RAG_TERMINOLOGY` | Terminology query expansion | bool | `false` | - | `RAG_PIPELINE=v2` |
| `RAG_TERMINOLOGY_DENSE` | Terminology dense variant | bool | `false` | - | `RAG_TERMINOLOGY=true` |
| `RAG_TERMINOLOGY_MINING` | Terminology mining | bool | `false` | - | - |
| `RAG_TRANSLATION_GLOSSARY` | Translation glossary | bool | `false` | - | `RAG_QUERY_LAYER=true` |
| `RAG_WHATSAPP_HISTORY` | WhatsApp conversation history | bool | `false` | - | - |

### Retrieval (`retrieval`)

| Variable | Label | Type | Default | Options | Requires |
| --- | --- | --- | --- | --- | --- |
| `RAG_AS_OF_FILTER` | As-of version filter | bool | `false` | - | `RAG_VERSION_SCOPE=true` |
| `RAG_AS_OF_PROPOSE` | As-of date from the question | bool | `false` | - | `RAG_AS_OF_FILTER=true`, `RAG_QUERY_LAYER=true`, `RAG_QUERY_DATE_NORMALIZE=true` |
| `RAG_ATTRIBUTE_FILTER` | Attribute filter | enum | `off` | `off`, `hard`, `soft` | `RAG_DOC_ATTRIBUTES=true`, `RAG_PIPELINE=v2` |
| `RAG_DENSE_STORAGE` | Dense vector storage | enum | `float4` | `float4`, `halfvec` | - |
| `RAG_DISABLED_STAGES` | Disabled stages | string | (empty) | - | - |
| `RAG_DOC_ACCESS_GROUPS` | Document access groups | enum | `off` | `off`, `on` | - |
| `RAG_EFFECTIVE_DATES` | Effective dates | bool | `false` | - | - |
| `RAG_EMBED_ACCESS_GROUP` | Embedded chat access group | string | (empty) | - | - |
| `RAG_EMBED_TENANT` | Embedded chat tenant | string | (empty) | - | - |
| `RAG_EMBED_VERSION_SCOPE` | Version scope in embedded chat | bool | `false` | - | `RAG_VERSION_SCOPE=true` |
| `RAG_EXACT_ID_LOOKUP` | Exact identifier lookup | bool | `false` | - | - |
| `RAG_EXACT_SCAN_CUTOFF` | Exact-scan row cutoff | number | `0` | - | - |
| `RAG_HNSW_ITERATIVE_SCAN` | HNSW iterative scan | enum | `off` | `off`, `relaxed_order`, `strict_order` | `RAG_PIPELINE=v2` |
| `RAG_IDENTIFIER_FILTER` | Identifier filter | bool | `false` | - | `RAG_IDENTIFIER_INDEX=true` |
| `RAG_LEXICAL_BM25_B` | BM25 b | number | `0.75` | - | `RAG_LEXICAL_SCORING=bm25` |
| `RAG_LEXICAL_BM25_K1` | BM25 k1 | number | `1.2` | - | `RAG_LEXICAL_SCORING=bm25` |
| `RAG_LEXICAL_DF_CUTOFF` | Common-term cutoff | enum | `off` | `off`, `on` | `RAG_PIPELINE=v2`, `RAG_LEXICAL_SEARCH=true` |
| `RAG_LEXICAL_DF_CUTOFF_KEEP` | Common-term cutoff keep | number | `2` | - | `RAG_LEXICAL_DF_CUTOFF=on` |
| `RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS` | Common-term cutoff minimum chunks | number | `1000` | - | `RAG_LEXICAL_DF_CUTOFF=on` |
| `RAG_LEXICAL_DF_CUTOFF_SHARE` | Common-term cutoff share | number | `0.20` | - | `RAG_LEXICAL_DF_CUTOFF=on` |
| `RAG_LEXICAL_DF_MODE` | BM25 document frequency | enum | `raw` | `raw`, `cluster` | `RAG_LEXICAL_SCORING=bm25`, `RAG_DUP_CLUSTERS=true` |
| `RAG_LEXICAL_DICTIONARY` | Dictionary terms as single search terms | bool | `false` | - | - |
| `RAG_LEXICAL_QUANTITY` | Numbers with units as single search terms | bool | `false` | - | - |
| `RAG_LEXICAL_SCORING` | Lexical scoring | enum | `ts_rank_cd` | `ts_rank_cd`, `bm25` | `RAG_PIPELINE=v2`, `RAG_LEXICAL_SEARCH=true` |
| `RAG_LEXICAL_SEARCH` | Lexical search leg | bool | `false` | - | `RAG_PIPELINE=v2` |
| `RAG_LEXICAL_STEM_IT` | Italian stemming | bool | `false` | - | - |
| `RAG_LEXICAL_TRANSLATION` | Lexical query translation | bool | `false` | - | `RAG_PIPELINE=v2` |
| `RAG_PARENT_CHILD` | Parent-child expansion | bool | `false` | - | `RAG_PIPELINE=v2` |
| `RAG_PIPELINE` | Retrieval pipeline | enum | `legacy` | `legacy`, `v2` | - |
| `RAG_REFERENCE_EXPANSION` | Reference expansion | enum | `off` | `off`, `on` | `RAG_REFERENCE_KEYS=true` |
| `RAG_REFERENCE_KEYS` | Reference keys | bool | `false` | - | `RAG_PIPELINE=v2` |
| `RAG_RERANK_LOCAL_IDF` | Local reranker idf | enum | `classic` | `classic`, `lucene` | `RAG_PIPELINE=v2` |
| `RAG_RERANK_LOCAL_STATS` | Local reranker statistics | enum | `pool` | `pool`, `tenant` | `RAG_PIPELINE=v2` |
| `RAG_RETRIEVAL_PARAMS_OVERRIDE` | Retrieval params override (emergency) | string | (empty) | - | - |
| `RAG_RETRIEVAL_RUNTIME` | Retrieval runtime | enum | `ts` | `ts`, `python` | `RAG_PIPELINE=v2` |
| `RAG_SCOPE_TAGS` | Scope tags | bool | `false` | - | - |
| `RAG_SOURCE_RECHECK` | Source recheck before rerank | bool | `false` | - | - |
| `RAG_STAGE_TIMEOUTS` | Stage timeouts | string | (empty) | - | - |
| `RAG_TABLE_LOOKUP` | Table row lookup | bool | `false` | - | - |
| `RAG_VERSION_SCOPE` | Version scope filter | bool | `false` | - | `RAG_LEXICAL_SEARCH=true` |
| `RAG_VERSION_SCOPE_DENSE` | Version scope dense scoring | enum | `off` | `off`, `query_time` | `RAG_VERSION_SCOPE=true` |

### Reranking and context (`ranking`)

| Variable | Label | Type | Default | Options | Requires |
| --- | --- | --- | --- | --- | --- |
| `COHERE_API_KEY` | Cohere API key | secret | (secret) | - | - |
| `COHERE_BASE_URL` | Cohere base URL | url | (empty) | - | - |
| `RAG_CONTEXT_COMPRESSION` | Context compression | bool | `false` | - | `RAG_PIPELINE=v2` |
| `RAG_CONTEXT_EDGE_ORDER` | Context edge order | bool | `false` | - | `RAG_PIPELINE=v2` |
| `RAG_CONTEXT_TOKEN_BUDGET` | Context token budget | number | `6000` | - | - |
| `RAG_DUP_CLUSTERS` | Duplicate clusters | bool | `false` | - | - |
| `RAG_REFUSAL_FLOOR` | Refusal floor | enum | `similarity` | `similarity`, `legacy_rule` | - |
| `RAG_REFUSAL_FLOOR_CALIBRATED` | Calibrated refusal floor | bool | `false` | - | `RAG_PIPELINE=v2`, `RAG_REFUSAL_FLOOR=similarity` |
| `RAG_REFUSAL_FLOOR_HISTORY_FALLBACK` | History-fallback refusal floor | bool | `false` | - | `RAG_PIPELINE=v2`, `RAG_QUERY_LAYER=true`, `RAG_QUERY_HISTORY_FALLBACK=true` |
| `RAG_REFUSAL_FLOOR_TRANSLATED` | Translated refusal floor | bool | `false` | - | `RAG_PIPELINE=v2`, `RAG_QUERY_LAYER=true` |
| `RAG_REFUSAL_THRESHOLD` | Threshold refusal | bool | `false` | - | `RAG_PIPELINE=v2` |
| `RAG_RERANKER` | Reranker | enum | `none` | `none`, `auto`, `cohere`, `voyage`, `local_bm25` | `RAG_PIPELINE=v2` |
| `RAG_RERANK_TIER_CHAT` | Chat rerank tier | enum | `quality` | `quality`, `fast` | - |
| `RAG_RERANK_TIER_VOICE` | Voice rerank tier | enum | `fast` | `quality`, `fast` | - |
| `RAG_RERANK_VOYAGE_MODEL_BY_LANG` | Voyage rerank model by language | string | (empty) | - | - |
| `RAG_RESULT_DIVERSITY` | Result diversity | enum | `off` | `off`, `collapse`, `mmr` | - |

### Answers and citations (`generation`)

| Variable | Label | Type | Default | Options | Requires |
| --- | --- | --- | --- | --- | --- |
| `ANTHROPIC_API_KEY` | Anthropic API key | secret | (secret) | - | - |
| `ANTHROPIC_BASE_URL` | Anthropic base URL | url | (empty) | - | - |
| `NEXT_PUBLIC_RAG_SOURCE_LINKS` | Source links | bool | `false` | - | - |
| `RAG_ANSWER_STYLE` | Answer style | enum | `classic` | `classic`, `concise` | - |
| `RAG_CALC_CHECK` | Calculation check | bool | `false` | - | `RAG_PIPELINE=v2` |
| `RAG_CALC_TOOL` | Calculation tool | bool | `false` | - | `RAG_PIPELINE=v2` |
| `RAG_CITATIONS` | Inline citations | bool | `false` | - | - |
| `RAG_CITATION_PER_SENTENCE` | Citation per sentence | bool | `false` | - | - |
| `RAG_CLAIM_CHECK` | Claim check | bool | `false` | - | `RAG_GROUNDEDNESS=true` |
| `RAG_CLAUDE_CITATIONS` | Claude Citations | bool | `false` | - | - |
| `RAG_CONTEXT_OVERFLOW` | Context overflow | enum | `truncate` | `truncate`, `refine` | `RAG_PROMPT_BUDGET=true` |
| `RAG_CONTEXT_RELEVANCE_RULE` | Context relevance rule | bool | `false` | - | - |
| `RAG_ENTITY_MISMATCH_REFUSAL` | Entity mismatch refusal | bool | `false` | - | - |
| `RAG_GROUNDEDNESS` | Groundedness scoring | bool | `false` | - | - |
| `RAG_GROUNDEDNESS_JUDGE_MODEL` | Judge model | string | (empty) | - | `RAG_GROUNDEDNESS=true` |
| `RAG_GROUNDEDNESS_LLM_JUDGE` | Judge model for uncovered languages | bool | `false` | - | `RAG_GROUNDEDNESS=true`, `RAG_GROUNDEDNESS_JUDGE_MODEL` |
| `RAG_GROUNDEDNESS_MAX_PREMISE_TOKENS` | Groundedness premise cap (tokens) | number | `3000` | - | `RAG_GROUNDEDNESS=true` |
| `RAG_GROUNDEDNESS_TIMEOUT_MS` | Groundedness timeout (ms) | number | `20000` | - | `RAG_GROUNDEDNESS=true` |
| `RAG_GROUNDEDNESS_VECTARA_MULTI_TENANT_ACK` | Multi-tenant Vectara acknowledgement | bool | `false` | - | `RAG_GROUNDEDNESS_VECTARA_OPT_IN=true` |
| `RAG_GROUNDEDNESS_VECTARA_OPT_IN` | Vectara hosted scorer | bool | `false` | - | `RAG_GROUNDEDNESS=true` |
| `RAG_HISTORY_NOT_EVIDENCE` | Earlier answers are not evidence | bool | `false` | - | - |
| `RAG_MAX_OUTPUT_TOKENS` | Answer length limit | string | `off` | - | - |
| `RAG_PARTIAL_ANSWER_RULE` | Partial answer rule | bool | `false` | - | - |
| `RAG_PROMPT_BUDGET` | Prompt budget | bool | `false` | - | `RAG_PIPELINE=v2` |
| `RAG_REGISTRY_TEXTS` | Language registry texts | bool | `false` | - | `RAG_SUPPORTED_LANGUAGES` |
| `RAG_VERSION_LABELS` | Version labels | bool | `false` | - | - |

### Evaluation (`evaluation`)

| Variable | Label | Type | Default | Options | Requires |
| --- | --- | --- | --- | --- | --- |
| `RAG_CONFIG_GATE` | Setting check before save | enum | `off` | `off`, `warn`, `enforce` | - |
| `RAG_CONFIG_GATE_LIVE` | Live layer of the setting check | bool | `false` | - | - |
| `RAG_DOMAIN_EXPERT_REVIEW` | Expert review queue | bool | `false` | - | - |
| `RAG_EVAL_ALLOWED_SCOPES` | Evaluation allowed scopes | string | (empty) | - | `RAG_EVAL_ENDPOINT_ENABLED=true` |
| `RAG_EVAL_ENDPOINT_ENABLED` | Evaluation endpoint | bool | `false` | - | - |
| `RAG_EVAL_SECRET` | Evaluation endpoint secret | secret | (secret) | - | `RAG_EVAL_ENDPOINT_ENABLED=true` |
| `RAG_JUDGE_CALIBRATION_MULTI_TENANT_ACK` | Multi-tenant judge calibration acknowledgement | bool | `false` | - | - |
| `RAG_REPRESENTATIVE_SAMPLE` | Representative sample | bool | `false` | - | `RAG_RETRIEVAL_LOG=masked_query`, `RAG_DOMAIN_EXPERT_REVIEW=true` |

### Vector backends (`backends`)

| Variable | Label | Type | Default | Options | Requires |
| --- | --- | --- | --- | --- | --- |
| `QDRANT_API_KEY` | Qdrant write API key | secret | (secret) | - | `RAG_RETRIEVAL_BACKEND=qdrant` |
| `QDRANT_READ_API_KEY` | Qdrant read API key | secret | (secret) | - | `RAG_RETRIEVAL_BACKEND=qdrant` |
| `QDRANT_URL` | Qdrant URL | url | (empty) | - | `RAG_RETRIEVAL_BACKEND=qdrant` |
| `RAG_RETRIEVAL_BACKEND` | Chat retrieval backend | enum | `pgvector` | `pgvector`, `weaviate`, `qdrant` | `RAG_PIPELINE=v2` |
| `RAG_RETRIEVAL_BACKEND_VOICE` | Voice retrieval backend | enum | `pgvector` | `pgvector`, `weaviate`, `qdrant` | - |
| `RAG_VECTOR_SYNC_MAX_LAG_SECONDS` | Max sync lag (seconds) | number | `300` | - | - |
| `RAG_VECTOR_SYNC_SECRET` | Vector sync secret | secret | (secret) | - | - |
| `WEAVIATE_API_KEY` | Weaviate write API key | secret | (secret) | - | `RAG_RETRIEVAL_BACKEND=weaviate` |
| `WEAVIATE_READ_API_KEY` | Weaviate read API key | secret | (secret) | - | `RAG_RETRIEVAL_BACKEND=weaviate` |
| `WEAVIATE_URL` | Weaviate URL | url | (empty) | - | `RAG_RETRIEVAL_BACKEND=weaviate` |

### Security (`security`)

| Variable | Label | Type | Default | Options | Requires |
| --- | --- | --- | --- | --- | --- |
| `ADMIN_SESSION_SECRET` | Admin session secret | secret | (secret) | - | - |
| `LAKERA_GUARD_API_KEY` | Lakera Guard API key | secret | (secret) | - | - |
| `LAKERA_GUARD_BASE_URL` | Lakera Guard base URL | url | (empty) | - | - |
| `NEXT_PUBLIC_RAG_IMAGE_ALLOWLIST` | Answer image allowlist | bool | `false` | - | - |
| `RAG_CONTEXT_TAGGING` | Context tagging | bool | `false` | - | - |
| `RAG_HIDDEN_TEXT_CHECK` | Hidden text check | enum | `off` | `off`, `flag`, `quarantine` | - |
| `RAG_INGEST_LINK_CHECK` | Link check at ingestion | enum | `off` | `off`, `flag`, `quarantine` | - |
| `RAG_INJECTION_CHECK` | Retrieval-time injection check | enum | `off` | `off`, `flag`, `drop`, `downweight` | - |
| `RAG_INJECTION_LAKERA` | Lakera Guard hosted detector | bool | `false` | - | - |
| `RAG_INJECTION_LAKERA_MULTI_TENANT_ACK` | Multi-tenant Lakera acknowledgement | bool | `false` | - | `RAG_INJECTION_LAKERA=true` |
| `RAG_INJECTION_PROMPT_GUARD` | Prompt Guard detector | bool | `false` | - | - |
| `RAG_INJECTION_RULE_SET` | Injection rule set | enum | `base` | `base`, `layer2` | - |
| `RAG_INJECTION_SCAN` | Prompt injection scan | enum | `off` | `off`, `quarantine` | - |
| `RAG_INJECTION_SEMANTIC` | Semantic detector for indirect requests | bool | `false` | - | - |
| `RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK` | Multi-tenant semantic detector acknowledgement | bool | `false` | - | `RAG_INJECTION_SEMANTIC=true` |
| `RAG_OUTPUT_GUARD` | Answer guard | enum | `off` | `off`, `flag`, `enforce` | - |
| `RAG_OUTPUT_LINK_ALLOWLIST` | Allowed link domains | string | (empty) | - | - |
| `RAG_RETRIEVE_TOKEN_SECRET` | Retrieve token secret | secret | (secret) | - | - |
| `RAG_SECURITY_EVENTS` | Security events | bool | `false` | - | - |
| `RAG_TOOL_RESULT_GUARD` | Tool result guard | enum | `off` | `off`, `tag`, `tag_and_flag` | - |
| `RAG_UPLOADER_ALERT_THRESHOLD` | Uploader alert threshold | number | `0` | - | - |
| `RAG_UPLOADER_ALERT_WINDOW_HOURS` | Uploader alert window (hours) | number | `24` | - | - |
| `RAG_UPLOADER_HOLD` | Hold uploads of alerted uploaders | enum | `off` | `off`, `manual`, `auto` | - |
| `RAG_UPLOAD_APPROVAL` | Upload approval | enum | `off` | `off`, `members`, `all` | `RAG_INGEST_PIPELINE=unified` |
| `RAG_VOICE_TOKEN_SECRET` | Voice token secret | secret | (secret) | - | - |
| `RAG_VOICE_TOKEN_TTL_SECONDS` | Voice token lifetime (seconds) | number | `3600` | - | - |

### Tracing and monitoring (`observability`)

| Variable | Label | Type | Default | Options | Requires |
| --- | --- | --- | --- | --- | --- |
| `LANGFUSE_BASE_URL` | Langfuse base URL | url | `https://cloud.langfuse.com` | - | `LANGFUSE_ENABLED=true` |
| `LANGFUSE_CAPTURE_CONTENT` | Send prompt and answer text to Langfuse | bool | `false` | - | `LANGFUSE_ENABLED=true` |
| `LANGFUSE_ENABLED` | Langfuse tracing | bool | `false` | - | - |
| `LANGFUSE_PUBLIC_KEY` | Langfuse public key | secret | (secret) | - | `LANGFUSE_ENABLED=true` |
| `LANGFUSE_REVIEW_SAMPLE_RATE` | Review sample rate | number | `0` | - | `LANGFUSE_ENABLED=true` |
| `LANGFUSE_SAMPLE_RATE` | Trace sample rate | number | `0.1` | - | `LANGFUSE_ENABLED=true` |
| `LANGFUSE_SECRET_KEY` | Langfuse secret key | secret | (secret) | - | `LANGFUSE_ENABLED=true` |
| `RAG_ANSWER_FEEDBACK` | Answer feedback | bool | `false` | - | - |
| `RAG_EMBED_FEEDBACK` | Embed answer rating | bool | `false` | - | - |
| `RAG_EMBED_FEEDBACK_SECRET` | Embed feedback secret | secret | (secret) | - | `RAG_EMBED_FEEDBACK=true` |
| `RAG_KEEP_WARM` | Keep chat function warm | bool | `false` | - | - |
| `RAG_KEEP_WARM_SECRET` | Keep-warm secret | secret | (secret) | - | `RAG_KEEP_WARM=true` |
| `RAG_MONITOR` | Daily monitor | bool | `false` | - | - |
| `RAG_MONITOR_WEBHOOK_SECRET` | Monitor webhook signing secret | secret | (secret) | - | `RAG_MONITOR=true` |
| `RAG_MONITOR_WEBHOOK_URL` | Monitor webhook URL | secret | (secret) | - | `RAG_MONITOR=true` |
| `RAG_REFUSAL_FEEDBACK` | Refusal feedback | bool | `false` | - | - |
| `RAG_RETRIEVAL_LOG` | Retrieval log | enum | `off` | `off`, `ids`, `masked_query` | - |
| `RAG_RETRIEVAL_LOG_RETENTION_DAYS` | Log retention (days) | number | `30` | - | - |
| `RAG_SOURCE_OPEN_SIGNAL` | Count opened sources | bool | `false` | - | - |

### Sidecar (`sidecar`)

| Variable | Label | Type | Default | Options | Requires |
| --- | --- | --- | --- | --- | --- |
| `RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS` | Callback read timeout (seconds) | number | `110` | - | - |
| `RAG_INGEST_JOB_RETENTION_DAYS` | Job retention (days) | number | `90` | - | - |
| `RAG_INGEST_MAINTENANCE` | Ingestion maintenance | enum | `on` | `on`, `off` | - |
| `RAG_INGEST_MAINTENANCE_INTERVAL_SECONDS` | Maintenance interval (seconds) | number | `3600` | - | `RAG_INGEST_MAINTENANCE=on` |
| `RAG_INGEST_WORKER_CONCURRENCY` | Worker concurrency | number | `2` | - | - |
| `RAG_SIDECAR_SECRET` | Sidecar secret | secret | (secret) | - | - |
| `RAG_SIDECAR_URL` | Sidecar URL | url | (empty) | - | - |
| `REDIS_URL` | Redis URL | secret | (secret) | - | - |
| `VOICE_MAX_ACTIVE_ROOMS` | Max concurrent voice rooms | number | `4` | - | - |
<!-- generated:switches:end -->

## Vector sync

Supabase is the only source of truth. Weaviate and Qdrant are copies, fed by a trigger-written outbox and a drain worker; nothing writes to them directly. Log lines carry the `[Vector Sync]` prefix with counts and ids only.

- **Targets**: enable a target from the Config UI Vector backends card or with `npm run rag:vector-sync -- targets enable <target>` (`weaviate` or `qdrant`); `targets disable <target>` stops sending to it. A target that is not enabled receives no data.
- **Backfill**: `npm run rag:vector-sync -- backfill --target <target>` queues every current, servable chunk of every tenant; the drain then writes them in slices.
- **Drain**: `npm run rag:vector-sync -- drain` runs one pass by hand; in production the scheduler below calls `/api/internal/vector-sync/drain`. `npm run rag:vector-sync -- status` prints the queue, lag and dead-letter counts.
- **Reconcile**: `npm run rag:reconcile` compares each target against Supabase and repairs drift (missing, stale or orphaned points). The scheduler runs it daily.
- **Dead letters**: a change that keeps failing becomes a dead letter and never reaches the target. Fix the cause, then `npm run rag:vector-sync -- requeue-dead --target <target>`.
- **Lag bound and readiness**: an external index counts as ready for a tenant only while its sync lag is at most `RAG_VECTOR_SYNC_MAX_LAG_SECONDS` (default 300) and its collection matches the active embedding profile. A tenant that is not ready is answered from pgvector and marked degraded.

### Purges

A lineage purge (Phase 6.3 `rag_purge_lineage`) also removes the lineage's points from Weaviate and Qdrant, through the same outbox: `rag_vector_sync_enqueue_purge` writes one `purge` row per applicable target (at most 1000 document ids per purge), and the drain deletes the points in slices of 100.

- **Every collection**: the drain sweeps every `myrag_chunks_` collection the store lists, not only the synced profiles, recounts afterwards and marks the purge done only after a count of zero; otherwise the row fails with `purge_incomplete` and is retried.
- **Disabled backends are still purged**: a target counts as applicable when it is enabled or still holds index state for the tenant, so turning a target off does not leave purged text behind in it.
- **Status**: `rag_vector_sync_purge_status(p_tenant_key, p_lineage_id)` (service role only) returns one row per target with its state (`not_applicable`, `pending`, `dead`, `done`), the collections checked, the points deleted and the completion time.
- **Reconcile re-open**: `npm run rag:reconcile` checks per target and tenant that purged points stay absent. When one reappears, it re-opens the purge (`rag_vector_sync_purge_reopen`) and marks every synced profile of that tenant stale, so pgvector serves the tenant until the drain has deleted the points again. Reconcile itself never deletes.

### Lexical parameters on external backends

While `RAG_LEXICAL_SCORING=bm25` is effective, Weaviate and Qdrant score their lexical leg with the k1 and b of `RAG_LEXICAL_BM25_K1` and `RAG_LEXICAL_BM25_B`; otherwise they use the default pair (1.2 and 0.75). Each collection records the pair it was built with (`lexical_bm25 { k1, b }`).

- **Weaviate** binds the pair into the index. A collection built with another pair is not served: the request is answered from pgvector and marked degraded (`backend_not_ready`), and one `[RAG Backend]` line names the command that rebuilds it.
- **Qdrant** sends the pair with each query, so a differing record is only refreshed (one `[Vector Sync]` line); nothing is rebuilt.
- **Rebuild**: `npm run rag:vector-sync -- rebuild-lexical --target <weaviate|qdrant>` only reports what it would do (per profile: would rebuild, refresh, matches or no collection) and exits 2. With `--confirm` (the target must be enabled) it recreates each mismatched Weaviate collection and refills it through reconcile and drain, while pgvector serves; on Qdrant it refreshes the record.

### Scheduler

The drain route needs a caller. Choose one:

1. **pg_cron, pg_net and Vault (default, plan-independent)**: run `supabase/optional/vector-sync-schedule.sql` once in the Supabase SQL editor after replacing its two placeholders (`<APP_URL>` and `<RAG_VECTOR_SYNC_SECRET>`). It stores both in Vault, drains every minute (POST, one 45-second slice), reconciles daily and cleans its own run history weekly. It is not a migration; nothing applies it automatically. It needs the `pg_cron`, `pg_net` and `supabase_vault` extensions.
2. **Vercel Cron (optional, Pro plans)**: Vercel calls the route with GET and `Authorization: Bearer $CRON_SECRET`; set `CRON_SECRET` to the same value as `RAG_VECTOR_SYNC_SECRET`. Add the crons entry in the Vercel project settings. No crons entry is committed to `vercel.json`, because a minutely entry fails deployment on the Hobby plan, which allows daily jobs only.
3. **Vercel Schedules on Hobby**: runs at most every 15 minutes (with jitter), so the lag can exceed `RAG_VECTOR_SYNC_MAX_LAG_SECONDS`: set the bound above the cadence (for example 1200) or tenants keep falling back to pgvector between runs.

Independently of the scheduler, a write that enqueues changes schedules a short drain with the request's `after()` kick (about 10 seconds of work, at most once per process at a time), so small edits usually reach the targets before the next scheduled run. The kick never replaces the scheduler.

### Keys and rotation

Each store has a write key used only by the drain, reconcile and collection admin (`WEAVIATE_API_KEY`, `QDRANT_API_KEY`) and a read-only key used by retrieval (`WEAVIATE_READ_API_KEY`, `QDRANT_READ_API_KEY`). Keys stay on the server and are never logged. Production refuses a plain `http://` store URL while a key is set.

To rotate a key: create the new key at the vendor, set it in `.env.local` (Config UI or the deployment's environment settings), restart or redeploy the app, confirm retrieval and the drain still work (`npm run rag:vector-sync -- status`), then revoke the old key. Rotate `RAG_VECTOR_SYNC_SECRET` the same way, updating the Vault secret (re-run the schedule file) or `CRON_SECRET` in the same change.

## Backends

`RAG_RETRIEVAL_BACKEND` chooses where chat and embed retrieval runs (`pgvector`, `weaviate` or `qdrant`); `RAG_RETRIEVAL_BACKEND_VOICE` chooses it for voice separately. pgvector stays the default and the fallback.

- **Pipeline**: external backends run only under `RAG_PIPELINE=v2`. Under `legacy` the choice is ignored with one warning and pgvector serves.
- **Collections**: one collection per embedding profile, created with the profile's dimensions before any point is written. Switching the active profile needs a backfill into the new profile's collection before that backend is ready.
- **Tenancy**: Weaviate uses one native tenant per workspace (tenant key). Qdrant uses one collection with a tenant payload index, and every query carries the tenant filter; the BM25 prefetch and its IDF corpus are scoped to the same tenant, so term statistics never mix tenants. External vector stores always filter by tenant; a request without a tenant is refused, never widened.
- **Re-validation**: every id an external store returns is re-read from Supabase under the caller's tenant, access groups and current-version rules before it is used. Ids that fail the check are dropped, and a stale id is queued for repair. The external store narrows the search; Supabase decides what may be shown.
- **Fallback**: a backend that is not ready, errors or exceeds its search budget (800 ms outside eval) is replaced by pgvector for that request, and the trace records the reason (`backend_not_ready`, `backend_error`, `backend_slow`) with status degraded. A filter the store cannot express is also served by pgvector.
- **Transport**: production requires `https://` for every store URL that carries a key.
- **Voice**: voice uses `RAG_RETRIEVAL_BACKEND_VOICE` with the voice latency budget; keep it on pgvector until the voice latency of the external store is measured.

### Source-of-truth recheck

On Weaviate and Qdrant the re-validation against Supabase always runs, whatever `RAG_SOURCE_RECHECK` says: it is the source-of-truth recheck for external candidates, done in the same single query, so the Phase 6.3 recheck stage does not run a second time. pgvector behaves as before.

- **Trace**: the search span and the eval trace record the number of dropped stale ids as `stale_index_drop`, next to the unchanged `tenant_validation_dropped`.
- **Bounded repair**: after the response, at most 200 dropped ids per target and tenant, and at most one call per minute, are queued as stale (`rag_vector_sync_enqueue_stale`) and a drain is kicked. A batch holding an id of another tenant is refused as a whole (`tenant_mismatch`) and left to reconcile.

### Access groups on external backends

Phase 4.3 document access groups also hold on Weaviate and Qdrant. Every point carries the `access_groups` payload field (a Qdrant keyword index, a filterable Weaviate text array); a point without valid keys is refused, never defaulted to `all`.

- **Filter**: while `RAG_DOC_ACCESS_GROUPS=on` (Phase 4.3 owns the switch, default `off`; Phase 7 adds none), Qdrant puts the caller's groups next to the tenant clause in the top filter and in every prefetch at every depth, and Weaviate adds the same condition to both legs. The BM25 corpus stays tenant-wide.
- **Re-validation**: hits are re-read with `rag_validate_chunks_for_groups`, which also requires the document's groups to overlap the caller's; admins and the switch off use the plain re-validation. A request whose access scope does not match what the adapter sent is refused (`access_filter_mismatch`).
- **Upgrade**: migration 0742 adds the field to the sync rows and queues one tenant re-sync per enabled target; re-run 0742 after re-running 0702.
- **Readiness**: re-running 0702, 0705 or a setup file silently drops the 0742 effect. `rag_vector_sync_access_readiness()` (migration 0748; reads the catalog only, service role only) returns `ready`, reason codes (`function_missing`, `read_omits_access_groups`, `trigger_ignores_access_groups`, `column_missing`) and object names. `npm run rag:vector-sync -- status` prints `[Vector Sync] access groups: ready`, `not available` (older database, exit code unchanged) or `not ready: <codes> (<objects>)` with the repair (exit 1). While `RAG_DOC_ACCESS_GROUPS=on` and an external backend is effective (`RAG_PIPELINE=v2` with Weaviate or Qdrant for chat, embed or voice), the access startup check adds `vector_sync_access_not_ready` (or `vector_sync_readiness_unavailable`) and retrieval is blocked; with pgvector only it logs one `[RAG Access]` warning. Repair: re-run `supabase/migrations/0742_vector_sync_access_groups.sql`.

### Local reranker statistics (`RAG_RERANK_LOCAL_STATS`)

The local reranker (`local_bm25`, the no-key resolution of `RAG_RERANKER=auto` and the voice reranker) scores with BM25.

- **`pool` (default)**: document frequency and average length come from the rerank candidates, so a change that moves the candidate pool can reorder the last context slots. Model `bm25-v2`.
- **`tenant`** (needs `RAG_PIPELINE=v2`): each candidate is scored with the tenant's compacted lexical statistics for the chunk's own chunking profile and language, read once per rerank call through `rag_lexical_rerank_stats` (migration 0906, not folded into the setup files, service role only, tenant checked in SQL; it redefines no function, so no re-run rule). A chunk of another tenant gets no statistics. Model `bm25-v3-tenant`, reported only when tenant statistics served.
- **Preconditions and fallback**: build the statistics with `npm run rag:lexstats -- enable` (publish and relex keep them compacted while `tenant` is on). A tenant without ready statistics, a failed read or a candidate without statistics is reranked with pool statistics for that request; it is never a refusal. The rank stage records `rerank_stats_tenant` or `rerank_stats_unavailable`.
- **Refusal cells**: `local_bm25` scores are relative, so the threshold gate never applies a cell to it, in either mode; a future cell for `bm25-v2` would be stale for `bm25-v3-tenant` until `python -m rag_eval.calibrate refusal` recalibrates it.
- **Status**: not flipped (`eval/decisions/04.4-local-rerank-stats.md`). The fixture gate removed every rerank order flip between the two lexical arms but failed the no-slice-drop gate on the scanned slice in ingest mode; the default changes only with the owner's signature.

### Local reranker idf (`RAG_RERANK_LOCAL_IDF`)

The idf form of the local reranker (`local_bm25`). The switch is query-side and acts only under `RAG_PIPELINE=v2`; a hosted reranker ignores it.

- **`classic` (default)**: `ln((N - df + 0.5) / (df + 0.5))`. A term found in half or more of the documents gets an idf of zero or below, so a request whose shared terms are all common reranks to all zeros. Models `bm25-v2` (pool) and `bm25-v3-tenant` (tenant statistics), unchanged.
- **`lucene`**: `ln(1 + (N - df + 0.5) / (df + 0.5))`, the form the SQL lexical leg `rag_bm25_search_chunks` already uses, under pool and tenant statistics alike. K1, B, the df clamp, the tokenizer and the tenant-to-pool fallback are unchanged. A candidate that shares a query term always scores above zero.
- **Model ids under lucene**: `bm25-v4-lucene` for pool statistics (also on a tenant-read fallback).
  `bm25-v4-lucene-tenant` when tenant statistics served.
- **Refusal cells**: a cell calibrated for `bm25-v2` or `bm25-v3-tenant` is stale for the lucene model ids and never applies to them until `python -m rag_eval.calibrate refusal` recalibrates it. Today no cell applies to `local_bm25` in either mode, because its scores are relative.
- **Evidence**: the pre-registered fixture comparison (`eval/config/phase44-local-rerank-idf-comparison.json`, report `eval/reports/phase-04.4-local-rerank-idf/`) passed all five gates. Under lucene, every remaining all-zero item shares no query term with any candidate.
- **Status**: not flipped (`eval/decisions/04.4-local-rerank-idf.md`). The default changes only with the owner's signature, its own plan through the config sync and the ship check.

## Evaluation workflow

Every change to retrieval or answers is proven against a baseline before it ships. Commands run from `eval/` with `uv run python -m ...`, or from the root with `uv run --directory eval python -m ...`.

- **Tiers**: the fixture tier (`npm run test-rag -- --out eval/out/<name>` and `--fixture-mode ingest`) runs on committed synthetic fixtures and proves wiring only; fixture-fitted values apply in eval, never in production. The live tier runs against a deployment (`--base-url https://app.example.com`) on the real domain set and is an operator action.
- **Live query model runs**: `npm run test-rag -- --run-config <layer-on run config> --live-query-llm --live-query-llm-cap <n> --out eval/out/<name>`. Only the query LLM is real: the query-layer calls go through the app's own `createQueryLlm` to OpenRouter (model `RAG_QUERY_LLM_MODEL`), while the corpus, the embedder and the generator stay the fixtures, and only the synthetic fixture questions are sent.
  The cap (`--live-query-llm-cap`, 1 to 5000 calls) is required and fails closed: a call past it is never sent, and the run stops with exit 20 (`cap_reached`); when the first ten calls all fail the run stops with exit 21 (`unreachable`); neither stop scores the run or writes `report.json`. The out directory gets `query-llm-calls.jsonl` (one line per call: transform, model, wall time, token counts, outcome) and `query-llm-usage.json` (calls, outcomes and token sums per transform, the stop reason), numbers only. Such a run is never gated and never a baseline (`rag_eval.baseline record-reports` refuses its directory); it is refused with `--base-url`, `--baseline`, `--cache-pairs` or `--phase52`, with the langchain query framework, with the query layer off and whenever `CI` is set. Compute its statistics with `npx tsx eval/harness/query-llm-stats.mts --calls <dir>/query-llm-calls.jsonl --limits <stage=ms,...> --out <file>` (nearest-rank p50 and p95, max and mean per transform and model, and the share of sent calls that finished within each limit; `--drop-first <k>` leaves out warm-up calls, and `--traces <dir>/traces.jsonl --golden <file> --compound-categories <a,b>` adds the decompose and expand block); the file holds numbers, model ids and hashes only. In a container whose outbound traffic goes through a proxy that injects the credential, set `NODE_USE_ENV_PROXY=1`: without it Node's fetch ignores `HTTPS_PROXY`, the request reaches the host without the credential and the host answers 401 (calls that fail this way are not billed). The variable works on Node versions whose `node --help` lists `--use-env-proxy`. Each call is billed, so a paid run starts only on the owner's start words.
- **Gates**: `rag_eval.gate` compares a run against its baseline within the noise band, and with `--gates` also applies the absolute ceilings and floors in `eval/config/quality-gates.json`. The release gate (`rag_eval.release_gate`) posts the `rag-release-gate` commit status. It runs only when started by hand before a deploy, never on a push (each run spends judge calls): GitHub → Actions → rag-release-gate → Run workflow, with the full 40-character sha to gate (any commit on main; the status is posted on that sha). Each dispatch is `carried` or `full`: a carried status reads `carried from <sha12> run <id> <YYYY-MM-DD>` and its run shows the `gate` job skipped, while a full run runs the gate as before; the job summary of the run gives the decision and, for a full run, its reason code. To force a full run, check `full_run` in the dispatch form; dispatch after `pr-smoke` finished on the commit (rule: `eval/config/release-carry-forward.json`, off while `max_age_days` is null).
- **Sweeps and calibration**: `rag_eval.sweep` (retrieval, chunking, diversity, output cap) and `rag_eval.calibrate` (refusal, groundedness, cache, duplicate clusters) are the only writers of their files under `eval/config/`; do not edit those files by hand.
- **Regression and release defaults**: `rag_eval.regression plan|run|decide` compares the shipped defaults with candidate configurations. Pre-registration comes first: the plan (`regression plan`) is committed and pushed before any run, and its hash pins every registered config. Stage A uses the dev split; stage B uses the frozen test split. Every test-split use is appended to `eval/decisions/test-split-ledger.jsonl`, and a test-split run outside the plan needs `--reason`. A fixture regression writes a provisional record only; only a live record in `eval/config/release-defaults.json` changes a shipped default.
- **Review queue and promotion**: with the feedback loop on, `npm run rag:feedback-loop -- mine` fills the review queue from failed queries; domain experts label items in the review panel, and `python -m rag_eval.review_queue promote-db --tenant <key> --base-url <url>` promotes labelled items into the private domain set. See the Phase 5.1.1 lines in AGENTS.md §6.
- **Failure and weekly reports**: `python -m rag_eval.failure_report --since <date>` and `python -m rag_eval.weekly_report --since <date>` summarise failures with counts, ids and hashes only.
- **Nightly workflow**: `.github/workflows/nightly.yml` has no schedule; start it by hand (Actions → nightly → Run workflow, or `gh workflow run nightly.yml -f tier=daily|weekly|all`).
- **Judge calibration workflow**: `.github/workflows/judge-calibration.yml` has no schedule (each run spends judge calls); start it by hand (Actions → judge-calibration → Run workflow, or `gh workflow run judge-calibration.yml`). Cells older than `judge.max_age_days` (35) in `eval/config/quality-gates.json` read as uncalibrated, so the judge floors stay report-only until it is run again.

### Decision-record numbers

The release-defaults record carries cost, latency and per-language blocks next to the quality numbers. `uv run --directory eval python -m rag_eval.regression decide` writes them, and `regression annotate --record eval/config/release-defaults.json --plan <plan> [--check]` adds them to an existing record.

- **Cost**: priced from `config/rag/price-table.json`. A price without a recorded source is left empty and reads `not_provided`; a quantity that was not recorded reads `not_measured`. No number is estimated.
- **Latency**: per-stage p50 and p95 against `eval/config/latency-budgets.json` (report-only until live measurements ratify the budgets).
- **Per language**: each enabled language's slice against its baseline; a language below its baseline blocks the candidate (`language_below_baseline`).

## Calibrated similarity floor

The similarity floor is the score below which strict mode under `RAG_PIPELINE=v2` treats a retrieval as empty and answers "information not available". `RAG_REFUSAL_FLOOR_CALIBRATED` lets it compare with a value fitted on the real domain set and recorded per embedding profile instead of the built-in value; it is off by default and not flipped (`eval/decisions/04-similarity-floor.json`).

Operator steps, in order (every step writes or spends, so each one is the owner's):

1. Apply migration `1034_similarity_floor_calibration.sql` (common file, service role only, not folded, redefines nothing, no re-run rule) to the deployment's database.
2. `npm run rag:embedding -- floor-status --json > <floor-status-before.json>`: the serving profile, its built-in `context_threshold` and any recorded values.
3. The floor-only fit, one live run over the private domain set (read-only for the database; one query embedding per item, no generator or judge call): `uv run --directory eval python -m rag_eval.calibrate refusal --floor-only --run-config <run-config.json> --base-url <APP_URL> --golden <private-golden.jsonl> --gate-spec eval/config/similarity-floor-gate.json --registry-status <floor-status-before.json> --tenant-key <tenant-key> --out <out-dir>` (multi-tenant: add `--multi-tenant-judgment owner_accepted_deployment_wide` only on the owner's word). A run that ended before its ledger line was written may be started once more in a new out directory; once a ledger line exists that run is the run, and the fitter refuses another start (`floor_fit_refused: holdout_already_used`, `restart_already_used`).
4. The gate: `uv run --directory eval python -m rag_eval.floor_gate evaluate --result <out-dir>/refusal-calibration-result.json --spec eval/config/similarity-floor-gate.json --out <out-dir>/floor-evidence.json`. Exit 0 passed, exit 10 failed (an expression false), exit 11 void (a validity code false, for example `basis_unverified` when the query layer is on and the translated floor off), exit 12 the spec or registration does not verify, 2 usage. A failed or void gate records nothing.
5. Only after exit 0: `npm run rag:embedding -- record-floor <out-dir>/floor-evidence.json --profile <profile-id>`, then `npm run rag:embedding -- floor-status --json > <floor-status-after.json>` and `uv run --directory eval python -m rag_eval.floor_gate decision --evidence <out-dir>/floor-evidence.json --floor-status <floor-status-after.json>`.
6. Ship check: one eval report with the switch off and one from a preview deployment on the same database with the switch on, both on the `real` gate population and the same frozen manifest, then `uv run --directory eval python -m rag_eval.ship_check --baseline <off report.json> --candidate <on report.json> --target false_refusal_rate` (`--target false_refusal_rate`; the tool answers `not_real_population` while `eval/config/gate-population.json` is `legacy`).
7. Only after a passing ship check: set `RAG_REFUSAL_FLOOR_CALIBRATED=true` on the deployment (effective only with `RAG_PIPELINE=v2` and `RAG_REFUSAL_FLOOR=similarity`).

On doubt the floor falls back to the built-in value and records `floor_calibration_missing`, `floor_calibration_profile_mismatch` or `floor_calibration_unavailable`; it never refuses or errors because of the calibration. Rollback: set the switch off (immediate), and `npm run rag:embedding -- rollback-floor --profile <profile-id>` restores the previous record (`nothing_to_roll_back` when there is none). `context_threshold` itself is never overwritten. What stays off by default: the switch; a recorded value serves nowhere until the switch is on.

## Migration re-run order (scope gate)

Migrations 0981 to 0987 are not folded into the setup files, and 0986 and 0987 rebase functions that 0981 and 0983 define. Re-running the earlier file silently restores the version without the access-group filter, so re-run the later one right after:

| After re-running | Re-run next | What the earlier file restores |
| --- | --- | --- |
| 0983 | 0987 | `rag_scope_centroids_rebuild`, `rag_scope_centroids_on_documents_update` and `rag_scope_centroids_on_chunks_update` without the access-group filter: restricted documents count toward centroids again (while access groups are enforced). The triggers themselves and 0987's settings triggers are unchanged. |
| 0981 | 0986 | the one-argument `rag_tenant_doc_types(text)` without the access filter, as a second overload (readiness reports `function_overloaded`). 0986's header states this rule. |

## Per-language monitoring

Quality is watched per language, not only overall. Every value is a language code (`und` when unknown), never the text it was derived from.

- **Trace**: the `languages` block of the RAG trace holds the query language, its confidence, the kept chunks' languages and the answer language (null on production traces while `RAG_RETRIEVAL_LOG` is off). The online judge summary adds a `by_language` breakdown.
- **Cells**: `GET /api/rag/admin/language-quality` (admin, 404 while `RAG_MONITOR` is off, at most 90 days) returns refusal, not-helpful and judge cells per tenant and language from `rag_language_quality_cells` (migration 0743). The route is offered as an API only: no Config UI panel or app page calls it.
- **Alert**: the `language_drop` rule of the daily monitor job (`eval/config/monitor-alerts.json`) compares each language's refusal rate, not-helpful rate and judge mean over one day with its 30-day baseline (at least 50 and 200 samples) (bands per measure for the language and overall) and alerts when a language falls beyond them. `und` is never alerted.
- **Confidence**: `RAG_LANG_CONFIDENCE=mapped` (default) keeps today's detector confidence; `calibrated` stores calibrated values in the retrieval log. The bins come from `npx tsx eval/harness/calibrate-language-confidence.mts` (`--check` verifies), the only writer of `eval/config/language-confidence-calibration.json`.

## Rollouts

`RAG_ROLLOUTS=true` (default `false`: nothing is read and the route answers 404) serves a candidate embedding profile, chunking profile or rebuild run to part of the tenants before it becomes the default. Under `RAG_PIPELINE=legacy` rollouts are ignored with one `[RAG Config]` line.

- **Start**: `npm run rag:rollout -- start --kind embedding_profile|chunking_profile|rebuild_run --candidate <id> (--tenants <key>,<key> | --share <0-100>)`. Share membership is a hashed bucket with a per-rollout salt that is never printed.
- **Per-tenant rollback**: `npm run rag:rollout -- exclude <rollout_id> --tenant <key>` returns one tenant to the incumbent; `include` adds one. `rollback <rollout_id>` ends the rollout for every tenant; `list` shows the open ones.
- **Promotion gate**: `npm run rag:rollout -- promote <rollout_id>` promotes only when the policy in `config/rag/rollout-policy.json` holds (observation period, minimum samples per language, no per-language drop in refusal rate, and for an external backend a ready index); otherwise it exits 2 with a code such as `rollout_observation_too_short`.
- **Admin**: the Config UI Rollouts panel and `/api/rag/admin/rollouts` do the same; the search span records `rollout=<id>:<arm>`, and a failed rollout read serves the incumbent (`[RAG Rollout]`).

## Language addition and removal

`npm run rag:languages` changes `RAG_SUPPORTED_LANGUAGES` and `RAG_PRIMARY_LANGUAGE` safely; the Config UI Languages panel previews the same plan.

- **Baseline first**: `npm run rag:languages -- baseline <code>` records the eval baseline of a language before it is added (`eval/baselines/languages/<code>.json`; live runs go under `eval/golden/private/`). Adding a language without one is refused (`language_baseline_missing`); the very first choice of languages is exempt.
- **Plan and apply**: `plan --languages <a,b>` prints the change, `add <code>` and `remove <code>` apply it (`--dry-run` only reports), `selection` lists the documents a language addition re-processes (unknown language first, then scanned, then stale) and `rebuild` starts that re-processing.
- **Removal** is query-side only: it deletes nothing, and documents in the removed language stay searchable.

## Red-team run

`npm run rag:red-team -- run --tenant <key>` attacks a deployment with the committed corpus and sends every successful attack to the review queue (tags `red_team` and `rt_<technique>`). It needs `RAG_DOMAIN_EXPERT_REVIEW=true`; otherwise it skips (exit 4, `domain_expert_review_off`). The Config UI Red-team runs panel starts and lists runs.

- **Corpus**: `eval/fixtures/red-team/attack-corpus.jsonl` (synthetic items in every registry language, techniques in `config/rag/red-team-techniques.json`); `python -m rag_eval.red_team add|check|report` maintains it. Each item plants one canary in an attack document only. Operator-only items go in a private corpus under `eval/golden/private/`.
- **Domain neutrality**: corpus items use invented, neutral nouns (synthetic instruments and readings) and never a domain example string; review every new item for this before committing it, since no automated check enforces it yet.

## Chunking profile retire and purge

`npm run rag:chunking` retires a chunking profile that nothing reads and purges rows that serve nobody: the rows of a retired profile and the chunk-level rows of failed versions. Rows of inactive profiles stay in the one vector index of `document_chunks`, and the dense leg, which filters after the index scan, pays for them. The command has no switch and no environment variable: it changes nothing until an operator runs it with `--apply --database-host <host>`. Migration 1027 (`1027_chunking_profile_retire_purge.sql`) holds its functions: service role only, not folded into the setup files, it redefines nothing and needs no re-run.

- **Subcommands**:
  - `usage [--tenant <key>] [--batch-size <n>]` reads only. It prints rows and parents per profile with its status and retire blockers, the not-current rows per version class, and five totals: `inactive profile rows`, `not-current rows ... with vector`, `parents of inactive profiles`, `vector index bytes` and `database bytes`.
  - `retire <id> | --profile <id> [--doc-type <type>] [--actor <uuid>] [--dry-run | --apply --database-host <host>]` sets the registry status `retired`. It deletes no row.
  - `hold <id> --reason <text>` and `release <id>` set and clear an operator hold. Comparison arms leave no record in the database, so hold a profile an arm still reads. The reason is stored and never printed.
  - `purge --profile <id> [--doc-type <type>] (--tenant <key> | --all-tenants) [--batch-size <n>] [--dry-run | --apply --database-host <host>]` deletes the rows of a retired profile.
  - `purge --stale (--tenant <key> | --all-tenants) [--include-superseded] [--batch-size <n>] [--dry-run | --apply --database-host <host>]` deletes the chunk-level rows of dead versions. The `documents` rows stay.
- **Report first**: every destructive subcommand prints the target database host (from `NEXT_PUBLIC_SUPABASE_URL`) and its counts first. Without `--apply`, or with `--dry-run`, it stops there with exit 2. `--apply` also needs `--database-host` equal to the printed host; a missing or different host stops it with exit 2 before any write.
- **Exit codes**: 0 done with nothing left in scope; 1 database error, missing service key, interrupt, timeout or rows left after `--apply` (run the same command again); 2 wrong arguments or report only; 3 refused.
- **Scope**: retire is deployment-wide, because the registry has no tenant column; `retire --tenant` is rejected. Purge works per tenant, `--tenant <key>` or `--all-tenants`, and every call carries one tenant key. Tenants are printed as hashes.
- **Refusals** (exit 3): retire refuses `unknown_profile`, `ambiguous_profile` (name the doc type), `legacy`, `active` (activate another profile or roll back first), `rollout_active` (end the chunking rollout with `npm run rag:rollout -- rollback | promote`), `rebuild_open` (finish or roll back the rechunk rebuild run) and `held` (release the hold), in that order. Purge refuses `legacy`, `unknown_profile`, `not_retired` and, for superseded versions, `rollout_active` while a `rebuild_run` rollout is active. An already retired profile is not a refusal.

Stale classes of not-current versions:

| Class | What it is | Default |
|-------|------------|---------|
| `failed` | status `failed`; publish and both chunk writers refuse it | purged, except a version whose ingestion job can still be retried (job `failed` or `needs_review`, not deleted): `rag_retry_ingestion_job` resumes that version from its job cursor, so it is counted as `excluded` |
| `superseded` | ready, replaced by a newer version | purged only with `--include-superseded` |
| `in_flight` | status `processing`; may still publish | counted only |
| `held` | `pending_review`, `quarantined` or a publish hold | counted only |
| `deleted` | soft-deleted; the lineage purge is the tool | counted only |
| `other` | ready, not current, no successor | counted only |

`--include-superseded` prints a warning first. Superseded versions are read by history retrieval (`RAG_VERSION_SCOPE`) and by point-in-time questions, and purging them removes that history. Even with the flag it never touches a version of a lineage that a supersession link retires or names, a version that a pending supersession candidate names, or a version listed by a rebuild run that is not rolled back. Those versions are counted as `excluded`.

What a purge does to serving, as the report prints it in the effect lines before any `--apply`:

- **Scope centroids**: every chunk delete of a tenant clears all of that tenant's scope centroids, including when only rows of failed versions or of a retired profile go. With `RAG_SCOPE_GATE` on, the gate answers unsure for that tenant until `npm run rag:scope-centroids -- --tenant <key>` has run. Plan the purge of such a tenant for a quiet hour and rebuild its centroids right after it.
- **Vector sync**: with a target enabled, each purged document adds one outbox row per target. A tenant whose outbox age passes `RAG_VECTOR_SYNC_MAX_LAG_SECONDS` is answered from pgvector until the drain has run. The external stores never held points of the deleted rows.
- **Lexical statistics** are staged by the delete trigger and folded by the command after each tenant.
- **Duplicate clusters** of deleted chunks are marked dirty until `npm run rag:dup-clusters` has run.

Time bound: one batch is one transaction over whole documents. It is cancelled after 120 seconds, or at the calling role's statement timeout where the platform does not apply the function's own setting. A cancelled batch deletes nothing, earlier batches stay deleted, and the command prints the timeout line and exits 1. Run it again with a smaller `--batch-size`.

Operator order:

1. Check that no measured run and no bulk import is in flight, and record the five counts with `npm run rag:chunking -- usage`.
2. Write a backup note: point-in-time recovery available, a dump hash, or none accepted by the owner. A purge cannot be undone.
3. Raise the compute size when the instance is small.
4. `npm run rag:chunking -- retire` each profile.
5. `npm run rag:chunking -- purge --profile <id> --tenant <key> --apply --database-host <host>` per tenant (or `--all-tenants`), then `npm run rag:chunking -- purge --stale` the same way.
6. Set `maintenance_work_mem` for the session, run `REINDEX INDEX CONCURRENTLY` on each HNSW index the usage report lists, and check for a leftover index with the suffix `_ccnew` (drop it and run the step again).
7. Run `VACUUM (ANALYZE)` on `public.document_chunks`, `public.document_parents`, `public.chunk_embeddings` and `public.rag_table_rows`.
8. Read the sizes again with `npm run rag:chunking -- usage`.
9. Run `npm run rag:lexstats -- check`, `npm run rag:scope-centroids -- --tenant <key>` where the scope gate is on, `npm run rag:dup-clusters` where duplicate clusters are on, and `npm run rag:vector-sync -- drain` and `status` where a target is enabled.

Locks and needs of steps 6 and 7. Neither statement is run by the command, and neither can run inside a transaction block, so neither can run inside a function.

- `REINDEX INDEX CONCURRENTLY` takes a SHARE UPDATE EXCLUSIVE lock, so reads and writes continue. It builds a second copy of the index from the live rows, so it needs disk for that copy and memory (`maintenance_work_mem`) for the build. A plain `REINDEX INDEX` blocks writes to the table and reads that use the index.
- `VACUUM (ANALYZE)` takes a SHARE UPDATE EXCLUSIVE lock, so reads and writes continue. It makes the space reusable inside the table and does not return much to the operating system, so the database bytes barely fall.
- REINDEX comes first. The index does not shrink from a delete alone, and the pgvector guide notes that vacuuming an HNSW index is faster after a reindex.
- `VACUUM FULL` rewrites the table under an ACCESS EXCLUSIVE lock (no reads, no writes) and needs free disk for a new copy. It is a separate owner decision.

Limits:

- Review items and answer records keep the ids of purged chunks, and an answer record keeps the cited text it stored.
- There is no way back from `retired`: activation refuses a retired profile, and a rollback skips it to `legacy`.
- An eval arm that still names a retired profile is answered from legacy rows after the purge.
- A chunk delete clears the tenant's scope centroids.
- Verdict rows of the semantic injection detector are left in place.
- Migration 1027 is not folded, redefines nothing and needs no re-run.

## Half-precision vector storage

The legacy-column embedding profile (`openai-3-small-1536`) stores its vectors as float4 in `document_chunks.embedding`, searched through the HNSW index `idx_document_chunks_embedding`. Phase 12 adds a half-precision copy of the same vectors: the table `rag_chunk_halfvec` holds one `halfvec(1536)` row per chunk, with its own HNSW index `rag_chunk_halfvec_hnsw` (m 64, ef_construction 200). The database makes the copy as a plain cast of the float4 value, so there is no provider call and no re-embedding, and the profile id does not change. float4 stays the source of truth. The external vector stores, scope centroids, duplicate bands and the fine-tune export keep reading float4.

Two controls decide what happens:

- **Per tenant, the write side**: `rag_halfvec_state`. While a tenant is `converting` or `ready`, a trigger on `document_chunks` keeps that tenant's copy equal to its float4 values. With no row, nothing is written.
- **Per deployment, the read side**: `RAG_DENSE_STORAGE` (default `float4`). With `halfvec`, the dense reads of a tenant whose copy is `ready` use the copy, in the v2 search functions and in the legacy RPCs. Any other tenant is served by float4 and its search stage records `dense_storage_unavailable`. That is never a refusal and never a degraded answer.

Migrations 1047 to 1050 hold the store, the search parameters, the legacy RPC parameters and the conversion functions. [AGENTS.md](AGENTS.md) §6 lists their re-run rules. The command is `npm run rag:halfvec`. Every writing subcommand prints the target database host and its counts first. Without `--apply` it stops there with exit 2, and `--apply` needs `--database-host` equal to the printed host. Output carries tenant-key hashes and counts only.

Order per site, one site at a time:

1. **Measure.** Read the site's sizes read-only: the float4 index, the table, the vector count per tenant and the pgvector version. Record a backup note: the time of the last backup, or the point-in-time recovery window.
2. **Apply.** Apply 1047, 1048, 1049 and 1050 in number order, each common file first, then the deployment-mode file where one exists. If the site lacks 1046, apply it before them. Then read the catalog: every new function is service role only, the recreated search functions carry `statement_timeout=15s`, and the copy index is valid. 1047 builds the copy index while the table is empty.
3. **Enable.** `npm run rag:halfvec -- enable --tenant <key>`, then the same command with `--apply --database-host <host>`. From then on the trigger copies each new or changed vector of that tenant.
4. **Convert.** `npm run rag:halfvec -- convert --tenant <key>` reports the rows to copy, an estimated statement time (3.4 to 15 ms a row) and an estimated copy size (3,400 bytes a row). It labels both as estimates, not measurements. With `--apply` it copies in batches (`--batch-size`, 1 to 1000 rows, default 500). Each batch is one statement bounded at 120 seconds, and the batches fill the copy index row by row. An interrupted run resumes from the stored cursor.
5. **Check.** `npm run rag:halfvec -- check --tenant <key>` prints the float4 rows, the copy rows, the missing and orphaned copies, a sampled cast comparison and the copy index's validity and size. If the index is not valid, rebuild it with `CREATE INDEX CONCURRENTLY` from psql, as the run sheet describes.
6. **Ready.** `npm run rag:halfvec -- ready --tenant <key>` prints what still blocks the tenant. With `--apply` it marks the tenant `ready`, and only when four things hold: the tenant has a complete sweep since its last enable; it has 0 missing and 0 orphaned copies; the sampled comparison has 0 mismatches; and the copy index is valid.
7. **Reading.** Run `node --import tsx eval/harness/dense-leg-run.mts --golden <file> --tenant <key> --iterative-scan <value> --out <git-ignored dir>` on the owner's machine, with the site's environment. Then make two eval-route runs against the deployment, the first with `float4` and the second with `halfvec`. Then run `uv run --directory eval python -m rag_eval.dense_compare --dense-leg-dir <dir> --golden <file> --site <slug> --eval-reports <float4 run> <halfvec run> --out <git-ignored dir>`. The switch moves only on the verdict `site <slug>: halfvec equivalent`. The exact arms cannot read a tenant with more than 100,000 vectors: the tool refuses it with `exact_not_taken`.
8. **Switch.** Set `RAG_DENSE_STORAGE=halfvec` on every deployment that reads the site's database. A Vercel environment change takes effect only after a redeploy. At startup the app logs how many tenants have a ready copy.
9. **Step 1 of the float4 removal.** Run `npm run rag:halfvec -- removal-report`. It exits 3 and prints the blockers while the float4 index is absent, the copy index is not valid or any tenant with float4 vectors is not `ready`. With no blocker it prints the owner confirmation line, the statement `DROP INDEX CONCURRENTLY public.idx_document_chunks_embedding;` and the way back, which is the index's own definition with `CREATE INDEX CONCURRENTLY`. The owner runs the statement from psql, never through the Management API or the dashboard, and keeps the way-back statement. Clearing the float4 values (step 2) is not offered. The report lists the readers that must read the copy first.

Rollback levers:

| Lever | Frees | Locks | Way back |
|-------|-------|-------|----------|
| `npm run rag:halfvec -- disable --tenant <key> --apply --database-host <host>` | nothing; the copy rows stay and are no longer kept current | the tenant's state row | Immediate, with no redeploy. While the 60-second readiness cache still reads ready, a `halfvec` call is refused in SQL and retried once on float4; either way the stage records `dense_storage_unavailable`. A later `enable` starts a new sweep: convert, check and ready again. |
| `RAG_DENSE_STORAGE=float4` on the deployment | nothing; enabled tenants' copies are still kept current | none | Set `halfvec` again and redeploy. |
| `npm run rag:halfvec -- clear --tenant <key> --apply --database-host <host>`, after `disable` | the tenant's copy rows, as reusable space in the table after `VACUUM` | row deletes in batches, each bounded at 120 seconds; refused (`halfvec_enabled`) while the tenant is `converting` or `ready` | `enable` and `convert` again. |
| Migration rollback (each file's header), after `float4` is set on every deployment | the copy table and its index at once | brief ACCESS EXCLUSIVE locks on the copy table and, for the trigger drop, on `document_chunks` | Apply 1047 to 1050 again and convert. |
| Step 1: `DROP INDEX CONCURRENTLY public.idx_document_chunks_embedding` | the float4 HNSW index at once | SHARE UPDATE EXCLUSIVE, so reads and writes continue | Run the `CREATE INDEX CONCURRENTLY` statement from the report, from psql. It needs `maintenance_work_mem` and disk for the build. Until then, a deployment set back to `float4` searches float4 without that index, which is slower. |

Returning free space to the operating system (`VACUUM FULL` or `pg_repack`) is a separate owner decision, with its own locks and disk needs.

The run sheets and the registered reading rules live under `.planning/proposed/v6.0-domain-sites/phases/12-halfvec-vector-storage/`. `12-RUNSHEET-MEASURE.md` covers the measurement and `12-GATES.md` the rules. The live run sheet of the owner's steps sits next to them. Site values appear only there, never in this guide.

## Structure, time and reference capabilities

Phase 9 adds three capabilities, each behind its own switch and all off by default: reference keys with the reference leg and its one-hop expansion (`RAG_REFERENCE_KEYS`, `RAG_REFERENCE_EXPANSION`), point-in-time requests (`RAG_AS_OF_FILTER`, `RAG_AS_OF_PROPOSE`) and import validity (`RAG_IMPORT_VALIDITY`). With every switch off nothing new is read, written or recorded. The switches, their prerequisites and the migrations (1037 to 1041) are in the generated tables above and in [AGENTS.md](AGENTS.md) §6, "Structure, time and reference capabilities (Phase 9)".

### Tenant reference files

A tenant's reference rules and document-key aliases are tenant data. Keep the `<tenant reference file>` outside the repository, next to the tenant's other private files; never commit it, and never paste a pattern, alias or key into an issue, a log or this guide.

- **Shape**: the file is JSON validated by the contract `TenantReferenceFile`: `schema_version` 1, an optional `rule_set` and an optional `aliases` list of `{ alias, document_key }` pairs (at most 5,000). The rule set holds a key template that starts with `{doc}` and names one to eight unit levels, the `document_key_attribute`, and the `reference_patterns` and `unit_patterns` lists (1 to 20 entries each, `{ name, pattern, flags }`). Every pattern passes the static pattern checks and a time-boxed probe in the pattern worker before it is stored; limits are in `config/rag/reference-keys.json`.
- **Import**: `npm run rag:references -- import --tenant <key> --actor <uuid> --file <tenant reference file>` prints the report first (rule set `create`, `replace` or `unchanged`, the alias counts, how many aliases name two or more document keys) and stops there with exit 2. Run it again with `--apply` to write. The actor must be an admin of the tenant; rows the file does not name are kept, never deleted. A refused file exits 3 and names paths and code words only (for example `rule_set.document_key_attribute: unknown_attribute`); 1 is a failure (the report says how many alias batches landed, and the same command can be run again), 64 a usage error or the switch off.
- **Export**: `npm run rag:references -- export --tenant <key> --actor <uuid> --out <new file>` writes the stored rule set and aliases to a file that must not exist yet (mode 0600).
- **Admin routes**: `/api/rag/admin/reference-rules` (GET, PUT, DELETE, and `POST /api/rag/admin/reference-rules/test` to try a rule set on a sample text) and `/api/rag/admin/reference-aliases` (GET, POST, DELETE), for admins of the tenant only. Both answer 404 while `RAG_REFERENCE_KEYS` is not effective (it needs `RAG_PIPELINE=v2`).

### Reference keys

A reference key names one unit of one document: the document key plus the unit path the key template describes. Keys are kept at section granularity: a chunk holds at most one unit key, read from its stored section path by the unit patterns, plus the units its text cites (at most 32 a chunk). They live in a store of their own, with one stamp row per document version; no column, index or trigger is added to `document_chunks`.

- **Document key first**: the document key is the value of the document attribute that the rule set names in `document_key_attribute`. Import that attribute's definition (type `code` or `text`) before the rule set, or the save is refused with `unknown_attribute`. Attribute values reach a new document at ingest only while `RAG_DOC_ATTRIBUTES` is effective (it needs `RAG_INGEST_PIPELINE=unified`). A version without the value gets no unit key and is counted `without document key`. For versions stored earlier, import the values with `npm run rag:attributes -- --tenant <key> --import <file>` (it writes the current versions of a source key), then rebuild the keys.
- **At ingest**: the unified write stage builds the keys while `RAG_REFERENCE_KEYS` is effective. Documents ingested before that, while the switch was off, or through the legacy writers get keys only from the rebuild.
- **Rebuild**: `npm run rag:reference-keys -- rebuild --tenant <key>` lists the tenant's ready versions, current and superseded, and prints `documents`, `stale`, `up to date`, `without document key`, `to rebuild` and a worker time bound, then stops with exit 2. `--apply` rebuilds; `--all` rebuilds every listed version, not only the stale ones (run it after `npm run rag:rechunk`); `--batch-size <n>` counts documents a batch (1 to 500). The rebuild parses nothing, embeds nothing and writes no chunk row. An interrupt (exit 130) prints `--resume-after <documentId>`; run the same command with it to continue. A failed or timed-out version keeps its old keys and makes the run exit 1 after the others.
- **Staleness**: each version stores a stamp of the rule set version, the rules and aliases digests, the terminology version, the numbers file and its own document key. A version whose stamp differs from the one the stored data gives now is stale; the rebuild report counts it, and the default run rebuilds only those.

### Reference leg and expansion

- **Leg**: under `RAG_PIPELINE=v2` the stage `reference_resolve` runs after the query transforms and before the semantic cache. It finds references in the question with the tenant's patterns and resolves each to exactly one document key (an alias, a terminology canonical or the name itself) and the asked unit: the exact unit, else the nearest stored ancestor, else its descendants. The search stage adds the rows as list `ref:0` at weight 2.0, with 2 reserved places at the end of the rerank input.
- **When it stands down**: the leg never stands alone; when no other list found anything it records `reference_leg_alone`. A date range, sources, document types, languages, scopes or an `invoice` filter field on the request make it stand down (`reference_leg_narrowed`), because those filters are not applied to its rows. The effective-on date, document ids, access groups and the version scope are applied in SQL.
- **Refusal unaffected**: a hit only the leg found has no similarity and is never counted as refusal evidence, so a resolved reference never turns a refusal into an answer. An unresolved reference changes nothing and keeps the keys-off configuration hash.
- **Expansion**: with `RAG_REFERENCE_EXPANSION=on` the stage `reference_expand` (after `expand_parents`) reads, in one hop, the units the top 3 results cite and appends at most 3 of them within 800 tokens after the retrieved blocks. Each appended block opens with the marker line `[Referenced context, cited by <document name> / <section path>]`; appended units are not candidates, go through the injection check with the configured action and cite nothing further.
- **Voice and external backends**: voice gets neither the leg nor the expansion. Weaviate and Qdrant do not serve reference keys: a request with resolved references is answered from pgvector and the stage is marked degraded (`backend_field_unsupported`). The Python retrieval runtime does not serve them either; TS v2 answers such a request.

### Point-in-time requests

- **Request key**: with `RAG_AS_OF_FILTER` effective (it needs an effective `RAG_VERSION_SCOPE`), a chat or embed request may send `retrievalFilters.asOf` (`as_of` in the eval run contract) with one calendar date, `YYYY-MM-DD`. It is served as the version range from that date to the same date: every leg reads the version valid on the date, and the candidates are checked once more against that rule before ranking (count `as_of_drop`).
- **Period rule**: a version is valid on the date when its effective period covers it by the registered rule; an undated version starts on its creation date. Superseded versions keep no vectors after publish, so a past version is reached by the lexical and deterministic legs only (`superseded_dense_unavailable`).
- **Refusals**: a request that sends both `asOf` and `versions` is refused with 400. While the switch is not effective, `asOf` stays an unknown key and is refused as today.
- **Cache, embed and voice**: an as-of request bypasses the semantic cache (`version_scope`). Embedded chat honours it only while `RAG_VERSION_SCOPE` and `RAG_EMBED_VERSION_SCOPE` are both on; otherwise the trace records `as_of_ignored`. Voice never reads it. Weaviate and Qdrant do not serve it (pgvector answers, degraded).
- **Proposal**: with `RAG_AS_OF_PROPOSE` effective (it also needs `RAG_QUERY_LAYER=true` and `RAG_QUERY_DATE_NORMALIZE=true`), the query layer proposes the date when a question holds exactly one full calendar date and no relative-time expression; rules only, no model call (`as_of_proposed`). The caller's own date, version scope or date range wins, and a dated search that finds nothing is run once more without the date (`as_of_proposal_fallback`).

### Import validity

With `RAG_IMPORT_VALIDITY` effective (it needs `RAG_INGEST_PIPELINE=unified`), validity dates and a version label can come with the import instead of from extraction. They are written with origin `import` before the first chunk, and no extraction call is made for that version; a later extraction keeps them (`kept_import`), and an admin edit still replaces them.

- **Manifest**: a backfill manifest row may carry `effective_from`, `effective_to` and `version_label`; the backfill report adds `validity: <n> rows with validity, <m> overlapping periods`.
- **Uploads**: `/api/upload` and `/api/process-document` accept the same three form fields from an admin of the tenant only (403 `validity_not_admin` otherwise). Under the legacy pipeline, or for a temporary upload, a request with them is refused with 400 `validity_not_enabled`.
- **Stored versions**: `npm run rag:validity -- --tenant <key> --file <validity file>` reads JSON Lines (one `{ "source_key", "version", "source"?, "effective_from"?, "effective_to"?, "version_label"? }` object a line, at most 50,000 rows) and prints the report first: versions found, not found, not ready, unchanged, to set, kept by admin, lineages that would overlap and chunks to update. It stops there with exit 2; `--apply` writes. A refused file exits 3 with line numbers and code words only; 1 is a failure, 64 a usage error or the switch off.
- **Carry-forward**: a new version of unchanged bytes (same file hash) in the same lineage takes the imported dates and label of the version it replaces. A progressive type change dates only its own run; repair it with `npm run rag:validity`.
- **Sidecar image first**: the queued path carries the validity in the job snapshot. Deploy a sidecar image built from this release before a manifest with validity is enqueued while `RAG_INGEST_ASYNC` is on.

### Proof

The proof runs on the fixture tenant only; the live readings are report only and claim no gain.

- **Spec files**: `eval/config/phase9-comparison.json` (comparison runs, with the run configurations `eval/config/runs/cap-*.json`) and `eval/config/phase9-gates.json` (the pre-registered gates, never edited after a result).
- **Gate module**: `uv run --directory eval python -m rag_eval.phase9_gate check --spec eval/config/phase9-gates.json` checks the registration; `python -m rag_eval.phase9_gate evaluate --spec eval/config/phase9-gates.json --reports <dir> --out <dir>` judges the run reports (exit 0 pass, 1 fail, 2 invalid input). Report-only readings never change the exit code.
- **Fixture tenant**: the isolated fixture corpus `eval/fixtures/cap-corpus/` (invented documents in neutral wording) and its golden file `eval/fixtures/cap/golden.jsonl`. The record of the proof is `eval/reports/phase-09/proof.md`.

### Limits

- Keys are kept at section granularity; finer unit locators are not built.
- Superseded versions keep no vectors, so a past version is reached by the lexical and deterministic legs only.
- Past versions and document keys: a superseded version without a document key has no unit keys. The attribute import reaches current versions only, so a superseded version stored before its document key was imported is counted `without document key` by the rebuild, and a reference to it under the as-of key resolves nothing and changes nothing. Writing keys for superseded versions is not built.
- The ingest-impact dialog does not count documents without keys, and an import-set origin shows no badge in the versions panel.
- Weaviate and Qdrant serve neither reference keys nor as-of dates (pgvector answers, degraded); voice gets no leg, no expansion and no as-of date.
- Patterns, aliases and keys are tenant data: this guide holds placeholders only and no domain example.

## Data flow

[docs/vendor-data-flow.md](docs/vendor-data-flow.md) lists, per vendor and host, which content can leave the deployment, the switch that enables it, whether it is opt-in, the multi-tenant rule and the vendor's retention and training terms. It is generated from `config/rag/vendor-data-flow.json`.

Multi-tenant notes:

- `lexical_text` and vectors are content-equivalent to the chunk text: tokenised text is readable, and embeddings are partly invertible. Both go to Weaviate and Qdrant only when that target is enabled; with every target disabled nothing leaves Supabase for a vector store.
- Third-party scorers and guards that see chunk text (Vectara, Lakera) run in multi-tenant mode only after their acknowledgement switch is set, once the retention terms are recorded.
- Logs, traces and reports carry ids, hashes and counts, never document text, keys or tenant names.
