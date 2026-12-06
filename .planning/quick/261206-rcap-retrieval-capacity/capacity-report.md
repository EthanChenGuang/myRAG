# Retrieval capacity report (quick 261206-rcap)

Question: will retrieval get slower as the knowledge base grows? **Yes, for every leg that includes lexical search, and roughly
in proportion to the number of live chunks.** The dense leg stays flat on CPU; at scale it is limited by memory (whether the HNSW
index stays in cache), not by search work.

Reproduce (local, $0, no network, no live database):

```bash
node --import tsx scripts/rag/capacity-test.mts run --size lean-1x --live 35000 --variant-ratio 1 --stale-ratio 0.5 --repeats 2
node --import tsx scripts/rag/capacity-test.mts run --size med-0.5x --live 17500 --hnsw-mem 512MB --repeats 2     # medical shape
node --import tsx scripts/rag/capacity-test.mts run --size lexlive-10x --live 350000 --variant-ratio 0 --stale-ratio 0 \
  --other-tenant-ratio 0 --vectors no --repeats 2
node --import tsx scripts/rag/capacity-test.mts report --sizes lean-0.5x,lean-1x,lean-2x
```

## Setup and limits

- Engine: PGlite 0.5.17 (Postgres 18.7 in WASM, pgvector 0.8.7), the engine tests/rag-db uses, loaded with
  `supabase/multi-tenant-setup.sql` and every migration through 1033. The functions measured are today's
  `hybrid_search_chunks` (0936 + 1026) and `rag_bm25_search_chunks` (0938 + 1026), unchanged.
- Why not native Postgres: the container's Postgres 16 has pgvector 0.6 from apt (no `halfvec`, no iterative scan); building
  pgvector 0.8 from source was refused by the session's permission check. An on-disk PGlite data directory was unusably slow
  (10 documents in more than six minutes), so each size is built and measured in memory in one process.
- Consequences: single process, no parallel workers, `shared_buffers` 128 MB (fixed), `work_mem` 7 MB and `random_page_cost`
  1.1 set as on the medical database. Every page is in RAM, so **disk and cold-cache effects are not reproduced**; the dense leg in
  particular looks better here than on a hosted database whose HNSW index exceeds its buffers (medical: 1.7 s cold vs 86 ms warm).
- Calibration: lexical ranking costs about 22-25 µs per matched row here (1x plan: 17,333 rows; 10x plan: 173,236 rows),
  against about 27 µs on the medical database (0.75 s for 27,913 rows). The lexical numbers below are therefore close to
  hosted-database numbers in absolute terms; read the dense numbers as CPU cost only.
- Data: synthetic, deterministic (fixed seed). Three pseudo-languages from invented syllables (60/30/10), 120-239 tokens per
  chunk, 85% of tokens drawn with P(rank) ∝ 1/rank (a Zipf-like head of common words), 15% from a topic band. 1536-dim vectors
  around 256 topic centroids; a variant chunk sits next to its live chunk (as variant copies of the same text do). 30 live chunks
  per document; a second tenant at 30% of the documents.
- Shapes: **lean** = 1 variant and 0.5 stale chunk per live chunk; **medical** = 8.5 variant (six inactive profiles) and 2.2 stale
  per live chunk (the medical table); **live-only** = live chunks only (lexical-only runs, to reach larger sizes in RAM).
- Questions: 16 fixed questions, 8 short (5 tokens) and 8 long (14 tokens), 75% of tokens from the 200 most common words. Pool 75
  (`candidate_pool_size`), BM25 first-pass cap 500 (`bm25CandidateLimit`). Warm p50/p95 over 2 passes after a first-touch pass
  (32 samples per leg), nearest rank; 20x: one pass (16 samples).
- Scale: 1x = 35,000 live chunks (the large medical tenant has 34,436). **10x and 50x with vectors did not fit** in 15 GB of RAM
  (4x lean, 364k vectors, was killed at the HNSW build), so vector runs stop at 2x and lexical runs at 20x (700k live chunks;
  BM25 at 20x was not measured: the run hit its time limit after the lexical leg). 50x is projected below, not measured.

## Results (warm p50 / p95 ms; budget: chat and embed `search` stage 400 ms, voice 300 ms)

