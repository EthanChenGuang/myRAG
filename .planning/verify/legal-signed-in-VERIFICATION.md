---
site: https://rag-leg.laoxiang.app (legal / Proof Law)
release: 1bd26d6cb3e9d2d60161067958f7cd0827a65c75
status: blocked (environment)
date: 2026-12-07
---

# Legal signed-in verification: BLOCKED by this session's egress proxy

## Run
- Harness: `.claude/skills/verify-myrag` copied from `verify/medical-site` (7b8bdf97); Playwright + preinstalled Chromium, desktop 1280x800.
- Site reachable: `GET /` 200, redirect to `/auth` signed out (5.9 s to DOMContentLoaded).
- Sign-in: one attempt through the `/auth` form with VERIFY_EMAIL / VERIFY_PASSWORD. Supabase `POST /auth/v1/token`
  answered 401 `Forbidden use of secret API key in browser`; the form stayed on `/auth`. The password was never
  checked by Supabase (gateway refusal), so no lockout risk.

## Root cause (environment, not the site)
- The browser sends the site's anon JWT (`apikey` and `Authorization` both decode to role `anon`; checked as kinds only).
- This cloud session's proxy injects a credential for `qxtrsysycjypvnamozzt.supabase.co` (listed under proxy-injected
  credentials). Proof: a request with `apikey: dummy` and no browser UA gets 400 (key accepted); the same request
  with a browser UA/Origin gets 401 "Forbidden use of secret API key in browser". So the proxy replaces the apikey
  with a secret key, and Supabase refuses secret keys from browsers.
- The same holds for `fsgaeysipkukqoocgzbx` and `muqcvcufvtfwhmrhqdjc` (all three Supabase hosts injected here), so
  any signed-in browser run from this environment against a site on those projects is blocked the same way.
- The JS served by the site contains no `sb_secret_` key and no service-role JWT (23 chunks scanned; counts only).
- Routing around it (stripping the browser UA so the injected secret is accepted) would use the secret key and is
  forbidden by the run rules; not done.

## Harness change
- `scripts/supabase-proxy-check.sh <ref>`: preflight; exit 3 = proxy injects a secret key, stop. Gotcha added to
  `features/signed-in-data.md`.

## Matrix
Every row x {desktop, iPhone 15, Pixel 7} is NV (reason: environment blocks browser sign-in). Wrong-password error,
protected-route redirect and everything signed in could not be judged either: every auth call gets the same 401.
Signed-out redirect `/` -> `/auth`: P (desktop).

## Spend and cleanup
Chat questions sent: 0. Spend: 0 USD. Nothing created (no chat, folder, share, document, account), so no cleanup.

## Owner items
1. Run the signed-in verification from an environment without a network secret for the site's Supabase host.
   Recommendation: start the verify session on an environment whose network secrets do not include
   `qxtrsysycjypvnamozzt.supabase.co` (and the other two refs for sibling sites), or remove those secrets from this
   environment for the duration of the verify runs; then restart this run unchanged.
2. Consider whether these Supabase secret keys need to be injected for every session in this environment at all.
   Recommendation: keep them only on environments that run owner-desk DB work.
