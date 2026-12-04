---
quick_id: 261204-sks
slug: searching-status
type: quick
ui: true
---

# Quick 261204-sks: localized "Searching the knowledge base…" waiting status

## Goal
Between send and the first answer text (retrieval + first token, 5–10 s on rag-med, see
`origin/fix/rag-med-chat-latency:.planning/handoffs/rag-med-chat-latency-HANDOFF.md` decision 2),
the assistant slot shows a localized waiting status that disappears when the first text arrives.
Client only: no change to `/api/chat`, its stream protocol or any server code.

## Tasks
1. RED: `tests/ui/chat-searching-status.test.ts` (helper, copy in every UI language, wiring) and
   `tests/ui/chat-send-tap.test.ts` label assertion.
2. GREEN:
   - `src/lib/chat/awaiting-answer-text.ts` — `isAwaitingAnswerText(content)`: true while the content
     has no non-blank text and only text / `document_reference` / `source_images` parts; false for tool
     calls, approvals, generated media.
   - `src/components/ui/thinking-indicator.tsx` — label `t('searchingStatus')`.
   - `src/translations/*.ts` — `searchingStatus` in all 18 UI languages.
   - `src/components/ui/chat-message.tsx` — while the last assistant message is streaming and
     `isAwaitingAnswerText`, render the same indicator below the top `source_images` block (images
     unchanged, still first).
3. Design pipeline (frontend-design, impeccable, web-design-guidelines), Playwright screenshots
   (mobile + desktop) in `screens/`, SUMMARY with `## Design skills`.

## Must not change
webSearch tool UI, MCP approval, voice overlay, embedded chat (`/embed`), strict refusal text,
`source_images` rendering.
