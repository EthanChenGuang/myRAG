---
phase: 04-hybrid-retrieval-reranking-calibrated-refusal
plan: 59
subsystem: rag-lexical-statistics
tags: [lexical, gin, btree_gin, index-advice, cli, scale-gate]
requires:
  - phase: 04-hybrid-retrieval-reranking-calibrated-refusal
    provides: 04-55 (rag:lexstats CLI), quick 261208-lpgin (migration 1045), 1033 (idx_document_chunks_live_profile)
requirements-completed: [RET-02, LEX-05]
---

# 04-59 summary: 1045 advice (migration 1062), `rag:lexstats -- index`, gate amendment 1

Branch `exec/04-59` from `main` @ `b2f627f60`, merged with `plan/lexical-scale-followups-check` @ `5ed0d2aef` (checked plans and
04-56-59-CHECK.md). Executed on Opus. Local and PGlite only: no hosted database call, no index build, no settings row, no deploy, USD 0.
Plan 04-56 runs in parallel on `exec/04-56`; both edit AGENTS.md, so they go in one merge train (this branch touches only the 04-59 lines).

## Commits
- `chore(db): reserve migration 1062 for plan 04-59` (pushed placeholder before the body).
- `feat(db): rag_lexical_index_advice (1062)` (Task 1).
- `feat(rag): lexstats index advice` (Task 2).
- `docs(plan): lexical scale gate amendment 1` (Task 3).
- This summary: the docs commit after them.

## Migration number
1062 (`1062_lexical_index_advice.sql`, common file, both modes, not folded, service role only, redefines nothing, no re-run rule). Free on
`main` (highest 1058) and reserved by a pushed placeholder; 1059 to 1061 belong to 04-56 to 04-58.

## Task 1: `rag_lexical_index_advice()`
One row: `tenants`, `profiles` (`0 | 1 | 1+ | 2+`), `counts_source` (`live_profile_index | heap_scan`), `counts_complete`,
`btree_gin_installed`, `index_name`, `index_present`, `index_valid`, `index_bytes`, `index_idx_scan` (1045), `base_index_idx_scan` (0401),
`advice` (`build_1045 | present | not_needed | invalid_rebuild`), `create_sql`, `drop_sql`. STABLE, SECURITY INVOKER, `search_path=""`,
`statement_timeout=60s`; EXECUTE revoked from PUBLIC, anon, authenticated, granted to service_role. No tenant key, profile id, lexeme or
chunk text in any column. No function runs the two statements.

Counts (plan check S-4 and re-check N-1 resolved):
- `live_profile_index` (the btree `idx_document_chunks_live_profile (tenant_key, chunking_profile_id) WHERE lexical_tsv IS NOT NULL` is
  present, valid, ready and has that definition): a loose index scan of three `ORDER BY ... LIMIT 1` probes, the first pair, the last
  profile of the first tenant (backward scan) and the first pair after it by row comparison (the next tenant). `tenants` is exact in the
  0 / 1 / 2+ form. `profiles` is exact when the first tenant has two profiles (`2+`) or is the only tenant (`1`); with 2+ tenants and a
  single profile in the first tenant the other tenants are not walked and `profiles` reads `1+` with `counts_complete = false` (a lower
  bound). The advice never depends on it: 2+ tenants is `build_1045` already.
- `heap_scan` (that btree absent, invalid or defined otherwise, i.e. 1026 not applied): `count(DISTINCT)` over the rows with lexical text
  under the 60 s timeout, reported in the same 0 / 1 / 2+ form (never exact numbers), always complete.
- No lexical text: `0`, `0`, `not_needed` (both sources).
- Deviation from the plan text: the plan named "stop at the first two"; the first draft used EXISTS probes, which took a sequential scan
  of `document_chunks` in PGlite (with no row to find, the single-tenant case, that reads the whole heap), and a plain `ORDER BY tenant_key`
  let the single-column `idx_document_chunks_tenant_key` plus heap fetches win. Ordering every probe by `(tenant_key, chunking_profile_id)`
  (and the row comparison for the next tenant) leaves the composite btree as the one path without a sort or a heap read. The test pins it.

Advice: an index of the 1045 name that is not valid or not ready gives `invalid_rebuild`; a valid one `present`; else `build_1045` when
tenants or profiles read `2+`, else `not_needed`. `create_sql` and `drop_sql` equal the 1045 definition with `CONCURRENTLY IF NOT EXISTS`
/ `CONCURRENTLY IF EXISTS`.

## Task 2: `npm run rag:lexstats -- index [--json]`
- `stats-admin.ts`: `lexicalIndexAdvice(db)` (one RPC, no arguments; an unknown code, source or count throws `LexstatsRpcError(..., 'bad_answer')`).
- `stats-cli.ts`: sub-command `index` (target kind `site`, only `--json` accepted, every other option exit 2); answered before any tenant
  loop; prints counts, index state, the advice with a one-line hint, and the CREATE (and DROP for `invalid_rebuild`, rollback DROP for
  `present`) statements; a btree_gin hint when it is missing. Exit 0; exit 1 on a failed call (code only), with "apply 1062" for
  `PGRST202` or `42883`. Writes nothing and needs no `--apply`.
