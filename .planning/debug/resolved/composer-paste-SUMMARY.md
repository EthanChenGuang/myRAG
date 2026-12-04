---
slug: composer-paste
status: resolved
key-files:
  created:
    - tests/ui/chat-composer-paste.test.ts
    - .planning/debug/resolved/composer-paste-repro.cjs
  modified:
    - src/lib/chat-composer-state.ts
    - src/components/ui/chat-input.tsx
---

# Composer paste unreliable on iPhone (fix/composer-paste)

## Root cause
1. The composer textarea was `disabled` while an answer was pending or streaming: no focus, no keyboard, no Paste callout.
2. After the awaited submit returned (end of the response) the input was cleared again, wiping a question typed or pasted meanwhile.

## Fix
- `isComposerTextareaDisabled` (`src/lib/chat-composer-state.ts`): a response in flight no longer locks the textarea; dictation, transcription, document processing and media loading still do.
- Enter during a response is swallowed; `handleFormSubmit` returns early while loading; the stop button is unchanged.
- The post-response clear runs only while this composer still shows the sent text.

## Commits
- 42d18d9a test RED (3 assertion failures)
- 3ba97ccb fix: composer editable during a response, sends blocked
- 2e7f5955 test RED (1 assertion failure)
- b6bf6613 fix: keep text pasted during the stream

## Gates run
- `npm ci --ignore-scripts`: ok
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors
- `npm run typecheck:new`: no errors
- `npx vitest run tests/ui`: 138 files, 2768 tests passed (includes chat-send-tap, chat-viewport-keyboard-gap, chat-viewport-chrome, chat-composer-state, chat-composer-autofocus-ring)
- `node scripts/ci/check-frontend-design-summary.mjs .planning/debug/resolved`: PASS (2 of 2)
- web-design-guidelines on the touched code: pass ("Never block paste" was the violated rule; text paste is no longer blocked; the paste listener prevents only for image items, which become attachments)
- Playwright repro (`composer-paste-repro.cjs`, iPhone 13 profile): 10/10 after the fix; before, paste while pending failed

## Design skills
| Skill | Outcome |
|---|---|
| frontend-design | n/a (behaviour fix, no new interface or visual change) |
| Impeccable | n/a (no visual change) |
| web-design-guidelines | pass; the fix resolves "never block paste" on the composer |

## Simulated only
iOS WebKit's long-press callout, Edge for iOS and Wispr Flow cannot run in Chromium; device steps are in `composer-paste.md`.

## Deferred
- The composer textarea has no `name`/`autocomplete` attribute (guideline "inputs need autocomplete and meaningful name"); pre-existing, outside this fix.
- The paste listener's caret effect may schedule `setSelectionRange` with the pre-paste length when pasting into a composer that already has text; it moves the caret only, never the value.
