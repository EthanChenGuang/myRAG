# Config UI RAG panels — UI Review

**Audited:** 2026-12-04, base `dc4947cf` (main), branch `review/config-ui-panels`
**Scope:** every RAG panel the phases added to `scripts/config-ui/`: 40 scripts in `rag-panels/`, their host markup in `index.html`, and the shared shell, CSS and navigation that host them.
**Method:**
- `/gsd-ui-review` 6-pillar audit, run by four parallel `gsd-ui-auditor` passes (one per panel group). Each pass audited against the phase UI-SPEC where one exists.
- The `web-design-guidelines` skill, using the bundled WIG snapshot pinned at `434b7f9`.
- Rendering: the real `index.html` was rendered in Playwright Chromium (dark theme, en-US) at 360 and 1024 px, with every `/api/**` call mocked using synthetic data. Contrast was computed from the rendered colours.
- Not rendered: the zh and it locales and the light theme. The screenshots stayed in the session scratchpad and were not committed.
- Read-only: no product code was changed.

**Severity scale:**
- **blocker:** breaks task completion, or is a data-safety UI defect.
- **high:** a serious accessibility or usability defect, such as an action below 3:1 contrast, a broken 360 px layout, or a missing confirmation.
- **medium:** degrades quality.
- **low:** polish.

Each finding is tagged by source: **[6P]** for the 6-pillar audit, **[WIG]** for web-design-guidelines, or both.

## Pillar Scores (whole surface)

| Pillar | A Security/access | B Language/query | C Eval/ops | D Pipeline/shared | Overall |
|---|---|---|---|---|---|
| 1. Copywriting | 3 | 3 | 3 | 2 | **3/4** |
| 2. Visuals | 3 | 3 | 2 | 2 | **2/4** |
| 3. Color | 2 | 2 | 2 | 2 | **2/4** |
| 4. Typography | 3 | 3 | 3 | 3 | **3/4** |
| 5. Spacing | 3 | 3 | 3 | 3 | **3/4** |
| 6. Experience Design | 3 | 3 | 2 | 2 | **2/4** |

**Overall: 15/24.** Mixed scores are rounded down, following the adversarial stance; two blockers sit in Experience Design.

## Counts

After de-duplicating the four groups, there are **88 findings**:

| Severity | Count |
|---|---|
| Blocker | 2 |
| High | 16 |
| Medium | 34 |
| Low | 36 |

The raw per-group total was 92: 2 blocker, 17 high, 36 medium and 37 low. Four duplicates were merged into the cross-cutting entries below: the dark `.btn` colour rule, the sticky-header `scroll-mt` issue (counted once instead of three times) and the 401/403 message.

By source, 52 findings are [6P], 31 are [WIG] and 9 are both, using the raw tags.

| Group | Blocker | High | Medium | Low |
|---|---|---|---|---|
| A Security/access (Access groups, Security events, Upload approvals, Quarantine, Red-team, Injection defense, Purge, Source sync) | 0 | 3 | 7 | 8 |
| B Language/query (Terminology, Glossary, Languages, Translation targets, Scope tags, Scope gate, Identifier patterns, Versions/dates) | 0 | 1 | 6 | 7 |
| C Eval/ops (Rollouts, Monitor, Gates, Judge/Refusal calibration, Review queue, Feedback loop, Question sources, Setting checks) | 1 | 4 | 7 | 8 |
| D Pipeline/shared (Chunking, Embedding profiles/bindings, Doc types, Ingestion, Ingest impact, RAG pipeline, Retrieval switches, Query layer + Semantic cache, Query additions, Answer rules, shell) | 1 | 9 | 16 | 14 |

## Top 10 Findings

1. **BLOCKER** [6P+WIG] `scripts/config-ui/index.html:11781` (entry points `question-sources.js:996`, `review-labelling.js:2593`, `review-admin.js:915`/`:1083`) — The document-wide `change` auto-save treats any `input`/`select`/`textarea` with an id as a config key. Panel inputs therefore flow into `configManager.config` and are POSTed to `/api/config/rag-gate/check` and `/api/config`, including pilot-user e-mails, expected answers, search terms and user ids. This breaks the "names and hashes only" rule. Fix: restrict the auto-save to env-style ids or `data-config-key`, and skip `dialog` and `[id^="rag-administration-"]` descendants.
2. **BLOCKER** [WIG] `scripts/config-ui/index.html:2018` (drawer at `:10921`) — Sidebar and drawer tabs are `<a>` elements with no `href`, `tabindex` or `role`, so keyboard users cannot reach RAG administration or the RAG Modes tab at all. Fix: use `<button type="button">` or `href="#tab"`, plus `aria-current`.
3. **HIGH** [6P+WIG] `scripts/config-ui/index.html:1506` — The dark-theme `.btn:not(.btn-primary)…{color:rgba(255,255,255,.85)}` rule paints every solid `btn-error` white on light red, at 2.4–2.6:1. That covers the Purge confirm, Delete group, Delete job, Remove documents and every `ragUiConfirmDialog` error confirm. Outline error/warning buttons also lose their red/amber tone. Fix: exclude `btn-error`, `btn-warning`, `btn-success`, `btn-info` and `btn-outline` from the rule.
4. **HIGH** [6P] `scripts/config-ui/rag-panels/embedding-profiles.js:271` — "Activate" switches the deployment-wide embedding profile in one click: no confirmation, no busy state, no result line, and it stays enabled with "No evidence". Fix: use `ragUiConfirmDialog` naming the profile, plus busy and status handling.
5. **HIGH** [6P] `scripts/config-ui/rag-panels/setting-check.js:796` (and `review-labelling.js:1430`, `review-admin.js:895`, `monitor.js:1765`) — The override-reason textarea and the filter selects trigger full config saves and gate checks through the same global handler, and their element ids show up as "changed settings". Fix: the same handler fix as #1.
6. **HIGH** [6P] `scripts/config-ui/rag-panels/ingestion.js:1125` — The job-row Delete button, the list status and the success line render raw i18n keys (`action.delete`, `jobs.loaded`, `action.deleted`) in every locale. Fix: add the keys to `INGESTION_LABELS` in en, zh and it.
7. **HIGH** [6P+WIG] `scripts/config-ui/index.html:9209` — `#rag-administration-ingestion` (and doc-types `:9196`, profiles `:10048`) lacks `min-w-0`, so at 360 px every RAG administration section is 393 px wide and the whole page scrolls horizontally. Fix: add `min-w-0`.
8. **HIGH** [6P] `scripts/config-ui/rag-panels/doc-types.js:246` (also `embedding-profiles.js:360`, `embedding-bindings.js:1057`, `ingestion.js:1301`, `chunking-profiles.js:2764`) — These panels initialise only on a menu click. A reload on `#rag-administration` (the hash every tab switch writes) leaves Doc types, Embedding profiles and Ingestion empty, with no loading state. Fix: initialise from `activateTab` on both the click and hash paths.
9. **HIGH** [WIG] `scripts/config-ui/index.html:2055` / `:2080` (drawer `:10921`) — The hamburger buttons are icon-only, with no `aria-label` or `aria-expanded`. The drawer, the only navigation below 1280 px, also omits Image RAG Uploads, Connectors and Web Scraper. Fix: label the buttons and build both menus from one list.
10. **HIGH** [6P] `scripts/config-ui/rag-panels/source-sync.js:1126` — When Remove or Dismiss fails, the error renders red on the amber paused block at 1.85:1, so the admin cannot read why a deletion action failed. Fix: render it as its own `alert-error` row.

Other HIGH findings are in the group sections below:
- `index.html:9256`: the Ingestion Tier bounds tab and job detail are not implemented.
- `ingestion.js:1093`: long filenames overlap the next row.
- `rollouts.js:641`: "Reload panel" on `alert-error` measures 2.6:1.
- `refusal-calibration.js:1080`: at 360 px the thresholds table hides Status and Threshold.
- `red-team.js:661`: at 360 px the Succeeded column is cut off.
- `identifier-patterns.js:1003`: a link on `alert-info` measures 2.0:1.

## Cross-cutting fixes (resolve many findings at once)

