---
quick_id: 261204-cas
slug: config-ui-autosave-scope
branch: fix/config-ui-autosave-scope
base: origin/main dc4947cf
date: 2026-12-04
source: BLOCKER 1 of .planning/ui-reviews/config-ui-rag-panels/UI-REVIEW.md (branch review/config-ui-panels, 03409247)
status: complete
migrations: []
key-files:
  created:
    - scripts/config-known-env.js
    - tests/ui/config-autosave-scope.test.ts
    - tests/scripts/config-server-known-keys.test.ts
  modified:
    - scripts/config-ui/index.html
    - scripts/config-server.js
---

# Quick 261204-cas: Config UI auto-save writes only known env names

## Defect

The page-wide `change` auto-save in `scripts/config-ui/index.html` treated every input, select or textarea with an id as a config
key. RAG panel fields (pilot-user e-mails, expected answers, search terms, user ids, override-reason textareas, filter selects) went
into `configManager.config`. From there they were POSTed to `/api/config/rag-gate/check` and `/api/config`. On the server,
`filterValidEnvVars` dropped only names that failed `/^[A-Z][A-Z0-9_]*$/i`. That check is case-insensitive, so camelCase page-field
ids passed it and were appended to `.env.local`.

## Fix

- `scripts/config-known-env.js` (new) builds one set of known env names from the sources that already define them:
  - the `.env.local` template in `scripts/init-env.js`
  - the `fullValues.NAME` template in `scripts/config-server.js`
  - `scripts/rag/env-manifest.json` (`vars` and `ragAffectingExtra`)
  - the app's `CONFIG_WRITABLE_ENV_NAMES` in `src/lib/config-env-allowlist.ts`

  The new file adds no hand-written list.
- `scripts/config-server.js`:
  - `GET /api/config` now also returns `knownEnvNames`.
  - `filterValidEnvVars`, used by `POST /api/config` and the rag-gate check, now drops every name that is not in the set. The log line
    gives only the count; it no longer prints the dropped names.
  - Unknown lines already in `.env.local` are left untouched. They are neither rewritten nor removed.
- `scripts/config-ui/index.html`:
  - `ConfigManager` loads `knownEnvNames`.
  - The generic auto-save path returns early for any id not in that set, so a panel input never reaches `this.config` or any POST.
  - Without a list from the server, nothing auto-saves (fails closed).
  - The explicit special cases (deployment-mode radio, AI logo radio, provider select, token limit) are unchanged.

## Tests that failed before the fix (RED commit 6dec8e18)

- `tests/ui/config-autosave-scope.test.ts` runs the real listener, `updateConfig` and `loadConfig` from index.html. Before the fix, the
  panel ids `review-expected-1`, `rag-question-sources-pilot-input`, `rag-monitor-workspace-filter`, `reviewAdminUserId` and
  `SYNTHETIC_PANEL_FIELD` landed in the config, and a missing name list still saved.
- `tests/scripts/config-server-known-keys.test.ts` starts the real server. Before the fix, `knownEnvNames` was missing from GET, and a
  POST wrote `reviewExpected`, `pilotUser` and `SYNTHETIC_PANEL_FIELD` into `.env.local`. The GREEN commit adds a coverage test: every
  upper-case field id and every `updateConfig('NAME')` literal in index.html is in the known set.

## Gates run (all in the foreground unless noted)

- `npm ci --ignore-scripts`: ok
- New tests: 7/7 pass
- Every vitest file that imports `config-server.js` or loads `config-ui/index.html` or `configManager` (63 files, 1404 tests): all pass
- `node scripts/check-config.mjs`, `check-rag-boundary`, `check-language-literals`, `check-settings-classification`: ok
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors
- `npm run typecheck:new`: ok (no type errors, 0 legacy diagnostics ignored; it ran in the background after the 2-minute foreground limit)

## Owner item: `.env.local` may already hold junk keys

Before this fix, a change event on any page field whose id matched `/^[A-Za-z][A-Za-z0-9_]*$/` was appended to `.env.local`.

- **camelCase ids that may already be in the file:** `welcomeTextModeSelect`, `newWelcomeMessageInput`, `customAiLogoUrl`, `chatInputPreview`,
  `chatInput`, `promptTranslationLanguage`, `promptTranslationProvider`, `translateTargetLanguage`, `translateProvider`. Ids created at
  run time with the same shape may also be there.
- **Hyphenated RAG panel ids** (for example `rag-question-sources-pilot-user`, `review-expected-N`, `rag-setting-check-reason`,
  `rag-monitor-workspace-filter`) were dropped by the old name check, so they are not in `.env.local`. Their values were still sent to
  the local config server and the rag-gate check. That data stayed on the loopback request and was not written.

Action: open each `.env.local` that was saved from the Config UI and remove every line whose name is not an upper-case env name (for
example `customAiLogoUrl=...`). No real `.env.local` was read or changed here.

## Deferred

- `isValidEnvVarName` is still case-insensitive. It no longer matters for writes, because the known-name set decides first.
- The dead `mediaFields` entries `NEXT_PUBLIC_MEDIA_GENERATION_MASTER`, `MEDIA_DEFAULT_QUALITY` and `REPLICATE_CUSTOM_IMAGE_MODEL` have no
  element in index.html.

## Design skills

No markup, copy or styling changed: the edit is inside the auto-save event handler and `loadConfig`. frontend-design, Impeccable and
web-design-guidelines have nothing to judge, so none was run.
