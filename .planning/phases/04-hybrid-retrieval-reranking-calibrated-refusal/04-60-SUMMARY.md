---
phase: 04-hybrid-retrieval-reranking-calibrated-refusal
plan: 60
subsystem: rag-lexical-search
tags: [lexical-gather, rescoring, switch-off, migration-1063]
requires:
  - phase: 04-hybrid-retrieval-reranking-calibrated-refusal
    provides: 04-57 (profile at H 10000), 04-58 (record), 1059 (gather term order)
provides:
  - "Migration 1063: switch lexical_rescore_match (default off) for the truncated-call rescoring of both lexical legs; on = off in rows, ranks and scores"
affects: [04-62 (bench gate, verdict, ship or header-only revert)]
actuals:
  tasks: 3
  commits: 7
requirements-completed: [RET-02, RET-04, LEX-05]
key-files:
  created:
    - supabase/migrations/1063_lexical_rescore_match.sql
    - tests/rag-db/lexical-rescore-match.test.mts
  modified:
    - tests/rag-db/lexical-gather-term-order.test.mts
    - tests/rag-db/identifier-document-filter.test.mts
    - tests/rag-db/ingestion-schema.test.mts
    - tests/rag-db/phase32-migrations-apply.test.mts
    - tests/rag-db/lexical-cluster-df-search.test.mts
    - tests/rag-db/phase32-columns-checks.test.mts
    - AGENTS.md
    - tests/rag/agents-guide.test.ts
key-decisions:
  - "1063 rewrites both functions in place (pg_get_functiondef, marker lexical-rescore-match); off emits the HEAD dynamic SQL byte for byte"
  - "Teeth case restores the original definition instead of a rolled-back transaction: hybrid_search_chunks keeps an ON COMMIT DROP temp table per call"
---

# 04-60 summary: rescoring match switch (1063), built, default off

Executed on Opus. USD 0. Local PGlite only; no hosted database, no `rag_runtime_settings` row on any site, no paid call, no package added.

Branch `exec/04-60` from `plan/04-lexical-rescoring` `084ae1a16`. Dependencies 04-57 and 04-58 have SUMMARYs on the branch.

## Migration number

Rescan at execution (2026-12-18): 1,754 origin refs, highest number 1062 (`1062_lexical_index_advice.sql`); 1060 and 1061 header-only.
1063 was free, reserved with a pushed header-only placeholder before any body (`807230957`). `check-migration-numbers`: ok.

## Commits by role (04-62's header-only path reverts these)

| Role | SHA | Subject |
| --- | --- | --- |
| 1063 reservation | `80723095710cf20cb2f47f1dca65c6d892e4d5ec` | chore(db): reserve migration 1063 for plan 04-60 |
| RED | `10160a6ed637126ad8398717713265b9913cba53` | test(db): RED for the rescoring match switch (1063) |
| Feature, BM25 leg (Task 1) | `f33f5648cd7cfb73b6bfec67524336ef5f6c77cd` | feat(db): rescoring match switch for the BM25 leg (1063) |
| Feature, ts_rank_cd leg (Task 2) | `c7d76303dc1c7f50fc8cc5536c856dc912a94cd5` | feat(db): rescoring match switch for the ts_rank_cd leg (1063) |
| AGENTS.md / agents-guide docs (Task 3) | `3e4e690d1f8b6cbb1a638c6293cd4e7fed76c409` | docs(agents): rescoring match switch (1063) |
| Chain-test fix (deviation 2) | `8435778b5745b729c30f12917d477561b06d2f8f` | test(db): the 0801 re-run chain re-applies 1059 and 1063 |
| SUMMARY | this commit | docs(04-60): summary |

A header-only revert must revert all of the feature, docs and both chain-test changes (the chain tests in `f33f5648c`, `c7d76303d` and
`8435778b5` append 1063 and would fail against a header-only 1063 that no longer patches the functions; `lexical-cluster-df-search` and
`phase32-columns-checks` also re-apply 1059, which is correct without 1063 too).

## What 1063 does

- Settings check `rag_runtime_settings_known` rebuilt with the four 1059 keys verbatim plus `lexical_rescore_match IN ('on', 'off')`.
- Per function, three texts patched, each counted exactly once in the real prosrc (counted on a fully migrated PGlite before writing):
  1. `  v_gather_parallel text;\n` gains `  v_rescore_match boolean := false;`
  2. after `PERFORM pg_catalog.set_config('max_parallel_workers_per_gather', v_gather_parallel, true);` (4 spaces in BM25, 6 in
     `hybrid_search_chunks`): `IF v_gather_truncated THEN v_rescore_match := COALESCE(COALESCE(NULLIF(current_setting(...), ''), (row)) = 'on', false); END IF;`
  3. the two rescoring lines become `CASE WHEN v_rescore_match THEN <strip / l.sv @@ q.tsq> ELSE <HEAD text verbatim> END`.