- **Global auto-save scope** (`index.html:11781`) removes the blocker and two HIGH findings.
- **Dark `.btn` colour rule** (`index.html:1506`) fixes contrast and the lost destructive tone in groups A and D, plus the outline Reload buttons.
- **Table header contrast:** DaisyUI `th` text measures 3.5:1 in every panel, below the 4.5:1 floor in the 03.2, 05.3 and 07 UI-SPECs. Add one shared rule: `.table :where(thead,tfoot){color:oklch(var(--bc)/.8)}`.
- **Sticky header vs scroll targets:** below 640 px a 96–140 px fixed header covers headings and focus targets that use `scroll-mt-4` (`index.html:1724`, `:2051`, `:10101`, `:10162`, `:10172`, `:10182`, `:10203`). Use a single `scroll-margin-top` matched to the header height.
- **Error mapping in `rag-fetch.js` and `rag-ui.js`:**
  - 401 and 403 both say "sign in" (`rag-fetch.js:16`, `rag-ui.js:323`).
  - A list 404 says "changed by someone else" (`rag-ui.js:348`).
  - 5xx shows a bare "Request failed (500)." with no next step (`rag-fetch.js:22`, `gates-ui.js:294`).
  - `ragFetch` has no timeout or catch (`rag-fetch.js:62`).

  Use one mapping, with distinct off, forbidden and unavailable sentences.
- **Unsaved-change guard:** only Terminology, Glossary, Identifier patterns and Review labelling register `beforeunload`. Add one shared guard.
- **Responsive tables at 360 px:** stack the anchor columns under the first cell below `md`. This applies to Scope tags, Identifier patterns, Terminology, Scope gate, Refusal, Judge, Rollouts and Red-team.

---

# Group detail

## Group A-security-access

### Panels covered (name -> file, host id in index.html, UI-SPEC used or none)
- Access groups -> `scripts/config-ui/rag-panels/access-groups.js`, `#rag-administration-access` (index.html:9905), UI-SPEC `04.3-UI-SPEC.md`
- Security events -> `rag-panels/security-events.js`, `#rag-administration-security-events` (index.html:9916) + page banner `#rag-security-alert-banner` (index.html:2105), UI-SPEC `05.2-UI-SPEC.md`
- Upload approvals -> `rag-panels/upload-approvals.js`, `#rag-administration-approvals` (index.html:9892), UI-SPEC `03.2-UI-SPEC.md`
- Quarantine -> `rag-panels/quarantine.js`, `#rag-administration-quarantine` (index.html:9882), UI-SPEC `03.2-UI-SPEC.md`
- Red-team runs -> `rag-panels/red-team.js`, `#rag-administration-red-team` (index.html:10193), UI-SPEC `07-UI-SPEC.md`
- Prompt-injection defense card -> `rag-panels/injection-defense.js`, `#injection-defense-summary` / `#injection-defense-events-pointer` (index.html:6500, 6503, RAG Modes tab), UI-SPEC `05.2-UI-SPEC.md` (6.14, 12.5)
- Purge records -> `rag-panels/purge.js`, `#rag-administration-purge` (index.html:10024), UI-SPEC `06.3-UI-SPEC.md`
- Source sync -> `rag-panels/source-sync.js`, `#rag-administration-source-sync` (index.html:9967) incl. `#rag-source-sync-settings`, UI-SPEC `06.3-UI-SPEC.md`
- Shared read: `rag-ui.js`, `rag-fetch.js`, `panel-status.js`, dark-theme CSS in index.html.

### Rendering (code-only or what was rendered)
Rendered. The real `scripts/config-ui/index.html` was served with `python3 -m http.server` and loaded in Playwright Chromium (dark theme, en-US). Every `**/api/**` request was mocked with synthetic data built from the fixture shapes in `tests/ui/*` (no real ids).
- **Populated state** at 360 and 1024 for all seven admin panels, plus the injection card at 1024.
- **Error states** at 1024 for every panel: 404 (switched off), 403 and 500.
- **Interaction:** "Dismiss run" in Source sync was clicked with a 500 reply. Focus was checked on the source-sync select and the access-groups tabs.
- **Contrast** was computed from the rendered colours.
- **Measures:** overflow and controls below 24px.

Screenshots and `measure-*.json` are in session scratchpad `shots-A-security-access/` (not committed). In element shots at 360, the fixed mobile header overlaps panel content; this comes from the element-screenshot capture, but it also illustrates finding 11. No page errors were logged.

**Not rendered:**
- zh and it locales.
- Light theme.
- The Purge confirmation dialog, the access-group delete dialog and the hold dialog. These were reviewed from code; their confirm buttons use the same `btn-error` class whose contrast was measured in the panel.
- Some fixture mismatches made sub-states unrepresentative. Hidden-text spans showed 0, and the red-team review-off alert appeared. These are not reported.

### Pillar scores (table: pillar | score/4 | one-line justification) for this group as a whole
| Pillar | Score | Justification |
|---|---|---|
| Copywriting | 3/4 | CTAs are specific and verb-led, and the empty and help copy is clear. However, a list 404 says "changed by someone else", 500s show a bare "Request failed (500).", and a 403 tells a signed-in user to sign in. |
| Visuals | 3/4 | Source sync and Purge now stack cleanly at 360 (the earlier 06.3 issues are fixed). The Red-team table hides its Succeeded column at 360, and the Access-groups tabs wrap raggedly. |
| Color | 2/4 | A shared dark-theme rule forces white text on every solid `btn-error` (2.6:1 on destructive confirms) and strips the red from outline error buttons. The source-sync run error renders red on amber (1.85:1). |
| Typography | 3/4 | 2–3 sizes per panel, `tabular-nums` on counts and times, mono ids with `break-all`, and `…` in loading text. Minor: an unpunctuated note and a heading without `text-balance`. |
| Spacing | 3/4 | The scale is respected, and 360 touch targets are ≥ 24px (none found smaller). The access-groups row actions stack into three narrow two-line buttons at 360. |
| Experience Design | 3/4 | Confirm dialogs focus the safe button, status regions announce results, and loading, empty and error states are present. However, the fixed 96px mobile header covers jump targets, and "New group" stays live after a failed load. |

### Findings (one bullet per finding: "- **SEVERITY** [6P|WIG] `path:line` — panel — defect. Fix: ...", sorted blocker, high, medium, low)
- **HIGH** [6P+WIG] `scripts/config-ui/index.html:1506` — Shared (Source sync, Purge, Access groups, Quarantine/Approvals/Security confirm dialogs) — The rule `[data-theme="dark"] .btn:not(.btn-primary):not(.btn-secondary):not(.btn-accent) { color: rgba(255,255,255,.85) }` overrides DaisyUI's `btn-error` content colour. Every solid destructive button therefore renders white on `#f87272`-ish red, measured at **2.6:1**, below the 3:1 action floor and the 4.5:1 text floor in the 06.3 spec. Affected buttons:
  - "Remove documents…" (`source-sync.js:1117`)
  - the Purge confirm (`purge.js:727`)
  - "Delete group" confirm (`access-groups.js:3324`)
  - every `tone: 'error'` confirm in `ragUiConfirmDialog` (`rag-ui.js:443`)

  Fix: add `:not(.btn-error):not(.btn-warning):not(.btn-success):not(.btn-info)` to the rule, or scope it to `.btn-ghost, .btn-outline`, so the DaisyUI `--erc` content colour applies.
