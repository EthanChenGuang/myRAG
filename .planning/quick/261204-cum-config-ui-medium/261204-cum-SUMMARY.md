---
quick_id: 261204-cum
slug: config-ui-medium
branch: exec/quick-batch-config-ui-medium
base: origin/main e8a40cc1
date: 2026-12-04
source: .planning/ui-reviews/config-ui-rag-panels/UI-REVIEW.md (branch review/config-ui-panels), MEDIUM findings; Deferred list of 261204-cuh
status: complete
migrations: []
key-files:
  created:
    - tests/ui/config-ui-shared-medium.test.ts
  modified:
    - scripts/config-ui/index.html
    - scripts/config-ui/floating-chat-widget.js
    - scripts/config-ui/rag-panels/rag-fetch.js
    - scripts/config-ui/rag-panels/rag-ui.js
    - scripts/config-ui/rag-panels/access-groups.js
    - scripts/config-ui/rag-panels/doc-types.js
    - scripts/config-ui/rag-panels/embedding-profiles.js
    - scripts/config-ui/rag-panels/gates-ui.js
    - scripts/config-ui/rag-panels/glossary.js
    - scripts/config-ui/rag-panels/identifier-patterns.js
    - scripts/config-ui/rag-panels/ingest-impact.js
    - scripts/config-ui/rag-panels/ingestion.js
    - scripts/config-ui/rag-panels/judge-calibration.js
    - scripts/config-ui/rag-panels/languages.js
    - scripts/config-ui/rag-panels/monitor.js
    - scripts/config-ui/rag-panels/purge.js
    - scripts/config-ui/rag-panels/quarantine.js
    - scripts/config-ui/rag-panels/query-additions.js
    - scripts/config-ui/rag-panels/query-layer.js
    - scripts/config-ui/rag-panels/question-sources.js
    - scripts/config-ui/rag-panels/rag-pipeline.js
    - scripts/config-ui/rag-panels/red-team.js
    - scripts/config-ui/rag-panels/refusal-calibration.js
    - scripts/config-ui/rag-panels/review-admin.js
    - scripts/config-ui/rag-panels/review-labelling.js
    - scripts/config-ui/rag-panels/rollouts.js
    - scripts/config-ui/rag-panels/scope-gate.js
    - scripts/config-ui/rag-panels/scope-tags.js
    - scripts/config-ui/rag-panels/security-events.js
    - scripts/config-ui/rag-panels/setting-check.js
    - scripts/config-ui/rag-panels/source-sync.js
    - scripts/config-ui/rag-panels/terminology.js
    - scripts/config-ui/rag-panels/translation-targets.js
    - scripts/config-ui/rag-panels/upload-approvals.js
    - scripts/config-ui/rag-panels/versions-dates.js
---

# Quick 261204-cum: Config UI MEDIUM findings

This batch fixes the MEDIUM findings of the Config UI RAG panels review, starting with the shared fixes. The global auto-save `change` handler logic was not touched.

## Shared fixes

| Fix | Where | Clears |
|---|---|---|
| **One error mapping.** `rag-fetch.js` owns the en/zh/it sentences for every status: 401 sign in; 403 "signed in but not an admin here", or the workspace sentence when the route answers `Forbidden` (any case); 404 "not available in this deployment" (`error.off`); 503 temporarily unavailable; other 5xx "the server could not complete the request (N)" with a next step. `ragFetch` never rejects: a network failure or a 15-second timeout resolves `{ ok:false, thrown:true }`, and a caller's own signal is kept. `ragUiMapError` splits 403, maps a list-load 404 to kind `off` (`list: true`) while item actions keep "changed", and maps 5xx to the view's sentence. `ragUiLoadAlert` renders sign-in and forbidden as a warning, `off` as a neutral alert and the rest as an error, each with Reload panel. rag-ui.js repeats the three new sentences word for word, and a test keeps both copies equal. | `rag-fetch.js`, `rag-ui.js`, and the panels below | A 401/403, A 404 "changed", A 5xx bare, C gates 404/500, D `ragFetch` no timeout/catch, LOW `authMessage` English-only |
| **Table-header colour.** One rule, `.table thead, .table tfoot { color: oklch(var(--bc)/0.8) }`. Measured at 5.22:1 dark and 7.15:1 light (it was 3.5:1). | `index.html` | B shared th contrast |
| **Scroll margin under the fixed header.** `html { scroll-padding-top }` is 104px below 640px and 72px above. Every RAG admin card uses `scroll-mt-4`; the `scroll-mt-24` exceptions are removed. | `index.html` | A/C/D sticky-header findings (`:1724`, `:2051`, `:10101`…) |
| **Shared unsaved-change guard.** `ragUiRegisterUnsaved(key, isDirty)` installs one `beforeunload` listener. Terminology, Glossary, Identifier patterns, Scope tags, Versions and dates, Scope gate, Languages, Translation targets and RAG pipeline settings register with it. | `rag-ui.js` plus the panels | B guard, D rag-pipeline guard |
| **Responsive tables at 360px.** Below `md`, secondary columns are hidden and the anchor info is stacked under the first cell. | Scope tags, Identifier patterns, Terminology, Scope gate, Judge, Refusal matrix, Rollouts | B ×4, C judge/refusal/rollouts |
| **`transition: all` replaced** by property lists (also every Tailwind `transition-all`). Reduced motion turns these transitions and the menu hover shift off. | `index.html`, `floating-chat-widget.js` | LOW `transition: all` |
| **Sub-tabs.** `ragUiSubTabs` now carries `!flex` + `whitespace-nowrap` + `py-2`, and the patches in Quarantine and Security events are removed. | `rag-ui.js` | A Access-groups tabs at 360 |
| **Jump list.** A "Jump to a section" disclosure above the ~30 RAG admin sections, built from the section headings when opened. Each entry scrolls to its section below the header and focuses the heading. | `index.html` | D no in-page navigation |

