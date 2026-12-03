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