- **HIGH** [6P] `scripts/config-ui/rag-panels/source-sync.js:1126` — Source sync — When Remove or Dismiss fails, the error appears as `p.text-sm.text-error` inside the amber `alert-warning` paused block. It renders red on amber at **1.85:1** (rendered `source-sync-run-error-1024.png`), so the admin cannot read why a deletion action failed. Fix: render the error outside the alert as its own `alert alert-error` row, or use `text-base-content font-semibold` with an icon inside the warning block.
- **HIGH** [6P] `scripts/config-ui/rag-panels/red-team.js:661` — Red-team runs — At 360 the results table region scrolls sideways (259/231px), and the "Succeeded" column is cut off at the right edge. That column holds the success count and rate, the panel's key metric (`red-team-populated-en-US-360.png`). Fix: below `md`, stack each technique row as label + "Attacks n · Succeeded n (r%)", the same way source-sync uses `max-lg:block`, or drop the code-id sub-line and the language column into the row header.
- **MEDIUM** [6P+WIG] `scripts/config-ui/rag-panels/rag-ui.js:348` — Upload approvals, Quarantine (and the same mapping in Access groups, `access-groups.js:1105`) — A list 404 (feature switched off or route missing) is mapped to "This item was changed by someone else. The list has been reloaded." This is wrong, because nobody changed anything and nothing was reloaded. It is shown in a red `alert-error` (`approvals-off-en-US-1024.png`, `quarantine-off-…`, `access-off-…`). Security events, Purge and Source sync already show a proper "not available in this deployment" sentence. Fix: apply the 404→`changed` mapping only to item actions, and give list loads a neutral `error.off` sentence in a plain `alert`.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/red-team.js:504` — Red-team runs — "Reload panel" is `btn btn-outline` inside the red `alert-error`, so it renders white on red at about 2.8:1 (`red-team-error-en-US-1024.png`). The same defect was fixed in source-sync with `SOURCE_SYNC_SOLID_BUTTON`. Fix: use `ragUiReloadButton` (solid `btn`) or `bg-base-100 text-base-content`.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/quarantine.js:983` — Quarantine, Access groups (`access-groups.js:2677`), Upload approvals (`upload-approvals.js:747`) — Because of the same `.btn` colour override (index.html:1506), `btn-outline btn-error` buttons render with white text and a white border (computed `rgba(255,255,255,.85)`). "Delete document", "Delete group" and "Reject upload" therefore look identical to neutral "Refresh" buttons, and the destructive cue is lost (`quarantine-populated-en-US-360.png`, `approvals-…-360.png`). Fix: the same CSS exclusion as the first finding, so outline error buttons keep `--er` for text and border.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/rag-ui.js:381` — Access groups (`access-groups.js:1815`) — The shared tablist's `tabs tabs-bordered flex flex-wrap` is overridden by DaisyUI's grid. At 360 the Access-groups tabs break into a ragged grid: "Connector mapping, not mapped: 1" takes a full centred row and "Enforcement" is orphaned below (`access-populated-en-US-360.png`). Security events and Quarantine each patch this locally with `!flex` + `whitespace-nowrap`; Access groups does not. Fix: move `!flex`, `whitespace-nowrap`, `min-h-8` and `py-2` into `ragUiSubTabs` once, and drop the per-panel patches.
- **MEDIUM** [WIG] `scripts/config-ui/rag-panels/rag-fetch.js:16` — Shared (every panel using `authMessage` / `error.signIn`) — 401 and 403 produce the same "Admin sign-in required. Sign in to the main myRAG app…" message. `ragUiMapError` (`rag-ui.js:323`) also treats any 403 whose error is not literally `Forbidden` as sign-in. A signed-in non-admin, or an admin outside the workspace, is told to sign in, which they already did (rendered with a 403 `forbidden` reply on Security events, Upload approvals, Quarantine and Source sync). Fix: give 403 its own sentence ("Your account is not an admin of this workspace…"), and match the error code case-insensitively.
- **MEDIUM** [WIG] `scripts/config-ui/rag-panels/rag-fetch.js:22` — Upload approvals, Quarantine, Access groups — A 500 on load shows only "Request failed (500).", with no next step. Access groups shows it twice: in the alert and again in the status line (`access-error-en-US-1024.png`). Other panels already say "could not be loaded. Check that the main app is running, then select Reload panel." Fix: pass the panel's `unavailable` sentence for 5xx in `ragUiMapError`, and do not repeat the alert text in the status region.
- **MEDIUM** [WIG] `scripts/config-ui/index.html:1724` — Shared (all panels; jump links such as `openSecurityEvents`, `security-events.js:638`) — Below 640px a fixed two-row mobile header (96px, `.main-content-wrapper` padding) covers the top of the viewport. The panels carry only `scroll-mt-4` (16px, e.g. index.html:9916), so `scrollIntoView({block:'start'})` and focus on a panel title land under the header. The overlap is visible in every 360 capture. Fix: on the admin panel sections, use `scroll-mt-28 sm:scroll-mt-4` (or a `--header-h` variable with `scroll-padding-top` on `html`).
- **LOW** [6P] `scripts/config-ui/rag-panels/access-groups.js:2466` — Access groups — "New group" stays enabled when the groups list failed to load (404/500), which invites a create that will fail. Fix: disable it while the list is in an error or off state.
- **LOW** [WIG] `scripts/config-ui/rag-panels/injection-defense.js:120` — Prompt-injection defense card — On failure the card shows the raw server `error` code in a lower-case sentence ("Detector summary unavailable: request failed (500)" or "…: internal_error"), with no next step. Fix: show a fixed sentence such as "The detector summary could not be loaded. Check that the Config UI server is running, then reload the page.", with the code in `<code translate="no">` only when it is unknown.
- **LOW** [6P] `scripts/config-ui/rag-panels/injection-defense.js:163` — Prompt-injection defense card — Only the pointer line is localized (from `navigator.language`). The heading, the rows and the Prompt Guard note stay English, so zh/it users see a mixed-language card. Fix: either keep the pointer English like the rest of the card, or localize the row labels and the note through the same table.
- **LOW** [6P] `scripts/config-ui/rag-panels/injection-defense.js:63` — Prompt-injection defense card — The summary lists Prompt Guard and Lakera model ids, revisions and thresholds, but does not say whether either detector is switched on. Both are declined in this deployment (OD-2/OD-3), so the card reads as if they were active. The note at line 8 also lacks a final period. Fix: add a "State: off / on" row per detector from the env values, and end the note with a period.
- **LOW** [WIG] `scripts/config-ui/index.html:6500` — Prompt-injection defense card — `aria-live="polite"` sits on the whole summary container, so the full nine-row definition list is announced on load. The error line (`injection-defense.js:104`) also adds a nested `role="status"`, which can produce a double announcement. Fix: move the live region to a single status line and leave the `dl` static.
- **LOW** [WIG] `scripts/config-ui/index.html:9882` — Quarantine — The host markup is the old shape. The `h3` has no id, the section has no `aria-labelledby` and no `min-w-0 scroll-mt-4`, and a static English "Refresh" button is removed by JS at mount (`quarantine.js:702`). Every sibling panel declares this in markup. Fix: align the host with the other sections (`aria-labelledby="rag-quarantine-title"`, title id, `tabindex="-1"` and focus classes), and drop the throwaway button.
- **LOW** [WIG] `scripts/config-ui/rag-panels/source-sync.js:503` — Source sync — When Dismiss fails with a 5xx, the result is the generic sentence plus the raw code ("Request failed (500). internal_error"), without a next step. Fix: add a `dismiss.failed` sentence like `remove.failed`, and keep raw codes for truly unknown 4xx only.
- **LOW** [6P] `scripts/config-ui/index.html:10195` — Red-team runs — The title lacks `text-balance`, and the status region (index.html:10199) lacks `tabindex="-1"`. Sibling panels have both, and focus-after-action relies on the latter. Fix: match the sibling host markup.

### Counts (blocker/high/medium/low, and [6P] vs [WIG])
blocker 0 / high 3 / medium 7 / low 8 (total 18); [6P] 9, [WIG] 7, [6P+WIG] 2

## Group B-language-query

### Panels covered (name -> file, host id in index.html, UI-SPEC used or none)
- Terminology -> `scripts/config-ui/rag-panels/terminology.js`, `#rag-administration-terminology` (index.html:10036), UI-SPEC 04.1.1
- Glossary -> `scripts/config-ui/rag-panels/glossary.js`, Glossary sub-tab of Terminology plus the `#RAG_TRANSLATION_GLOSSARY` switch in `#query-layer-card` (index.html:6811, 6898), UI-SPEC 06.2
- Languages -> `scripts/config-ui/rag-panels/languages.js`, `#rag-administration-languages` (index.html:9185) and `#rag-language-banner` (index.html:2104), UI-SPEC 03.2
- Translation targets -> `scripts/config-ui/rag-panels/translation-targets.js`, `#rag-administration-translation` (index.html:9954), UI-SPEC 03.2
- Scope tags (Document tags) -> `scripts/config-ui/rag-panels/scope-tags.js`, `#rag-administration-scopes` (index.html:9928), UI-SPEC 03.2
- Scope gate -> `scripts/config-ui/rag-panels/scope-gate.js`, `#rag-administration-scope-gate` (index.html:10111), UI-SPEC 06.2
- Identifier patterns -> `scripts/config-ui/rag-panels/identifier-patterns.js`, `#rag-administration-identifiers` (index.html:10090), UI-SPEC 04.2
- Versions and effective dates -> `scripts/config-ui/rag-panels/versions-dates.js`, `#rag-administration-versions` (index.html:9941), UI-SPEC 03.2

### Rendering (code-only or what was rendered)
I rendered the real `scripts/config-ui/index.html` with `python3 -m http.server` in Playwright Chromium, en-US, dark theme, at 360px and 1024px. Every `**/api/**` request was mocked with synthetic data shaped like the fixtures in `tests/ui/config-*-panel.test.ts` and `tests/ui/helpers/*-harness.ts`.

What I captured:
- **Panels populated:** a screenshot of each of the 7 hosted panels at both widths. The Glossary sub-tab was not opened separately.
- **Dialogs, driven by keyboard focus and a click:** Terminology Delete, Retire tag, Delete pattern, Confirm replacement and Delete example. For each I recorded the opener's focus outline and which element had focus once the dialog opened.
- **Form:** the Terminology New entry form.
- **Programmatic checks:** horizontal overflow, scroll regions, controls under 24px, unlabelled controls and a text-contrast sweep. The sweep converts colours through a canvas and blends alpha against the nearest opaque background.

Screenshots are in session scratchpad `shots-B-language-query/` (not committed).