## Panel fixes (MEDIUM)

- **Upload approvals, Quarantine, Access groups, Ingest impact:** list loads use the list mapping. A 404 shows the neutral off sentence, never "changed by someone else". Access groups gives "changed" only on writes.
- **Red-team:** Reload panel is a solid button.
- **Source sync, Purge:** 401 and 403 are split (Purge keeps `read_only`).
- **Feedback loop:** a failed experts or settings read shows an alert with Reload, and Run mining now and Purge stay disabled until a read succeeds.
- **Gates (Judge, Refusal, Review queue, Monitoring, Question sources, Setting checks):** 403 is split, 404 gives the switched-off sentence (Judge passes `switchedOn`), and 5xx gives the view's sentence.
- **Monitoring, Question sources:** focus returns after Run monitor now, Acknowledge and Run sample now. Acknowledge and Resolve called `.find` and `.indexOf` on a NodeList, which throws in a real browser; both are fixed.
- **Judge:** the three secondary measures are hidden at `max-xl`, and Kappa and Accuracy move under Status below md.
- **Refusal:** the model matrix is in a focusable region, with its caption outside the scroll area.
- **Rollouts:** below md the table shows What and State, with Candidate and Ended underneath.
- **Ingestion:**
  - Delete uses `ragUiConfirmDialog`.
  - Retry and Delete show a busy state and have aria-labels that name the file.
  - The status is a badge with an icon and a word.
  - The tabs have tab and tabpanel ARIA, a roving tabindex and Arrow/Home/End keys (set up in JS; Tier bounds stays hidden).
  - The kind filter has an aria-label.
- **Doc types:**
  - One panel instance.
  - Save is disabled until a successful load and during a save.
  - A partial save says which sources were saved.
  - Source labels and status lines are localized.
  - A thrown request ends the loading line.
- **Embedding profiles:** Rollback asks through `ragUiConfirmDialog` and names the profile that becomes active; it is disabled when no previous profile exists. Refusal reasons read as sentences, and unknown codes go through `ragUiCodeSentence`.
- **Query additions:** model options refresh on tab open and on config change, not on focus. The list and the live region are not rebuilt when nothing changed.

LOWs fixed in the same lines:
- `ragUiConfirmDialog` keeps the dialog open with `error.outcomeUnknown` when `onConfirm` throws.
- `<summary>` targets are at least 24px high.
- `break-all` is replaced where it split ids and commands.
- Terminology Delete is error-toned, and its sub-tabs wrap.
- Rollouts env chips no longer break.
- "The {view} view is unavailable" wording.
- Judge and Refusal show the status line as `sr-only` when an alert already shows the error.
- Embedding profiles strings are localized, and the duplicated "BGE-M3 serving" heading now reads "Serving".
- Query layer: the cache clear uses the shared dialog, and the static warnings no longer have `role="alert"`.
- RAG pipeline toggles have `role="switch"`.
- Query additions dims only the control.

## Behaviour changes

- **Error messages:**
  - A signed-in non-admin now sees "not an admin here" instead of "sign in".
  - A switched-off or missing route shows a neutral "not available in this deployment" alert instead of "changed by someone else".
  - A 5xx says what to check and to reload.
  - A network failure or timeout in `ragFetch` no longer leaves a panel on "Loading…".
- **Leaving the page:** the browser asks before leaving while one of the nine panels above holds unsaved edits.
- **Confirmations:** Ingestion Delete, Embedding profile Rollback and Semantic cache Clear go through the shared confirmation dialog.
- **Navigation:** RAG administration has a jump list.

## Tests that failed before the fix

- **`tests/ui/config-ui-shared-medium.test.ts`** (new). These tests fail on the old code:
  - the 403/404/500 sentences of `ragFetch`;
  - the network failure resolving instead of rejecting;
  - the timeout;
  - the shared guard registry;
  - the panels registering with the guard;
  - the CSS rules;
  - the jump list.