- Deviation: the plan says prefix `[RAG Lexstats]`; the CLI's existing prefix is `[Lexical Stats]`, kept for one prefix per command.
- AGENTS.md (04-59 lines only): the lexstats sentence of the Phase 4.4 "Statistics are per tenant" bullet, a new "Narrow lexical index
  (1045, plan 04-59)" bullet right after "Bounded lexical gather" (no 1045 line existed), and the section 16 `rag:lexstats` row.

## Task 3: gate amendment
`.planning/proposed/scale-rollout/LEXICAL-SCALE-GATE-AMENDMENT-1.md`: for reruns registered after its commit, LS-1's E reference is the
restricted caller's own unbounded (B0) result; LS-2 applies only to T > 1 or P > 1 cells (solo cells: 0401 expected, a 1045 read there is a
finding); the C10-as-C5 fallback is recorded. No past verdict changes. `git diff --stat 5ed0d2aef..HEAD --
scripts/rag/bench/lexical-scale-gate-cells.json .planning/proposed/scale-rollout/LEXICAL-SCALE-GATE-PLAN.md` prints nothing.

## Tests and gates
- `tests/rag-db/lexical-index-advice.test.mts` (new, both modes): 24 tests, 24 pass, 0 skip. Cases: no lexical text (0/0,
  not_needed), one tenant one profile (not_needed), one tenant two profiles (build_1045, statements equal the 1045 text, no key or token in
  the row), multi-tenant two tenants one profile (`1+` incomplete on the index probe, `1` on the heap), two tenants with a two-profile first
  tenant (2+/2+ complete), each under `live_profile_index` and `heap_scan`; probe plan (idx_scan delta on the live-profile btree, 0 seq
  scans, EXPLAIN Index Only Scan on it); 1045 present and invalid (`UPDATE pg_index`, PGlite allows it); read-only body; grants and
  proconfig; re-apply.
- `lexical-narrow-gin`, `lexical-stats-grants`, `access-catalog-sentinel` (EXEMPT entry added for the advice): pass.
- Full PGlite suite `node --import tsx --test --test-timeout=1800000 tests/rag-db/*.test.mts`: 7412 tests, 7368 pass, 12 fail, 32 skip
  (pre-existing skips: real-Postgres-only and inventory-present cases). The 12 failures: `phase32-migrations-apply` (2, the 08xx proconfig
  rule listed 1062's `statement_timeout=60s`: fixed by adding `rag_lexical_index_advice` to `OWN_TIMEOUTS` in
  `tests/helpers/large-version-writers.ts`), `ingest-identity-async` and `ingest-mode-routing` (10, environment: tiktoken cache and the
  sidecar `chunking` extra missing in this container). After `scripts/ci/fill-tiktoken-cache.py` and `uv sync --extra chunking --extra
  preflight` (as pr-smoke does), the rerun of those three files plus every `writerProconfig` user (scope-tags, quarantine-reasons,
  upload-approval, supersession, phase32-columns-checks, effective-dates, effective-dates-import): 251 + 13 tests, 0 fail, 0 skip.
- vitest `tests/rag/lexical-stats-cli.test.ts`, `lexical-stats-hooks`, `lexical-stats-client`: 127 pass (82 in the CLI file, of which the
  `index` block is new; HEAD expectations unchanged).
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `check-rag-boundary`, `check-migration-numbers`,
  `check-language-literals`: ok. ESLint on the touched sources: 0 errors (warnings of the pre-existing kind only).

## Threats
- T-04-161: counts in the 0 / 1 / 1+ / 2+ form, sizes and scan counts only; asserted in the PGlite test (no tenant key, user id, profile
  id or token in the row); service role only (asserted).
- T-04-162: three index probes on the live-profile btree; the test asserts the function's call adds idx_scan to that btree and 0 sequential
  scans of `document_chunks`, and EXPLAIN of each probe is an Index (Only) Scan on it with no Seq Scan; heap count only without that index,
  under 60 s.
- T-04-163: no function executes the statements (the body has no EXECUTE, INSERT, UPDATE, DELETE, ALTER or TRUNCATE; asserted); the
  owner desk below lists them.

## Owner desk (never run by the executor)
Per site (general, medical, legal, finance):
1. Apply 1062 (common file).
2. `npm run rag:lexstats -- index`.
3. On `build_1045`: follow `.planning/quick/261208-lpgin-lexical-narrow-gin/OWNER-APPLY.md` (btree_gin check, `CREATE INDEX CONCURRENTLY`
   from psql or the SQL editor, one statement at a time, then apply 1045 so the name is found and skipped). On `invalid_rebuild`: the
   printed DROP, then the CREATE.
4. 24 hours later run `index` again: the 1045 `idx_scan` must grow (RL-3).
5. Finance: before plan 11-21 loads the second tenant. Do not drop 0401.
