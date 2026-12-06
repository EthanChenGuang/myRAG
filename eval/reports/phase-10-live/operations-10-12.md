# Phase 10 (Legal): operations of plan 10-12

One line per call: kind, target and status only. Target check before every call: the legal reference of plan 10-01 (prefix `aa0159ea`), neither off-limits reference.

| UTC | Kind | Target | Purpose | Status |
|---|---|---|---|---|
| 2026-12-06T09:0xZ | GET (read) | Supabase storage, private bucket `eval-artifacts` (legal project), `legal-golden/v1/dev/` | DEV half file | 200, sha256 equal to the freeze record |
| 2026-12-06T09:0xZ | GET (read) | Management API, project (legal project) | target check | 200 |
| 2026-12-06T09:1xZ | GET (read) | Supabase REST `organizations` (legal project) | ids of R, L, E (matched by tenant-key hash) | 200 |
| 2026-12-06T09:15:31Z | POST read query | Management API `database/query` (legal project) | `index-state` of R, before (a first attempt at 09:15:16Z sent an empty query: HTTP 400, nothing read) | 201 |
| 2026-12-06T09:2xZ | local process (reads) | `npx next dev` boot test with the `l4-bm25` env and `rag:lexstats -- check` (legal project, R) | wrapper boot check, no harness, no provider call | ready; statistics `not_enabled` |
