# Orchestrator handover, 2026-12-07 ~13:35Z (PAUSED for account switch)

Previous orchestrator: session_01Jf64a4whAqBZZohmEdvkMm (account at 7% quota). Ledger: handoff/ledger/cloud-sessions.md on this branch (ops/orchestrator-briefs). Skill: .claude/skills/gsd-orchestrator (read reference/prompt-templates.md). Reply to the owner in brief Chinese.

## Binding rules (unchanged)
- Only the owner's own words in the executing session approve paid/live/migration/deploy steps. Each prod/site deploy needs explicit owner consent. No signatures on the owner's behalf.
- Never read or use SUPABASE_SERVICE_ROLE_KEY; never read secret env values (names only); never print VERIFY_* values; no secrets in chat or git; the owner's email never goes into git or external requests.
- Supabase writes only in owner-desk sessions with the owner's approval there. Owner decision 2026-12-07: the execute_sql allow rule is NOT merged (branch ops/admin-grant-verify must not merge).
- No fork, no force-push; never push executor branches to *-site-release; the orchestrator fast-forwards a release branch only with owner deploy consent. GitHub via `gh api` REST only. Merge PRs only when all checks are green.
- Never call the medical DB "EVAL". The legal corpus is never committed.
- Paid steps < $3 with an estimate may run automatically; no release-gate or nightly runs.
- Archive only own children, idle, unpushed_work=false. Use priority "now" for urgent messages to busy sessions.
- Test rules (owner "同意测试规则"): the test account only, $1 and ~25 questions per site, private uploads only, cleanup proven, evidence = ids/counts/pass-fail.

## Sites
| Site | Vercel project | Supabase ref | Release branch | Deploys |
|---|---|---|---|---|
| myrag (general) | prj_3cwM4FgAY5E2iqf7EBicZ9vXTecQ | ppvywaxrycaxrtrrditl | prod-site-release | manual |
| rag-med | prj_IT8cHCr5fWy1BpxF0eHUlaUFAxL1 | fsgaeysipkukqoocgzbx | medical-site-release | manual |
| rag-leg | prj_AZnsLF0LGy83cIqWAv7lqfLVvsgw | qxtrsysycjypvnamozzt | legal-site-release | auto on push |
| rag-fin | prj_RGcXefUT6cybdAjoeWvzSAsJZys2 | muqcvcufvtfwhmrhqdjc | finance-site-release | auto on push |
Vercel team team_tHRDIP8AtALXIH4nKvMjUBwg. create_deployment body: {name, project, target:"production", gitSource:{type:"github", org:"EthanChenGuang", repo:"myRAG", ref, sha}}.

## PAUSE STATE (13:35Z, owner ordered an immediate pause)
- **rag-med deploy** dpl_CXjZqeMcx1DGYiYw3hBLcYRhw3Wn at 5ad314b87 is **READY** (dub1, aliased to rag-med.laoxiang.app). To do: check runtime logs for no startup coverage timeout and for search latency.
- **UPDATE 13:33Z: the medical purge FINISHED.** med-b2/c2/d2 have 0 rows. Remaining document_chunks rows are all legacy: 83d6 34,977, 71bd 14,877, c93a 750 = 50,604 (was 286,455). Still TO DO, already covered by the owner's 执行 (exact SQL in ops/admin-grant-verify @1d5cc444, .planning/handoffs/2026-12-07-owner-desk-admin-and-medical-db.md): REINDEX INDEX CONCURRENTLY HNSW (1225 MB now) and lexical GIN (71 MB), VACUUM (ANALYZE) public.document_chunks, rag_lexstats_check(83d6). Run them in a NEW owner-desk session; tell the owner and get 执行 confirmed there.
- (superseded) Medical purge was stopped mid-run at the owner's order. The three profiles are already RETIRED (search no longer reads them). Part of the rows are deleted. Each batch is atomic, so no half-deleted state remains.
  - Resume doc: `.planning/handoffs/2026-12-07-owner-desk-admin-and-medical-db.md` on branch `ops/admin-grant-verify` ("进行中：medical 清理" section; script commit cbcd5cf6 or later).
  - Before resuming, recount the remaining rows read-only.
  - Resume runs in an owner-desk session only, with the owner saying 执行 there.
  - After the deletes: REINDEX INDEX CONCURRENTLY (embedding, lexical, btree), VACUUM (ANALYZE) public.document_chunks, rag_lexstats_check for 83d6.
  - Purge parameters: rag_chunking_purge_batch(<tenant>, 'profile', <id>, 'general', NULL, <after>, 20, true). Loop until has_more=false. On a Management API 502, wait 30 s and retry.
