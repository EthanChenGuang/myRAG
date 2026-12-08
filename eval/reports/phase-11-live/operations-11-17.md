# Phase 11 (Finance): operations of plan 11-17

Append-only. One row per call this plan makes to the finance project (storage of the private bucket `eval-artifacts` and the Management API `database/query`, read only). Finance project: sha256 prefix `aac7c337`. Credentials: the owner's signed download URL for the input archive (a session secret; never printed or written) and the proxy-injected Management API token; no key was read, printed or written. Target check (`target ok sha256 prefix aac7c337`) and `stop-answers --plan 11-17` passed before every call. No write to the database or the bucket (owner 2026-12-08: finance read only).

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-12-08T22:12 | GET | storage: signed object download | 11-17 inputs: handoff/1117-inputs.tar.part00 | 200 |
| 2026-12-08T22:13 | POST (read) | Management API: database/query | 11-17 language-shares (registered query, R) | 201 |

11-17 calls logged: 2 of 2
