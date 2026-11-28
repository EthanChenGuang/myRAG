---
phase: 07-external-backends-release-defaults
plan: 54
subsystem: rag-sync
tags: [vector-sync, access-groups, readiness, sec-12, ret-06, gap-closure, iw-2]

requires:
  - phase: 07-external-backends-release-defaults
    provides: "07-38 migration 0742 (access_groups in the 0705 reads and the 0702 UPDATE trigger functions, rag_validate_chunks_for_groups); 07-39 group re-validation of external hits"
  - phase: 04.3-document-access-groups
    provides: "04.3-16 access startup check (verifyAccessGroupsStartup, runChecks) and rag_access_readiness (0933)"
provides:
  - "supabase/migrations/0748_vector_sync_access_readiness.sql: rag_vector_sync_access_readiness() -> (ready, reasons, objects); STABLE, SECURITY INVOKER, search_path '', pg_catalog only, service role only; redefines nothing"
  - "src/lib/rag/sync/access-readiness.ts: parseVectorSyncAccessReadiness, readVectorSyncAccessReadiness, vectorSyncAccessLine"
  - "rag:vector-sync status: '[Vector Sync] access groups: ready | not available | not ready: <codes> (<objects>); re-run supabase/migrations/0742_vector_sync_access_groups.sql' (exit 1 only when not ready)"
  - "access startup (switch on, external backend effective): vector_sync_access_not_ready + codes/objects, or vector_sync_readiness_unavailable (fail closed)"
affects: [07-56, 07-50]

actuals:
  tasks: 4
  commits: 5  # placeholder claim, migration + db tests, status + startup, guides, SUMMARY

key-files:
  created:
    - supabase/migrations/0748_vector_sync_access_readiness.sql
    - src/lib/rag/sync/access-readiness.ts
    - tests/rag-db/vector-sync-access-readiness.test.mts
    - tests/rag/sync/access-readiness-cli.test.ts
    - tests/rag/access/access-startup-vector-sync.test.ts
  modified:
    - src/lib/rag/sync/cli.ts
    - src/lib/rag/tenant/access-startup.ts
    - tests/rag-db/vector-sync-access-groups-drift.test.mts
    - tests/rag-db/access-catalog-sentinel.test.mts
    - tests/rag-db/vector-sync-cli.test.mts
    - tests/rag/agents-guide.test.ts
    - AGENTS.md
    - README_RAG_PIPELINE.md
    - .planning/phases/07-external-backends-release-defaults/07-PLAN-INDEX.md
---

# 07-54 Summary: vector sync access readiness (IW-2)

A deployed database can now say whether the 0742 effect is in place. `rag_vector_sync_access_readiness()` reports `function_missing`,
`read_omits_access_groups`, `trigger_ignores_access_groups` and `column_missing` as parallel reason/object arrays (the shape of
`rag_access_readiness`), with the predicates of the committed drift test, which now calls the function instead of its own query.

## Migration number

Scan of 1073 origin branch tips (base `exec/plan-deferred-six` 20f6c4a73): nothing from 0748 to 0759. 0748 claimed with a pushed placeholder
(5fa09baa) before the body; `check-migration-numbers` ok before and after; a re-scan at the end found 0748 only on `exec/07-54`.
0702, 0705, 0742, 0933 and both setup files are unchanged (`git diff --exit-code baeef547`).

## Behaviour

- Startup, only while `RAG_DOC_ACCESS_GROUPS=on`, after `rag_access_readiness` and before the capabilities check. External backend
  effective = `RAG_PIPELINE=v2` and `RAG_RETRIEVAL_BACKEND` or `RAG_RETRIEVAL_BACKEND_VOICE` not `pgvector` (injectable as
  `externalBackendEffective`). Not ready -> `not_ready` with `vector_sync_access_not_ready`, the codes and objects; missing function or any
  failed call -> `vector_sync_readiness_unavailable`. pgvector only (or legacy with an external backend named) and not ready -> one
  `[RAG Access]` warning, verdict unchanged; unavailable there -> silent.
- Switch off: the RPC is never called; the call list, verdict and logs equal today's (asserted).
- No new env variable, no new log prefix.

## Gates

- `tsc --noEmit` (after `next typegen`): 0 errors; `npm run typecheck:new`: ok.
- `scripts/ci/check-*.mjs`: migration-numbers, rag-boundary, zod-isolation, language-literals, settings-classification and the others ok;
  `check-branch-protection` (needs `--repo`/GitHub API) and `check-frontend-design-summary` (UI phases, needs a phase dir) not applicable.
  `scripts/check-config.mjs` ok (286 variables).
- rag-db (node:test, both modes inside each file): new readiness test 16/16 (8 per mode); drift + sentinel + access-readiness +
  search-path-empty + definer-search-path-pglite + schema-equality 119/119 (sentinel single- and multi-tenant suites ok);
  vector-sync-cli 14/14; defaults-equal-phase3 ok.
- Sentinel mutation by hand (not committed): with the EXEMPT entry emptied the sentinel names `rag_vector_sync_access_readiness` in both modes.
- vitest: tests/rag/sync + tests/rag/access 499/499; new CLI and startup tests 15/15; agents-guide 222/222.
- Smoke tier: `npm run test-rag` in prechunked and ingest fixture modes: `passed == true`, `paired.all_zero == true`.

## Deviations

1. Sentinel: the function sits in its own EXEMPT group next to the `rag_access_readiness` group (orchestrator instruction), not inside it.
2. `tests/rag-db/vector-sync-cli.test.mts` (not in the plan's file list) pins the `status` output; it gains the `access groups: ready` line.
3. The plan's "row counts of `rag_vector_sync_outbox`": the outbox table is `public.vector_sync_outbox`; the no-write test counts it.
4. `column_missing` objects are the table names (`documents`, `document_chunks`), as `rag_access_readiness` does for `table_missing_column`,
   so every object stays inside `[a-z0-9_]+`.
5. The AGENTS.md unfolded list reads "0740–0746 and 0748" (0747 is listed under Phase 6.3); the guide test pin was updated with it.
6. A non-missing RPC error in `status` fails the command (exit 1, code only), like any other status error.

## Live step

Applying 0748 to the live project and reading it is plan 07-56 (owner). Nothing here touched production Supabase or Vercel.
