# Vendor data flow

<!-- Generated from config/rag/vendor-data-flow.json by scripts/rag/gen-vendor-doc.mjs. Do not edit; run `node scripts/rag/gen-vendor-doc.mjs`. -->

Generated from config/rag/vendor-data-flow.json (ADM-04, D-20). Each row is one external host and the content that can reach it. Content kinds: query, chunk_text, answer, vectors, lexical_text (tokenised text, readable), file_bytes, traces. Vectors are listed as content because embeddings are partly invertible. A switch of "-" means the vendor has no single enabling variable (see the vendor name). Retention and training read to_verify until the live check confirms the vendor terms.

| Vendor | Name | Host | Content | Switch | Opt-in | Multi-tenant | Retention | Training |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `anthropic` | Anthropic (direct Claude Citations answer path) | `api.anthropic.com` | `query`, `chunk_text`, `answer` | `RAG_CLAUDE_CITATIONS` | yes | allowed | to_verify | to_verify |
| `cohere` | Cohere rerank (RAG_RERANKER=cohere, or auto with COHERE_API_KEY set), from the app or the sidecar (RAG_RETRIEVAL_RUNTIME=python) | `api.cohere.com` | `query`, `chunk_text` | `RAG_RERANKER` | yes | allowed | to_verify | to_verify |
| `deepinfra` | DeepInfra hosted BGE-M3 embeddings (profile bge-m3-1024, RAG_BGE_M3_SERVING=hosted) | `api.deepinfra.com` | `query`, `chunk_text` | `RAG_BGE_M3_SERVING` | yes | allowed | to_verify | to_verify |
| `exa` | Exa web search (per-request webSearch toggle, needs EXA_API_KEY) | `api.exa.ai` | `query` | - | yes | allowed | to_verify | to_verify |
| `ft_endpoint` | Operator fine-tuned embedding endpoint (RAG_FT_SLOT_A/B_BASE_URL; host set by the operator) | `ft-endpoint.operator.invalid` | `query`, `chunk_text` | `RAG_FINETUNE` | yes | allowed | to_verify | to_verify |
| `judge` | Eval LLM judge (eval harness: OpenRouter judge models; OpenAI metric embeddings with RAG_EVAL_OPENAI_VIA=openai) | `openrouter.ai` | `query`, `chunk_text`, `answer` | - | yes | allowed | via openrouter.ai, as OpenRouter: prompt logging off unless opted in; request metadata kept; upstream provider policies apply (OpenRouter logging guide, checked 2026-12-20); via api.openai.com (RAG_EVAL_OPENAI_VIA=openai), as OpenAI: API data kept up to 30 days for abuse monitoring; zero data retention by approval (OpenAI API data controls, checked 2026-12-20) | via openrouter.ai, as OpenRouter: OpenRouter does not train; upstream providers vary, filtered with data_collection deny (OpenRouter logging guide, checked 2026-12-20); via api.openai.com (RAG_EVAL_OPENAI_VIA=openai), as OpenAI: not used for training unless the organization opts in (OpenAI API data controls, checked 2026-12-20) |
| `judge` | Eval LLM judge (eval harness: OpenRouter judge models; OpenAI metric embeddings with RAG_EVAL_OPENAI_VIA=openai) | `api.openai.com` | `query`, `chunk_text`, `answer` | - | yes | allowed | via openrouter.ai, as OpenRouter: prompt logging off unless opted in; request metadata kept; upstream provider policies apply (OpenRouter logging guide, checked 2026-12-20); via api.openai.com (RAG_EVAL_OPENAI_VIA=openai), as OpenAI: API data kept up to 30 days for abuse monitoring; zero data retention by approval (OpenAI API data controls, checked 2026-12-20) | via openrouter.ai, as OpenRouter: OpenRouter does not train; upstream providers vary, filtered with data_collection deny (OpenRouter logging guide, checked 2026-12-20); via api.openai.com (RAG_EVAL_OPENAI_VIA=openai), as OpenAI: not used for training unless the organization opts in (OpenAI API data controls, checked 2026-12-20) |
| `judge_embeddings_openrouter` | Eval judge metric embeddings via OpenRouter (RAG_EVAL_OPENAI_VIA=openrouter; CI picks it when the OpenAI secret is missing) | `openrouter.ai` | `query`, `chunk_text`, `answer` | - | yes | allowed | to_verify | to_verify |
| `lakera` | Lakera Guard prompt-injection check on retrieved chunks | `api.lakera.ai` | `chunk_text` | `RAG_INJECTION_LAKERA` | yes | requires `RAG_INJECTION_LAKERA_MULTI_TENANT_ACK`=true | to_verify | to_verify |
| `langfuse` | Langfuse tracing (masked query and answer text only with LANGFUSE_CAPTURE_CONTENT=true) | `cloud.langfuse.com` | `traces` | `LANGFUSE_ENABLED` | yes | allowed | no default deletion; retention configurable on Pro and Enterprise, minimum 3 days (Langfuse data retention docs, checked 2026-12-20) | not used to train or fine-tune models (Langfuse privacy FAQ, checked 2026-12-20) |
| `llamacloud` | LlamaCloud LlamaParse document parsing | `api.cloud.llamaindex.ai` | `file_bytes` | `RAG_PARSER_ALLOW_CLOUD` | no | allowed | uploaded files cached 48 hours then deleted; do_not_cache option (LlamaParse FAQ, checked 2026-12-20) | not used for training (LlamaParse FAQ, checked 2026-12-20) |
| `openai` | OpenAI embeddings, image captioning and transcription | `api.openai.com` | `query`, `chunk_text`, `file_bytes` | `RAG_OPENAI_EMBEDDINGS_VIA` | no | allowed | API data kept up to 30 days for abuse monitoring; zero data retention by approval (OpenAI API data controls, checked 2026-12-20) | not used for training unless the organization opts in (OpenAI API data controls, checked 2026-12-20) |
| `openrouter` | OpenRouter chat generation, query layer and LLM judge models | `openrouter.ai` | `query`, `chunk_text`, `answer` | - | no | allowed | prompt logging off unless opted in; request metadata kept; upstream provider policies apply (OpenRouter logging guide, checked 2026-12-20) | OpenRouter does not train; upstream providers vary, filtered with data_collection deny (OpenRouter logging guide, checked 2026-12-20) |
| `openrouter_embeddings` | OpenRouter-routed BGE-M3 embeddings pinned to DeepInfra (bge-m3-1024, RAG_BGE_M3_VIA=openrouter) | `openrouter.ai` | `query`, `chunk_text` | `RAG_BGE_M3_VIA` | yes | allowed | to_verify | to_verify |
| `openrouter_semantic_detector` | OpenRouter semantic detector, openai/gpt-4.1-mini pinned to OpenAI, for indirect requests in chunk text (RAG_INJECTION_SEMANTIC) | `openrouter.ai` | `chunk_text` | `RAG_INJECTION_SEMANTIC` | yes | requires `RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK`=true | to_verify | to_verify |
| `prompt_guard` | Hugging Face Hub (Prompt Guard weights at image build; nothing uploaded, scoring runs in the sidecar) | `huggingface.co` | `chunk_text` | `RAG_INJECTION_PROMPT_GUARD` | yes | allowed | to_verify | to_verify |
| `qdrant` | Qdrant external retrieval backend (cluster host from QDRANT_URL) | `cloud.qdrant.io` | `vectors`, `lexical_text` | `RAG_RETRIEVAL_BACKEND` | yes | allowed | to_verify | to_verify |
| `vectara` | Vectara HHEM groundedness scoring, called from the sidecar | `api.vectara.io` | `chunk_text`, `answer` | `RAG_GROUNDEDNESS_VECTARA_OPT_IN` | yes | requires `RAG_GROUNDEDNESS_VECTARA_MULTI_TENANT_ACK`=true | to_verify | to_verify |
| `voyage` | Voyage rerank and embedding profiles; rerank from the app or the sidecar (RAG_RETRIEVAL_RUNTIME=python) | `api.voyageai.com` | `query`, `chunk_text` | `RAG_RERANKER` | yes | allowed | since the opt-out (2026-12-22): inputs processed and discarded, zero-day retention on Voyage-hosted endpoints; operational metadata (org id, timestamp, model, usage, latency, errors) kept for billing and security; content sent before the opt-out may stay under the training licence unless deletion is requested, no request made (Voyage FAQ, checked 2026-12-22) | opted out 2026-12-22 per the owner; content sent before the opt-out may remain under the training licence (Voyage FAQ, checked 2026-12-22) |
| `weaviate` | Weaviate external retrieval backend (cluster host from WEAVIATE_URL) | `weaviate.cloud` | `vectors`, `lexical_text` | `RAG_RETRIEVAL_BACKEND` | yes | allowed | to_verify | to_verify |

