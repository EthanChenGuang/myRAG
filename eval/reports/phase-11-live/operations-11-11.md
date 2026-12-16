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
| 2026-12-15T21:00 | GET | vercel: rag-fin read | 11-11 vehicle: project read (protection, domains, latest deployment) | 200 |
| 2026-12-15T21:00 | GET | vercel: rag-fin read | 11-11 vehicle: variable names and plain values of Production and Preview, not decrypted | 200 |
| 2026-12-15T21:00 | GET | vercel: rag-fin read | 11-11 vehicle: deployment list (10) | 200 |
| 2026-12-16T18:21 | GET | storage: object info (proxy-injected finance storage key) | 11-11 bucket reach probe: finance-corpus/2026-12-05/SHA256SUMS | 200 |
| 2026-12-16T18:21 | GET | storage: authenticated object download (proxy-injected key) | 11-11 inputs restore: golden/11-06/dev/golden-v1.dev.jsonl | 200 |
| 2026-12-16T18:21 | GET | storage: authenticated object download (proxy-injected key) | 11-11 inputs restore: site/11-04/priv-11-04-20261204T230930Z.tar.gz | 200 |
| 2026-12-16T18:21 | GET | storage: authenticated object download (proxy-injected key) | 11-11 inputs restore: exp/11-07/results-11-07.tar.gz | 200 |
| 2026-12-16T18:21 | GET | storage: authenticated object download (proxy-injected key) | 11-11 inputs restore: finance-corpus/2026-12-05/carry/corpus-carry.tar.gz | 200 |
| 2026-12-16T18:21 | GET | storage: authenticated object download (proxy-injected key) | 11-11 inputs restore: finance-corpus/2026-12-05/SHA256SUMS | 200 |
| 2026-12-16T18:21 | POST | management api: database/query (read_only) | 11-11 state: newer-migrations (re-read) | 201 |
| 2026-12-16T18:21 | POST | management api: database/query (read_only) | 11-11 state: index-state.before (re-read) | 201 |
| 2026-12-16T18:21 | POST | management api: database/query (read_only) | 11-11 state: tenant-documents (re-read) | 201 |
| 2026-12-16T18:22 | GET | vercel api (proxy token) | 11-11 vehicle: project, env, deployment and domain reads; refused for this team scope | 403 |
| 2026-12-16T18:24 | GET | vercel: rag-fin read | 11-11 vehicle: project read (protection, domains, latest deployment) | 200 |
| 2026-12-16T18:24 | GET | vercel: rag-fin read | 11-11 vehicle: variable names and plain values of Production and Preview, not decrypted | 200 |
| 2026-12-16T18:30 | PATCH | vercel: rag-fin Preview write | 11-11 state f2-v2-dense: RAG_QUERY_EXPAND, RAG_QUERY_DECOMPOSE, RAG_QUERY_DATE_NORMALIZE, RAG_QUERY_LAYER target production+preview -> production (Production value unchanged) | 200 |
| 2026-12-16T18:30 | POST | vercel: rag-fin Preview write | 11-11 state f2-v2-dense: 16 arm pairs and 2 eval route values created, target preview only | 200 |
| 2026-12-16T18:32 | PUSH | github: branch owner-test/11-11 | 11-11 vehicle branch at stack commit 07f25d57 (no Vercel build followed the push) | ok |
| 2026-12-16T18:33 | POST | vercel: rag-fin project domain | 11-11 vehicle domain rag-fin-eval.laoxiang.app, git branch owner-test/11-11, no redirect, not Production (owner "同意" relayed) | 200 |
| 2026-12-16T18:34 | GET | vercel: rag-fin read | 11-11 vehicle: deployment list | 200 |
| 2026-12-16T18:35 | POST | vercel: rag-fin preview deployment | 11-11 vehicle: preview deployment of owner-test/11-11 at 07f25d57 | 200 |
| 2026-12-16T19:47 | GET | vercel: rag-fin read | 11-11 vehicle: deployment state (QUEUED) | 200 |

11-11 calls logged: 31 of 31

transition check: clear (2026-12-15T21:01)
deployment lock: taken
deployment lock: held for the wait (2026-12-15T21:01): RAG_EVAL_SECRET on Preview and the vehicle's protection
deployment lock: resumed under the same lock (2026-12-16T18:21), first Preview write 2026-12-16T18:30
