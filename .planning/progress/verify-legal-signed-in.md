# verify/legal-signed-in progress (handoff)
- 2026-12-07 run 1: blocked by session proxy injecting a Supabase secret key (see VERIFICATION.md history). 0 questions.
- 2026-12-07 run 2 (environment "myRAG site verify"): proxy preflight `supabase-proxy-check.sh qxtrsysycjypvnamozzt` = OK.
  Sign-in with the test account: PASS (desktop, 11.4 s to `/`). Account exists; not admin (as far as known).
  Paid questions: 0/25. Spend: 0 USD. Created: nothing yet.
  Scratch driver (not committed): scratchpad live/signin.cjs + probe.cjs; storage state stays in scratchpad.
- Tenant facts (counts only): multi-tenant; no personal workspace; 3 teams owned by the test account, each with 2 members;
  current team c9c1d6fe holds 677 docs (legal corpus). No space is private to the test account -> NO upload (rule).
  Baseline own rows: chats 0, folders 0, documents (default list) 0. isAdmin false.
- Desktop questions so far: 7/25 (q1 it KB, q2 it follow-up, q3 en out-of-KB follow-up -> error event "KB temporarily
  unavailable" (it) at ~T+0 of answer-q3, q4 fresh en out-of-KB -> strict refusal (it), q5 it KB (ragTraceId +
  documentSources), q6 it out-of-KB follow-up -> refusal, q7 en out-of-KB follow-up -> refusal). q3 not reproduced (2 tries).
- Candidate defects: (A) one-off KB-unavailable on a follow-up (q3); (B) sidebar title generated in Lithuanian for an
  Italian chat. Created so far: 3 chats (to delete at the end).
- Harness: scripts/live-signed-in.cjs (stubbed answers; own rows via /api/chats?organization_id=<current>, /api/folders);
  lib.cjs reuses VERIFY_STATE_DIR/state-<device>.json (scratchpad only). shell.cjs account button matches the email.
- Desktop: live-signed-in 15/15 P, shell 15/17 (web search + image mode not offered on this site), composer 20/21
  (mobile-send = phone-only). Pixel 7: live-signed-in 15/15 P after harness fixes.
- More candidate defects: (C) sign-in fires /api/chats + /api/folders before the session cookie -> two 401s on every sign-in;
  (D) relative time shows raw key `oneMinuteAgo` (missing in all 21 translation files; main too) -> fix branch;
  (E) Settings shows an "Admin" tab to a non-admin (to check).
- iPhone 15: harness row lookup fixed (sidebar rows only). DEFECT F (confirmed, real): phone drawer, tapping a chat row's
  "More options" that lies over the composer's voice button opens the menu on pointerdown (Radix sets body
  pointer-events:none) and the synthesized click lands on "Use voice mode" (pointer-events:auto) -> voice token request.
  On this site the server answered 500 "voice not set up" (no session). Probe evidence: events pointerdown/pointerup/
  touchend on More options, click on Use voice mode. Not fixed on main.
- Pixel 7 composer: enter-sends + type-while-streaming fail = touch Enter sends; fixed on main 9e204b31, not deployed.
- Sign-in 401s (C): fixed on main (sidebar canLoadChats), not deployed.
- Workspace selected after a fresh sign-in varies (Legal index / Isolation check / Eval reference seen).
- 2026-12-07 handover (orchestrator: stop, clean up, pause). Paid questions 15/25, est. < 0.50 USD. Cleanup proven:
  chats 18+21+24 -> 0, folders 3 -> 0, documents none created. Fix branches: row-menu-tap-through 7087dd78,
  sidebar-chats-race 29997923, one-minute-ago e39c92f1, title-language 33d9a165 (none deployed). Admin rows NV
  (permission classifier refused "Activate Admin Access"). Report: .planning/verify/legal-signed-in-VERIFICATION.md;
  resume note: .planning/verify/legal-signed-in.continue-here.md.
