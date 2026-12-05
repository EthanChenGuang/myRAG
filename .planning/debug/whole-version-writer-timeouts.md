---
status: resolved
trigger: "Train 80 REVIEW of debug large-version-publish-timeout (migration 1031): HR-01, other whole-version chunk writers have no statement_timeout; HR-02, rebuild activate/rollback (0809) and rollout publishes (0744) publish many versions in one statement under the 8 s role timeout."
created: 2026-12-05
updated: 2026-12-05
---

## Symptoms

- expected: every RPC that changes every chunk of a document, and every action that publishes or restores the versions of a rebuild run, finishes for documents and runs of any size.
- actual (by cause, not yet seen live): the same 57014 as the large-version publish. A whole-version chunk UPDATE is non-HOT, so each row goes into the HNSW index again (about 3.4 ms a row live), and the service role inherits an 8 s statement timeout from `authenticator`. A rebuild activation, rollback or rebuild rollout action runs its whole run in one statement, so the limit applies to the run's total chunk count (about 2,400 rows).
- source: `.planning/debug/large-version-publish-timeout/REVIEW.md` HR-01 and HR-02.

## Current Focus

- hypothesis: resolved.
- next_action: owner desk applies `.planning/debug/whole-version-writer-timeouts/train-live.sql` (SQL first, then the app of the same merge).

## Evidence

