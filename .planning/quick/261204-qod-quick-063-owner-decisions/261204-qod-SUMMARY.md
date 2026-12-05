---
quick_id: 261204-qod
slug: quick-063-owner-decisions
branch: exec/quick-063-owner-decisions
base: origin/main (+ merge of origin/exec/quick-batch-lows-1204, same code in source-sync-admin.ts / source-sync.js)
migration: 1025_source_reconcile_run_merge.sql
decisions: [D-06.3-09, D-06.3-16, D-06.3-22]
---

# Quick 261204-qod: Phase 6.3 owner decisions D-06.3-09, D-06.3-16, D-06.3-22

Owner accepted the three recommendations on 2026-12-04 12:01Z. Decision text: `DECISIONS.md` in this directory.

## Commits

| Task | Commits |
|---|---|
| D-06.3-09 SQL (number claimed first) | `f6b1adbcd` migration 1025 |
| D-06.3-09 RED | `bd29058a6` (vitest guard + webhook, rag-db merge tests) |
| D-06.3-09 GREEN | `964dde162` guard/webhook merge, D-28 fixture re-recorded; `2aaa08b9e` purge-cap hold excluded |
| merge | `bf11456dc` origin/exec/quick-batch-lows-1204 |
| D-06.3-16 RED | `229e48263` |
| D-06.3-16 GREEN | `cbb1a7ac9` route + Config UI keep SQL order; rag-db cross-page order test |
| D-06.3-22 + decision note | `5bc51be9d` |

## Behaviour changes

- **D-06.3-09.** `rag_source_reconcile_run_record` (1025, same signature and grants): an `awaiting_confirmation` record for a connection with an unexpired share-pause awaiting run of the same tenant merges its ids into that run (stored ids first, cap 2000, count = max(stored, passed, merged)), keeps the run id and its `expires_at`, sets the connection `paused`; no second run. The 0729 purge-cap hold (`pause_reason = 'purge_daily_cap'`) is never a merge target. `guardListingRemoval` reads the open run and guards the merged set: still over the share → recorded into the open run, nothing removed, no second alert; under the share → the open run is left for the admin and the caller removes its own ids (a paused run is never auto-released). Incremental webhook deletions (`handleSyncWebhook`, not a full listing) now go through `mergeIntoOpenPausedRun` while a paused run is open: merged and paused (cursor not stored, so nothing is dropped), else applied as before. With no open run every path is unchanged except one extra ledger read per guarded listing (the D-28 characterization fixture was re-recorded; the diff is exactly that select per case).
- **D-06.3-16.** `listSourceSyncConnections` no longer regroups a page by state; items keep the SQL order (`connected_at DESC NULLS LAST, id`). The Config UI `sourceSyncSortRows` is replaced by `sourceSyncMergeRows`: server order, a row repeated on an appended page is dropped. Supersedes the 06.3-UI-SPEC "paused first, then overdue" row order (badges, paused blocks and the status counts are unchanged).
- **D-06.3-22.** No behaviour change: comment in `src/translations/answer-quality.ts` states the en/zh/it contract; `tests/translations/answer-quality-contract.test.ts` pins it.

## Tests that failed before the fix

- `tests/nango/mass-delete-guard.test.ts` "a small diff joins the open run…"; `tests/nango/webhook-deletions.test.ts` "a second full-sync webhook while paused merges…" and "incremental deletions while a run is paused are merged…".
- `tests/rag-db/source-reconcile.test.mts` merge and 2000-cap tests (both modes) failed with 1025 removed (assertions).
- `tests/api/source-sync-admin-routes.test.ts` list order; `tests/ui/config-source-sync-panel.test.ts` merge-rows tests (the UI one failed on the missing export, not an assertion).

## Gates run

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors (also after the last commit).
- `npm run typecheck:new`: no Phase 1 type errors.
- `npx vitest run` on tests/nango, tests/translations and every test importing a changed module (17 files; 40 files, 642 tests) plus tests/ui and tests/api/source-sync-admin-routes: all pass.
- `node --import tsx --test` tests/rag-db/source-reconcile, source-purge-cap, *grants*, *search-path*, schema-equality (both modes, foreground): pass (54/54 for the two touched files after the cap fix; 194 others passed before it).
- check-rag-boundary, check-config, check-language-literals, check-settings-classification: 0.

## Deviations

- Migration 1025 was committed and pushed before its RED tests to claim the number (brief protocol); its RED was verified by running the new rag-db tests with 1025 removed.
- No `sync-manager.ts` / SharePoint code change: both use `guardListingRemoval` and get the merge from it.

## Operator actions

- Apply `1025_source_reconcile_run_merge.sql` after 0721 and 0729 (live Supabase), then re-run 0410. Re-running 0721 puts back the inserting body: re-run 1025 after it.

## Deferred

- AGENTS.md Phase 6.3 migration list does not name 1025 (docs only on request): "1025 not folded; after re-running 0721, re-run 1025".
- Pre-1025 data can still hold several open share runs per connection; the list shows the newest, the merge targets the newest. No cleanup migration.

## Design skills

| Skill | Use |
|---|---|
| frontend-design | n/a (no new UI; one ordering helper in source-sync.js) |
| Impeccable | n/a |
| web-design-guidelines | none: the only UI change removes a client-side sort; no markup, class or copy changed |
