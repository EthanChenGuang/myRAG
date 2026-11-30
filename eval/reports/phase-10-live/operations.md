# Phase 10 (Legal) operations log

Append-only. One line per Management API or Vercel call made by a session for Phase 10.

- Purpose: operate Legal's pre-launch database `myrag-legal` and read the Vercel project `rag-leg` for the legal domain site (SITE-01).
- Owner exception: the standing exception of 2026-11-26 12:05Z (non-production databases operated through the Supabase Management API with a personal access token, every operation logged in the ledger), extended to Legal's pre-launch database by OWNER-STEPS Part 1 step 2 (plan set v2, approved by the owner 2026-11-29 about 23:33Z).
- Legal reference: sha256 prefix `aa0159ea` (the plain reference is sent to the orchestrator for the ledger, never written here).
- Target check before every call: the reference equals the legal reference and is neither the production nor the medical reference. Result 2026-11-30: passed.
- Token: proxy-injected network secret for `api.supabase.com`; the request carries a placeholder header only. No key was read or printed.

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-11-30T10:31:07Z | GET | Supabase Management API: project list | list the projects the token reaches; assert production is not listed (it is not) | 200 |
| 2026-11-30T10:31:07Z | GET | Supabase Management API: one project (legal reference) | status, region, Postgres version of the legal project | 200 |
| 2026-11-30T10:31:14Z | GET | Supabase Management API: organisation | plan of the organisation that owns the legal project | 200 |
| 2026-11-30T10:31:30Z | GET | Vercel connector: get_project `rag-leg` | framework, git link, production branch, protection | 200 |
| 2026-11-30T10:31:30Z | GET | Vercel connector: filter_project_envs `rag-leg` (names only, no decrypt) | environment variable names | 200 |
| 2026-11-30T10:33:20Z | GET | Vercel connector: filter_project_envs `rag-leg` (names only, no decrypt) | re-read after the owner answers: still no variables | 200 |

No write call was made.
