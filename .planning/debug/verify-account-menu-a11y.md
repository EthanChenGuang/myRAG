# Debug: account menu unreachable by keyboard; Escape does not close Settings (verify-account-menu-a11y)

status: fix committed; Escape proof pending the combined preview build
found by: customer-site verification, `shell.cjs account-menu-keyboard` and `settings-open-close`

## Symptoms
1. The account menu (top-right avatar) renders Settings and Log out as `<div onClick>` inside `role="menu"`: no
   `menuitem`, not focusable, so keyboard and screen-reader users cannot open Settings or sign out.
2. With Settings open, Escape does nothing (focus inside the dialog, no select open); only the X button closes it.
3. The X button's accessible name is "Close sidebar".

## Root cause
1. `src/components/ui/user-menu.tsx` used plain divs although `DropdownMenuItem` was imported.
2. Hypothesis: `DropdownMenuContent forceMount` keeps the closed menu's Radix DismissableLayer mounted, and Escape is
   only handled by the highest layer. To be confirmed in the combined preview build (`shell.cjs settings-open-close`).
3. `SettingsModal.tsx` reused the `closeSidebar` string.

## Fix
`DropdownMenuItem` with `onSelect` (focus mirrors the hover highlight), `forceMount` removed, close button uses
`t('close')` (present in every translation file).

## Test
`tests/ui/account-menu-a11y.test.ts` (RED commit: 3 failed).
