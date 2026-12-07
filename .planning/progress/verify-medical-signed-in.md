# verify-medical-signed-in progress (quota handoff)
- Site: https://rag-med.laoxiang.app (medical / Proof Health), release 1b1333d8eb515e6f2870cf8b4de9a5ab06773078
- Branch: verify/medical-signed-in. Harness: .claude/skills/verify-myrag (+ live-session.cjs, supabase-proxy-check.sh)
- Preflight OK. Sign-in OK (desktop). Wrong password -> 400, "Invalid login credentials", stays on /auth.
- Account: not admin (/api/admin/check isAdmin false). Member of team "Medical Team 1" (KB: 1017 PDFs). Personal project "personal".
- BASELINE (before any write): default workspace chats 2, team chats 4, personal chats 0, folders 0, docs default 0 / personal 0.
- Chat questions sent: 0 / ~25. Spend: 0 USD / 1 USD cap.
- Created objects (to clean up): none yet
- Notes: no Italian UI language (18 offered); 403 GET /api/organizations/<team>/invites on Settings > Workspace for a member.
