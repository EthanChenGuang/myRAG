# Medical site: per-stage latency, Step 1 (read-only, $0)

Date 2026-12-02. Owner request: time each step of the medical site, from question to answer.

## Target
- Vercel project `rag-med` (prj_IT8cHCr5fWy1BpxF0eHUlaUFAxL1), production dpl_8bnnCprGk3XpKZhrG1JwA2w3qLVs, main ed1a6d7d.
  Domains: rag-med.laoxiang.app, myrag-medical-eval.vercel.app. Function region dub1 (earlier probes); Hobby plan.
- Supabase fsgaeysipkukqoocgzbx (medical). PROD not touched.

## Current RAG settings (env names and plain values; no secret read)
- RAG_PIPELINE=v2; RAG_SUPPORTED_LANGUAGES=it, RAG_PRIMARY_LANGUAGE=it; multi-tenant; NEXT_PUBLIC_AUTH_ENABLED=true (login required).
- Not set, so code defaults (off): RAG_RERANKER (none), RAG_LEXICAL_SEARCH, RAG_QUERY_LAYER, RAG_SEMANTIC_CACHE, RAG_CITATIONS,
  RAG_CLAUDE_CITATIONS, RAG_GROUNDEDNESS, RAG_RETRIEVAL_LOG, RAG_PROMPT_BUDGET, RAG_MONITOR.
- Explicitly off: RAG_CONTEXT_TAGGING=false, RAG_INJECTION_CHECK=off, RAG_SOURCE_RECHECK=false, RAG_QUERY_TRANSLATE=false,
  RAG_DISABLED_STAGES empty.
- Embeddings: text-embedding-3-small via OpenRouter (RAG_OPENAI_EMBEDDINGS_VIA=openrouter, OPENAI_BASE_URL openrouter).
- Chat model: NEXT_PUBLIC_OPENROUTER_MODELS not set -> env.ts default anthropic/claude-sonnet-4.5 (also the eval fallback).
- RAG_EVAL_ENDPOINT_ENABLED=true (set for plan 08.1-04), RAG_EVAL_ALLOWED_SCOPES = medical org + empty isolation org.

## Existing timing evidence
- Vercel runtime logs: Hobby keeps 1 hour; the last 50 min have 0 log records (no traffic). Nothing older is retrievable.
- rag_retrieval_log: switch off, so no rows. The Supabase connector refused SQL on this project today (permission), so DB
  counts were not re-read.
- 2026-11-28 EVAL probe B4 (v2, recheck on, eval route, 5 Italian questions, n=30, retrieval only, no answer):
  chat embed 286.5/317, search 55/70.6, source_recheck 19/29, retrieval total 356/449.7, request 619/754 ms (p50/p95).
  12/30 refused below the 0.65 similarity floor.
- Gap: no evidence for LLM generation, TTFT, persistence or the full chat request. Not enough to answer the owner at $0.

## Measurement limits found in the code
- Eval route (`/api/internal/rag/run`, include_answer) does not stream: `markFirstTextDelta` runs after the full answer
  (route.ts:1246), so its `ttft_ms` = full generation end, not first token. It returns stage_latency_ms per stage and
  pre_generation_ms. It persists no chat.
- True TTFT needs a streaming path. `/api/chat` requires a signed-in session (login on); this desk holds none.

## Proposal (Step 2, needs the owner's start phrase in the executor session)
A. 30 Italian general-medicine questions (synthetic, no customer data) + 3 warm-ups, sent once each to the eval route on
   myrag-medical-eval.vercel.app with include_answer=true, medical org scope, current settings unchanged. Read per-stage
   stage_latency_ms, pre_generation_ms, generation time, and client-side request total.
B. True TTFT: for the same 30 questions, stream the same model (anthropic/claude-sonnet-4.5) on OpenRouter with a prompt of the
   same size as the assembled one (system prompt + context returned by A), measure first-token and full times from here.
   This runs from this container, not dub1; reported as a model-side estimate.
Cost (Sonnet 4.5, $3/M in, $15/M out; ~7k in, ~400 out per answered question): A about $1.0, B about $0.9; total about $2,
under $3. Refused questions cost only the embedding. No env change, no deploy, no DB write; no chat rows persisted.
Not measured (off on this site, would show as "not run"): query layer, rerank, injection check, citations, groundedness,
semantic cache. Auth/session and chat persistence of /api/chat are not measurable without a test account.
