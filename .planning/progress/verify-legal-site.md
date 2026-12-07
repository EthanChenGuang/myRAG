# Progress: verify/legal-site

- Task: verify every customer-facing feature of the legal site (rag-leg.laoxiang.app), fix defects, report (orchestrator session_01Jf64a4whAqBZZohmEdvkMm, owner request 2026-12-07).
- Base: legal-site-release 022b1a6f.
- Status: DONE. Report sent to the orchestrator 2026-12-07 ~11:10Z.

## Done
- Report: .planning/verify/legal-site-VERIFICATION.md (verify/legal-site 723fd187): live read-only 17/17 on desktop, Pixel 7, iPhone 15; signed-in suites on a local Supabase stack.
- Defects, each on its own branch off legal-site-release (no PR, no deploy, no merge; main has the same defects):
  - D1 fix/verify-legal-notification-debug df258d6b
  - D2 fix/verify-legal-checkbox-size 380395e5
  - D3 fix/verify-legal-docs-refresh d9cadf86
- Harness extended: .claude/skills/verify-myrag (launch-legal-local.sh, signed-in env, site-language and Italian checks).

## In progress
- Nothing.

## Next step
- Orchestrator/owner: fold D1-D3 into a train if wanted; decide owner items O1-O7 (report, "Owner items").

## Blockers
- None. Not verified (need a corpus and paid calls): sources/citations, Italian refusal text in the browser, real ingestion.

## Paid spend
- $0.
