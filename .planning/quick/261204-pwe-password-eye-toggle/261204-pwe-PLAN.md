---
quick_id: 261204-pwe
slug: password-eye-toggle
mode: quick
files_modified:
  - src/components/ui/password-input.tsx
  - src/app/auth/page.tsx
  - src/app/auth/signup/page.tsx
  - tests/ui/password-input-toggle.test.ts
---

# Quick 261204-pwe: show/hide password toggle on sign-in and sign-up

Owner request (iPhone screenshot of the sign-in page): an eye button inside the password field.

## Task 1: shared PasswordInput and both auth pages
- New `src/components/ui/password-input.tsx`: `PasswordInput` (state, hidden by default) over a stateless `PasswordInputView`; lucide `Eye`/`EyeOff`; `type="button"`; `aria-label` Show/Hide password; `aria-pressed`; `aria-controls`; focus-visible ring; 44 px wide touch target over the full field height; input `pr-12`; `preventDefault` on pointerdown/mousedown so the caret and the iOS keyboard stay.
- Sign-in (`src/app/auth/page.tsx`) and sign-up (`src/app/auth/signup/page.tsx`) password fields use it; name, id, autocomplete (current-password / new-password) and styling kept. No auth logic change.
- verify: `npx vitest run tests/ui/password-input-toggle.test.ts`

## Task 2: web-design-guidelines on the touched files, fix findings
