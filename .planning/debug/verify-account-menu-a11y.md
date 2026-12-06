# Debug: account menu unreachable by keyboard; Escape does not close Settings (verify-account-menu-a11y)

status: resolved (Escape moved to fix/verify-settings-escape)
found by: customer-site verification, `shell.cjs account-menu-keyboard` and `settings-open-close`

## Symptoms
1. The account menu (top-right avatar) renders Settings and Log out as `<div onClick>` inside `role="menu"`: no
   `menuitem`, not focusable, so keyboard and screen-reader users cannot open Settings or sign out.
2. (Escape not closing Settings is a separate defect: fix/verify-settings-escape.)
3. The X button's accessible name is "Close sidebar".

## Root cause
1. `src/components/ui/user-menu.tsx` used plain divs although `DropdownMenuItem` was imported.
2. Disproved here: removing `forceMount` did not change Escape (preview build); `forceMount` stays.
3. `SettingsModal.tsx` reused the `closeSidebar` string.

## Fix
`DropdownMenuItem` with `onSelect` (focus mirrors the hover highlight); close button uses
`t('close')` (present in every translation file).

## Test
`tests/ui/account-menu-a11y.test.ts` (RED commit: 3 failed; the forceMount assertion was dropped with the hypothesis).
Playwright `shell.cjs account-menu-keyboard` passes on the preview build (fails on main).
