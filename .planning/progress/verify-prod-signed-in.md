# verify-prod-signed-in progress (quota handoff)

Site: https://myrag.laoxiang.app (general / Proof). Branch: verify/prod-signed-in (base 05ab1f7c = deployed release).
Orchestrator: session_01Jf64a4whAqBZZohmEdvkMm.

## State
- [x] Branch created and pushed; harness copied from verify/medical-site
- [x] Sign-in probe: BLOCKED. 2026-12-07 one attempt via /auth form -> "Invalid login credentials" (Supabase), stayed on /auth. VERIFY_EMAIL/VERIFY_PASSWORD present, no whitespace/quotes. Stopped per rule; no retry, no account change. Waiting on orchestrator.
- [x] Sign-up (owner approved in this session: "同意建账号"): one submit of /auth/signup -> POST /auth/v1/signup 200 -> /auth/verify-email "Check Your Email". Outcome (b) needs email confirmation. STOPPED.
- [ ] Prod signed-in suite (scripts/prod-signed-in.cjs) desktop / iphone15 / pixel7
- [ ] Cleanup proof
- [ ] VERIFICATION.md + report

## Paid chat questions used (cap ~25, 1 USD)
0

## Created objects (to clean up)
- Auth sign-up for VERIFY_EMAIL on this site (pending email confirmation; may be a new or an existing unconfirmed account, Supabase answers 200 for both)
