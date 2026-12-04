# Phase 10 (Legal domain site): live record

Plan 10-01 status: checkpoint (tasks 1 and 2 done; task 3: the three Supabase variables and the git link are verified on 2026-12-04; the production branch is not `legal-site-release`, so task 3 waits for the owner).

Session status 2026-12-04T00:25Z: `rag-leg` re-read after "rag-leg 好了": variables and git link present; production branch waits for the owner (see task 3). the Vercel verification line of task 3 is written only once the production branch is `legal-site-release`.

## Projects

projects created by owner request: 2026-11-30 (both projects were created by the orchestrator session at the owner's in-person request in the dispatch session on 2026-11-30, not clicked by the owner; plan 10-01 assumed the owner would create them, deviation D-01 recorded in 10-01-CHECKPOINT.md)

- Supabase project: `myrag-legal`, organisation `ChenGuang's Org` (Pro), reference sha256 prefix `aa0159ea` (plain reference in the ledger), created_at 2026-11-30T09:59:54Z per the Management API
- Vercel project: `rag-leg` (team of `rag-med`), created 2026-11-30

## Access check (task 2)

project status: ACTIVE_HEALTHY
region: eu-west-1
Postgres version: 17.12.0.002
organisation plan: pro

The token lists exactly two projects (`myrag-medical`, `myrag-legal`); the production project is not listed.

access verified

## Vercel project facts (task 3)

Re-read 2026-12-04T00:19Z (read-only, Vercel connector; env names only, no decrypt), after the owner said "rag-leg 好了" in the orchestrator session.

- framework: nextjs
- node version: 22.x
- linked repository: github `EthanChenGuang/myRAG` (from the team's linked-project list; `get_project` returns no git fields)
- production branch: not readable through the connector. Evidence: deployment `dpl_J5cnFo4vE5byqm5TU9QgsNXZukp7` (created 2026-12-04T00:18:50Z, source git) has target `production` and was built from branch `ops/orchestrator-briefs` (commit 69cc94aa); Vercel builds for the production target only from the production branch, so at 00:18:50Z the production branch was not `legal-site-release`. Not `main` either (step 3.6 does not apply).
- deployments: two git-triggered builds that no session started: production from `ops/orchestrator-briefs` (BUILDING at 00:19Z) and preview from `exec/08-python-retrieval` (QUEUED). Not cancelled, not touched (this plan makes no deployment call).
- domains: the default `rag-leg-*.vercel.app` aliases only; no custom domain
- Vercel Authentication (SSO protection): on, all deployments except custom domains
- environment variable names: NEXT_PUBLIC_SUPABASE_URL (plain; production, preview, development), NEXT_PUBLIC_SUPABASE_ANON_KEY (plain; production, preview, development), SUPABASE_SERVICE_ROLE_KEY (sensitive; production, preview)
- the URL variable names the legal project (its reference matches the sha256 prefix `aa0159ea`; checked by the session, not written here)

supabase variables present: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY

Deviation D-02: SUPABASE_SERVICE_ROLE_KEY has no Development target. Vercel does not allow a sensitive variable on Development. Task 3 asks for the three names on the project, and they are there, so the check is met; the owner checklist line "Production, Preview and Development" is not met for this one name. Recommendation: keep it so. A local run reads the key from its own `.env.local` (`vercel env pull` will not bring it); do not store the service role key as a non-sensitive variable to reach Development.

waiting for the owner: production branch legal-site-release (Settings → Git → Production Branch; the 00:18:50Z production build came from `ops/orchestrator-briefs`)

## Decisions

decision 1: approve [owner 2026-11-29 about 23:33Z, in the dispatch session, words "批准Legal", relayed by the orchestrator: plan set v2 approved]
decision 2: Micro [decided 2026-11-28]
decision 3: (a) [decided 2026-11-28]
decision 7: (a) [decided 2026-11-28]
decision 12: approved [decided 2026-11-28]
decision 13: multi-tenant [decided 2026-11-28]
decision 45: (a) [decided 2026-11-29]
decision 41: (a) [decided 2026-11-29]

## Owner answers of 2026-11-30

decision 4: leave out [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator]
decision 6: planner's list reviewed by the owner [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator]
decision 8: (a) [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator]
decision 10: email and password only [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator]
decision 11: copy from rag-med [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator]
decision 19: (a) [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator]
decision 24: approve the first three (real set 10-13, dictionary samples and abbreviation table 10-22, prompt and notice 10-16); options (i) to (iii) decided later [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator]
decision 25 (public-dev): not approved [owner 2026-11-30 10:31Z, "按建议", relayed by the orchestrator: the orchestrator's cap proposal of 2026-11-29 (total $67), not the plan's $141.50 recommendation]
decision 25 (public-test): approved [owner 2026-11-30 10:31Z, "按建议", relayed by the orchestrator: the orchestrator's cap proposal of 2026-11-29 (total $67), not the plan's $141.50 recommendation]
decision 25 (index-l): approved [owner 2026-11-30 10:31Z, "按建议", relayed by the orchestrator: the orchestrator's cap proposal of 2026-11-29 (total $67), not the plan's $141.50 recommendation]
decision 25 (site-arms): approved [owner 2026-11-30 10:31Z, "按建议", relayed by the orchestrator: the orchestrator's cap proposal of 2026-11-29 (total $67), not the plan's $141.50 recommendation]
decision 25 (terminology): approved [owner 2026-11-30 10:31Z, "按建议", relayed by the orchestrator: the orchestrator's cap proposal of 2026-11-29 (total $67), not the plan's $141.50 recommendation]
decision 25 (prompt): not approved [owner 2026-11-30 10:31Z, "按建议", relayed by the orchestrator: the orchestrator's cap proposal of 2026-11-29 (total $67), not the plan's $141.50 recommendation]
decision 25 (ft-pilot): not approved [owner 2026-11-30 10:31Z, "按建议", relayed by the orchestrator: the orchestrator's cap proposal of 2026-11-29 (total $67), not the plan's $141.50 recommendation]
decision 25 (ft-stage1): not approved [owner 2026-11-30 10:31Z, "按建议", relayed by the orchestrator: the orchestrator's cap proposal of 2026-11-29 (total $67), not the plan's $141.50 recommendation]
decision 25 (query-vectors): not approved [owner 2026-11-30 10:31Z, "按建议", relayed by the orchestrator: the orchestrator's cap proposal of 2026-11-29 (total $67), not the plan's $141.50 recommendation]
decision 25 (gpu): not approved [owner 2026-11-30 10:31Z, "按建议", relayed by the orchestrator: the orchestrator's cap proposal of 2026-11-29 (total $67), not the plan's $141.50 recommendation]
decision 25 (scorecard): approved [owner 2026-11-30 10:31Z, "按建议", relayed by the orchestrator: the orchestrator's cap proposal of 2026-11-29 (total $67), not the plan's $141.50 recommendation]
decision 25: recorded per cap
decision 26: (b) [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator]
decision 27: deferred [owner 2026-11-30 11:24Z in the orchestrator chat, words "按建议", relayed by the orchestrator: no provider chosen; when plan 10-18 needs the GPU run and only if the `gpu` cap is approved, a session compares RunPod Secure Cloud and Lambda with current quotes and the owner decides]
decision 25: final USD 67 [owner 2026-11-30 11:24Z in the orchestrator chat, words "按建议", relayed by the orchestrator: the cap lines above stand; each not-approved cap can be requested separately when its plan needs it]
decision 28: (a) [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator]
decision 29: (a) [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator]
decision 32 (i) E-01: yes [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator] (recommendation: yes for verified rows; a row is used only when it is also verified in the egress register, G5-10)
decision 32 (i) E-02: yes [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator] (recommendation: yes for verified rows; a row is used only when it is also verified in the egress register, G5-10)
decision 32 (i) E-03: yes [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator] (recommendation: yes for verified rows; a row is used only when it is also verified in the egress register, G5-10)
decision 32 (i) E-04: yes [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator] (recommendation: yes for verified rows; a row is used only when it is also verified in the egress register, G5-10)
decision 32 (i) E-05: yes [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator] (recommendation: yes for verified rows; a row is used only when it is also verified in the egress register, G5-10)
decision 32 (i) E-06: yes [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator] (recommendation: yes for verified rows; a row is used only when it is also verified in the egress register, G5-10)
decision 32 (i) E-08: yes [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator] (recommendation: yes for verified rows; a row is used only when it is also verified in the egress register, G5-10)
decision 32: recorded per row
decision 34: (a) [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator]
decision 35: (a) [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator]
decision 36: (a) [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator]
decision 38: (a) [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator]
decision 43: (a) [owner 2026-11-30 10:31Z in the dispatch session, words "按建议" (as recommended), relayed by the orchestrator]

Note: with `ft-pilot`, `ft-stage1` and `gpu` not approved, the fine-tune arms are recorded as not run (rule V-11), so decisions 26, 28 and 29 have no step to act on until those caps are approved; with `prompt` and `public-dev` not approved those arms are recorded as not run.

## Asked later

At the plan named in the Blocks column of OWNER-STEPS Part 3: 20, 21, 22, 23, 30, 31, 33, 37, 39, 40, 42, 44; 46 only after a plan has stopped (rule V-14); 32 part (i) row E-07 at plan 10-18; 32 part (ii) at plan 10-20.
