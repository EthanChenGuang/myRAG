---
phase: 04-hybrid-retrieval-reranking-calibrated-refusal
plan: 54
subsystem: database
tags: [postgres, bm25, lexical-statistics, paging, pglite]
requires:
  - phase: 04-hybrid-retrieval-reranking-calibrated-refusal
    provides: 04-53 (1042 lexstats timeouts)
provides:
  - "Migration 1057: paged, resumable lexical statistics runs (run, shadow and queue tables; three run triggers; start, page, status, abort, finish_rebuild, finish_check; purge hook and inventory redefined)"
affects: [04-55]
requirements-completed: [LEX-02, LEX-03, LEX-06]
---

# 04-54 summary: paged lexical statistics runs, database half (migration 1057)

Branch `exec/04-54` from `plan/04-lexstats-paged` @ `5a13a004` (main `2a31f3ac` + the 04-54 plan commit). Executed on Opus.

## Plan check and split
- gsd-plan-checker (opus): BLOCKERS, 1 blocker and 4 warnings. Blocker: the number rule ("smallest free number above 1053") could pick 1056, which is reserved (D-47). Fixed in `6e71dfb87` (rule now ">= 1057").
- Scope warning (4 tasks, about 18 files, 300k-token estimate at low confidence): split after Task 2, as the plan allows. This plan delivers Tasks 1 and 2 (migration, proofs, purge wiring, sentinels). Tasks 3 (CLI `--paged`, hook skip, AGENTS.md) and 4 (local PG16 bench against the pre-registered gate) move unchanged to `04-55-PLAN.md` (`depends_on: ["04-54"]`). That file carries the plan-check warnings W1 (the page-read bound needs a `(tenant_key, id)` index in multi-tenant mode; report-only bench reading), W2 (EXPLAIN of the dirty reconciliation), W3 (AGENTS.md grep) and W4 (a `building` tenant falls back to `ts_rank_cd` during a run). Decision under standing authority; the owner may overturn it.
- Because of the split, AGENTS.md is not edited here; 04-55 writes the bullet and the re-run rules. The bench was not run (it belongs to 04-55), so there is no `04-54 gate:` line.

## Migration number
- Scan: all origin branches (1,714 refs). Files go up to 1055 (1054 on two branches, 1055 on one); plan text names nothing above 1055; 1056 is reserved (D-47). N_PAGED = **1057**, reserved and pushed in `2b3fc7f9f` before any body was written. `check-migration-numbers` passes.

## Commits
- `6e71dfb87` docs(04-54): plan-check fixes: migration number >= 1057; CLI and bench split into 04-55.
- `2b3fc7f9f` chore(db): reserve migration 1057.
- `95549f307` feat(db): paged lexical statistics runs, scan and queue (1057). Task 1.
- Task 2: the wip commit (finals, purge wiring, equality tests) plus the sentinel-list commit, see `git log`.

## What 1057 does
- Five tables, all RLS on, no policy, service_role only, with the 0853 tenant-key guard: `rag_lexical_stats_runs` (one per tenant, FK to the state row with cascade), shadow `run_df`, `run_corpus`, `run_units`, and `run_queue`, all cascading from the run row.
- Three SECURITY DEFINER run triggers on `document_chunks` (no caller input; 0410 guarded entries). They return at once without an open run, and otherwise stage the 0905 rows plus the chunk id. The membership predicate is pinned character for character against 0905.
- `rag_lexstats_run_start`, `_page` (`SET statement_timeout = '30s'`), `_status`, `_abort`, `_finish_rebuild` and `_finish_check` (each `'120s'`). All are SECURITY INVOKER, `search_path=''`, service_role only, call `rag_assert_tenant_key` first, take the tenant advisory lock and use no dynamic SQL.
- `rag_purge_hook_lexical_stats`: the 0905 body plus one DELETE of the tenant's open run. `rag_purge_store_inventory`: the 1047 body plus five rows (four `purge_step`, the runs table `exempt`).
- Nothing changes by default: no setting or env variable, and no existing body changes except the hook and the inventory.

## Deviations (decisions under standing authority; the owner may overturn them)
1. **Staging in phase final; the drain in phase final applies every row.** Plan D3 says the triggers stage only in `settling`/`scanning`, and D4 drops a row whose chunk id is above the cursor. Chunk ids are random UUIDs, so a chunk inserted after the last page usually has an id above the cursor. Dropping its row would lose the change, and the finals' "queue empty" test needs those rows. Once the scan has passed the last chunk (phase final), every staged row applies. The proof is the test "changes after the last page reach the shadow in phase final", which inserts a chunk above every scanned id.
2. **Check final corrects over all clusters.** The plan subtracts the shadow ledger and adds the live ledger only for clusters with a marker. I do it for every cluster. Shadow minus shadow ledger plus live ledger is exactly the one-shot recompute (cluster-less members plus the live ledger), so all six cluster fields equal `rag_lexstats_check` in every case, including a tampered ledger row. The plan's weaker rule only promises equality when `cluster_ledger_diff` = 0.
3. **The settle snapshot is read at function entry**, before the call's own writes give it an xid.
4. **Dirty reconciliation in one statement**: the ledger delete and the upsert touch disjoint keys (no temp tables).
5. **New helper module** `tests/helpers/lexstats-paged.mts`, shared by both new test files (the plan said import or copy).
6. **Equality reference on the same database**: the one-shot side runs inside a rolled-back transaction, so both sides read the same chunks. Paged runs are never wrapped in a transaction, because an open transaction's own xid would hold the settle condition back.

