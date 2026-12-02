---
quick_id: 261129-gsa
slug: google-select-account
base: dce5d86d
---

# Quick 261129-gsa: Google sign-in shows the account chooser

Problem: "Sign in with Google" reuses the last Google account in the browser, so the owner cannot switch accounts.
Cause: `signInWithSocial` in `src/lib/supabase-auth.ts` sends no Google `prompt` parameter.

Tasks:
1. RED: `tests/auth/social-sign-in-select-account.test.ts` asserts Google gets `queryParams: { prompt: 'select_account' }` and GitHub gets none.
2. Fix: add the query params only when the provider is `google`. Check every other `signInWithOAuth` call (`git grep`).
3. Gates: next typegen + tsc, `npm run typecheck:new`, the vitest file, `node scripts/check-config.mjs`.
