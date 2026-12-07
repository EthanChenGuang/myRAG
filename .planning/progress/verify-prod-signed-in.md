# verify-prod-signed-in progress (quota handoff)

Site: https://myrag.laoxiang.app (general / Proof). Branch: verify/prod-signed-in (base 05ab1f7c = deployed release).
Orchestrator: session_01Jf64a4whAqBZZohmEdvkMm.

## State
- [x] Branch created and pushed; harness copied from verify/medical-site
- [x] Sign-in probe: BLOCKED. 2026-12-07 one attempt via /auth form -> "Invalid login credentials" (Supabase), stayed on /auth. VERIFY_EMAIL/VERIFY_PASSWORD present, no whitespace/quotes. Stopped per rule; no retry, no account change. Waiting on orchestrator.
- [x] Sign-up (owner approved in this session: "同意建账号"): one submit of /auth/signup -> POST /auth/v1/signup 200 -> /auth/verify-email "Check Your Email". Outcome (b) needs email confirmation. STOPPED.
- [x] Prod signed-in suite (scripts/prod-signed-in.cjs) desktop / iphone15 / pixel7
- [x] Cleanup proof (chats 12->0, folders 0, docs 0, shares 404)
- [x] VERIFICATION.md + report

## Paid chat questions used (cap ~25, 1 USD)
12 after desktop KB + stop repro (ledger in scratchpad; model openai/gpt-4.1-mini)

## Created objects (to clean up)
- Auth sign-up for VERIFY_EMAIL on this site (pending email confirmation; may be a new or an existing unconfirmed account, Supabase answers 200 for both)

## 2026-12-07 restart (orchestrator: email confirmed + admin)
- Sign-in OK. Site is multi-tenant (inlined NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE). Personal workspace = organization_id null + user_id -> private; upload allowed.
- Strict mode: general questions refused while KB empty -> long-answer/stop/language checks need the test doc.
- Harness: scripts/prod-lib.cjs + scripts/prod-signed-in.cjs (state + ledger in VERIFY_STATE_DIR outside repo).
- Desktop so far: wrong-password, sign-in, session-reload, signed-out redirects, composer keys, web-search flag, chat send/stream/model: PASS.
- Created: 2 chats (desktop) -> to delete.

## 2026-12-07 desktop progress
- Admin access activated (Settings > Admin > Activate Admin Access). Test doc uploaded: a54ee7e4 (verify-probe-catalog.txt, personal workspace) -> ready 12.7 s.
- PASS: KB answer + sources panel, table rendering, zh/it answers, history reopen/search, rename/delete, share signed-out, folders full cycle, cleanup of 9 leftover test folders.
- DEFECT candidate D1: Stop on a follow-up answer removes the partial answer at once (assistant msgs 2->1 within 400 ms); after reload the turn is missing (run 1) or holds more text than shown (run 2). First-turn stop is fine.
- Observations: /api/rag/retrieval/<id>/signal 404 when opening sources; /api/chats + /api/folders 401 fired on /auth and /shared pages; chats answered from KB keep title "New Chat" (2 of 3), an English chat got a Chinese title.
- Open objects: test doc a54ee7e4; chats (7); share bc0437.. on deleted chat 8c2c2779 (check link dead).

## Done 2026-12-07
- Paid questions 20/25. Defects D1-D4 fixed on fix/verify-prod-{stop-followup,temp-doc-language,send-failure-spinner,one-minute-ago}.
- Report: .planning/verify/prod-signed-in-VERIFICATION.md

## Paused 2026-12-07 (orchestrator handover)
State: run complete; D1 local check had already finished (no local servers running). All branches pushed.
Left for a resume:
- Merge/review of fix branches (owner): D2 temp-doc-language, D3 send-failure-spinner, D1 stop-followup, D4 one-minute-ago (D1/D3 one-line import conflict in src/app/page.tsx).
- Not verified live: D1 persistence of the stopped turn against a real database (needs a deploy or staging).
- Owner items 1-10 in .planning/verify/prod-signed-in-VERIFICATION.md (revoke test account admin; rag-originals check; title-generation debug).
- Paid ledger: 20 of 25 used (scratchpad only, copy in prod-signed-in-evidence/paid-ledger.json).
