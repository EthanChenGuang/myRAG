# Phase 10 (Legal domain site): live record

Plan 10-01 status: checkpoint (tasks 1 and 2 done; task 3 waits for the three Supabase variables on `rag-leg`).

Session status 2026-11-30T13:55Z: still waiting for `rag-leg` (owner checklist in `10-01-CHECKPOINT.md`). Live Vercel re-read not performed this session (no token; Vercel MCP needsAuth). Do not treat 10-01 as complete until the owner signals "rag-leg 好了" and a session with Vercel read access confirms the three variable names, git link, and production branch `legal-site-release`.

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

- framework: nextjs
- node version: 22.x
- linked repository: none returned by the connector (no git link on the project)
- production branch: not set (no git link); step 3.6 of OWNER-STEPS Part 1 not yet applicable
- deployments: none; domains: none
- Vercel Authentication (SSO protection): on, all deployments except custom domains
- environment variable names: none (the project has no variables)

waiting for the owner: Vercel variable NEXT_PUBLIC_SUPABASE_URL
waiting for the owner: Vercel variable NEXT_PUBLIC_SUPABASE_ANON_KEY
waiting for the owner: Vercel variable SUPABASE_SERVICE_ROLE_KEY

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