- Precheck 55000: `rag_runtime_settings` exists; unpatched BM25 overloads carry `lexical-gather-bounded`, `rs-fallback:first-pass`,
  `halfvec-search`; unpatched `hybrid_search_chunks` overloads carry `lexical-gather-bounded`, `rs-fallback:gather`, `dense-profile-scope`,
  `lexical-gather-term-order`. Final check: every overload of both functions carries the marker. One transaction; a stop changes nothing.
- INVOKER, VOLATILE, `search_path=""`, `statement_timeout=15s` and the service_role-only grants survive (asserted).

## RED and GREEN

RED (`10160a6ed`, against the placeholder), per mode: failing `on` (session/row run strip), `session wins over the row`, `teeth`,
`settings check`, `catalog`; passing: fixture non-vacuous, HEAD probe precondition (in `before`: truncated calls run `tsvector_to_array`,
complete and unset calls run neither), `off equals HEAD`, `complete gather and bound unset`, `re-run`, `no leak`.

GREEN: `tests/rag-db/lexical-rescore-match.test.mts` 16 cases x 2 modes, all pass:
non-vacuous fixture (truncation changes results, prefix lexeme, weights A-D); off = HEAD + OFF branch on truncated, neither on complete/unset;
on (session, row) = HEAD + ON branch; session `off` over row `on`; `x`/`ON`/`true` read as off; row `off` with session `on` runs ON;
complete gather and unset bound with `on` read nothing (no branch) and equal HEAD; teeth; settings check; catalog (both legs, 1035 and 1036
pins, 1059 markers and anchor kept once); re-run 1063; no leak (restricted group, superseded version, other tenant) with `on`; term order
`tenant_df` and unset on = off on both legs; version scope `all` and `range` with superseded rows reachable, on = off on both legs; re-run
chains; precheck.

Identity matrix: both legs x {3 tokens, 13 tokens incl. one absent token} x {truncated, complete, unset} plus a restricted-access truncated
case, rows/ranks/scores compared with `deepEqual` (exact floats) against HEAD captured before 1063 on the same data.

## Teeth record

Replacing the ON predicate with `(l.sv @@ q.tsq OR true)` changed at least one truncated ON result on each leg in both modes (BM25 and
`hybrid_search_chunks`). The `hybrid_search_chunks` teeth run installs the broken definition and restores the original afterwards (not a
rolled-back transaction: each call creates an ON COMMIT DROP temp table, so two calls in one transaction fail with 42P07); the case asserts
the original is back.

## Re-run outcomes (M5), both modes

- 1063 again: md5(prosrc) of both functions and the check unchanged; results unchanged.
- 1044 then 1063: after 1044 both md5 unchanged, markers kept (incl. `lexical-gather-term-order`), a `lexical_rescore_match` row is refused
  (23514, two-key check); after 1063 accepted; on = off = HEAD on both legs.
- 1051, 1052, 1059 then 1063: same assertions (four-key check refuses the row in between).
- Row present: re-running 1044, 1051 and 1059 each stop with 23514; prosrc and check unchanged.
- Precheck: 1048, 1051, 1052 re-run (both functions lose the 1063 patch, hybrid loses 1059), then 1063 stops with 55000 and changes nothing;
  1059 then 1063 restore the exact same md5 for both functions, row accepted, identity on both legs.
- `lexical-gather-term-order.test.mts`: HEAD capture now excludes 1059 and 1063, applies 1059 then 1063; its re-run case re-applies 1059
  then 1063 and still finds prosrc and results unchanged.

## AGENTS.md fragments edited (section 6)

