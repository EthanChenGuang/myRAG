# Phase 8.1 plan 08.1-02: operations log

Purpose: read-only inventory of the medical project and its deployment (plan 08.1-02, task 1). Access route: Supabase Management API with the proxy-injected token, owner exception of 2026-11-26 12:05Z (D-02); Vercel project read through the session's Vercel connector. Every statement is a read; the database statements went to the read-only query endpoint. One line per call: UTC time, method, endpoint kind, purpose, HTTP status. This log holds no value, no text and no credential.

target ref8: e9539992

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-11-30T14:50:40Z | GET | management api, project | target check: reference, name and region of the target | 200 |
| 2026-11-30T14:50:48Z | POST | management api, database query read-only | probe of the read-only endpoint | 201 |
| 2026-11-30T14:50:54Z | POST | management api, database query read-only | names of the public tables | 201 |
| 2026-11-30T14:50:59Z | POST | management api, database query read-only | column names of four tables | 201 |
| 2026-11-30T14:51:14Z | POST | management api, database query read-only | counts by tenant, status, doc type, pipeline, fingerprint, language, lexical version, profiles | 201 |
| 2026-11-30T14:51:33Z | POST | management api, database query read-only | metadata keys and fingerprint counts per tenant | 201 |
| 2026-11-30T14:51:38Z | POST | management api, database query read-only | identity of the two organisations (eval tenant) | 201 |
| 2026-11-30T14:51:39Z | POST | management api, database query read-only | creation window of the eval tenant's ready documents | 201 |
| 2026-11-30T14:51:47Z | POST | management api, database query read-only | doc type of the eval tenant's ready documents | 201 |
| 2026-11-30T14:51:56Z | POST | management api, database query read-only | median chunk length in characters | 201 |
| 2026-11-30T14:52:25Z | POST | management api, database query read-only | chunk token count, first page (sent outside the proxy, refused, no data) | 401 |
| 2026-11-30T14:52:34Z | POST | management api, database query read-only | chunk token count, page 1 of 9 (text counted in memory, not kept) | 201 |
| 2026-11-30T14:52:45Z | POST | management api, database query read-only | chunk token count, page 2 of 9 | 201 |
| 2026-11-30T14:52:54Z | POST | management api, database query read-only | chunk token count, page 3 of 9 | 201 |
| 2026-11-30T14:53:02Z | POST | management api, database query read-only | chunk token count, page 4 of 9 | 201 |
| 2026-11-30T14:53:11Z | POST | management api, database query read-only | chunk token count, page 5 of 9 | 201 |
| 2026-11-30T14:53:19Z | POST | management api, database query read-only | chunk token count, page 6 of 9 | 201 |
| 2026-11-30T14:53:28Z | POST | management api, database query read-only | chunk token count, page 7 of 9 | 201 |
| 2026-11-30T14:53:36Z | POST | management api, database query read-only | chunk token count, page 8 of 9 | 201 |
| 2026-11-30T14:53:41Z | POST | management api, database query read-only | chunk token count, page 9 of 9 | 201 |
| 2026-11-30T14:53:55Z | GET | management api, database migrations | applied migration list | 200 |
| 2026-11-30T14:54:05Z | GET | vercel, projects | project id of the deployment | 200 |
| 2026-11-30T14:54:15Z | GET | vercel, deployments | latest ready production deployment and its commit | 200 |
| 2026-11-30T14:54:43Z | POST | management api, database query read-only | catalog presence of objects of migration numbers without a history row | 201 |
| 2026-11-30T14:54:50Z | GET | vercel, project variables (not decrypted) | variable names and plain values | 200 |
| 2026-11-30T14:55:05Z | local | command probe `npm run rag:embedding -- status` | command route probe; stopped before any network call | exit 1 |
| 2026-11-30T14:55:14Z | POST | management api, database query read-only | object listing of the private eval bucket (names and sizes only) | 201 |
| 2026-11-30T14:55:28Z | POST | management api, database query read-only | private export of document id, source key and status (no text) | 201 |
| 2026-11-30T14:55:52Z | POST | management api, database query read-only | search path setting of the rag functions | 201 |
| 2026-11-30T14:56:23Z | POST | management api, database query read-only | chunk language labels, lexical version and chunking profile of the eval tenant | 201 |
| 2026-11-30T15:05:05Z | GET | storage, private eval bucket (service role, read) | download of the frozen eval archive holding golden v1 (one object) | 200 |
| 2026-11-30T15:25:54Z | POST | management api, database query read-only | column names of the document table (repeat of the private export, task 2 input) | 201 |
| 2026-11-30T15:26:02Z | POST | management api, database query read-only | private export of document id, file name and status (no text), repeated | 201 |
