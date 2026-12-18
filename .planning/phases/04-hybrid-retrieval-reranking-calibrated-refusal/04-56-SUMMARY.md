---
phase: 04-hybrid-retrieval-reranking-calibrated-refusal
plan: 56
subsystem: rag-lexical-search
tags: [ts_rank_cd, lexical-gather, multi-tenant, term-order, bench]
requires:
  - phase: 04-hybrid-retrieval-reranking-calibrated-refusal
    provides: 04-53 (1043 gather bound), 1044 (rag_runtime_settings), 1051/1052 (in-place rewrites of hybrid_search_chunks)
requirements-completed: [RET-02, RET-04, LEX-05]
---

# 04-56 summary: tenant-aware gather term order (migration 1059, LS-7)

Plan 04-56 of phase 04 (not the merged quick branch `exec/quick-04-56-cursor-predicate`, which only shares the name). Branch `exec/04-56`
from `main` `b2f627f60`, merged with `origin/plan/lexical-scale-followups-check` `5ed0d2ae` (the checked plans and the CHECK file).
Executed on Opus. USD 0: local PGlite and a local PG16 bench only; no hosted database, no paid call, no settings row, no index build, no
deploy.

**Bench verdict: `04-56 gate: FAIL (TO-5)`.** TO-1, TO-2, TO-3 (LS-7 isolation, min overlap 0.973) and TO-6 pass; the cost gate TO-5
misses in 5 of 18 cell/token readings. Recorded and not rerun; the switch stays off.

## Migration number
1059. Rescan on 2026-12-17 of all 1,740 origin branches (`git fetch origin '+refs/heads/*:refs/remotes/origin/*'`, `git ls-tree` of
`supabase/migrations/` on each): highest file number 1058 (6 branches); plan text on `origin/plan/*` and `origin/exec/*` names 1059-1062
only in the 04-56..04-59 plans. Reserved with a pushed header-only placeholder (`e82aa233b`) before the body.

## Commits
- `e82aa233b` chore(db): reserve migration 1059 for the tenant-aware gather term order
- `c360e1c62` test(db): RED for the tenant-aware gather term order
- `ba10728fa` feat(db): tenant-aware term order for the bounded lexical gather (1059)
- `77cd28762` bench: register the 04-56 term-order gate (registration sha)
- `ab5163bc8` docs(agents): tenant-aware gather term order (1059)
- `a6d3c88b8` bench(04-56): term-order gate record, 04-56 gate: FAIL (TO-5)
- this summary

## Task 1: RED
`tests/rag-db/lexical-gather-term-order.test.mts`, both modes. Fixture: the caller's population (legacy profile) has Y in 40 rows, Z in 60
(with X), X in 800, N = 1000; the other population (tenant B in multi-tenant, profile `lgto-side-512` of the same tenant in single-tenant)
has Y and Z in 2000 rows each, so pg_stats reads X as rarest while the tenant's order is Y, Z, X. The HEAD reference is captured on the same
data before 1059 is applied (every migration but 1059, seed, capture, apply 1059). RED run: 6 pass, 18 fail (per mode: default, HEAD
equality and fallback failed at the row insert, 23514 from the 1051 constraint; tenant order, estimate, version scope, helper, catalog and
settings check failed on the missing switch and helper); fixture, identity and re-run passed.

## Task 2: migration 1059
- `rag_lexical_gather_term_order(tenant, terms, profiles, languages)` RETURNS TABLE (term, df, n): plpgsql STABLE, SECURITY INVOKER,
  `search_path=""`, service_role only. No row unless the tenant's state is `ready` and the corpus sum over the profiles and languages
  (NULL = all, else listed plus `und`, as 0904) is above 0; stored df only (no pending deltas); every read filters `tenant_key =
  p_tenant_key`; any error inside yields no row (arrays computed inside an exception block, returned after it).
