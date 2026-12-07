# Plan 04-53: Bounded lexical match gather - Research

**Researched:** 2026-12-06
**Domain:** PostgreSQL GIN / tsvector retrieval cost (`hybrid_search_chunks` lexical leg, migration 1035; `rag_bm25_search_chunks` first pass, migration 1036)
**Confidence:** HIGH for mechanics and the 63k/630k measurements (measured this session on native PostgreSQL 16.15); MEDIUM for the 3.15M projection (not measured); MEDIUM for result quality on real data (synthetic corpus only)

<user_constraints>
## User Constraints

There is no plan-level CONTEXT.md for 04-53. The constraints below are the orchestrator's design constraints for this plan, copied verbatim, followed by the Phase 4 CONTEXT decisions that bind the lexical leg (copied verbatim from `04-CONTEXT.md`, "pgvector hybrid SQL").

### Locked Decisions (orchestrator brief, verbatim)
- Default = today: the new behaviour sits behind a session setting (the 1032/1035/1036 pattern, `current_setting('rag.<name>', true)`, rolled out with `ALTER ROLE authenticator SET ...`) or an env switch; unset/off reproduces the 1035 `hybrid_search_chunks` and 1036 `rag_bm25_search_chunks` query text exactly.
- With the new bound on, results are identical to today whenever the matches are under the bound (state precisely which count: distinct matching rows? sum of per-term postings?).
- Tenant, access-group and every hybrid_search_chunks filter preserved, with rag_bm25_search_chunks parity (the bm25-filter-parity test); both tenancy modes; no new external service.
- The 8 s role timeout is the hard ceiling; the v2 search stage budget is 400 ms (report-only).
- Planning only; no hosted database access; domain neutrality (generated neutral tokens only); no sub-agents.

### Locked Decisions (04-CONTEXT.md D-04, verbatim excerpts that bind this plan)
- "The lexical leg uses `ts_rank_cd` on a stored generated `tsvector` (`to_tsvector('simple', lexical_text)`) with a GIN index."
- "Both legs apply the Phase 3 D-08 filter `is_current AND status = 'ready'`, so quarantined chunks never appear."
- "The query tokens arrive as `text[]` and the tsquery is an OR built safely inside SQL. User text is never concatenated into tsquery syntax."
- "The function is `SECURITY INVOKER`. It has `REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated` and `GRANT EXECUTE ... TO service_role`, and the v2 adapter calls it through the admin client."
- D-05: "Filters (DATA-08) are applied in the `WHERE` clause of both legs before ranking" ... "Filters can only narrow the tenant scope, never widen it."

### Claude's Discretion
- The bounding mechanism, the setting name and value range, the gate numbers. The lexstats timeout is a real, independent task of 04-53 (orchestrator update); its mechanism is recommended in "Lexstats task".

### Deferred Ideas (OUT OF SCOPE)
- From 04-CONTEXT.md: "A true BM25 scorer in SQL" (already delivered by Phase 4.4), MMR, per-tenant chunking pointers, filter UI: untouched.
- Choosing a production default for the new setting: an owner decision after an eval gate on the real population (as for 1036). This plan ships the mechanism with the setting unset.
</user_constraints>

## Project Constraints (from CLAUDE.md / AGENTS.md)

