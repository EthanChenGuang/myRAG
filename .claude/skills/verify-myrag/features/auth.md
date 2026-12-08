# Auth pages and signed-out behaviour

Sign-in (`/auth`), sign-up (`/auth/signup`), verify-email and the OAuth callback. With `NEXT_PUBLIC_AUTH_ENABLED=true`
(production) a signed-out visit to `/` is pushed to `/auth` on the client.

## Sub-features

- `auth@desktop|mobile`, `signup@…`, `verify-email@…` load with no page error and no horizontal scroll.
- `auth-wrong-password-shows-error` a rejected sign-in shows an error and stays on /auth (stub answers invalid_grant).
- `auth-empty-submit-blocked` the email field is required.
- Signed-out redirect: `/` -> `/auth` (production read-only run, or a build with `NEXT_PUBLIC_AUTH_ENABLED=true`).

## How to get to it (user POV)

- Visit the site signed out; or open `/auth` directly. Google sign-in button and email/password form.

## Driving it with Playwright (scripts/pages.cjs)

Preconditions:

- Local: launch build (auth disabled, so `/` does not redirect). Production: `VERIFY_BASE_URL=https://<host> VERIFY_READONLY=1`.

- **Form.** Fill `#email` with `verify-bot@example.invalid`, `#password` with any text, click `form button[type=submit]`;
  body text matches /invalid|incorrect|error|credentials/ and the path stays `/auth`.
- **Read-only target.** With `VERIFY_READONLY=1` the sign-in submit is skipped; only loads, layout and errors are checked.

## Gotchas

- Magic-link sign-in does not exist in this app (no `signInWithOtp`); do not report it as broken.
- Never submit the form against production; it creates rate-limit noise and audit rows.
