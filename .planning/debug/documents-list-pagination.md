---
status: investigating
trigger: "Deferred from .planning/debug/documents-chunk-count.md: listDocuments in src/app/api/documents/route.ts reads documents twice with no range, so PostgREST max_rows (Supabase default 1000) truncates the list; Medical Team 1 on the medical site has about 1054 documents"
created: 2026-11-29
updated: 2026-11-29
mode: find_and_fix
---

# Debug: document list silently truncated at PostgREST max_rows

## Symptoms

- expected: GET /api/documents lists every document the caller may see in the selected workspace.
- actual: both `documents` reads in `listDocuments` have no `range`/`limit`; PostgREST caps each response at `max_rows`
  (Supabase default 1000) and returns 200 with the first 1000 rows, so a workspace with more rows silently misses documents.
- errors: none (a capped response is a normal 200).
- timeline: since the route was written; visible now that Medical Team 1 has about 1054 documents.
- repro: list a workspace with more current documents than `max_rows`.

## Current Focus

- next_action: gather initial evidence