## Tests
- `tests/rag-db/lexstats-paged-accumulate.test.mts` (new, both modes), 47 tests. Covers: default off (including a `done` run); start errors, resume, run_open and restart; settle; quiet-tenant exactness at page sizes 1, 3, 7 and 10,000 with cluster off and on; all 13 interleaved changes on both sides of the cursor with cluster off and on; changes after the last page; the negative control; bounds (20,000 staged rows, 15,000 consumed in one call, the scan abstains); run id `gone`; abort; disable cascade; stale; status; two-tenant isolation; catalog pins; predicate pin and re-apply. RED against the placeholder (every test failed); GREEN 47/47, three runs in a row.
- `tests/rag-db/lexstats-paged-equality.test.mts` (new, both modes), 34 tests. Covers: rebuild equality from four starting states × page sizes 1, 3, 7, 10,000 × cluster off and on (full table dumps and return values; live rows unchanged until the final); exact final under change, the pending rule and later folding; check-field equality on the clean case and 8 raw and 6 cluster tampers, writing nothing live; compact_first; kind and phase guards; purge; catalog pins; re-run guards (0905 drops the run delete; 1014, 1042 and 1057 restore it; 1057 twice changes nothing). RED against the Task 1 migration: 34 failures. GREEN: see the gates.
- Sentinels extended: lexical-stats-grants (functions, timeouts, tables, RPC calls), lexical-stats-triggers (trigger list), lexical-stats-purge-hook (open-run case), purge-store-coverage, access-catalog-sentinel (run page exempt), chunking-purge (HANDLED), helpers/large-version-writers OWN_TIMEOUTS, phase32-migrations-apply (restore list gets 1057), security-definer allow-list note.

## Gates run
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. No `src/` file changed, so vitest and `typecheck:new` were not run (no affected module).
- `node scripts/ci/check-migration-numbers.mjs`, `check-rag-boundary.mjs`, `scripts/check-config.mjs`, `check-language-literals.mjs`, `check-settings-classification.mjs`: all exit 0. No setting was added.
- rag-db, both modes (PGlite), node --test:
  - Run A: lexstats-paged-equality, lexstats-paged-accumulate, lexical-stats-purge-hook, purge-store-coverage, lexical-stats-grants, purge-grants. 155 tests: 152 pass, 1 skip (pre-existing single-tenant skip), 2 fail. The 2 failures were the lexical-stats-grants catalog pin missing the two finals; fixed and covered by run C.
  - Run B: lexical-cluster-df, lexical-cluster-df-search, lexical-stats-cli, lexical-rerank-stats, chunking-purge, halfvec-search, schema-equality, search-path-empty, access-catalog-sentinel, definer-search-path-pglite, base-invoker-grants, defaults-equal-phase3, lexical-stats-triggers, lexical-stats-maintenance, lexstats-statement-timeout. 317 tests: 312 pass, 3 skip (pre-existing), 2 fail. The 2 failures were the chunking-purge HANDLED list; fixed and covered by run C.
  - Run C (after the list fixes): lexical-stats-grants, chunking-purge, phase32-migrations-apply, large-version-writer-timeout, whole-version-writer-timeouts, purge-grants. 84 tests: 83 pass, 1 skip, 0 fail.
- `grep -v '^--' 1057 | grep -c "SET statement_timeout = '120s'"` = 2. `git diff 5a13a004 -- supabase/migrations/` lists only 1057 and the guarded 0410 entries.

## Owner desk (printed, never run by the executor)
- Apply `supabase/migrations/1057_lexstats_paged_runs.sql` with the usual migration path (one transaction; it stops with 55000 when 0905, 1014 or 1042 is missing). It is a write, so the owner approves it in the session that runs it. Order: the legal project first, then the others when wanted.
- Check: `SELECT p.oid::regprocedure, p.proconfig FROM pg_catalog.pg_proc p WHERE p.proname LIKE 'rag_lexstats_run_%' ORDER BY 1;` must show `statement_timeout=30s` on `rag_lexstats_run_page` and `120s` on the two finish functions.
- Nothing calls the new functions until 04-55 ships the CLI. Applying the migration alone changes no behaviour: the run triggers stay inert without a run row.
- Re-run rules (04-55 writes them into AGENTS.md): after re-running 0903 or 0905 (or 0901 or 0902), re-run 1014, 1042 and then 1057; after re-running 1047 (or a file whose rule re-runs it), re-run 1057, and a later redefinition of the inventory starts from the 1057 body; a change to the membership rule or a cluster branch of the 0905 chunk triggers must also be made in the 1057 run triggers.

## Deferred
- 04-55: CLI, hook skip, AGENTS.md, PG16 bench (gate G1 to G6) and the plan-check warnings W1 to W4.
- Plan-level deferred list of 04-54 unchanged (paged final swap, scheduler start, paged status, translations corpus).
