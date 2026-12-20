---
review: 1064-online
scope: ops/1064-online @ dd0b60defe3adf817e919fb147d83b732de8d34c (base main 77ebbe59e9287eebc52793913db007442b3849af)
files: supabase/ops/1064-online/{00-preflight.sql,01-column.sql,02-check-not-valid.sql,03-guard-trigger.sql,04-functions.sql,05-validate.sql,check.sql,README.md}, tests/rag-db/identifier-stamp-online.test.mts
verdict: CLEAN
counts: { blocker: 0, warning: 0, info: 5 }
---

# 1064 online apply: code review

Verdict **CLEAN** (0 blockers, 0 warnings, 5 info). Compared against `supabase/ops/1052-online/` and
`supabase/migrations/1064_identifier_pattern_stamp.sql`. No remote database, no live site, $0.

## Tests run (local PGlite)

| Test | Result |
| --- | --- |
| tests/rag-db/identifier-stamp-online.test.mts | pass 18, fail 0 |
| tests/rag-db/identifier-index.test.mts | pass 23, fail 0 |
| tests/rag-db/identifier-stamp-guard.test.mts | pass 8, fail 0 |
| tests/rag-db/identifier-patterns.test.mts | pass 16, fail 0 |
| tests/rag-db/schema-migrations.test.mts | pass 28, fail 0 |

Extra drift probe (throwaway test, not committed): after a plain 1064 apply, `check.sql` read `ok = false` for a grant to `anon`,
a grant to PUBLIC, the guard trigger disabled, SECURITY DEFINER on a function, an extra function setting, a column default and a
weaker CHECK regex, and `ok = true` again after each was restored. It stays `ok = true` for a renamed OUT column with an identical
body (INFO-3).

## Focus 1: lock safety (pass)

- Every step file: `BEGIN; SET LOCAL lock_timeout = '5s'; SET LOCAL statement_timeout = '30s'|'60s'` before the first lock.
- 01 ADD COLUMN (nullable, no default) and 02 ADD CONSTRAINT ... NOT VALID take AccessExclusiveLock on `documents` with no scan and no
  rewrite; each transaction holds it only for a catalog change. The migration's `DROP TRIGGER IF EXISTS` (AccessExclusiveLock) is
  replaced by a conditional CREATE TRIGGER (ShareRowExclusiveLock: readers do not wait, writers wait for a sub-second transaction).
- 04 touches the catalog only; 05 runs VALIDATE under ShareUpdateExclusiveLock, with a 60 s statement timeout, below the 524 at about 125 s.
- No statement names `document_chunks`. The test asserts this, no DROP TRIGGER, no LOCK TABLE and VALIDATE only in step 05.

## Focus 2: end-state equality (pass)

- 04 function blocks and REVOKE/GRANT lines equal the 1064 text (test). In both modes the snapshot of every public function definition
  and ACL, the triggers, columns, constraints and indexes of `documents` and `document_chunks`, and the document rows is equal to a
  plain apply: after the steps, after re-runs, after VALIDATE on both, and after the rest of the chain.
- `check.sql` checks body md5, SECURITY INVOKER, volatility, `search_path=""`, the service_role, anon and authenticated grants (anon
  also catches PUBLIC), the column type, null and default, the exact CHECK text (with or without NOT VALID) and the trigger text and
  enabled state. Partial states read `ok = false`.

## Focus 3: idempotency, refusal, stop rule, rollback (pass)

- Re-runs are no-ops (test). 02, 03 and 05 refuse (55000) before 01; 04 refuses until 01–03 exist; 03 refuses a same-named trigger
  with another definition (test).
- Stop rule: retry only 55P03, once, after a fresh `go`. A 524 is followed by a read-only preflight. A 57014 in step 05 is skipped.
- Rollback drops only the 1064 objects (functions, trigger, constraint, column) with IF EXISTS and no CASCADE, so it touches no other
  object. The README says the app goes back first and the stamps are lost.

## Focus 4: preflight `go` (pass)

- Prerequisites: 0320 (`rag_guard_ingest_state()`), 0854 (`identifiers_norm` on documents and chunks, `rag_identifier_patterns`),
  0858 (`rag_identifier_patterns_list(text)`), 0860 (`rag_index_backfill_documents(text, text, uuid, integer)`) and
  `rag_assert_tenant_key(text)`. The signatures match the migrations, and the test reads `go = true` before 1064 in both modes.
  0858 is stricter than the migration's own precheck, which is harmless.
- `go` is false while a lock request on `documents` is waiting or a session holding a lock on `documents` has had a transaction open
  for more than 60 s. `long_xacts` is advisory. The README states the limit when `pg_stat_activity` is not readable.

## Focus 5: secrets and tenant data (pass)

No keys or tokens. Project refs are the ones already in `.claude/rules/supabase-access.md`. The test fixtures use neutral values
(`example.invalid`, synthetic UUIDs, the `bbb…` stamp).

## Info

- **INFO-1 (01-column.sql:25, README.md:37):** `ADD COLUMN IF NOT EXISTS` takes AccessExclusiveLock on `documents` before it checks
  whether the column exists. A re-run after step 01 succeeded (the README says "start again at step 1" on a partial state) still
  queues a brief, bounded AccessExclusiveLock. Option: guard the ALTER with an existence check in a DO block, as step 02 does.
  Alternatively, align the README with the preflight comment ("continue from the first missing step").
- **INFO-2 (00-preflight.sql:44–47):** the `pg_locks` join filters on `relation` only, not `l.database`. A lock in another
  database on the same oid could make `go` false. This can only make the check more cautious, never wrongly allow a step. Option: add
  `AND l.database = (SELECT oid FROM pg_database WHERE datname = current_database())`.
- **INFO-3 (check.sql:7–22):** functions are compared by body md5, security mode, volatility, config and grants, not by argument
  names or the RETURNS TABLE columns. Drift of that shape with the same body reads `ok = true` (probe). Step 04's CREATE OR REPLACE
  would fail with 42P13 on such a drift, so it can only arise after the apply. Option: also compare `pg_get_function_result` and
  `proargnames`.
- **INFO-4 (02-check-not-valid.sql:18–25):** an existing constraint with that name and another definition is left in place silently,
  as in the migration. Step 03 refuses the matching case for the trigger. `check.sql` catches it (`check_ok = false`), so the end
  check covers it. A 55000 here would match step 03.
- **INFO-5 (README.md:58):** "each statement on its own with `SET lock_timeout = '5s';` first": through the Management API each
  call is its own session, so the SET must be in the same call as each statement (or use `BEGIN; SET LOCAL ...; <stmt>; COMMIT;`).
  The wording allows that reading. Spelling out the exact call would remove the ambiguity.
