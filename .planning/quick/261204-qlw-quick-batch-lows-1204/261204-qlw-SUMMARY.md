---
quick_id: 261204-qlw
slug: quick-batch-lows-1204
branch: exec/quick-batch-lows-1204
base: b7742282 (origin/main)
source: 06.2-UI-REVIEW.md, 06.3-UI-REVIEW.md, 07-UI-REVIEW.md LOW findings; 06.3-VERIFICATION.md "Deferred items from SUMMARYs" (Low rows)
status: complete
migrations: []
key-files:
  created:
    - tests/nango/source-sync-confirm.test.ts
  modified:
    - scripts/config-ui/rag-panels/scope-gate.js
    - scripts/config-ui/rag-panels/rag-ui.js
    - scripts/config-ui/rag-panels/red-team.js
    - scripts/config-ui/rag-panels/rollouts.js
    - scripts/config-ui/rag-panels/languages.js
    - scripts/config-ui/rag-panels/purge.js
    - scripts/config-ui/rag-panels/source-sync.js
    - scripts/config-ui/pickers/sharepoint-scope-picker.js
    - src/lib/nango/sync-manager.ts
    - src/lib/nango/source-sync-admin.ts
    - src/components/ui/nango/connector-grid.tsx
---

# 261204-qlw: quick-batch LOW findings (06.2, 06.3, 07) — SUMMARY

Every item was first checked against `origin/main` (b7742282). Fixed items each have a test that fails on the old code (RED seen on assertions before the fix). D-06.3-06, 12, 17 (Medium) and 21 were left to the other session as instructed.

## Commits

| Item | Commit | What |
|---|---|---|
| 06.2 Copy LOW | bbcad944 | Scope gate: a missing threshold is an em dash (`aria-hidden`) with an `sr-only` "No threshold" / "无阈值" / "Nessuna soglia", like the Margin cell |
| 07 L-2 | 6ba52c0c | Shared `ragUiConfirmDialog`: the `modal-backdrop` button is empty, `aria-hidden`, `tabindex=-1`; the dialog text holds the Keep label once (fixes the red-team start dialog and every other confirm dialog) |
| 07 L-3 | 2e13c713 | Red-team, below md: stacked counts read "Succeeded n (rate) · Attacks n" (UI-SPEC 10 order) |
| 07 L-4 | fa74a442 | Rollouts: the promote refusal repeated in the status region is neutral text, not `text-error` (the card alert stays the warning) |
| 07 L-5 | b60951c0 | Languages findings alerts: `text-left justify-items-start`; codes inside the sentences use `break-words [overflow-wrap:anywhere]`, not `break-all` |
| 06.3 Copy LOW + Typography LOW | 88259975 | Purge records: zh/it description and "Open Document Processing" wrap "Document Processing" and "Purge" in `lang="en"` spans (en adds none); purge dialog title sets `text-base-content` |
| 06.3 picker checkboxes 20px + Remove btn-xs | 2cf36b81 | SharePoint picker: `checkbox-md md:checkbox-sm`; Remove `btn-sm md:btn-xs max-md:min-h-12` |
| D-06.3-28 | 01e05715 | Google Drive (single and multi-folder): an incomplete listing goes through `deleteOrphanedDocuments(…, false)`, which removes nothing, logs ids only and records the `incomplete` reconcile run; the folder id is no longer logged on the skip line |
| D-06.3-18 (low) | 815b6621 | Source sync: an unknown code on a failed Dismiss renders in a `font-mono` `lang="en"` `translate="no"` span |
| D-06.3-17/18 (low) | df0624ea | `CardTitle` unused import removed from `connector-grid.tsx` (lint error) |
| D-06.3-16 + D-06.3-23 | 5304ceb6 | `confirmReconcileRun`: a confirmed run whose connection row cannot be read (or whose tenant differs) is finished with `removed 0, failed max(candidates, 1)` instead of staying confirmed without counts; `confirmReconcileRun` / `dismissReconcileRun` take an optional `admin` client (new unit test `tests/nango/source-sync-confirm.test.ts`) |

## Already fixed on main (skipped)

- 07 L-1 `scroll-mt-4` under the sticky header: 261204-cum set `html { scroll-padding-top: 104px / 72px }`.
- 06.2: thresholds and examples tables at 360 (columns hidden below md/lg/xl, Delete column), mono ids `break-words md:[overflow-wrap:anywhere]`, "What happens…" summary `py-1`, Refresh-status row (alert host has `empty:mb-0`).
- 06.3: `details > summary` "Show files" / "Show check" touch targets (`max-md:py-3` + touch class), picker site names (`line-clamp-2 break-words`), picker rows `max-md:min-h-12`.
- D-06.3-17/18 "Sync enabled on SharePoint with no selection": the card keeps Sync disabled until a selection exists (`tests/ui/config-sharepoint.test.ts`).
- D-06.3-07/27 (261204-sgb, migration 1023); D-06.3-11's alert part is superseded by the OBS-03 rows (G2, migration 1013).