- Every new component has a switch; off reproduces today (here: session setting unset = 1035/1036 query text).
- Multi-tenant safety: tenant and access-group filters must apply before any ORDER BY / LIMIT; external stores always filter by tenant (not touched here).
- `rag_bm25_search_chunks` must repeat every filter of `hybrid_search_chunks` (`tests/rag-db/bm25-filter-parity.test.mts`).
- Writer and search RPCs stay `service_role` only; empty `search_path`; `SECURITY INVOKER`.
- Migrations: ordered, idempotent, common file for both modes, not folded into setup files; the next number comes from a scan of all origin branches (`scripts/ci/check-migration-numbers.mjs`).
- Neutral generated tokens only in tests and docs; no secrets.
- Log lines carry ids and counts only (no change to logging is proposed).
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`, `node scripts/ci/check-rag-boundary.mjs` and the rag-db tests pass before hand-off.

## Summary

The 1035 cap bounds ranking but not the gather: its `hit` CTE visits the heap once per (term, matching row) pair under the full filter, so its cost is the **sum of per-term postings**, not the distinct matches. Measured this session: about **2.5 µs per (term, row) hit at 63k** (bitmaps exact) and about **13 µs per hit at 630k** with `work_mem` 4MB, because a common term's TID bitmap (315k heap pages) no longer fits and goes **lossy**, so every tuple of every visited page is rechecked, which detoasts its `lexical_tsv` (one term with 378k matches: 5.1 s at 4MB, 6.6 s at 7MB, 1.56 s at 64MB with exact bitmaps). The GIN posting-list read itself is cheap: about 0.2 µs per TID (75-90 ms for a 378k-row term) and it is not bounded by a LIMIT, because GIN only supports bitmap scans.

**Primary recommendation: approach A+R, "budgeted rarest-first gather with rescoring", behind one new session setting `rag.lexical_gather_limit` (H, total (term, row) hits).** Terms are gathered rarest first (order: `pg_stats.most_common_elem_freqs` of `document_chunks.lexical_tsv` for the ts_rank_cd leg; the stored idf the BM25 call already loads for the BM25 leg), each with `LIMIT remaining + 1` inside the unchanged filter text; once the budget is spent, the remaining (common) terms are not read at all. If nothing was truncated, the 1035/1036 scoring runs on the complete hit set (identical results). If something was truncated, the top `M = min(H, 4 x cap)` rows by partial weight are rescored over **all** terms by one `lexical_tsv @@ term` test per term (M detoasts), and the 1035/1036 candidate selection continues from there. With H = 50,000 (prototype "Q50" / "EB50"):
- 63k: top-75 identical in set to 1035 in **15/15 cells** (75/75 each), and to 1036-bounded in **15/15 cells**, although 5 of 15 cells were truncated; latency similar to or below 1035 (13 tokens: median 156 ms vs 122 ms, worst 232 ms vs 334 ms).
- 630k (quiet re-run, `work_mem` 4MB): 13-token broad questions **222-291 ms** (1035 this session: 549 ms-15.3 s, median 4.8 s); 9-token 202-216 ms; the worst cell (3 tokens, all very common) **576-636 ms** (1035: 5.4-10.3 s); 7MB gives the same picture (13-token 205-245 ms). BM25 (EB50): 13-token 276-300 ms (1036 bounded this session: 586 ms-14.4 s).
- **Above the bound at 630k the top-75 changes for the broadest questions:** Q50 vs 1035 is 75/75/13/67/75 (3 tokens), 0/0/0/75/75 (9), 0/0/75/75/75 (13); raising H to 200k or the rescoring pool to 10,000 did not restore q0/q1 (cause not isolated; see Open Question 5). 1035 itself overlaps the uncapped 1026 body by 0-3 rows in those same cells, so "today" is already a heuristic there; the real-population eval, not this synthetic overlap, decides the production value.
- **Lexstats (separate task, can run first):** `rag_lexstats_rebuild` and `rag_lexstats_check` fail with 57014 under an 8 s timeout at 63k (both pasted below) and take 11.8 s / 11.9-13.1 s at 63k, 119 s / 117 s at 630k. Smallest fix: a migration that only runs `ALTER FUNCTION ... SET statement_timeout = '120s'` on both (1031 pattern, PostgREST hoists it); recovery from the stuck `building` state is re-running `npm run rag:lexstats -- enable` (verified in SQL). See "Lexstats task".

**Fallback: approach A without rescoring (PA50)** if the rescoring step is judged too complex: same bound and same identity rule, 151-244 ms at 630k for 13 tokens, but at 63k the top-75 drops to **0/75 vs 1035 in two truncated 13-token cells** (overlap min 0, median 75), so it needs a looser gate. Approaches B (df ceiling), C (skip the leg) and D (precomputed top-k) are rejected with numbers below.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Bounded lexical gather (ts_rank_cd leg) | Database / Storage (`hybrid_search_chunks`, plpgsql) | - | The cost is heap visits inside the function; the app only passes tokens and limits |
| Bounded gather in the BM25 first pass | Database / Storage (`rag_bm25_search_chunks`) | - | Same mechanism; ordering from the idf the function already reads |
| Turning the bound on | Database role config (`ALTER ROLE authenticator SET rag.lexical_gather_limit`) | Operator / owner desk | Session-setting pattern of 1032/1035/1036: no app change, rollback = RESET |
| Filter, tenant and access-group enforcement | Database (unchanged filter text `v_lex_filter` / `v_filter`) | - | The gather reuses the exact filter string, so parity (D-14) is untouched |
| Gate measurement | Bench harness (`scripts/rag/bench/`) + PGlite tests | Eval (`npm run test-rag`, paired differences zero) | Latency/scale needs native PG; identity and bounds are PGlite-testable |
| Lexstats rebuild/check timeout (separate task) | Database (`rag_lexstats_rebuild/check` proconfig) | PostgREST hoisting; CLI `src/lib/rag/lexical/stats-cli.ts` unchanged | Function-level `statement_timeout` (1031 pattern) |

## Mechanics found (measured, not assumed)

All numbers: native PostgreSQL 16.15, 4 cores, 15 GB RAM, `shared_buffers` 2GB, `fsync` off, JIT off, `max_parallel_workers_per_gather` 0, `random_page_cost` 1.1, warm cache, the bench data of `.planning/debug/lexical-leg-scale-bench.md` (average stored `lexical_tsv` 4,459 bytes, 282 lexemes per chunk). [VERIFIED: local bench, EXPLAIN (ANALYZE, BUFFERS)]

1. **GIN gives bitmap scans only; LIMIT bounds the heap, not the posting read.** Per-term gather `... AND c.lexical_tsv @@ q.tsq LIMIT 2000` on the commonest term (378k matches at 630k): Bitmap Index Scan 75 ms (reads all 377,999 TIDs), heap 1,672 pages, total 120 ms; without LIMIT 5,112 ms. At 63k the same term: index 6 ms, LIMIT 2000 total 13 ms, unlimited 81 ms. Posting read ≈ 0.15-0.25 µs per TID including bitmap build and iterate setup; it is the only part that still grows with matches, and it is skipped entirely for terms the budget never reaches.
2. **Lossy bitmaps.** At 630k the table has 314,092 heap pages. `work_mem` 4MB: `Heap Blocks: exact=50784 lossy=263308`; 7MB: `exact=83588 lossy=230504`; 64MB: `exact=314092`. A lossy page rechecks every tuple, i.e. detoasts `lexical_tsv` (the "a one-lexeme tsquery needs no recheck" premise of 1035/1036 holds only while the bitmap is exact). Full gather of that term: 5,112 ms (4MB), 6,595 ms (7MB, slower: more exact pages to sort, same lossy share), 1,559 ms (64MB). At 63k (31.5k pages) every bitmap is exact at 4MB and 7MB, so 63k cannot show the effect; the gate needs 630k.
3. **Per-hit cost of the 1035 gather.** 63k, 13 tokens q0: 133,109 (term, row) hits, 1035 median 334 ms → ≈ 2.5 µs/hit (plan: gather 248 ms; `count(DISTINCT)` external merge sort plus hash aggregate ≈ 150 ms more). 630k, 13 tokens q0: 1,331,130 hits, 17.2 s → ≈ 12.9 µs/hit; 3 tokens q0: 846,112 hits, 11.3 s → 13.4 µs/hit (lossy). With exact bitmaps (64MB) the gather alone is ≈ 4.1 µs/hit at 630k.
4. **Which count matters.** The 1035/1036 gather cost is proportional to Σ_t |rows passing the filter and matching t| (the row count of the `hit` CTE), not to distinct matching rows: q0/13 tokens at 630k has 612,774 distinct matches but 1,331,130 hits.
5. **Determinism of a per-term LIMIT.** A bitmap heap scan returns rows in physical (block, offset) order, so `LIMIT k` keeps the k matches with the lowest TIDs: deterministic for a fixed physical layout, not stable across row moves (non-HOT updates, VACUUM FULL, re-publish into new pages). With `max_parallel_workers_per_gather > 0` (hosted default 2 [ASSUMED]) a Parallel Bitmap Heap Scan under a LIMIT would make the kept subset non-deterministic; the bench ran with 0. Recommendation: the gather statement sets `max_parallel_workers_per_gather = 0` for the transaction (`set_config(..., true)`) when the bound is active, or the migration adds it as a function-level `SET` (check the search-path/proconfig tests first). The design never needs a deterministic order inside a truncated term for correctness; identity is only promised when nothing is truncated.
6. **Plan shape.** The per-term query keeps 1035's trick of a `MATERIALIZED` CTE for the tsquery so the planner cannot see the term (generic GIN selectivity) and picks the bitmap path; checked with `LIMIT 3` on an absent and on the commonest term: Bitmap Heap Scan both times, 0.1 ms and 11 ms. A plan that walked `idx_document_chunks_live_profile` with a `@@` filter under a small LIMIT would detoast row by row until it found matches; the executor's test must assert no sequential scan and bounded TOAST/heap blocks (as `bm25-first-pass-bounded.test.mts` does).
7. **1035's own quality on broad questions (important for the gate).** At 63k the shipped 1035 cap already returns a top-75 that overlaps the uncapped 1026 body by **0-3 rows in 7 of 10 nine- and thirteen-token cells** (3 tokens: 70/62/75/75/15). The rarest-terms-first pre-selection (idf-like weight) and `ts_rank_cd` (no idf, cover density) rank different rows on this corpus. An overlap gate against 1026 would fail today's default; the gate must compare with 1035 (and, for BM25, with 1036-bounded and the 1026 BM25 body).

8. **Overlap at 630k (top-75 set, per question q0..q4).** This session's re-runs at 630k, `work_mem` 4MB:

| Pair | 3 tokens | 9 tokens | 13 tokens |
|---|---|---|---|
| 1035 (b) vs 1026 (a) | 47/62/74/6/13 | 0/3/0/0/0 | 0/3/0/0/0 |
| Q50 vs 1035 | 75/75/13/67/75 | 0/0/0/75/75 | 0/0/75/75/75 |
| Q100 vs 1035 | 75/75/30/75/75 | 0/0/63/75/75 | 0/0/75/75/75 |
| Q25 vs 1035 | 75/75/13/30/75 | 0/0/0/75/0 | 0/0/0/0/0 |
| PA50 (no rescoring) vs 1035 | 56/44/5/67/75 | 0/0/0/75/75 | 0/0/75/75/75 |
| PB10 (df ceiling) vs 1035 | 56/44/5/75/75 | 0/0/75/75/75 | 0/0/75/75/75 |
| H=50k, M=10,000 vs 1035 (q0-q2) | - | 0/0/0 | 0/0/75 |
| H=200k, M=2,000 vs 1035 (q0-q2) | - | 10/0/75 | 0/0/75 |
| EB50 vs 1036 bounded (e) | 75/75/13/67/75 | 0/0/0/0/75 | 0/0/0/75/75 |

Reading: at 630k every bounded variant reproduces 1035 for the narrower questions and differs from it for the broadest ones (q0, q1 of 9 and 13 tokens). The difference does not shrink with a 4x larger budget or a 5x larger rescoring pool, which points at the candidate boundary (large tie groups of rows with the same matched-term set at the 500th place, broken by id) or at the estimated weights of skipped terms, not at the budget; this is not isolated (Open Question 5). 1035 itself agrees with 1026 on 0-3 rows in those cells.

9. **1035 at 630k this session** (same harness): 3 tokens 175 ms-10.3 s, 9 tokens 261 ms-15.2 s, 13 tokens 549 ms-15.3 s (worst run 16.3 s); at 7MB q0/13 tokens 13.0 s, q0/3 tokens 9.8 s. 1036 bounded (e): 3 tokens 233 ms-10.8 s, 9 tokens 346 ms-14.3 s (worst run 17.4 s), 13 tokens 586 ms-14.4 s. Both are over the 8 s ceiling for q0/q1 at 10x.

## Comparison (measured)

Latency: median over the five questions of each question's median of 5 timed runs (worst question's median in parentheses), ms, `work_mem` 4MB, `p_lexical_limit` 75, `p_dense_limit` 0. Overlap: |top-75 ∩ reference top-75| per question, min / median over the cells shown. 63k timings were taken while a second bench process ran (load/index or the 630k runs), so they are slightly pessimistic for every variant alike.

### ts_rank_cd leg (`hybrid_search_chunks`)

| Variant | 63k 3 tok | 63k 9 tok | 63k 13 tok | 630k 3 tok | 630k 9 tok | 630k 13 tok | Overlap vs 1035 @63k (15 cells) min / med | Overlap vs 1026 @63k |
|---|---|---|---|---|---|---|---|---|
| (a) 1026 body (`rag.lexical_candidate_limit='0'`) | 148 (386) | 413 (945) | 867 (1305) | 3,073 (6,750)* | 6,697 (12,522)* | 12,804 (16,374)* | 0 / 0 | 75 |
| (b) 1035 today | 54 (240) | 92 (372) | 122 (334) | 2,237 (11,347)* | 3,473 (15,413)* | 5,322 (17,178)* | 75 / 75 | 0 / 3 (as 1035) |
| **Q50: A+R, H=50k, M=2000** | 61 (155) | 103 (213) | 156 (232) | 171 (636); 7MB 189 (664) | 209 (216); 7MB 214 (278) | 241 (291); 7MB 229 (245) | **75 / 75** | identical to 1035 |
| Q100: A+R, H=100k | 74 (233) | 103 (345) | 132 (362) | 579 (2,811) | 382 (409) | 405 (575) | 75 / 75 | identical to 1035 |
| Q25: A+R, H=25k | 69 (109) | 150 (192) | 163 (178) | 118 (569) | 122 (128) | 157 (192) | 0 / 75 (13 tok med 46) | - |
| Q10: A+R, H=10k | 55 (59) | 98 (99) | 119 (144) | n/m | n/m | n/m | 0 / 51 | - |
| PA50: A, no rescoring | 92 (145) | 116 (161) | 144 (175) | 192 (751) | 166 (188) | 177 (244) | 0 / 75 | - |
| PA100: A, no rescoring | 71 (236) | 166 (298) | 372 (372)** | 690 (2,815) | 325 (405) | 329 (434) | 35 / 75 | - |
| PF50: A + floor 500 rows per remaining term | 69 (146) | 114 (174) | 136 (187) | n/m | n/m | n/m | 0 / 75 | - |
| PR50: A, worst-case (reversed) term order | 67 (128) | 116 (135) | 137 (160) | n/m | n/m | n/m | 0 / 75 | - |
| PB10: B, df ceiling 10% (rag_lexical_df) | 34 (61) | 47 (56) | 63 (85) | 311 (2,342) | 452 (528) | 533 (554) | 0 / 75 (9 tok: 0/0/0/75/75) | - |
| PB20: B, df ceiling 20% | 37 (67) | 80 (127) | 103 (121) | n/m | n/m | n/m | 0 / 75 | - |

\* 630k numbers for (a) and (b) are the d3ff0431 bench record (same harness, same data generator); this session's re-runs (a: 2,863 (6,308) / 6,928 (12,184) / 11,597 (15,486); b: 2,196 (10,338) / 2,956 (15,242) / 4,800 (15,310)) agree within noise. Q50 630k numbers are the quiet re-run (no other bench process); the first, contended Q50 run was 235 (1,378) / 272 (323) / 304 (357). \*\* PA100 13-token at 63k: only q0 was recorded before the prototype was redefined. n/m = not measured.

### BM25 leg (`rag_bm25_search_chunks`, `p_candidate_limit` 500)

| Variant | 63k 3 tok | 63k 9 tok | 63k 13 tok | 630k 3 tok | 630k 9 tok | 630k 13 tok | Overlap vs 1036-bounded (e) @63k | Overlap vs 1026 BM25 body (d) @63k |
|---|---|---|---|---|---|---|---|---|
| (d) 1026 body, unset | 251 (547) | 701 (1,491) | 1,576 (2,367) | 3,896 (10,338)* | 9,636 (19,322)* | 19,292 (24,290)* | 3 tok 71/62/75/75/75, else 75 | 75 |
| (e) 1036 bounded (`rag.bm25_first_pass_limit='1'`) | 131 (271) | 159 (360) | 203 (355) | 2,035 (10,758) | 2,622 (14,318) | 4,569 (14,417) | 75 | 3 tok min 62, else 75 |
| **EB50: A+R in the bounded first pass, H=50k** | 132 (261) | 172 (251) | 209 (301) | 271 (877); 7MB 251 (629) | 266 (299); 7MB 269 (312) | 291 (300); 7MB 296 (312) | **75 / 75 (15 cells)** | same as (e) |
| EA50: A, no rescoring | 121 (192) | 169 (209) | 209 (227) | n/m | n/m | n/m | 50 / 75 | - |
| EB25 / EA25 | 130-236 | | | n/m | | | 34 / 75 | - |

\* (d) at 630k from the d3ff0431 record.

### Qualitative comparison

| | A+R (recommended) | A (fallback) | B df ceiling | C skip leg above estimate | D precomputed per-term top-k |
|---|---|---|---|---|---|
| Bounded at any scale | Yes: ≤ H heap hits + posting reads of the gathered terms + M detoasts | Yes (same) | **No**: remaining terms unbounded (3.15M, ceiling 10%: ≈ 845k hits projected) | Yes (nothing read) | Yes |
| Identity under the bound | Exact: Σ_t per-term filtered matches ≤ H ⇒ 1035/1036 rows, ranks, scores | Same | Only if no term is dropped | Only below the ceiling | No (different selection) |
| Above the bound, 63k | 75/75 vs 1035 in 15/15 cells | min 0/75 | min 0/75 | lexical leg empty | n/m |
| Filters / parity | Unchanged filter string, same USING slots | Same | Same | Same | **Breaks**: access groups, dates, scopes, versions, identifiers cannot be pre-applied to a per-term list |
| App / signature | None (session setting) | None | None | **Needs a signal**: one call returns both legs, so a RAISE would kill the dense leg; a sentinel row or new column changes the return contract and the D-14 parity test | New tables, publish/relex maintenance |
| Depends on lexstats | No for ts_rank_cd (pg_stats order); BM25 already requires them | Same | **Yes** (rag_lexical_df; times out at 62,797 chunks today) | No | - |
| Rollback | `RESET rag.lexical_gather_limit` | Same | RESET | RESET | Migration |

## Standard Stack

No new library, extension or external service. Everything is PL/pgSQL inside the two existing functions, PostgreSQL catalog views (`pg_catalog.pg_stats`, `pg_catalog.pg_class`) and the existing bench harness.

| Component | Version | Purpose | Note |
|---|---|---|---|
| PostgreSQL GIN on `lexical_tsv` | hosted Supabase PG (version per project [ASSUMED 15/17]); bench 16.15; PGlite 0.5.17 = PG 18.7 (capacity report) | per-term bitmap gather | bitmap-only access method [CITED: postgresql.org/docs/current/gin.html: GIN does not support amgettuple-style ordered/early-stop scans; verified behaviour in EXPLAIN this session] |
| `pg_stats.most_common_elems` / `most_common_elem_freqs` | built into ANALYZE for tsvector | rarest-first order for the ts_rank_cd leg | Bench: 11 listed marker lexemes, min frequency 0.0228; unlisted lexemes are rarer than the listed minimum [VERIFIED: bench query] |

## Package Legitimacy Audit

Not applicable: this plan installs no package (npm, PyPI or other). The bench needed `postgresql-16-pgvector` and `python3-psycopg2` from the container's apt sources only to run the existing harness; nothing is added to the repository.

## Architecture Patterns

### System Architecture Diagram

```
v2 search stage (app, unchanged)
   │  rpc hybrid_search_chunks(tokens, limit 75, filters...)        rpc rag_bm25_search_chunks(...)
   ▼                                                                 ▼
 filter text v_lex_filter (tenant, profile, access, dates, ...)     filter text v_filter (parity, D-14)
   │                                                                 │
   ├─ rag.lexical_candidate_limit = '0' ──► 1026 uncapped query      ├─ rag.bm25_first_pass_limit unset ──► 1026 query (no gather)
   │                                                                 │
   ▼ capped path (today's default)                                   ▼ bounded first pass (1036)
 rag.lexical_gather_limit unset? ── yes ──► 1035 text, unchanged     rag.lexical_gather_limit unset? ── yes ──► 1036 text
   │ no (H > 0)                                                      │ no
   ▼                                                                 ▼
 order terms: pg_stats freq ascending (unlisted first)              order tokens: stored idf descending
   ▼                                                                 ▼
 for each term: GIN bitmap → heap, LIMIT remaining+1 (filter applied); stop when budget spent (common terms never read)
   ▼
 truncated? ── no ──► 1035 / 1036 scoring over the complete hit set (identical result)
   │ yes
   ▼
 pre-select M = min(H, 4 x cap) rows by partial weight → rescore over ALL terms (lexical_tsv @@ term, M detoasts)
   ▼
 top cap → ts_rank_cd (hybrid) / first pass + exact BM25 (bm25) → top p_lexical_limit
```

### Pattern 1: Budgeted rarest-first gather (the per-term statement)
Prototype (scratch function, not a migration), the statement executed once per term inside the capped branch; `$25` is the term, `$26` the per-term limit; every other slot is bound exactly as in the 1035 lexical `RETURN QUERY EXECUTE` USING list:

```sql
-- Source: prototype hybrid_search_chunks_proto (scratchpad 04-53/proto_hy.sql), built on supabase/migrations/1035 lines 405-458
v_g_sql := 'WITH q AS MATERIALIZED (SELECT pg_catalog.quote_literal($25::text)::pg_catalog.tsquery AS tsq) '
  || 'SELECT pg_catalog.array_agg(m.mid) FROM q CROSS JOIN LATERAL (SELECT c.id AS mid'
  || ' FROM public.document_chunks c JOIN public.documents d ON d.id = c.document_id WHERE ' || v_lex_filter
  || ' AND ($14::text[] IS NULL OR (cardinality($14) > 0 AND (c.language = ANY($14) OR (c.language = ''und'' AND d.language = ANY($14)))))'
  || ' AND c.lexical_tsv @@ q.tsq LIMIT $26) AS m';
FOREACH v_g_term IN ARRAY v_lex_terms LOOP            -- rarest first
  EXIT WHEN v_g_left <= 0;                             -- the remaining common terms are never read
  EXECUTE v_g_sql INTO v_g_ids USING v_tsq, p_tenant_key, /* ... $3..$24 exactly as 1035 ... */ v_anchor_keys, v_g_term, v_g_left + 1;
  -- count > remaining: keep the first `remaining` ids (TID order), mark truncated, budget = 0
  -- else: complete term, budget -= count
END LOOP;
```
Term order for the ts_rank_cd leg (no lexstats needed):
```sql
SELECT pg_catalog.array_agg(t.term ORDER BY COALESCE(st.f, 0), t.term), pg_catalog.array_agg(COALESCE(st.f, 0) ORDER BY COALESCE(st.f, 0), t.term)
FROM pg_catalog.unnest(v_lex_terms) AS t(term)
LEFT JOIN (SELECT x.e, x.f FROM pg_catalog.pg_stats s
  CROSS JOIN LATERAL ROWS FROM (pg_catalog.unnest(s.most_common_elems::text::text[]), pg_catalog.unnest(s.most_common_elem_freqs)) AS x(e, f)
  WHERE s.schemaname = 'public' AND s.tablename = 'document_chunks' AND s.attname = 'lexical_tsv' AND x.e IS NOT NULL) AS st ON st.e = t.term;
```
(With `search_path = ''` the two-argument `unnest(a, b)` is not available as `pg_catalog.unnest(a, b)`; use `ROWS FROM (...)`, as 1036 does. Found the hard way in the prototype.)

### Pattern 2: Rescoring a truncated gather (the "R" in A+R)
Only when some term was truncated or skipped; replaces 1035's `hit/df/tot` selection subquery:
```sql
-- q carries each term's weight $29 (complete term: 1035's ln(1 + (N - n + 0.5)/(n + 0.5)) with its exact count;
-- truncated or skipped term: n = max(gathered + 1, pg_stats freq x reltuples); N = max(distinct gathered, estimated union))
' FROM (WITH q AS MATERIALIZED (SELECT u.term, u.w, pg_catalog.quote_literal(u.term)::pg_catalog.tsquery AS tsq'
|| ' FROM ROWS FROM (pg_catalog.unnest($25::text[]), pg_catalog.unnest($29::double precision[])) AS u(term, w)), '
|| 'hit AS MATERIALIZED (SELECT h.term, h.mid FROM ROWS FROM (pg_catalog.unnest($27::text[]), pg_catalog.unnest($28::uuid[])) AS h(term, mid)), '
|| 'pre AS MATERIALIZED (SELECT hit.mid FROM hit JOIN q ON q.term = hit.term GROUP BY hit.mid ORDER BY pg_catalog.sum(q.w) DESC, hit.mid LIMIT $30) '
|| 'SELECT pre.mid FROM pre JOIN public.document_chunks c0 ON c0.id = pre.mid'
|| ' ORDER BY (SELECT pg_catalog.sum(q.w) FROM q WHERE c0.lexical_tsv @@ q.tsq) DESC, pre.mid LIMIT $26) AS cand'
|| ' JOIN public.document_chunks c ON c.id = cand.mid'
```
BM25 variant (inside 1036's bounded `v_pass1`): `pre` becomes `pre0` (top M by `sum(hit.idf)`) plus `pre AS (... ORDER BY (SELECT sum(q.idf) FROM q WHERE c0.lexical_tsv @@ q.tsq) DESC, pre0.mid LIMIT $32)`; the stored idf is exact per tenant, so no estimate is needed. The rows in `pre` already passed the full filter during the gather, so the rescoring join needs no filter.

### Proposed setting (shared by both legs)

| Item | Proposal |
|---|---|
| Name | `rag.lexical_gather_limit` (H) |
| Default | unset (no row in role config) = 1035/1036 query text byte for byte |
| Parsing | `'^[0-9]{1,7}$'` and > 0 ⇒ H := LEAST(GREATEST(value, cap), 1000000) where cap = `v_lex_cap` (hybrid) or `v_pre_cap` (BM25); `'0'`, empty, non-numeric, negative ⇒ unset behaviour (same rule as 1036) |
| Rescoring pool | M := LEAST(H, 4 x cap) (2,000 at limit 75; at most 8,000 at limit 200 for the hybrid cap, LEAST(H, 4 x v_pre_cap) for BM25); not a separate setting |
| Applies to | hybrid: the capped path only (`rag.lexical_candidate_limit` unset or positive); `'0'` keeps the 1026 uncapped text. BM25: only inside the bounded first pass (`rag.bm25_first_pass_limit` positive); unset keeps the 1026 text, so BM25 operators set both |
| Identity condition | Σ over the query's distinct lexemes of |rows passing the full lexical filter (incl. `$14` language clause) and matching that lexeme| ≤ H ⇒ the rows, ranks and scores equal the same function with the setting unset. This is the row count of 1035's `hit` CTE / 1036's bounded `hit` CTE, **not** the distinct matches |
| Bench value | 50,000 (measured); owner decides any production value after the real-population eval gate, as for 1036 |
| Rollout / rollback | `ALTER ROLE authenticator SET rag.lexical_gather_limit = '50000'`; `ALTER ROLE authenticator RESET rag.lexical_gather_limit` |

### Anti-Patterns to Avoid
- **Per-term LIMIT without a budget order (PR50, PF50):** spends budget on common terms; overlap min 0/75 at 63k.
- **Truncation without rescoring (PA, EA):** candidates lose the common-term weight, and `ts_rank_cd` (no idf) then picks different rows: 0/75 vs 1035 in two 63k cells.
- **Raising `work_mem` inside the function as the fix:** 64MB makes bitmaps exact (5.1 s → 1.56 s for one 378k-row term at 630k) but stays linear in matches and multiplies per-request memory; at most a complement.
- **Reading `pg_statistic` directly:** superuser only; `pg_stats` is readable by `service_role` because it holds SELECT on the column [ASSUMED: same on hosted; PGlite and bench verified only as superuser].

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---|---|---|---|
| Term frequency estimates for ordering | A new per-term counter table or trigger | `pg_stats.most_common_elem_freqs` (ANALYZE keeps it) or the stored idf (BM25) | Zero maintenance; only an order is needed, not exact counts |
| Counting matches before gathering | A `count(*)` probe per term | The gather itself (`LIMIT remaining + 1` tells "complete or truncated") | A probe reads the same posting list and heap twice |
| A second filter text for the gather | Copying predicates | The existing `v_lex_filter` / `v_filter` strings and USING slots | Keeps D-14 parity and the access-group predicate byte-identical |

## Runtime State Inventory

Not a rename/refactor; no stored data changes. Role-level setting: none set today (`rag.lexical_gather_limit` is new). Nothing to migrate.

## Common Pitfalls

### Pitfall 1: Lossy bitmaps hide in small fixtures
**What goes wrong:** at 63k (and in PGlite fixtures) every bitmap is exact, so the "ids only, no detoast" claim looks true; at 630k with 4-7MB `work_mem` most pages are lossy and every visited tuple is detoasted.
**How to avoid:** the scale gate runs at 630k with `work_mem` 4MB and 7MB; the PGlite test asserts TOAST blocks against a bound, not timings.

### Pitfall 2: The budget is spent before the rarest term
**What goes wrong:** stale or missing `pg_stats` (never analyzed table, or a multi-tenant table whose global frequencies differ from the tenant's) gathers a common term first and truncates; the rare terms are then skipped.
**Mitigation:** still bounded; rescoring restores the weights of candidates that were gathered. Measured worst case (reversed order, PR50, no rescoring): overlap min 0 at 63k. Unlisted lexemes sort first (frequency 0), which is the right default. The BM25 path uses exact per-tenant idf and is not exposed.

### Pitfall 3: Parallel or non-bitmap plans for the per-term statement
**What goes wrong:** a Parallel Bitmap Heap Scan under LIMIT keeps a non-deterministic subset; a walk of `idx_document_chunks_live_profile` with a `@@` filter detoasts row by row.
**How to avoid:** keep the `MATERIALIZED` CTE for the tsquery (generic estimate → bitmap, verified); disable parallel workers for the gather; test "no sequential scan" and bounded TOAST blocks.

### Pitfall 4: Identity claimed on distinct matches
**What goes wrong:** a test seeds 40k distinct matches with 3 terms and H = 50k and expects identity; Σ hits can be 90k.
**How to avoid:** the identity test computes Σ_t count(t) under the same filter and asserts identity only when it is ≤ H.

### Pitfall 5: Multi-argument `unnest` with an empty search_path
`pg_catalog.unnest(a, b)` does not resolve; use `ROWS FROM (pg_catalog.unnest(a), pg_catalog.unnest(b))`.

### Pitfall 6: plpgsql identifiers are case-insensitive
`v_g_n` and `v_g_N` collide ("duplicate declaration"); use distinct names.

## Code Examples

The full prototype bodies (scratch only) are reproducible by the executor from this description: copy the 1035 `hybrid_search_chunks` body and the 1036 `rag_bm25_search_chunks` body, add the declarations, insert the gather loop before the lexical `RETURN QUERY EXECUTE` (hybrid) / before the final `RETURN QUERY EXECUTE` (BM25), swap the `hit` CTE for `ROWS FROM (unnest($27), unnest($28))` (hybrid; BM25 uses two new slots after `$32`), and add the rescoring branch. USING slots: hybrid appends `$27` terms, `$28` ids, `$29` weights, `$30` M after 1035's `$26` cap; the gather statement reuses `$25`/`$26` for term/limit (they are not otherwise used in that statement). BM25 appends after 1036's `$32`.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|---|---|---|---|
| Rank every match (1026) | Rank ≤ cap, gather all (1035) | 2026-12 | 63k fine; 630k 2.2-17 s; 3.15M timeouts |
| BM25 pass 1 over all matches (1026) | Bounded pre-selection, gather all (1036, off by default) | 2026-12 | Same gather growth |
| Gather all (term, row) pairs | **Budgeted rarest-first gather + rescoring (proposed)** | 04-53 | ≈ constant: ≤ H heap hits + M detoasts |

Dynamic pruning in inverted-index engines (MaxScore, WAND, block-max WAND) is the standard idea: process rare terms fully, stop expanding common terms once they cannot change the top-k [ASSUMED: training knowledge, Turtle & Flood 1995 / Broder et al. 2003; not looked up this session]. A+R is a coarse SQL version: it stops expanding by budget, not by a score threshold, so it is not exact above the bound.

## Proposed pre-registered bench gate

Register before any gated run; do not change after a result.

- **Data:** the d3ff0431 generator, scales **63,000** and **630,000** chunks, one tenant, single-tenant schema; tokens `wlbk((2q+j) mod 20)`, q = 0..4, n = 3, 9, 13.
- **Settings:** `work_mem` 4MB (primary) and 7MB (medical value, secondary), `max_parallel_workers_per_gather` 0, `random_page_cost` 1.1, warm, median of 5 timed runs after 1 warm-up, `p_lexical_limit` 75, `p_dense_limit` 0, `p_candidate_limit` 500, `rag.lexical_gather_limit` = 50000.
- **G1 (scale, ts_rank_cd):** at 630k, 13 tokens, all 5 questions: median of the five medians ≤ **1,000 ms** and every question's median ≤ **2,000 ms** (measured Q50: 241 ms / 291 ms quiet, 304 / 357 ms contended; ≥ 3.3x and 5.6x margin).
- **G2 (scale, every cell):** at 630k, every (n, q) cell's median ≤ **3,000 ms**, at 4MB and at 7MB (measured Q50 worst: 636 ms quiet / 1,378 ms contended, 3 tokens q0-q1; 7MB 664 ms).
- **G3 (scale, BM25):** at 630k with `rag.bm25_first_pass_limit` = 1: 13 tokens median of medians ≤ 1,000 ms, every cell ≤ 3,000 ms (measured EB50: 291 ms; worst 877 ms).
- **G4 (quality, ts_rank_cd):** at 63k, top-75 set overlap with 1035 (setting unset) ≥ **68/75 in every one of the 15 cells** and median 75 (measured Q50: 75 in all 15; the fallback PA50 fails this with min 0).
- **G5 (quality, BM25):** at 63k, top-75 overlap with the 1036-bounded call (setting unset) ≥ 68/75 in every cell (measured EB50: 75 in all 15).
- **G6 (identity):** every 63k cell with Σ hits ≤ H (10 of 15 at H = 50k) returns rows, ranks and scores equal to the setting unset.
- **Report-only:** top-75 overlap with 1035 / 1036-bounded at 630k (measured Q50: 6 of 15 cells ≤ 13/75, see Mechanics 8; record it, do not gate on it until Open Question 5 is answered); overlap with the 1026 body (`rag.lexical_candidate_limit='0'`) at 63k (1035 itself scores 0-3 in 7 of 10 nine/thirteen-token cells, so it cannot be a pass criterion); the 7MB run; the 400 ms stage budget.

**Harness extension (description for the executor):** in `lexical-scale-run.py`, (1) record the top-75 chunk ids of the first (warm-up) call in a new `ids uuid[]` column of `bench_results` plus the `work_mem` used; (2) add variant **`e`** = `rag_bm25_search_chunks` with `rag.bm25_first_pass_limit = '1'` (1036 bounded), **`f`** = `hybrid_search_chunks` with `rag.lexical_gather_limit = $GATHER` (default 50000), **`g`** = variant `e` plus `rag.lexical_gather_limit = $GATHER`; (3) a `WORK_MEM` env (default 4MB) and a `REPS` env; (4) in `lexical-scale-bench.sh` a `gate` subcommand that prints the G1-G6 table and exits non-zero on a miss, and an `overlap <variant> <reference>` report. Load times this session: 63k load 9 s, GIN 16 s, stats 25 s; 630k load 85 s, GIN 183 s, stats 238 s (4 parallel loaders).

## Migration

- **Number:** take the next free number by scanning every origin branch at execution time (`git ls-tree` over `git branch -r`, as `scripts/ci/check-migration-numbers.mjs` enforces). Today's scan: 1034 (`similarity_floor_calibration`), 1035, 1036 are taken; Phase 9 (`origin/plan/phase-09`, D-50) holds candidates **1037-1041** ("the executor's scan decides") and plans no redefinition of either function. So 04-53 should start its scan at **1042** and push a placeholder per the project's placeholder rule if two branches race.
- **One common file, both modes**, not folded into the setup files, idempotent, one transaction, `NOTIFY pgrst, 'reload schema'`.
- **Bodies:** `hybrid_search_chunks` rebuilt on the **1035** body; `rag_bm25_search_chunks` rebuilt on the **1036** body. The only edits: declarations, the setting block, the gather loop, the `hit` source swap and the rescoring branch; dense query, signature, return type, filter text, grants (service_role only), `SECURITY INVOKER`, `VOLATILE`, empty `search_path` unchanged. Drop every overload by catalog lookup first (as 1035/1036 do).
- **Prechecks (55000):** `hybrid_search_chunks` prosrc contains `rag.lexical_candidate_limit` and `identifier-document-filter:begin` and `live-profile-filter`; `rag_bm25_search_chunks` prosrc contains `bm25-first-pass-bounded` and `rag.bm25_first_pass_limit` and `p_df_mode` is in proargnames. Message: `NNNN: apply 1035 and 1036 first`.
- **Markers for later prechecks:** a comment `/* lexical-gather-bounded */` in both bodies.
- **AGENTS.md lines (executor adds):** "After re-running 1026 (or a file whose rule re-runs it: 0932, 0936, 0938), re-run 1035, 1036 and then NNNN; after re-running 1035 or 1036, re-run NNNN; a later redefinition of `hybrid_search_chunks` / `rag_bm25_search_chunks` builds on the NNNN bodies." Also amend the 1035 and 1036 lines to point at NNNN as the newest body, and document the setting (unset = today; identity rule; `ALTER ROLE authenticator SET/RESET`).
- **Rollback:** re-run 1035 and 1036 (puts back their bodies); per session `RESET rag.lexical_gather_limit`.

## Tests the executor should write

New `tests/rag-db/lexical-gather-bounded.test.mts`, both modes (`createEmptyFixtureDatabase({ deploymentMode })`, tenant `s:default` / `u:<FIXTURE_USER_ID>`), fixture in the style of `bm25-first-pass-bounded.test.mts` (3,000 chunks of 600 generated tokens, `lexical_tsv` out of line, one live profile, lexstats built, `VACUUM ANALYZE` so `pg_stats` has elements), with a small H (e.g. 1,500) so truncation happens at PGlite size:
1. Non-vacuous: TOAST > 2,000 bytes for ≥ 90% of chunks; Σ_t count(t) for the broad question ≥ 3 x H; the narrow question's Σ ≤ H; `pg_stats` lists the common marker.
2. Unset, `'0'`, `''`, `'on'`, `'-5'`: hybrid result deep-equals the 1035 reference (setting unset) and BM25 (bounded on) deep-equals 1036 bounded; BM25 with `bm25_first_pass_limit` unset deep-equals the 1026 reference regardless of the gather setting.
3. Identity: narrow question (Σ ≤ H) with H set: rows, ranks, scores identical for both functions; also H = 1,000,000 on the broad question.
4. Bounded: broad question with H set: heap blocks of `document_chunks` (pg_statio `heap_blks_hit + heap_blks_read`) and TOAST blocks during the call ≤ a bound derived from H + M (e.g. `(H + M + cap) x 1.25` heap tuples-to-blocks), and far below the unset call; zero sequential scans; GIN index blocks (`pg_statio_user_indexes` for `idx_document_chunks_lexical_tsv`) below the unset call when the commonest term is skipped.
5. Shape: `p_lexical_limit` rows, ranks 1..n, non-increasing scores, every row a match; scores equal `ts_rank_cd(lexical_tsv, tsq, 1)` (hybrid) / exact BM25 (bm25) recomputed by id.
6. Rare-term retention: every reference row containing the rarest term is returned (as the 1036 test does).
7. Determinism: two calls with H set return the same rows.
8. Clamp: H below the cap behaves as H = cap; H above 1,000,000 behaves as 1,000,000 (or is ignored, per the chosen regex).
9. Parity: extend `bm25-filter-parity.test.mts` "matched-set parity" with the gather setting on (H above every case's Σ) for both functions and the access-group cases; with H below Σ on one case assert both functions return only ids that pass the filter (no leak). Extend `lexical-leg-bounded-rank.test.mts` and `bm25-first-pass-bounded.test.mts` to keep passing unchanged (they run with the setting unset).
10. Existing gates: schema-equality, `*grants*`, `*search-path*` (proconfig if a function-level SET is added), `access-canary-matrix` (144), `identifier-document-filter`, `lexical-cluster-df-search`, `live-profile-filter`.

## Lexstats task (real task in 04-53, independent of the gather bound; can execute first)

Orchestrator update: `rag_lexstats_rebuild` and `rag_lexstats_check` both hit 57014 under the 8 s PostgREST timeout on a 62,797-chunk tenant (legal, exec/10-12 680364dee), and plans 10-14, 10-17, 10-19 need BM25 statistics there. This section sizes the fix and recommends one.

### What the CLI does (read this session)
- `src/lib/rag/lexical/stats-cli.ts` `main` refuses without `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` and builds `createClient(...)` from `@supabase/supabase-js`: every call is a PostgREST RPC as `service_role`, so it runs under the role timeout (8 s, inherited from `authenticator` per the 1031 header). [VERIFIED: stats-cli.ts lines 362-380, 1031 header lines 5-9]
- `enable` (`runTenant`, lines 186-204): `enableTenantStats` (inserts the state row `building`, its own call), then, if the state is not `ready`, `rebuildTenantStats`, then `checkTenantStats`, and one more rebuild + check if the check is not clean. `rebuild` and `check` commands call the same two RPCs. [VERIFIED: stats-cli.ts 178-216; stats-admin.ts 93-127]
- The newest bodies: `rag_lexstats_rebuild(text)` and `rag_lexstats_check(text)` in `0905_lexical_cluster_df.sql` (lines 590-764 and 832+), first defined in 0902; no setup file defines them. Both are one or two big statements: `member AS MATERIALIZED (SELECT ... lexical_tsv FROM document_chunks WHERE tenant_key = $1 AND is_current AND status IN ('ready','variant') ...)` then unnest + `GROUP BY lexeme, profile, language` (the rebuild deletes the tenant's pending rows in the same statement, "one statement, one snapshot"). The check recomputes the same aggregate and full-joins it with `rag_lexical_df` and the pending deltas. `rag_lexstats_check` is `STABLE`. [VERIFIED: 0905]

### Measured (native PG 16.15, the bench data: 282 lexemes and 4,459 bytes of `lexical_tsv` per chunk; the legal chunks are lighter, 2.7 KB)

| Call | 63k | 630k |
|---|---|---|
| `rag_lexstats_enable` | 0.5-0.6 ms | - |
| `rag_lexstats_rebuild` (single call) | 11.8-12.3 s | **119.1 s** |
| `rag_lexstats_check` (single call) | 11.2-13.1 s | **116.6 s** |
| read part only (unnest + group by, one statement) | 6.7 s | - |
| one 5,000-chunk keyset page of that read (`ORDER BY id LIMIT 5000`) | 0.47 s | 0.40 s |

Positive falsification of the 8 s ceiling at 63k (`SET statement_timeout = '8s'`, superuser, same as the role timeout) [VERIFIED: local, output pasted from `lexstats-timeout.log`]:
```
SELECT public.rag_lexstats_rebuild('s:default');
ERROR:  canceling statement due to statement timeout
CONTEXT:  SQL function "rag_lexical_dl" statement 1 ... PL/pgSQL function public.rag_lexstats_rebuild(text) line 27 at SQL statement
Time: 8012.186 ms (00:08.012)
SELECT public.rag_lexstats_check('s:default');
ERROR:  canceling statement due to statement timeout
... PL/pgSQL function public.rag_lexstats_check(text) line 63 at SQL statement
Time: 8000.296 ms (00:08.000)
```
A function-level `SET statement_timeout = '120s'` alone does **not** help a plain SQL call that is already under an 8 s statement timer (same error after `ALTER FUNCTION ... SET statement_timeout = '120s'`: `Time: 8010.997 ms`), as the 1031 header says ("a SET on a function called from another function does not move the running statement's timer"). It helps only because PostgREST hoists it into the request transaction before the call. Simulating that order (`BEGIN; SELECT set_config('statement_timeout', <the function's proconfig value>, true); SELECT rag_lexstats_rebuild(...); COMMIT;`): rebuild succeeded in 11.8 s, check returned `clean: true` in 11.9 s.

### State left by the failed enable and recovery (verified at 63k)
Reproduced: `rag_lexstats_disable`, `rag_lexstats_enable` → `building`, rebuild under 8 s → 57014. Afterwards: state `building`, `rag_lexical_df` 0 rows, `rag_lexical_corpus` 0 rows, `rag_lexical_stats_pending` 0 rows (the whole rebuild is one transaction, so the timeout rolls everything back; nothing to clean). While the state row exists the chunk triggers (0905 lines 113-158: they insert pending rows only for tenants with a `rag_lexical_stats_state` row) add pending rows for every chunk change, and `rag_bm25_search_chunks` raises `lexical_stats_not_ready` (55000), which the app serves as the ts_rank_cd leg with `lexical_stats_unavailable` (no refusal). Recovery once the timeout is fixed: run `npm run rag:lexstats -- enable --tenant <key>` again: `enable` returns `building` (ON CONFLICT DO NOTHING), so the CLI rebuilds (the rebuild deletes the accumulated pending rows in its own snapshot), checks, and the state turns `ready`. Verified in SQL: `enable` → `building`, hoisted rebuild 11.8 s (63,000 chunks), hoisted check `true` in 13.1 s, state `ready`. No `disable` and no manual cleanup are needed.

### Options

| Option | What | Fits legal (62.8k) | Fits 630k | Cost / risk |
|---|---|---|---|---|
| **1. Function-level timeout (1031 pattern)** | Migration with only `ALTER FUNCTION public.rag_lexstats_rebuild(text) SET statement_timeout = '120s'` and the same for `rag_lexstats_check(text)`; no body change, no CLI change | Yes: 12 s measured here on heavier chunks; 120 s ≈ 10x margin | **No**: 119 s / 117 s measured | Smallest. Relies on PostgREST 12.2+ hoisting (already relied on by 1031/1032). CREATE OR REPLACE drops proconfig, so a re-run rule is needed. A long admin transaction holds back vacuum's xmin for up to 2 min |
| 2. Paged, resumable rebuild and check (1032 pattern, outcome `more`) | New state (cursor, run id, pending watermark), shadow df/corpus tables, one ≈ 5,000-chunk page per call (≈ 0.4-0.5 s read + upsert), final swap; same for check; CLI loops | Yes | Yes (≈ 126 pages) | Large: pending rows carry no chunk id (`rag_lexical_stats_pending` holds tenant, profile, language, sign, lexemes, dl), so a chunk changed ahead of the cursor would be counted twice (once by its page, once by its pending delta). Needs a chunk id on pending rows or a write freeze, plus the cluster corpus (0905 units ledger). Several migrations and tests |
| 3. Direct Postgres connection from the CLI | `pg` client with `SET statement_timeout` per session | Yes | Yes (no timeout) | Adds a database password/URL secret and a driver to the CLI path; the repo's admin CLIs all use the service-role RPC path; not hosted-friendly for operators |

### Recommendation
**Option 1 as the 04-53 lexstats task, now; option 2 as a Deferred note for tenants above ≈ 400k chunks.**
- Own migration number (taken by the scan at execution time; independent of the gather migration, so it can merge and be applied first). One common file, both modes, idempotent, not folded: `ALTER FUNCTION public.rag_lexstats_rebuild(text) SET statement_timeout = '120s'; ALTER FUNCTION public.rag_lexstats_check(text) SET statement_timeout = '120s';` with a 55000 precheck that both signatures exist (`to_regprocedure`), as 1031 does. Optional, same file: `rag_lexstats_cluster_enable` is trivial and needs nothing; `rag_lexstats_compact` / `rag_lexstats_compact_tenant` are already batch-bounded (`p_max_rows` 5,000) and need nothing.
- Value: 120 s gives ≈ 10x over the 63k measurement here (the legal tenant's chunks are lighter, its hosted CPU and cold TOAST reads may be 2-3x slower [ASSUMED]); 630k-chunk tenants (≈ 119 s here) would sit at the limit, hence the Deferred paging note. Do not go much higher: an HTTP proxy in front of PostgREST may end the request near 100-120 s [ASSUMED, not checked]; the transaction would still commit or roll back on the server, and the CLI's next `check` tells.
- Re-run rule for AGENTS.md: after re-running 0902 or 0905 (they CREATE OR REPLACE both functions and reset their SET clauses), re-run the new file. Also mention it on the Phase 4.4 line ("`npm run rag:lexstats` ... rebuild and check carry `SET statement_timeout = '120s'`").
- Tests (PGlite, both modes, in the style of `tests/rag-db/large-version-writer-timeout.test.mts`): catalog pin (`proconfig` of both functions contains `statement_timeout=120s`; PostgREST would hoist it); PostgREST-order behaviour test (set the 8 s role timeout, then `set_config('statement_timeout', <proconfig value>, true)` in the same transaction, then the call succeeds and the state is `ready`); recovery test (enable → state `building` with no df rows, then the CLI `enable` path via `runLexstatsCli` with an injected RPC client turns it `ready` and the check is clean); a re-run-guard test that the body files 0902/0905 alone leave proconfig empty (documents the re-run rule).
- Owner desk after merge: apply the migration on the legal and medical projects, then `npm run rag:lexstats -- enable --tenant <key>` (expect `rebuilds: 1`, `clean: true`); no disable first.
- Deferred note (separate plan): paged rebuild/check needs a chunk id (or old/new row key) on `rag_lexical_stats_pending` to make a multi-snapshot rebuild exact; size pages at 5,000 chunks (≈ 0.5 s read per call measured) and reuse the 1032 `more` outcome and CLI loop.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Hosted `max_parallel_workers_per_gather` is 2, so a parallel bitmap scan could run under the per-term LIMIT | Mechanics 5 | Low: the plan disables parallel workers for the gather anyway |
| A2 | `service_role` can read `pg_stats` rows for `document_chunks.lexical_tsv` on hosted Supabase | Pattern 1 | Medium: without rows every term has frequency 0, order falls back to lexeme order; still bounded, quality like PR50 |
| A3 | The synthetic corpus' cost profile (4.4 KB tsv, 2 rows per heap page) transfers to the legal/medical tenants | Comparison | Medium: real heap rows are wider (content, embedding), so fewer rows per page and more lossy pages; the bound still holds, absolute numbers move |
| A4 | Overlap with 1035 is the right quality proxy above the bound | Gate | Medium: real-population eval is still required before an owner sets the value (as for 1036) |
| A5 | PostgREST 12.2+ hoists a function-level `statement_timeout` on the hosted projects (1031 premise) | Lexstats task | Medium: if not hoisted, the 120 s clause has no effect (measured: a plain SQL call under 8 s still fails); verify once on the legal project with the CLI after applying |
| A8 | The legal tenant's rebuild/check take ≤ ≈ 40 s on hosted (12 s measured locally on heavier chunks) | Lexstats task | Medium: above 120 s the paged option is needed |
| A9 | No HTTP proxy in front of PostgREST ends a request well below 120 s | Lexstats task | Low-medium: the CLI would report a network error while the server finishes; the next `check` shows the state |
| A6 | Dynamic pruning literature (MaxScore/WAND) | State of the Art | None for the plan; context only |
| A7 | 3.15M projection: Q50 ≈ 0.4 s for 13 tokens and ≈ 1.1-1.5 s for 3 all-common tokens | Summary/Open questions | Medium: not measured; posting reads grow 5x (≈ 0.25 s for a 980k-row term) |

## Open Questions

1. **3.15M not measured this session.** Projection from per-hit costs: 13-token q0 gathers the two rarest terms (36.7k + 13.3k hits) and never reads the other eleven posting lists: ≈ 0.4 s; 3 all-common tokens: posting read of a 980k-row term ≈ 0.25 s + 50k lossy hits ≈ 0.65 s + rescoring ≈ 0.1 s ≈ 1.0-1.5 s. Recommendation: optional G7 at 3.15M (q0 and q4) in the executor's bench run if time allows.
2. **Weight estimates in multi-tenant tables.** The ts_rank_cd leg's rescoring weights for truncated terms use global `pg_stats` frequency x `reltuples`; with many tenants or 8.5 variant rows per live row (medical shape) this overestimates n for common terms. Only the order of weights matters; acceptable, but an option is to use `rag_lexical_df` when the tenant's statistics are ready.
3. **Value of H for production.** 50k is the bench value; the owner decides after the real-population ship check, as for `rag.bm25_first_pass_limit`.
4. **Should the bound also cover BM25 with `rag.bm25_first_pass_limit` unset?** Proposed: no (identity of the 1026 text when unset); operators who want both set both.
5. **Why the broadest 630k questions diverge from 1035 above the bound.** Q50, Q100, H=200k and M=10,000 all give 0/75 vs 1035 on q0/q1 (9 and 13 tokens) at 630k while the narrower questions match 75/75. Suspects: the 500th-place boundary of 1035's pre-selection falls inside a large tie group (rows with the same matched-term set have the same weight sum; ties broken by id over 600k rows) that a bounded pool cannot reproduce, or the estimated weights of skipped terms. Recommendation for the executor: in the bench, compare the 500-row candidate sets (not only the top 75) of 1035 and the bounded call for q0/13 tokens, and the tie-group size at the boundary, before choosing between "accept and gate on the real population" and a refinement (e.g. tie-break by the number of matched terms). This does not block the latency bound; it bounds how much the result may move for broad questions.


## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Native PostgreSQL 16 | bench gate (630k) | ✓ (`/usr/lib/postgresql/16`) | 16.15 | - |
| pgvector (apt) | bench schema | ✓ after `apt-get install postgresql-16-pgvector` | 0.6.x (no halfvec; the setup script stubs it) | - |
| python3.12 + psycopg2 | bench runner | ✓ after `apt-get install python3-psycopg2` (python3.12 only) | 2.9.9 | - |
| PGlite (tests/rag-db) | identity, bounds, parity tests | ✓ (repo dependency) | 0.5.17 | - |
| Disk | 630k bench DB | ✓ ~7 GB (630k), ~35 GB for 3.15M | - | skip 3.15M |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` via `node --import tsx --test` (rag-db, PGlite) |
| Config file | none; sharding `scripts/ci/test-shards.mjs` in `.github/workflows/pr-smoke.yml` |
| Quick run command | `node --import tsx --test tests/rag-db/lexical-gather-bounded.test.mts` |
| Full suite command | `node --import tsx --test --test-timeout=1800000 tests/rag-db/*.test.mts` (CI shards) |

### Phase Requirements → Test Map
| Req | Behavior | Test Type | Automated Command | File Exists? |
|-----|----------|-----------|-------------------|-------------|
| 04-53 default | unset = 1035/1036 results | PGlite unit | `node --import tsx --test tests/rag-db/lexical-gather-bounded.test.mts` | ❌ Wave 0 |
| 04-53 identity | Σ hits ≤ H ⇒ identical | PGlite unit | same | ❌ Wave 0 |
| 04-53 bound | heap/TOAST/GIN blocks bounded, no seq scan | PGlite unit | same | ❌ Wave 0 |
| D-14 parity | same ids both functions with gather on | PGlite | `node --import tsx --test tests/rag-db/bm25-filter-parity.test.mts` | ✅ (extend) |
| regressions | 1035/1036 tests unchanged | PGlite | `node --import tsx --test tests/rag-db/lexical-leg-bounded-rank.test.mts tests/rag-db/bm25-first-pass-bounded.test.mts tests/rag-db/access-canary-matrix.test.mts` | ✅ |
| scale gate G1-G6 | latency / overlap | native PG bench (manual, ~40 min) | `PGPORT=5544 bash scripts/rag/bench/lexical-scale-bench.sh gate` | ❌ (harness extension) |
| eval | paired differences zero (fixtures match < H) | eval | `npm run test-rag` (prechunked and ingest) | ✅ |
| lexstats task | proconfig pin, PostgREST-order 8 s then hoisted value succeeds, recovery from `building` via `runLexstatsCli` enable | PGlite | `node --import tsx --test tests/rag-db/lexstats-statement-timeout.test.mts` (name suggested) | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** the new test file plus `bm25-filter-parity` (≈ minutes).
- **Per wave merge:** rag-db batches `bm25-*`, `lexical-leg-*`, `hybrid-*`, `schema-equality`, `*grants*`, `*search-path*`, `access-canary-matrix`.
- **Phase gate:** full rag-db shards green, `npx next typegen && npx tsc --noEmit -p tsconfig.json`, `node scripts/ci/check-rag-boundary.mjs`, `node scripts/ci/check-migration-numbers.mjs`, bench gate G1-G6 recorded in a debug/bench record.

### Wave 0 Gaps
- [ ] `tests/rag-db/lexical-gather-bounded.test.mts` - default, identity, bound, shape, determinism, both modes
- [ ] bench harness variants `e`/`f`/`g`, ids column, `gate` subcommand
- [ ] `bm25-filter-parity.test.mts` gather-on case
- [ ] lexstats timeout test (catalog pin, hoisting order, recovery)

## Security Domain

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | - |
| V3 Session Management | no | - |
| V4 Access Control | yes | Unchanged tenant and access-group predicates inside the gather statement (same `v_lex_filter`/`v_filter`, same `$24`/`$31` slots); service_role-only grants; access-canary matrix |
| V5 Input Validation | yes | Tokens still pass through `rag_lexical_tsquery` / 1036 token filter; each term is quoted with `quote_literal(...)::tsquery`; the setting is regex-checked and clamped |
| V6 Cryptography | no | - |

| Pattern | STRIDE | Standard Mitigation |
|---|---|---|
| Cross-tenant leak through the gather | Information disclosure | The gather applies the full filter before LIMIT; the rescoring only reads rows already filtered; parity + canary tests |
| Leak through `pg_stats` | Information disclosure | Only frequencies of the caller's own query lexemes are read, used for ordering, never returned |
| Denial of service by broad questions | DoS | The bound itself; H clamped to ≤ 1,000,000 |

## Sources

### Primary (HIGH confidence)
- `supabase/migrations/1035_lexical_leg_bounded_rank.sql` lines 405-458 (read this session): `v_lex_cap_setting := pg_catalog.current_setting('rag.lexical_candidate_limit', true);` (407), `v_lex_cap := LEAST(GREATEST(v_lex_cap_setting::integer, p_lexical_limit), 100000);` (411), `v_lex_cap := LEAST(2000, GREATEST(500, 5 * p_lexical_limit));` (413), `'hit AS MATERIALIZED (SELECT q.term, m.mid FROM q CROSS JOIN LATERAL (SELECT c.id AS mid'` (434). [VERIFIED]
- `supabase/migrations/1036_bm25_first_pass_bounded.sql` lines 417-468: `v_pre_cap := LEAST(GREATEST(v_pre_setting::integer, p_candidate_limit), 100000);` (419), `'/* bm25-first-pass-bounded */ hit AS MATERIALIZED (SELECT q.tok, q.idf, m.mid ...'` (430), `'pre AS MATERIALIZED (SELECT hit.mid FROM hit GROUP BY hit.mid ORDER BY pg_catalog.sum(hit.idf) DESC, hit.mid LIMIT $32), '` (434). [VERIFIED]
- `src/lib/rag/backend/pgvector.ts` lines 218-220: `return Math.min(2000, Math.max(500, 5 * lexicalLimit));` [VERIFIED]
- `supabase/migrations/0905_lexical_cluster_df.sql` (`rag_lexstats_rebuild` 590-764, `rag_lexstats_check` 832+) and `0902` (`rag_lexstats_enable` 32-49). [VERIFIED]
- Local bench this session (prototype functions in the scratchpad, results table `r2` in databases `bench` and `b630`). [VERIFIED]
- `.planning/debug/lexical-leg-scale-bench.md`, `.planning/debug/bm25-first-pass-unbounded.md`, capacity report on `origin/exec/quick-retrieval-capacity`. [VERIFIED: read]

### Secondary (MEDIUM)
- PostgreSQL GIN documentation (bitmap-only scans, fastupdate pending list) [CITED: postgresql.org/docs/current/gin.html; not fetched this session, behaviour confirmed by EXPLAIN].

### Tertiary (LOW)
- MaxScore/WAND as prior art [ASSUMED].

## Metadata

**Confidence breakdown:**
- Mechanics: HIGH - measured with EXPLAIN at both scales and three `work_mem` values.
- Recommendation latency: HIGH at 63k/630k (measured), MEDIUM at 3.15M (projected).
- Quality: MEDIUM - synthetic corpus; overlap with 1035/1036 measured, real-population eval pending.
- Lexstats: HIGH for 63k and 630k timings, the 8 s failure and the recovery path (measured); MEDIUM for hosted timings and hoisting (not testable here).

**Research date:** 2026-12-06
**Valid until:** 2027-01-05 (stable; revisit if 1035/1036 bodies change)
