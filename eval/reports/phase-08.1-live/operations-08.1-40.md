# Operations, plan 08.1-40 (BM25LAT)

Every call made by this plan, one line each. This session made no remote call: no live site, no Preview, no remote database; line 2 is the owner's.

| # | date | step | target | call | result |
|---|---|---|---|---|---|
| 1 | 2026-12-14 | task 1, read script local run | local PostgreSQL 16.15, cluster port 5544, database `bench` (container only) | `psql -f configs/bm25lat/owner-desk-read.sql`, three times | pass |
| 2 | 2026-12-14 | task 2, owner-desk read (the owner's step) | Supabase fsgaeysipkukqoocgzbx (medical), psql through the session pooler | `psql -f configs/bm25lat/owner-desk-read.sql`, once, by the owner; output relayed by the orchestrator | completed, ROLLBACK |
| 3 | 2026-12-14 | task 3, free read LIVE-40 (approved by the orchestrator) | Supabase fsgaeysipkukqoocgzbx, Management API | GET billing/addons; database/query read_only: rag_runtime_settings rows, the two search function bodies (markers, proconfig), lexical stats state and pending count, active queries over 60 s | ci_small; row present; 1044 and 1046 in place; ready, 0 pending; 0 long |

## Read script local run (task 1, step 4)

read script local run: pass (S1 1 row, S3 24 rows, S4 and S5 one plan each, ROLLBACK; 0 errors; about 13 s)

Bench: `scripts/rag/bench/lexical-scale-setup.sh` (single-tenant setup plus every migration through 1053, halfvec stubbed to vector as in plan 04-53), `lexical-scale-bench.sh init`, `load 0 35000` with `LETTERS=1` (letters-only synthetic tokens), `index`, `stats` (state ready, check clean); 2,058 chunks given a synthetic vector so S2 finds a stored vector. One tenant, profile `legacy`. Settings: shared_buffers 2GB, work_mem 4MB, JIT off, no parallel workers, fsync off. 4 cores, 15 GB RAM.

### Fixes to section S (what is measured does not change)

1. `BEGIN READ ONLY` replaced by `BEGIN ISOLATION LEVEL READ COMMITTED` with `SET TRANSACTION READ ONLY` right after S2. Cause: `hybrid_search_chunks` (the `ts_rank_cd` cells) runs `CREATE TEMP TABLE pg_temp._hybrid_eff_profile ... ON COMMIT DROP` on every call; in a read-only transaction the first `1_ts_rank_cd` call stops with `cannot execute CREATE TABLE in a read-only transaction` and S2 to S5 never run. That temporary table is the only write; the script still ends with ROLLBACK, and S3 to S5 run read-only.
2. `DROP TABLE IF EXISTS pg_temp._hybrid_eff_profile` before each timed or warm-up call in S2. Cause: the table lives until the end of the transaction, so a second `hybrid_search_chunks` call in the same transaction would stop with "relation already exists". It is outside the timed interval.
3. `SET LOCAL client_min_messages = 'warning'` so the drop's NOTICE does not fill the owner's screen.

No-write check: the sum of `n_tup_ins + n_tup_upd + n_tup_del` over every non-temporary user table was 137146 before and after a full run; `rag_runtime_settings` rows 0, `pg_db_role_setting` rows 0 and no `_hybrid_eff_profile` relation after the run. Settings are changed only by `set_config(..., true)` and `SET LOCAL` (transaction-local).

Output check: S1 prints marker names, index names, sizes and server settings; S3 prints counts and milliseconds; the EXPLAIN plans show `Function Scan on rag_bm25_search_chunks` without arguments. No lexeme, tenant key, chunk text or vector appears in the output (checked by search for the bench token prefix and the tenant key: 0 hits).

### Bench timings (indicative only: synthetic corpus, local machine; not a medical-site number)

Median of five timed calls after one warm-up, ms. Tenant chunks 35,000.

| set | variant | tokens | matches | median | min | max | same_as_bm25_unset | same_as_ts |
|---|---|---|---|---|---|---|---|---|
| W | 1_ts_rank_cd | 6 | 16998 | 78.0 | 74.6 | 84.0 | 0 | 75 |
| W | 2_bm25_unset | 6 | 16998 | 352.0 | 336.2 | 389.0 | 75 | 34 |
| W | 3_bm25_fp_cap | 6 | 16998 | 127.9 | 127.5 | 139.8 | 75 | 34 |
| W | 4_bm25_fp_2000 | 6 | 16998 | 177.7 | 164.9 | 200.1 | 75 | 34 |
| W | 5_bm25_fp_cap_cand100 | 6 | 16998 | 80.8 | 73.1 | 89.6 | 46 | 16 |
| W | 6_bm25_unset_cut020 | 4 | 16998 | 144.4 | 144.1 | 151.6 | 75 | 34 |
| W | 7_bm25_fp_cap_cut020 | 4 | 16998 | 88.9 | 87.8 | 91.4 | 75 | 34 |
| W | 8_ts_rank_cd_cut020 | 4 | 16998 | 23.9 | 23.6 | 24.4 | 34 | 75 |
| M | 1_ts_rank_cd | 6 | 3885 | 22.3 | 22.0 | 24.8 | 0 | 75 |
| M | 2_bm25_unset | 6 | 3885 | 141.3 | 140.7 | 161.9 | 75 | 31 |
| M | 3_bm25_fp_cap | 6 | 3885 | 89.9 | 84.8 | 99.8 | 75 | 31 |
| M | 4_bm25_fp_2000 | 6 | 3885 | 121.5 | 117.3 | 130.7 | 75 | 31 |
| M | 5_bm25_fp_cap_cand100 | 6 | 3885 | 28.1 | 27.0 | 29.3 | 63 | 19 |
| M | 6_bm25_unset_cut020 | 6 | 3885 | 136.8 | 135.8 | 166.7 | 75 | 31 |
| M | 7_bm25_fp_cap_cut020 | 6 | 3885 | 83.6 | 83.2 | 89.4 | 75 | 31 |
| M | 8_ts_rank_cd_cut020 | 6 | 3885 | 20.5 | 18.9 | 21.0 | 31 | 75 |
| R | 1_ts_rank_cd | 2 | 124 | 5.2 | 4.7 | 7.7 | 0 | 75 |
| R | 2_bm25_unset | 2 | 124 | 22.8 | 22.6 | 23.7 | 75 | 63 |
| R | 3_bm25_fp_cap | 2 | 124 | 21.2 | 20.8 | 21.5 | 75 | 63 |
| R | 4_bm25_fp_2000 | 2 | 124 | 22.3 | 21.9 | 28.9 | 75 | 63 |
| R | 5_bm25_fp_cap_cand100 | 2 | 124 | 17.2 | 17.1 | 17.4 | 63 | 63 |
| R | 6_bm25_unset_cut020 | 2 | 124 | 20.9 | 20.8 | 22.7 | 75 | 63 |
| R | 7_bm25_fp_cap_cut020 | 2 | 124 | 20.4 | 20.4 | 20.7 | 75 | 63 |
| R | 8_ts_rank_cd_cut020 | 2 | 124 | 5.1 | 4.3 | 5.1 | 63 | 75 |

S4 (W, first pass unbounded): 339 ms, shared hit 358,440 buffers. S5 (W, bounded at the cap): 128 ms, shared hit 28,193 buffers. All buffers were hits (warm 2 GB cache); the medical read will show shared reads.

### Limits found on the local run

- `matches` is counted on the full token set, also for the cut020 variants (their `tokens` column shows how many tokens were kept).
- A set can hold fewer than six tokens when two target shares pick the same lexeme (R held 2 here); `tokens` shows the count.
- The ts_rank_cd cells include the temporary-table create of `hybrid_search_chunks`, as production calls do; the bm25 cells do not have it.
- The profile literal `openai-3-small-1536` is kept; the owner checks the medical site's active embedding profile first (plan, known limits).
- `rag_bm25_search_chunks` and `hybrid_search_chunks` are service-role-only; the owner runs the script as `postgres` (the function owner) in psql.

## Label BM25LAT, task 3 (one line per call; ids, names and counts only; no value of a secret)

- 2026-12-14 transition check (arm procedure step a): registration ok at gates commit 6e430e78; no operations log on any origin branch ends with an open `deployment lock: taken` (all origin branches scanned)
deployment lock: taken
- 2026-12-16 storage fsgaeysipkukqoocgzbx, GET 4 objects of eval-artifacts/medical/phase-08.1 (golden-v1.jsonl, golden-v1.goldenitem.jsonl, baselines/ref-a.json, ref-b.json) through the proxy-held read credential, to git-ignored paths: hashes a98e513b, a6548201, c8f0d6ba, fc5268f4 as registered
- 2026-12-16 vercel rag-med, GET env list for branch owner-test/08.1-09-rebase (no decrypt): 30 entries, equal in names and values to the BM25ISO restore state; RAG_EVAL_SECRET updated by the owner (value not read)
- 2026-12-16 vercel rag-med, PATCH protection-bypass: automation bypass generated (note 08.1-40 BM25LAT; value private); to be revoked after the run
- 2026-12-16 vercel rag-med, PATCH 5 branch-scoped entries (owner-test/08.1-09-rebase) to state V1c = V1b (configs/v1c-bm25-bounded.json: RAG_CITATIONS false, RAG_RERANKER voyage, RAG_SUPPORTED_LANGUAGES en,zh,it, RAG_PRIMARY_LANGUAGE en, RAG_QUERY_TRANSLATE true); RAG_LEXICAL_SCORING bm25, _B 0.75, _K1 1.2 already set; every other key at the file's value
- 2026-12-16 vercel rag-med, POST redeploy of dpl_A1agrs9S -> dpl_4P1pE4wLdpRzRVfTrPmeGJLZM3S3 (preview, f694c327, state V1c)
- 2026-12-16 vercel rag-med, PATCH RAG_EVAL_SECRET (Preview, branch owner-test/08.1-09-rebase only) to a session-held value, on the owner's approval typed in this session; the value passed once through the Vercel connector call (the API token is refused for the team scope); value not in git; to be deleted or re-set by the owner at cleanup
- 2026-12-16 vercel rag-med, cancel dpl_4P1pE4wL (still queued, env older than the rotation); POST redeploy of dpl_A1agrs9S -> dpl_DAK3Bz5fquqcMpAx9jyLRwoUMCBD (preview, f694c327, state V1c)
- 2026-12-16 vercel rag-med, dpl_DAK3Bz5f READY (waited about 25 min in the team build queue)
- 2026-12-16 runner BM25LAT probe (1 item, dpl_DAK3Bz5f): effective_config_hash 37eef139 (equals V1b, G40-4); search detail lexical_scoring_bm25; rerank Voyage; injection mode drop, 0 detectors unavailable; about $0.002
- 2026-12-16 cap check before the run: spend so far about $0.002 + $0.82 (upper bound) <= $1.00
- 2026-12-16 runner V1c (476 items, dpl_DAK3Bz5f): valid; lexical_scoring_bm25 on 476 of 476, rerank Voyage rerank-3 on every item, injection mode drop, 0 detectors unavailable; local: rag_eval.paired against ref-b.json and ref-a.json (private)
- 2026-12-16 vercel rag-med, PATCH 5 branch-scoped entries back to the general Preview values (RAG_CITATIONS true, RAG_RERANKER none, RAG_SUPPORTED_LANGUAGES it,en, RAG_PRIMARY_LANGUAGE it, RAG_QUERY_TRANSLATE false); redeploy of dpl_DAK3Bz5f -> dpl_2YzSs44PDT8K49h9zBD1XacJW43H (restore state)
- 2026-12-16 runner restore probe (1 item, dpl_2YzSs44P): served values equal to the step-1 read (reranker disabled, citations true, languages it,en / it, translate false)
- 2026-12-16 vercel rag-med, PATCH protection-bypass: the BM25LAT bypass revoked (none left)
- 2026-12-16 Supabase fsgaeysipkukqoocgzbx, Management API read_only: rag_runtime_settings holds one row bm25_first_pass_limit=1 after the run
- 2026-12-16 usage (as BM25ISO's basis): 478 embedded queries (USD 0.0003) and 477 Voyage-reranked queries at the 75-candidate cap of about 452 tokens at USD 0.05 per million (USD 0.8085, upper bound); total USD 0.8088
- 2026-12-16 left for the owner's cleanup: rag-med Preview RAG_EVAL_SECRET (branch owner-test/08.1-09-rebase, entry 0XLJviujBjPjzBKH) holds the session-held value: delete or re-set it
deployment lock: released
