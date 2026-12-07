# Phase 10 (Legal): operations of plan 10-12

One line per call: kind, target and status only. Target check before every call: the legal reference of plan 10-01 (prefix `aa0159ea`), neither off-limits reference.

| UTC | Kind | Target | Purpose | Status |
|---|---|---|---|---|
| 2026-12-06T09:0xZ | GET (read) | Supabase storage, private bucket `eval-artifacts` (legal project), `legal-golden/v1/dev/` | DEV half file | 200, sha256 equal to the freeze record |
| 2026-12-06T09:0xZ | GET (read) | Management API, project (legal project) | target check | 200 |
| 2026-12-06T09:1xZ | GET (read) | Supabase REST `organizations` (legal project) | ids of R, L, E (matched by tenant-key hash) | 200 |
| 2026-12-06T09:15:31Z | POST read query | Management API `database/query` (legal project) | `index-state` of R, before (a first attempt at 09:15:16Z sent an empty query: HTTP 400, nothing read) | 201 |
| 2026-12-06T09:2xZ | local process (reads) | `npx next dev` boot test with the `l4-bm25` env and `rag:lexstats -- check` (legal project, R) | wrapper boot check, no harness, no provider call | ready; statistics `not_enabled` |
| 2026-12-06T09:18Z–09:4xZ | local processes (reads) + harness | `npx next dev` (legal project, R) and `run-smoke.mts --base-url` | tracer `l2-v2-dense`: two wrapper attempts (embed 401, 0 traces), one run of 17 traces | see `site-ladder.md` |
| 2026-12-06T09:3xZ | GET (read) | OpenRouter `GET /api/v1/key` (no model call, free) | proxy-injection check of the openai SDK client with the preload | 401 before, 200 after |
| 2026-12-06T09:5xZ | POST (write) | Supabase storage, private bucket `eval-artifacts` (legal project), `legal-site-arms/10-12/` | archive of the private run files (runs, usage, preflight, R state, wrapper, preload; no key) and its sha256 file, for the continuation run | 200, 200; download sha256 equal |
| 2026-12-06T12:0xZ | local processes (reads) + harness | `npx next dev` (legal project, R) and `run-smoke.mts --base-url` | tracer `l2-v2-dense` (20 traces) and `l3-lexical` (aborted, statement timeout) | see `site-ladder.md` |
| 2026-12-06T12:1xZ | POST read queries | Management API `database/query` (legal project) | index list, role settings, `lexical_tsv` null count, applied migration names, one `EXPLAIN ANALYZE` of the lexical leg core on R | 201 each, read only |
| 2026-12-06T12:1xZ | POST (write) | Supabase storage, private bucket `eval-artifacts` (legal project), `legal-site-arms/10-12/` | archive `legal-10-12-private-2026-12-06b.tar.gz` (sha256 prefix `88a2465949470280`) and its sha256 file | 200, 200 |
| 2026-12-06T17:1xZ | GET (read) + POST read queries | Management API (legal project) | target check; catalog read of the 1035 repair (functions, indexes, reloptions); `index-state` of R | 200/201, read only |
| 2026-12-06T17:19Z | local commands (write: lexical statistics of R) | `npm run rag:lexstats -- enable` then `check` (legal project, R) | BM25 statistics | both 57014; one `rag_lexical_stats_state` row of R, status `building` |
| 2026-12-06T17:20Z–18:28Z | local processes (reads) + harness | `npx next dev` (legal project, R) and `run-smoke.mts --base-url` | probe `l0-default` (5), ladder l2, l3, l5l-ts, l5v-ts (293 each), leader repeat (293) | harness exit 0 each |
| 2026-12-06T18:10:20Z | POST read query | Management API `database/query` (legal project) | `index-state` of R, after | 201 |
| 2026-12-06T18:3xZ | POST (write) | Supabase storage, private bucket `eval-artifacts` (legal project), `legal-site-arms/10-12/` | final archive of the run directories and its sha256 file | 200, 200; download sha256 equal |
