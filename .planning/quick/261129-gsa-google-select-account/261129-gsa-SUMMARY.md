---
quick_id: 261129-gsa
slug: google-select-account
status: complete
base: dce5d86d
completed: 2026-11-29
---

# Quick 261129-gsa: Google sign-in shows the account chooser

Branch `quick/google-select-account`, from origin/main `dce5d86d`.

## Commits
- `edde9a0c`: RED test `tests/auth/social-sign-in-select-account.test.ts` (Google case failed on the `queryParams` assertion; GitHub case passed).
- `d6b6d5bb`: fix in `src/lib/supabase-auth.ts` `signInWithSocial`: provider `google` adds `queryParams: { prompt: 'select_account' }` to the `signInWithOAuth` options; other providers are unchanged.
- The tip holds this summary.

## Behaviour change
"Sign in with Google" now always shows Google's account chooser, so the owner can pick or switch accounts. GitHub sign-in sends the same options as before.

## Other call sites checked
`git grep signInWithOAuth`: only `src/lib/supabase-auth.ts` and `src/components/providers/auth-provider.tsx` (`signInWithGitHub`, GitHub only, left unchanged). The Google button in `src/app/auth/page.tsx` goes through `signInWithSocial('google')`.

## Gates run
- `npm ci --ignore-scripts`: ok
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors
- `npm run typecheck:new`: no Phase 1 type errors
- `npx vitest run tests/auth/social-sign-in-select-account.test.ts`: 2 passed (no other test imports `supabase-auth`)
- `node scripts/check-config.mjs`: ok

## Deviations / Deferred
None. No env variables, migrations or UI copy changed.
