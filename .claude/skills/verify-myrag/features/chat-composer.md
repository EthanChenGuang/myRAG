# Chat composer

The composer is where a customer types a question, sends it with the button or Enter, stops a streaming answer, pastes
text, and sends the next question. It must never lose what the user typed.

## Sub-features

- `send-button-appears` empty box shows Dictate / voice mode; typing shows an enabled "Send prompt".
- `click-send` / `enter-sends` one request carrying the typed text; the answer renders; the box clears.
- `shift-enter-newline` Shift+Enter inserts a newline and sends nothing.
- `ime-enter-does-not-send` the Enter that confirms an IME candidate (isComposing, keyCode 229) sends nothing.
- `chinese-text-roundtrip` Chinese text reaches the request unchanged and the answer renders.
- `whitespace-not-sendable` whitespace only: Send disabled, Enter sends nothing.
- `second-message-after-answer` a follow-up sent right after a fast answer is sent (not dropped).
- `send-after-answer-with-status-words` an answer containing processing/loading/generating does not lock Send.
- `stop-while-streaming` Stop ends the response and the next question can be sent.
- `type-while-streaming` the box stays editable while streaming; Enter neither sends nor adds a newline.
- `paste-text` / `paste-long-text` clipboard paste lands in the box; 15,000 characters stay visible and are sent whole.
- `server-error-recovers` after a 500 the user can send again.
- `copy-answer` the answer's Copy button puts the answer text on the clipboard.
- `mobile-send` at 390 px a tap on Send sends; no horizontal scroll.
- `model-picker` picking another model changes the pill and the request's model field.

## How to get to it (user POV)

- Open `/`; the composer is centred ("What can I help with?") and docks at the bottom after the first message.
- Keyboard: type, Enter to send, Shift+Enter for a newline; Ctrl/Cmd+V to paste.
- Touch: tap the box, type, tap the round arrow button.

## Driving it with Playwright (scripts/chat-composer.cjs)

Preconditions:

- `launch.sh` build running on :3100, `doctor.sh` passes, browser locale en-US.

- **Type and send.** `composer(page).fill('First question')`, then `sendButton(page).click()`. `stubChat` records one body
  whose last user part text is `First question`; `getByText('Answer one.')` appears; `composer(page).inputValue()` is `''`.
- **IME.** Dispatch `new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, isComposing: true, bubbles: true })` on the
  textarea. No request is recorded and the text stays.
- **Follow-up timing.** After the first answer renders, wait 500 ms, fill `Q2`, click Send: two requests recorded.
- **Stop.** `stubChat(..., { slowMs: 4000 })`; after Enter, "Stop generating" appears; click it; Send works again.
- **Long paste.** `navigator.clipboard.writeText(<15,200 chars>)`, `Control+V`; `inputValue().length` equals the pasted length.

## Gotchas

- Two textareas exist in the DOM; always use the `:visible` one (`lib.cjs composer`). On phones the composer collapses
  to a one-line capsule until focused.
- The Send button only exists once the box has text; checking "Send disabled" on an empty box finds nothing.
- `send-after-answer-with-status-words` only proves the button state; the known stuck-button case depends on the
  persisted chat (`currentChat.messages`), which the stub cannot hold. Re-run it signed in on staging.
- The composer clears itself in a `setTimeout` after the click; assert the request, not only the empty box.
