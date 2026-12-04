---
quick_id: 261204-qbl
slug: quick-batch-leftovers
branch: exec/quick-batch-leftovers
base: f414b38d (origin/main), merged origin/exec/quick-batch-config-ui-medium (train 64) before config-ui edits
source: 261203-dsp-01 REVIEW L2/L3; 261204-cum Deferred (error mappers); .planning/ui-reviews/config-ui-rag-panels/UI-REVIEW.md LOW findings (review/config-ui-panels)
status: complete
migrations: []
key-files:
  created:
    - tests/ui/config-ui-leftover-lows.test.ts
  modified:
    - README_RAG_PIPELINE.md
    - scripts/config-ui/index.html
    - scripts/config-ui/rag-panels/chunking-profiles.js
    - scripts/config-ui/rag-panels/embedding-bindings.js
    - scripts/config-ui/rag-panels/rag-pipeline.js
    - scripts/config-ui/rag-panels/rollouts.js
    - scripts/config-ui/rag-panels/ingestion.js
    - scripts/config-ui/rag-panels/injection-defense.js
    - scripts/config-ui/rag-panels/source-sync.js
    - scripts/config-ui/rag-panels/refusal-calibration.js
    - scripts/config-ui/rag-panels/query-layer.js
    - scripts/config-ui/rag-panels/access-groups.js
    - scripts/config-ui/rag-panels/monitor.js
    - scripts/config-ui/rag-panels/answer-rules.js
    - scripts/config-ui/rag-panels/identifier-patterns.js
    - scripts/config-ui/rag-panels/review-labelling.js
---

# 261204-qbl: quick-batch leftovers — SUMMARY

## Commits

| Item | Commit | What |
|---|---|---|
| 1 | bc0a90cb | docs(sidecar): public `/ready` reasons and Railway `PORT` (L2, L3) |
| — | 05a5806f | Merge of `origin/exec/quick-batch-config-ui-medium` (train 64) before any config-ui edit |
| 2 | 80480565 | RED: 403 goes through `ragUiMapError` in five panel mappers (8 failing assertions) |
| 2 | 1851e3a2 | fix: route 401/403 of the five mappers through `ragUiMapError` |
| 3 | fe88cb85 | RED: remaining UI-REVIEW LOW findings (16 failing assertions) |
| 3 | a7b6b204 | fix: remaining LOW findings without a product decision |

## Item 1 — 261203-dsp-01 L2, L3

- **L2** (`/ready` unauthenticated, discloses configuration states): README_RAG_PIPELINE.md, Sidecar → Health and readiness now lists every `/ready` reason (`sidecar secret not configured`, `sidecar_secret_invalid`, `shared_cache_not_isolated`, worker env, Docling artifacts), says the route is unauthenticated and the reasons name no value or variable, and recommends a private domain where offered. Accepted as a probe contract, no code change.
- **L3** (Railway port vs domain target port): new README bullet "Railway": `Dockerfile.railway` listens on `${PORT:-8000}`, Railway probes `$PORT`; set `PORT=8000` and generate the domain on 8000, or generate it on the port Railway detects. No code change: an image-level `ENV PORT` would be overridden by Railway's injected value, so the fix is the operator variable. Plan 261203-dsp-02 already sets `PORT=8000` (steps 6 and 8).

## Item 2 — local 401/403 mappers on `ragUiMapError`

| Panel | Before | After |
|---|---|---|
| chunking-profiles `mapChunkingError` | 401 and 403 → sign-in, panel replaced | 401 unchanged; 403 → `ragUiMapError` key `error.forbidden` / `error.workspace` (localized en/zh/it), shown as an error alert, `signIn` false |
| embedding-bindings (load, mutate, create) | `authMessage(status)` only, no workspace split | 403 text from `ragUiMapError` (not-an-admin or workspace); falls back to `authMessage` when rag-ui.js is absent |
| rag-pipeline (index-compat/targets load, provider test, sync toggle) | 401 and 403 → sign-in sentence | `ragPipelineAuthState`: 401 wins → sign-in; 403 → not-an-admin/workspace sentence in the alert, test line and announcement |
| rollouts (list, start, change) | `{ kind: 'signIn' }` for both | `authNotice`: 403 carries the `ragUiMapError` sentence, 401 the sign-in sentence |
| ingestion `mapIngestionError` | 403 "Admin access required" → sign-in | 401 → sign-in; 403 `Forbidden` (any case) → workspace; any other 403 → `ragUiMapError` `error.forbidden`; the jobs list shows it in the auth alert |

## Item 3 — UI-REVIEW LOW findings

