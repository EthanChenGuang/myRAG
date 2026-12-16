# Phase 10 (Legal): operations of plan 10-14

One line per call: kind, target and status only. Target check before every call: the legal reference of plan 10-01 (prefix `aa0159ea`), neither off-limits reference.

| UTC | Kind | Target | Purpose | Status |
|---|---|---|---|---|
| 2026-12-16T18:21:28Z | POST read query | Management API `database/query` (legal project, `read_only=true`) | `t1-size`, database size | 201 |
| 2026-12-16T18:21:29Z | POST read query | Management API `database/query` (legal project, `read_only=true`) | `t1-tenant-rows`, rows of R, L, E | 201 |
| 2026-12-16T18:21:36Z | POST read query | Management API `database/query` (legal project, `read_only=true`) | `t1-table-sizes`, store sizes | 201 |
| 2026-12-16T18:21:42Z | GET (read) | Management API project, `config/disk`, `config/disk/util` (legal project) | target check, disk size and use | 200 |
| 2026-12-16T18:2xZ | GET/POST list (read) | Supabase storage, private bucket `eval-artifacts` (legal project), `legal-site-arms/10-12/` | download of the 10-12 private archive (wrapper, preload), sha256 equal | 200 |
