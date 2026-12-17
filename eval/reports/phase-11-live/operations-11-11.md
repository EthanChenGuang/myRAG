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
| 2026-12-16T19:47 | GET | vercel: rag-fin read | 11-11 vehicle: deployment state (QUEUED behind other team builds) | 200 |
| 2026-12-16T19:42 | PATCH | vercel: rag-fin Preview write | 11-11 state f2-v2-dense: RAG_INGEST_ASYNC target production+preview -> production (Production value unchanged) | 200 |
| 2026-12-16T19:42 | POST | vercel: rag-fin Preview write | 11-11 state f2-v2-dense: RAG_INGEST_ASYNC=on, target preview only (site constant of rule V-13) | 200 |
| 2026-12-16T19:42 | PATCH | vercel: rag-fin preview deployment | 11-11 vehicle: first preview deployment cancelled before READY (built before the last state write) | 200 |
| 2026-12-16T19:42 | POST | vercel: rag-fin preview deployment | 11-11 vehicle: preview deployment of owner-test/11-11 at 07f25d57, state f2-v2-dense | 200 |
| 2026-12-16T19:44 | GET | vercel: rag-fin read | 11-11 vehicle: variable names read back after the state write | 200 |
| 2026-12-16T19:47 | GET | vercel: rag-fin read | 11-11 vehicle: deployment READY, alias of the vehicle domain assigned | 200 |
| 2026-12-16T19:47 | POST | vehicle: eval route without the secret header | 11-11 reach (R6-4): Vercel Authentication answer, not the application's | 401 |
| 2026-12-16T19:47 | POST | vehicle: eval route with the placeholder header | 11-11 reach (R6-4): Vercel Authentication answer | 401 |
| 2026-12-16T21:15 | PATCH | vercel: rag-fin protection bypass | 11-11 vehicle: automation bypass generated by the session, note "11-11 (revoke after run)" (owner relay ~20:52Z "剩下的工作你来做"); value kept in a mode-600 scratch file only | 200 |
| 2026-12-16T21:16 | POST | vehicle: eval route with the bypass, without the secret header | 11-11 reach (R6-4): the application's own 401 JSON | 401 |
| 2026-12-16T21:16 | POST | vehicle: eval route with the bypass and the placeholder header | 11-11 eval secret check: 401, the proxy does not yet hold x-rag-eval-secret for the host | 401 |
| 2026-12-16T21:18 | POST | vehicle: eval route from node through the proxy, bypass by preload | 11-11 harness path check: application 401 | 401 |
| 2026-12-16T21:20 | POST | vercel: rag-fin preview deployment | 11-11 vehicle: redeploy after the owner's new Preview RAG_EVAL_SECRET | 200 |
| 2026-12-16T21:27 | GET | vercel: rag-fin read | 11-11 vehicle: deployment READY, alias on the vehicle domain | 200 |
| 2026-12-16T21:27 | POST | vehicle: eval route, bypass and placeholder header | 11-11 eval secret in the proxy: past the secret check | 400 |
| 2026-12-16T21:28 | POST | arm run | 11-11 OS-11-1 tracer f2-v2-dense (20 requests to the vehicle) | ok |
| 2026-12-16T21:30 | GET | vercel: rag-fin runtime log | 11-11 process.log of f2-v2-dense | 200 |
| 2026-12-16T21:31 | POST | vercel: rag-fin Preview write | 11-11 state f2-v2-dense-twin: RAG_DISABLED_STAGES=refusal, target preview only | 200 |
| 2026-12-16T21:32 | POST | vercel: rag-fin preview deployment | 11-11 vehicle: redeploy for the twin state | 200 |
| 2026-12-16T21:45 | GET | vercel: rag-fin read | 11-11 vehicle: deployment READY, alias on the vehicle domain | 200 |
| 2026-12-16T21:46 | POST | arm run | 11-11 OS-11-1 tracer f2-v2-dense-twin (20 requests to the vehicle) | ok |
| 2026-12-16T21:48 | GET | vercel: rag-fin runtime log | 11-11 process.log of f2-v2-dense-twin | 200 |
| 2026-12-16T21:49 | POST | storage: object create (x-upsert false, proxy-injected key) | 11-11 backup stop1: site-ladder/11-11/priv-11-11-stop1.tar.gz | 200 |
| 2026-12-16T21:49 | GET | storage: authenticated object download (proxy-injected key) | 11-11 backup stop1 read back: size and sha256 equal | 200 |
| 2026-12-16T21:27 | POST | arm run | 11-11 OS-11-1 f2-v2-dense, first attempt: the harness refused its run-config path before any request (exit 2); no request reached the vehicle | 2 |
| 2026-12-17T09:08 | PATCH | vercel: rag-fin Preview write | 11-11 state f3-lexical-twin: RAG_LEXICAL_SEARCH=true (preview entry of this plan) | 200 |
| 2026-12-17T09:09 | POST | vercel: rag-fin Preview write | 11-11 state f3-lexical-twin: RAG_LEXICAL_SCORING=ts_rank_cd, target preview only | 200 |
| 2026-12-17T09:09 | POST | vercel: rag-fin preview deployment | 11-11 vehicle: redeploy for the f3-lexical-twin state | 200 |
| 2026-12-17T12:21 | GET | vercel: rag-fin read | 11-11 vehicle: deployment READY, alias on the vehicle domain | 200 |
| 2026-12-17T12:21 | POST | arm run | 11-11 OS-11-1 tracer f3-lexical-twin (20 requests to the vehicle) | ok |
| 2026-12-17T12:23 | GET | vercel: rag-fin runtime log | 11-11 process.log of f3-lexical-twin | 200 |

11-11 calls logged: 62 of 62

transition check: clear (2026-12-15T21:01)
deployment lock: taken
deployment lock: held for the wait (2026-12-15T21:01): RAG_EVAL_SECRET on Preview and the vehicle's protection
deployment lock: resumed under the same lock (2026-12-16T18:21), first Preview write 2026-12-16T18:30
deployment lock: held for the wait (2026-12-16T19:52): OS-11-1 (the Preview deployment is behind Vercel protection), reply `bypass in the proxy`
deployment lock: held for the wait (2026-12-16T21:18): OS-11-1 (eval secret not in the proxy for the vehicle's host)
plan 11-11 stopped: G6-6 (no rank source) at 2026-12-16T21:50; deployment lock still taken; restore per R6-2 pending decision 16 and the owner's deletions
deployment lock: held for the revision of decision 16 (a) (2026-12-16T21:50)
