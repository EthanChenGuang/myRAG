# Plan 04-53: Bounded lexical gather + lexstats timeout - Pattern Map

**Mapped:** 2026-12-06
**Files analyzed:** 14 (2 new migrations, 3 new/extended tests, 4 re-apply-chain tests, 2 bench files, 2 docs, number check)
**Analogs found:** 14 / 14 (all paths verified with `git ls-files`)

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `supabase/migrations/NNNN_lexstats_timeouts.sql` (new; number from branch scan, start at 1042) | migration (proconfig only) | batch | `supabase/migrations/1031_large_version_writer_timeouts.sql` | exact |
| `supabase/migrations/MMMM_lexical_gather_bounded.sql` (new) | migration (function rebuild) | request-response (search RPC) | `supabase/migrations/1035_lexical_leg_bounded_rank.sql` + `1036_bm25_first_pass_bounded.sql` | exact |
| `tests/rag-db/lexical-gather-bounded.test.mts` (new) | test (PGlite, both modes) | - | `tests/rag-db/bm25-first-pass-bounded.test.mts`, `tests/rag-db/lexical-leg-bounded-rank.test.mts` | exact |
| `tests/rag-db/lexstats-timeout.test.mts` (new) | test (catalog + PostgREST order) | - | `tests/rag-db/large-version-writer-timeout.test.mts`, `whole-version-writer-timeouts.test.mts` | exact |
| `tests/rag-db/bm25-filter-parity.test.mts` (extend) | test | - | itself, the 1036 `bounded()` helper | exact |
| `tests/rag-db/ingestion-schema.test.mts`, `phase32-columns-checks.test.mts`, `identifier-document-filter.test.mts`, `lexical-cluster-df-search.test.mts` (extend) | test (re-apply chains) | - | commit `3f40a8c7d` (1036) touched exactly these four | exact |
| `scripts/rag/bench/lexical-scale-run.py`, `lexical-scale-bench.sh` | bench harness | batch | themselves (variants a-d) | exact |
| `AGENTS.md` section 6 (lines 160-161, 163, 108) | docs | - | 1035/1036 lines | exact |
| `README_RAG_PIPELINE.md` | docs | - | no 1035/1036 mention today (grep empty): nothing to amend unless asked | n/a |
| `tests/rag/agents-guide.test.ts`, `tests/rag/rag-pipeline-doc.test.ts` | doc pins | - | grep for 1031/1032/1035/1036/lexstats returns nothing: no pin to update | n/a |

## Pattern Assignments

### 1. Lexstats timeout migration (analog `1031_large_version_writer_timeouts.sql`)

**Header (lines 1-16):** prose comment: cause, PostgREST 12.2+ hoisting, "a SET on a function called from another function does not move the running statement's timer", "ALTER FUNCTION changes only proconfig: every body stays the one of its newest file", "Both deployment modes (one common file), not folded into the setup files, idempotent", and the re-run rule ("CREATE OR REPLACE resets a function's SET clauses, so after re-running ... re-run 1031"). For NNNN: re-run after 0902 or 0905.

**Precheck + ALTER + NOTIFY (lines 18-65):**
```sql
BEGIN;
DO $large_version_writer_timeouts$
DECLARE
  v_signature text;
BEGIN
  FOREACH v_signature IN ARRAY ARRAY[
    'public.rag_publish_document_version(uuid,text)', ...
  ] LOOP
    IF pg_catalog.to_regprocedure(v_signature) IS NULL THEN
      RAISE EXCEPTION '1031: % is missing; apply the migrations up to 1030 first', v_signature USING ERRCODE = '55000';
...
ALTER FUNCTION public.rag_publish_document_version(uuid, text) SET statement_timeout = '60s';
...
NOTIFY pgrst, 'reload schema';
```
Apply as: signatures `public.rag_lexstats_rebuild(text)`, `public.rag_lexstats_check(text)`; value `'120s'`.

