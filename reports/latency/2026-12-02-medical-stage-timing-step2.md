# Medical site: per-stage latency, Step 2 (owner typed 「开始测医疗站耗时」 in the executor session, 2026-12-02)

## A. Site eval route: BLOCKED, 0 requests answered
- 2 requests to myrag-medical-eval.vercel.app/api/internal/rag/run (x-vercel-id iad1::dub1): both 401 Unauthorized, one with a
  placeholder x-rag-eval-secret header, one without. RAG_EVAL_SECRET on rag-med was updated 2026-11-30; this session's network
  secret for that host does not match it (or is not injected into x-rag-eval-secret). No key was read or requested.
  Cost $0 (rejected before retrieval). No env, deploy or DB change.
- To unblock: the owner updates the session network secret for host myrag-medical-eval.vercel.app, header x-rag-eval-secret,
  to the current RAG_EVAL_SECRET (environment settings), then A runs as planned (~$1).

## B. Model TTFT, direct to OpenRouter (anthropic/claude-sonnet-4.5, the site's default chat model)
- 30 streamed calls from this container (not dub1), max_tokens 400, Italian medical-style synthetic context, 10 per prompt size.
  All 200, provider Amazon Bedrock. Cost $0.607. Rows: 2026-12-02-medical-ttft-rows.json (numbers only).

| prompt tokens (actual) | answer tokens | TTFT p50 / p95 ms | full answer p50 / p95 ms | streaming after first token p50 / p95 ms |
| --- | --- | --- | --- | --- |
| ~1.4k | ~119 | 1052 / 1221 | 2454 / 3001 | 1376 / 1826 |
| ~5.6k | ~127 | 1312 / 1630 | 2734 / 3213 | 1443 / 1848 |
| ~11.2k | ~165 | 1466 / 2244 | 3064 / 4670 | 1338 / 3135 |

Streaming rate is about 85-90 tokens/s, so a 500-token answer takes about 6 s after the first token.

## Combined picture (B4 2026-11-28 retrieval on this site + B above); estimate, not one measured request

| step (RagTrace stage) | p50 ms | p95 ms | budget (latency-budgets.json, chat) | source |
| --- | --- | --- | --- | --- |
| request handling / auth / classification | ~260 | ~300 | n/a | B4 request minus retrieval (includes client network) |
| query layer (condense, expand, translate...) | not run | not run | group 600 / 1200 | off on this site |
| embed | 286.5 | 317 | 200 | B4 (over budget) |
| search (vector RPC) | 55 | 71 | 400 | B4 |
| source_recheck | 19 | 29 | 150 | B4; now off on the site |
| rerank | not run | not run | 600 | RAG_RERANKER unset (none) |
| refusal / assemble | ~0-1 | ~1 | 1 / 100 | B4 |
| injection_check | not run | not run | 400 | off |
| retrieval total | 356 | 450 | 1000 / 2000 | B4 |
| LLM TTFT (~5.6k prompt) | 1312 | 1630 | pre_generation p95 2000 (before LLM) | B |
| LLM full answer (short ~130 tokens) | 2734 | 3213 | none | B |
| citations / groundedness (after answer) | not run | not run | report-only | off |
| persistence | not measured | | | needs signed-in chat |

Estimated time to first visible token ~1.9 s p50 (~260 + 356 + 1312), ~2.4 s p95. With a ~130-token answer the full reply ends
at ~3.3 s p50; with a 500-token answer ~7-8 s. LLM generation is about 75-80% of the total.

Slowest three: 1) LLM generation (streaming tokens), 2) LLM TTFT, 3) query embedding (only stage over its budget, 286 vs 200).

## Caveats
- Retrieval numbers are from 2026-11-28 (commit bf3eae95, recheck on); the site now runs ed1a6d7d with recheck off.
- B ran from this container to OpenRouter, not from dub1; region and network differ. The site adds the OpenRouter hop from dub1.
- Context size of real medical turns is unknown (A blocked); the 5.6k row is the assumed middle case.
- Answers in B were short (max 400, model chose ~100-230); real medical answers are likely longer.
- Hobby plan: runtime logs keep 1 hour; no historical per-request data.