- **All children told to /gsd-pause-work, push, and reply with shas** (13:33Z): legal 55Bs → verify/legal-signed-in, finance 1Mz3 → verify/finance-signed-in, prod tgr2 → verify/prod-signed-in + fix/verify-prod-*, H3hj → ops/admin-grant-verify. Their replies may not have arrived. Read each branch's progress file / pause note (`.planning/progress/*`, `.continue-here` / HANDOFF from gsd-pause-work) instead of trusting the sessions.
- Old-account sessions are likely invisible from the new account. Work from branches.
- All of the old orchestrator's scheduled self-checks are deleted.

## In flight before the pause (historical)
1. rag-med deploy 5ad314b87: READY (see above).
2. **Medical purge**: the owner desk session_01Jf64a3H3hj4UN9PpBFcKTg has a report-first plan, dry-run done, waiting for the owner's "执行" IN THAT SESSION.
   - Retire med-b2-fixed2048, med-c2-struct2048, med-d2-qrd2048 (no blockers).
   - Purge ≈235,851 chunk rows (82%), per tenant 83d6/71bd per profile, batches of 50.
   - Then REINDEX CONCURRENTLY the embedding, lexical and btree indexes, VACUUM ANALYZE, and rag_lexstats_check for 83d6.
   - Failed versions are protected (retryable jobs), so they are not purged; recommend leaving them.
3. **Medical DB** upgraded to ci_medium (~$60/mo) at 12:31Z. A reminder to downgrade to Small around 12-14 is in H3hj. RAG_LEXICAL_SEARCH=false on rag-med production (the preview entry is still true).
4. **Verifiers**:
   - legal session_01Jf64a55BseEAGxoRkrFhM5: running; allowed to select its own team c9c1d6fe.
   - finance session_01Jf64a1Mz3khzPU1jnGNfZ7: idle/review_ready; read its final report.
   - prod session_01Jf64a4tgr2rrnoVzvaE6hj: DONE, report verify/prod-signed-in 5bb92243; it may still be checking D1 locally.
   - medical session_01Jf64a5vBf3ziKvwfxPFENB: DONE, 6faabdfd; pushed; local-only gitignored artifacts keep unpushed_work=true, so it is not archived.
5. **Owner desk** H3hj also holds:
   - train99-live.sql (1037–1039 on 4 DBs), to run after medical is stable;
   - proposed P1/P1b function timeouts (.planning/debug/medical-search-timeout-proposed.sql), not applied.

## Train 100 queue (none started; start a builder ci/merge-train-100 off main)
- Phase 8/9 plans: 08-25, 08-26, 09-09…09-13, 09-18, 09-19 (delete its as_of guard in src/app/api/internal/rag/run/route.ts), 09-25…09-27.
- Quick and debug branches: fix/sidecar-pytest-order 954c1285, exec/quick-p521-baseline, brand-proof (5 branches), Italian UI quick, fix/medical-search-timeout a116a52b, ops/supabase-access-rule c060b166c (access rule only).
- Verify fixes:
  - prod: fix/verify-prod-stop-followup cc8cd107, -temp-doc-language 0926a578, -send-failure-spinner 136c770c, -one-minute-ago e1633c8d;
  - medical: fix/verify-medical-dialog-escape d6c88155, -temp-txt-attachment 81e810bf;
  - finance and legal: fix/verify-finance-*, fix/verify-legal-* (read their reports).
  - Dedupe the overlapping temp-upload, oneMinuteAgo and stop fixes.
