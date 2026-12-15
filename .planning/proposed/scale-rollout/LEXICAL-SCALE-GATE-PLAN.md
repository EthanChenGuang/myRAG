# Plan: a scale gate for the lexical leg

Written 2026-12-14 on branch `plan/scale-rollout` (base `main` at `f39932c5`). Planning only; nothing was run. This is the plan for one
quick task (offline, fixtures, USD 0) and one set of read-only owner-desk readings. It turns no bound on: setting
`lexical_gather_limit` or `bm25_first_pass_limit` on a site stays an owner decision after an eval gate on the real population (AGENTS.md).

## 0. 结论（给 owner）

1. 词法检索**没有**稠密检索那种“结果不够数”的问题：GIN 是精确索引，过滤条件写在 LIMIT 之前，别的租户、别的切块方案的行不会把
   本租户的结果挤掉。
2. 但它有同一类问题的**耗时版本**：GIN 只能做位图扫描，一个词的全部命中要先从索引里读出来，再逐行到表里检查过滤条件。
   只有旧索引（0401，只含 `lexical_tsv`）时，别的租户和别的切块方案的命中行也要全部读一遍再丢掉，耗时随“全表行数”增长，
   而不是随“本租户行数”增长。1045（btree_gin 组合索引，legal 已建）把租户和切块方案变成索引条件，这部分浪费就没有了。
3. 1045 之后仍然留在“扫描之后”的条件：`is_current`、`status`（1033 规定不能进任何索引）、访问组、范围标签、生效日期、文档类型。
   所以旧版本、失败版本、受限文档越多，词法检索越慢。这一项以前的压测没有测过（04-53 的压测只有一个租户、一套方案、所有行都通过过滤）。
4. 另一个没测过的点：`ts_rank_cd` 这一路在开启采集上限时，用全表的 `pg_stats` 词频决定“先读哪个词”，多租户、多方案的表里这个
   词频不是本租户的，超过上限时排序可能偏。
5. 计划：扩展现有压测脚本，按 1x、3x、10x 加上“多租户、第二套方案、旧版本、受限行”四个维度测 12 个格子，先登记阈值再跑；
   同时在四个站点各读 6 个只读读数，决定哪个站点需要先建 1045。

## 1. Does the lexical leg have the dense leg's problem?

Read from the function bodies (`1043_lexical_gather_bounded.sql`, `1045_lexical_narrow_gin.sql`) and the bench records.

| Question | Dense leg (before 1051) | Lexical legs |
|---|---|---|
| Is the index approximate, with a fixed candidate list cut before the filter? | yes: HNSW returns `ef_search` candidates, then tenant, profile, `is_current`, `status` are tested | **no**: GIN returns every match; the full filter text is part of the same query, in front of every `LIMIT` (1035 cap, 1036 first pass, 1043 gather: `... AND c.lexical_tsv @@ q.tsq LIMIT <budget>` "under the full filter text") |
| Can rows of another tenant or profile make the caller's result shorter? | yes (median 24 of 75 in the bench, 64 of 75 on medical) | **no**. With H set, the budget counts rows that passed the filter, so foreign rows do not use it up |
| Can they make the caller's search slower? | yes (a larger index to walk) | **yes, and without bound**: a GIN index has no ordered scan, so the whole posting list of a term is turned into a bitmap before the first heap row is checked, and every row the index conditions did not exclude is fetched from the heap and tested |
| What the index conditions exclude | – | with 0401 only: nothing but the term. With 1045: `tenant_key` and `chunking_profile_id` too |
| What stays a heap filter whatever the index | – | `is_current` and `status` (1033 forbids them in any index of `document_chunks`), access groups, scopes, effective dates, doc types, document ids, the language clause |

So the answer is: **no under-return, but the same filter-after-scan cost**, in three layers.

- **L-a, other tenants and other profiles**, where 1045 is absent or the planner does not take it. Legal has 1045; finance skipped it
  (`12-LIVE-RECORD.md`: "1045 finance: skipped"); medical and general are not recorded. Medical is the worst shape: about 178k rows of a
  second profile beside 45k served ones, 3 tenants. Plan 11-21 will put a second tenant with the same corpus on finance.