- HR-01, per writer (newest body; is the update whole-version; how it is reached):
  - `rag_confirm_supersession` and `rag_undo_supersession` (0806:261, 0806:402). `UPDATE document_chunks SET is_current` on every chunk of the older (and the newer) document. Top-level RPC from `versions/admin.ts` and `versions/detect.ts`.
  - `rag_set_document_scopes` (0805:295). `SET scopes` on every chunk of the document (GIN index). RPC from `scopes/admin.ts`.
  - `rag_set_document_attributes` and `rag_apply_document_attributes` (1005:173, 1005:107). One document, every chunk whose value differs. RPCs from `attributes/apply.ts`, the second on the ingest path.
  - `rag_import_document_attributes` (1005:303). The same update for up to 500 documents in one call. RPC from the attribute import CLI.
  - `rag_set_document_access_groups` (0927). Updates `documents.access_groups` for every version of up to 500 lineages. The trigger `rag_access_groups_propagate` (0923) then updates every chunk and parent (GIN index). RPC from `access/documents.ts`. It is also called from SQL by `rag_connector_apply_access` (0925, provider list rewritten by 1012), an RPC from `access/connector.ts`, so that caller needs the value itself.
  - `rag_mark_provisional` and `rag_clear_provisional` (0358, also in both setup files). `SET provisional` on every chunk. RPCs from `ledger.ts` (only with `RAG_PARSE_PROGRESSIVE`).
  - `rag_release_quarantine` (0804:158, legacy wrapper, LR-03). Calls `rag_release_quarantine_reasons` (which has 1031's 60 s) from SQL. No app caller, but it is still granted.
  - Not included: `rag_purge_hook_scope_tags` and the other purge hooks. They run under `rag_purge_lineage` and its batch caller, a separate path with its own bounds.
- HR-02:
  - `rag_rebuild_activate` and `rag_rebuild_rollback` (0809) loop over every item of a run in one statement. Each item does a vector copy plus a publish (2N non-HOT rows), or a restore. They are called from `rebuild/run.ts`, which serves the CLI, the admin routes `ingest-fingerprint/rebuild/[id]/activate|rollback` (Vercel, maxDuration 60) and rollout promotion.
  - `rag_rollout_start`, `rag_rollout_set_tenant`, `rag_rollout_rollback` and `rag_rollout_finish` (0744) reach `rag_rollout_rebuild_publish_tenant` and `_restore_tenant` through `rag_rollout_rebuild_sync`, the same per-item work. They are called from the admin rollouts route (Vercel) and the rollout CLI.
- Catalog check (new test): on main, the only SQL callers of `rag_publish_document_version` without a timeout of their own were `rag_rebuild_activate` and `rag_rollout_rebuild_publish_tenant`.
- Red run on 69a25081 (placeholder 1032), both modes: 6 of 7 new DB tests fail. Catalog: `rag_confirm_supersession(uuid,uuid,uuid): ["search_path=\"\""]`. Publish callers: the two above. Paging: no `more` row, and `rag_rollout_rebuild_sync_page` does not exist. The default-budget test passes, as it must, since it is the back-compat guard.

## Eliminated

- A larger function timeout alone for HR-02:
  - The admin routes that activate, roll back and run rollout actions run on Vercel with maxDuration 60. A database timeout above 60 s lets Vercel kill the request while Postgres keeps going (REVIEW MR-01).
  - A single statement over a corpus-wide run needs minutes at 3.4 ms a row, whatever the value.
  - A function-level SET does nothing from SQL or the Management API.
- One page per document with a client loop over document ids: the item states already make the loops resumable (done → active → restored). A budgeted page inside the existing functions keeps the run-level checks (eval gate, settle, state refusals) and the post-publish rows in one place.
- Giving up atomicity per document: not needed. Each document's swap still happens in one transaction. Only the run-level state flip waits for the last page.

## Resolution

- root_cause: same as 1031. Whole-version chunk UPDATEs are non-HOT and re-enter HNSW. HR-01 writers had no function timeout. HR-02 functions did a whole run's documents in one statement, which no single per-statement timeout can bound.
- fix: migration `1032_whole_version_writer_timeouts.sql`.
  - HR-01: `ALTER FUNCTION … SET statement_timeout = '60s'` on the 11 functions above. Bodies are untouched.
  - HR-02, paging: `rag_rebuild_activate`, `rag_rebuild_rollback`, `rag_rollout_rebuild_publish_tenant` and `_restore_tenant` are redefined from their 0809 and 0744 bodies with only the page lines added. They stop once a page has made `rag.rebuild_page_chunks` chunk rows current (session setting, default 1000, always at least one document). A page that stops early returns `(NULL, NULL, 'more')`. The run turns `activated` or `rolled_back` only on the call that finds no item left. `rag_rollout_rebuild_sync` and `rag_rollout_set_tenant` start a page. New `rag_rollout_rebuild_sync_page(rollout id)` continues a rollout; it is a no-op for other kinds and for promoted rollouts.
  - HR-02, timeouts: every entry point carries 60 s, for the one large document a page may hold.
  - Grants: the four new functions are service role only.
  - App: `activateRebuild` and `rollbackRebuild` loop pages and run the post-publish hooks after each page. The rollouts route and CLI call `drainRolloutRebuildSync` after start (rebuild_run), include/exclude and rollback. Promotion goes through `activateRebuild`.
  - Docs: AGENTS.md has a 1032 line, and the 1031 line now points to it.
  - Owner desk: `.planning/debug/whole-version-writer-timeouts/train-live.sql`.
- atomicity reasoning: retrieval decides visibility per chunk row of each document (large-version-publish-timeout, Eliminated). One document's previous and new versions therefore swap in one transaction, as before. Different documents of one run were never visible together in a way retrieval relies on, so a run applied across pages is like a run whose documents were ingested one after another. The eval gate has already passed for the whole run before page one. A partly applied run is resumed by calling again: the item states persist, and a rollback of a partly activated run is refused (`not_activated`) until activation finishes. The single-call behaviour is unchanged for runs of up to 1000 chunk rows (default-budget test, existing rebuild and rollout tests).
- stated limits:
  - The import and access-group setters take up to 500 documents a call. 60 s bounds a call near 17,000 chunk rows; a larger batch needs smaller calls (not changed here).
  - The 60 s applies through PostgREST 12.2 or later only (legal 17.1).
  - Deploy order: SQL first, then the app of the same merge (train-live.sql header).
- verification (2026-12-05, foreground, PGlite, both tenancy modes):
  - New test `tests/rag-db/whole-version-writer-timeouts.test.mts`: red on 69a25081 (6 of 7 per mode), green with 1032 (14/14).
  - DB tests: every `tests/rag-db` and `tests/rag-e2e` file that names a touched function, re-applies a file 1032 covers, or checks proconfig or search_path (147 test files) passes after 5 tests learned the 1032 re-run rule: `document-attributes` (1005), `ingestion-schema` (0351 chain), `phase32-columns-checks` and `phase32-migrations-apply` (08xx), `supersession` (0806), plus `scope-tags`, whose exact proconfig now comes from `writerProconfig`.
  - Sidecar: `tests/rag-e2e/progressive.test.mts` (rag_mark_provisional, rag_clear_provisional) needed the sidecar synced as CI does it (`uv sync --extra chunking --extra preflight`, tiktoken cache filled); then 11/11.
  - vitest: rebuild routes (new paging case), rollout sync pages (new), rollouts route, access, scope, supersession, attribute CLI, search-rpc grants and security-definer search_path suites 539/539. The full vitest suite was not completed here (stopped at the orchestrator's request); it belongs to the train CI.
  - Static gates: `tsc --noEmit` 0 errors (after `next typegen`); `npm run typecheck:new` clean; scripts/ci (migration numbers, rag boundary, zod isolation, language literals, settings classification, identifier words, vercel ignore, node runtime, workflows) and `scripts/check-config.mjs` all pass.
  - `train-live.sql` dry run on a multi-tenant fixture (migrations up to 1031): precondition true/true/true/false; checks 21/4/0/0; idempotent on a second apply.
- files_changed: `supabase/migrations/1032_whole_version_writer_timeouts.sql`, `tests/rag-db/whole-version-writer-timeouts.test.mts`, `tests/helpers/large-version-writers.ts`, `src/lib/rag/rollout/sync-pages.ts`, `src/lib/rag/ingest/rebuild/run.ts`, `src/lib/rag/rollout/cli.ts`, `src/app/api/rag/admin/rollouts/route.ts`, `src/lib/rag/index.ts`, `tests/rag/rollout/sync-pages.test.ts`, `tests/rag/rebuild-routes.test.ts`, 6 existing `tests/rag-db` files (1032 re-run rule), `AGENTS.md`, `.planning/debug/whole-version-writer-timeouts/train-live.sql`.
