# verify-medical-signed-in progress (quota handoff)
- Site: https://rag-med.laoxiang.app (medical / Proof Health), release 1b1333d8eb515e6f2870cf8b4de9a5ab06773078
- Branch: verify/medical-signed-in. Harness: .claude/skills/verify-myrag (+ live-session.cjs, supabase-proxy-check.sh)
- Preflight OK. Sign-in OK (desktop). Wrong password -> 400, "Invalid login credentials", stays on /auth.
- Account: not admin (/api/admin/check isAdmin false). Member of team "Medical Team 1" (KB: 1017 PDFs). Personal project "personal".
- BASELINE (before any write): default workspace chats 2, team chats 4, personal chats 0, folders 0, docs default 0 / personal 0.
- Chat questions sent: 0 / ~25. Spend: 0 USD / 1 USD cap.
- Created objects (to clean up): none yet
- Notes: no Italian UI language (18 offered); 403 GET /api/organizations/<team>/invites on Settings > Workspace for a member.

## 2026-12-07 ~11:50Z BLOCKER found
- Every KB question (4/4, desktop, team workspace "Medical Team 1", models Sonnet 4.5 and GPT-4.1 Mini, Italian) streams
  only the in-band error "knowledge base temporarily unavailable" after 13-18 s. Vercel runtime log (read-only, rag-med,
  dpl_2FN8EacxSow76MDCcdCLPhE52d6r): [RAG Trace] status error reason search_timeout; stages embed ok 487 ms, search
  timeout 15000 ms; tenant o:83d6f698-...; function region iad1 although vercel.json pins dub1 (Supabase eu-west-1).
- Questions sent: 4 (no generation happened; spend ~0: embeddings only).
- Created: chats from these turns? URL stayed / and chatId null -> check sidebar counts before cleanup.

## ~12:20Z desktop results so far (P = pass)
- Sign-in P, wrong password P, reload persists P. Sidebar/workspace switcher P. Settings General/Admin/Workspace view P.
- History: new chats listed P, reopen P, rename (Esc cancels, Enter commits, persists) P, pin/unpin P, delete: pending cleanup.
- Share: link created, copy P, signed-out /shared view P (read-only, no composer). No revoke control (only delete chat).
  DEFECT: Share dialog cannot be closed with Escape and has no close button (dialog.tsx onEscapeKeyDown always
  preventDefault). Fix delegated -> fix/verify-medical-dialog-escape (agent running).
- Folders: create, rename, move in, remove from folder, delete (confirm closes on Esc) P. Folder org_id null -> shows in every workspace (observation). Copy nit "1 chats". Delete-folder confirm has no role=dialog (a11y nit).
- Composer (live, /api/chat stubbed in browser): 21/21 P desktop. Phones running.
- Theme P (persists), incognito P (no chat saved, aria-pressed), language es switch + revert P.
- KB answers: BLOCKED (search_timeout). Questions sent 5 (+ stubbed turns cost 0).
- Pre-existing chat ids saved in scratchpad preexisting.json (default 2, team 4, personal 0). Cleanup = everything else.

## ~12:35Z
- KB intermittent: search stage 10.8-12.7 s when ok, 15 s timeout otherwise (5/7 traces). Orchestrator informed twice.
- Answer quality (desktop, Sonnet 4.5): Italian answer with 9 citation chips [S1..S6], sources panel (file, page, snippet) P;
  source links not shown (feature off) NV; out-of-KB -> strict Italian refusal P; follow-up "E nei bambini sotto i 12 anni?"
  -> refusal (no condense; owner item); English question -> Italian refusal (no translate; owner item).
- Phones: real turns answered (Pixel 7 31 s, iPhone 28 s), Sources pill, no overflow P. Desktop real Stop P.
- Composer 21/21 on desktop, Pixel 7, iPhone 15 (chat stubbed in browser).
- Phone flows P on both: drawer, row menu 44x44 visible, rename (Enter), share via toolbar menu + signed-out view, settings fit, theme.
- Defect fixes: fix/verify-medical-dialog-escape d6c88155 (done); fix/verify-medical-temp-txt-attachment (agent running).
- Harness gotcha: Playwright response.body() of the SSE stream shows double-encoded UTF-8; the page renders correctly.
- Questions 16/25.

## ~12:50Z PAUSED by orchestrator (DB IO throttled). No live requests after 12:45Z.
- Cleanup done and proven (counts back to baseline). Report: .planning/verify/medical-signed-in-VERIFICATION.md.
- Fix branches: fix/verify-medical-dialog-escape d6c88155, fix/verify-medical-temp-txt-attachment 81e810bf.
- Questions 16/25, est. ~0.20 USD. Open live rows (NV) can resume when the orchestrator allows.
- 12:28Z late-delivered orchestrator msgs: admin granted; stop KB retries (11 sent before delivery). Admin rows pending resume.
- 12:31Z-12:40Z run 2: KB 7/7 answered after DB upgrade; admin rows P x3; voice button hit once by script bug (500, no session); cleanup back to baseline; questions 24/25.
- 14:26Z timing check (dpl_CgLYfraAXYBwohP97adwxhzEfU7e, lexical on, DB Small): 1 Italian KB question, desktop. embed 496 ms, search 1908 ms (dense 75 + lexical 75), rerank 446 ms, retrieval 3300 ms, generation 8069 ms, server total 11397 ms, client 15.1 s; TTFT not readable (trace line truncated in log view). 20 citation chips, status ok. Chat deleted; counts back to baseline (2/4/0, folders 0). Questions 25/25.