- `rag_runtime_settings_known` rebuilt with the 1051 keys plus `lexical_gather_term_order IN ('pg_stats', 'tenant_df')`.
- `hybrid_search_chunks` rewritten in place from `pg_get_functiondef` (four patched texts, each precheck-counted exactly once; marker
  `lexical-gather-term-order` x3 in the body; skip when the marker is present; 55000 otherwise): two declarations; after the verbatim
  pg_stats order block, only when `v_scope_mode = 'current'` and the setting (session > row) reads `tenant_df`, one SELECT reorders
  `v_gather_terms`, `v_gather_freqs` and the new `v_gather_tdf` together (and sets `v_gather_tn_n`), and only when the helper answered for
  every term; in the truncated branch the population becomes `GREATEST(tenant N, 1)` and a cut term's estimate `GREATEST(count + 1, tenant
  df)` when `v_gather_tdf` is set, else the 1043 expressions. `rag_bm25_search_chunks` untouched. Statement timeout (1046) and grants
  survive (catalog test).
- The estimate test has teeth: with the estimate patched back to the pg_stats form (tenant order kept) both modes fail it (40 Y rows
  expected, 15 kept), as the test header predicts.
- No existing test needed a change (no constraint text or source length pin broke).

## Task 3: bench gate
Registration `77cd28762`: `scripts/rag/bench/lexical-term-order-gate.json` (TO-1..TO-6, cells S1, S3, B3, C3, S5/C5 optional). Deviation:
the registration is its own file instead of a block in `lexical-scale-gate-cells.json`, because the LS scale gate's VOID check diffs that
file against `268d790dc` and an edit would void any re-run of the LS gate. Harness: `lexical-scale-cell.py term-order` (arms HEAD, P, T,
U, F), `lexical-scale-gate.py term-order` (evaluator in `lexical-term-order-gate.py`), runner `lexical-term-order-run.sh`,
`SKIP_MIGRATIONS` in `lexical-scale-setup.sh` (template without 1059). All six cells ran (C5 fit the disk), one process at a time.
Record: `.planning/proposed/scale-rollout/LEXICAL-TERM-ORDER-BENCH.md`.

| Gate | Result |
|---|---|
| TO-1 P equals the database without 1059 | pass (90 queries) |
| TO-2 identity at or below H | pass (36 queries) |
| TO-3 isolation above H (B3, C3, C5 vs S3/S5 T) | pass (30 queries, min overlap 0.973; the scale gate measured down to 0.000) |
| TO-4 order alone on S cells (report) | T equals P on every query above H (1.000) |
| TO-5 cost p95 T <= 1.10 x P + 5 ms | FAIL: S3/13 580 > 407, B3/13 565 > 496, C3/9 456 > 397, S5/3 536 > 534, S5/13 558 > 481 |
| TO-6 fallback (statistics building) | pass (30 queries) |

~~The S3/13 and S5/13 misses come from one query (q4 at 13 tokens) that is consistently slower with the tenant order (other first term, other cut); the other three are the tail moving with run-to-run drift.~~ (corrected below) T's p50 is at or below P's in 16 of 18 readings.

**Correction (2026-12-18, debug 04-56-to5-q4).** The struck sentence above is wrong about the cause. On q4 at 13 tokens the tenant order and the
pg_stats order read the same 13 terms, cut at wlbk0 with LIMIT 29513, and return byte-identical results; T adds only the helper (about 1 ms).
The S3/13 and S5/13 gap most likely comes from the bench running each arm in blocks without alternating them (drift). See
`.planning/debug/04-56-to5-q4-term-order.md`. No number, gate verdict or threshold above changes.

`04-56 gate: FAIL (TO-5)`

## Task 4 and verification
- AGENTS.md: one bullet after "Stored bound defaults (migration 1044 ...)"; the 1051 and 1052 re-run sentences end "then 1059".
  `grep -c lexical_gather_term_order AGENTS.md` = 1. 04-58 adds "then 1061" to these rules if it ships 1061.
- `tests/rag-db/lexical-gather-term-order.test.mts`: 24 pass, 0 fail (12 per mode).
- Task 2 verify set (term-order, gather-bounded, gather-default, leg-bounded-rank, dense-profile-scope, halfvec-search,
  bm25-filter-parity, search-rpc-statement-timeout, plus halfvec-profile-scope): 166 pass, 0 fail, 1 skipped (pre-existing:
  `the copy branch never crosses tenants [single-tenant]`, single-tenant has one tenant; the real-Postgres 1046 case is skipped without
  `RAG_DB_TEST_PG_URL`, also pre-existing).
- Full `tests/rag-db/*.test.mts`: not completed in this session (stopped on the owner's word after 682 top-level results). Failures seen up to then: 3 re-run chain tests (identifier-document-filter, ingestion-schema, phase32-migrations-apply) that did not re-apply 1059 after 1051/1052; fixed by adding 1059 to their documented chains (97 pass, 0 fail on rerun of those three files). 2 files (ingest-identity-async, ingest-mode-routing) fail on the environment only: the tiktoken cl100k_base cache is not filled in this container (`scripts/ci/fill-tiktoken-cache.py`), unrelated to 1059.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `check-rag-boundary`: ok (3,655 files). `check-migration-numbers`:
  ok. `check-settings-classification`: ok (265 variables; 1059 adds no `RAG_*` variable).
- `npm run test-rag` prechunked and ingest: gate PASS, absolute gate PASS, "All paired differences zero: yes" in both.

## Owner desk (printed, never run by the executor)
- The bench gate is FAIL (TO-5), so the plan does not offer turning `tenant_df` on. Applying 1059 itself is harmless: nothing changes while
  the row is absent (TO-1, PGlite HEAD equality).
- Apply 1059 on a site after 1051 and 1052 (it stops with 55000 otherwise).
- If the owner nevertheless wants the order on a site (only together with the bound, after the registered real-population eval gate of the
  bounds): `INSERT INTO public.rag_runtime_settings (key, value) VALUES ('lexical_gather_term_order', 'tenant_df') ON CONFLICT (key) DO
  UPDATE SET value = EXCLUDED.value;`; roll back with `DELETE FROM public.rag_runtime_settings WHERE key = 'lexical_gather_term_order';`.
  It needs `npm run rag:lexstats -- enable --tenant <key>` on the tenants that should use it.
- Open question for 04-57 (smaller H): it depends on this order (the smaller H, the more calls truncate). With TO-5 failed, 04-57 either
  plans a cost fix of the tenant order first or measures with the pg_stats order; owner's call.