- Migration numbers: 1037–1040, 1042 and 1043 are taken; the next free numbers are 1041, then 1044.

## Owner items (give a recommendation for each)
- Medical: keep Medium until the purge, then downgrade; pin functions to dub1 (the "iad1" in logs is the request edge; verify); English questions answered in Italian (supported-languages policy); no Italian UI deployed; voice/LiveKit keys missing (hide voice or configure); /config-ui 500 → rewrite to 404; admin document button needs an aria-label.
- General: logout is global across devices; KB chats titled "New Chat" or in the wrong language (/gsd-debug); retrieval-signal POST 404; 401 noise before a session exists; confirm the rag-originals object of the deleted test doc is gone; ship main's touch-Enter fix.
- Legal: a random team is selected after sign-in.
- All: revoke the test account's admin after verification; Italian UI and the finance default language; 401 fix deploy.

## Self-check
A one-shot send_later trig_01SzGTrvsLNkRBLG7yJ1zoV1 fires into the OLD session at 13:31Z. The new orchestrator should arm its own ~20-min self-check.

## Cloud environments to recreate in the new account (names only; the owner re-enters values in claude.ai → Code → Environments)

### Environment "myRAG" (orchestrator, owner desk, executors). Network: unrestricted. No setup script.
Environment variables:
- MYRAG_EVAL_ANTHROPIC_KEY: the only key for Anthropic calls (golden_review judges).
- NEXT_PUBLIC_SUPABASE_URL
- SEC_EDGAR_USER_AGENT: generic client string, no personal email.
- VERIFY_EMAIL, VERIFY_PASSWORD: test account (never print).
- Recommended NOT to recreate: ANTHROPIC_API_KEY (the rule requires it unset for Anthropic calls) and SUPABASE_SERVICE_ROLE_KEY (never read or used; it caused the "Forbidden use of secret API key in browser" verify failures). If the owner wants them anyway, sessions must still never use them.

Network secrets (host → header, name):
| Host | Header | Purpose |
|---|---|---|
| api.supabase.com | Authorization | Supabase Management API token (Pro org: medical + legal); the owner desk needs it |
| api.vercel.com | Authorization | Vercel token |
| api.openai.com | Authorization | OpenAI key |
| openrouter.ai | Authorization | OpenRouter key |
| api.deepinfra.com | Authorization | DeepInfra (medical eval) |
| api.voyageai.com | Authorization | Voyage (medical eval) |
| backboard.railway.com | Authorization | Railway account token (sidecar) |
| fsgaeysipkukqoocgzbx.supabase.co | apikey | medical storage read (eval-proxy-read) |
| muqcvcufvtfwhmrhqdjc.supabase.co | apikey | finance storage upload |
| qxtrsysycjypvnamozzt.supabase.co | apikey | legal storage backup |
| rag-med.laoxiang.app | x-rag-eval-secret | rag-med production RAG_EVAL_SECRET |

### Environment "myRAG site verify" (signed-in site verifiers only). Network: limited, with package managers and MCP servers allowed. No secrets.
- Allowed hosts: myrag.laoxiang.app, rag-med.laoxiang.app, rag-leg.laoxiang.app, rag-fin.laoxiang.app, ppvywaxrycaxrtrrditl.supabase.co, fsgaeysipkukqoocgzbx.supabase.co, qxtrsysycjypvnamozzt.supabase.co, muqcvcufvtfwhmrhqdjc.supabase.co
- Variables: VERIFY_EMAIL, VERIFY_PASSWORD
- Repository: EthanChenGuang/myRAG
- No network secrets, on purpose: the preflight scripts/supabase-proxy-check.sh must print OK.

### Connectors to reconnect on the new account
Vercel (team team_tHRDIP8AtALXIH4nKvMjUBwg), Supabase (general project ppvywaxrycaxrtrrditl; the others go through the Management API token), GitHub (repo EthanChenGuang/myRAG, Claude GitHub App installed), Google Drive/Docs if used.