New bullet after the 1059 bullet ("Rescoring match switch (migration 1063 ..."). The 14 chain fragments that ended at 1059:
1. 08xx block: "... 1048, 1051, 1052 and 1059 in that order" -> "... 1052, 1059 and 1063 in that order"
2-4. 1035, 1036, 1043 bullets: "re-run 1048, 1051, 1052 and then 1059" -> "... 1052, 1059 and then 1063"
5. 1059 bullet: "after re-running 1044 or 1051, re-run 1059 (with" -> "re-run 1059 and then 1063 (with"
6. 1059 bullet: "re-run, re-run 1059, put the row back" -> "re-run 1059 and then 1063, put the row back"
7. 1059 bullet: "re-run 1051, 1052 and then 1059;" -> "... 1059 and then 1063;"
8. Halfvec bullet: "re-run 1035, 1036, 1043, 1044, 1048, 1051, 1052 and then 1059" -> "... 1059 and then 1063"
9. Halfvec bullet: "after re-running 1035, 1036, 1043 or 1044, re-run 1048, 1051, 1052 and then 1059" -> "... 1059 and then 1063"
10. Halfvec bullet: "re-run 1048, 1051, 1052, 1059 and 1049 (then 0410)" -> "1048, 1051, 1052, 1059, 1063 and 1049 (then 0410)"
11. Identifier filter: "... 1048, 1051, 1052 and 1059;" -> "... 1052, 1059 and 1063;"
12. Phase 4.2 new-tables line: "... 1052 and 1059 in that order" -> "... 1052, 1059 and 1063 in that order"
13. 1051 bullet: "re-run 1051, then 1059 (with" -> "re-run 1051, then 1059 and 1063 (with"
14. 1052 bullet: "re-run 1052, then 1059;" -> "re-run 1052, then 1059 and 1063;"

`grep -oE '1059( in that order|[);]| and 1049| \(with|, put)' AGENTS.md | wc -l` = 0 (HEAD 14); the "1052 ... 1059" end grep prints
nothing; "builds on the 1048 body" count stays 3. `tests/rag/agents-guide.test.ts`: four pinned strings and the count updated, one new case
(bullet fragments, no section 6 chain ends at 1059, both named files exist): 420/420.

## Deviations

1. `tests/rag-db/lexical-cluster-df-search.test.mts` (not in `files_modified`): its re-run case re-applies the chain up to 1048 and compares
   the BM25 catalog md5; with 1063 the expected body carries the patch, so the case now runs 1051, 1052, 1059 and 1063 after each 1048, the
   M5 rule (research expected it to pass unchanged).
2. `tests/rag-db/phase32-columns-checks.test.mts` (not in `files_modified`): the 0801 re-run case's later-file list ended at 1058, so after
   1048 the BM25 body lost the 1063 patch; added `1059_` and `1063_` (passes at the base commit without them, fails with 1063 until fixed).
3. Teeth for `hybrid_search_chunks` restores the original definition instead of a rolled-back transaction (see Teeth record).

## Verification (gates run)

- `python3 scripts/ci/fill-tiktoken-cache.py`; `npm ci --ignore-scripts` (ok).
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: no Phase 1 type errors.
- `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification`, `check-migration-numbers`: all exit 0
  (no new `RAG_*` variable, so no init-env/env.ts/config-server/Config UI change).
- Task 1 verify set (6 files): 155/155. Task 2 verify set (14 files): 284 pass, 2 skips (pre-existing, mode/env conditional), 0 fail after
  deviation 1.
- rag-db targeted set, foreground, both modes: every `tests/rag-db` file naming `hybrid_search_chunks`, `rag_bm25_search_chunks` or
  `rag_runtime_settings` (70) plus `*grants*`, `*search-path*`, `schema-equality`, the three chain tests, `halfvec-off-equals-today` and
  `phase32-columns-checks` (75 files): 0 failures after deviation 2; skips only mode/env conditional (single-tenant one-tenant cases,
  `RAG_DB_TEST_PG_URL` unset). The full 40-shard rag-db run is left to the merge train (executor brief).
- `npx vitest run tests/rag/agents-guide.test.ts`: 420/420.
- `npm run test-rag -- --out eval/out/04-60`: gate PASS, absolute gate PASS, "All paired differences zero: yes".
- `npm run test-rag -- --fixture-mode ingest --out eval/out/04-60-ingest`: gate PASS, absolute gate PASS, "All paired differences zero: yes".

## Owner desk (not run by the executor)

- Nothing to turn on yet: the verdict and the offer of the row write come from plan 04-62. Applying 1063 on a site after 1059 is harmless
  (it stops with 55000 otherwise); nothing changes while the row is absent, and the switch acts only on calls whose gather bound is set and
  truncates; no site sets a bound today.
- Operators: with a `lexical_rescore_match` row present, re-running 1044, 1051 or 1059 stops with 23514 (delete the row, re-run, re-run
  1063, put the row back).

## Merge note

04-60 and 04-62 go in the same merge train; 04-62 branches from this tip.

## Deferred

- Exact BM25 scoring of the 500 candidates, re-sort of the gathered pairs, carrying the detoasted value into `scored`, tenant term order
  cost (D-37): unchanged from the plan, not planned.