- **L-b, rows of the caller's own tenant and live profile that the filter drops**: non-current, failed, deleted and superseded versions
  that still carry `lexical_tsv`, and rows the caller's access groups do not cover. No index can exclude the first group. It grows with
  every re-ingest.
- **L-c, statistics of the wrong population**: under H the `ts_rank_cd` leg orders terms rarest first by `pg_stats` element frequencies
  of `document_chunks.lexical_tsv`, and estimates the document frequency of a cut term from `pg_stats` × `reltuples` [REPO 1043 header].
  Those are whole-table numbers (every tenant, profile and version). The BM25 leg uses the tenant's stored idf and is not affected.

What the existing evidence covers: `lexical-gather-bound-bench.md` (04-53) measured 63k and 630k chunks with **one tenant, one live
profile, every chunk passing the filter**; the capacity report measured the medical shape before 1045 and before the bounds. Neither
measured L-a with 1045, L-b, or L-c. The 10x numbers that exist (unbounded 0.7 to 5.5 s, bounded 247 to 479 ms at 630k) are therefore
the best case for a multi-tenant site.

Also to watch, from the same bench: at `work_mem` 4 MB the bitmaps went lossy at 630k (2.3 to 5.5 s against 0.7 to 4.7 s at 7 MB). A
lossy page is rechecked row by row, including rows of other tenants on it. Medical runs `work_mem` 5 MB.

## 2. Offline measurement (quick task, fixtures, USD 0)

Branch `exec/quick-lexical-scale-gate`. It extends `scripts/rag/bench/lexical-scale-*` (setup, load, run, gate) with four parameters and
adds nothing to product code. Native PostgreSQL 16, the 04-53 machine settings, both deployment schemas where the shape needs tenants
(multi-tenant setup file plus every migration in order, 1045 and 1051 to 1053 included). The gates below are committed before the first
gated cell, and the gate script re-checks that the plan file is unchanged (the 04-53 pattern).

