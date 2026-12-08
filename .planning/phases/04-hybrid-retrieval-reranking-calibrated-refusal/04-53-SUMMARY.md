# 04-53 summary: lexstats timeouts (1042) and bounded lexical gather (1043)

Branch `exec/04-53` from `exec/04-53-t1` (6d003443b). Task 1 is summarised in `04-53-T1-SUMMARY.md` (1042, shippable alone).

REG_SHA (plan as registered before Task 1): `aaee7262f6a244442ef1372b83f22169c8927e07`; `git diff REG_SHA..HEAD -- 04-53-PLAN.md` empty before and after the gated bench.

## Migration numbers
- Scan (Task 1): 1474 origin refs; files reach 1036; plan text names 1040-1041 (Phase 9); nothing at 1042 or 1043.
- N_LEX = 1042 (`148eb420e` reserve, `6d003443b` body). N_GATHER = 1043 (`a67bb811a` reserve on `reserve/04-53-1043`, cherry-picked here as `004d8114`, body in `28e02448`). `check-migration-numbers` passes.

## Commits
- Lexstats-only ship (c1 + c3): `148eb420e`, `6d003443b` (and the revert of the 1043 placeholder on `exec/04-53-t1`, `38439223a`).
- `004d8114` chore(db): reserve migration 1043 (cherry-pick of a67bb811a).
- `28e02448` feat(db): bounded rarest-first lexical gather in hybrid_search_chunks (1043).
- `4be1b825` feat(db): bounded lexical gather in the BM25 first pass, parity and re-run rules (1043).
- `a05df0cd` chore(bench): gather variants e/f/g, ids, overlap, gate.
- bench record commit `docs(04-53): lexical gather bench record, gate PASS`.
- `82bbd76d` test(db): phase32 apply test knows the 1042 lexstats timeouts and the 1043 re-run order.

## What 1043 does
- `hybrid_search_chunks` (1035 body) and `rag_bm25_search_chunks` (1036 body) read `rag.lexical_gather_limit` (H). Unset, '0', '', non-numeric, negative or 8+ digits: the 1035 lexical `RETURN QUERY EXECUTE` and the 1036 final statement run verbatim (text-pin tests). The uncapped `rag.lexical_candidate_limit='0'` path and BM25 without `rag.bm25_first_pass_limit` ignore the gather.
- Set: H clamped to [cap (BM25: first-pass bound), 1000000]; terms gathered rarest first (hybrid: pg_stats element frequency, lexeme order when none; BM25: stored idf), each with `LIMIT left + 1` under the unchanged filter text and `$14` clause; truncated only when a term returns more than the budget left, so identity holds exactly for Sigma hits <= H; later terms never read. Truncated: top min(H, 4 x cap) rows by gathered weights rescored over every term, then the 1035/1036 selection and ranking. Parallel workers off for the gather loop via transaction-local `set_config`, restored after. SECURITY INVOKER, `search_path=""`, grants service_role only, both modes.
- Deviations: (1) the not-truncated path passes the gathered pairs back in the 1035/1036 term order (and BM25 reads idf with a scalar subquery instead of a join) so each row's float sums add in the same order as 1035/1036; (2) the rescoring detoasts each row's `lexical_tsv` once (`tsvector_to_array` in an `OFFSET 0` lateral) instead of `@@` per term: the first version read 3.9x the TOAST of the unset call and failed the plan's TOAST bound; (3) both functions were written in the Task 2 commit's migration file (the Task 3 commit carries the BM25 parity, chains and AGENTS.md); (4) the gate logic is in `scripts/rag/bench/lexical-scale-gate.py`, called by `lexical-scale-bench.sh gate`. No PA50 switch.

