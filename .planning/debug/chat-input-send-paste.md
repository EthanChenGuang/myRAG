---
status: resolved
trigger: "Chat send button stays grey for a whole chat once an answer mentions e.g. 'generating'; pasting into the chat input makes the textarea keep scrolling down and the paste does not land."
created: 2026-12-06
updated: 2026-12-06
---

## Symptoms

- Bug 1, expected: the send button is enabled after a response ends. Actual: in some chats it stays grey forever.
- Bug 2, expected: pasted text appears at the caret and stays in view. Actual: the textarea scrolls down and the paste seems not to land.

## Root causes

### Bug 1 (confirmed, located by the owner desk)

`hasActiveChatContent` in `src/components/ui/chat-input.tsx` feeds the send button's `isDisabled` (and `isAnyActivity` / `isInputDisabled`). It returned true when any assistant message in the chat:
- had string content containing `processing`, `loading` or `generating` (plain substring), or
- had array content with any `generated_image` or `generated_video` part, finished ones included.

So an answer such as "... for generating semantic embeddings", or any finished generated image, locked send for that chat for good.

### Bug 2 (reproduced in Chromium on the real component)

Harness: the real `ChatInput` bundled with esbuild into a static page (Language, Model and MobileTools providers), driven by Playwright with real clipboard pastes (`Control+V`). (Next dev with placeholder env would not hydrate in this container, so it was not used.) Three defects in `chat-input.tsx`:

1. **Caret jump after paste (main cause).** `handlePaste` called `setShouldMoveCaret(true)` for every text paste. The caret effect then ran `setSelectionRange(input.length, input.length)` in a requestAnimationFrame, sending the caret to the end of the text. A paste into the middle of a long draft landed at the caret, but the caret jumped to the end, so the next keystroke scrolled the view to the bottom, away from the pasted text. Measured: caret at 20, paste 8 chars → before the fix the caret was at 2158 (end) and the next typed character went to the end; after the fix the caret is at 28 and the next character goes there.
2. **Long paste rendered empty.** `value={input.length > 10000 ? "" : input}`: a paste over 10,000 chars left the field empty (and wiped the text already typed) while the state, and therefore the next send, held all of it. Measured: 12,049-char paste → textarea length 0, state 12,049 before the fix; 12,049 / 12,049 after.
3. **Long paste dropped silently.** The image-data guard refused any value over 10,000 chars containing the word `base64` or `data:image`, so long technical text that only mentions base64 never landed. It now refuses only a value carrying an inline base64 data URL.

Bug 1's state is not involved in bug 2: the textarea's `disabled` uses `isComposerTextareaDisabled`, which does not read `hasActiveChatContent`.

## Fix

- `hasPendingAssistantMedia(messages, isMediaLoading)` in `src/lib/chat-composer-state.ts`: true only for `isMediaLoading`, `loading_image` / `loading_video` parts, or a `generated_image` without images. No text matching; finished generated images and videos do not count. Sending while streaming stays blocked (`parentIsLoading`), and media placeholders still block.
- The paste handler no longer touches `shouldMoveCaret` (suggestion acceptance still moves the caret to the end, as before); the textarea value is always `input` (except during 3D generation, as before); `isRefusedComposerValue` refuses a long value only with an inline base64 data URL.
- Accessibility (web-design-guidelines, in scope): the composer textarea gets `aria-label`.

## Tests (RED first)

- `tests/ui/chat-send-pending-media.test.ts`: 2 tests failed on the old logic (answer text with "generating"; finished generated image/video).
- `tests/ui/chat-composer-paste-lands.test.ts`: 3 tests failed on the old code (paste handler sets the caret flag; textarea hides values over 10,000; long text mentioning base64 refused).
- `tests/ui/chat-composer-paste.test.ts`: the image-paste regex updated for the removed `hasImageFile` flag (same assertion: only image items call `preventDefault`).
