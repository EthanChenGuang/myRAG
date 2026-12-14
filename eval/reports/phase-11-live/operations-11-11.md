# Phase 11 (Finance): operations of plan 11-11

Append-only. One row per call this plan makes to the finance project (storage of the private bucket `eval-artifacts`, the Management API `database/query`), per arm run and per `rag:lexstats` command. Finance project: sha256 prefix `aac7c337`. Target check (`target ok sha256 prefix aac7c337`) and `stop-answers --plan 11-11` passed before every call. No write to the database or the bucket.

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-12-14T14:28 | GET | storage: signed object download | 11-11 inputs probe: the only signed URL in the session (handoff/1117-inputs.tar.part00); expired | 400 |

11-11 calls logged: 1 of 1
