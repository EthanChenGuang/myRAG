# Four-site verification status (pstack verify), checked 2026-12-08

Checked against the branch tips on origin and origin/main d3c920bb (train 100c). Production deploys were checked on Vercel on 2026-12-08.

## Where the reports are
None of these report files is on main. Read them with `git show origin/<branch>:<path>`.

| Run | Branch@tip | Report |
|---|---|---|
| General, signed-out plus local signed-in | verify/customer-site@505561a8 | .planning/verify/customer-site-VERIFICATION.md, .planning/progress/verify-customer-site.md |
| Finance, signed-out | verify/finance-site@d6e1bc66 | .planning/verify/finance-site-VERIFICATION.md |
| Legal, signed-out plus local signed-in | verify/legal-site@28dbca88 | .planning/verify/legal-site-VERIFICATION.md, .planning/progress/verify-legal-site.md, .planning/debug/verify-legal-*.md |
| Medical, signed-out | verify/medical-site@7b8bdf97 | .planning/verify/medical-site-VERIFICATION.md, .planning/debug/verify-medical-debug-badge.md |
| General, live signed-in | verify/prod-signed-in@a767c3a8 | .planning/verify/prod-signed-in-VERIFICATION.md, .planning/progress/verify-prod-signed-in.md |
| Finance, live signed-in | verify/finance-signed-in@449ab16f | .planning/verify/finance-signed-in-VERIFICATION.md, .planning/progress/verify-finance-signed-in.md |
| Legal, live signed-in (PARTIAL) | verify/legal-signed-in@739c847e | .planning/verify/legal-signed-in-VERIFICATION.md, .planning/verify/legal-signed-in.continue-here.md |
| Medical, live signed-in | verify/medical-signed-in@26930fbf | .planning/verify/medical-signed-in-VERIFICATION.md |

## What is deployed (Vercel production, READY)

| Site | Deployment | Commit | Contents |
|---|---|---|---|
| myrag | dpl_B8sBtygKthsWFkfiw85ya1Rg2oHn | prod-site-release 05ab1f7c | train 96 plus the Proof brand |
| rag-leg | dpl_8HpEYx4Ln58y3rnrSN3f25o4gT8T | legal-site-release 1bd26d6c | train 96 plus brand |
| rag-fin | dpl_7EkZidtqskxQHUxHZbtqt3zmpy4x | finance-site-release 90de6d37 | train 96 plus brand |
| rag-med | dpl_CgLYfraAXYBwohP97adwxhzEfU7e | medical-site-release 5ad314b8 | brand, debug-badge fix, touch-Enter, v2 startup-scan skip |

- No train 97–100c commit is on any release branch. Every verify fix in main is therefore undeployed.
- The one exception is the medical debug badge, which is deployed on medical only.
- The brand env vars (NEXT_PUBLIC_APP_NAME and others) are set, and the brand was deployed on all four sites (12-07 11:15Z).

## Status per run

| Run | Status | Not verified |
|---|---|---|
| General signed-out | finished: 51/51 live, 177/177 local, local signed-in 30/30 with fixes | prod signed-in (later done live), real upload and ingest, sources and source_images, checkout (no keys), voice, WhatsApp, Nango, embed (403), real Safari |
| Finance signed-out | finished: 51/51 live, 177/177 local | signed-in (Docker refused; later done live) |
| Legal signed-out | finished: 17/17 live; local signed-in done | Italian strict refusal in the browser, sources, citations, real ingest, voice, OAuth |
| Medical signed-out | finished: 17/18 live (debug badge) | signed-in (CLI refused; later done live) |
| General signed-in | finished, gaps_found; 20/25 questions | phone rows (Stop, copy, long answer, history search, attachment, incognito, language); D1 persistence on a real DB; rag-originals deletion; source_images |
| Finance signed-in | finished, gaps_found; 11 questions | sources, source_images, web search, access groups, upload→answer→delete (ingest queued); most phone rows; fixes never checked on a deployed build |
| Legal signed-in | **PARTIAL**; 15/25 questions | sign-out and protected routes (3 devices), iPhone composer, admin rows (classifier refused "Activate Admin Access"), upload, source_images |
| Medical signed-in | finished, issues_found; 25/25 questions | retry, source links, source_images, upload, access groups, many phone rows, iPhone strict refusal |

## Defects and where their fixes are

### A. Fix NOT in main (needs a quick and a train)
1. **Debug badge** ("NotificationSound: Ready" and the "Debug Info" disclosure) on every page.
   - Fixes: fix/verify-legal-notification-debug@df258d6b and fix/verify-medical-debug-badge@1d0a0a04.
   - Main still has the strings: src/components/ui/notification-sound.tsx, mcp-tool-box.tsx and sources-sidebar.tsx (checked 12-08).
   - The fix is deployed only on medical.
