---
phase: 10-legal-domain-site
plan: 01
checkpoint: human-action
task: 3
blocker: none
status: resolved
---

# CHECKPOINT: human-action (10-01, Task 3 of 3)

**Progress:** the parts that need no owner answer are done: the operations log (`eval/reports/phase-10-live/operations.md`), the README structure with the project facts (`eval/reports/phase-10-live/README.md`), the access check (task 2) and the Vercel read (task 3). Task 1 waits for the owner's answers to the decisions listed below; task 3 also waits for the three Supabase variables on `rag-leg`.

## Done

- D-01 (deviation from the plan text): the plan says the owner creates both projects and no session does. In fact both were created by the orchestrator session at the owner's in-person request in the dispatch session on 2026-11-30. Recorded that way in the README (`projects created by owner request: ...`); the README does not claim the owner clicked them.
  - Supabase `myrag-legal`: organisation `ChenGuang's Org` (Pro), eu-west-1, Micro, ACTIVE_HEALTHY, Postgres 17.12.0.002. The Management API reports `created_at` 2026-11-30T09:59:54Z (the orchestrator's brief said 10:31Z; the API value is recorded).
  - Vercel `rag-leg`: nextjs, node 22.x, no git link, no production branch, no deployment, no domain, no environment variable; Vercel Authentication on for all deployments except custom domains.
- Access (task 2): the proxy token lists `myrag-medical` and `myrag-legal` only; production is not listed. Three read-only GETs, all 200. `access verified` written.
- Vercel (task 3): two read-only connector calls (project, env names without decrypt). `vercel verified` NOT written: the three Supabase variables are missing, recorded as `waiting for the owner: Vercel variable <name>` (rule V-14). The plan forbids this session from setting a variable, and the values are keys the session must not read.
- Decisions recorded without asking: 1 = approve (owner, 2026-11-29 about 23:33Z, "批准Legal", relayed); 2, 3, 7, 12, 13 [decided 2026-11-28]; 41, 45 [decided 2026-11-29].
- No paid call, no write call, no key read or printed, PROD and medical not touched.

## Update 2026-11-30 10:34Z

- Task 1 done: the owner answered "按建议" at 10:31Z in the dispatch session (relayed by the orchestrator). Every asked decision is recorded with the plan's recommendation, except decision 25, which follows the orchestrator's 2026-11-29 cap proposal ($67: site-arms, index-l, scorecard, public-test, terminology approved; the other six not approved), and decision 27, recorded `open` because the plan recommends two hosts. Task 1 verify: pass.
- Task 2 verify: pass.
- Task 3: re-read at 10:33Z, `rag-leg` still has no environment variables. Verify fails as expected; the plan waits (rule V-14).

## Update 2026-11-30 11:21Z (resume after the account switch)

- Status: still blocked. Nothing on `rag-leg` could be re-read: this session's Vercel connector is not authenticated (needsAuth), the Vercel API answers 403 without a token, and GitHub carries no Vercel status or deployment for any project (the sites deploy from the CLI), so a git link cannot be seen from GitHub either. No call was made to Vercel or the Management API, so the operations log is unchanged. Last real read: 10:33Z, no variables.

## Owner checklist

Vercel project `rag-leg` (`prj_AZnsLF0LGy83cIqWAv7lqfLVvsgw`), in the team that owns `rag-med`. Pages: `https://vercel.com/<team-slug>/rag-leg/settings/environment-variables` and `https://vercel.com/<team-slug>/rag-leg/settings/git`, where `<team-slug>` is the part after `vercel.com/` in the `rag-med` dashboard URL.

1. [ ] Environment Variables: add for Production, Preview and Development, values from the Supabase dashboard → `myrag-legal` → Project Settings → API (never paste them into a chat):
   - `NEXT_PUBLIC_SUPABASE_URL` (Project URL)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (anon / publishable key)
   - `SUPABASE_SERVICE_ROLE_KEY` (service role key, mark Sensitive)
2. [ ] Git: Connect Git Repository → GitHub → `EthanChenGuang/myRAG`.
3. [ ] Git, same page, right after step 2: Production Branch = `legal-site-release` (the branch must not exist; do not create it).
4. [ ] Leave Deployment Protection → Vercel Authentication on. No deploy is needed for 10-01.
5. [ ] So a session can do the re-check: connect the Vercel connector for the account that runs the next session (Cursor desktop IDE → MCP → Vercel → authenticate), then say "rag-leg 好了".

## Owner decisions of 2026-11-30 11:24Z

Owner in person in the orchestrator chat, 2026-11-30 12:24 Europe/Berlin (11:24Z), words "按建议", relayed by the orchestrator. No question to the owner is open for 10-01.

- decision 25: FINAL USD 67 [owner 2026-11-30 11:24Z, relayed]: approved site-arms ($10), index-l ($3), scorecard ($45), public-test ($4), terminology ($5); not approved public-dev, prompt, ft-pilot, ft-stage1, query-vectors, gpu. Each not-approved cap can be requested separately when its plan needs it. The cap lines in the README stand unchanged.
- decision 27: deferred [owner 2026-11-30 11:24Z, relayed]: no provider chosen. Only when plan 10-18 actually needs the GPU run, and only if the `gpu` cap is approved, a session compares RunPod Secure Cloud and Lambda with current quotes and the owner decides.
- Blocker unchanged: the orchestrator read `rag-leg` at 11:22Z, 0 environment variables. The owner checklist above is still open.

## Update 2026-11-30 13:55Z (Cursor Cloud continuation, orchestrator bc-a06a04c1)

- Status: **still blocked** on the owner checklist (three Supabase env names, GitHub link, Production Branch `legal-site-release`).
- Re-check method: this session has no Vercel MCP auth (`needsAuth`); `VERCEL_TOKEN` is unset in the environment. `gh api` to `https://api.vercel.com/v9/projects/prj_AZnsLF0LGy83cIqWAv7lqfLVvsgw` returned HTTP 403 `missingToken:true` (not verified live; last recorded read remains 2026-11-30T10:33:20Z, zero env names). GitHub REST (`deployments`, Pages) does not expose Vercel git link for this repo (empty / 404).
- Owner decisions: decision 25 final USD 67 and decision 27 deferred are already in `eval/reports/phase-10-live/README.md` at commit `b8b53e110`; no new owner input required.
- **10-01-SUMMARY.md:** not written (blocker open; rule V-14).
- Executor session: `bc-8ff541ee-8339-50c8-bbbf-777462df0c35` (https://cursor.com/agents/bc-8ff541ee-8339-50c8-bbbf-777462df0c35).

## Update 2026-12-04T00:25Z (Claude Code cloud executor, after "rag-leg 好了")

- Read-only re-read of `rag-leg` through the Vercel connector (five GETs, logged in operations.md; env names without decrypt). Orchestrator and owner writes of 2026-12-04 copied into operations.md from the orchestrator ledger.
- Checklist 1 (variables): done. `supabase variables present: ...` written. SUPABASE_SERVICE_ROLE_KEY has production and preview only: Vercel refuses sensitive variables on Development. Recorded as deviation D-02; recommendation: keep it sensitive, local runs use their own `.env.local`.
- Checklist 2 (git): done, `EthanChenGuang/myRAG`.
- Checklist 3 (Production Branch = `legal-site-release`): NOT met. Production build `dpl_J5cnFo4vE5byqm5TU9QgsNXZukp7` (00:18:50Z) has target production and branch `ops/orchestrator-briefs`, so the production branch was `ops/orchestrator-briefs` (or another non-`legal-site-release` value) at that time. README: `waiting for the owner: production branch legal-site-release`. Task 3 verify fails by design (no Vercel verification line).
- Side effect of the git link: every push to any branch now builds `rag-leg` (a preview from `exec/08-python-retrieval` was queued at 00:19:08Z), and those builds get the legal Supabase URL, anon key and (preview) service role key. SSO protection is on for all non-custom domains. Not cancelled and nothing changed by this session. Recommendation for the owner: set Production Branch to `legal-site-release`, and consider Settings → Git → Ignored Build Step (e.g. build only `legal-site-release`) or remove the service role key from Preview until 10-02 needs it.
- Checklist 4: SSO protection still on. Checklist 5: done (connector works).
- 10-01-SUMMARY.md: not written (rule V-14; one owner item open).

Owner checklist now: only item 3 (Production Branch = `legal-site-release`), plus the optional Ignored Build Step recommendation.

## Update 2026-12-04T00:35Z: resolved

- Owner set Production Branch Tracking = `legal-site-release` (about 00:30Z, "保存好了", relayed). The orchestrator first set the build rule `exit 0` and pushed `legal-site-release` = `main` `20c6b1f8` because Vercel refused a branch that did not exist (deviation D-03). Re-read 00:29:37Z: builds from `ops/orchestrator-briefs` after 00:18:50Z all have target preview; branch exists. `vercel verified` written; all three task verifies pass; 10-01-SUMMARY.md written.

## Resume

The continuation run (decisions already written) writes each answer as `decision N: <option> [owner <UTC time>, relayed]` (decision 25 as eleven cap lines plus `decision 25: recorded per cap`; decision 32 (i) as seven row lines plus `decision 32: recorded per row`), removes the "Waiting for the owner" list, re-reads `rag-leg` and writes `supabase variables present: ...` and `vercel verified` once the names are there, runs the three task verifies and writes 10-01-SUMMARY.md.