## Manifest providers

- `anthropic`: `anthropic`
- `cohere`: `cohere`
- `deepinfra`: `deepinfra`
- `exa`: none (no managed url or secret variable)
- `ft_endpoint`: `ft_endpoint`
- `judge`: none (no managed url or secret variable)
- `judge_embeddings_openrouter`: none (no managed url or secret variable)
- `lakera`: `lakera`
- `langfuse`: `langfuse`
- `llamacloud`: none (no managed url or secret variable)
- `openai`: none (no managed url or secret variable)
- `openrouter`: none (no managed url or secret variable)
- `openrouter_embeddings`: none (no managed url or secret variable)
- `openrouter_semantic_detector`: none (no managed url or secret variable)
- `prompt_guard`: none (no managed url or secret variable)
- `qdrant`: `qdrant`
- `vectara`: none (no managed url or secret variable)
- `voyage`: `voyage`
- `weaviate`: `weaviate`

## Open items

Fields still marked to_verify (operator action: confirm against the vendor terms during the live check):

- `anthropic`: retention, training
- `cohere`: retention, training
- `deepinfra`: retention, training
- `exa`: retention, training
- `ft_endpoint`: retention, training
- `judge_embeddings_openrouter`: retention, training
- `lakera`: retention, training
- `openrouter_embeddings`: retention, training
- `openrouter_semantic_detector`: retention, training
- `prompt_guard`: retention, training
- `qdrant`: retention, training
- `vectara`: retention, training
- `weaviate`: retention, training