Fixed here:
- Injection-defense card: fixed error sentence with a next step (en/zh/it), the server code only as `<code translate="no">` and never the server's message; `aria-live` removed from the whole summary (the error line keeps `role="status"`); the Prompt Guard note ends with a period.
- Source sync: a 5xx on Dismiss reads `dismiss.failed` ("The run was not dismissed. Try again.", en/zh/it) without the raw code.
- Refusal calibration: "Score type" reads Unknown (en/zh/it) when a reranker is set but the score type is missing or unknown; "No reranker" only when the provider is none. Model id cells use `break-words [overflow-wrap:anywhere] min-w-24`.
- Query layer: Fitted is a `<time datetime>` formatted with `Intl.DateTimeFormat`; the calibration table sits in an `overflow-x-auto` wrapper.
- Access groups: New group is disabled while the first load failed or the list is switched off (404).
- Monitor: after a failed first load the multi-tenant workspace select still shows "All workspaces".
- Answer rules: Copy command without a clipboard (or a rejected write) says to select and copy by hand (en/zh/it); the status line clears after 5 s.
- Review queue: search placeholder shortened ("A term from the question…", zh/it likewise).
- Identifier patterns: the regex placeholder drops the ellipsis (all three locales).
- Quarantine host markup aligned with its siblings (`aria-labelledby`, title id, `tabindex="-1"`, focus classes, `scroll-mt-4`, status `tabindex="-1"`); the throwaway English "Refresh" button is gone.
- Red-team host: title `text-balance`, status `tabindex="-1"`.
- Semantic cache: the Redis URL reveal button is a Bootstrap icon (`aria-hidden`) with `aria-pressed`; the shared reveal handler now sets `aria-pressed` on every reveal button; the embed help sentence is capitalized.

Already fixed by 261204-cuh/cum or earlier (skipped): `ragUiConfirmDialog` throw, `<summary>` 24px targets, `break-all` on scope tags and translation targets, Terminology Delete tone and tab wrap, Rollouts env chips, "The {view} view" wording, duplicated status lines (sr-only), Embedding profiles localization and "Serving" heading, Query layer cache-clear dialog and `role="alert"`, RAG pipeline `role="switch"`, Query additions dimming, `authMessage` English-only, `transition: all`. Languages Use/Primary hit targets are already wrapped in a `p-2 -m-2` label.

## Behaviour changes

- A signed-in non-admin gets "not an admin here" (or the workspace sentence) instead of "sign in" in chunking profiles, embedding bindings, RAG pipeline, rollouts and ingestion. 401 is unchanged.
- The Refusal summary shows "Unknown" instead of "No reranker" for a set reranker without a score type (snapshot `refusal-calibration-pending` updated for this and for the model-cell class).
- Existing tests updated on purpose: chunking "401 and 403 → sign-in" split into a 401 test and a 403 test; the ingestion binding test now checks the appUrl fill with a 401; injection-defense error text and note period; query-layer card help capitalization.

## Tests that failed before the fix

- Item 2: 8 (chunking ×3 locales, embedding bindings, ingestion, rag-pipeline ×2, rollouts).
- Item 3: 16 (injection-defense ×2, source sync, refusal ×2, query layer, identifier placeholder, review placeholder, quarantine/red-team markup, Redis reveal, languages — dropped as already fixed, access groups, monitor, answer rules ×3).

## Gates run

- `npm ci --ignore-scripts`: ok.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- `npx vitest run tests/ui`: 134 files, 2738 tests passed.
- `node scripts/check-config.mjs`, `node scripts/ci/check-language-literals.mjs`, `node scripts/ci/check-rag-boundary.mjs`, `node scripts/ci/check-settings-classification.mjs`: ok.
- `node scripts/ci/check-frontend-design-summary.mjs .planning/quick/261204-qbl-quick-batch-leftovers`: PASS.
- Sidecar pytest: not run; no sidecar file changed (item 1 is README only).

## Design skills

| Skill | Outcome | Use |
|---|---|---|
| frontend-design | n/a | Not applied: no new interface; fixes follow the existing DaisyUI/Tailwind patterns and the panels' UI-SPECs. |
| Impeccable | n/a | Not run as a separate pass; the UI-REVIEW being resolved is the critique. |
| web-design-guidelines | all findings resolved | Run on the changed lines of every touched file (bundled `references/command.md`, no network fetch). Checked: icon button label and `aria-hidden` icon, `aria-pressed`, error copy with a next step, `Intl.DateTimeFormat`, `translate="no"` on codes, heading `text-balance` and focus-visible, polite live regions. One deliberate deviation from "placeholders end with …": the regex example drops it, as the review asked, so it does not read as part of the pattern. No findings remain open. |

## Deferred

- **Owner step (L3):** on Railway set `PORT=8000` and generate the domain on port 8000 (already plan 261203-dsp-02 steps 6 and 8).
- **L2 hardening:** a private domain for the sidecar host when Railway offers it for this setup.
- **Product decisions (unchanged):** RAG pipeline default shown as a placeholder; Embedding bindings Retire "Undo" (adds a mutating action to an outcome line); injection-defense card localization (localize the rows and note, or keep the card English) and a per-detector "State: on/off" row; Query layer table headers and the rest of that card stay English like the card.
- **Not in the five-panel list:** `refusal-calibration.js` `mapRefusalError` still maps 403 to sign-in (its test pins it); same treatment applies if wanted.
- Other reveal buttons on the page still use the emoji glyph (they now get `aria-pressed`).