Limits:
- zh and it locales were not rendered.
- Empty, error and 401 states were not rendered; I reviewed them from the code only.
- The env mock did not match `/api/config`, so the switch checkboxes and selects show their unset values. I am not reporting that as a defect.

### Pillar scores
| Pillar | Score/4 | Justification |
|---|---|---|
| Copywriting | 3 | Specific verb-noun CTAs ("Keep pattern", "Keep both documents", "Retire tag"), "…" used consistently; minor: regex placeholder ends in "…" that reads as part of the pattern |
| Visuals | 3 | Clear card/heading hierarchy at 1024; at 360 the row actions and state columns of Scope tags and Identifier patterns sit in horizontal scroll (spec-allowed but the key controls are hidden/clipped) |
| Color | 2 | "Open retrieval switches" link renders at about 2.0:1 on `alert-info`. Table headers are about 3.5:1 at 12px in every panel, below the 4.5:1 floor that 03.2-UI-SPEC sets |
| Typography | 3 | Few sizes and weights, `tabular-nums` on counts; mono ids use `break-all`, which splits short values ("regi/on-1") and CLI flags ("--te/nant") |
| Spacing | 3 | Consistent card-body/gap scale; disclosure summaries 20px tall and the Languages checkbox/radio targets 20x20 at 360 |
| Experience Design | 3 | Every destructive action is confirmed, focus lands on the safe button and returns to the opener, and status lines use aria-live. Scope tags, Scope gate, Versions and dates, Languages and Translation targets have no unsaved-change guard, while Terminology, Glossary and Identifier patterns have one |

### Findings
- **HIGH** [6P+WIG] `scripts/config-ui/rag-panels/identifier-patterns.js:1003` — Identifier patterns — The "Open retrieval switches" `btn btn-link` is placed inside `alert alert-info` (line 1006). It renders primary-coloured text on the cyan info background at about 2.0:1 (measured at 360 and 1024; see `identifiers-360.png`). This fails the 3:1 minimum for an action. Fix: give the link `text-info-content underline`, or place it outside the alert as a `btn btn-sm`.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/scope-tags.js:1198` — Scope tags — At 360 the Vocabulary table region scrolls (396/231px). The Edit and Retire actions are fully off-screen and the State badge is cut ("In…", "Re…"; `scopes-360.png`). The spec allows table scrolling, but these are the row's only controls. Fix: below `md`, stack State and the actions under the Label cell (as the aliases already are, line 1193), or hide Value on mobile.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/identifier-patterns.js:1239` — Identifier patterns — `whitespace-nowrap` on the actions wrapper pushes Edit, Disable and Delete past the scroll edge at 360 (they show as "Edi", "Disal", "Dele"). It also squeezes the Name column to one word per line (`identifiers-360.png`, region 327/231px). Fix: drop `whitespace-nowrap` under `md`, or move the actions to a row below the name on phones.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/terminology.js:1416` — Terminology — At 360 the entries table shows only Term and Actions. Variants, Kind, Language, Mode and Status, including the Disabled state, need a horizontal scroll (699/231px), so an admin cannot see that an entry is disabled. Fix: show a Status badge under the term below `md`.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/scope-gate.js:1309` — Scope gate — At 360 the Thresholds table (595/231px) clips the Status column, the "In use"/uncalibrated state. Only the profile and mode are visible, and the profile id breaks mid-token ("profile-beta-1 / 024"). Fix: stack the status badge under the profile cell on phones, as the "In use" badge already is.
- **MEDIUM** [WIG] `scripts/config-ui/rag-panels/scope-tags.js:1182` — Scope tags (and Versions and dates `versions-dates.js:1582`, Scope gate `scope-gate.js:831`, Languages `languages.js:664`, Translation targets `translation-targets.js:580`) — These panels have no `beforeunload` guard for pending edits: an inline tag edit, an effective-date edit, a typed example, or an unsaved language or target selection. Terminology (`terminology.js:1156`), Glossary (`glossary.js:488`) and Identifier patterns (`identifier-patterns.js:1394`) do guard. Fix: reuse the same dirty-state `beforeunload` pattern.
- **LOW** [6P] `scripts/config-ui/rag-panels/terminology.js:1454` — Terminology — Delete is `btn btn-ghost`, while the same action in Glossary (`glossary.js:791`) and Identifier patterns (`identifier-patterns.js:1220`) is error-toned. The destructive-action styling is inconsistent within the same tab group. Fix: use `btn-outline btn-error`, as Glossary does.
- **LOW** [6P] `scripts/config-ui/rag-panels/terminology.js:1118` — Terminology — The five sub-tabs scroll inside their own strip at 360. "Import" is cut and "Preview" and "Candidates" are hidden, with no visual hint that more tabs exist (`terminology-360.png`). Fix: add an edge fade or allow two rows (`flex-wrap`), as Versions and dates does.
- **LOW** [6P] `scripts/config-ui/rag-panels/scope-tags.js:1163` — Scope tags — The value cell's mono `break-all` splits short values mid-word at 360 ("regi / on-1", "dept / -1"). Fix: use `break-words [overflow-wrap:anywhere]` so it breaks only when needed.
- **LOW** [6P] `scripts/config-ui/rag-panels/translation-targets.js:753` — Translation targets — The CLI command `<code>` uses `break-all` and splits flags ("--te / nant s:default"), which is hard to read before copying. Fix: use `whitespace-pre-wrap [overflow-wrap:anywhere]`, or a horizontally scrolling `pre`.
- **LOW** [WIG] `scripts/config-ui/rag-panels/identifier-patterns.js:109` — Identifier patterns — The pattern placeholder `[A-Z]{2}-\d{4}…` appends the WIG ellipsis to a regex example, so it reads as part of the pattern. Fix: drop the ellipsis for code-like placeholders, or write "e.g. [A-Z]{2}-\d{4}".
- **LOW** [WIG] `scripts/config-ui/rag-panels/versions-dates.js:1209` — Versions and dates (also Scope gate `scope-gate.js:1129`) — The `<summary>` disclosures are 20px tall, under the 24px touch-target minimum. Fix: add `py-1` or `min-h-6`.
- **LOW** [WIG] `scripts/config-ui/rag-panels/languages.js:708` — Languages — The Use checkbox and the Primary radio (line 714) are 20x20 inside table cells, with only an `aria-label` and no wrapping label, so the hit target is 20px. Fix: wrap each control in a `<label class="p-2">`, or add `min-w-6 min-h-6` padding on the cell control.

### Shared
- **MEDIUM** [6P+WIG] `scripts/config-ui/rag-panels/scope-gate.js:1179` (the same pattern is at `terminology.js:1416`, `identifier-patterns.js:1191`, `scope-tags.js:1144`, `versions-dates.js:1218`, plus the Languages and Translation targets tables) — In all 7 panels, DaisyUI `table` `th` text renders at about 3.5:1 (3.46 to 3.56 measured) at 12px. This is below the 4.5:1 floor in 03.2-UI-SPEC line 123. Fix: add `text-base-content/80` (or a shared `th` rule in index.html CSS) for RAG admin tables.
- No other shared defect found. `rag-ui.js` `ragUiConfirmDialog` (rag-ui.js:437) puts initial focus on Keep, returns focus to the opener, and blocks Escape while the action runs. In every dialog tested the focus outline was a visible 3px solid ring.

### Counts
blocker 0 / high 1 / medium 6 / low 7 (total 14); [6P] 8, [WIG] 4, [6P+WIG] 2

## Group C-eval-ops

### Panels covered (name -> file, host id in index.html, UI-SPEC used or none)
- Rollouts -> `scripts/config-ui/rag-panels/rollouts.js`, `#rag-administration-rollouts` (index.html:10203), UI-SPEC `07-UI-SPEC.md` (6.4, 7.4, 12.4; 360px rule l.1007-1008)
- Monitoring -> `monitor.js`, `#rag-administration-monitor` (index.html:10151) + settings group in `#rag-phase053-settings` (index.html:9749), UI-SPEC `05.3-UI-SPEC.md`
- Gates (attention banner, shared gate helpers) -> `gates-ui.js`, `#rag-attention-banner` (index.html:2103), UI-SPEC `05.3-UI-SPEC.md`
- Judge calibration -> `judge-calibration.js`, `#rag-administration-judge` (index.html:10131), UI-SPEC `05.3-UI-SPEC.md` (l.1124 responsive rules)
- Refusal calibration -> `refusal-calibration.js`, `#rag-administration-refusal` (index.html:10101), UI-SPEC `04-UI-SPEC.md` / `05.3-UI-SPEC.md` (360px rule)
- Review labelling (Review queue) -> `review-labelling.js`, `#rag-administration-review` (index.html:10162), UI-SPEC `05.1.1-UI-SPEC.md`
- Review admin / domain experts (Feedback loop) -> `review-admin.js`, `#rag-administration-feedback-loop` (index.html:10172), UI-SPEC `05.1.1-UI-SPEC.md`
- Question sources -> `question-sources.js`, `#rag-administration-question-sources` (index.html:10182), UI-SPEC `05.3-UI-SPEC.md`
- Setting checks / config gate -> `setting-check.js`, `#rag-administration-setting-checks` (index.html:10141) + gate group in `#rag-phase053-settings` (index.html:9750), UI-SPEC `05.3-UI-SPEC.md`

