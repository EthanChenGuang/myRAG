---
status: resolved
trigger: "rag-med preview 2026-12-04: long 'Thinking' before the answer; Q4 timing RAG 2075 ms | AI 14088 ms | Other 42 ms, total 16205 ms; search 1.1-4.7 s over five requests"
found_by: owner on iPhone; Vercel runtime logs (Hobby, 1 h) read 2026-12-04 09:24-09:35Z
base: main fdad302c
branch: fix/rag-med-citations-latency
related: rag-med-chat-latency.md (2026-12-03), voice-search-latency-dub1.md
fix_applied: true (code-level speed-ups and measurement; the large items are owner decisions, listed under Deferred)
---

# Debug: time before the first token on rag-med chat

## Timeline of Q4 (request 2m2n6-1796375959055, from log timestamps)

| step | at (Z) | span |
|---|---|---|
| module loaded (cold instance), handler entered | 09:19:26.472 / .479 | |
| `[RAG MODE]` log (session, owner repair, tenant scope, access scope done) | 09:19:29.669 | **3 190 ms** |
| retrieval (embed 467, search 1 143, rest incl. assemble) | | 2 075 ms |
| model call started (`[AI TIMING] Starting`) | 09:19:31.795 | 5 316 ms after entry |
| stream finished | ~09:19:45.88 | AI 14 088 ms (first token not measured then) |

The route's own breakdown hid the first span: `requestStartTime` is taken after scope resolution, so "Other: 42 ms" meant only prompt
building. Q1 (09:10:00.506 → model start 09:10:03.142, RAG 2 198 ms) shows the warm case: ~440 ms before retrieval.

## Where the time goes before the first token
1. **Cold start + serial auth round trips, 0.4 s warm / 3.2 s cold.** `repairOwnerMembership` → `resolveTenantScope` → `resolveAccessScope`, each
   after `auth.getUser()`; on a cold instance this includes module init and the first TLS connections to Supabase (eu-west-1) from dub1.
   Order is required (the repair must land before the membership check), so not reordered.
2. **Retrieval, ~2.1 s.** Dense-only pgvector: one `hybrid_search_chunks` RPC, so the 1.1–4.7 s search time is spent inside the database
   (`hnsw.ef_search` = 100 for ≈ 50 candidates). rag-med-chat-latency.md measured the cause: Micro compute (1 GB RAM) with a 2.2 GB HNSW
   index, so searches wait on disk. Embed 0.4–0.6 s (OpenAI round trip), assemble 0.26–0.29 s.
3. **Prompt building, ~40 ms.** Not a cost. The model stream already starts right after retrieval.
4. **Model TTFT.** Not logged before this fix. The 2026-12-03 probe measured sonnet-4.5 at ≈ 1.4 s first token on a ≈ 12k-token prompt.
   The prompt carries 9 system messages, three of them (Gmail, Gmail attachments, Drive upload; ≈ 6.5k characters, ≈ 1.6k tokens)
   for MCP tools that were not offered (cut deferred, see below).
5. **After the first token**, the 14 s AI time is mostly the length of the answer (long structured answer); the client renders it token
   by token since 74e4a752.

Estimated Q4 first token ≈ 5.3 s + ≈ 1.4 s ≈ 6.7 s after the request reached the function (cold), ≈ 4 s warm.

## Changes on this branch (no RAG_* default changed, no new switch)
- **TTFT measurement:** `src/lib/chat/first-token-timer.ts`, wired around both answer streams. One line per answer:
  `[Chat Timing] first_token {"traceId","model","path","scopeMs","requestToFirstTokenMs","modelToFirstTokenMs","retrievalMs","preModelMs"}`,
  numbers and ids only. Tests: `tests/chat/first-token-timer.test.ts`; route test asserts the line exists with numeric fields.
- **Log spam and prompt text out of production logs:** `API ROUTE: Message N`, `System message N`, `[PARAM DEBUG] Messages being sent`,
  `[AI STEP DEBUG] Text response`, `[RAG SYSTEM DEBUG]` previews and the `[DEBUG]` prompt/context previews now run only with
  `NODE_ENV=development` (`src/lib/chat/debug-log.ts`); production keeps counts (`Answer chars`, `[RAG SYSTEM] Context: {chars, systemPromptChars}`).
  On Q4 these were most of the ~750 log entries of the request. The OpenRouter key prefix is no longer logged or returned. RED test
  "logs no prompt, history or answer text outside development".

## Deferred (owner decisions, with expected gain)
| item | expected gain | why deferred |
|---|---|---|
| Supabase compute Micro → Medium (4 GB) or Large (8 GB) for the medical DB | search 1.1–4.7 s → ~0.1–0.3 s once the 2.2 GB index is cached; removes cold-search spikes (14.7 s seen 12-03) | cost (≈ $60 / $110 a month), restart |
| halfvec index or drop vectors of non-current chunks (22 %) | index 2.2 → ~1.1 GB; search mostly in memory on current compute | migration + eval; D-58 check |
| lower `hnsw.ef_search` below 100 | some search time on a disk-bound index | recall change, needs the eval gate |
| keep-warm ping or Vercel Fluid compute / min instances for rag-med | removes the ≈ 2.8 s cold-start part of the pre-retrieval span | ops / plan cost |
| stream a status part before retrieval (open the UI stream first) | perceived wait ≈ 0 | route restructuring, strict refusal path must stay identical; UI pipeline |
| faster default model (Haiku 5.5) or `RAG_MODEL_ROUTING=auto` | TTFT ≈ −0.5–1 s, AI time roughly halved | quality trade-off |
| send the Gmail, Gmail-attachment and Drive-upload system messages only when MCP tools are offered | ≈ 1.6k fewer prompt tokens per knowledge-base turn (≈ 6.5k chars, 9 → 6 system messages); ≈ 0.1–0.3 s TTFT | implemented and reverted on this branch (c1f09812, reverted 24204696): it changes the committed chat characterization baselines (`tests/rag/characterize-chat*.test.ts`, `characterize-defaults.test.ts`), which the CI legacy smoke tiers require to match exactly; needs an owner-approved baseline refresh |
| drop the CTA / tool-priority / tool-summary system messages on knowledge-base turns | ≈ 0.9k more tokens; shorter answers | changes answer style; needs eval |
| run embed in parallel with scope resolution | ≈ 0.4–0.6 s | the query embed would run before tenant verification; needs a security review |

## Gates run
See the final report on the branch (tsc, typecheck:new, vitest on 66 chat/citation test files plus new ones (5 characterization failures came from the system-message cut, which was reverted; the 3 files then pass), check-rag-boundary,
check-config, check-language-literals, check-settings-classification). No SQL touched, so no DB tests.