**Where the bodies live:** newest `rag_lexstats_rebuild` `0905_lexical_cluster_df.sql:590`, `rag_lexstats_check` `0905:832` (first 0902:178 / 0902:286); grants 0905:1103-1119 (REVOKE PUBLIC, anon, authenticated; GRANT service_role) — ALTER keeps them. 1014 redefines only the compact functions, not these.

**CLI (no change):** `src/lib/rag/lexical/stats-cli.ts` `runTenant` lines 178-216: `enableTenantStats` (187) -> if not `ready`, `rebuildTenantStats` (193) -> `checkTenantStats` (196) -> one more rebuild+check if not clean (198-200); `rebuild`/`check` commands at 212-228; `--cluster` paths 271-286. Enable on a `building` state re-runs rebuild -> recovery path for the test.

### 2. Gather-bound migration (analogs 1035 and 1036)

**1035 (`hybrid_search_chunks`, 475 lines):**
- Precheck DO block lines 21-33 (`$boundedlex_precheck$`, pg_proc + pg_namespace lookup on prosrc, `RAISE EXCEPTION '1035: apply 1026 first' USING ERRCODE = '55000'`). New precheck: prosrc contains `rag.lexical_candidate_limit`, `identifier-document-filter:begin`, `live-profile-filter`; message `MMMM: apply 1035 and 1036 first`.
- Drop-overloads block lines ~36-46: loop over `pg_catalog.pg_proc` signatures, `EXECUTE 'DROP FUNCTION ' || r.signature::text;`.
- Function attrs line 105 `LANGUAGE plpgsql`, line 108 `SET search_path = ''` (keep; adding a function-level SET for parallel workers would change proconfig — check `*search-path*` tests).
- Declarations 139-140 (`v_lex_cap integer; v_lex_cap_setting text;`).
- Setting parse lines 407-413:
```sql
v_lex_cap_setting := pg_catalog.current_setting('rag.lexical_candidate_limit', true);
IF v_lex_cap_setting ~ '^[0-9]{1,6}$' AND v_lex_cap_setting::integer = 0 THEN
  v_lex_cap := NULL;
ELSIF v_lex_cap_setting ~ '^[0-9]{1,6}$' THEN
  v_lex_cap := LEAST(GREATEST(v_lex_cap_setting::integer, p_lexical_limit), 100000);
ELSE
  v_lex_cap := LEAST(2000, GREATEST(500, 5 * p_lexical_limit));
```
Copy for `rag.lexical_gather_limit` with `'^[0-9]{1,7}$'`, clamp `LEAST(GREATEST(v, cap), 1000000)`, `0`/other => NULL (unset path = 1035 text byte for byte).
- Lexical `RETURN QUERY EXECUTE` lines 420-458: `CASE WHEN v_lex_cap IS NULL THEN` (1026 text) else capped; `hit AS MATERIALIZED (SELECT q.term, m.mid FROM q CROSS JOIN LATERAL (SELECT c.id AS mid ...` at line 434 — this is the CTE the gather replaces with `ROWS FROM (unnest($27), unnest($28))`; USING list ends line 458 `... p_identifiers_norm, v_anchor_keys, v_lex_terms, v_lex_cap;` (append `$27`-`$30`).
- Grants 463-472 (`REVOKE ALL ... FROM PUBLIC, anon, authenticated`, `GRANT EXECUTE ... TO service_role`), NOTIFY line 473.

**1036 (`rag_bm25_search_chunks`, 484 lines):**
- Precheck line 29 `'1036: apply 1026 first'`; drop-overloads line 44.
- `v_pre_cap integer` line 143; setting parse 417-419 (`current_setting('rag.bm25_first_pass_limit', true)`, `LEAST(GREATEST(v, p_candidate_limit), 100000)`).
- `IF v_pre_cap IS NULL THEN v_pass1 := ...` (421-422, 1026 text) else bounded `v_pass1` at 429-435 with marker `'/* bm25-first-pass-bounded */ hit AS MATERIALIZED (SELECT q.tok, q.idf, m.mid ...'`.
- Final `RETURN QUERY EXECUTE` 444; two-array unnest pattern line 446: `FROM ROWS FROM (pg_catalog.unnest($28::text[]), pg_catalog.unnest($29::double precision[])) AS u(tok, idf)` (use this, never `pg_catalog.unnest(a,b)`).
- USING list line 468 ends `... v_avgdl, v_anchor_keys, v_pre_cap;` (new slots after `$32`). Grants 472-481, NOTIFY 482.
- Add marker `/* lexical-gather-bounded */` in both bodies.

