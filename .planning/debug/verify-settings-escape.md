# Debug: Escape and outside click never close Settings (verify-settings-escape)

status: resolved (Playwright proof: shell.cjs settings-open-close on the preview build)
found by: customer-site verification, `shell.cjs settings-open-close`

## Symptom
Open Settings from the account menu, press Escape (focus inside the dialog, no dropdown open): nothing happens; a
click outside does nothing either. Only the X button closes it. The keydown reaches the dialog and is
default-prevented, so a dialog handler runs and declines to close.

## Root cause
`SelectContent` in `src/components/ui/select.tsx` announced "select open" (`select-portal-opened`,
`selectState.increment`) from a mount effect. Radix renders `Select.Content` while the select is closed as well (into
a detached DocumentFragment, to collect items) and only attaches the forwarded ref while open
(node_modules/@radix-ui/react-select SelectContent). So every Select on the Settings General tab announced itself open
on render, `useSettingsModal` set `isSelectingOption`/`isInteractingWithSelect`, `dialog.tsx` set `hasActivePortal`, and
both refuse Escape and outside clicks while those are set.

## Fix
Track the content node through a ref callback; increment and emit open only while that node exists (open), emit
close when it goes away. The shared `dialog.tsx` and legacy `settings-modal.tsx` listeners are unchanged and now get
true open/close signals.

## Test
`tests/ui/select-portal-open-event.test.ts` (RED commit: 2 failed).
