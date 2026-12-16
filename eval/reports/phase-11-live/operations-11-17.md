# Phase 11 (Finance): operations of plan 11-17

Append-only. One row per call this plan makes to the finance project (storage of the private bucket `eval-artifacts` and the Management API `database/query`, read only). Finance project: sha256 prefix `aac7c337`. Credentials: the owner's signed download URL for the input archive (a session secret; never printed or written) and the proxy-injected Management API token; no key was read, printed or written. Target check (`target ok sha256 prefix aac7c337`) and `stop-answers --plan 11-17` passed before every call. No write to the database or the bucket (owner 2026-12-08: finance read only).

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-12-08T22:12 | GET | storage: signed object download | 11-17 inputs: handoff/1117-inputs.tar.part00 | 200 |
| 2026-12-08T22:13 | POST (read) | Management API: database/query | 11-17 language-shares (registered query, R) | 201 |
| 2026-12-08T22:16 | POST (read) | Management API: database/query | 11-17 org-counts (registered query) | 400 |
| 2026-12-08T22:16 | POST (read) | Management API: database/query | 11-17 org-counts (registered query) | 201 |
| 2026-12-08T22:16 | POST (read) | Management API: database/query | 11-17 tenant-documents (registered query) | 201 |
| 2026-12-08T22:17 | POST (read) | Management API: database/query | 11-17 export R chunks page 1 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:17 | POST (read) | Management API: database/query | 11-17 export R chunks page 2 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:17 | POST (read) | Management API: database/query | 11-17 export R chunks page 3 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:17 | POST (read) | Management API: database/query | 11-17 export R chunks page 4 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:17 | POST (read) | Management API: database/query | 11-17 export R chunks page 5 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:17 | POST (read) | Management API: database/query | 11-17 export R chunks page 6 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:17 | POST (read) | Management API: database/query | 11-17 export R chunks page 7 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:17 | POST (read) | Management API: database/query | 11-17 export R chunks page 8 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:17 | POST (read) | Management API: database/query | 11-17 export R chunks page 9 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:17 | POST (read) | Management API: database/query | 11-17 export R chunks page 10 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:17 | POST (read) | Management API: database/query | 11-17 export R chunks page 11 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:17 | POST (read) | Management API: database/query | 11-17 export R chunks page 12 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:18 | POST (read) | Management API: database/query | 11-17 export R chunks page 13 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:18 | POST (read) | Management API: database/query | 11-17 export R chunks page 14 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:18 | POST (read) | Management API: database/query | 11-17 export R chunks page 15 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:18 | POST (read) | Management API: database/query | 11-17 export R chunks page 16 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:18 | POST (read) | Management API: database/query | 11-17 export R chunks page 17 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:18 | POST (read) | Management API: database/query | 11-17 export R chunks page 18 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:18 | POST (read) | Management API: database/query | 11-17 export R chunks page 19 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:18 | POST (read) | Management API: database/query | 11-17 export R chunks page 20 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:18 | POST (read) | Management API: database/query | 11-17 export R chunks page 21 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:18 | POST (read) | Management API: database/query | 11-17 export R chunks page 22 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:18 | POST (read) | Management API: database/query | 11-17 export R chunks page 23 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:18 | POST (read) | Management API: database/query | 11-17 export R chunks page 24 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:18 | POST (read) | Management API: database/query | 11-17 export R chunks page 25 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:18 | POST (read) | Management API: database/query | 11-17 export R chunks page 26 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:18 | POST (read) | Management API: database/query | 11-17 export R chunks page 27 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:19 | POST (read) | Management API: database/query | 11-17 export R chunks page 28 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:19 | POST (read) | Management API: database/query | 11-17 export R chunks page 29 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:19 | POST (read) | Management API: database/query | 11-17 export R chunks page 30 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:19 | POST (read) | Management API: database/query | 11-17 export R chunks page 31 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:19 | POST (read) | Management API: database/query | 11-17 export R chunks page 32 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:19 | POST (read) | Management API: database/query | 11-17 export R chunks page 33 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:19 | POST (read) | Management API: database/query | 11-17 export R chunks page 34 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:19 | POST (read) | Management API: database/query | 11-17 export R chunks page 35 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:19 | POST (read) | Management API: database/query | 11-17 export R chunks page 36 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:19 | POST (read) | Management API: database/query | 11-17 export R chunks page 37 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:19 | POST (read) | Management API: database/query | 11-17 export R chunks page 38 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:19 | POST (read) | Management API: database/query | 11-17 export R chunks page 39 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:19 | POST (read) | Management API: database/query | 11-17 export R chunks page 40 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:19 | POST (read) | Management API: database/query | 11-17 export R chunks page 41 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:19 | POST (read) | Management API: database/query | 11-17 export R chunks page 42 (select only) (export_r.py unchanged) | 201 |
| 2026-12-08T22:20 | POST (read) | Management API: database/query | 11-17 export R chunks page 43 (select only) (export_r.py unchanged) | 201 |

11-17 calls logged: 48 of 48
