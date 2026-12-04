---
quick_id: 261204-cuh
slug: config-ui-high
branch: exec/quick-batch-config-ui-high
base: origin/main dc4947cf
date: 2026-12-04
source: .planning/ui-reviews/config-ui-rag-panels/UI-REVIEW.md (branch review/config-ui-panels), BLOCKER 2 and the HIGH findings except auto-save
status: complete
migrations: []
key-files:
  created:
    - tests/ui/config-ui-shell-a11y.test.ts
  modified:
    - scripts/config-ui/index.html
    - scripts/config-ui/rag-panels/embedding-profiles.js
    - scripts/config-ui/rag-panels/ingestion.js
    - scripts/config-ui/rag-panels/source-sync.js
    - scripts/config-ui/rag-panels/rollouts.js
    - scripts/config-ui/rag-panels/identifier-patterns.js
    - scripts/config-ui/rag-panels/refusal-calibration.js
    - scripts/config-ui/rag-panels/red-team.js
    - tests/ui/__snapshots__/refusal-calibration-pending.test.ts.snap
---

# Quick 261204-cuh: Config UI BLOCKER 2 and HIGH findings

Fixes BLOCKER 2 and 13 HIGH findings from the Config UI RAG panels review. The global `change` auto-save handler
(`index.html` ~11781; BLOCKER 1 and the HIGH findings for setting-check, review-labelling, review-admin and monitor) belongs to
`fix/config-ui-autosave-scope` and was not touched.

## Findings fixed

| Review finding | Fix |
|---|---|
| BLOCKER 2: sidebar and drawer tabs unreachable by keyboard (`index.html:2018`, `:10921`) | Every tab is `<a href="#tab" data-tab>`; `activateTab` sets `aria-current="page"` on the active item and clears it elsewhere; `:focus-visible` ring. Click handler still calls `preventDefault`, so the URL handling is unchanged. |
| HIGH: hamburgers unlabelled, drawer missing tabs (`:2055`, `:2080`, `:10921`) | Both buttons get `type="button"`, `aria-label`, `aria-controls="mobile-drawer"`, `aria-expanded` (kept in sync, label switches Open/Close menu); the close button is labelled. The drawer list is now identical to the sidebar list (adds Image RAG Uploads, Connectors, Web Scraper; same order); a test keeps them equal. The closed drawer is `visibility: hidden` so its links leave the Tab order; opening focuses the active item, Tab is trapped, Escape closes and returns focus. |
| HIGH: dark `.btn` rule repaints tone buttons (`:1506`) | Rule excludes `btn-error`, `btn-warning`, `btn-success`, `btn-info`, `btn-outline`, `btn-link`. Measured dark: solid error 6.82:1, outline error 5.45:1, outline warning 10.07:1. Light-theme outline error/warning (DaisyUI default 2.75 and 1.49:1) now 5.78 and 6.33:1. |
| HIGH: embedding profile Activate in one click (`embedding-profiles.js:271`) | `ragUiConfirmDialog` naming the profile, warning when no evidence is on file; busy label "Activating…"; a refusal stays in the dialog; success reloads and writes "{id} is now the active embedding profile." (toast via the shared status helper); `aria-label` "Activate {id}". en/zh/it. |
| HIGH: raw i18n keys in Ingestion (`ingestion.js:1125`) | `action.delete`, `action.deleted`, `jobs.loaded` added in en/zh/it; a test checks every literal key the panel renders resolves in all three locales. |
| HIGH: page scrolls sideways at 360 (`index.html:9209`) | `min-w-0` on the doc-types, ingestion, quarantine and profiles sections. Measured `scrollWidth` 360 at 360 px. |
| HIGH: panels empty after a hash reload (`doc-types.js:246` and others) | The hash restore (deferred one tick) and `hashchange` open the tab through its sidebar menu item's `click()`, so every listener bound to the menu click runs, as on a real click. The old hash-only init ladder was removed except `connectors`, which the click ladder lacks. Rendered: reload on `#rag-administration` requests and renders embedding profiles and ingestion jobs. |
| HIGH: source-sync error red on amber (`source-sync.js:1126`) | The run error is its own `alert alert-error` inside the paused block (6.82:1). |
| HIGH: ingestion filename overlaps next row (`ingestion.js:1093`) | Plain text cell with `min-w-0 break-all` (the button had no handler). |
| HIGH: Tier bounds tab and job detail not implemented (`index.html:9256`) | The Tier bounds tab is `hidden` until the 03.1-36 view exists; the filename is text, not a dead button. |
| HIGH: Rollouts "Reload panel" 2.6:1 on alert-error (`rollouts.js:641`) | Solid `btn` (16.77:1 dark, 13.11:1 light). |
| HIGH: refusal thresholds table hides Status/Threshold at 360 (`refusal-calibration.js:1080`) | Below `md` every column except the model is hidden and language, pairing, status badges (with Stale/fixture/pending), threshold and dev/holdout false refusals stack under the model cell. Region `scrollWidth` equals `clientWidth` (230) at 360. |
| HIGH: red-team Succeeded column cut off at 360 (`red-team.js:661`) | Below `md` the count columns are hidden and "Attacks n · Succeeded n (rate)" stacks under the technique and the total row. Fits at 360 (230/230). |
| HIGH: identifier-patterns link 2.0:1 on alert-info (`identifier-patterns.js:1003`) | `text-info-content underline` (9.05:1). |