- **`config-rag-ui.test.ts`:** 403 not-admin, case-insensitive Forbidden, list 404 off, 5xx.
- **`config-rag-panels.test.ts`:** `authMessage`. Two existing assertions changed on purpose (403 no longer says sign in; a 500 save now reads "The server could not complete the request (500).").
- **`config-ingest-impact-panel.test.ts`:** 404 off and 403 warning. Both fail on the old `ingest-impact.js`, which was checked by stashing the source.
- **The three panel agents' tests:** each agent swapped in the HEAD version of its panel files, and every new test failed. Group C saw 27 failures, including the intended snapshot change.
- **Intended updates:** `refusal-calibration-pending` snapshot (matrix region, summary class), `config-ui-shell-a11y` (activate refusal is now a sentence), and the access-groups mapper expectation.

## Gates run

- **`npm ci --ignore-scripts`:** ok.
- **`npx vitest run tests/ui tests/scripts/config-env-quote.test.ts tests/rag/model-context-length.test.ts`:** 135 files, 2721 tests passed. After the last fix, `config-ingest-impact-panel.test.ts` was re-run: 54 passed.
- **`node --test scripts/check-config.test.mjs`:** 93 pass, 0 fail.
- **Checks:** `node scripts/check-config.mjs`, `node scripts/ci/check-language-literals.mjs`, `node scripts/ci/check-rag-boundary.mjs` and `node scripts/ci/check-settings-classification.mjs` all pass.
- **TypeScript:** `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. The test files are TS; one test type was widened for the new `authMessage` locale argument.
- **`node scripts/ci/check-frontend-design-summary.mjs .planning/quick/261204-cum-config-ui-medium`:** PASS.
- **Playwright** (Chromium, real `index.html`, CDN assets served locally):
  - **Setup:** every `/api/**` call was mocked in four modes (ok, 404, 403, 500), at 360 and 1024px, dark and light, en-US and zh-CN, for 32 renders on RAG administration.
  - **Results:**
    - No page errors in any render.
    - Page `scrollWidth` equals the viewport in every render.
    - Visible table headers measure at least 5.22:1 (dark) and 7.15:1 (light).
    - No raw i18n keys.
    - The jump list lists 28 sections, and its focus target lands below the fixed header.
    - With 404, the switched-off panels show the neutral sentence and none says "changed".
    - With 403, the not-an-admin sentence shows as a warning in en and zh.
    - With 500, each panel shows its own unavailable sentence with Reload.
  - **Caveat:** the generic mock returns empty lists, so the stacked 360px table rows were checked by the panels' unit tests (markup), not with data in the browser.
  - **Screenshots:** kept in the session scratchpad, not committed.

## Design skills

| Skill | Outcome | Use |
|---|---|---|
| frontend-design | n/a | Not applied: no new interface. The fixes follow the existing DaisyUI/Tailwind patterns and the panels' UI-SPECs; the jump list reuses the `details`/`btn-ghost` patterns already on the page. |
| Impeccable | n/a | Not run as a separate pass (quick batch of review fixes). The `/gsd-ui-review` UI-REVIEW is the critique being resolved. |
| web-design-guidelines | all findings resolved | Run on the changed lines of every touched file (bundled snapshot 434b7f9, no network fetch). Findings fixed: unsaved-change warnings, `transition: all`, reduced motion, focus after actions, labelled controls, ARIA tabs, target sizes, error copy with a next step. No findings remain open on the changed lines. |

## Deferred

- **Error mappers not yet on the shared mapping.** These panel-local mappers still treat 401 and 403 alike, and were not in a MEDIUM finding: `chunking-profiles.js` (~1124), `embedding-bindings.js` (~444/761/1014), `rag-pipeline.js` (~348/866/1064), `rollouts.js` (~622/898/1201), `ingestion.js` local mapper (~920).
- **List loads without `list: true`.** Security events and Source sync already show their own "not available" copy, so they were left as they are.
- **Copy duplicated outside rag-fetch.js.** `review-labelling.js` and `chunking-profiles.js` keep their own English copies of the sign-in and network sentences.
- **Refusal "Score type: No reranker"** when the provider is set (LOW).
- **RAG pipeline: default value shown as a placeholder** (LOW). The meta line already shows "Default: …", and the existing tests treat the placeholder as intended, so this needs a product decision.
- **Query layer LOWs:** `Intl.DateTimeFormat` for "Fitted", the calibration table wrapper, and the English table headers.
- **Other LOWs not touched:** Languages 20px targets, the identifier-pattern placeholder ellipsis, the injection-defense card (live region, localization, detector state), Quarantine and Red-team host markup, Source sync Dismiss 5xx sentence, Access groups "New group" enabled after a failed load, Monitor empty workspace select, the Review queue placeholder, Answer rules clipboard fallback, the Embedding bindings Retire undo, and the Semantic cache reveal button and lowercase help text.
- **Shell chrome** (menu labels, the "Jump to a section" summary) is English-only, like the rest of `index.html`'s shell. Localizing the shell is a separate change.
