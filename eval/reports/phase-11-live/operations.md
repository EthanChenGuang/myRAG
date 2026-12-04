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
