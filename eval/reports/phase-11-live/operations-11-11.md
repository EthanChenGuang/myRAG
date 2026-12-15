# Phase 11 (Finance): operations of plan 11-11

Append-only. One row per call this plan makes to the finance project (storage of the private bucket `eval-artifacts`, the Management API `database/query`), per arm run and per `rag:lexstats` command. Finance project: sha256 prefix `aac7c337`. Target check (`target ok sha256 prefix aac7c337`) and `stop-answers --plan 11-11` passed before every call. No write to the database or the bucket.

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-12-14T14:28 | GET | storage: signed object download | 11-11 inputs probe: the only signed URL in the session (handoff/1117-inputs.tar.part00); expired | 400 |
| 2026-12-15T20:58 | GET | storage: signed object download | 11-11 inputs restore: golden/11-06/dev/golden-v1.dev.jsonl | 200 |
| 2026-12-15T20:58 | GET | storage: signed object download | 11-11 inputs restore: site/11-04/priv-11-04-20261204T230930Z.tar.gz | 200 |
| 2026-12-15T20:58 | GET | storage: signed object download | 11-11 inputs restore: exp/11-07/results-11-07.tar.gz | 200 |
| 2026-12-15T20:58 | GET | storage: signed object download | 11-11 inputs restore: finance-corpus/2026-12-05/carry/corpus-carry.tar.gz | 200 |
| 2026-12-15T20:58 | GET | storage: signed object download | 11-11 inputs restore: finance-corpus/2026-12-05/SHA256SUMS | 200 |
| 2026-12-15T20:59 | POST | management api: database/query (read_only) | 11-11 state: newer-migrations | 201 |
| 2026-12-15T20:59 | POST | management api: database/query (read_only) | 11-11 state: index-state.before | 201 |
| 2026-12-15T20:59 | POST | management api: database/query (read_only) | 11-11 state: tenant-documents | 201 |
| 2026-12-15T21:10 | GET | vercel: rag-fin read | 11-11 vehicle: project read (protection, domains, latest deployment) | 200 |
| 2026-12-15T21:10 | GET | vercel: rag-fin read | 11-11 vehicle: variable names and plain values of Production and Preview, not decrypted | 200 |
| 2026-12-15T21:10 | GET | vercel: rag-fin read | 11-11 vehicle: deployment list (10) | 200 |

11-11 calls logged: 12 of 12

transition check: clear (2026-12-15T21:01)
deployment lock: taken
deployment lock: held for the wait (2026-12-15T21:01): RAG_EVAL_SECRET on Preview and the vehicle's protection
