---
quick_id: 261128-woi
slug: voice-keyword-fallback-speed
mode: quick (run inline by the orchestrated session; no planner/executor subagents)
branch: quick/voice-keyword-fallback-speed (from main bf3eae95, debug record 4fb88250 merged --no-ff)
---

# Quick 261128-woi: legacy voice keyword fallback speed

Source: `.planning/debug/voice-search-latency-dub1.md` (F2, F3) and the owner decision of 2026-11-28 (EVAL confirmed: B1 fallback p50 1163 ms; B2 without it search 33 ms).

1. F2 (code): `src/lib/rag/voice/keyword-fallback.ts` reads through one RPC keyed on the tenant key; same candidates, order, caps; SQL stops at the stage timeout. Parity tests on PGlite against a frozen copy of the old module.
2. F3 (migration 1016, common file): GIN trigram indexes on `metadata->>'name'` and `metadata->>'image_context'`; the RPC and its deadline guard; service_role only.
3. Observability: `candidates_in` / `candidates_out` in the keyword stage's counts (`stage_counts`).
4. Gates: npm ci, tsc, typecheck:new, voice + keyword tests, touched rag-db tests, check-rag-boundary, check-config. No budget/threshold/metric change (D-37). No PROD.
