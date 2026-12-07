# Debug: signed-out visitors to shared links, pricing and the embed are sent to sign-in (verify-public-routes)

status: resolved
found by: Phase B live read-only run on https://myrag.laoxiang.app (train 94, main 3eb87c20), all three device
profiles: `live.cjs pricing-renders`, `source-unavailable-renders`, `shared-unknown-friendly`.

## Symptom (production, signed out)
/pricing, /pricing-stripe, /source-unavailable, /shared/<id>, /embed/window and /embed/demo all end on /auth
("Welcome back"). A shared chat link opened by someone without an account shows a sign-in form instead of the chat;
the pricing page is unreachable before sign-up; with the embed enabled, third-party visitors would get the sign-in
form inside the widget.

## Root cause
`src/components/providers/auth-provider.tsx` (wraps every page via client-layout) redirected any signed-out visitor
on a path not starting with /auth, in three places (initial check, session error, SIGNED_OUT). It was invisible in
local runs, which build with NEXT_PUBLIC_AUTH_ENABLED unset.

## Fix
`src/lib/public-routes.ts` `isPublicPath` / `needsSignInRedirect` (prefix match on whole segments: /shared, /embed,
/pricing, /pricing-stripe, /source-unavailable); all three redirects use it. Access to a shared chat is still decided
on the server by `canViewShared`.

## Test
`tests/ui/public-routes.test.ts` (RED commit: 3 failed). Running app, auth-enabled local build: /pricing,
/pricing-stripe, /source-unavailable, /shared/<unknown> (404 page), /embed/window, /embed/demo stay; / and /settings
still go to /auth.
