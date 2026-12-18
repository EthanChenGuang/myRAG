---
status: resolved
trigger: "D-47: with RAG_SOURCE_RECHECK=true a non-current versions scope drops superseded hits"
created: 2026-12-16
updated: 2026-12-16
branch: fix/d47-recheck-version-scope
base: 2a31f3ac6521c82205f7980b79f7777a7ec63229
---

# Debug: source recheck drops superseded hits under a version scope (D-47)

## Symptoms

- Expected: with `RAG_VERSION_SCOPE` effective and `retrievalFilters.versions` = `all` or a date range, superseded versions found by the
  lexical and deterministic legs reach rerank.
- Actual: with `RAG_SOURCE_RECHECK=true` (and always on Weaviate/Qdrant), the `source_recheck` stage drops them, so history retrieval
  loses every superseded hit. Reported in 09-34-SUMMARY "Stated limits" and 09-PLAN-INDEX (found outside Phase 9).
- Under an as-of date the as-of check (`rag_as_of_valid_chunks`, 1041) already replaces the recheck, so only plain `versions` scopes hit this.

## Evidence

- `rag_source_recheck` (0723, 1023) keeps an id only when `c.is_current AND d.is_current AND d.status = 'ready'`; it has no version-scope
  argument. A superseded version is `is_current = false`, so it is always dropped.
- `runSearchStages` (`src/lib/rag/v2/stages/search.ts`) calls `runSourceRecheckStage` with no scope information.
- External backends: a history scope is routed to pgvector (backends lack `versionScope`), so the forced external recheck never sees it;
  pgvector serving follows `RAG_SOURCE_RECHECK`.

## Root cause

The recheck's SQL hard-codes "current version only" and the search stage passes no version scope, so a superseded hit admitted by the
request's own scope is treated as a stale index row.

## Fix

- Migration `1056_source_recheck_version_scope.sql` (common file, service role only, SECURITY DEFINER as before, idempotent, not folded):
  `rag_source_recheck` gains `p_version_scope jsonb DEFAULT NULL`, validated like `hybrid_search_chunks`. NULL/`current` = the 1023 result.
  `all`/`range` also keep a not-current, not-provisional, ready (or variant) chunk whose document passes `rag_version_history_ok`
  (ready, not provisional, superseded by other content) and, for `range`, `rag_version_period_ok`. Deleted, quarantined, pending, failed
  and provisional versions stay dropped; tenant and access checks unchanged. 0410 carries the new signature.
- `sourceRecheck` / `runSourceRecheckStage` take an optional `versionScope` and send `p_version_scope` only when non-current (default
  requests send byte-identical arguments).
- The search stage passes `recheckVersionScope(...)`: none when no leg read history, the shared scope, or `all` when sub-questions searched
  different scopes (each leg already applied its own period).
- No default changed. The legacy pipeline has no version scope and is untouched.

## Re-run rule

After re-running 0723, 1023 or a setup file that defines `rag_source_recheck`, re-run 1056 and then 0410 (recorded in AGENTS.md).

## Tests

- RED then GREEN: `tests/rag-db/source-recheck-version-scope.test.mts` (both modes; fails on base: the function has no `p_version_scope`),
  `tests/rag/v2/search-recheck-version-scope.test.ts` (2 assertion failures on base).
- Updated: `tests/rag-db/source-recheck.test.mts` pins the 1056 signature (catalog check and the degraded-drop test).
