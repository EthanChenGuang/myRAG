---
status: resolved
trigger: "Deferred from .planning/debug/documents-chunk-count.md: listDocuments in src/app/api/documents/route.ts reads documents twice with no range, so PostgREST max_rows (Supabase default 1000) truncates the list; Medical Team 1 on the medical site has about 1054 documents"
created: 2026-11-29
updated: 2026-11-29
mode: find_and_fix
evidence_sources: "code at f42acf94; reproduction in tests/rag/documents-list-pagination.test.ts. No live system was queried."
---

# Debug: document list silently truncated at PostgREST max_rows

## Symptoms

- expected: GET /api/documents lists every document the caller may see in the selected workspace.
- actual: both `documents` reads in `listDocuments` had no `range`/`limit`. PostgREST caps each response at `max_rows`
  (Supabase default 1000) and still answers 200 with the first rows, so a workspace with more rows silently missed documents.
- errors: none (a capped response is a normal 200).
- timeline: since the route was written; it shows now because Medical Team 1 has about 1054 documents.
- repro: list a workspace with more current documents than `max_rows`.

## Root cause

`listDocuments` sent `select(columns).eq('is_current', true).neq('status', 'deleted')` and the non-current first-upload read as single
requests. PostgREST applies `max_rows` to each response as `LIMIT max_rows` and sends no error or partial-content signal through
postgrest-js (`data` is just shorter). No order was set either, so which rows were dropped was arbitrary. `pickEntries` then grouped
whatever came back; a lineage whose rows were cut was missing from the list or listed by the wrong version.

## Callers (why server-side paging, not a paged API)

- `src/components/ui/document-dashboard.tsx` (fetch on mount and refresh, merged with in-flight uploads, client-side search, sort and
  filters, the 5 s refresh while documents are processing).
- `src/components/ui/document-selector.tsx` (`/api/documents` without parameters, client-side filtering).
- `scripts/config-ui/document-processing/document-manager.js` through the `scripts/config-server.js` proxy (client-side filters).
- `src/components/ui/access-edit-dialog.tsx` only reuses the response type.

Every caller expects the whole visible list in one `{ documents }` response and filters and sorts it in the browser; `pickEntries`
needs all versions of a lineage together, and the list is sorted by `created_at` after grouping. A limit/offset API would change all
three callers and their search and filter behaviour (search would only cover the loaded page) and would still need the full read on
the server to group lineages. Server-side paging keeps the response shape and every caller unchanged. Load stays bounded: rows come
in pages of 1000, the chunk counts are already batched (1017, 500 ids per RPC), and the size is what the callers already load for a
workspace under the cap. A paged API is worth it only once a workspace reaches tens of thousands of documents; not needed now.

## Fix

`src/app/api/documents/route.ts`, `readAll`: each of the two reads is paged by keyset on `id` (`order('id')`, `gt('id', last)`,
`limit(1000)`), until a page comes back empty. Keyset paging stays correct while documents are written during the read (offset paging
could skip or repeat rows); stopping only at an empty page means a project whose `max_rows` is below 1000 still reads every row (it
costs one empty request per read). A failed page fails the request (500, today's error path), never a partial list. More than
200 pages (200,000 rows) fails the same way instead of truncating.

Scope is unchanged: each page is built through the same `scope(...)` (single-tenant: none; multi-tenant: `organization_id IS NULL AND
user_id = caller` or `organization_id = <verified org>`) and `withAccess` (`overlaps('access_groups', keys)` when access groups are on),
with the same `is_current` / `status` predicates. Quarantine visibility (`pickEntries`, `canSeeQuarantined`), the whitelisted quarantined
fields, the `CONFIG_UI_STATUS_FIX` rule, image exclusion and the `created_at` sort are unchanged. No migration, no switch, no UI change.

## Tests

- `tests/rag/documents-list-pagination.test.ts` (new): wraps the PGlite admin so every `documents` response is capped at 25 rows the
  way PostgREST caps at `max_rows`. Failed on f42acf94 (5/5 on assertions: 50 of 85, 25 of 29, 26 of 52 listed; a failed later read
  answered 200), passes after the fix: both modes list every current and first-upload document; multi-tenant paging stays in the
  caller's personal workspace or team, another tenant's documents never appear, a foreign org answers 403; a lineage read across the
  two reads keeps its newest visible version and a quarantined version from another uploader stays hidden; a failed later page answers
  500 without `documents`.
- `tests/rag/access/documents-access.test.ts`: its hand-written fake now implements `gt`, `order` and `limit` (it ignored the last two).

## Gates run

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: no errors.
- vitest: documents-list-pagination 5/5, documents-chunk-count, access/documents-access, documents-versions, documents-route: 83/83.
- `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification`: ok.
- No UI change, so `check-frontend-design-summary` does not apply. No SQL change, so no rag-db run.

## Operator actions

None. Deploy only; no migration, no env change.

## Deferred

- `src/components/ui/document-selector.tsx` falls back to `MOCK_DOCUMENTS` when the list is empty (pre-existing, unrelated).
- Other unranged list reads may hit the same cap on large workspaces (not audited here).
