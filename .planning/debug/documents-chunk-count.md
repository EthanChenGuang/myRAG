---
status: resolved
trigger: "medical (rag-med.laoxiang.app, dpl_8TYpA42PirYrQBDAgndwZVJqyExu): owner opens Medical Team 1 (about 1054 documents, 167k chunks); /api/documents logs dozens of `Error counting chunks for document <id>: { message: '' }` in the same second"
created: 2026-11-29
updated: 2026-11-29
mode: find_and_fix
evidence_sources: "code at a41aac37; node_modules/@supabase/postgrest-js 2.76.1 (PostgrestBuilder.js); reproduction in tests/rag/documents-chunk-count.test.ts. No live system was queried."
---

# Debug: document list shows 0 chunks / status unknown on a large workspace

## Symptom

`src/app/api/documents/route.ts` (`listDocuments`) mapped every listed entry through `Promise.all`, and each entry sent its own
`document_chunks` `select('*', { count: 'exact', head: true })` request. For about 1054 documents that is about 1054 HEAD requests
fired at once from one function instance. Dozens came back with `{ message: '' }`; those documents were listed with
`chunk_count: 0` and `status: 'unknown'`.

## Reproduction

`tests/rag/documents-chunk-count.test.ts` wraps the PGlite admin so a count request beyond a pool of 8 in-flight requests answers
the way PostgREST does when it cannot serve one: an error status with an empty body. On a41aac37 the 60-document case lists most
documents as `chunk_count: 0, status: 'unknown'`, in both deployment modes.

## Root cause

Not a flake. Two facts combine:

1. **Unbounded fan-out.** `listDocuments` started one `count: 'exact', head: true` request per listed document inside `Promise.all`, so a
   1054-document workspace sent about 1054 HEAD requests to PostgREST at the same instant from one function instance. PostgREST serves
   them from a small database pool (Supabase default: a few dozen connections, a 10 s acquisition timeout) and each request runs a
   `count(*)` over `document_chunks` (167k rows in this workspace). Requests that cannot get a connection in time, or whose statement
   hits the timeout, are answered with an error status (503 `PGRST003` pool timeout, or 500/504 for `57014`), all at about the same
   moment, which is why the errors arrive in one second.
2. **HEAD hides the error.** A response to HEAD never has a body. postgrest-js 2.76.1 (`PostgrestBuilder.js`, the `!res.ok` branch)
   reads the body, fails to parse the empty string and sets `error = { message: body }`, which is exactly `{ message: '' }`: no code,
   no details. A network failure would instead read `FetchError: ...` (the `.catch` branch), so the requests did reach PostgREST and
   were refused there. The route logged only the error object, not `status`, so the exact status code is not in the log.

The list then reported those documents as `chunk_count: 0`, `status: 'unknown'`.
`src/app/api/scrapers/status/route.ts` used the same per-document HEAD count, for one document only.

## Fix

- Migration `supabase/migrations/1017_document_chunk_counts.sql`: `public.rag_document_chunk_counts(p_document_ids uuid[])` returns
  `(document_id, chunk_count)` for current, ready chunks (the same predicate as the old request: `document_id`, `is_current = true`,
  `status = 'ready'`), grouped in one statement over `idx_document_chunks_document_id`. At most 1000 ids per call (22023). SECURITY
  INVOKER, `SET search_path = ''`, revoked from PUBLIC, anon and authenticated, granted to service_role. Common file, idempotent, not
  folded, redefines nothing.
- `src/lib/document-chunk-counts.ts` (`countReadyChunks`): one RPC per 500 ids; ids without a row count 0. While 1017 is not applied
  (`PGRST202` / `42883`) it falls back to the old per-document request with at most 4 in flight. Any other RPC error logs one line with
  the code and marks that batch uncounted (today's `chunk_count: 0`, `status: 'unknown'`).
- `GET /api/documents` and `GET /api/scrapers/status` use it. Scope is unchanged: the ids passed are exactly the entries the route
  already selected under its tenant filter (`organization_id` / `user_id`) and access-group filter (`overlaps('access_groups', keys)`);
  the function adds no scope and returns only those ids and counts, as the per-document requests did. Quarantined entries are still
  not counted. Status rules (ready with no ready chunk shows processing) are unchanged.
- `scripts/ci/check-rag-boundary.mjs`: the helper is listed in `CONTENT_TABLE_READERS` (counts only). `tests/rag-db/access-catalog-sentinel.test.mts`
  classifies the function as EXEMPT (ids and counts only).

## Tests

- `tests/rag/documents-chunk-count.test.ts` (new): failed on a41aac37 (60 documents, pool of 8: `chunk_count: 0`, `status: 'unknown'`,
  both modes; fallback case likewise); passes after the fix. Also checks the counts stay in the caller tenant and that a ready document
  with no ready chunk still lists as processing.
- `tests/rag-db/document-chunk-counts.test.mts` (new, both modes): predicate, empty/NULL input, the 1000-id cap, SECURITY INVOKER, empty
  search_path, grants, idempotent re-apply.
- `tests/rag/access/documents-access.test.ts`: its hand-written admin fake now serves the RPC; the switch-off test expects only that RPC.

## Gates run

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: no errors.
- vitest: documents-chunk-count, access/documents-access, documents-versions, approval-gate-boundary, check-rag-boundary-terminology: 62/62.
- rag-db (node --test, both modes, foreground): document-chunk-counts 8/8; access-catalog-sentinel, search-path-empty,
  definer-search-path-pglite, search-rpc-grants-pglite, schema-equality 101/101; hybrid-grants, lexical-stats-grants, purge-grants 49 pass, 0 fail.
- `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification`: ok.

## Operator actions

- Apply `supabase/migrations/1017_document_chunk_counts.sql` on each project (medical included) after deploying or before; until it is
  applied the route uses the bounded fallback (correct counts, slower on large workspaces). No env switch.

## Deferred

- The two documents reads in `listDocuments` have no `range`, so PostgREST's `max_rows` (Supabase default 1000) caps them: on a workspace
  with 1054 current documents the list can silently miss documents. Not changed here (separate defect); needs paging.
- The route never logged `status` of a failed count; the new helper logs the code once per batch. A live check of the exact status code
  on medical was not run (no production access in this task).