### 3. Tests

**`lexical-gather-bounded.test.mts` <- `bm25-first-pass-bounded.test.mts`:**
- Imports lines 1-4 (`node:test`, `assert/strict`, `PGlite` type, `FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode` from `../../eval/harness/pglite-supabase.mts`).
- Header doc comment 6-12 (cause, setting, unset = old text, "Neutral generated tokens only (D-41)"); constants 13-26 (`MODES`, `LEGACY`, `CHUNKS = 3000`, `WORDS = 600`, marker tokens COMMON/RARE/MID, `LIMIT 75`, `CAND 500`).
- `seed()` from line 28 (30 documents via `generate_series`, long generated chunks so `lexical_tsv` is TOASTed).
- IO probe lines 128-140:
```ts
`SELECT (COALESCE(io.toast_blks_hit, 0) + COALESCE(io.toast_blks_read, 0))::text AS toast, t.seq_scan::text AS seq
 FROM pg_statio_user_tables io JOIN pg_stat_user_tables t ON t.relid = io.relid WHERE io.relname = 'document_chunks'`
```
  extend with `heap_blks_hit + heap_blks_read` and `pg_statio_user_indexes` for the GIN index.
- Setting helper line 144: `SELECT set_config('rag.bm25_first_pass_limit', $1, false)`.
- `describe(\`1036 bounded BM25 first pass (${mode})\`` line 155; DB boot line 159 `(await createEmptyFixtureDatabase({ deploymentMode: mode })).db`; TOAST non-vacuity 168-172 (`>= CHUNKS * 0.9`); bound assertion 199-202 (`bound = Math.ceil(((all.toast * CAND) / (matches + CAND)) * 1.25)`).
- Tenant: `mode === 'multi-tenant' ? \`u:${FIXTURE_USER_ID}\` : 's:default'` (bm25-filter-parity line 268).

**`bm25-filter-parity.test.mts` extend:** copy the `bounded()` helper (lines 257-265, `SET rag.bm25_first_pass_limit = '100000'` / `RESET` in finally) as `gathered()` for `rag.lexical_gather_limit`; add assertions next to line 454-455:
```ts
// 1036: the bounded first pass pre-selects the matches under the same filter text; a bound above the match count keeps them all.
assert.deepEqual(await bounded(db, () => bm25Ids(db, tenant.key, c.args)), expected, `${c.name} (bounded first pass): id sets differ`);
```
(the `expected` comes from the hybrid leg ~line 448; run it with the gather setting on too).

**Lexstats timeout test <- `large-version-writer-timeout.test.mts`:** header comment 9-14 ("PGlite has no statement timer, so the behaviour test runs the PostgREST order ... and the catalog test pins the values"); imports incl. `applyMigrations` from `../../eval/harness/migrations.mts` (line 6); `hoisted()` reads `proconfig` via `unnest(p.proconfig) c WHERE c LIKE 'statement_timeout=%'` (line 31); PostgREST order lines 42-45: `SET LOCAL statement_timeout = '8s'` then `set_config('statement_timeout', value, true)` then `SHOW statement_timeout`; catalog pin line 77. Signature list lives in `tests/helpers/large-version-writers.ts` — for two functions inline the list instead.

**Re-apply-chain tests 1036 touched (commit 3f40a8c7d) — new migrations must be added the same way:**
- `ingestion-schema.test.mts:276-280`: comment chain + regex `/^supabase\/migrations\/(...|1031|1032|1035|1036)_/` — add NNNN and MMMM (catalog idempotency re-apply).
- `phase32-columns-checks.test.mts:270-276`: comment + prefix list `['0930_', ..., '1035_', '1036_']` — add both.
- `identifier-document-filter.test.mts:388-395`: documented re-run order then `db.exec(read('1036_bm25_first_pass_bounded'))` — append `read('MMMM_...')`.
- `lexical-cluster-df-search.test.mts:389-410`: two sequences ending `'1036_bm25_first_pass_bounded.sql'` compared by `bm25Catalog` — append MMMM (and its comment line 389).
Reason: each asserts the final catalog/body after a documented re-run chain equals a fresh apply; a later-numbered body missing from the chain makes the catalog differ.