### Rendering (code-only or what was rendered)
Rendered. `scripts/config-ui/index.html` served with `python3 -m http.server` (127.0.0.1:8797), Playwright Chromium, CDN CSS/JS served from local copies, every `**/api/**` mocked with synthetic fixtures modelled on `tests/ui/*-panel.test.ts` (synthetic UUIDs, `o:`/`s:default` keys, masked e-mails). The page renders in its dark theme.
- Matrix: en-US at 360 and 1024 (data state), zh-CN at 360 (data), en-US 1024 with every API answering 404 (off) and 500 (error).
- Programmatic checks per panel: element overflow, controls past the viewport, targets under 24px, unlabeled controls, contrast (alpha/opacity-composited, 4.5:1 / 3:1 large).
- Interactions (1024): changing panel selects, every destructive button (dialog text and initial focus), Acknowledge/Run monitor now/Run sample now (focus after action), opening a review case, setting-check Evaluation runs tab, keyboard focus ring.
- Screenshots: session scratchpad `shots-C-eval-ops/` (not committed) (`<panel>-<locale>-<state>-<width>.png`, `montage-off-1024.png`, `montage-err-1024.png`, `dlg-*.png`, `review-case-1024.png`, `qs-import-1024.png`, `setting-runs-1024.png`).
- Not rendered: the Gates attention banner with an open alert, the setting-check dialog in its real "result/reason" phase (only reached through a mock artefact), it-IT.
- Fixture caveats (not reported as defects): the refusal mock used `score_kind` instead of the API's `score_semantics`, and the judge mock omitted `min_labels`/`max_age_days`, so "Score type: No reranker" and the blank floors sentence in those screenshots are mock artefacts.

### Pillar scores (table: pillar | score/4 | one-line justification) for this group as a whole
| Pillar | Score | Justification |
|---|---|---|
| Copywriting | 3/4 | The copy is specific and the dialog wording matches the spec ("Keep alert open" / "Resolve alert"). But a 404 or 500 still shows the bare "Request failed (404)." in Judge, Refusal, Review queue and Feedback loop, and one sentence reads "Alerts is unavailable". |
| Visuals | 2/4 | At 360px the Refusal thresholds table and the Judge table push their anchor columns (Status, Threshold, Kappa) off-screen, the matrix caption is clipped, and the Feedback loop expert block disappears on any load error. |
| Color | 2/4 | Table headers measure 3.56:1 in every panel (spec floor 4.5:1). The Rollouts "Reload panel" outline button on `alert-error` measures 2.6:1. |
| Typography | 3/4 | Tabular numerals, mono ids and a consistent text-xs/sm/base scale are used. Model ids break mid-token ("model / -a"), and env-name chips break mid-word at 1024px. |
| Spacing | 3/4 | The scale is respected and actions are 48px below 768px. Several `<summary>` toggles are 16–20px tall, scroll margins differ between sibling cards, and there is a dead gap above the thresholds table. |
| Experience Design | 2/4 | Every destructive action has a confirm dialog with focus on the safe button. But panel inputs leak into the page-wide config auto-save, carrying PII and labelling text. Focus is lost after Run monitor now, Acknowledge and Run sample now, and the error states differ from panel to panel. |

### Findings (one bullet per finding: "- **SEVERITY** [6P|WIG] `path:line` — panel — defect. Fix: ...", sorted blocker, high, medium, low)
- **BLOCKER** [6P+WIG] `scripts/config-ui/rag-panels/question-sources.js:996` — Question sources (also Review queue `review-labelling.js:2593` expected-answer textarea and `:2225` document search, Feedback loop `review-admin.js:915` workspace key and `:1083` user-ID field) — These panel inputs carry ids, and their `change` events bubble to the page-wide auto-save at `index.html:11781`. That handler calls `updateConfig(<element id>, value)` and, one second later, `saveConfig()`. A pilot user's e-mail, an expert's expected answer, a document search term or a user id therefore ends up in `configManager.config`. It is POSTed in full to `/api/config/rag-gate/check` and `/api/config`, and stays in `this.config` for every later save. The server drops keys whose names are not valid env names, but personal and labelling text still crosses the config and gate endpoints, against the "names and hashes only" rule. Observed for selects in this panel group; text inputs fire the same `change` on blur. Fix: stop `change` propagation on each panel's content host, as `rollouts.js:602-604` and `scope-gate.js:794` already do. Better still, make the global handler ignore any target inside `[id^="rag-administration-"]` or `dialog`.
- **HIGH** [6P] `scripts/config-ui/rag-panels/review-labelling.js:1430` — Review queue (also Feedback loop `review-admin.js:895`, `:1254`, Monitor `monitor.js:1765`) — Changing the queue's Status/Reason filter or the Feedback loop log-level select triggers a full config save (`POST /api/config/rag-gate/check` and `POST /api/config` observed in Playwright) and the "Save All Changes" header indicator. Under `RAG_CONFIG_GATE=enforce` this runs a setting check for a non-setting. Its changed-keys list contains the element id (a mock run showed the dialog "Changed settings: 1 — workspace-selector"). Fix: the same propagation stop as above. Treat the Feedback loop log level as its own PUT only, which it already is.
- **HIGH** [6P] `scripts/config-ui/rag-panels/setting-check.js:796` — Setting checks dialog — The override-reason textarea has the id `rag-setting-check-reason` and sits inside the document. On blur its `change` event reaches the global auto-save, which writes the reason text into `configManager.config` under that key. The next save then posts it as a "changed setting", and every later save posts it again. Inferred from code, using the same mechanism observed above. Fix: stop propagation on the dialog, or exclude dialog descendants in `index.html:11781`.
- **HIGH** [6P+WIG] `scripts/config-ui/rag-panels/rollouts.js:641` — Rollouts — The error-state "Reload panel" (`btn btn-outline md:btn-sm` inside `alert-error`) measures 2.6:1, below 3:1 on the only recovery action (`montage-err-1024.png`). The same pattern is at `:710`. Fix: use `btn md:btn-sm` (solid base) like `ragUiReloadButton` in `rag-ui.js:568`, or `bg-base-100 text-base-content`.
- **HIGH** [6P] `scripts/config-ui/rag-panels/refusal-calibration.js:1080` — Refusal calibration — At 360px the thresholds region is 963px wide in a 231px viewport. Only "Reranker model" and part of "Question language" are visible; Status, Threshold and both set columns are off-screen, with no cue (`refusal-en-data-360.png`). Spec 05.3 l.1124 asks for columns to hide and move under the first cell below 768px. Fix: below `md`, hide the dev/holdout columns and stack status and threshold under the model cell, as the judge table does with `max-lg:hidden`.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/review-admin.js:1006` — Feedback loop — When the experts or settings load fails (404/500/network), `loadFailed` clears the workspace host. The panel then shows only a red status line, "Request failed (500).", at the bottom, with no alert and no Reload control. The expert section silently disappears while Run mining now and Purge stay enabled (`montage-off-1024.png`, `montage-err-1024.png`). Fix: render the shared `ragUiUnavailableAlert` with Reload in the workspace host.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/gates-ui.js:294` — Judge calibration (`judge-calibration.js:453`), Refusal calibration (`refusal-calibration.js:401`, `:677`), Review queue (`review-labelling.js:887`) — A 404, or a 500 without a known code, shows "Request failed (404)." in an error alert with no next step. Judge does not pass `switchedOn`, so a missing route never gets the "switched off / restart the app" text; Refusal maps only 503 to its unavailable sentence. Fix: map 404 to the switched-off sentence and 500 to the view's unavailable sentence in all four panels.
- **MEDIUM** [6P+WIG] `scripts/config-ui/rag-panels/monitor.js:2079` — Monitoring (also Acknowledge `monitor.js:2009-2025`, Question sources Run sample now `question-sources.js:951`) — After Run monitor now, Acknowledge alert or Run sample now, focus lands on `<body>` (observed): the focused button is disabled during the request and focus is not restored. Acknowledge is meant to move focus to the new Resolve button but did not in the render. Fix: after the request, re-focus `this.runButton` or the new entry's Resolve button, checked against the trimmed text or a data attribute rather than exact `textContent`.
- **MEDIUM** [WIG] `scripts/config-ui/index.html:10101` — Refusal calibration, Review queue (`:10162`), Feedback loop (`:10172`), Question sources (`:10182`), Rollouts (`:10203`) — These cards use `scroll-mt-4`, while Judge, Setting checks and Monitoring (`:10131`, `:10141`, `:10151`) use `scroll-mt-24`. When focus or scroll moves to these titles, the sticky "myRAG Configuration / Save All Changes" header covers them (`review-case-1024.png`: "Review queue" title hidden under the header). Fix: use `scroll-mt-24` on all cards.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/judge-calibration.js:536` — Judge calibration — At 1024px the table is 1163px wide in an 862px region, so "Length bias", "Same answer, reworded" and "Checked" sit behind a horizontal scroll with no visible affordance. At 360px the region is 618/231 and Kappa/Accuracy are off-screen (`judge-en-data-360.png`). Scrolling inside a focusable region is allowed by spec, but the anchor numbers are lost. Fix: hide those three at `max-xl`, not `max-lg`, and move Kappa/Accuracy under Status below `md`.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/refusal-calibration.js:948` — Refusal calibration — The model matrix's `overflow-x-auto` wrapper has no `tabindex`, `role="region"` or focus ring, unlike every other table region, so keyboard users cannot scroll it. Its visible `<caption>` is clipped at 360px ("Reranker model by use and question lan"). Fix: give it the same focusable region wrapper and move the caption out of the scroll area.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/rollouts.js:1183` — Rollouts — At 360px the Recent rollouts table is 366/231: the State and Ended columns are off-screen and the candidate id wraps letter by letter (`rollouts-en-data-360.png`). Spec 07 l.1007 stacks rows below 768px. Fix: below `md`, show What and State, and move Candidate and Ended under What as 12px lines.
- **LOW** [6P] `scripts/config-ui/rag-panels/gates-ui.js:61` — Monitoring — `'{view} is unavailable right now'` with view "Alerts" reads "Alerts is unavailable right now" (`montage-err-1024.png`). Fix: use "The {view} view is unavailable…", or per-view sentences.
- **LOW** [6P] `scripts/config-ui/rag-panels/refusal-calibration.js:633` — Refusal calibration — Any `score_semantics` value other than `calibrated`/`relative`, or a missing one, renders "Score type: No reranker" even when the summary says "Reranker: Cohere". Fix: fall back to an "Unknown" label when a provider is set.
- **LOW** [6P] `scripts/config-ui/rag-panels/refusal-calibration.js:940` — Refusal calibration — Model ids use `break-all` in narrow cells and split mid-token ("model / -a", "m / l"). Fix: `break-words` with `min-w-24` on the model cells.
- **LOW** [6P] `scripts/config-ui/rag-panels/rollouts.js:660` — Rollouts — The switched-off alert's `RAG_ROLLOUTS` chip breaks as "RAG_ROLLOUT / S" even at 1024px (`crop-rollouts-off.png`). Fix: `break-words` or `whitespace-nowrap` for env-name chips shorter than about 30 characters.
- **LOW** [WIG] `scripts/config-ui/rag-panels/judge-calibration.js:536` — Judge calibration, Refusal calibration, Setting checks, Monitoring — The `<summary>` disclosures ("Show all measures" 168x16, "What the statuses mean" 20px, "Show all checks" 20px, "Show evidence" 118x20) are under the 24px minimum target. Fix: `py-1 min-h-6` or `inline-flex items-center min-h-8` on the summaries.
- **LOW** [6P] `scripts/config-ui/rag-panels/gates-ui.js:760` — Monitoring, Question sources, Judge, Refusal, Setting checks — Every load error is shown twice: once in the alert and again as a red status line under the panel (`montage-err-1024.png`). Fix: keep the status line for screen readers (`sr-only`) when an alert already shows the message.
- **LOW** [WIG] `scripts/config-ui/rag-panels/review-labelling.js:149` — Review queue — The search placeholder "For example, a term from the question…" is truncated in its 260px field at 1024px ("For example, a term from the que"). Fix: a shorter placeholder ("A term from the question…") or a full-width field.
- **LOW** [6P] `scripts/config-ui/rag-panels/monitor.js:1765` — Monitoring — On a list error the toolbar keeps a workspace select with no value showing (empty select next to "Workspace"). Fix: hide the toolbar, or keep "All workspaces" selected, while the list is unavailable.

