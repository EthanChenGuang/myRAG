---
quick_id: 261204-pwe
slug: password-eye-toggle
status: complete
key-files:
  created:
    - src/components/ui/password-input.tsx
    - tests/ui/password-input-toggle.test.ts
  modified:
    - src/app/auth/page.tsx
    - src/app/auth/signup/page.tsx
commits:
  - 2806372a feat(auth): show/hide password toggle on sign-in and sign-up
---

# Quick 261204-pwe: show/hide password toggle

## What changed
- `src/components/ui/password-input.tsx`: `PasswordInput` (hidden by default) over a stateless `PasswordInputView` and a pure `passwordToggleView(visible, labels)`. The eye button sits at the right edge inside the field: lucide `Eye`/`EyeOff` (`aria-hidden`), `type="button"`, `aria-label` "Show password" / "Hide password", `aria-pressed`, `aria-controls`, focus-visible ring, 44 px wide over the full field height, `touch-manipulation`. The input gets `pr-12` so text never runs under the icon. `preventDefault` on pointerdown and mousedown keeps the caret in the input, so the iOS keyboard stays open. Callers' `autoComplete`, `name`, `id` and classes pass through; `autoCapitalize="none"`, `autoCorrect="off"`, `spellCheck={false}` are defaults the caller can override.
- Sign-in (`src/app/auth/page.tsx`): the password field uses `PasswordInput`, `autoComplete="current-password"` kept.
- Sign-up (`src/app/auth/signup/page.tsx`): the only password field uses `PasswordInput`, with `name="password"` and `autoComplete="new-password"` added (it had neither) and `h-11` so the field is 44 px tall.
- No auth logic changed. The pages have no translation mechanism (hard-coded English), so the labels are English defaults; `labels` is a prop for later i18n.

## Design skills
| Skill | Outcome |
|-------|---------|
| frontend-design | n/a: small control inside existing pages; matches their theme colors (icon uses the page's muted text color, orange focus ring) |
| Impeccable | n/a: no new surface; hit target, caret retention and padding checked by hand |
| web-design-guidelines | pass, all findings resolved on touched files: icon button aria-label, decorative icon aria-hidden, focus-visible ring, touch-action manipulation, tap highlight set; email fields spellCheck off (sign-up email also name + autocomplete=email); `transition-all` replaced with explicit properties on sign-in; loading texts use `…` |

## Gates run
- `npm ci --ignore-scripts`: ok
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors
- `npm run typecheck:new`: no Phase 1 type errors
- `npx vitest run tests/ui/password-input-toggle.test.ts`: 9 passed (no other test file references the auth pages)
- `node scripts/ci/check-rag-boundary.mjs`, `node scripts/check-config.mjs`, `node scripts/ci/check-language-literals.mjs`, `node scripts/ci/check-settings-classification.mjs`: ok
- `node scripts/ci/check-frontend-design-summary.mjs .planning/quick/261204-pwe-password-eye-toggle`: pass

## Deferred
- Auth pages are English-only; wiring them to the app's language provider (zh/en/it) is a separate task.
- Pre-existing on the touched pages, not fixed: the sign-in placeholder `••••••••` and email placeholder do not end with `…`; the error message is not `aria-live`; sign-up errors are not focused on submit.
- STATE.md not updated (executor brief forbids touching it); the orchestrator records the quick task.