## No action by contract

- 06.2 alert-error contrast (review: "no action needed"); pointer button `btn-xs px-0` (review: acceptable as a link).
- 06.3 picker strings English under zh/it (Connectors tab is English-only by spec); unknown store ids `font-mono text-xs` (by contract).
- 07 L-6 language-quality has no Config UI surface (UI-SPEC promises none).
- D-06.3-29 (accepted in the report).

## Needs a product decision (not decided)

- **D-06.3-22**: `src/translations/answer-quality.ts` covers en/zh/it by contract ("Locales other than en, zh and it use en"). Translating only the withdrawn strings into the other 15 app languages would leave the rest of the block English; decide whether the whole answer-quality block gets the 15 languages or the en/zh/it contract stays.
- **D-06.3-09**: a paused full-sync diff is re-guarded on every webhook (one awaiting run each) with no ordering check. Choose the rule: coalesce into the open awaiting run, or drop out-of-order webhooks by a sequence/timestamp.
- **D-06.3-16 cross-page ordering** of the admin connections list: which order wins across pages (server sort key) is a UI-SPEC choice.

## Deferred (larger than a quick fix)

- **D-06.3-13**: the PATCH `metadata` merge is read-then-write, and so are the two other writers (`sharepoint/sync.ts` metadata update, `sync-manager.ts` access summary). A real fix is one atomic `jsonb` merge RPC (new migration, service_role only) used by all three. GET `select('*')` narrowing left with it (the Config UI reads `metadata.source_scope`; narrowing the columns should land with that RPC and the D-06.3-17 work on the same route).
- **D-06.3-16 `readRunFacts` reads all runs**: needs a `DISTINCT ON (connection_id)` read plus an exists-scheduled flag, i.e. an RPC/migration. The unused `request` in `GET /api/nango/connections` was left: removing the parameter changes the handler shape that five tests call with a request, and `_request` still trips `@typescript-eslint/no-unused-vars`.
- **D-06.3-12b** dedicated table for the parent map past the metadata caps (new store: migration plus purge hook).
- **D-06.3-20** `rag_purge_audit_pending` does not list a row whose call timed out after commit (SQL change on the purge audit functions; "Check again" repairs it today).
- **D-06.3-23 rest**: the fake edge serves no `nango_*` tables, and the RET-12 canary table-row assertion is trivial without a table-bearing fixture (DB canary fixture work).
- **D-06.3-11 rest**: due connections are selected app-side (`dueConnections`); moving the selection into SQL is an optimisation, not a defect.
- **06.3 LOW**: the document is 478px wide at 360 behind the purge dialog. The cause is the legacy Documents table (`#documents-table-container`, `table-fixed w-full` inside `overflow-x-auto`); it needs a rendered measurement to find which cell forces the width, outside the 06.3 panels.

## Gates run

- `npm ci --ignore-scripts`: ok. `python3 scripts/ci/fill-tiktoken-cache.py`: ok.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- `npm run typecheck:new`: no errors.
- `npx vitest run` on every touched test file plus every test file importing a touched module (52 files): 1421 passed.
- `node scripts/ci/check-rag-boundary.mjs`, `node scripts/check-config.mjs`, `node scripts/ci/check-language-literals.mjs`, `node scripts/ci/check-settings-classification.mjs`: all pass.
- `npx eslint` on `connector-grid.tsx`: 0 errors.
- `node scripts/ci/check-frontend-design-summary.mjs .planning/quick/261204-qlw-quick-batch-lows-1204`: pass.
- Not run: rag-db (no SQL or RPC signature changed; `confirmReconcileRun` calls the existing `rag_source_reconcile_run_finish` with valid arguments), test-rag (no retrieval/ingest/generation change), pytest (no Python touched).

## Design skills

| Skill | Outcome | Use |
|---|---|---|
| frontend-design | n/a | Not applied: no new interface; every fix follows the existing DaisyUI/Tailwind patterns and the panels' UI-SPECs. |
| Impeccable | n/a | Not run as a separate pass; the three UI-REVIEWs being resolved are the critique. |
| web-design-guidelines | all findings resolved | Run on the changed lines of every touched UI file (bundled `references/command.md`, no network fetch). Checked: `aria-hidden` only on a non-tabbable decorative control (`tabindex=-1`), `sr-only` text for a visual-only dash, `lang` on foreign-language fragments, `translate="no"` on codes, touch targets ≥ 44px below md, status tone matching the alert it repeats, no `break-all` on prose commands. No findings remain open. |

## Behaviour changes

- Config UI only: the listed visual/accessibility changes; no API or payload change.
- Google Drive sync with an incomplete listing now writes one `incomplete` row through `rag_source_reconcile_run_record` (it already did for every other provider path); still removes nothing.
- A confirmed reconcile run whose connection is unusable now gets counts (`removed 0`, `failed ≥ 1`) instead of staying confirmed without counts; the connection's `last_reconcile_status` is not set to `ok`.
