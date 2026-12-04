# Phase 11 (Finance) operations log

Append-only. One row per Management API, Supabase connector or Vercel call made by a session for Phase 11.

- Purpose: create and operate Finance's pre-launch database `myrag-finance` and the Vercel project `rag-fin` (SITE-01).
- Owner exception: 11-CONTEXT D-02; decision 1 approved by the owner on 2026-12-04 (11-CONTEXT A-17).
- Finance project: not created yet (no sha256 prefix).
- First target check: not run (no reference yet).

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-12-04T17:05 | GET | Vercel connector: list_teams | find the team | 200 |
| 2026-12-04T17:06 | GET | Vercel connector: list_projects (search `rag-`, names only) | find the team whose list names rag-med and rag-leg; confirm no rag-fin | 200 |
| 2026-12-04T17:06 | GET | Supabase connector: list_organizations | find ChenGuang's Org | 200 (only "chen.guang.regis@gmail.com's Org" listed) |
| 2026-12-04T17:07 | GET | Supabase connector: get_organization | plan of the listed organisation | 200 (plan free) |
