---
phase: 04-hybrid-retrieval-reranking-calibrated-refusal
plan: 55
subsystem: rag-lexical-statistics
tags: [bm25, lexical-statistics, paging, cli, bench]
requires:
  - phase: 04-hybrid-retrieval-reranking-calibrated-refusal
    provides: 04-54 (migration 1057, paged runs, database half)
requirements-completed: [LEX-02, LEX-03, LEX-06]
---

# 04-55 summary: `rag:lexstats --paged`, hook skip, AGENTS.md, PG16 bench

Branch `exec/04-55` from `exec/04-54` @ `0c580bcc` (confirmed final by the orchestrator; no rebase needed). Executed on Opus.

## Commits
- `f77fbd79` feat(rag): rag:lexstats --paged, resume and abort; hook skips the one-shot rebuild during a run (Task 1).
- `e0502077` test(bench): paged lexical statistics bench script (local PG16 only); `1e2bf213` fix(bench): pass the sub-command once to the bench driver.
- Bench record and this summary: the docs commit after them.

## Migration number
None. The plan needs no new migration: 1057 (04-54) carries every function. The W1 index stays an owner step from psql (`CREATE INDEX CONCURRENTLY`), as 04-54's owner desk and the 1033 rule say; a non-concurrent index in a migration would lock `document_chunks`. No number was reserved.

## Task 1: CLI, hook, AGENTS.md
- `stats-admin.ts`: `startStatsRun`, `pageStatsRun`, `finishStatsRebuild`, `finishStatsCheck` (same mapping as `checkTenantStats` through a shared `checkOf`), `statusStatsRun`, `abortStatsRun`; types `StatsRun`, `StatsRunOutcome`; `DEFAULT_PAGE_SIZE = 5000`, `MAX_PAGE_SIZE = 20000`; an unknown outcome or a malformed run answer throws `LexstatsRpcError(<fn>, 'bad_answer')`.
- `stats-cli.ts`: `--paged`, `--page-size`, `--resume`, `--restart`, `--max-pages`, sub-command `abort` (with the parser rules of the plan; exit 2 with one line and the usage); the D6 loop (settle polls of 2 s up to 120 s, then exit 3 `settle_timeout`; finish retried on `more` with a draining page call, at most 20 times, then `not_converged`; `compact_first` compacts until 0 and retries; a 57014 or transport error on a page call retried 3 times; `gone` gives `run_gone`); `rebuild --paged` = paged rebuild, compaction until 0, paged check; `check --paged [--repair]`; `enable --paged [--cluster]` with the D-18 second rebuild; output `run=<kind>:<phase> pages=<n> scanned=<n>`; exit 3 for a run left open with the command that continues it; SIGINT (injected `onInterrupt`, wired to `process.once('SIGINT')` in `main`) exits 130; a one-shot rebuild or check ending with 57014 prints one hint naming `--paged`.
- `stats-hooks.ts`: in the `building` branch, `rag_lexstats_run_status` once; an open `rebuild` run skips the one-shot rebuild; a failed status call is ignored without a log line.
- AGENTS.md: the "Paged lexical statistics (migration 1057 …)" bullet after the 1042 bullet (W4 sentence on the `ts_rank_cd` fallback of a `building` tenant, W1 owner index statement), the 1042 bullet now says "use `--paged` (migration 1057)", "and then 1057" in the 0902/0905 re-run sentence, the section 16 row. W3: `grep -c -- "--paged" AGENTS.md` = 3; `grep -c "that is not built yet" AGENTS.md` = 0.

## Task 2: bench
Verdict line from `.planning/debug/lexstats-paged-bench.md`:

04-54 gate: PASS

630k: equality 0/0 (df, corpus, cluster ledger); page calls max 3.16 s (p50 2.72 s); finish_rebuild 0.14 s; finish_check 0.07 s, clean; page read on `document_chunks_pkey` in id order (custom and generic plans). One-shot reference at 630k: rebuild 112.7 s, check 108.2 s. Report-only: page sizes 2,000 (max 1.78 s) and 10,000 (max 5.08 s), the 63k cluster run (equality 0/0, clean), two tenants of 315k with and without the `(tenant_key, id)` index, the dirty reconciliation EXPLAIN (W2). 3.15M not run (time and disk).