**Unit.** 1x = 45,000 live chunks for the caller (the size of legal, finance and medical's served profile). 3x = 135,000, 10x = 450,000.

**Parameters of a cell.**

| Parameter | Values |
|---|---|
| scale | 1x, 3x, 10x (the caller's live chunks) |
| other tenants | T1: none. T2: one more tenant of the same size and vocabulary (the 11-21 shape). T10: nine more, the caller holds 10% |
| second profile | P1: none. P5: `variant` rows of a second profile, 4 per live chunk (the medical shape) |
| dropped rows of the caller | N0: none. N50: one non-current generation of the same size (half of the caller's rows with `lexical_tsv` are not current). A50: half of the caller's current rows carry an access label the caller lacks, `RAG_DOC_ACCESS_GROUPS` arguments sent |
| index | I0: 0401 only. I1: 0401 and 1045 |
| bounds | B0: none (1035 and 1036 texts). B1: `rag.lexical_gather_limit = 50000` and `rag.bm25_first_pass_limit = 1` |

**Registered cells** (12; each at `work_mem` 4 MB and 5 MB, both lexical legs, the 04-53 queries: 3, 9 and 13 tokens, 5 queries,
1 warm-up and 5 timed, planner settings left alone: no `enable_seqscan = off`):

| Cell | Shape | Purpose |
|---|---|---|
| S1, S3, S10 | T1 P1 N0 I1 B1 at 1x, 3x, 10x | the solo reference at each scale (and a repeat of 04-53 at 1x and 10x) |
| A3, A10 | T2 P1 N0 **I0** B1 at 3x, 10x | L-a without 1045: finance after 11-21 as it stands today |
| B3, B10 | T2 P1 N0 I1 B1 at 3x, 10x | L-a with 1045 |
| C3, C10 | T10 P5 N0 I1 B1 at 3x, 10x | the medical shape with 1045 |
| D3, D10 | T1 P1 **N50** I1 B1 at 3x, 10x | L-b, non-current rows |
| E3 | T1 P1 **A50** I1 B1 at 3x | L-b, access groups |

Report-only companions (one timed run each, never gated): every registered cell again with B0; C10 with I0.

**Measured per cell.** p50 and p95 per leg and token count; the ids, ranks and scores of the warm-up call; `EXPLAIN (ANALYZE, BUFFERS)`
of the gather statement of one query per token count, from which: the index used, bitmap rows, exact and lossy heap blocks, rows removed
by the filter, and the **waste ratio** W = heap rows fetched / rows that passed the filter; Σ hits (the 04-53 definition) to know which
side of H the query is on.

**Gates.**

| Id | Rule | Kind |
|---|---|---|
| LS-1 | Result identity: for every query of B, C, D, E cells whose Σ hits is at most H, the rows, ranks and scores equal those of the S cell of the same scale restricted to the same passing rows (0 differences). Foreign and dropped rows change nothing | gate |
| LS-2 | Index choice: in every I1 cell the gather statement reads `idx_document_chunks_lexical_tenant_profile` (counter delta above 0) and not the 0401 index, with the planner left alone, at every scale | gate |
| LS-3 | Isolation from other tenants and profiles: p95 of B and C cells is at most 1.25 × the S cell of the same scale + 10 ms, per leg and token count | gate |
| LS-4 | Dropped rows: p95 of D and E cells is at most 1.5 × the S cell + 25 ms; W is recorded | gate; a FAIL is a finding with the options of section 4, not a defect of 1045 |
| LS-5 | Budget: with B1, p95 of every I1 cell is at most 250 ms at 1x and 3x and at most 400 ms at 10x (the chat search budget of `eval/config/latency-budgets.json`, which the dense leg shares in the same call) | gate |
| LS-6 | Lossy bitmaps: no I1 cell at 1x or 3x reports lossy heap blocks at `work_mem` 4 MB | gate; 10x report-only |
| LS-7 | Wrong-population statistics (L-c): for `ts_rank_cd` queries above H in B and C cells, overlap@75 with the S cell's result for the same query is at least 0.90 | gate; a FAIL proposes a per-tenant term order (the stored df where lexical statistics exist) as a follow-up |
| LS-8 | A cells (no 1045): the factor against B is recorded | report-only: it is the measured reason to build 1045 on a site |

Verdict line of the gate script: `lexical scale gate: PASS` or `FAIL (<ids>)`. A fixture PASS proves the mechanism at these shapes; it
is not the real-population gate the bounds need before a site turns them on.

**Cost and time.** USD 0, no hosted database, no paid call. Loading 630k rows took 124 s, the GIN 170 s and the statistics 284 s in
04-53; the largest cell here (C10: 450k live, 1.8M variant, nine other tenants) is about ten times that. Estimate 3 to 5 hours of
machine time in all, run as one process at a time. If C10 does not fit the bench machine's disk or RAM, it is run at 5x and named so
before the run, not after.

## 3. Owner-desk readings (read-only, per site)

Sent with `read_only: true` (medical, legal, finance: Management API; general: the Supabase connector, after the owner names the
production project). Counts, sizes, times and hashes only. They need no approval; none writes.

| Id | Reading | Statement (sketch) | Decides |
|---|---|---|---|
| RL-1 | Lexical indexes and bounds | `pg_index` for `idx_document_chunks_lexical_tsv` and `idx_document_chunks_lexical_tenant_profile` (valid, bytes); `btree_gin` in `pg_extension`; rows of `rag_runtime_settings`; `current_setting('work_mem')`; the 1043 marker `lexical-gather-bounded` in both search functions | whether 1045 and the bounds exist on the site |
| RL-2 | Row classes with lexical text | `SELECT left(md5(tenant_key), 8), chunking_profile_id, is_current, status, count(*) FROM document_chunks WHERE lexical_tsv IS NOT NULL GROUP BY 1, 2, 3, 4` | the site's shape in the terms of section 2: tenant shares (T), profile shares (P), the non-current share inside the live profile (N). A site whose N is above 0.3 is in the D cells' territory |
| RL-3 | Which GIN index real traffic uses | `pg_stat_user_indexes` (`idx_scan`, `idx_tup_read`) of the two indexes, read twice 24 hours apart | LS-2 on the real planner; a 1045 index that is never scanned is a finding |
| RL-4 | Cost of the search functions | `pg_stat_statements` for `hybrid_search_chunks` and `rag_bm25_search_chunks`: calls, mean, stddev, max, `shared_blks_read` per call (the query text column is not selected) | whether the leg is already near the budget and whether it is cache-bound |
| RL-5 | One plan per site | `EXPLAIN (ANALYZE, BUFFERS)` of the gather query shape for three token sets taken in SQL from the tenant's most common lexemes (`pg_stats.most_common_elems`), tenant key and terms selected in SQL and never printed; the record keeps the index name, row counts, lossy blocks, W and the time | the site's W, to place it against the D and E cells |
| RL-6 | Leg timing through the product function | from psql, rolled back (the function creates a temporary table): `hybrid_search_chunks` with `p_dense_limit => 0`, 20 fixed samples built from stored chunks' own lexemes (3, 9, 13 tokens), p50 and p95; then the same samples with `set_config('rag.lexical_gather_limit', '50000', true)` and compared row by row | the site's lexical p50/p95 against 400 ms, and the identity of the bound on the real population without setting any row (a session setting wins over the table row) |

RL-6 is the only one that needs psql (the owner's machine or a session with the owner's go for a rolled-back transaction); the others go
through the read-only endpoint.

## 4. What the results lead to

| Result | Next step (each its own owner decision) |
|---|---|
| RL-1: 1045 absent and RL-2 shows more than one tenant or profile with lexical text (expected: finance after 11-21, medical) | build 1045 with `CREATE INDEX CONCURRENTLY` by its `OWNER-APPLY.md` (quick 261208-lpgin), then RL-3. On finance before plan 11-21 loads the second tenant, next to W-21-4 |
| LS-3 PASS and RL-3 shows the 1045 index in use | other tenants and profiles do not slow the leg; no further work for L-a |
| LS-2 or RL-3 FAIL (the planner keeps the old index) | finding: compare costs; candidate fix is dropping the 0401 index once 1045 is valid (the optional step of that hand-off), measured on fixtures first |
| LS-4 FAIL, or a site's N above 0.3 | purge stale versions (`npm run rag:chunking -- purge --stale`, report first), then RL-2 and RL-6 again. No index can carry `is_current` (1033) |
| LS-5 FAIL at 10x with B1 | the lexical leg leaves the budget before the dense leg does at that shape; input to stage 3 of `VECTOR-SCALE.md` (an external backend serves both legs) and to `RAG_LEXICAL_DF_CUTOFF` (quick 261208-ldc), each behind its own gate |
| LS-7 FAIL | follow-up: order terms by the tenant's stored df in the `ts_rank_cd` leg where statistics exist |
| RL-6: bound on equals bound off for all 20 samples, and LS-1 PASS | the site is ready for the registered real-population gate of the bounds (AGENTS.md, "Bounded lexical gather"); this plan does not run it |

## 5. Limits

- Synthetic vocabulary (280 pool words plus markers): term frequencies are flatter than Italian, Chinese or English text. RL-5 and RL-6
  are the check on real text.
- The bench machine (4 cores, `fsync` off, everything cached) is faster than Micro or Small; the capacity report found ranking cost per
  row within about 10% of the medical database, but a cold cache is not reproduced. LS-5 is therefore a necessary condition, not a promise.
- Access-group filtering is one of several heap filters; scopes, effective dates and the identifier filter are not given their own cells.
- External backends (Weaviate, Qdrant) and the Python runtime are out of scope.

## Sources

`supabase/migrations/1035`, `1036`, `1043_lexical_gather_bounded.sql`, `1044_lexical_gather_default.sql`, `1045_lexical_narrow_gin.sql`;
`.planning/debug/lexical-gather-bound-bench.md`; `.planning/quick/261206-rcap-retrieval-capacity/capacity-report.md`;
`.planning/quick/261208-lpgin-lexical-narrow-gin/SUMMARY.md` and `OWNER-APPLY.md`; `.planning/quick/gather-limit-default/EVAL-SUMMARY.md`;
`.planning/quick/261208-ldc-lexical-df-cutoff/261208-ldc-SUMMARY.md`; `.planning/research/VECTOR-SCALE.md` (section 2, "Not in the table");
`.planning/proposed/v6.0-domain-sites/phases/12-halfvec-vector-storage/12-LIVE-RECORD.md`; `AGENTS.md` section 6 (Phase 4.4).
