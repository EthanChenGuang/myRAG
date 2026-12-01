# Debug summary: chat input red border on first load

**Root cause.** On desktop, `ChatInput` autofocuses the textarea 100 ms after mount (`src/components/ui/chat-input.tsx`, autofocus effect; `textareaRef.current?.focus()` at line 531 on origin/main). The card then matches `:focus-within`, and `src/app/chat-shell.css:425-427` sets `border-color: var(--chat-focus)` (rgba(255,122,51,0.6) in dark mode). That orange-red is the brand focus colour, not an error state. A click elsewhere blurs the textarea, so the border disappears. Sign-in only matters because the redirect mounts the home page, which runs the autofocus.

**Fix.** The autofocus stays, so typing works at once. The mount effect marks the form `data-autofocused`. A one-shot capture-phase `pointerdown`/`keydown` listener clears the mark on the first user input. A new CSS rule, `form.chat-composer-card[data-autofocused]:focus-within { border-color: var(--chat-hairline) }`, keeps the resting border until then. Keyboard users get the focus border back on their first key press, Tab included.

**Evidence (Playwright Chromium, computed style of the visible form):**

| state | activeElement | border-top-color |
|---|---|---|
| before, first paint | TEXTAREA | rgba(255, 122, 51, 0.6) |
| before, after click | BODY | rgba(255, 236, 220, 0.1) |
| after, first paint | TEXTAREA | rgba(255, 236, 220, 0.1) |
| after, after one key | TEXTAREA | rgba(255, 122, 51, 0.6) |

Screenshots are in `.planning/debug/chat-input-red-border/`:
- `chat-input-red-border-before-first-load.png`
- `chat-input-red-border-before-after-click.png`
- `chat-input-red-border-after-first-load.png`
- `chat-input-red-border-after-after-click.png`
- `chat-input-red-border-after-keyboard.png`

Repro scripts: `repro-computed-style.cjs`, `repro-keyboard.cjs`. They run against a local `next dev` on port 3100 with auth turned off through env only, with no product code change.

**Tests.**
- `tests/ui/chat-composer-autofocus-ring.test.ts`: 2 of 3 failed before the fix, 3 of 3 pass after it.
- `tests/ui`: 119 files, 2525 tests pass.
- `npx next typegen && npx tsc --noEmit`: 0 errors. `npm run typecheck:new` is clean.
- `ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci --ignore-scripts` succeeded.

## Design skills

- web-design-guidelines was run on `chat-input.tsx`, `chat-shell.css` and the new test, and found nothing to fix:
  - autofocus stays desktop-only on the single primary input;
  - `:focus-within` group focus is kept;
  - no `outline:none` is added without a replacement, because the focus border returns on the first key press.
- frontend-design and impeccable do not apply: there is no new interface and no visual direction change. This is a state fix that reuses the existing tokens `--chat-hairline` and `--chat-focus`.

Not touched: strict refusal, webSearch, `source_images`, voice.
