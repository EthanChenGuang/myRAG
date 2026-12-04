# HANDOFF — rag-med chat latency (paused 2026-12-03 ~23:20Z, account handover)

- Branch `fix/rag-med-chat-latency`; code fix merged to main as PR #180 (merge 20c6b1f8, from 74e4a752). Docs-only commits on this branch after that are not on main yet (orchestrator takes them in a docs train).
- Details and evidence: `.planning/debug/rag-med-chat-latency.md`.

## Done
- Diagnosis: silence = retrieval (0.7–2 s warm, 14.7 s cold pgvector search) + Opus 5.5 first token ≈ 4 s; "whole answer at once" = browser re-rendering every message per token (server and citation chain stream fine; test `tests/rag/citations/citation-stream-incremental.test.ts`).
- Fix: `src/lib/chat/stream-commit-scheduler.ts` + `src/app/page.tsx` (first token at once, then ≤1 commit / 50 ms, flush at end).
- Production deploy (owner approved 「马上部署」): rag-med `dpl_DAdXmej3Bq93j7TW5iKf6JSGLP7g` from `deploy/rag-med-stream-fix` d0ae5430 (= ed1a6d7d + fix only). Rollback target: `dpl_kXLuZhK8BVyDX3EraEuweyt3GGcP`. Orchestrator plans a combined preview from main (this fix + citation chip + iOS send).
- DB (read-only, Supabase project myrag-medical `fsgaeysipkukqoocgzbx`): compute Micro (1 GB RAM, shared_buffers 256 MB); `document_chunks` 461k rows, HNSW vector(1536) m=64 index 2.2 GB (> RAM); 101k non-current chunks still embedded. Two ad-hoc heavy EXPLAIN ANALYZE probes ran (35–40 s each); orchestrator asked: no more heavy queries on that DB.
- Spend: ≈ $0.21 OpenRouter probes.

## Owner decisions open
1. Supabase compute upgrade for myrag-medical: Medium (4 GB, ≈ $60/mo) or Large (8 GB, ≈ $110/mo). Paid; owner action in Supabase dashboard.
2. Whether to build the client-only waiting text 「正在查找资料并撰写回答…」 (zh/en/it, replaces the thinking dots; UI pipeline applies). Not started.
3. Default model for Medical Team 1 (Opus 5.5 vs Sonnet 5.5): run an eval comparison first.
4. Owner to verify on phone: long question in a chat with several answers; text should grow smoothly.

## Next step
Wait for the owner's answer on decision 2; if yes, `/gsd-quick` the waiting text in `src/components/ui/chat-message.tsx` ThinkingIndicator area (avoid files of the iOS composer and citation chip sessions).

## Secrets (names only)
None new. Used via proxy: OpenRouter (openrouter.ai), Supabase Management API (api.supabase.com). App env names involved: `RAG_CITATIONS` (on in rag-med production), `OPENROUTER_API_KEY`.
