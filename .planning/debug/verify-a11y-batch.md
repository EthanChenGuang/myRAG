# Debug: a11y and console-noise batch (verify-a11y-batch)

status: resolved (decision: orchestrator 2026-12-06 12:26Z)
found by: customer-site verification (`chat-composer.cjs model-picker`, `shell.cjs incognito-toggle`, long-paste runs)

## Items
1. Model list: plain `<button>`s inside the pill's Radix `role="menu"`, so screen readers announced a menu with no
   items and no checked model. Now `role="menuitemradio"` + `aria-checked`. Radix menu items were not used on purpose:
   they take focus on hover, and the pill keeps focus on the textarea so the iOS keyboard stays up.
2. Incognito toggle: no exposed state. Now `aria-pressed={isGhostMode}`.
3. Past 10,000 characters the composer logged `console.error` with the text preview and a stack trace on every
   keystroke (two places). Now one `console.warn` with the length only, once per crossing; the image-data guard is
   unchanged. The textarea `value=` line is untouched (owned by fix/chat-input-send-paste).

## Test
`tests/ui/a11y-batch.test.ts` (RED commit: 3 failed).
