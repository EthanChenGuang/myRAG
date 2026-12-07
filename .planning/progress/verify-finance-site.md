# Progress: verify/finance-site

- Task: verify customer-facing features of the finance site (rag-fin.laoxiang.app) per the orchestrator brief (session_01Jf64a4whAqBZZohmEdvkMm, 2026-12-07).
- Base: finance-site-release @ 022b1a6f.
- Status: **done** (report sent to the orchestrator 2026-12-07 ~10:32Z).

## Done
- 5d163f59 harness copied from verify/customer-site, plus VERIFY_DEPLOYMENT_MODE and signed-out-requests.cjs.
- 15f5dca3 report `.planning/verify/finance-site-VERIFICATION.md` with evidence under `.planning/verify/finance-site/`.
- fix/verify-finance-signed-out-api @ 10a2e463: public pages no longer call /api/chats and /api/folders while signed out (main has the same defect).

## Results
- Live read-only, signed out: 51/51 (desktop, Pixel 7, iPhone 15 as Chromium).
- Local stub build in multi-tenant mode: 177/177.
- Fix check: 2/2 on desktop and iPhone 15; unit test passes; tsc clean.

## Blockers
- Signed-in flows on a local Supabase stack: Docker and `npx supabase` were refused by the session permission classifier. Next step once allowed: start the local stack, apply the multi-tenant setup and migrations, create throwaway users, build with NEXT_PUBLIC_AUTH_ENABLED=true and multi-tenant mode, run `signed-in.cjs` on the 3 devices, then update the matrix rows marked NV.

## Owner items
1. No Italian UI translation. 2. /auth ignores the browser language. 3. Title "myRAG" (branding). 4. /embed/window renders while the embed is off.

## Paid spend
$0.
