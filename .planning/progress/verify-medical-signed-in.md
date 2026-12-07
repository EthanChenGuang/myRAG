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
