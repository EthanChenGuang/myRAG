# Phase 10 (Legal domain site): live record

Plan 10-01 status: checkpoint (task 1 waits for the owner's answers; tasks 2 and 3 have run their read-only checks).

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

## Waiting for the owner (asked 2026-11-30, through the orchestrator)

Not yet answered; no line `decision N:` is written for them until the owner's words arrive: 4, 6, 8, 10, 11, 19, 24, 25 (eleven caps: public-dev, public-test, index-l, site-arms, terminology, prompt, ft-pilot, ft-stage1, query-vectors, gpu, scorecard), 26, 27, 28, 29, 32 part (i) (rows E-01, E-02, E-03, E-04, E-05, E-06, E-08), 34, 35, 36, 38, 43.

## Asked later

At the plan named in the Blocks column of OWNER-STEPS Part 3: 20, 21, 22, 23, 30, 31, 33, 37, 39, 40, 42, 44; 46 only after a plan has stopped (rule V-14); 32 part (i) row E-07 at plan 10-18; 32 part (ii) at plan 10-20.
