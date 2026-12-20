# Phase 4.4 live record (plan 04.4-15)

Eval project only: the medical site's Supabase project (project ref sha256 `e95399923d23f5a02b0a37291bdbd378c8bfa026ca780ee7c51f753a5c1e929d`), never another site and never
production traffic. Tenant keys appear here only as sha256. Raw reports with ids stay under the git-ignored
`eval/reports/phase-04.4-live/inputs/`; this file holds metrics, counts, plan text and decisions only.

## Task 1: readiness gate (2026-12-20)

Gate command (plan 04.4-15 Task 1): SUMMARYs 04.4-14, 04.4-16 and 04.4-19 present; `eval/decisions/04.4-lexical-scoring.md`
reads `not_flipped`; `uv run --directory eval python -m rag_eval.lexical_compare --help` exits 0. Result: **pass**
(branch `exec/04-52-prep`, base main `1b6e8f1f`).

Tools present: `rag_eval.lexical_compare` (`--arm`, `--base-url`, `--from-reports`, `--lexical-leg-dir`, `--k1`, `--b`,
`--df-mode`), `eval/harness/lexical-leg-run.mts` (`--golden`, `--tenant`, `--k1`, `--b`, `--df-mode`, `--profile`; makes no
embedding call, it reads the lexical RPCs with the service role), `scripts/rag/bench-lexical-bm25.mts` (`--chunks`,
`--database-url-env`, throwaway tenant removed at the end). Command order for the RRF arms: `handoffs/04.4-13-live-comparison.md`
(one deployment state per arm: a live run never takes a run-config env).

Known live state from the repository records (not re-read in this session; nothing was queried):
- `.planning/debug/medical-lexical-latency.md` (2026-12-04): the medical database carried the 0936 `hybrid_search_chunks`
  body and the 0938 `rag_bm25_search_chunks` body, so 0900 to 0905 and 0938 were applied there; a BM25 compare attempt on
  the medical preview then timed out on 145 of 320 dev questions (unbounded lexical leg). Migrations 1026, 1035, 1036,
  1043, 1044, 1046, 1048, 1051, 1052, 1059 and 1063 bound that leg; whether each is on the medical database is checked
  read-only at the start of Task 2.
- Finance ladder (plan 11-11, branch `exec/11-11-r6`, `eval/reports/phase-11-live/site-ladder.md`): the lexical rung
  (`ts_rank_cd`, RRF with dense) was shown worse than dense alone overall and on zh and en; its BM25 rung was not run
  (owner decision 18 (b), carried by plan 11-21); the leader has no lexical leg. Bearing on this plan: the comparison
  here is `bm25` against `ts_rank_cd`; a flip of the shipped default would also need the RRF arm with `bm25` not to lose
  to dense alone on the site where it would serve. Finance is not this plan's eval project; its BM25 rung stays with 11-21.

## Read-only check of the medical database (2026-12-20T16:5xZ)

Allowed by the orchestrator under the owner's standing instruction; catalog and SELECT queries only, through the Management
API with `read_only: true`, no service-role key, nothing written.

- Present (body or object markers): 0900 to 0904 tables (4 of 4), 0905 cluster tables (2 of 2), 0938 (`p_df_mode`), 1026
  (live-profile index and body test), 1035, 1036, 1043, 1044 (table and fallback lines), 1046 (`statement_timeout=15s` on both
  search functions), 1048 (`p_dense_storage`), 1051, 1052, 1057 (runs table), 1059, 1062, 1063. One overload each of
  `hybrid_search_chunks` and `rag_bm25_search_chunks`. Lexical indexes on `document_chunks`:
  `idx_document_chunks_lexical_tsv`, `idx_document_chunks_live_profile`, `idx_document_chunks_lexical_tenant_profile`.
- `rag_runtime_settings`: no row (gather bound, first-pass bound, term order and rescoring switch all unset: the unbounded
  1035/1036 statements serve unless a session setting is given).
- Lexical statistics: one tenant (sha256 `e65967d2...3d8b`), raw `ready` (rebuilt 2026-11-30, compacted 2026-12-13),
  `cluster_status` null; 15,435 pending rows not yet compacted; no open paged run; 66,040 chunks with lexical text.
- Duplicate clusters: 0 rows in `rag_dup_clusters`; cluster units 0, cluster dirty 0.
- Consequence for Task 3: before the raw arms, `npm run rag:lexstats -- compact --tenant <key>` then `check` (owner, DB
  write); before the cluster arms, `npm run rag:dup-clusters` and `rag:lexstats -- enable --cluster` then `check --cluster`
  (owner, DB writes). Task 2's migration presence is confirmed; its re-apply and anon/authenticated refusal calls remain.

## Outcome per task (2026-12-20)

- Task 1: done (readiness gate passes, above).
- Task 2: not done. Migration presence on the medical database is confirmed read-only (above); the re-apply and the anon
  and authenticated refusal calls were not run. Reason: owner decision keep `ts_rank_cd`; live arms and the 1M-row load
  not run in this window; the bulk load belongs on a scratch Postgres if ever run.
- Task 3: not done (no statistics compaction, no clusters, no lexical-leg or RRF arms; near-duplicate coverage: NOT
  MEASURED, near-duplicate coverage (cluster): NOT MEASURED). Same reason.
- Task 4: not done (no 30000/300000/1000000-chunk benchmark, no EXPLAIN on the eval tenant, no search-stage reading of
  `bm25` runs). Same reason.
- Task 5: decision recorded: keep (owner, 2026-12-20, relayed by the orchestrator; `eval/decisions/04.4-lexical-scoring.md`,
  section "Owner decision on plan 04.4-15").

## Checklist (as planned; not completed)

- [ ] Task 2: migrations verified (0900 to 0905, 0938 and the bounding migrations above present and re-applied once;
      every new function and table refused for anon and an authenticated JWT; the cluster objects too). Line: `migrations verified`.
- [ ] Task 3: statistics `check` clean (raw and `--cluster`); clusters built; lexical-alone arms and the k1 x b grid
      (k1 0.9, 1.2, 1.5; b 0.5, 0.75; `--df-mode raw,cluster`); RRF arms one deployment state each
      (`rrf_ts_rank_cd`, `rrf_bm25` and the six grid points, `rrf_bm25_cluster`); Recall@10, Recall@50, MRR, doc@1 with
      paired 95% intervals, overall and per language; the two near-duplicate coverage lines. Line: `comparison recorded`.
- [ ] Task 4: benchmark at 30000, 300000 and 1000000 synthetic chunks (throwaway tenant, cleanup count per size);
      `EXPLAIN (ANALYZE, BUFFERS)` of both legs for three real eval queries; search-stage p50 and p95 of the `bm25` runs
      against 400 ms (chat, embed) and 300 ms (voice). Line: `benchmark recorded`.
- [ ] Task 5: owner decision written into `eval/decisions/04.4-lexical-scoring.md`. Line: `decision recorded`.

## Questions the live step must answer (from the decision record)

1. Real-set intervals for `lexical_ts_rank_cd`, `rrf_ts_rank_cd`, `lexical_bm25`, `rrf_bm25` (and the cluster arms),
   overall and per language; whether the fixture's `duplicate_flood` coverage loss shows on real near-duplicates.
2. The k1 and b grid.
3. Real-Postgres timings at 30000, 300000 and 1000000 chunks against the search budgets, in particular the capped shapes.
4. How often the candidate cap changes the top 10 on real queries.
