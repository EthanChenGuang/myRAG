# Plan 11-01 summary: finance projects, access check, rag-fin build control

Done 2026-12-04 on branch `exec/11-01` (plan head 2fcbc29e). Record: `eval/reports/phase-11-live/README.md`, log: `eval/reports/phase-11-live/operations.md`.

## Gates run

- Task 1 verify: passed (decisions 1 to 15 from 11-CONTEXT A-17, creator lines, `target --first`, prefix `aac7c337`, `decisions recorded`)
- Task 2 verify: passed (`target --projects`: medical, legal, finance listed, production not; ACTIVE_HEALTHY, eu-west-1, organisation plan pro, Postgres 17.12.0.002, `access verified`)
- Task 3 final verify: passed (`stop-answers`, `vercel-state --stage created`, `env-names --stage 11-01`, `branch-at`, five value lines, `vercel verified`, `target --operations`, no tracked private file, no product path changed)

Checkpoints: task 1 (owner word `create finance projects`, 15:48Z; projects created 17:27Z); task 3 step O-4 done by the session at the owner's request (see Deviations); stop `vercel-state` at 17:55Z, decision 16 (a) at 17:56Z, resumed and passed.

Project facts: Supabase `myrag-finance`, ChenGuang's Org (pro), eu-west-1, micro requested, reference sha256 prefix `aac7c337` (plain value in `eval/golden/private/finance/site/project-ref.txt` and sent to the orchestrator ledger). Vercel `rag-fin` = `prj_RGcXefUT6cybdAjoeWvzSAsJZys2` in team `team_tHRDIP8AtALXIH4nKvMjUBwg`, nextjs, Node 22.x, no git link, previewDeploymentsDisabled true, Ignored Build Step the registered command, Vercel Authentication on (all_except_custom_domains), 0 deployments, six variables.

Decisions: 1 approve; 2 (a); 3 en; 4 approved for exp1, baseline-ingest, golden-draft, exp2, exp3; 5 (a) (contact supplied to 11-02 as SEC_EDGAR_USER_AGENT, in no file); 6 (a) it and en (reviewer not named); 7 (b); 8 300; 9 (c); 10 (a); 11 yes for E-01 to E-06; 12 (a); 13 (a); 14 (a); 15 (a); 16 (11-01) (a) at 17:56Z.

SHA-256 of the saved answers under `eval/golden/private/finance/site/`:
- create-project.created d39b833c7891e7336272b1629aeb00c5f8dcac15452ec360c1298bee6f07a13d
- vercel-create-project.created 01a8401fb01468cbab768a0d8bc2e2a9b0d2bbc9f1938a263df8d4977d41af6f
- projects.created.json 8fb427f31b3b665cccbe4a3d18504c1092197820ba978ac55b3323ba738763be
- project.created.json 191a8b19895d19b24acad15d98d10268519040aaeb4c0743146a525b9d5dfbec
- organisation.created.json b5852ae05a4b4f4afb686c5198224020655784202b1948fd9318607b849d38dc
- vercel-settings.created.json 64c5b5b80c7deeded1ed94ff8a38338a6e3b8fc5f5f54341e7899d09de40c7f7
- vercel-project.settings.created.json 76d9d0e57230b676326f7787a8e8faa89710667638bdc24c526708bbb4637dbb
- deployments.settings.created.json 4c9d091efab6df170a4db8511c3b043295618f02a4fe8bf76a286a6683e34119
- env-names.settings.created.json 33a7a1e81ea0b72d75da3cbf1154cc591cb65caecec4712eb3bcdfd0c2d76e32
- vercel-project.created.json 76d9d0e57230b676326f7787a8e8faa89710667638bdc24c526708bbb4637dbb
- deployments.created.json 4c9d091efab6df170a4db8511c3b043295618f02a4fe8bf76a286a6683e34119
- env-names.created.json 33a7a1e81ea0b72d75da3cbf1154cc591cb65caecec4712eb3bcdfd0c2d76e32

What plan 11-04 must know:
- placeholder commit `036062be6bbbf8c6f58f8753f9850c65e8b3e78c` (= origin/main at 17:58Z) on `origin/finance-site-release`; no git link, no build
- Vercel fields: the connector's get_project and update_project answers omit `previewDeploymentsDisabled`, `commandForIgnoringBuildStep` and `link`; the REST routes `GET /v9/projects/rag-fin`, `/v6/deployments?projectId=...` and `/v10/projects/rag-fin/env` (proxy-injected token for api.vercel.com, added by the owner) return them
- no `owner confirmed` line was needed
- the Supabase connector of this session cannot reach the finance organisation; the Management API token (proxy) can

## Not run

- Supabase connector cost read before creation: the connector's account reaches only a Free organisation, so the creation went through the Management API (no cost-confirmation step); the cost was shown in 11-OWNER-STEPS O-2 (about $10 a month)

## Scratch packages

None installed.

## Deviations

1. `myrag-finance` was created through the Supabase Management API with the proxy token, not through the connector, at the owner's words "以前都是用 token 来连接另外的 Supabase，你试一下。我给你授权。" The owner's word `create finance projects` came before the session showed the cost.
2. Step O-4 by the session: the Vercel dashboard Save did not respond for the owner; at "是点击不了 save，你帮我设置。" and "go key" the session read the legacy anon and service_role keys through `GET /v1/projects/<ref>/api-keys` (a route the plan forbids, owner override) and wrote both through the Vercel connector. The service role value passed through the session transcript; rotation is recommended.
3. The anon key was also read through that route (the Supabase connector had no permission on the finance project).
4. `vercel-create-project.created` and `vercel-settings.created.json` were written by the session from the connector answers as shown in the transcript (trimmed of no field the checks read), not saved byte for byte; every file the checks rely on at the end (REST answers) is unedited.
5. `nodeVersion` set to 22.x (created as 26.x), matching rag-leg.
6. Stop `vercel-state` then decision 16 (a): the owner added a Vercel token for api.vercel.com.

## Open owner items

- Rotate the service role key of `myrag-finance` after the site is set up (Supabase → Project Settings → API keys), then update `SUPABASE_SERVICE_ROLE_KEY` on `rag-fin`
- SEC contact (decision 5) for plan 11-02 as SEC_EDGAR_USER_AGENT; reviewer name (decision 6) for plan 11-06, to the orchestrator only