| run | live | rows | dense off | dense relaxed | lexical ts_rank_cd | BM25 | hybrid off | hybrid relaxed |
|---|---|---|---|---|---|---|---|---|
| lean-0.5x | 17,500 | 57k | 8 / 14 (51 of 75) | 15 / 21 | 323 / **444** | **437 / 662** | 313 / **454** | 319 / **486** |
| med-0.5x | 17,500 | 269k | 11 / 13 (**11 of 75**) | 27 / 33 | 292 / **523** | 376 / **741** | 309 / **510** | 311 / **523** |
| lean-1x | 35,000 | 114k | 10 / 13 (75, min 73) | 10 / 12 | **626 / 904** | **863 / 1,376** | **655 / 892** | **706 / 978** |
| lean-2x | 70,000 | 228k | 10 / 11 | 9 / 11 | **1,235 / 1,673** | **1,513 / 2,537** | **1,219 / 1,697** | **1,201 / 1,807** |
| lean-5x (no vectors) | 175,000 | 569k | – | – | **2,710 / 4,117** | **3,787 / 6,782** | – | – |
| live-only 5x | 175,000 | 175k | – | – | **1,539 / 3,779** | **3,036 / 5,797** | – | – |
| live-only 10x | 350,000 | 350k | – | – | **3,168 / 8,211** | **4,663 / 10,693** | – | – |
| live-only 20x | 700,000 | 700k | – | – | **6,432 / 14,691** | not measured | – | – |

Bold = over the 400 ms search budget. "(n of 75)" = dense rows returned (median) when it is below the pool. Long questions are
the slow ones: lexical long-question p50 is 397 ms (0.5x), 820 ms (1x), 1,513 ms (2x), 3,620 ms (lean 5x), 4,763 ms (10x),
9,952 ms (20x).

Growth ratios (p95, same shape):

| leg | 0.5x → 1x | 1x → 2x | 2x → 5x | 5x → 10x (live-only) | 10x → 20x (live-only) |
|---|---|---|---|---|---|
| lexical ts_rank_cd | 2.0x | 1.9x | 2.5x | 2.2x | 1.8x |
| BM25 | 2.1x | 1.8x | 2.7x | 1.8x | – |
| hybrid (off) | 2.0x | 1.9x | – | – | – |
| dense (off / relaxed) | 0.9x / 0.6x | 0.8x / 0.9x | – | – | – |

The lexical legs grow about linearly with live chunks (elasticity 0.85-1.0). The dense leg does not grow on CPU through 2x.

## Why (EXPLAIN ANALYZE, BUFFERS, one 14-token question per size; plans in `eval/out/capacity/<size>/measure.json`)

- **Lexical leg = scan + rank every match.** The OR tsquery of a common-word question matches about half the live chunks
  (17,333 of 35k at 1x, 86,647 of 175k at 5x, 173,236 of 350k at 10x; on the medical database 59-81%). Every match is scored
  with `ts_rank_cd` and sorted to keep 75. At 1x: 383 ms in the live-profile index walk (filter `@@` detoasts every live row's
  `lexical_tsv`), ~375 ms ranking. At 10x (live-only, GIN bitmap): 680 ms scan, ~4.4 s ranking. Cost ≈ matched rows × ~25 µs.
- **BM25 is worse, not better, at scale.** The first pass computes `sum(idf × ts_rank)` per query token for every match (14
  `ts_rank` calls per row, ~55 µs) before the 500-row cap applies; the cap bounds the second pass, not the first.
- **Migration 1026 works:** variant and stale rows do not reach the lexical leg (med-0.5x lexical ≈ lean-0.5x lexical although the
  table holds 4.7x the rows). Without 1026 the medical shape scanned the whole table.
- **Dense under-return reproduces in the medical shape:** with iterative scan off, HNSW returns `ef_search` = 150 nearest tuples
  and the tenant/status/profile filters drop the variant neighbours: 11 of 75 returned (min 8), as on the medical database
  (1-58). `relaxed_order` returns 75 of 75 at 27 ms (vs 11 ms) in that shape and costs nothing in the lean shape.
- **Dense pages per query:** ~1,000 buffer reads (iterative off) and ~1,700 (relaxed_order) per query in the medical shape, about
  8-14 MB. In RAM this is free; on the medical database 2,630 cold reads cost 1.7 s. Index size is the growth risk: HNSW was
  356 MB (lean 0.5x) vs 1,708 MB (medical 0.5x) for the same live chunks, about 7-8 KB per vector.

## Where each leg crosses the budget

