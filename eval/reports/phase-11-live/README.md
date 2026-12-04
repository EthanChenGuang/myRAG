# Phase 11 (Finance domain site): live record

Plan 11-01 status: done 2026-12-04 (tasks 1, 2 and 3; summary in 11-01-SUMMARY.md). Executed from plan head 2fcbc29e on branch exec/11-01.

## Projects

owner word received: create finance projects [owner 2026-12-04T15:48, typed in session session_01Jf64a2yQnx6WCL8GTHNn61]
supabase project created by: session at the owner's word [2026-12-04T17:27, word "create finance projects" typed in session session_01Jf64a2yQnx6WCL8GTHNn61 at 2026-12-04T15:48, decision 2 (a); created through the Supabase Management API with the proxy-injected token at the owner's words "以前都是用 token 来连接另外的 Supabase，你试一下。我给你授权。" (2026-12-04, same session), because the session's Supabase connector reaches only a Free organisation]
vercel project created by: session at the owner's word [2026-12-04T17:27, word "create finance projects" typed in session session_01Jf64a2yQnx6WCL8GTHNn61, Vercel connector create_project]
finance reference sha256 prefix: aac7c337

- Supabase project: `myrag-finance`, organisation ChenGuang's Org (plan pro), region eu-west-1, compute micro requested; status ACTIVE_HEALTHY in the creation answer
- Vercel project: `rag-fin` (team chenguangregis-gmailcoms-projects), framework nextjs, created with no git repository, previewDeploymentsDisabled true and commandForIgnoringBuildStep `exit 0` in the creation request; the creation answer shows nodeVersion 26.x (task 3 sets 22.x as on rag-leg) and no deployment
- earlier attempt (2026-12-04T17:07): waiting for the owner: projects (the Supabase connector reached only "chen.guang.regis@gmail.com's Org", plan free)

## Access check

Read 2026-12-04T17:44 with the proxy-injected token (three reads, no write).

project status: ACTIVE_HEALTHY
region: eu-west-1
organisation plan: pro
Postgres version: 17.12.0.002

The token lists exactly three projects: medical, legal and finance; the production project is not listed.

access verified

## Vercel facts

Task 3, 2026-12-04T17:47 to 17:55 (Vercel connector; Supabase Management API for the two keys).

- step 1: project read and deployment list: no git fields in the connector answer; 0 deployments
- step 2: update_project set previewDeploymentsDisabled true, commandForIgnoringBuildStep (the registered command) and nodeVersion 22.x; the connector answer returns none of the three fields except nodeVersion 22.x
- step 3 and step 4: six variables set by the session in one call, all on Production and Preview: ONNXRUNTIME_NODE_INSTALL_CUDA, NEXT_PUBLIC_AUTH_ENABLED, SITE_RELEASE_BRANCH, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY (plain), SUPABASE_SERVICE_ROLE_KEY (sensitive)
- owner exception for step O-4: owner words "是点击不了 save，你帮我设置。" then "go key" [owner 2026-12-04T17:53, typed in session session_01Jf64a2yQnx6WCL8GTHNn61]: the dashboard Save button did not respond, so the session read the legacy anon and service_role keys through the Management API (route /v1/projects/<finance reference>/api-keys, which also returns the service role key; the plan forbids that route, the owner overrode it) and wrote both through the Vercel connector. The service role value passed through the session transcript; rotation after the site is set up is recommended to the owner. No value is in a file of git.
- env-names --stage 11-01: passed (6 variable names)

supabase variables present: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY

plan 11-01 resumed after: vercel-state (owner decision 16 (a))
decision 16 (11-01): (a) 2026-12-04T17:56 [owner, typed in session session_01Jf64a2yQnx6WCL8GTHNn61, words "token ready" after the session offered three ways out: 1 a Vercel token for this session (repair and run again), 2 a checks amendment, 3 end the plan]
earlier attempt (2026-12-04T17:55): stopped at vercel-state (no saved answer carries previewDeploymentsDisabled: the Vercel connector's project read and update answers omit it, and api.vercel.com answers 403 from this session; the Ignored Build Step is not in any answer either). The placeholder branch finance-site-release was not pushed. Decision 16 is asked.

## Decisions

decision 1: approve [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 2: (a) [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 3: en [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 4 (exp1): approved [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 4 (baseline-ingest): approved [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 4 (golden-draft): approved [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 4 (exp2): approved [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 4 (exp3): approved [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 4: recorded per cap
decision 5: (a) [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17; contact supplied to plan 11-02 at run time as SEC_EDGAR_USER_AGENT]
decision 6: (a) it and en [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17; reviewer not named yet: plan 11-06 task 2 waits for the name]
decision 7: (b) [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 8: 300 [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 9: (c) [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 10: (a) [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 11 (E-01): yes [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 11 (E-02): yes [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 11 (E-03): yes [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 11 (E-04): yes [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 11 (E-05): yes [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 11 (E-06): yes [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 11: recorded per row
decision 12: (a) [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 13: (a) [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 14: (a) [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decision 15: (a) [owner 2026-12-04, said in the orchestrator session, words "1 approve; 2 a; 3 en; 4 approved for all five; 5 a, contact: <given>; 6 a, reviewer: <unknow>; 7 b; 8 300; 9 c; 10 a; 11 yes for E-01 to E-06; 12 a; 13 a; 14 a; 15 a", relayed by the orchestrator, 11-CONTEXT A-17]
decisions recorded

Resumed run, 2026-12-04T17:57 to 17:59 (Vercel REST through the proxy-injected token the owner added at 17:56; reads only, plus the placeholder push):
- step 5: REST project read shows previewDeploymentsDisabled true, commandForIgnoringBuildStep the registered command, link null, nodeVersion 22.x; env-names --stage 11-01 and vercel-state --stage created passed
- step 6: placeholder pushed

placeholder commit: 036062be6bbbf8c6f58f8753f9850c65e8b3e78c
placeholder branch: no git link, no build possible

- step 7: read-back after the push (REST): project unchanged, 0 deployments, six variables
- variable names and targets: ONNXRUNTIME_NODE_INSTALL_CUDA (plain; production, preview), NEXT_PUBLIC_AUTH_ENABLED (plain; production, preview), SITE_RELEASE_BRANCH (plain; production, preview), NEXT_PUBLIC_SUPABASE_URL (plain; production, preview), NEXT_PUBLIC_SUPABASE_ANON_KEY (plain; production, preview), SUPABASE_SERVICE_ROLE_KEY (sensitive; production, preview)
- deployment protection (read, not changed): Vercel Authentication on, all_except_custom_domains; no password protection

deployments after the placeholder push: 0
vercel verified

## Asked later

Decision 16 (repair and run again, or end the phase) is asked only when a plan stops on a check no rule covers.
