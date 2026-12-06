---
quick_id: 261206-rcap
slug: retrieval-capacity
date: 2026-12-06
source: owner question via orchestrator (will retrieval get slower as the knowledge base grows?); .planning/debug/medical-lexical-latency.md
---

# Quick task: reproducible retrieval capacity test

## Tasks
1. `scripts/rag/capacity-test.mts`: build a local database the way tests/rag-db does (PGlite with pgvector, multi-tenant setup
   file plus every migration), fill it with synthetic chunks shaped like the medical table (live legacy rows, variant rows of six
   inactive chunking profiles, stale failed rows, a second tenant; deterministic seed; 1536-dim vectors; invented syllables only),
   build indexes, VACUUM ANALYZE, enable lexical statistics.
2. Measure p50/p95 over a fixed question set (8 short, 8 long, common-word heavy) for the dense leg (iterative scan off and
   relaxed_order), the lexical leg (ts_rank_cd), the BM25 leg and the whole hybrid call; EXPLAIN (ANALYZE, BUFFERS) of the inner
   statements for one long question per size (auto_explain, nested statements).
3. Report against eval/config/latency-budgets.json with growth ratios and ranked mitigations (proposals only).

## Limits
- Local only, $0, no live database, no paid call. No function, default, threshold or migration changes.
- No pgvector 0.8 for the container's native Postgres 16 (apt ships 0.6; building from source was refused by the session's
  permission check), so PGlite is the engine: single-process WASM, no parallel workers, 128 MB shared_buffers, all in memory.
  Sizes are scaled to fit 15 GB of RAM; the report states which sizes ran.