Also from the web-design-guidelines pass on the changed lines: `overscroll-behavior: contain` on the drawer scroller,
`prefers-reduced-motion` turns the drawer slide off, and drawer links no longer use `transition: all` (it animated the inherited
`visibility`, so `focus()` could not land on them while the drawer opened).

## Behaviour changes

- Navigation tabs are links; keyboard users reach and open every tab. Behaviour for mouse users is unchanged.
- Reloading on a tab hash initialises that tab as a click would (RAG administration panels now load on reload).
- Embedding profile activation now needs a confirmation.
- The Ingestion Tier bounds tab is hidden; the job filename is no longer a button.

## Tests that failed before the fix

`tests/ui/config-ui-shell-a11y.test.ts` (13 tests) all fail on the old code (checked by stashing the source changes): nav hrefs,
drawer = sidebar, aria-current, hamburger labels, hash-reload path, dark `.btn` rule, `min-w-0`, ingestion keys, Tier bounds tab,
and the four Activate tests (no dialog, POST before confirmation, no result line, zh strings).
`tests/ui/__snapshots__/refusal-calibration-pending.test.ts.snap` was updated for the intended stacked block (classes added, no
text removed).

## Gates run

- `npm ci --ignore-scripts`: ok.
- `npx vitest run tests/ui`: 131 files, 2630 tests passed. Also `tests/scripts/config-env-quote.test.ts` and
  `tests/rag/model-context-length.test.ts` (read index.html): passed.
- `node --test scripts/check-config.test.mjs`: 93 pass, 0 fail.
- `node scripts/check-config.mjs`, `node scripts/ci/check-language-literals.mjs`, `node scripts/ci/check-rag-boundary.mjs`,
  `node scripts/ci/check-settings-classification.mjs`: ok.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors (new test file is TS).
- `node scripts/ci/check-frontend-design-summary.mjs .planning/quick/261204-cuh-config-ui-high`: PASS.
- Playwright (Chromium, real `index.html`, every `/api/**` mocked with synthetic data) at 360, 1024 and 1400 px, dark and light, en-US
  and zh-CN: no page errors; page `scrollWidth` equals the viewport; profiles and ingestion jobs load after a hash reload; Activate
  dialog title, POST only after confirm, result line (en and zh); Tab order sidebar at 1400 and hamburger at 360 (closed drawer takes
  no focus); Enter opens a tab and sets `aria-current`; drawer focus, trap (30 Tabs stay inside), Escape; contrast probes all ≥ 5.45:1;
  refusal and red-team regions fit at 360 in en and zh. Screenshots stayed in the session scratchpad.

## Design skills

| Skill | Outcome | Use |
|---|---|---|
| frontend-design | n/a | Not applied: no new interface; fixes follow the existing DaisyUI/Tailwind patterns and the panels' UI-SPECs. |
| Impeccable | n/a | Not run as a separate pass (quick batch of review fixes); the UI-REVIEW from `/gsd-ui-review` is the critique being resolved. |
| web-design-guidelines | all findings resolved | Run on the changed lines of every touched file (bundled snapshot 434b7f9). Findings: drawer scroller lacked `overscroll-behavior: contain`; open drawer let focus leave under the backdrop. Both fixed. |

## Deferred

- Global auto-save scope (BLOCKER 1 and its HIGH findings): owned by `fix/config-ui-autosave-scope`.
- Medium/low from the review, unchanged: shared table-header contrast (3.5:1), `scroll-margin-top` vs the fixed mobile header, the
  `rag-fetch.js` / `rag-ui.js` error mapping (401 vs 403, 404 as "changed", 5xx without a next step, no timeout in `ragFetch`), the
  shared unsaved-change guard, and responsive tables in the other panels. These are medium in the review, so not done here.
- The shell (menu labels, "Open menu"/"Close menu", "Menu") is English-only like the rest of `index.html`'s chrome; localising the
  shell is a separate change.
- Refusal thresholds region still scrolls inside its own focusable region at 1024 (1570/862) — pre-existing desktop layout, not in
  the HIGH finding.
- Ingestion Tier bounds view and inline job detail (03.1-36 §6.5) remain unbuilt; the tab is hidden until they exist.
- Embedding profiles: the "(active)" suffix, "No evidence" and summary text are still English-only (pre-existing, medium).
- The `transition: all` rule on `.btn, .input, .card, .menu-item` remains for the rest of the page (pre-existing).
