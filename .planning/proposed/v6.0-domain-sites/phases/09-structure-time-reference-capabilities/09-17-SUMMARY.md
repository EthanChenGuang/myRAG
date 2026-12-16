---
phase: 09-structure-time-reference-capabilities
plan: 17
status: complete
requirements: [CAP-04]
branch: exec/09-17
base: 8609f6dc (plan/phase-09)
migration: 1039_effective_dates_import_origin.sql
---

# 09-17 SUMMARY: import origin for effective dates (SQL half of CAP-04)

Executed on Opus (Fable at limit), per the owner's model rule.

## Migration number

Scan of every origin branch (`git fetch origin '+refs/heads/*:refs/remotes/origin/*'`, `git ls-tree` over each ref): above 1036 only 1042 and 1043 exist; 1037-1041 are free on every branch. Claimed **1039** (the orchestrator's assignment and the index candidate). Placeholder `1555cc32c` committed and pushed before the body `61ddf097c`.

## What changed

- `supabase/migrations/1039_effective_dates_import_origin.sql` (common file, both modes, idempotent, not folded):
  - precheck `effective_dates_import_origin_precheck` (55000 `1039: apply 0801 and 0807 first`);
  - `documents_effective_dates_origin_values` widened to `extracted`, `admin`, `import` by one `ALTER TABLE ... DROP/ADD CONSTRAINT`, run only when the definition does not already name `import`;
  - `rag_set_document_effective_dates` rebuilt on its 0807 body: service path accepts `extracted` and `import`; `import` with a confidence raises `invalid_confidence`; `kept_admin` test first, then `kept_import` for an `extracted` write on imported dates; NULL confidence stored for `import`; SECURITY DEFINER, `SET search_path TO ''` then `SET statement_timeout = '60s'` in the definition;
  - `rag_propose_document_effective_dates` rebuilt on its 0807 body with `kept_import` after `kept_admin`; SECURITY INVOKER;
  - the four 0807 REVOKE/GRANT lines, `COMMIT`, `NOTIFY pgrst`.
  - Header carries the re-run rule: after re-running 0807, re-run 1039; 0801 keeps the widened check; 1031 after 1039 is harmless.
- `tests/rag-db/effective-dates-import.test.mts` (new): 13 cases per mode (check, import write on document and every chunk, cache invalidation, open ends, all precedence directions, refusals, grants, catalog, second apply), plus the multi-tenant cross-tenant `not_found` case (asserts both tenants exist first) and the single-tenant key-mode refusal.
- `tests/rag-db/large-version-writer-timeout.test.mts`: one re-run test per mode — 0807 alone drops the timeout and refuses `import` (`invalid_origin`); 1039 after it restores `statement_timeout=60s` and accepts `import`.
- `tests/helpers/large-version-writers.ts`: **left unchanged** (its signature entry and `writerProconfig` already cover the new definition).

## Commits

| Task | Commit | |
|------|--------|--|
| 1 step 1 | `1555cc32c` | placeholder claiming 1039 (pushed at once) |
| 1 RED | `4040b7756` | new test file; 21 of 26 cases failed on assertions (check lacks `import`, `invalid_origin`) |
| 1 GREEN | `61ddf097c` | migration body; 45/45 pass with `effective-dates.test.mts` |
| 2 | `2ba0a9483` | re-run test in the timeout test |

Task 2 RED: the Task 2 precedence/refusal/grant cases were written into the Task 1 RED commit and already failed there; Task 1's body made them pass, so no separate RED commit for them. The re-run test passed on first run against the Task 1 body (it pins existing behaviour). No GREEN fix was needed in Task 2.

## Gates (all foreground, PGlite only, both modes inside the files)

- `node --import tsx --test tests/rag-db/effective-dates-import.test.mts tests/rag-db/large-version-writer-timeout.test.mts tests/rag-db/effective-dates.test.mts tests/rag-db/search-path-empty.test.mts tests/rag-db/definer-search-path-pglite.test.mts tests/rag-db/base-invoker-grants.test.mts tests/rag-db/purge-grants.test.mts`: 113 tests, 112 pass, 0 fail, 1 skipped (pre-existing single-tenant skip in `purge-grants`, also skipped on the base commit).
- `tests/rag-db/schema-equality.test.mts`: 45/45 pass.
- `tests/rag-e2e/phase32-all-off.test.mts`: 14/14 pass (needed `python3 scripts/ci/fill-tiktoken-cache.py` and a retried `uv sync` of `rag-sidecar` in this container; environment only).
- `check-migration-numbers`, `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification`: exit 0.
- `npm run typecheck:new`: clean. `npx next typegen && npx tsc --noEmit -p tsconfig.json`: no errors.
- Guards: no other migration changed vs `origin/main`; 0410 and the allow-list unchanged.
- Acceptance greps: `SET statement_timeout = '60s'` 1, `SECURITY DEFINER` 1, `'extracted', 'admin', 'import'` 1, `kept_import` 2 (file) / 13 (test), `0807_effective_dates.sql` in the timeout test 2.

## Deviation: one acceptance grep is wrong in the plan

`grep -v '^--' ... | grep -c -E "CREATE (TABLE|INDEX|TRIGGER)|ADD COLUMN|INSERT INTO"` expects 0 but returns **1**: the hit is `INSERT INTO public.rag_admin_audit` inside the setter's admin-path body (line 147), copied verbatim from 0807 as the plan requires ("the admin branch is unchanged"; Task 2 requires one audit row on an admin write). The migration itself creates no table, index, trigger or column and writes no row at apply time. Left verbatim rather than reformatting the line to dodge the grep.

## Deferred

- None in scope. Environment note: a fresh container needs the tiktoken cache filled and `rag-sidecar` synced before `phase32-all-off` runs.

## Owner items

- None. Live apply of 1039 is step S33-1 of plan 09-33 (D-32). Plan 09-32 adds 1039 to the 1031 re-run list in `AGENTS.md`.
