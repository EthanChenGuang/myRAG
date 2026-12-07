# Medical database: performance scaling playbook

Written 2026-12-07 by the owner desk. It applies to every site; the numbers are from medical (`myrag-medical`, `fsgaeysipkukqoocgzbx`).

## Baseline today (after the purge, on Small)

- About 50k chunk rows (all `legacy`), 1.1k documents in the main tenant.
- HNSW index 293 MB, about 5.9 KB per vector row (`vector(1536)`, m=64). The lexical GIN index is 22 MB.
- Hybrid search (dense 75 + lexical 75, ts_rank_cd): warm 0.1–0.4 s, cold 1–5 s on Small; a steady 0.3–0.5 s on Medium. Voyage rerank-3: 0.3–0.4 s. BM25: 1.6–2.6 s (not enabled).
- Rule of thumb: plan RAM ≥ 2.5 × the HNSW size (the index plus the hot heap and TOAST pages). HNSW ≈ 6 KB × chunk rows.

## By data size

| Chunk rows (all tenants, all profiles) | HNSW (est.) | Compute (Supabase) | Changes to make | Expected gain |
|---|---|---|---|---|
| ≤ 100k (today ~50k) | ≤ 0.6 GB | Small (2 GB, ~$15/mo) | Keep as is. Purge comparison/variant profiles after every experiment. Ship the coverage-scan fix (a116a52b). Check weekly: cache hit, pg_stat_statements top 10. | Search p95 < 1 s warm |
| 100k – 300k | 0.6 – 1.8 GB | Medium (4 GB, ~$60/mo) | Turn on `rag.lexical_gather_limit` (1043) and, if BM25 is used, `rag.bm25_first_pass_limit` (1036), after an eval gate. Extend the Italian lexical stopwords / add a common-term df cutoff. P1: 14 s function timeout on the search RPCs. Schedule lexstats compact (`supabase/optional/lexical-stats-schedule.sql`). | Lexical leg bounded and steady (~0.3 s); no runaway queries |
| 300k – 1M | 1.8 – 6 GB | Large (8 GB, dedicated CPU, ~$111/mo); XL (16 GB) near 1M | `halfvec(1536)` for the embedding and HNSW (halves the index; needs a migration, re-index and eval). HNSW iterative scan (`RAG_HNSW_ITERATIVE_SCAN=relaxed_order`) so filtered searches are not short. A partial or btree_gin keyword index on the served profile (never naming `is_current`/`status`). The paged lexstats rebuild is required above about 400k chunks per tenant (AGENTS.md, 1042). `pg_prewarm` after restarts. | HNSW stays in RAM; p95 about 1 s; 30–50% less memory with halfvec |
| 1M – 5M | 6 – 30 GB (3 – 15 GB halfvec) | XL / 2XL (16–32 GB) | An external vector backend (Qdrant or Weaviate through the vector sync outbox, `RAG_RETRIEVAL_BACKEND`, `RAG_PIPELINE=v2`; pgvector stays the fallback). A `rum` index for in-index lexical ranking. Consider a smaller embedding (1024 dims, e.g. a BGE-M3 profile, via the EMB-05 gate). Semantic cache (`RAG_SEMANTIC_CACHE=pgvector`) for repeated questions. Read replica for the admin/reporting queries. | Vector search off the main DB; DB CPU and IO for transactional work only |
| > 5M | > 30 GB | 4XL+ or a split | A dedicated vector store per large tenant. Partition `document_chunks` by tenant (a design change). Archive superseded versions out of the hot table. Batch re-embedding jobs at night. | Linear growth per tenant instead of one shared index |

## Always worth doing (any size)

1. After every chunking or embedding experiment, retire and purge the losing profiles (migration 1027 route), then REINDEX. Variant rows were 82% of medical's rows.
2. Monitor weekly (read-only):
   - heap cache hit for `document_chunks` (target > 0.95);
   - pg_stat_statements top 10 by total time;
   - the dashboard's CPU IOwait and disk throughput against the instance's baseline (Small 174 Mbps, Medium 347 Mbps).
3. Keep heavy admin scans bounded: the `rag_chunking_coverage()` function timeout is 5 s; other admin routes only on demand.
4. A REINDEX through the Management API is capped at 2 min. Use the non-concurrent REINDEX with `SET statement_timeout` at low traffic, or the SQL editor. VACUUM cannot run through the API; autovacuum handles it.
5. Before any compute downgrade, re-measure warm and cold hybrid search. Expect 1–5 s cold right after a restart.
6. Watch the `embedding` TOAST size (6 KB/row stored external). It dominates disk and cold reads.

## Prompt for the next performance review (paste into a new session)

```text
You are the owner desk for myRAG. Task: a performance review of the Supabase database of site <general|medical|legal|finance>
(project ref from .claude/rules/supabase-access.md; medical = fsgaeysipkukqoocgzbx).
Read first: .claude/rules/supabase-access.md, .planning/handoffs/2026-12-07-owner-desk-admin-and-medical-db.md,
.planning/handoffs/medical-performance-scaling-playbook.md, AGENTS.md sections "Chunking profile retire and purge",
"True BM25 lexical scoring (Phase 4.4)" and "Retrieval tuning (Phase 4.2)".
Rules: read-only first (Management API with "read_only": true; for service-role functions use BEGIN ... ROLLBACK or
SET TRANSACTION READ ONLY). Never read or use SUPABASE_SERVICE_ROLE_KEY. No write, compute change, env change or deploy
without the owner's own words in this session. Report to the owner in brief Chinese, with numbers.
Steps:
1. Size: chunk rows per tenant/profile/status, HNSW and GIN sizes, heap/TOAST sizes, compute size (billing/addons).
2. Health: pg_stat_statements top 10 (calls, mean, max, total), heap and index cache hit, pg_stat_activity long queries,
   n_dead_tup and last autovacuum, invalid indexes, rag.* settings, function timeouts on the search RPCs.
3. Speed: EXPLAIN ANALYZE (in BEGIN/ROLLBACK) of hybrid_search_chunks for 5 different real-language queries, dense 75 + lexical 75,
   twice each (cold, warm); optionally rag_bm25_search_chunks; Voyage rerank with synthetic text (40 and 150 docs).
4. Compare with the playbook's table: which tier the site is in now, and which changes from the table and the "always" list apply.
5. Give the owner a table: change, expected gain, cost per month, risk/rollback, needs eval gate yes/no. Recommend an order.
6. After the owner approves, apply one change at a time, re-measure, update the handoff doc and push it on a branch.
```