| leg | search stage 400 ms (chat, embed) | voice 300 ms | chat pre-generation p95 2,000 ms |
|---|---|---|---|
| lexical ts_rank_cd | p95 already over at 0.5x (17.5k live); crossing ≈ 15k live chunks (≈ 16k matched rows) | ≈ 10k live | ≈ 2.5x (≈ 90k live) |
| BM25 | over at 0.5x; crossing ≈ 10k live | ≈ 7k live | ≈ 1.5x (≈ 50k live) |
| hybrid (whole call) | as lexical (the lexical leg dominates) | as lexical | as lexical |
| dense | not crossed on CPU through 2x (≤ 33 ms); on a hosted database it crosses when the HNSW index no longer fits in `shared_buffers` (medical today: 2.2 GB index, 1 GB buffers, 1.7 s cold) | same | – |

Projection (linear in live chunks, from the measured points; not measured): at 10x the medical tenant (≈ 345k live) lexical p95
≈ 8 s and BM25 p95 ≈ 11 s; at 50x (≈ 1.75M live) lexical p95 ≈ 35-40 s and BM25 well above it, past the v2 search stage timeout
(the medical preview failed with `search_timeout` at ~16 s). HNSW at 50x lean shape ≈ 1.75M × ~7 KB ≈ 12 GB; in the medical shape
about 10x that.

## Mitigations (proposals only; nothing was changed in this task)

Ranked by expected effect on the growth curve. Every one that changes which chunks are returned needs the eval gate and the ship
check before it becomes a default.

1. **Shrink the match set: drop very common tokens or require more than one hit (stopword / AND tsquery).** The cost is matched
   rows × 25-55 µs and a common-word question matches 50-80% of live chunks. Using the per-tenant document frequencies BM25
   already keeps (`rag_lexical_df`), dropping query tokens whose df share is above a threshold, or building
   `(rare_1 | rare_2 | …) & (any 2 of the rest)`, would cut matches by one to two orders of magnitude for these questions and
   make the lexical leg grow with rare-term frequency instead of corpus size. Expected: lexical p95 at 1x from ~0.9 s to well
   under 400 ms, and 5-20x reach under budget. Changes lexical recall (most for questions made only of common words); needs the
   lexical gate.
2. **Cap the rows that are scored in the first pass.** Rank only a bounded candidate set (for example the first N GIN matches
   ordered by a cheap key, or matches of the k rarest tokens), then score the capped set exactly. Expected: lexical and BM25 time
   becomes roughly constant (N = 2,000 → ~50-110 ms of ranking plus the scan) at any size. BM25's existing `p_candidate_limit`
   caps the second pass only, so it does not help today. Changes results when more than N rows match; needs the gate (2v58y's
   bounded-first-pass hypothesis, measured here as the dominant term).
3. **Purge variant and stale rows (or keep variants out of the shared HNSW index).** No effect on the lexical leg (1026 already
   isolates it), but at equal live chunks it cut the table 5.1 GB → 1.1 GB and HNSW 1.7 GB → 0.36 GB (4.8x) here, which is what
   decides whether the dense index fits in cache on a hosted database, and it removes the dense under-return without relying on
   iterative scan. Medical: 385k variant and ~100k non-current rows (owner action 5 of the medical-lexical-latency debug).
4. **`RAG_HNSW_ITERATIVE_SCAN=relaxed_order` wherever variant profiles or several tenants share the index.** Returns the full
   pool (11 → 75 of 75 in the medical shape) for ~15 ms more here; it reads ~70% more index pages, so it costs more when the index
   is cold. Already the recommended setting for the medical preview. Leave HNSW `m` (16) and `ef_construction` (64) as they are:
   a larger `m` makes the index bigger, which is the real constraint; `ef_search` is derived from the pool (150).
5. **Memory: keep the HNSW index in RAM.** Size `shared_buffers` (and the instance) to the HNSW index plus the hot part of the GIN
   index, or store the index as `halfvec` (half the bytes per vector, same 1536 dims) for the active profile. `work_mem` is not the
   limit: the sorts are top-N heapsorts of ~25-80 kB and the hash joins are small.
6. **Smaller lexical scan cost.** The index walk detoasts every live row's `lexical_tsv` (~380 ms at 1x, ~1.7 s at 5x in the lean
   shape); a GIN index restricted to live rows (partial on the live-profile predicate) would let the planner use the bitmap path
   (680 ms for 173k matches at 10x) in the mixed shape too. Smaller effect than 1 and 2, and only on the scan part.

## Raw results

`eval/out/capacity/<size>/measure.json` and `<size>.log` (git-ignored, regenerated by the commands above): counts, sizes, build
timings, per-leg first-touch and warm p50/p95 by question length, rows returned, and the inner plans.
