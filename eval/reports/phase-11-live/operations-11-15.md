# Phase 11 (Finance): operations of plan 11-15

Append-only. One row per call this plan makes to the finance project or its deployment (rule V-9). Finance project: sha256 prefix `aac7c337`. Credentials: the proxy-injected Management API token only; no key was read, printed or written. Target check (`target ok sha256 prefix aac7c337`) and `stop-answers --plan 11-15` passed before every call. Reads only; no write to the database, the bucket or the deployment.

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-12-12T21:40 | GET | Management API: projects | 11-15 target check (project list) | 200 |
| 2026-12-12T21:40 | POST (read) | Management API: database/query | 11-15 bucket listing terminology/, handoff/, finance-corpus/ (names and sizes) | 201 |
| 2026-12-12T21:43 | POST (read) | Management API: database/query | 11-15 task 3 step 1 bucket listing terminology/ (names and sizes) | 201 |
| 2026-12-13T16:45 | POST (read) | Management API: database/query | 11-15 task 3 step 1 bucket listing terminology/ after the owner's reply | 201 |
| 2026-12-13T16:46 | GET | storage: signed object download | 11-15 task 3 step 1 IATE file terminology/<zip> (owner signed URL) | 200 |
| 2026-12-13T16:48 | GET | storage: signed object download | 11-15 corpus restore handoff/1117-inputs.tar.part00 (owner signed URL) | 200 |

11-15 calls logged: 6 of 6
