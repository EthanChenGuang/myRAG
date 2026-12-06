---
quick_id: 261206-wph
slug: waiting-indicator-phases
status: complete
branch: claude/lucid-edison-bejfv7
key-files:
  created:
    - tests/ui/chat-waiting-indicator-render.test.ts
  modified:
    - src/app/page.tsx
    - src/components/ui/thinking-indicator.tsx
    - src/components/ui/chat-message.tsx
    - src/translations/*.ts (18 UI languages)
    - tests/ui/chat-searching-status.test.ts
    - tests/ui/chat-send-tap.test.ts
    - tests/ui/chat-stream-state.test.ts
---
# Quick 261206-wph: two-phase waiting indicator, cleared on request failure

## Finding
The waiting indicator from quick 261204-sks is in every rag-med production deployment since 2026-12-04
(including `5eee47ef`, deployed 2026-12-06 23:00 UTC). With `/api/chat` replaced by a delayed fake stream
in the browser (dev and `next build && next start`, desktop and iPhone 13 viewports, long history, reasoning
first, source images first) it showed from send to the first text every time. The blank wait could not be
reproduced on current code. Real WebKit and in-app browsers were not available to test.

## Stream signal
The chat route returns its response only after retrieval (`createUIMessageStream` is built after the
search), so the response opening is a reliable phase boundary:
- `thinking` placeholder (send → response opens): "Searching the knowledge base…" (`searchingStatus`)
- `streaming` placeholder with no answer text (response open → first text part): "Thinking…" (`answeringStatus`)
Before this change the page swapped `thinking` for `streaming` only on the first content commit, so the
second phase never rendered; `page.tsx` now commits the empty streaming placeholder once, right before the
read loop. Reasoning parts are not rendered by the page, so the indicator stays until text.

## Failure path
A non-abort request failure (HTTP error, network error) left the `thinking` placeholder in place forever.
It is now removed (a `streaming` message keeps any partial text), and a toast shows `error` / `answerFailed`.
Abort keeps its previous cleanup.

## Not changed (noted)
`handleStop` → `resetStreamingState` nulls the abort controller without calling `abort()`, so a stopped
request keeps running and its answer is appended when it finishes. Out of scope (streaming behaviour).

## Design skills
- web-design-guidelines: `role="status"` + `aria-live="polite"`, dots `aria-hidden`, labels end with `…`,
  reduced-motion block unchanged and still covering dots and label.
- frontend-design / impeccable: no new visual surface; the existing indicator's look is unchanged, only its label.
