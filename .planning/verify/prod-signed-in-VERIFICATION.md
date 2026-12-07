---
site: https://myrag.laoxiang.app (general / Proof)
release: 05ab1f7c8225dfbc37ba5856976854f19fcbf5cc
status: blocked
date: 2026-12-07
---

# Prod signed-in verification: BLOCKED at sign-in

## Run
- Harness: `.claude/skills/verify-myrag` copied from `verify/medical-site`; Playwright + preinstalled Chromium, desktop 1280x800.
- Site reachable: `GET /` 200 in 1.9 s.
- Sign-in: one attempt through the `/auth` form (`#email`, `#password`, submit) with VERIFY_EMAIL / VERIFY_PASSWORD.
  Result: the form shows "Invalid login credentials" and stays on `/auth`. No page errors.
- Credential variables checked without printing: both set, no leading/trailing whitespace, no quotes, email contains "@".

## Not run
Every row of the feature x device matrix is NV (reason: test account cannot sign in on this site). No chat question
was sent (paid calls: 0, spend: 0 USD). Nothing was created, so there is nothing to clean up.

## Owner item
- The test account does not authenticate on myrag.laoxiang.app (account missing on this site's Supabase project,
  different password, or unconfirmed email reported as invalid credentials). Recommendation: the owner confirms the
  account exists and is confirmed on this site's project (or provides the right password in VERIFY_PASSWORD), then the
  orchestrator restarts this session's run. No retry was made to avoid an auth rate limit or lockout.