### Shared
- `scripts/config-ui/index.html:11781` — The document-level `change` auto-save treats any element with an id as a config key; this is the root cause of the BLOCKER and the two `change`-propagation HIGH findings. Restrict it to controls with an env-style id (`/^[A-Z][A-Z0-9_]*$/`) or an explicit `data-config-key`, and skip `dialog` and `[id^="rag-administration-"]` descendants.
- DaisyUI `table th` text renders at 3.56:1 in the dark theme across all nine panels (Language, Status, Kappa and other headers), below the 4.5:1 floor of 05.3-UI-SPEC l.139 and 07-UI-SPEC l.156. Fix once in the shared CSS in `index.html`: `.table :where(thead, tfoot) { color: oklch(var(--bc) / 0.8); }`.
- `rag-ui.js:568` `ragUiReloadButton` (solid `btn btn-sm`) is the correct pattern; Rollouts duplicates it with an outline variant (finding above).
- Destructive actions pass: Purge expired data, Run mining, Revoke access, Resolve alert, Roll back, Promote, Exclude workspace and Remove pilot user each open a dialog with focus on the safe button (observed).

### Counts (blocker/high/medium/low, and [6P] vs [WIG])
blocker 1 / high 4 / medium 7 / low 8 — [6P] 14, [WIG] 3, [6P+WIG] 3 (total 20)

## Group D-pipeline-shared

### Panels covered (name -> file, host id in index.html, UI-SPEC used or none)
- Chunking profiles -> `rag-panels/chunking-profiles.js` + `chunking-validate.js`, host `#rag-administration-chunking` (index.html:10077), UI-SPEC 04-UI-SPEC.md
- Embedding profiles -> `rag-panels/embedding-profiles.js`, host `#rag-administration-profiles` (index.html:10048), UI-SPEC 03.2-UI-SPEC.md (12.7/12.9; static copy English-only per 03.1.1 U-05)
- Embedding bindings -> `rag-panels/embedding-bindings.js`, host `#rag-administration-bindings` (index.html:10060), UI-SPEC 03.1.1-UI-SPEC.md
- Doc types -> `rag-panels/doc-types.js`, host `#rag-administration-doc-types` (index.html:9196), UI-SPEC none specific (03.1-36 mentions it)
- Ingestion -> `rag-panels/ingestion.js`, host `#rag-administration-ingestion` (index.html:9209), UI-SPEC 03.1-36-UI-SPEC.md
- Ingest impact dialog / Ingestion changes -> `rag-panels/ingest-impact.js`, host `#rag-administration-ingest-impact`, UI-SPEC 03.2-UI-SPEC.md
- RAG pipeline settings -> `rag-panels/rag-pipeline.js`, host `#rag-pipeline-settings` (index.html:6484), UI-SPEC 07-UI-SPEC.md
- Retrieval tuning switches -> `rag-panels/retrieval-tuning-switches.js`, host `#rag-tuning-switches` (index.html:6698) + `#rag-phase4-switches` (6513), UI-SPEC 04.2-UI-SPEC.md
- Query layer incl. Semantic cache card -> `rag-panels/query-layer.js`, host `#query-layer-card` (index.html:6811-7029), UI-SPEC none (06.2 covers the additions only)
- Query additions -> `rag-panels/query-additions.js`, hosts inside `#query-layer-card` (6831-6957), UI-SPEC 06.2-UI-SPEC.md
- Answer rules -> `rag-panels/answer-rules.js`, host `#rag-answer-rules` (index.html:7250), UI-SPEC 05.2-UI-SPEC.md
- Shared: `rag-ui.js`, `panel-status.js`, `rag-fetch.js`, index.html shell (header, desktop sidebar 2014-2041, mobile drawer 10905-10941, tab switching 12115-12285, shared CSS 170-1530, RAG administration grid 9178+)

### Rendering (code-only or what was rendered)
Partially rendered. `scripts/config-ui/index.html` served with `python3 -m http.server`, every `**/api/**` mocked with synthetic bodies (2 ingest jobs, 2 embedding profiles, empty doc-type defaults), Playwright Chromium, dark theme (default), widths 360 and 1024. Rendered and checked: RAG administration via deep link `#rag-administration` (which panels load), RAG administration via menu click (Ingestion, Embedding profiles, Doc types element screenshots), page-level horizontal overflow and per-section min-content width at 360, keyboard Tab order from page load, computed colours of `btn-error`, `btn-outline btn-error`, `btn-outline btn-warning` in the dark theme. Screenshots: session scratchpad `shots-D-pipeline-shared/` (not committed) (radmin-hash-*.png, ingestion-*.png, profiles-*.png, doctypes-*.png). Not rendered (code-only): RAG Modes tab panels (RAG pipeline settings, Retrieval tuning, Query layer, Query additions, Answer rules), Chunking profiles, Embedding bindings, Ingestion changes, all dialogs, zh/it locales, light theme.

