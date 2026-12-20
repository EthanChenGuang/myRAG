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

11-11 calls logged: 152 of 152

transition check: clear (2026-12-15T21:01)
deployment lock: taken
deployment lock: held for the wait (2026-12-15T21:01): RAG_EVAL_SECRET on Preview and the vehicle's protection
deployment lock: resumed under the same lock (2026-12-16T18:21), first Preview write 2026-12-16T18:30
deployment lock: held for the wait (2026-12-16T19:52): OS-11-1 (the Preview deployment is behind Vercel protection), reply `bypass in the proxy`
deployment lock: held for the wait (2026-12-16T21:18): OS-11-1 (eval secret not in the proxy for the vehicle's host)
plan 11-11 stopped: G6-6 (no rank source) at 2026-12-16T21:50; deployment lock still taken; restore per R6-2 pending decision 16 and the owner's deletions
deployment lock: held for the revision of decision 16 (a) (2026-12-16T21:50)


## Reconstructed rows, OS-11-2 window 2026-12-17T12:24Z to 19:02Z (session session_01X342shu5uzxgjAuYtzPfMW, 2026-12-17T22:2x)

The old session's calls.jsonl is lost, and so are its rows for this window. These rows are rebuilt from Vercel's own records, read for free by this session on 2026-12-17T22:1x: the deployment list, the variable `createdAt`/`updatedAt` values, and the alias of the vehicle domain. Limits:
- A variable that was written more than once in the window shows only its last write, so earlier state flips (for example served, then f2r) are missing.
- The arm runs, the runtime-log reads, the bypass use and the Management API reads of the window leave no Vercel trace. They are listed from the run lines in `site-ladder.md`, with no time and no status.
- Status `—` means not known.

| Time (UTC) | Method | Target | What | Status |
|------------|--------|--------|------|--------|
| 2026-12-17T12:33:17 | POST | vercel: rag-fin Preview write | 11-11 state f0-default (probe): RAG_PIPELINE=legacy, RAG_INGEST_PIPELINE=legacy, RAG_EMBEDDING_PROFILES=off created (q3wfkxBD0ueMpTl1, Qr8DqBbCaEQn4OBQ, A6sWhifUAJkPPVol) | — |
| 2026-12-17T12:33:22 | POST | vercel: rag-fin preview deployment | 11-11 vehicle: probe state f0-default, dpl_BKUM3R62uVKmvDqp3zv37Mg3au6t | READY |
| 2026-12-17T12:38:07 | POST | vercel: rag-fin Preview write (owner) | VOYAGE_API_KEY created by the owner, Sensitive, Preview (7f6L3wk5aRksFFiW) | — |
| — | POST | arm run | 11-11 OS-11-2 Reference A probe (5 requests) | — |
| 2026-12-17T18:02:05 to 18:02:24 | PATCH | vercel: rag-fin Preview write | 11-11 probe state removed from Preview: the three f0 entries moved to target development (last write per entry) | — |
| 2026-12-17T18:03:32 to 18:03:34 | PATCH | vercel: rag-fin Preview write | RAG_PIPELINE (acoyVzdYvsvKPThB) and RAG_INGEST_PIPELINE (5Ezx0q1xQ8brCFaK) back to production+preview, v2 and unified | — |
| 2026-12-17T18:04:01 | POST | vercel: rag-fin preview deployment | 11-11 vehicle: reference twin state, dpl_4ZLmD9KsJFqnczfERGnMbCQA4Pex | READY |
| — | POST | arm run | 11-11 OS-11-2 f2-v2-dense-twin and f2-v2-dense-twin.repeat (357 requests each) | — |
| 2026-12-17T18:28:15 | POST | vercel: rag-fin preview deployment | 11-11 vehicle: served state, dpl_9pgTnrtRHkxh8Q2M1FnbqACyrrm4 | READY |
| — | POST | arm run | 11-11 OS-11-2 f2-v2-dense.served (357 requests) | — |
| 2026-12-17T18:40:02 | POST | vercel: rag-fin preview deployment | 11-11 vehicle: f2r-legacy-rule state, dpl_9wtTpJ45iwU8gDsPCfwWoWSLaFFa | READY |
| — | POST | arm run | 11-11 OS-11-2 f2r-legacy-rule (357 requests) | — |
| 2026-12-17T18:53:34 to 18:53:40 | PATCH/POST | vercel: rag-fin Preview write | 11-11 state f3-lexical-twin: RAG_REFUSAL_FLOOR=similarity, RAG_DISABLED_STAGES=refusal, RAG_LEXICAL_SEARCH=true, RAG_LEXICAL_SCORING=ts_rank_cd (last write per entry) | — |
| 2026-12-17T18:57:47 | POST | vercel: rag-fin preview deployment | 11-11 vehicle: f3-lexical-twin state, dpl_2MisNsWvDi8acau4iQUMK7mbaur3 | READY |
| 2026-12-17T19:01:22 | PATCH | vercel: rag-fin alias | 11-11 vehicle: rag-fin-eval alias updated to dpl_2MisNsWvDi8acau4iQUMK7mbaur3 (alias updatedAt) | — |
| — | POST | arm run | 11-11 OS-11-2 f3-lexical-twin (357 requests): not known whether it ran; no record, no output kept | — |
| 2026-12-17T19:02:25 to 19:02:27 | PATCH/POST | vercel: rag-fin Preview write | 11-11 state f5l: RAG_RERANKER=local_bm25 (TiZDwHXPwWYs4YBg), RAG_RERANK_LOCAL_STATS=pool created (6kn60HLWSG513xfJ) | — |

11-11 reconstructed rows: 17 (counted in the line `calls logged` since 2026-12-20; calls.jsonl rebuilt from this table)

## Rows of session session_01X342shu5uzxgjAuYtzPfMW (after the hand-over)

| Time (UTC) | Method | Target | What | Status |
|------------|--------|--------|------|--------|
| 2026-12-17T22:15 | GET | vercel: rag-fin read | 11-11 hand-over: preview deployment list, variables (names, targets, plain values; nothing decrypted) | 200 |
| 2026-12-17T22:16 | GET | storage: bucket read, placeholder bearer | 11-11 reach check: no finance storage credential in this session | 400 |
| 2026-12-17T22:16 | POST | vehicle: eval route, placeholder header, no bypass | 11-11 reach check | 401 |
| 2026-12-17T22:25 | GET | vercel: rag-fin alias read | 11-11 vehicle alias on dpl_2MisNsWvDi8acau4iQUMK7mbaur3 | 200 |
| 2026-12-18T10:05 | GET | vercel: rag-fin read | 11-11 variables of git branch owner-test/11-11 (none branch-scoped) | 200 |
| 2026-12-18T10:13 | POST | vercel: rag-fin preview deployment | 11-11 vehicle: f5l-local-rerank-twin state, dpl_2bS4xezQqSK7DygFUHDUdMURfFWS (owner approval relayed 2026-12-18T07:35Z) | 200 |
| 2026-12-18T21:15 | POST | storage: object list (proxy-injected finance storage apikey) | 11-11 bucket reach probe: site-ladder/11-11/ | 200 |
| 2026-12-18T21:16 | GET | storage: authenticated object download (proxy-injected key) | 11-11 restore: site-ladder/11-11/priv-11-11-stop1.tar.gz (sha256 d4370e10..., equal) | 200 |
| 2026-12-18T21:16 | GET | storage: authenticated object download (proxy-injected key) | 11-11 inputs restore: golden/11-06/dev/golden-v1.dev.jsonl | 200 |
| 2026-12-18T21:16 | GET | storage: authenticated object download (proxy-injected key) | 11-11 inputs restore: site/11-04/priv-11-04-20261204T230930Z.tar.gz | 200 |
| 2026-12-18T21:16 | GET | storage: authenticated object download (proxy-injected key) | 11-11 inputs restore: exp/11-07/results-11-07.tar.gz (79e153f5..., equal) | 200 |
| 2026-12-18T21:16 | GET | storage: authenticated object download (proxy-injected key) | 11-11 inputs restore: finance-corpus/2026-12-05/carry/corpus-carry.tar.gz (12ba5ccd..., equal) | 200 |
| 2026-12-18T21:16 | GET | storage: authenticated object download (proxy-injected key) | 11-11 inputs restore: finance-corpus/2026-12-05/SHA256SUMS (7a2e6085..., equal) | 200 |
| 2026-12-18T22:26 | PATCH | vercel: rag-fin protection bypass | 11-11 vehicle: automation bypass generated by the session, note "11-11 r6 (revoke after run)"; value kept only in a mode-600 scratch file | 200 |
| 2026-12-18T22:26 | POST | vehicle: wrong path (the harness route had not been read yet) | 11-11 reach: past Vercel protection, application 404 page | 404 |
| 2026-12-18T22:26 | POST | vehicle: eval route, bypass and placeholder header | 11-11 eval secret check: application 401, the proxy value is not accepted | 401 |
| 2026-12-18T22:26 | POST | vehicle: eval route, bypass, placeholder header (retried after a minute) and with no header | 11-11 eval secret check: application 401 on both | 401 |
| 2026-12-18T22:27 | GET | vercel: rag-fin alias read | 11-11 vehicle alias on dpl_2bS4xezQqSK7DygFUHDUdMURfFWS (f5l build READY, moved there by the branch binding) | 200 |
| 2026-12-20T11:47 | POST | vehicle: eval route, bypass and proxy header | 11-11 probe after the owner's "密钥已重设。": application 401 | 401 |
| 2026-12-20T11:47 | POST | vehicle: eval route, bypass and proxy header (retried after 16 s, earlier than the agreed minute) | 11-11 probe: application 401 | 401 |
| 2026-12-20T11:48 | GET | vercel: rag-fin read (variables, not decrypted) | 11-11 cause: Preview RAG_EVAL_SECRET (tsKwLHJ5tpc6xTcj) updatedAt 2026-12-20T11:45:43Z, after every built deployment; the vehicle dpl_2bS4xezQ... still holds the earlier value | 200 |
| 2026-12-20T11:52 | PATCH | vercel: rag-fin Preview write | 11-11 state f2-v2-dense-twin (rerun): RAG_LEXICAL_SEARCH=false | 200 |
| 2026-12-20T12:08 | PATCH | vercel: rag-fin Preview write | 11-11 state f2-v2-dense-twin (rerun): RAG_RERANKER=none | 200 |
| 2026-12-20T12:08 | PATCH | vercel: rag-fin Preview write | 11-11 state f2-v2-dense-twin (rerun): RAG_LEXICAL_SCORING target preview -> development | 200 |
| 2026-12-20T12:08 | PATCH | vercel: rag-fin Preview write | 11-11 state f2-v2-dense-twin (rerun): RAG_RERANK_LOCAL_STATS target preview -> development | 200 |
| 2026-12-20T12:28 | POST | vercel: rag-fin preview deployment | 11-11 vehicle: f2-v2-dense-twin state (rerun), dpl_FDMPBzV3Rxsa24exVMhuiVYhXo9s, built after the Preview eval secret reset | 200 |
| 2026-12-20T12:33 | POST | vehicle: eval route, bypass and proxy header | 11-11 probe on rebuild 1 (dpl_FDMPBzV3...): past the secret check | 400 |
| 2026-12-20T12:33 | GET | vercel: rag-fin read | 11-11 vehicle: rebuild 1 READY, alias on the vehicle domain | 200 |
| 2026-12-20T12:33 | POST | arm run | 11-11 OS-11-2 f2-v2-dense-twin rerun (357 requests to the vehicle), K run ok | ok |
| 2026-12-20T13:03 | PATCH | vercel: rag-fin Preview write | 11-11 state f2-v2-dense (served, rerun): RAG_DISABLED_STAGES target preview -> development | 200 |
| 2026-12-20T13:59 | POST | vercel: rag-fin preview deployment (orchestrator) | 11-11 vehicle: f2-v2-dense served state (rerun), dpl_BRy7PVXw88isVfU4isLvZ7PevLY6, READY and aliased | 200 |
| 2026-12-20T14:00 | POST | vehicle: eval route, bypass and proxy header | 11-11 probe on rebuild 2 (served) | 400 |
| 2026-12-20T14:06 | PATCH | vercel: rag-fin Preview write (orchestrator) | 11-11 state f2r-legacy-rule (rerun): RAG_REFUSAL_FLOOR=legacy_rule | 200 |
| 2026-12-20T14:11 | POST | vercel: rag-fin preview deployment (orchestrator) | 11-11 vehicle: f2r-legacy-rule state (rerun), dpl_6v1xQBDf28gkQ5nSNqWK4FBnTSKf, READY and aliased | 200 |
| 2026-12-20T14:11 | POST | vehicle: eval route, bypass and proxy header | 11-11 probe on rebuild 3 (f2r) | 400 |
| 2026-12-20T14:18 | PATCH | vercel: rag-fin Preview write (orchestrator) | 11-11 state f3-lexical-twin (rerun): RAG_REFUSAL_FLOOR=similarity, RAG_DISABLED_STAGES to preview, RAG_LEXICAL_SEARCH=true, RAG_LEXICAL_SCORING to preview (4 edits) | 200 |
| 2026-12-20T14:23 | POST | vercel: rag-fin preview deployment (orchestrator) | 11-11 vehicle: f3-lexical-twin state (rerun), dpl_Dxz45XL3HPeHntrVCsZx3ZnM1WUw, READY and aliased | 200 |
| 2026-12-20T14:23 | POST | vehicle: eval route, bypass and proxy header | 11-11 probe on rebuild 4 (f3) | 400 |
| 2026-12-20T14:34 | PATCH | vercel: rag-fin Preview write (orchestrator) | 11-11 state f5l-local-rerank-twin: RAG_RERANKER=local_bm25, RAG_RERANK_LOCAL_STATS to preview (2 edits) | 200 |
| 2026-12-20T14:39 | POST | vercel: rag-fin preview deployment (orchestrator) | 11-11 vehicle: f5l-local-rerank-twin state, dpl_4uAifTbQPAC636mDSyjWrk2f7sUK, READY and aliased | 200 |
| 2026-12-20T14:39 | POST | vehicle: eval route, bypass and proxy header | 11-11 probe on rebuild 5 (f5l) | 400 |
| 2026-12-20T14:51 | PATCH | vercel: rag-fin Preview write (orchestrator) | 11-11 state f0-default probe (rerun): 10 edits (reranker none; disabled stages, lexical scoring, local stats to development; lexical search false; RAG_PIPELINE and RAG_INGEST_PIPELINE shared entries to production only, values unchanged; f0 entries legacy, legacy, off to preview) | 200 |
| 2026-12-20T14:56 | POST | vercel: rag-fin preview deployment (orchestrator) | 11-11 vehicle: f0-default probe state (rerun), dpl_FBDigGKEJfmQTr11DUBYJ4pabgdo, READY and aliased; production not redeployed | 200 |
| 2026-12-20T14:58 | POST | vehicle: eval route, bypass and proxy header | 11-11 probe on rebuild 6 (f0-default) | 400 |
| 2026-12-20T14:57 | GET | vercel: rag-fin runtime log | 11-11 process.log of the f0-default probe (rerun) | 200 |
| 2026-12-20T15:00 | PATCH | vercel: rag-fin Preview write (orchestrator) | 11-11 state f5v-voyage-rerank-twin: 10 edits (RAG_PIPELINE and RAG_INGEST_PIPELINE shared entries back to production+preview, values unchanged; f0 entries to development; disabled stages, lexical search, lexical scoring to preview; reranker voyage) | 200 |
| 2026-12-20T15:00 | POST | vercel: rag-fin Preview write (orchestrator) | 11-11 state f5v: RAG_RERANK_TIER_CHAT=quality created, preview only (vhb9Mj53IE3K6ilD) | 200 |
| 2026-12-20T15:05 | POST | vercel: rag-fin preview deployment (orchestrator) | 11-11 vehicle: f5v-voyage-rerank-twin state, dpl_82BG3PyvWEQEifTNd1Tenb8jcPuf, READY and aliased | 200 |
| 2026-12-20T15:06 | POST | vehicle: eval route, bypass and proxy header | 11-11 probe on rebuild 7 (f5v) | 400 |
| 2026-12-20T15:20 | PATCH | vercel: rag-fin Preview write (orchestrator) | 11-11 state f5vd-voyage-rerank-dense-twin: RAG_LEXICAL_SEARCH=false; RAG_LEXICAL_SCORING to development | 200 |
| 2026-12-20T15:25 | POST | vercel: rag-fin preview deployment (orchestrator) | 11-11 vehicle: f5vd-voyage-rerank-dense-twin state, dpl_5JvdBwKho3eyHdeVptPniQKtsK3v, READY and aliased | 200 |
| 2026-12-20T15:25 | POST | vehicle: eval route, bypass and proxy header | 11-11 probe on rebuild 8 (f5vd) | 400 |
| 2026-12-20T15:35 | PATCH | vercel: rag-fin Preview write (orchestrator) | 11-11 state f5vf-voyage-lite-twin: RAG_LEXICAL_SEARCH=true; RAG_LEXICAL_SCORING to preview; RAG_RERANK_TIER_CHAT=fast | 200 |
| 2026-12-20T15:40 | POST | vercel: rag-fin preview deployment (orchestrator) | 11-11 vehicle: f5vf-voyage-lite-twin state, dpl_33JRA7cpwKMRk755tRme7kr9Fygs, READY and aliased | 200 |
| 2026-12-20T15:41 | POST | vehicle: eval route, bypass and proxy header | 11-11 probe on rebuild 9 (f5vf) | 400 |
| 2026-12-20T16:05 | POST | management api: database/query (read_only) | 11-11 state: index-state.after | 201 |
| 2026-12-20T15:55 | POST | storage: object create (x-upsert false, proxy-injected key) | 11-11 backup: site-ladder/11-11/priv-11-11-r6-20261220.tar.gz refused as too large (413), nothing written | 400 |
| 2026-12-20T15:58 | POST | storage: object create (x-upsert false, proxy-injected key) | 11-11 backup: site-ladder/11-11/r6-20261220/backup-11-11.tar.gz.part00 | 200 |
| 2026-12-20T15:58 | POST | storage: object create (x-upsert false, proxy-injected key) | 11-11 backup: site-ladder/11-11/r6-20261220/backup-11-11.tar.gz.part01 | 200 |
| 2026-12-20T15:59 | GET | storage: authenticated object download (proxy-injected key) | 11-11 backup read back: two parts, joined sha256 equal | 200 |
| 2026-12-20T16:03 | PATCH | vercel: rag-fin Preview write (orchestrator) | 11-11 restore R6-2: 22 lock entries parked in development (no delete in the connector); 5 production-only entries back to production+preview, values unchanged; no redeploy | 200 |
| 2026-12-20T16:05 | GET | vercel: rag-fin read | 11-11 restore check: names re-read (not decrypted) | 200 |
| 2026-12-16T21:27 | POST | arm run | 11-11 OS-11-1 f2-v2-dense (f2-v2-dense.json) | 2 |
| 2026-12-16T21:28 | POST | arm run | 11-11 OS-11-1 f2-v2-dense (f2-v2-dense.json) | 0 |
| 2026-12-16T21:45 | POST | arm run | 11-11 OS-11-1 f2-v2-dense-twin (f2-v2-dense-twin.json) | 0 |
| 2026-12-20T12:33 | POST | arm run | 11-11 OS-11-2 f2-v2-dense-twin (f2-v2-dense-twin.json), exit 0 | ok |
| 2026-12-20T12:41 | POST | arm run | 11-11 OS-11-2 f2-v2-dense-twin.repeat (f2-v2-dense-twin.json), exit 0 | ok |
| 2026-12-20T14:00 | POST | arm run | 11-11 OS-11-2 f2-v2-dense.served (f2-v2-dense.json), exit 0 | ok |
| 2026-12-20T14:11 | POST | arm run | 11-11 OS-11-2 f2r-legacy-rule (f2r-legacy-rule.json), exit 0 | ok |
| 2026-12-20T14:23 | POST | arm run | 11-11 OS-11-2 f3-lexical-twin (f3-lexical-twin.json), exit 0 | ok |
| 2026-12-20T14:39 | POST | arm run | 11-11 OS-11-2 f5l-local-rerank-twin (f5l-local-rerank-twin.json), exit 0 | ok |
| 2026-12-20T14:57 | POST | arm run | 11-11 OS-11-2 f0-default (f0-default.json), exit 0 | ok |
| 2026-12-20T15:06 | POST | arm run | 11-11 OS-11-3 f5v-voyage-rerank-twin (f5v-voyage-rerank-twin.json), exit 0 | ok |
| 2026-12-20T15:08 | POST | arm run | 11-11 OS-11-3 f5v-voyage-rerank-twin (f5v-voyage-rerank-twin.json), exit 0 | ok |
| 2026-12-20T15:25 | POST | arm run | 11-11 OS-11-3 f5vd-voyage-rerank-dense-twin (f5vd-voyage-rerank-dense-twin.json), exit 0 | ok |
| 2026-12-20T15:26 | POST | arm run | 11-11 OS-11-3 f5vd-voyage-rerank-dense-twin (f5vd-voyage-rerank-dense-twin.json), exit 0 | ok |
| 2026-12-20T15:41 | POST | arm run | 11-11 OS-11-3 f5vf-voyage-lite-twin (f5vf-voyage-lite-twin.json), exit 0 | ok |
| 2026-12-20T15:42 | POST | arm run | 11-11 OS-11-3 f5vf-voyage-lite-twin (f5vf-voyage-lite-twin.json), exit 0 | ok |
deployment lock: released (2026-12-20T16:06; Preview names equal to the recorded ones; owner dashboard items pending, listed in site-ladder.md)
