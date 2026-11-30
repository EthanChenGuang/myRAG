# Phase 8.1 plan 08.1-04: operations log

Purpose: readiness of the medical project and its deployment (plan 08.1-04). Access route: Supabase Management API with the proxy-injected token (D-02); Vercel read through the session's Vercel connector. The session starts free reads only (R0-11); every step that changes the medical site is on a run sheet the owner starts. One line per call: UTC time, method, endpoint kind, purpose, HTTP status. This log holds no value, no text and no credential.

target ref8: e9539992

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-11-30T15:31:35Z | GET | management api, project | target check: reference, name and region of the target (match; not a forbidden value) | 200 |
| 2026-11-30T15:32:01Z | POST | management api, database query read-only | step 1 grants-query: catalog privileges of anon, authenticated, service_role and search path of the search and terminology functions | 201 |
| 2026-11-30T15:32:56Z | GET | storage, private eval bucket (service role, read) | step 2: download of the frozen eval archive holding the corpus manifest and golden v1 (one object) | 200 |
| 2026-11-30T15:33:12Z | POST | storage, private eval bucket (service role, read) | step 2: object listing of the private eval bucket (names and sizes only) | 200 |
| 2026-11-30T15:33:42Z | POST | management api, database query read-only | step 2: column names of the document table | 201 |
| 2026-11-30T15:34:03Z | POST | management api, database query read-only | step 2 readiness-reads: manifest files with a current ready document, tenant key, stale lexical chunks (hashes only sent, no text) | 201 |
| 2026-11-30T15:34:47Z | POST | management api, database query read-only | task 3 prepare: organisations with document and member counts (ids only) | 201 |
| 2026-11-30T15:35:21Z | POST | storage, private eval bucket (service role, read) | task 3 prepare: object listing of the bucket root (names only) | 200 |
| 2026-11-30T15:36:17Z | local | command probe `npm run rag:lexstats -- status --tenant <eval tenant>` (status command, writes nothing) | command route probe: route available in this session; statistics not enabled | exit 0 |
| 2026-11-30T21:16:28Z | local | command (sheet B1) `npm run rag:relex -- --tenant <eval tenant> --dry-run` | refused at start: the server environment check wants OPENAI_API_KEY; no database call | exit 1 |
| 2026-11-30T21:16:51Z | local | command (sheet B1) same, with a placeholder OPENAI_API_KEY (presence check only; relex makes no model call) | refused at start: NEXT_PUBLIC_SUPABASE_ANON_KEY missing; no database call | exit 1 |
| 2026-11-30T21:17:15Z | local | command (sheet B1) same, with placeholders for OPENAI_API_KEY and NEXT_PUBLIC_SUPABASE_ANON_KEY (presence checks only) | dry run, nothing written; total would update 0, so B2 (relex write) is skipped | exit 0 |
| 2026-11-30T21:19:30Z | local | command (sheet B3) `npm run rag:lexstats -- enable --tenant <eval tenant>` | not started: refused by the session's permission guard before it ran; handed back to the owner | not run |

| 2026-11-30T21:22:57Z | POST | rag-med eval route, empty body (poll, no retrieval) | task 3: wait for the redeploy; old deployment answers | 404 |
| 2026-11-30T21:24:08Z | POST | rag-med eval route, empty body (poll, no retrieval) | task 3: new deployment serves the route; header not accepted yet | 401 |
| 2026-11-30T21:24:19Z | local | command (sheet B3) `npm run rag:lexstats -- enable --tenant <eval tenant>`, started at the owner's word in this session | statistics enabled: state ready, clean, pending 0 (writes to the medical database; $0.00) | exit 0 |
| 2026-11-30T21:26:12Z | local | command (step 2) `npm run rag:lexstats -- check --tenant <eval tenant>` (status command, writes nothing) | clean, ready | exit 0 |
| 2026-11-30T21:27:03Z | POST | management api, database query read-only | step 2: stale lexical chunks of the eval tenant | 201 |
| 2026-11-30T21:27:10Z | none | provider usage of the batch | no batch and no paid call ran in task 2; nothing to read | n/a |

| 2026-11-30T21:27:27Z | POST | rag-med eval route, empty body (poll, no retrieval) | task 3: retry after one minute; the injected header is still not accepted; runner not started | 401 |

| 2026-11-30T21:33:22Z | POST | rag-med eval route, empty body (poll, no retrieval) | task 3: wait for dpl_8bnnCprGk3XpKZhrG1JwA2w3qLVs (the 21:22Z deployment dpl_3MxNJsvsxykdU46PxJnv8rVy8EHw carried the unsaved secret) | 401 |
| 2026-11-30T21:34:30Z | POST | rag-med eval route, empty body (poll, no retrieval) | task 3: wait | 401 |
| 2026-11-30T21:35:31Z | POST | rag-med eval route, empty body (poll, no retrieval) | task 3: route accepts the injected header; empty body refused | 400 |
| 2026-11-30T21:35:52Z | local | runner (sheet C4) probe item, eval organisation | the runner's fetch bypassed the proxy, so no header; nothing retrieved | exit 3 (401) |
| 2026-11-30T21:36:16Z | local | runner (sheet C4) probe item, eval organisation, with NODE_USE_ENV_PROXY=1 | 1 trace written; started at the owner's word for sheet C | exit 0 |
| 2026-11-30T21:36:48Z | local | runner (sheet C5) 5 isolation items, empty organisation | 5 traces, 0 candidates each | exit 0 |
| 2026-11-30T21:37:00Z | GET | vercel, deployment | step 3: state, commit and aliases of dpl_8bnnCprGk3XpKZhrG1JwA2w3qLVs | 200 |
| 2026-11-30T21:37:05Z | GET | vercel, project variables (not decrypted) | step 3 switch-read: variable names and plain values | 200 |
| 2026-11-30T21:37:14Z | GET | openrouter, key usage (proxy-injected) | step 3: provider usage after the probe runs | 200 |

deployment lock: taken
deployment lock: released
