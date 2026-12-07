# Progress: verify/customer-site

- Task: verify every customer-facing feature of myrag.laoxiang.app (general site) with the verify-myrag harness; fix defects on fix/verify-* branches.
- Base: origin/main 789f50a24 (2026-12-07).
- Status: DONE. Orchestrator recorded the report and asked to stop (2026-12-07 11:32Z). No next step.
- Report: .planning/verify/customer-site-VERIFICATION.md (commit 8e1a3cd7e).
- Results: prod read-only 51/51; local main stub suites 177/177; signed-in local main desktop 10/10, phones 9/10; main + fixes 30/30.
- Fix branches (unmerged, pushed): fix/verify-setup-storage-policies 08ae523ad, fix/verify-doc-dashboard-phone aeafb478e, fix/verify-doc-list-refresh b8366a90a, fix/verify-sidebar-title-case 03ff65e05, fix/verify-signed-out-sidebar-fetch d25af555b.
- Owner items: see the report (embed disabled on prod, prod test account, paid live check, checkout keys, real Safari, D-5 prod re-check after deploy).
- Paid spend: none.
- Local stack and servers: stopped at the end of the session.