### Pillar scores (table: pillar | score/4 | one-line justification)
| Pillar | Score | Justification |
|---|---|---|
| Copywriting | 2/4 | Ingestion renders raw i18n keys (`action.delete`, `jobs.loaded`) on a destructive button and the list status; Doc types labels are snake_case ids; raw refusal codes in Embedding profiles |
| Visuals | 2/4 | Ingestion forces the whole RAG administration page to 393px at 360 (horizontal page scroll) and long file names overlap the next row; 30 stacked sections with no in-page navigation |
| Color | 2/4 | Shared dark-theme rule paints every non-primary button white: the Delete job confirm is ~2.4:1 white on light red, outline error/warning buttons lose their tone |
| Typography | 3/4 | Consistent 4-size scale, tabular-nums on counts, `translate="no"` on codes; minor: duplicated BGE-M3 heading, ISO date slice |
| Spacing | 3/4 | Spacing scale respected inside panels; sticky mobile header (~140px) covers scroll targets that use `scroll-mt-4` |
| Experience Design | 2/4 | Sidebar tabs not keyboard reachable; panels stay empty after reload on `#rag-administration`; Tier bounds tab and job detail not implemented; deployment-wide embedding activation without confirmation |

### Findings
- **BLOCKER** [WIG] `scripts/config-ui/index.html:2018` — Shared shell / navigation — every sidebar and drawer tab is `<a class="menu-item" data-tab=…>` without `href`, `tabindex` or `role`, so Tab skips them (rendered: 15 Tab presses from load never reach a menu item) and Enter cannot activate them; keyboard users cannot open RAG administration or the RAG Modes tab at all (same at drawer list `index.html:10921`). Fix: render them as `<button type="button">` (or `<a href="#tab-id">` and let `hashchange` drive `activateTab`), add `aria-current="page"` on the active item.
- **HIGH** [6P+WIG] `scripts/config-ui/index.html:1506` — Shared CSS / Ingestion delete, Query-layer clear — `[data-theme="dark"] .btn:not(.btn-primary):not(.btn-secondary):not(.btn-accent) { color: rgba(255,255,255,.85) }` also hits `btn-error`/`btn-warning`/`btn-outline btn-*`: measured `btn btn-error` = white .85 on oklch(0.7176 0.221 22.18) ≈ 2.4:1, so the "Delete job" confirm (`ingestion.js:1218`) fails 3:1; `btn-outline btn-error` (`ingestion.js:1124`) and `btn-outline btn-warning` (`index.html:7023`) render white text and white border, losing the destructive/caution tone (and on hover the filled amber/red gets white text). Fix: add `:not(.btn-error):not(.btn-warning):not(.btn-success):not(.btn-info):not(.btn-outline)` to the rule or scope it to `.btn-ghost`/plain `.btn`.
- **HIGH** [6P] `scripts/config-ui/rag-panels/ingestion.js:1125` — Ingestion — the job row Delete button text is `ingestionLabel('action.delete')`, a key that exists in no table, so the destructive button reads "action.delete" in every locale (rendered at 360 and 1024); the same holds for the list status `jobs.loaded` (`ingestion.js:1135`) and the success line `action.deleted` (`ingestion.js:1253`). Fix: add `action.delete` ("Delete job"), `action.deleted` and `jobs.loaded` ("Jobs: {count}") to `INGESTION_LABELS` en/zh/it and extend the label test to cover every key the panel calls.
- **HIGH** [6P+WIG] `scripts/config-ui/index.html:9209` — Ingestion — the section lacks `min-w-0` (unlike its siblings), so the jobs table's min-content (329px) sets the grid track: at 360 every RAG administration section is 393px wide and the document scrolls horizontally (scrollWidth 429 vs viewport 360). Fix: add `min-w-0` to `#rag-administration-ingestion`, `#rag-administration-doc-types` (9196) and `#rag-administration-profiles` (10048), and let the filename cell wrap (`break-all`).
- **HIGH** [6P] `scripts/config-ui/rag-panels/ingestion.js:1093` — Ingestion — the filename is a `btn btn-xs` (fixed 24px height); a long name wraps and spills over the next row at 360 ("final-version.pdf" overlaps "b.pdf" in ingestion-360.png). Fix: plain text cell with `break-all` (or `h-auto min-h-6 text-left whitespace-normal` if it stays a button).
- **HIGH** [6P] `scripts/config-ui/index.html:9256` — Ingestion — the "Tier bounds" tab shows only its note: `data-ingestion-tiers-table` is never filled (no render code; `buildTierPutBody` is exported but unused), so the 03.1-36 tier bounds view/edit cannot be completed; likewise the job detail disclosure (spec 6.5) has no code and the filename button (`ingestion.js:1091`) has no click handler. Fix: implement the tier table and the inline job detail per 03.1-36 §6.5, or hide the tab and render the filename as text until they exist.
- **HIGH** [6P] `scripts/config-ui/rag-panels/embedding-profiles.js:271` — Embedding profiles — "Activate" switches the deployment-wide active embedding profile (changes retrieval for every workspace) on one click: no confirmation, no busy state, no success line, enabled even when the row says "No evidence", and every button is labelled just "Activate" with no profile name for screen readers. Fix: use `ragUiConfirmDialog` (safe default focus) naming the profile, `ragUiButtonBusy`, an `aria-label` "Activate {id}", and a completion status with `{ toast: true }`.
- **HIGH** [6P] `scripts/config-ui/rag-panels/doc-types.js:246` — Doc types, Embedding profiles, Embedding bindings, Ingestion, Chunking — panels initialise only on a click of the RAG administration menu item (`embedding-profiles.js:360`, `embedding-bindings.js:1057`); the DOMContentLoaded "tab already active" checks in `ingestion.js:1301` and `chunking-profiles.js:2764` run before the hash restore (`index.html:12263`). Rendered: loading `#rag-administration` (which `activateTab` writes on every tab switch, so every reload lands here) leaves Doc types, Embedding profiles and the Ingestion jobs empty with no loading text and no request sent. Fix: initialise these panels from `activateTab` (or a `tabchange` event) for both click and hash paths.
- **HIGH** [WIG] `scripts/config-ui/index.html:10921` — Shared shell / drawer — the drawer menu (the only navigation below 1280px, where the desktop sidebar is hidden) omits Image RAG Uploads, Connectors and Web Scraper and lists the remaining tabs in a different order than the sidebar (2018-2041). Fix: generate both lists from one array.
- **HIGH** [WIG] `scripts/config-ui/index.html:2055` — Shared shell — both hamburger buttons (`.mobile-hamburger-btn` 2055, `.desktop-hamburger-btn` 2080) are icon-only with no `aria-label` or `aria-expanded`; they are the only way to reach the navigation below 1280px. Fix: `aria-label="Open menu"`, `aria-controls="mobile-drawer"`, `aria-expanded` toggled by `mobileDrawer`.
- **MEDIUM** [WIG] `scripts/config-ui/index.html:10911` — Shared shell / drawer — the drawer close button is an icon-only SVG with no `aria-label`; the drawer moves no focus on open and returns none on close. Fix: `aria-label="Close menu"`, focus the first item on open and the hamburger on close.
- **MEDIUM** [WIG] `scripts/config-ui/index.html:9215` — Ingestion — the Jobs / Tier bounds / Settings tabs have `role="tab"` but no `aria-controls`, the panels (9221, 9254, 9258) have no `role="tabpanel"`/`aria-labelledby`, and there is no roving tabindex or Arrow/Home/End handling (`ingestion.js:1006-1022`). Fix: reuse `ragUiSubTabs` from `rag-ui.js:379`.
- **MEDIUM** [WIG] `scripts/config-ui/index.html:9233` — Ingestion — the "All kinds" filter `<select data-ingestion-kind>` has no label or `aria-label`. Fix: add `aria-label="Job kind"` (localized in `applySettingsI18n`).
- **MEDIUM** [WIG] `scripts/config-ui/rag-panels/ingestion.js:1199` — Ingestion — the Delete job dialog has no `aria-labelledby`/`aria-describedby`, does not return focus after close (the row is rebuilt, focus drops to `<body>`), and its backdrop button reads the English literal "close" (`ingestion.js:1230`). Fix: reuse `ragUiConfirmDialog` with `fallbackFocus` on the jobs status line.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/ingestion.js:1182` — Ingestion — Retry and Delete send immediately with no busy/disabled state (double click sends twice) and their visible labels repeat per row without naming the file. Fix: `ragUiButtonBusy` during the request and `aria-label` "Retry job: {file}".
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/ingestion.js:1108` — Ingestion — every status except `pending_review` is bare text, so Failed rows are indistinguishable from Ready at a glance (rendered). Fix: badge with icon + word per status tone (error for failed, warning for needs_review).
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/doc-types.js:250` — Doc types — `initDocTypesPanel` builds a new `DocTypesPanel` on every menu click and `mount` re-binds Save, Refresh and the workspace `change` listener (`doc-types.js:121-129`), so after N visits one Save click runs N concurrent PUT loops and N toasts. Fix: keep one instance (as `embedding-profiles.js:351` does) and only `load()` on later clicks.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/doc-types.js:233` — Doc types — when the load failed the form is empty, yet Save loops over zero selects and reports "Defaults saved." with a success toast; a mid-loop failure (`doc-types.js:228`) leaves earlier sources saved with no word on which. Save is never disabled while loading or saving. Fix: disable Save until a successful load, disable it during save, send one batched request or report which sources were saved.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/doc-types.js:193` — Doc types — source labels are the ids with underscores replaced ("config upload", "nango", "image upload"), lowercase and English in all locales, next to localized document type options; "Tenant default" (167) and the status lines (144, 217, 233) are English-only. Fix: a labelled table per source ("Config UI upload", "Chat upload", "Cloud connectors", "Web scraper", "Image upload") in en/zh/it.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/embedding-profiles.js:337` — Embedding profiles — "Rollback active profile" uses the native `globalThis.confirm` (English, unstyled, no busy state, no success line), and the button stays enabled when no previous profile exists. Fix: `ragUiConfirmDialog` naming the profile that becomes active; disable when there is nothing to roll back to.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/embedding-profiles.js:120` — Embedding profiles — refusals show raw codes (`activation_refused: unknown`, or the server `reason` code) as the whole sentence (330, 341). Fix: map known reasons to sentences and wrap the code in `ragUiCodeSentence`.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/rag-fetch.js:62` — Shared — `ragFetch` has no timeout and does not catch `fetch` rejections; panels that call it directly (`doc-types.js:149`, `embedding-profiles.js:222`, `:324`) leave "Loading…" forever and throw an unhandled rejection on a network failure. Fix: wrap in try/catch returning `{ ok:false, thrown:true }` and add an AbortController timeout like `ragUiFetchJson` (`rag-ui.js:256`).
- **MEDIUM** [WIG] `scripts/config-ui/index.html:9184` — Shared / RAG administration — about 30 full-height sections stacked in one grid with no in-page table of contents or jump links (RAG pipeline settings has one: `rag-pipeline.js:498`). Fix: a sticky jump list (or sub-tabs) of section titles with `scroll-margin-top`.
- **MEDIUM** [WIG] `scripts/config-ui/index.html:2051` — Shared shell — below 640px the sticky two-row header (~140px, profiles-360.png) covers headings that panels scroll to and focus (`scroll-mt-4` on sections, `ingest-impact.js:1391`, `rag-pipeline.js:500`). Fix: `scroll-margin-top` equal to the header height (e.g. `scroll-mt-40 sm:scroll-mt-24`) on the focus targets.
- **MEDIUM** [WIG] `scripts/config-ui/rag-panels/rag-pipeline.js:641` — RAG pipeline settings (and the whole env form) — edits are tracked as `dirty` but nothing warns before leaving the page with unsaved changes; only glossary, terminology, identifier patterns and review labelling register `beforeunload`. Fix: one shared `beforeunload` guard when any env control differs from the loaded config.
- **MEDIUM** [6P] `scripts/config-ui/rag-panels/query-additions.js:275` — Query additions — the Fast/Quality model selects rebuild all their options on `focus`, which can close or reset a native dropdown being opened and re-renders the `aria-live` warnings host (`query-additions.js:206`) on every focus, repeating announcements. Fix: refresh on tab open and on config load/change only, and skip `replaceChildren` when the option list is unchanged.
- **LOW** [6P] `scripts/config-ui/rag-panels/embedding-profiles.js:138` — Embedding profiles — mixed locale in one row: the summary (`active · 1536 dims · 100% complete`), "(active)" (244), "No evidence" and "Activate" are English with raw status codes, while the language and serving lines are localized. Fix: move these strings into `EMBEDDING_PROFILES_LABELS` and map status codes to words.
- **LOW** [6P] `scripts/config-ui/rag-panels/embedding-profiles.js:183` — Embedding profiles — the moved serving group gets an h4 "BGE-M3 serving" directly above a control labelled "BGE-M3 serving" (profiles-360.png). Fix: title the block "Serving" or drop the duplicated label text.
- **LOW** [6P] `scripts/config-ui/rag-panels/embedding-bindings.js:694` — Embedding bindings — Stage, Mark available and Retire run immediately without the confirm used for activate/rollback/deactivate; acceptable since reversible, but Retire removes the row from serving candidates with no undo affordance in the outcome line. Fix: add an "Undo" (Mark available) action to the Retire success line.
- **LOW** [WIG] `scripts/config-ui/rag-panels/query-layer.js:185` — Query layer / Semantic cache — "Clear cache for tenant" (irreversible) uses the English native `window.confirm`, inconsistent with the panel dialogs. Fix: `ragUiConfirmDialog` with `tone: 'error'` and a `btn-error` confirm.
- **LOW** [WIG] `scripts/config-ui/rag-panels/query-layer.js:78` — Query layer — "Fitted" shows `fitted_at.slice(0,10)` instead of `Intl.DateTimeFormat`; the calibration table (58) has no `overflow-x-auto` wrapper and its headers (62) are English literals. Fix: `Intl.DateTimeFormat` with a `<time datetime>`, wrap the table.
- **LOW** [WIG] `scripts/config-ui/rag-panels/query-layer.js:93` — Query layer — static configuration warnings are rendered with `role="alert"` inside an `aria-live` container (`index.html:7012`), so they interrupt screen readers on every page load. Fix: drop `role="alert"`; the polite region suffices.
- **LOW** [WIG] `scripts/config-ui/index.html:6979` — Semantic cache — the Redis URL reveal button is an emoji (👁️) with no `aria-pressed` state. Fix: Bootstrap icon with `aria-hidden`, toggle `aria-pressed` and the label "Show/Hide Redis URL".
- **LOW** [6P] `scripts/config-ui/index.html:7008` — Semantic cache — help sentence starts lowercase ("embed widget answers are only read…"). Fix: "Embed widget answers are only read from the cache unless this is on."
- **LOW** [WIG] `scripts/config-ui/rag-panels/query-additions.js:218` — Query additions — children of an off parent are dimmed with `opacity-60` on the whole row, pulling 12px help text below 4.5:1 while the controls stay enabled. Fix: dim only the control, keep the "parent off" note at full contrast.
- **LOW** [WIG] `scripts/config-ui/rag-panels/rag-pipeline.js:590` — RAG pipeline settings — boolean toggles have no `role="switch"` (the sync toggle at 994 has one), and text inputs show the default as placeholder (637), which reads as a stored value. Fix: add `role="switch"`; show the default in the help line ("Default: …").
- **LOW** [6P] `scripts/config-ui/rag-panels/answer-rules.js:840` — Answer rules — "Copy command" silently does nothing when `navigator.clipboard` is unavailable (Config UI served over plain http on a LAN host), and "Copied" never clears. Fix: fall back to selecting the command text and say "Select and copy the command", clear the status after a few seconds.
- **LOW** [6P] `scripts/config-ui/rag-panels/rag-ui.js:491` — Shared — in `ragUiConfirmDialog`, an `onConfirm` that throws closes the dialog as "keep" (resolve `false`) and leaves an unhandled rejection, so the caller reports nothing although the action may have run. Fix: catch, keep the dialog open with `error.outcomeUnknown`.
- **LOW** [6P] `scripts/config-ui/rag-panels/rag-fetch.js:33` — Shared — `authMessage` and the `Request failed (N)` fallback are English-only and 403 is always "sign in" (known in 04-UI-SPEC #12); panels that surface `result.message` directly (doc-types, embedding-profiles, query-layer) show them untranslated. Fix: route these panels through `ragUiMapError`.
- **LOW** [WIG] `scripts/config-ui/index.html:180` — Shared CSS — `transition: all` on `.menu-item` (180), `.btn, .input, .card, .menu-item` (1218), `.server-card` (312) and the menu hover `translateX(2px)` (197) without a `prefers-reduced-motion` override. Fix: list properties (`background-color, color, box-shadow`) and disable the transform under reduced motion.

### Counts (blocker/high/medium/low, and [6P] vs [WIG])
blocker 1 / high 9 / medium 16 / low 14 — total 40; [6P] 21, [WIG] 17, [6P+WIG] 2

