# 04-53 Task 1 summary: lexstats statement_timeout (migration 1042)

Scope: Task 1 only (Tasks 2-4 not started). Branch `exec/04-53-t1` from `plan/04-lexical-gather-bound`.

## Plan check
- gsd-plan-checker (Opus), Task 1 scope: 1 blocker, 1 warning. B1: `tests/rag-db/lexical-stats-maintenance.test.mts` also pins the proconfig of the two functions (the fixture applies every migration by glob), so Task 1 must update it. Fixed in the PLAN text (files_modified, Task 1 files, Step 5b), commit aaee7262f on `plan/04-lexical-gather-bound`. W1 (reserve both numbers): resolved by reserving both. Re-check: PASS.
- REG_SHA (PLAN as registered before Task 1 execution): `aaee7262f6a244442ef1372b83f22169c8927e07`. The B1 fix touched only Task 1 text, not the pre-registered gate section.

## Migration numbers
- Scan: 1474 origin refs; migration files on any ref reach 1036; plan text on `origin/plan/*` and `origin/exec/*` names 1040 and 1041 (Phase 9), nothing at 1042 or 1043.
- N_LEX = 1042, N_GATHER = 1043. Reservation commits: 148eb420e (1042) and a67bb811a (1043), pushed together.
- Deviation: a header-only 1043 (`SELECT 1`) as the last migration fails `tests/rag-db/schema-equality.test.mts` "the dump has teeth" (leaving out the last migration must change the dump). The 1043 reservation therefore lives on the pushed ref `reserve/04-53-1043` (a67bb811a) and is reverted on `exec/04-53-t1` (38439223a). Task 2 re-applies it with its body. Note for Task 2: the teeth test fails again whenever the last migration is a no-op placeholder.

## Changes
- `supabase/migrations/1042_lexstats_timeouts.sql`: 55000 precheck (`apply 0905 first`), `ALTER FUNCTION ... SET statement_timeout = '120s'` on `rag_lexstats_rebuild(text)` and `rag_lexstats_check(text)`, `NOTIFY pgrst`. No body, grant or CLI change (diff of 0902, 0905, stats-cli.ts and stats-admin.ts since 148eb420e^ is empty).
- `tests/rag-db/lexstats-statement-timeout.test.mts` (new, both modes): catalog pin; PostgREST order (8s role timeout, then the hoisted value: effective `2min`, rebuild and a clean check succeed; a function without its own value stays at 8s); recovery (enable -> `building` with no df, corpus or pending rows; a rebuild rolled back changes nothing; chunk writes while building queue pending rows; `runLexstatsCli(['enable','--tenant',key])` with scoringMode `bm25` exits 0, state `ready`, check clean, `rag_bm25_search_chunks` serves; no `disable`); re-run rule on its own fixture (0905 drops the value, 1042 restores it, twice is a no-op); 55000 when a function is missing. RED run against the placeholder: 0/10 pass; after the body: 10/10.
- `tests/rag-db/lexical-stats-grants.test.mts`, `tests/rag-db/lexical-stats-maintenance.test.mts`: proconfig pins expect `['search_path=""', 'statement_timeout=120s']` for the two functions, `['search_path=""']` for the others.
- `AGENTS.md`: new 1042 bullet after the 1036 line; the 0905 line now says "re-run 1014 and 1042".

## Gates
- `npm ci --ignore-scripts`: ok.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: ok.
- DB tests, both modes: lexstats-statement-timeout, lexical-stats-grants, lexical-stats-cli, lexical-stats-maintenance, large-version-writer-timeout: 78/78. lexical-cluster-df, ingestion-schema, schema-equality, search-path-empty: all pass (schema-equality 45/45 after the 1043 move).
- `node scripts/ci/check-rag-boundary.mjs`: ok. `node scripts/ci/check-migration-numbers.mjs`: ok.

## Owner desk (printed only; never run by the executor; no hosted DB was touched)
Legal project first, then medical. The database URL and keys stay in the owner's environment.
1. Apply `supabase/migrations/1042_lexstats_timeouts.sql` with the usual migration path (one transaction; stops with 55000 if 0905 is missing).
2. Check: `SELECT p.oid::regprocedure, p.proconfig FROM pg_catalog.pg_proc p WHERE p.oid IN ('public.rag_lexstats_rebuild(text)'::regprocedure, 'public.rag_lexstats_check(text)'::regprocedure);` shows `statement_timeout=120s` on both.
3. `npm run rag:lexstats -- status --tenant <key>`: the legal tenant is expected at `building` (left there by the failed enable).
4. Recovery: `npm run rag:lexstats -- enable --tenant <key>`. Do not run `disable` first. enable leaves the state row as it is (ON CONFLICT DO NOTHING) and rebuilds whenever the state is not `ready`, then checks. Expect exit 0, state `ready`, a clean check. If it fails again with 57014, PostgREST did not hoist the setting (assumption A5) or the tenant needs more than 120 s: report it; the paged rebuild (Deferred) is then the fix.
5. `npm run rag:lexstats -- check --tenant <key>`: expect clean.
