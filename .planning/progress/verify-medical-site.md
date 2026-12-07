# verify/medical-site progress

Task: verify customer-facing features of rag-med.laoxiang.app (Vercel rag-med, branch medical-site-release) with the
pstack verification skills; fix defects on fix/verify-medical-<slug>; report to orchestrator session_01Jf64a4whAqBZZohmEdvkMm.
Base sha: a6d49ca5 (medical-site-release; live production deployment confirmed READY at this sha).

## Done
- a713d035 harness copied from verify/customer-site; phones send by tapping Send; VERIFY_DEPLOYMENT_MODE.
- Live read-only runs (desktop, iPhone 15, Pixel 7): 17/18 per device; failure = debug badge.
- Local multi-tenant build (stub Supabase): pages 13/13, composer 21/21, shell 17/17, embed 8/8 per device.
- Defect fixed on fix/verify-medical-debug-badge: 88bd07f8 RED, 1b6881d8 fix, 1d0a0a04 record. Same defect on main.
- 7fe9e9f0 report .planning/verify/medical-site-VERIFICATION.md + evidence; 5a7010ba ignore run output.
- Summary sent to the orchestrator (2026-12-07 ~10:40Z).

## In progress
Nothing.

## Next step
Only if unblocked: allow a pinned Supabase CLI install (or provide a staging project + throwaway user), then run
`.claude/skills/verify-myrag/scripts/signed-in.cjs` on desktop, pixel7, iphone15 and fill the NV rows in the report.

## Blockers
Signed-in flows: Supabase CLI install refused twice by the permission classifier (not worked around).

## Owner items
Italian UI missing; "myRAG" branding on medical sign-in; embed disabled on rag-med (confirm); deploy + merge the
debug-badge fix; permission or staging project for signed-in checks.

## Paid spend
$0 (no model calls).
