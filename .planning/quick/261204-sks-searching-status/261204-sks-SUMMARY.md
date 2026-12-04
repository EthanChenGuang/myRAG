---
quick_id: 261204-sks
slug: searching-status
status: complete
branch: exec/quick-searching-status
base: 20c6b1f8
red_commit: 1fba9113
code_commit: 58be97aa
key-files:
  created:
    - src/lib/chat/awaiting-answer-text.ts
    - tests/ui/chat-searching-status.test.ts
  modified:
    - src/components/ui/thinking-indicator.tsx
    - src/components/ui/chat-message.tsx
    - src/translations/*.ts (18 UI languages)
    - tests/ui/chat-send-tap.test.ts
---
# Quick 261204-sks: localized "Searching the knowledge base…" waiting status

Owner decision 2 of `origin/fix/rag-med-chat-latency:.planning/handoffs/rag-med-chat-latency-HANDOFF.md`
(5–10 s of retrieval + first token on rag-med before any text).

## What changed (client only)
- The existing waiting indicator (three dots + light sweep) now reads `searchingStatus`:
  en "Searching the knowledge base…", zh "正在检索知识库…", and a translation in each of the 18 UI languages
  (`src/translations/{am,ar,de,en,es,fr,hi,hr,ja,ko,lt,pt,ru,sl,sr,sw,yo,zh}.ts`). `thinkingStatus` is kept, unused by this indicator.
- Gap closed: when sources (`document_reference`) or `source_images` arrived before the first text, the assistant
  message stopped counting as "thinking" (`!message.content` false) and showed nothing until the text. New
  `isAwaitingAnswerText(content)` (`src/lib/chat/awaiting-answer-text.ts`) is true while the content has no non-blank
  text and holds only text / `document_reference` / `source_images` parts. `chat-message.tsx` renders the same
  indicator below the top `source_images` block while the last assistant message is streaming and awaiting text.
  The first text part ends it.
- Unchanged: `/api/chat` and the stream protocol (no server file touched); webSearch / tool calls / MCP approval /
  generated media (any such part ends the wait, so their UI is as before); `source_images` still render first, unchanged;
  strict refusal arrives as text and ends the wait; voice overlay and `/embed` use other components (not touched);
  "Generating image..." placeholder unchanged.

## Tests
- RED `1fba9113`: `tests/ui/chat-searching-status.test.ts` (helper cases, label in every UI language and translated,
  wiring/order in chat-message) + `tests/ui/chat-send-tap.test.ts` label assertion: 7 assertion failures.
- GREEN `58be97aa`: 12/12.

## Screenshots (`screens/`)
Harness page with the real indicator markup and `src/app/chat-shell.css` (the full app needs a Supabase session),
Playwright: `desktop-*` 1280px @2x, `mobile-*` iPhone 13; zh/en × light/dark, plus `*-zh-light-after-source-images.png`
(indicator below source images).

## Design skills
| Skill | Outcome |
|-------|---------|
| frontend-design | pass — reuses the shipped chat-thinking visual (orange dots, sweep); only the copy and when it shows change, no new visual language |
| Impeccable | pass — checked on screenshots: label wraps on 390px, contrast as existing `--thinking-ink`, ellipsis glyph "…", no layout shift when text replaces it (same slot, `pt-3`) |
| web-design-guidelines | pass — all findings resolved: `role="status"` + `aria-live="polite"`, decorative dots `aria-hidden`, loading copy ends with "…", `prefers-reduced-motion` already stops dots and sweep |

## Gates run
- `npm ci --ignore-scripts`: ok
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors
- `npm run typecheck:new`: no errors
- `npx vitest run` tests/ui + every test importing translations / chat-message / thinking-indicator: 149 files, 3004 tests pass
- `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification`: exit 0
- `eslint` on changed files: no new findings (chat-message.tsx pre-existing 132 errors / 167 warnings unchanged)
- `node scripts/ci/check-frontend-design-summary.mjs .planning/quick/261204-sks-searching-status`: PASS

## Deferred
- Italian: the task named zh/en/it, but `it` is not a UI language (`Language` in `src/translations/index.ts` has no `it`;
  only the answer-quality and source-link modules carry it). Adding a UI language is out of scope.
- The label says "knowledge base" also for chats without RAG; the client does not know whether retrieval runs. A
  server hint would need a stream change (out of scope).
- `.chat-thinking-label::after { content: attr(data-text) }` may be read twice by some screen readers (pre-existing).
