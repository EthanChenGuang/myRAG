# Phase 10 (Legal): operations of plan 10-10

One line per call: kind, target and status only. Target check before every call: the legal reference of plan 10-01, neither off-limits reference: passed 2026-12-04.

| UTC | Kind | Target | Purpose | Status |
|---|---|---|---|---|
| 2026-12-04T13:1xZ | GET (read) | Supabase storage, private bucket `eval-artifacts` (legal project) | corpus download `legal-corpus/2026-12-04/` (ops script) | 200, checksums OK |
| 2026-12-04T13:2xZ | GET (read) | Supabase REST `organizations`, `organization_members` (legal project) | ids of organisation L and of the operator account | 200 |
| 2026-12-04T13:2xZ | none made | Supabase Auth admin (legal project) | operator sign-in for the pattern test route: refused by the session's permission classifier before sending (password reset; one-time link) | not sent |
| 2026-12-04T13:23:53Z | local command | `npm run rag:rules -- import ... --dry-run` (legal project, tenant L) | first attempt: exit 1 before any call (environment loader wants `OPENAI_API_KEY`) | exit 1, nothing read or written |
| 2026-12-04T13:24:09Z | local command (read RPCs) | `npm run rag:rules -- import ... --dry-run` (legal project, tenant L, actor operator account) | rule set dry run | exit 2, nothing written |
| 2026-12-04T13:25Z | POST (write) | Supabase storage, private bucket `eval-artifacts` (legal project), `legal-tenant/2026-12-04/` | upload of the tenant directory and its checksum file | 200, 200 |
| 2026-12-04T13:33Z | GET (read) | Supabase storage, private bucket `eval-artifacts` (legal project), `legal-tenant/2026-12-04/` | continuation session: tenant directory restored, checksum OK | 200 |
| 2026-12-04T13:33Z | GET (read) | Supabase REST `organizations`, `organization_members`, `admin_users` (legal project) | ids of organisation L and of the operator account (tenant hash matches) | 200 |
| 2026-12-04T13:33Z | none made | Supabase Auth admin (legal project) | operator sign-in (owner decision option 1, 2026-12-04 ~13:30Z): refused again by the continuation session's auto-mode classifier before sending; no prompt reached the owner | not sent |
| 2026-12-04T13:50Z | GET (read) | Supabase storage, private bucket `eval-artifacts` (legal project), `legal-tenant/2026-12-04/` | continuation 2: tenant directory restored, archive checksum OK | 200 |
| 2026-12-04T13:51Z | GET (read) | Supabase REST `admin_users`, `organization_members` (legal project) | ids of the operator account (sole admin) and organisation L (tenant hash matches, operator role admin) | 200 |
| 2026-12-04T13:55Z | PUT (write) | Supabase Auth admin `users/<operator>` (legal project) | fresh random operator password, owner approved at the permission prompt; held in memory only | 200 |
| 2026-12-04T13:55Z | POST | Supabase Auth `token?grant_type=password` (legal project) | operator access token (0600 scratch file, deleted after) | 200 |
| 2026-12-04T13:57Z | POST | `https://rag-leg.laoxiang.app/api/rag/admin/identifier-patterns/test` (pattern 1, sample 1) | pattern test route | 405, empty body, `x-matched-path` `[id]`: route not in the deployment; remaining 29 calls not made |
| 2026-12-04T13:59Z | GET (read) | Supabase Auth `user` (legal project), operator token | check whether the proxy keeps a user bearer on this host (for a local app process) | 403: bearer replaced by the proxy; local process cannot verify the operator |
| 2026-12-04T15:36Z | GET (read) | Supabase REST `admin_users`, `organization_members` (legal project) | continuation 3: ids of the operator account and organisation L (tenant hash matches) | 200 |
| 2026-12-04T15:36Z | PUT (write) | Supabase Auth admin `users/<operator>` (legal project) | fresh random operator password, owner approved at the permission prompt; held in memory only | 200 |
| 2026-12-04T15:36Z | POST | Supabase Auth `token?grant_type=password` (legal project) | operator access token (0600 scratch file, deleted after the calls) | 200 |
| 2026-12-04T15:36Z | POST x30 | `https://rag-leg.laoxiang.app/api/rag/admin/identifier-patterns/test` (deployment `dpl_B4QZK257`, train 69) | pattern test route, 6 patterns x 5 samples, organisation L; saves nothing | 30 x 200, `success` true |
| 2026-12-04T15:38Z | PUT (write) | Supabase storage, private bucket `eval-artifacts` (legal project), `legal-tenant/2026-12-04/` | tenant directory re-uploaded with the route answers, checksum file | 200, 200; download checksum OK |