### 4. Bench harness
- `lexical-scale-run.py` lines 8-17: argv `var`, `tmo`, `qids`; `cur.execute("SET rag.lexical_candidate_limit = %s", ('0' if var == 'a' else '',))` — add per-variant settings the same way (`f`: `SET rag.lexical_gather_limit = os.environ.get('GATHER','50000')`; `e`/`g`: `SET rag.bm25_first_pass_limit = '1'`); `if var in ('a','b')` chooses `hybrid_search_chunks` SQL (17-20), else BM25 SQL with `p_candidate_limit` 1 for `c` (21-23) — extend the tuple to `('a','b','f')`. Token generator line 26 `wlbk{(2*qid+x)%20}`; 6 runs, first is warm-up (29-35) — capture ids from run 0. Add `WORK_MEM`/`REPS` env like `PGPORT` (line 11).
- `lexical-scale-bench.sh`: `case "${1:-}"` line 16; subcommands `init` (bench_results DDL line 24: add `ids uuid[]`, `work_mem`), `load`, `index`, `stats`, `run` (line 53 execs run.py), `report` (60-63 one FILTER column per variant: add e/f/g). Add `gate` and `overlap` subcommands in the same case.

### 5. Docs
- AGENTS.md line 108 (1031 style) is the model for the lexstats line; add the timeout to the Phase 4.4 statistics line 163 ("`rag:lexstats` rebuild and check carry `SET statement_timeout = '120s'`; after re-running 0902 or 0905, re-run NNNN").
- AGENTS.md lines 160 (1035) and 161 (1036): amend to name MMMM as the newest body; add one line after 161 for `rag.lexical_gather_limit` (unset = today, identity rule Σ per-term filtered hits ≤ H, `ALTER ROLE authenticator SET/RESET`, re-run rule).

### 6. Migration numbering and pickup
- `scripts/ci/check-migration-numbers.mjs`: `FILE_RE = /^(\d{4})_([a-z0-9_]+?)(?:\.(?:single|multi)-tenant)?\.sql$/`; one number may carry only one slug across branches (`KNOWN_SHARED` frozen). Reserve the number with a placeholder commit first (1036 did: `71d15841e chore(db): reserve migration 1036`).
- PGlite pickup: `eval/harness/migrations.mts` reads `supabase/migrations` via `readdirSync` (line 18) in number order, common file then mode file; no list to edit — a new common file is applied automatically by `createEmptyFixtureDatabase`.

## Shared Patterns
- **Switch = session setting**, `current_setting('rag.<name>', true)`, regex-validated, invalid/`0` = old text; rollout `ALTER ROLE authenticator SET`.
- **Security:** `SECURITY INVOKER`, `SET search_path = ''`, schema-qualified `pg_catalog.*`, REVOKE PUBLIC/anon/authenticated, GRANT service_role, `NOTIFY pgrst, 'reload schema'`, one `BEGIN; ... COMMIT;`.
- **Prechecks** raise 55000 with `'NNNN: apply ... first'`.
- **Tests** both modes, neutral generated tokens, bounds asserted on pg_statio blocks, never on timings.

## No Analog Found
None. The rescoring branch (Pattern 2 in 04-53-RESEARCH.md) and `pg_stats.most_common_elem_freqs` ordering are new code; use the RESEARCH excerpts.

## Metadata
**Search scope:** supabase/migrations (0902, 0905, 1014, 1031, 1032, 1035, 1036), tests/rag-db, tests/rag, scripts/rag/bench, scripts/ci, eval/harness, src/lib/rag/lexical, AGENTS.md, README_RAG_PIPELINE.md.
