---
status: resolved
trigger: "verify-setup-storage-policies: a fresh install of supabase/single-tenant-setup.sql with psql -v ON_ERROR_STOP=1 stops at line 220"
created: 2026-12-07
updated: 2026-12-07
---

# Debug: verify-setup-storage-policies

## Symptoms

- expected: `psql -v ON_ERROR_STOP=1 -f supabase/single-tenant-setup.sql` on a fresh Supabase database completes.
- actual: it stops at line 220: `DROP POLICY IF EXISTS "Backgrounds are publicly accessible" ON storage;` -> relation "storage" does not exist.
- error: `ERROR: relation "storage" does not exist` (psql, ON_ERROR_STOP).
- timeline: found 2026-12-06 by the verify-myrag signed-in setup on a local Supabase stack (CLI 2.122.1); worked around there by filtering the lines out of a scratch copy.
- repro: `supabase start`, then `psql postgresql://postgres:postgres@127.0.0.1:54322/<fresh db> -v ON_ERROR_STOP=1 -f supabase/single-tenant-setup.sql`.

## Known facts (from the reporter)

- Lines 220, 226, 232, 238, 262, 268, 274, 280 of `supabase/single-tenant-setup.sql` on origin/main 789f50a24 are `DROP POLICY IF EXISTS "<name>" ON storage;`, each directly after the correct `DROP POLICY IF EXISTS "<name>" ON storage.objects;`.
- `supabase/multi-tenant-setup.sql` has no `ON storage;` line.

## Constraints

- Work only in worktree `/tmp/claude-0/s/061137984660/scratchpad/wt-fix` on branch `fix/verify-setup-storage-policies` (off origin/main 789f50a24; node_modules present).
- RED first: a vitest test that fails while any setup file holds a `DROP POLICY ... ON storage;` statement; commit it before the fix.
- Optional fresh-install proof: the local stack at `postgresql://postgres:postgres@127.0.0.1:54322/postgres` is in use by a verification run. Use only a throwaway database created there (e.g. `createdb setup_check` with the same credentials), never the `postgres` database, and drop it afterwards. No remote or production database.
- After the fix run the tests that read the setup files (e.g. `tests/rag/search-rpc-grants.test.ts`, `tests/security-gaps-rls.test.mts`, `tests/rag/security-definer-search-path.test.ts`, and any setup-equality test). tsc not needed (SQL only).
- Commit with explicit paths, Co-Authored-By trailer `Claude Opus 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_01Jf64a1yH6BSiFFffGceCDt`; `git push -u origin fix/verify-setup-storage-policies`. No PR, no force-push. Do not edit .planning/REQUIREMENTS.md, ROADMAP.md, STATE.md, HANDOFF*, .planning/paused/*.

## Current Focus

- hypothesis: CONFIRMED (and already fixed upstream) - the 8 `ON storage;` lines were stray duplicates; commit 1c0024a4c removed them and is an ancestor of origin/main 789f50a24. Remaining gap: no regression guard.
- next_action: none (resolved; guard committed, pushed)

## Evidence

- timestamp: 2026-12-07 - checked: `grep -nE "ON[[:space:]]+storage[[:space:]]*;"` over `supabase/` at HEAD 789f50a24 (worktree) and `git show 789f50a24:supabase/single-tenant-setup.sql`. found: no match; lines 218-281 hold only the correct `DROP POLICY IF EXISTS ... ON storage.objects;` + `CREATE POLICY` pairs. implication: the reporter's "known fact" about 789f50a24 is stale.
- timestamp: 2026-12-07 - checked: `git log -- supabase/single-tenant-setup.sql`. found: 1c0024a4c (2026-12-06 20:38 UTC) "fix(supabase): drop the 8 invalid 'ON storage;' policy drops in single-tenant setup", 8 deletions, `git merge-base --is-ancestor 1c0024a4c 789f50a24` true (landed through merge-train-97). implication: the reported failure was against a main before that merge; the delete-8-lines fix is already shipped.
- timestamp: 2026-12-07 - checked: `tests/` for any guard on bare-schema policy targets. found: none. implication: nothing stops the stray lines from coming back; the RED-first test is still needed.
- timestamp: 2026-12-07 - checked: new `tests/supabase-policy-targets.test.ts` (every `supabase/**/*.sql`, `CREATE|DROP|ALTER POLICY <name> ON <target>` with a bare schema name as target) with 1c0024a4c reverse-applied to the working tree. found: RED, 1 failed / 3 passed, offenders exactly `single-tenant-setup.sql:220, 226, 232, 238, 262, 268, 274, 280 DROP POLICY ... ON storage`. After `git checkout` of the file: GREEN 4/4. Mutation check (temporary, reverted): a quoted multi-line `CREATE POLICY ... ON "storage"` and `DROP POLICY ... ON auth` in a migration and `ALTER POLICY "on x on" ON storage` in multi-tenant-setup were all reported.
- timestamp: 2026-12-07 - checked: setup-reading suites after the commit. found: vitest `tests/supabase-policy-targets.test.ts`, `tests/rag/search-rpc-grants.test.ts`, `tests/rag/security-definer-search-path.test.ts`, `tests/rag/ingest/backfill-inventory.test.ts`, `tests/rag/refusal/floor.test.ts` 5 files / 153 tests passed; node:test `tests/security-gaps-rls.test.mts` + `tests/rag-db/schema-equality.test.mts` 93/93 passed.
- timestamp: 2026-12-07 - checked: fresh install on throwaway databases `setup_check_st`, `setup_check_mt`, `setup_check_prefix` on the local stack (PostgreSQL 17.11, 127.0.0.1:54322; the `postgres` database untouched), each with the fixture auth/storage shim (SUPABASE_SHIM_SQL minus CREATE/ALTER ROLE; roles exist cluster-wide), then `psql -v ON_ERROR_STOP=1 -f`. found: single-tenant-setup.sql exit 0, 0 errors (18 storage.objects policies, 52 public tables); multi-tenant-setup.sql exit 0, 0 errors (7 storage.objects policies, 58 public tables); HEAD single-tenant with the 8 lines restored exit 3 at line 220 `ERROR: relation "storage" does not exist` (the reported symptom). All three databases dropped afterwards.

## Eliminated

## Resolution

- root_cause: `supabase/single-tenant-setup.sql` carried 8 stray `DROP POLICY IF EXISTS "<name>" ON storage;` lines, each right after the correct `... ON storage.objects;` drop; `storage` is a schema, not a relation, so psql with ON_ERROR_STOP stops at the first one (line 220). Already removed on main by 1c0024a4c (2026-12-06, ancestor of 789f50a24); the report was made against an older main.
- fix: no setup-file change needed on 789f50a24. Added the regression guard `tests/supabase-policy-targets.test.ts` (fails on any `CREATE|DROP|ALTER POLICY ... ON <bare schema>` in `supabase/**/*.sql`), commit bc9e0e777.
- verification: guard RED with the 8 lines restored, GREEN on HEAD; setup-reading suites green (153 vitest, 93 node:test); fresh install of both setup files completes on throwaway local databases; the restored-lines copy reproduces the reported error at line 220.
- tdd: RED proven against the pre-fix content (the fix commit predates this session, so there is no separate GREEN fix commit).
- postmortem: why not caught - none (no gate existed for this class): the PGlite fixture applies the setup on a shim and no CI job runs the setup files through psql with ON_ERROR_STOP against a Supabase-shaped database; guard - `tests/supabase-policy-targets.test.ts` (vitest, `npm test`).
