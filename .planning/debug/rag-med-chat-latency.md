# Debug: rag-med chat latency (2026-12-03)

Branch `fix/rag-med-chat-latency` from origin/main 223326e0. Owner complaint: 5–10 s with nothing on screen, then the whole answer at once.

## Evidence (read-only, Vercel runtime logs, deployment dpl_kXLuZhK8 / ed1a6d7d; Hobby keeps 1 h, so only 21:09Z onward)

| request | embed | search | assemble | RAG total | AI (stream start → finish) | model |
|---|---|---|---|---|---|---|
| 44w7j 21:57Z (cold instance) | 522 | **14 683** | 372 | 15 754 | 5 016 | sonnet-4.5 |
| 8s9nv 21:59Z | 477 | 1 050 | 304 | 1 967 | 16 110 | opus-5.5 |
| nxqfk 22:02Z | 475 | 729 | 11 | 1 263 | 14 825 | opus-5.5 |

Rerank, query layer and lexical are off; pgvector dense only. Earlier eval (ops/citations-readiness S2): retrieval-stage sum p95 ≈ 9 s, citations off and on alike.

Live probe (direct OpenRouter, prompt of production size ≈ 12k tokens, Italian, 4 calls, ≈ $0.21): opus-5.5 first token 3.7–4.6 s, then ~50 ms chunks (smooth); sonnet-4.5 (Bedrock) first token 1.4 s, chunks in bursts.

## Root causes

(a) Silent seconds = pre-generation (1.3–2 s warm; 15.7 s when pgvector search is cold) + model first token (Opus 5.5 ≈ 4 s on this prompt; prompt carries 9 system messages incl. Gmail/Drive/media-upload/CTA instructions irrelevant to strict RAG). The response headers are only sent after retrieval, so the browser shows only the thinking dots.

(b) Not the citation strategy: `aliasParserTransform` is pass-through (parses on the side, holds nothing back), the empty-reply guard and UI message stream forward each delta, and the client hides only an unfinished `[S…` tail. Server streams token by token (new test `tests/rag/citations/citation-stream-incremental.test.ts`). The browser, however, committed React state on every SSE event (`setMessages` + `setStreamingMessage`), and `displayMessages` rebuilds every message object each render, so each token re-renders every answer's markdown in the conversation. On a long chat or a phone the main thread falls behind and the text appears in one jump at the end. Not proven in a browser (no session available here); strongest remaining cause.

## Fix on this branch (code only, no switch, no env change)

`src/lib/chat/stream-commit-scheduler.ts` + `src/app/page.tsx`: text deltas still update the streaming message object at once, but React commits are coalesced: first token committed immediately, then at most once per 50 ms, flushed when the stream ends. Tests: `tests/chat/stream-commit-scheduler.test.ts`.

## Further fixes (ranked, not done here)

1. pgvector cold search (14.7 s outlier, p95 ~9 s in eval): investigate HNSW cache warmness / Supabase compute size, `RAG_EXACT_SCAN_CUTOFF` for small tenants, keep-warm ping. Expected: removes 3–13 s spikes. Owner/ops.
2. Model: Sonnet/Haiku first token ≈ 1.4 s vs Opus 5.5 ≈ 4 s. Owner choice of default model for the medical workspace. Expected −2.5 s.
3. Stream a status part ("searching documents…", "writing…") before retrieval: open the UI stream first, run retrieval inside `execute`. Perceived wait → 0, risk medium (route is 5 000 lines; strict refusal path must stay identical). UI pipeline needed.
4. Drop MCP/Gmail/Drive/media/CTA system messages when no MCP tool is offered: ≈ 2.5k fewer prompt tokens, −0.3–0.6 s first token, shorter answers. Risk low–medium (prompt change, needs eval).

## Deployed (owner approved 2026-12-03 「马上部署」)

Production rag-med `dpl_DAdXmej3Bq93j7TW5iKf6JSGLP7g` ← branch `deploy/rag-med-stream-fix` (d0ae5430) = live ed1a6d7d + this fix only (cherry-pick; tests/chat + tests/rag/citations 283 pass, tsc clean on that base). No env change. Rollback: promote `dpl_kXLuZhK8BVyDX3EraEuweyt3GGcP`. Main still lacks the fix: land `fix/rag-med-chat-latency` through a PR, or the next main deploy of rag-med drops it.

## Database findings (owner approved 「马上排查」; read-only via Management API, project myrag-medical fsgaeysipkukqoocgzbx)

- Compute **Micro** (1 GB RAM, shared_buffers 256 MB, effective_cache_size 768 MB).
- `document_chunks` 461 245 rows (Medical Team 1: 321 231, 254 315 current), 9.8 GB total; one HNSW index `idx_document_chunks_embedding` vector(1536), m=64 = **2.2 GB**, i.e. twice the machine's RAM. 101 006 non-current chunks still carry embeddings (22 % of the index).
- So a search touches index pages that are not in memory and waits on disk: warm 0.7–1 s, cold 14.7 s.
- Caution: two ad-hoc EXPLAIN ANALYZE probes (subquery vector → seq scan, 35–40 s each, ~3.5 GB read) loaded the DB; not representative of hybrid_search_chunks and not repeated.

Options: compute Medium (4 GB, ≈ $60/month) or Large (8 GB, ≈ $110/month) so the index stays cached (owner action, ~2 min restart); halfvec index (≈ 1.1 GB, needs migration + eval); drop embeddings of non-current chunks (-22 %, check D-58 first).
