# Quick: gather-limit default (migration 1044) — SUMMARY

Branch `exec/quick-gather-limit-default`, from main `d3c920bb`. Executor session for dispatcher session_01X342shLsAZx6PYph2vA7hc.

## What changed

- `supabase/migrations/1044_lexical_gather_default.sql` (common file for both deployment modes, not folded, idempotent).
  - New table `public.rag_runtime_settings(key text PK, value text, updated_at)`. A CHECK allows only key `lexical_gather_limit` with a
    positive integer of at most 7 digits. RLS is on with no policy. All privileges are revoked from PUBLIC, anon, authenticated and
    service_role, then SELECT is granted to service_role.
  - `hybrid_search_chunks` and `rag_bm25_search_chunks` are rewritten in place from `pg_get_functiondef`, as 1012 does. The only change
    is the one 1043 assignment of `v_gather_setting`, which becomes
    `COALESCE(NULLIF(current_setting('rag.lexical_gather_limit', true), ''), (SELECT value FROM public.rag_runtime_settings WHERE key = 'lexical_gather_limit'))`
    (marker `runtime-settings-fallback`). Security mode (INVOKER), VOLATILE, `SET search_path = ''` and the service_role-only EXECUTE
    grants are unchanged. A body that already carries the marker is skipped. A missing 1043 assignment stops with 55000.
- `tests/rag-db/lexical-gather-default.test.mts` (new, both modes).
- `AGENTS.md`: one line for 1044 under Phase 4.4, with its re-run rule.
- `.planning/quick/gather-limit-default/`: EVAL-PLAN.md (pre-registered), eval-gather-default.mts, eval-result.json, OWNER-APPLY.md (Chinese).

## Decisions

- Config table, not a function parameter default. A parameter default would change both signatures, and so the PostgREST call shape,
  the grants and the BM25 parity tests. A table row can also be changed by the owner in SQL with no migration.
- Priority: session/role setting (any non-empty value, `'0'` included) > table row > no bound. An empty setting (set and then RESET in
  the session) counts as unset. With no row, `v_gather_setting` is NULL where 1043 had NULL or `''`, and both mean 0, so the 1043
  unset path runs unchanged.
- In-place patch instead of copying the ~1200-line bodies. It keeps whatever body is newest, including the 1041 timeout work if that
  lands first. Re-run rule: after re-running 1043 (or anything that re-runs it), re-run 1044.
- One common file instead of `.single-tenant.sql` / `.multi-tenant.sql` variants: the table and the patch do not depend on the
  deployment mode (same as 1043). Tests cover both modes.
- No purge hook: the table holds no tenant or document data (not covered by purge-store-coverage).
- Out of scope, recorded: `rag.bm25_first_pass_limit` still has no stored default, so on Supabase the row bounds only the ts_rank_cd
  leg unless that setting is set too.

## TDD

- RED `fb77fcc3e`: 26 assertion failures in both modes (`public.rag_runtime_settings exists`, `carries the 1044 fallback`).
- GREEN: 30/30 tests, including a re-run test (1044 twice; re-running 1043 drops the fallback; 1044 again restores it).

## Eval (pre-registered `1e846981a`, run afterwards)

Every golden question (571), both modes, prechunked. Both lexical legs, arm A (no row) vs arm B (row = 50000). Result: **PASS**,
0 of 1142 calls differ in each mode. The largest Sigma was 467, far below 50000, so the gathered branch ran inside its identity
range. Lexical recall@10 / MRR@20 were the same in both arms: hybrid 0.7387 / 0.6224, BM25 0.7553 / 0.6595; unanswerable questions
with lexical rows were 120/150 in both arms. This is a no-regression check at fixture scale only. Cost: $0.

## Gates run

- `node --import tsx --test` tests/rag-db: lexical-gather-default, lexical-gather-bounded, bm25-first-pass-bounded,
  lexical-leg-bounded-rank, bm25-filter-parity, every `*grants*` and `*search-path*` file (both modes): 167 pass, 0 fail, 1 skipped
  (pre-existing skip). Plus lexical-gather-default alone: 30/30.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: clean.
- check-rag-boundary, check-config, check-language-literals, check-settings-classification: all ok.
- vitest: no TS module under src/ changed, so no test file imports a changed module; none run.
- `npm run test-rag` prechunked and `--fixture-mode ingest`: both exit 0; gate PASS (prechunked 9 skipped, ingest 10 skipped), absolute gate PASS (enforce, strict).

## Operator actions

See OWNER-APPLY.md: read-only precheck, apply 1044, `INSERT ... ON CONFLICT` the value 50000, rollback (`DELETE` the row, or re-run
1043), and the SET LOCAL timing comparison. No real database was touched.