2. **Checkbox enlarged to 44x44 on phones** (a coarse-pointer CSS rule applies to a bare `input`).
   - Fix: fix/verify-legal-checkbox-size@380395e5.
3. **Document list stale until reload** on phones.
   - Fixes: fix/verify-legal-docs-refresh@d9cadf86 and fix/verify-doc-list-refresh@b8366a90 (the same defect; dedupe).
4. **Document names cut to about 8 characters on phones.**
   - Fix: fix/verify-doc-dashboard-phone@aeafb478. Only its full-name wrapping part is missing from main; the aria-label part is in main.
5. **Missing regression test.** The setup fix itself is in main (1c0024a4c), but its test is not.
   - Fix: fix/verify-setup-storage-policies@08ae523a, regression test tests/supabase-policy-targets.test.ts.
6. Cosmetic: the `…` ellipsis from fix/verify-sidebar-title-case (main uses `...`).

### B. Fix in main, NOT deployed anywhere
- **Train 99 (ddf471574):**
  - chat titles kept as typed;
  - dashboard trigger has an accessible name;
  - signed-out pages no longer fetch /api/chats and /api/folders, so no 401s.
- **Train 100a:**
  - **General site:**
    - D1: Stop does not abort, follow-up lost (c29e62488);
    - D2: temporary-doc languages sent comma-joined, LlamaParse 422 (be210cf50, 1bb4b53cf);
    - D3: failed send leaves the search spinner (fde299545);
    - D4: oneMinuteAgo key missing (ac823b264).
  - **Finance:**
    - 1–3 are deduped into the general-site and medical fixes;
    - 5: folders scoped to the workspace (4b4c5ec0a).
  - **Legal:**
    - F: phone row-menu tap falls through (a18efe178, fa6a08099, e4d22a89f);
    - G: team sidebar race (3f21f5430, b5d0ec036);
    - D: oneMinuteAgo key missing;
    - B: Italian chats get titles in other languages (c9e2d0b4d).
  - **Medical:**
    - Escape cannot close dialogs (817583356);
    - temporary .txt failure is silent (a17b626f7).
- **Train 100b:** finance workspace switch leaves stale chats (70e009087, ec2964ad1); "New Chat" title (fd1f82514).
- **Touch-keyboard Enter sends (9e204b31, train 98):** deployed on medical only.

### C. Not fixed (open findings or owner decisions)
- **General site:**
  - generated titles are title-cased;
  - retrieval-signal POST returns 404 when the sources panel opens;
  - logout is global across devices;
  - silent attachment errors need a toast;
  - rag-originals check for the deleted test document.
- **Finance:**
  - ingest jobs stay queued (no worker; or set RAG_INGEST_ASYNC=off);
  - legacy pipeline does not retrieve for follow-ups or zh questions;
  - starting workspace is not the KB workspace;
  - the temporary upload is offered while cloud parsing is off;
  - residual risks: "New chat" and the 90 s timeout reset streaming without aborting; deleting a personal folder can delete team chats filed there before fix 5.
- **Legal:**
  - random workspace after sign-in;
  - zh questions refused in Italian;
  - one "KB temporarily unavailable" at 2026-12-07T11:47:19Z, not reproduced;
  - workspace switcher needs aria-haspopup and an accessible name;
  - OAuth buttons not checked;
  - 404 page shows the sign-in form (recommend leave).
- **Medical:**
  - English questions answered in Italian (supported languages);
  - voice offered but /api/livekit/token returns 500 (hide or configure);
  - /config-ui returns 500 (add it to the vercel.json 404 rewrite);
  - admin document button has no accessible name;
  - cold-start search close to the 15 s budget;
  - nits: "1 chats"; delete-folder confirm has no role=dialog; focus ring; off-screen Share button in the a11y tree; French title on an Italian chat; /shared/<missing> returns HTTP 200; rename discards on blur.
- **All sites:**
  - no Italian UI deployed (exec/quick-ui-italian is ready, not merged);
  - /auth ignores the browser language;
  - embed off everywhere (confirm, and use a domain allowlist if turned on);
  - /embed/window renders while the embed is off;
  - revoke the test account's admin after verification.

## What remains to verify after a deploy
- Re-run the live checks on each site after main ships:
  - general site: D-5 and D1–D4;
  - finance and legal fix rows;
  - medical: dialog and .txt.
- Legal signed-in: the rest of the run (~10 questions left). Admin rows need the owner to approve "Activate Admin Access" in that session, or run them from the owner desk.
- Paid checks (upload, sources, source_images) under $3 per site; checkout needs test keys; a real Safari or WebKit check.
- Medical has no question budget left; more needs owner consent.
