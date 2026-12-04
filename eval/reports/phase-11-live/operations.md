# Phase 11 (Finance) operations log

Append-only. One row per Management API, Supabase connector or Vercel call made by a session for Phase 11.

- Purpose: create and operate Finance's pre-launch database `myrag-finance` and the Vercel project `rag-fin` (SITE-01).
- Owner exception: 11-CONTEXT D-02; decision 1 approved by the owner on 2026-12-04 (11-CONTEXT A-17).
- Finance project: sha256 prefix `aac7c337` (plain reference sent to the orchestrator for the ledger).
- Token: proxy-injected network secret for `api.supabase.com`; requests carry a placeholder header only. It lists three projects by role: medical, legal, finance; production is not listed.
- First target check (2026-12-04T17:27): passed (`target ok sha256 prefix aac7c337`).

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-12-04T17:05 | GET | Vercel connector: list_teams | find the team | 200 |
| 2026-12-04T17:06 | GET | Vercel connector: list_projects (search `rag-`, names only) | find the team whose list names rag-med and rag-leg; confirm no rag-fin | 200 |
| 2026-12-04T17:06 | GET | Supabase connector: list_organizations | find ChenGuang's Org | 200 (only "chen.guang.regis@gmail.com's Org" listed) |
| 2026-12-04T17:07 | GET | Supabase connector: get_organization | plan of the listed organisation | 200 (plan free) |
| 2026-12-04T17:26 | GET | Supabase Management API: organisations (proxy token) | find ChenGuang's Org | 200 |
| 2026-12-04T17:26 | GET | Supabase Management API: organisation ChenGuang's Org | plan (pro) | 200 |
| 2026-12-04T17:26 | GET | Supabase Management API: project list | projects the token reaches: medical and legal only; production not listed | 200 |
| 2026-12-04T17:27 | POST (write) | Supabase Management API: create project `myrag-finance` (eu-west-1, micro) | create the finance database at the owner's word | 201 |
| 2026-12-04T17:27 | POST (write) | Vercel connector: create_project `rag-fin` (no git repository, previews disabled, ignored build step `exit 0`) | create the finance Vercel project at the owner's word | 200 |
| 2026-12-04T17:44 | GET | Supabase Management API: project list | access check: medical, legal, finance listed; production not listed | 200 |
| 2026-12-04T17:44 | GET | Supabase Management API: one project (finance reference, sha256 prefix aac7c337) | status, region, Postgres version | 200 |
| 2026-12-04T17:44 | GET | Supabase Management API: organisation ChenGuang's Org | plan of the organisation (pro) | 200 |
| 2026-12-04T17:46 | GET | Vercel connector: get_project `rag-fin` | step 1: link and settings (fields not returned) | 200 |
| 2026-12-04T17:46 | GET | Vercel connector: list_deployments `rag-fin` | step 1: 0 deployments | 200 |
| 2026-12-04T17:46 | PATCH (write) | Vercel connector: update_project `rag-fin` | step 2: previewDeploymentsDisabled, Ignored Build Step, nodeVersion 22.x | 200 |
| 2026-12-04T17:47 | GET | api.vercel.com REST: project `rag-fin` | try to read the preview field | 403 |
| 2026-12-04T17:48 | GET | Supabase connector: get_publishable_keys (finance reference) | step 3: anon key | error (no permission: connector account) |
| 2026-12-04T17:54 | GET | Supabase Management API: api-keys (finance reference) | step 3 and owner exception for O-4: anon and service_role keys, values not printed to any file | 200 |
| 2026-12-04T17:55 | POST (write) | Vercel connector: create_project_env `rag-fin` (six names, Production and Preview) | steps 3 and 4 | 200 |
| 2026-12-04T17:55 | GET | Vercel connector: filter_project_envs `rag-fin` (no decrypt) | step 5: names-only read, 6 names | 200 |
| 2026-12-04T17:56 | owner action | Claude environment: network secret for api.vercel.com | owner added a Vercel token ("token ready") | n/a |
| 2026-12-04T17:57 | GET | Vercel REST: /v9/projects/rag-fin | step 5: preview field, Ignored Build Step, link | 200 |
| 2026-12-04T17:57 | GET | Vercel REST: /v6/deployments (rag-fin) | step 5: 0 deployments | 200 |
| 2026-12-04T17:57 | GET | Vercel REST: /v10/projects/rag-fin/env (no decrypt) | step 5: names-only read, 6 names | 200 |
| 2026-12-04T17:58 | git push | GitHub: refs/heads/finance-site-release at origin/main 036062be | step 6: placeholder branch; no git link, no build possible | ok |
| 2026-12-04T17:59 | GET | Vercel REST: /v9/projects/rag-fin | step 7: read-back | 200 |
| 2026-12-04T17:59 | GET | Vercel REST: /v6/deployments (rag-fin) | step 7: 0 deployments after the push | 200 |
| 2026-12-04T17:59 | GET | Vercel REST: /v10/projects/rag-fin/env (no decrypt) | step 7: names-only read, 6 names | 200 |
| 2026-12-04T18:00 | local | target check (finance reference, sha256 prefix aac7c337) | plan 11-04 task 1 start | ok |
| 2026-12-04T18:01 | POST (read) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1: empty check (public tables, supabase_migrations) | 201 |
| 2026-12-04T18:03 | git push | GitHub: ops/orchestrator-briefs eval-finance/apply_schema.py | plan 11-04 task 1: apply script registered before its first call | ok |
