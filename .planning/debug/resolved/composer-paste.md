---
status: resolved
trigger: "Pasting a few sentences into the chat composer is unreliable on a real iPhone (Microsoft Edge for iOS, Wispr Flow keyboard): sometimes it works, sometimes nothing is pasted."
created: 2026-12-04
updated: 2026-12-04
---

## Symptoms
- expected: a paste of multi-line text always lands in the composer and the send button follows it.
- actual: intermittent; sometimes nothing is pasted. The owner could not tell whether the Paste menu failed to appear or the text failed to land.
- error: none.
- timeline: reported 2026-12-04 by the owner on a real iPhone.

## Current Focus
- hypothesis: confirmed (see Resolution). The "sometimes" is whether an answer is pending or streaming.
- next_action: owner check on device after deploy (steps below).

## Evidence
- Playwright, pre-installed Chromium, `devices['iPhone 13']` (isMobile, hasTouch), local `next dev` on :3100 (process-env placeholders, `NEXT_PUBLIC_AUTH_ENABLED=false`, Supabase host 127.0.0.1:54399 stubbed), `/api/chat` routed with an optional hold. Script: `composer-paste-repro.cjs` (this folder). Paste = a `ClipboardEvent('paste')` with a `DataTransfer` (text/plain, optionally text/html) and, when not prevented, `keyboard.insertText` (the browser's insertFromPaste step).
- Before the fix:
  - idle composer: plain paste into empty, html paste into existing text, insertText, paste 80 ms after focus (inside the 150/450 ms keyboard-gap re-measure) and after the re-measure: all land; send button enables.
  - answer pending (request held 8 s): textarea `disabled: true, focused: false`; `tap` times out; paste lands nothing. A disabled field cannot be focused, so iOS closes the keyboard and offers no long-press Paste callout.
  - typed/pasted during an answer (after fix 1 only): the text was wiped at the end of the response (traced with a `value` setter hook: one clear at response end, from `handleFormSubmit`'s post-`await` `clearInputField()`).
  - long-press touch sequence (CDP touchStart, 700 ms, touchEnd) on the textarea: no `preventDefault` on touchstart/touchend/pointer/mousedown/contextmenu/selectstart/paste/beforeinput.
- Suspects ruled out: 8a10501f's touchend `preventDefault` is bound to the send button only, not the textarea; the tool row's mousedown `preventDefault` skips the textarea; 016f8315's listeners are passive one-shot `pointerdown`/`keydown` with no preventDefault; the keyboard-gap hook writes CSS variables only (no React re-render, no value write); `onChange` only rejects values over 10,000 chars that contain image data; the paste listener prevents only for image clipboard items; the caret effect moves the caret, never the value.

## Eliminated
- First-tap send (8a10501f), mount autofocus (016f8315), keyboard-gap re-measure, onChange guard, image paste handler, auto-follow scroll: none blocks a text paste in an idle composer.

## Resolution
- root_cause:
  1. `chat-input.tsx` disabled the textarea while `parentIsLoading` (`isChatLoading || isStreaming`). Any paste attempted while an answer was pending or streaming hit a disabled, unfocusable field: no keyboard, no Paste callout, nothing pasted. RAG answers take seconds, so the owner hit this whenever they prepared the next question during an answer.
  2. `handleFormSubmit` awaits the parent submit, which resolves only when the response ends, then called `clearInputField()` again. Once the field stayed editable, that clear wiped a question typed or pasted meanwhile; after the first message the sending composer has unmounted (initial view to chat view), so the guard must not treat a missing ref as "clear".
- fix:
  - `isComposerTextareaDisabled` in `src/lib/chat-composer-state.ts`: the textarea locks only for document processing, dictation, transcription and media loading; a response in flight no longer locks it.
  - Sending stays blocked while a response is in flight: Enter is swallowed (no send, no newline) and `handleFormSubmit` returns early. The send button is the stop button then, as before.
  - The post-response clear runs only while this composer still shows the sent text (`textareaRef.current?.value === submittedText`).
- verification: `tests/ui/chat-composer-paste.test.ts` (RED 42d18d9a: 3 assertion failures; RED 2e7f5955: 1 assertion failure; all 6 pass after b6bf6613). Playwright repro: 10/10 cases pass after the fix (paste while pending lands, Enter during the stream sends nothing, the pasted text survives the end of the response and the send button enables). First-tap send and keyboard-gap tests unchanged and passing.
- files_changed: src/lib/chat-composer-state.ts, src/components/ui/chat-input.tsx, tests/ui/chat-composer-paste.test.ts (new), .planning/debug/resolved/composer-paste-repro.cjs (new).

## Simulated only
- Chromium cannot reproduce iOS WebKit's long-press callout, Edge for iOS or the Wispr Flow keyboard. The repro proves the field is enabled, focusable and receives paste/insertText during an answer, and that no handler calls preventDefault on the touch path; it does not prove the native Paste menu appears on the device.

## Device steps for the owner (iPhone, Edge for iOS, Wispr Flow)
1. Copy three sentences from Notes.
2. Open the chat, send a question, and while "Thinking" or the answer is streaming, tap the composer: the keyboard must open.
3. Long-press the composer: the Paste callout must appear; tap Paste: the text must appear.
4. Wait for the answer to finish: the pasted text must still be there and the send button must turn orange; tap it once to send.
5. Repeat with an idle chat (empty composer and one with text) and paste from Wispr Flow's own clipboard key if it has one.
If step 3 still fails on an idle composer, report whether the callout appears at all; that would be a separate WebKit callout issue.
