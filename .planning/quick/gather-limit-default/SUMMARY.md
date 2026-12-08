# Quick: gather-limit default (migration 1044) — SUMMARY

Branch `exec/quick-gather-limit-default`, from main `d3c920bb`. Executor session for dispatcher session_01X342shLsAZx6PYph2vA7hc.
Revision 2 (dispatcher decision): the same migration 1044 also stores a default for `rag.bm25_first_pass_limit`.

## What changed

- `supabase/migrations/1044_lexical_gather_default.sql` (common file for both deployment modes, not folded, idempotent).
  - New table `public.rag_runtime_settings(key text PK, value text, updated_at)`. CHECK `rag_runtime_settings_known` allows:
    - `lexical_gather_limit`: a positive integer of at most 7 digits (the 1043 parse);
    - `bm25_first_pass_limit`: a positive integer of at most 6 digits (the 1036 parse).
    The constraint is dropped and re-added on every run, so a re-run updates it. RLS is on with no policy. All privileges are revoked
    from PUBLIC, anon, authenticated and service_role, then SELECT is granted to service_role.
  - Both functions are rewritten in place from `pg_get_functiondef`, as 1012 does. Each patched assignment becomes
    `COALESCE(NULLIF(current_setting('<rag.x>', true), ''), (SELECT value FROM public.rag_runtime_settings WHERE key = '<x>'))`:
    - `v_gather_setting` in both functions (marker `rs-fallback:gather`);
    - `v_pre_setting` in `rag_bm25_search_chunks` (marker `rs-fallback:first-pass`).
    INVOKER, VOLATILE, `SET search_path = ''` and the service_role-only EXECUTE grants are unchanged. An assignment whose marker is
    present is skipped. An assignment still to patch that is not found exactly once stops with 55000.
- `tests/rag-db/lexical-gather-default.test.mts` (new, both modes, 40 tests).
- `AGENTS.md`: one line for 1044 under Phase 4.4, with its re-run rule.
- `.planning/quick/gather-limit-default/`:
  - EVAL-PLAN.md (pre-registered, plus addendum 1) and eval-gather-default.mts;
  - eval-result.json and eval-result-bm25-addendum.json;
  - OWNER-APPLY.md (Chinese).

## Decisions

- Config table, not a function parameter default. A parameter default would change both signatures, and so the PostgREST call shape,
  the grants and the BM25 parity tests. A table row can also be changed by the owner in SQL with no migration.
- Priority, for each key on its own: session/role setting (any non-empty value, `'0'` included) > table row > no bound.
  - An empty setting (set and then RESET in the session) counts as unset.
  - With no row the variable is NULL where 1036/1043 had NULL or `''`, and both mean no bound, so the unset paths run unchanged.
- Recommended values:
  - `lexical_gather_limit = 50000`: approved by the owner (SET LOCAL timing on medical).
  - `bm25_first_pass_limit = 1`: 1036 clamps it to the candidate cap. Evidence: the 04-53 bench variants e and g
    (`.planning/debug/lexical-gather-bound-bench.md`), 04-53-SUMMARY and the AGENTS.md operator line all use `'1'`.
- The BM25 leg takes the gather bound only while its first pass is bounded, so medical needs both rows if it serves BM25.
- In-place patch instead of copying the ~1200-line bodies. It keeps whatever body is newest, including the 1041 timeout work if that
  lands first. Re-run rule: after re-running 1043 (or anything that re-runs it), re-run 1044.
- One common file instead of `.single-tenant.sql` / `.multi-tenant.sql` variants: the table and the patch do not depend on the
  deployment mode (same as 1043). Tests cover both modes.
- No purge hook: the table holds no tenant or document data (not covered by purge-store-coverage).

## TDD

- Revision 1: RED `fb77fcc3e` (26 assertion failures: `public.rag_runtime_settings exists`, `carries the 1044 fallback`), then
  GREEN 30/30.
- Revision 2: RED `5342eb107` (14 assertion failures: `the table accepts bm25_first_pass_limit = 1`, `carries the gather fallback
  once`), then GREEN `b01f43573`, 40/40.
- Revision 2 covers:
  - a first-pass row equals the same session setting;
  - session `'0'` wins over the row;
  - both rows equal both session settings;
  - the gather row alone leaves the BM25 first pass unbounded;
  - a probe showing that the gather bound changes the BM25 result on this fixture;
  - the row is read as service_role;
  - the CHECK limits for both keys;
  - marker counts per function;
  - a re-run test.

## Eval

- Main eval, pre-registered at `1e846981a`; first run on revision 1, re-run on revision 2 with the same result:
  - Population: all 571 golden questions, both modes, prechunked.
  - Arms: both lexical legs, A (no row) vs B (gather row 50000).
  - Result: **PASS**, 0 of 1142 calls differ in each mode. The largest Sigma was 467.
  - Recall@10 / MRR@20 were identical in both arms: hybrid 0.7387 / 0.6224, BM25 0.7553 / 0.6595. Unanswerable questions with
    lexical rows: 120/150 in both arms.
- Addendum 1, registered at `c369cb211`, script `53539c746` committed before the run:
  - Arms: BM25 leg, C (no rows, no session settings, today's unbounded first pass) vs D (rows fp=1 + gather 50000) vs E (the
    session settings of D).
  - Result: **PASS**, D vs E 0/571 and D vs C 0/571 calls differ in each mode. Recall@10 0.7553 and MRR@20 0.6595 in every arm.
- Both runs are no-regression checks at fixture scale only, because every match count is below the candidate cap (500) and below
  50000. Cost: $0.

## Gates run

- `node --import tsx --test` on these tests/rag-db files, both modes: 207 pass, 0 fail, 1 skipped (the skip was already there).
  - lexical-gather-default, lexical-gather-bounded, bm25-first-pass-bounded, lexical-leg-bounded-rank, bm25-filter-parity;
  - every `*grants*` and `*search-path*` file.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: clean. Run on revision 1; revision 2
  changes no TypeScript outside tests and the .planning script.
- check-rag-boundary, check-config, check-language-literals, check-settings-classification: all ok.
- vitest: no TS module under src/ changed, so no test file imports a changed module; none run.
- `npm run test-rag` prechunked and `--fixture-mode ingest`:
  - revision 1: both exit 0, gate PASS (prechunked 9 skipped, ingest 10 skipped), absolute gate PASS (enforce, strict);
  - revision 2: same result, both exit 0, gate PASS (9 and 10 skipped), absolute gate PASS.

## Operator actions

See OWNER-APPLY.md:
- read-only precheck, including whether BM25 is in use;
- apply 1044, then one `INSERT ... ON CONFLICT` with both rows (gather 50000, first pass 1; either row can go alone);
- rollback: `DELETE` the rows, or re-run 1043;
- SET LOCAL timing comparison for both legs.

No real database was touched.