## Tests and gates
- vitest: `tests/rag/lexical-stats-cli.test.ts`, `tests/rag/lexical-stats-hooks.test.ts`, `tests/rag/lexical-stats-client.test.ts`: 116 passed. The HEAD expectations of the CLI test file are unchanged (additions only); a new case pins every default call sequence without `--paged`. The hook test's first sequence gained `rag_lexstats_run_status` (the D7 change it pins).
- node --test (PGlite, both modes): `tests/rag-db/lexstats-paged-cli.test.mts` (new, 14 tests), `tests/rag-db/lexical-stats-cli.test.mts`, `tests/rag-e2e/lexical-stats-after-ingest.test.mts`, `tests/rag-e2e/lexical-bm25-pipeline.test.mts`, `tests/rag-e2e/defaults-equal-phase3.test.mts`: 63 pass, 0 fail, 0 skip.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: no errors. ESLint on the three source files: 0 errors (4 new `no-unused-vars` warnings on parameter names in type signatures, the same kind as the 16 at HEAD).
- `check-rag-boundary`, `check-language-literals`, `check-settings-classification`, `check-config`, `check-migration-numbers`: exit 0. No setting added.
- `npm run test-rag` (prechunked, default baseline): gate PASS, absolute gate PASS (9 skipped).
- The plan's verify line runs the vitest files with `node --test`; they import vitest, so they ran under `npx vitest run` instead.

## Deviations (executor decisions under standing authority; the owner may overturn them)
1. `status` does not print an open run: the plan's "default call sequences unchanged" rule wins over D6's status line (`status` without `--paged` would gain a call). `abort` and every paged line print the run.
2. `--resume` checks `rag_lexstats_run_status` first (`no_open_run`); `run_open` is recognised by reading the run status after a 55000 from `rag_lexstats_run_start`, so the normal sequence starts with `rag_lexstats_run_start`.
3. A run left open in the check part of `enable`/`rebuild --paged` names `check --paged` as the command that continues (running the rebuild command again would answer `run_open`).
4. `check --paged` on a tenant without statistics answers like the one-shot check (state `not_enabled`, exit 0 under `ts_rank_cd`) instead of failing on the 55000 of `rag_lexstats_run_start`.
5. The report line of `enable`/`rebuild --paged` shows the rebuild run (`run=rebuild:done`), `check` shows the check run.
6. `--max-pages` counts the page calls of the scan loop (draining calls between finals do not count).
7. Task 1 tests were written right after the code, not before it (no RED run recorded).

## Findings for the owner (bench, report-only)
- Generic plan of the page read: the cursor test `($2 IS NULL OR c.id > $2)` is a Filter under a generic plan (1.19 s at a 620k cursor against 4.5 ms custom). Page times stayed flat in the bench, so PL/pgSQL used custom plans; a predicate rewrite in a follow-up migration would remove the risk for multi-million-chunk tenants.
- W2: the shadow-ledger read of the dirty reconciliation filters the cluster array over the tenant's whole shadow ledger; cheap at 2,000 clusters.

## Owner desk (printed, never run by the executor)
- Apply `supabase/migrations/1057_lexstats_paged_runs.sql` with the usual migration path (one transaction; 55000 when 0905, 1014 or 1042 is missing). It is a write: the owner approves it in the session that runs it. Legal project first, then the others when wanted.
- Check: `SELECT p.oid::regprocedure, p.proconfig FROM pg_catalog.pg_proc p WHERE p.proname LIKE 'rag_lexstats_run_%' ORDER BY 1;` shows `statement_timeout=30s` on `rag_lexstats_run_page` and `120s` on the two finish functions.
- Deploy the app with this branch (the hook's status call is ignored while the function is missing, so the order is free).
- For a tenant the one-shot enable cannot finish: `npm run rag:lexstats -- enable --tenant <key> --paged` (add `--cluster` for the cluster statistics); expect exit 0, `ready`, `clean=true`. Exit 3: run the same command again.
- Multi-tenant sites with a large tenant, optional: from psql, `CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_document_chunks_tenant_id ON public.document_chunks (tenant_key, id);` (the way back: `DROP INDEX CONCURRENTLY public.idx_document_chunks_tenant_id;`).
- Turning `RAG_LEXICAL_SCORING=bm25` on stays the owner decision of `eval/decisions/04.4-lexical-scoring.md`.