## Tests
- `tests/rag-db/lexical-gather-bounded.test.mts` (new, both modes, 3,000 TOASTed chunks, RARE 2% / MID 50% / COMMON 95%, leak probes): RED against the placeholder: 22 pass, 12 fail counting suite rollups (bound, text pins, leak probe and fallback failed); GREEN 34/34. Covers default, identity (narrow, H=1000000, H=Sigma exactly), bound (heap rows, no seq scan, GIN reads below unset, TOAST), shape and exact scores, RARE kept, determinism, clamp, no leak (restricted group, superseded version, other tenant), parallel restore, pg_statistic-deleted fallback, text pins, grants.
- Extended: `bm25-filter-parity` (gathered() for every filter and access case, both legs), chains in `ingestion-schema`, `phase32-columns-checks`, `identifier-document-filter`, `lexical-cluster-df-search`.
- Shard 1 (parity, identifier-document-filter, ingestion-schema, phase32-columns-checks, lexical-cluster-df-search): 160 pass, 0 fail, 1 skip (pre-existing single-tenant skip).
- Shard 2 (bm25-first-pass-bounded, bm25-search, lexical-leg-bounded-rank, live-profile-filter, lexical-dictionary-e2e, access-selective-recall, lexical-leg-run, hybrid-search, hybrid-filters, hybrid-tenant, hybrid-grants, hybrid-42-params): 159/159.
- Shard 3 (access-canary-matrix, schema-equality, search-path-empty, definer-search-path-pglite, search-rpc-grants-pglite, base-invoker-grants, lexical-stats-grants, lexstats-statement-timeout, phase32-migrations-apply): 267/271 on the first run; the 4 failures were all in `phase32-migrations-apply`: (a) its restore list re-ran 0938 without 1035/1036 before 1043, so the 1043 precheck stopped with 55000; (b) its proconfig pin over every function from 0801 on also covers `rag_lexstats_rebuild`/`rag_lexstats_check`, so it failed on the Task 1 (1042) timeouts too (missed by the Task 1 run). Fixed in `82bbd76d` (restore list gets 1035, 1036, 1042, 1043; `tests/helpers/large-version-writers.ts` OWN_TIMEOUTS lists the two lexstats functions): phase32-migrations-apply 10/10; the other helper users (scope-tags, quarantine-reasons, upload-approval, supersession, effective-dates, phase32-columns-checks) 197/197.
- `npm run test-rag` prechunked and `--fixture-mode ingest`: gate PASS, "All paired differences zero: yes" in both.
- `npx next typegen && npx tsc --noEmit`: 0 errors. `npm run typecheck:new`: ok. `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification`, `check-migration-numbers`: all exit 0. `npm ci --ignore-scripts`: ok.
- Not run: the full `tests/rag-db/*.test.mts` shard set (quota rule: shards above cover every touched function).

## Bench gate
- Native PG16 at 63k and 630k chunks, H = 50000, work_mem 4MB and 7MB, record `.planning/debug/lexical-gather-bound-bench.md`.
- `04-53 gate: PASS` (G1-G6 all pass; 40 cells with Sigma hits <= H identical as ordered id and score arrays).
- 630k medians of five queries (f hybrid / g BM25, ms): 4MB 247/396 (3 tok), 277/433 (9), 309/471 (13); 7MB 251/378, 283/433, 319/479. Worst cell: f 708 ms, g 839 ms. Today (b/e, report-only): 2.3-5.5 s medians at 4MB, worst 16.5 s.
- 63k overlap f vs b and g vs e: 75/75 on all 15 cells at both work_mem values. Report-only 630k overlap: the broadest questions (9/13 tokens q0-q2) are 0/75 against 1035/1036 (plan Open Question 5), so the real-population eval gate decides any rollout.

## Owner desk (printed only; never run; no hosted DB touched)
Lexstats: see `04-53-T1-SUMMARY.md` (apply 1042, check proconfig, `npm run rag:lexstats -- enable --tenant <key>` without `disable`, then `check`).
Gather (only after 1035 and 1036 are applied; no behaviour change while the setting is unset):
1. Apply `supabase/migrations/1043_lexical_gather_bounded.sql` (stops with 55000 without the 1035/1036 bodies).
2. Turning it on is a later owner decision after an eval gate on the real population: `ALTER ROLE authenticator SET rag.lexical_gather_limit = '50000';` (and `ALTER ROLE authenticator SET rag.bm25_first_pass_limit = '1';` for the BM25 leg), effective for new PostgREST connections. Roll back with `ALTER ROLE authenticator RESET rag.lexical_gather_limit;`. Rollback of the migration: re-run 1035 and then 1036.
