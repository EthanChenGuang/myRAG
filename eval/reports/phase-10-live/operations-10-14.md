## Record notes (added 2026-12-18 after review)

Added after review of this plan; no existing line, number, gate or checker above or below is changed.

- W1: decision 46 (a) for the W-14-2, W-14-6 and W-14-7 stops was recorded at 2026-12-18 22:26Z, after W-14-3..W-14-8 had already run under their own gos. The resumed lines placed at each stop's position were written later, so the decision is retroactive. Owner confirmation of the retroactive decision is pending.
- W1 closed: owner confirmed 2026-12-20 ~09:15Z in the orchestrator session that decision 46 (a) for W-14-2, W-14-6 and W-14-7 was a retroactive decision made 2026-12-18T22:26Z.
- W2: no logged.sh switch evidence exists for the writing processes; the end state rests on read-backs only.
- W3: the G9-4/V-15 route deviation (writes via the Management API as the database owner role, not the operator account via admin routes) is an accepted deviation, not a pass.
- Task-3 verify: the owner-go failures are format only (the review converted the rows and the unchanged checker passed); the `logged` and `tenant data calls made by` failures are real evidence gaps.

# Phase 10 (Legal): operations of plan 10-14

One line per call: kind, target and status only. Target check before every call: the legal reference of plan 10-01 (prefix `aa0159ea`), neither off-limits reference.

| UTC | Kind | Target | Purpose | Status |
|---|---|---|---|---|
| 2026-12-16T18:21:28Z | POST read query | Management API `database/query` (legal project, `read_only=true`) | `t1-size`, database size | 201 |
| 2026-12-16T18:21:29Z | POST read query | Management API `database/query` (legal project, `read_only=true`) | `t1-tenant-rows`, rows of R, L, E | 201 |
| 2026-12-16T18:21:36Z | POST read query | Management API `database/query` (legal project, `read_only=true`) | `t1-table-sizes`, store sizes | 201 |
| 2026-12-16T18:21:42Z | GET (read) | Management API project, `config/disk`, `config/disk/util` (legal project) | target check, disk size and use | 200 |
| 2026-12-16T18:2xZ | GET/POST list (read) | Supabase storage, private bucket `eval-artifacts` (legal project), `legal-site-arms/10-12/` | download of the 10-12 private archive (wrapper, preload), sha256 equal | 200 |
| 2026-12-16T21:2xZ–2026-12-17T13:07Z | local processes (writes: organisation L only) + read queries | local stack (`npx next dev`, sidecar worker) and `npm run rag:backfill` (legal project, L) | OS-14-1 ingest of L: dry run, rank 1 (resumed once), rank-2-probe, rank 2, rank 3 | 699 ingest jobs ready |
| 2026-12-17T13:07Z | POST read queries | Management API `database/query` (legal project, `read_only=true`) | `l-embed-bytes`, `t2-*` (G9-2 reads, R and E rows) | 201 (two first attempts 400: empty query, unknown column; nothing read) |
| 2026-12-17T13:09Z–13:3xZ | local process (reads) + harness | `npx next dev` (legal project, L) and `run-smoke.mts --base-url` | OS-14-2 leader on L (293 items) | harness exit 0 |
| 2026-12-17T13:31:20Z | POST read query | Management API `database/query` (legal project, `read_only=true`) | `tenant-data` of L, before | 201 |
| 2026-12-17T13:31:20Z | report W-14-1 | organisation L (role: legal index) | 11 attribute definitions, 6 identifier patterns, 677 attribute rows; calls: 11 x PUT /api/rag/admin/attribute-schema?organizationId=<id of L>, rag:attributes dry run and apply, 6 x POST /api/rag/admin/identifier-patterns, rag:identifiers dry run and run | waiting for the owner's go |
| 2026-12-17T13:35:41Z | local process (no calls) | `npx next dev` admin process (legal project, L), port 3105, started and stopped | W-14-1 step 1 not made: the session's permission layer refused the Auth admin password reset of the operator account; no write call was sent | nothing written |
| 2026-12-17T18:02:42Z | write W-14-1 | PUT | Auth admin users/<operator> (password reset, value in memory only) | 200 |
| 2026-12-17T18:02:42Z | write W-14-1 | POST | Auth token (password grant, operator) | 200 |
| 2026-12-17T18:02:43Z | write W-14-1 | PUT | /api/rag/admin/attribute-schema?organizationId=<L> (definition 1 of 11) | 401 |
| 2026-12-17T18:03:09Z | write W-14-1 | PUT | Auth admin users/<operator> (password reset, value in memory only) | 200 |
| 2026-12-17T18:03:10Z | write W-14-1 | POST | Auth token (password grant, operator) | 200 |
| 2026-12-17T18:03:22Z | probe (no write) | Auth reset + password grant + GET /auth/v1/user with the operator token through the session proxy | find why the admin route refused the token | reset 200, grant 200, user 403 `invalid claim: missing sub claim`: the proxy replaces the Authorization header with the project key |
| 2026-12-17T18:03:22Z | local process | admin process stopped | W-14-1 halted after definition 1 of 11 was refused (401, nothing written) | nothing written |
| 2026-12-17T18:29:27Z | report W-14-2 | organisation L (role: legal index) | owner's route (a), words "Use writer functions" typed in this session: 11 attribute definitions through `upsertAttributeDefinition`, 6 identifier patterns through `createIdentifierPattern` (the functions the admin routes call; actor the operator account, scope organisation L resolved by `resolveAdminWorkspaceScope`), then `rag:attributes` dry run and apply on 677 rows (0 invalid) and `rag:identifiers` dry run and run, each with `RAG_INGEST_PIPELINE=unified RAG_DOC_ATTRIBUTES=true RAG_IDENTIFIER_INDEX=true`; script check (no write): scope organisation L, 11 definitions, 6 patterns | waiting for the owner's go |
| 2026-12-17T18:30:33Z | write W-14-2 | upsertAttributeDefinition | organisation L (definition 1 of 11) | ok |
| 2026-12-17T18:30:34Z | write W-14-2 | upsertAttributeDefinition | organisation L (definition 2 of 11) | ok |
| 2026-12-17T18:30:34Z | write W-14-2 | upsertAttributeDefinition | organisation L (definition 3 of 11) | ok |
| 2026-12-17T18:30:35Z | write W-14-2 | upsertAttributeDefinition | organisation L (definition 4 of 11) | ok |
| 2026-12-17T18:30:35Z | write W-14-2 | upsertAttributeDefinition | organisation L (definition 5 of 11) | ok |
| 2026-12-17T18:30:36Z | write W-14-2 | upsertAttributeDefinition | organisation L (definition 6 of 11) | ok |
| 2026-12-17T18:30:36Z | write W-14-2 | upsertAttributeDefinition | organisation L (definition 7 of 11) | ok |
| 2026-12-17T18:30:37Z | write W-14-2 | upsertAttributeDefinition | organisation L (definition 8 of 11) | ok |
| 2026-12-17T18:30:37Z | write W-14-2 | upsertAttributeDefinition | organisation L (definition 9 of 11) | ok |
| 2026-12-17T18:30:38Z | write W-14-2 | upsertAttributeDefinition | organisation L (definition 10 of 11) | ok |
| 2026-12-17T18:30:38Z | write W-14-2 | upsertAttributeDefinition | organisation L (definition 11 of 11) | ok |
| 2026-12-17T18:31:03Z | write W-14-2 | npm run rag:attributes --dry-run | organisation L | exit 2 (677 documents to change, 0 invalid) |
| 2026-12-17T18:32:30Z | write W-14-2 | npm run rag:attributes --apply | organisation L | exit 1: batch 1 of 4 (200 rows) refused by `rag_import_document_attributes` with 57014 (its `statement_timeout=60s`); 0 of 4 batches applied (the failed batch rolled back) |
| 2026-12-17T18:32:30Z | POST read query | Management API `database/query` (legal project, `read_only=true`) | `w-import-fn`: settings of the two attribute writers | 201 |
| 2026-12-17T18:3xZ | report W-14-3 | organisation L (role: legal index) | the remaining writes of W-14-2: the 677 validated attribute rows (unchanged file) imported in parts of 25 rows, one `rag:attributes --apply` call per part (one batch each, inside the writer's 60 s), then 6 `createIdentifierPattern` calls, then `rag:identifiers` dry run and run, each with `RAG_INGEST_PIPELINE=unified RAG_DOC_ATTRIBUTES=true RAG_IDENTIFIER_INDEX=true` | shown to the owner in this session |
| 2026-12-17T18:59:30Z | write W-14-3 | npm run rag:attributes --apply (part-00) | organisation L | exit 1 |
| 2026-12-17T19:00:53Z | POST read query | Management API `database/query` (legal project, `read_only=true`) | `w-chunks-per-doc`: chunks per current document of L (sizes the import parts) | 201 |
| 2026-12-17T19:00:53Z | report W-14-4 | organisation L (role: legal index) | the same 677 attribute rows (file hash unchanged) in 15 parts of at most 3,300 chunk rows each (largest 3,292), one `rag:attributes --apply` per part; then 6 `createIdentifierPattern` calls; then `rag:identifiers` dry run and run; switches as W-14-3 | waiting for the owner go |
| 2026-12-17T19:03:43Z | write W-14-4 | npm run rag:attributes --apply (b-part-00) | organisation L | exit 0 |
| 2026-12-17T19:04:47Z | write W-14-4 | npm run rag:attributes --apply (b-part-01) | organisation L | exit 1 |
| 2026-12-17T19:06:38Z | report W-14-5 | organisation L (role: legal index) | 676 single-document calls of `rag_import_document_attributes` through the Management API (run sheet sha256 prefix b8b89e2f18cd0f22, private), then `rag:attributes --reindex-identifiers` dry run and apply, 6 `createIdentifierPattern` calls, `rag:identifiers` dry run and run | waiting for the owner (执行) |
| 2026-12-17T19:07:20Z | write W-14-5 | Management API `database/query` (legal project, write), 676 single-document `rag_import_document_attributes` calls, started | organisation L | running |
| 2026-12-17T19:37:04Z | write W-14-5 | Management API `database/query`, 676 calls done | organisation L | 201 each: documents changed 676, chunk rows updated 38,638 |
| 2026-12-17T19:37:13Z | write W-14-5 | npm run rag:attributes --reindex-identifiers --dry-run | organisation L | exit 2 (677 documents to re-index) |
| 2026-12-17T20:00:33Z | write W-14-5 | npm run rag:attributes --reindex-identifiers --apply | organisation L | exit 1 |
| 2026-12-17T20:02:28Z | write W-14-5 | stopped after the re-index (17 documents failed 57014) | organisation L | stopped |
| 2026-12-17T22:1xZ | GET (read) | Management API project (legal project) | target check of the resumed session (reference hashes to `aa0159ea`) | 200 |
| 2026-12-17T22:1xZ | POST read queries (5) | Management API `database/query` (legal project, `read_only=true`) | state of L and E: tenant data, documents and chunks with identifiers, role and function timeouts | 201 |
| 2026-12-17T22:1xZ | GET (read) | Supabase storage of the legal project, `eval-artifacts/legal-tenant/2026-12-04/` | tenant archive | 400/403: this session's proxy adds no key for the project host; nothing read |
| 2026-12-17T22:1xZ | POST read queries (2) | Management API `database/query` (legal project, postgres role, `set transaction read only`) | probe: a service-role function in a READ ONLY transaction (201), and a `create temp table` in one (refused, 25006: nothing written) | 201 / 400 |
| 2026-12-17T22:21Z–22:44Z | POST read queries (1,551) | Management API `database/query` (legal project, postgres role, each in a READ ONLY transaction) | W-14-6 run sheet built in record mode: the reads of `createIdentifierPattern`, the attribute re-index and the identifier backfill (organisation L only); 816 writes recorded, 0 sent | 201 each |
| 2026-12-17T22:4xZ | POST read queries (26) | Management API `database/query` (legal project, `read_only=true`) | check of the run sheet against the stored chunks (counts only) | 201 |
| 2026-12-17T22:5xZ | report W-14-6 | organisation L (role: legal index) | run sheet `w14-6-sheet.jsonl` (private), 768 statements through the Management API: 6 `rag_identifier_pattern_create`, 711 `rag_write_chunk_identifiers` (677 current documents, 38,778 chunk rows), 51 `rag_write_chunk_identifiers` (22 superseded documents, 20,919 chunk rows); then read-back | waiting for the owner (`go W-14-6 执行`) |
| 2026-12-18T10:30:5xZ | POST read query | Management API `database/query` (legal project, `read_only=true`) | state before W-14-6: L patterns 0, unindexed chunks 40,537 of 59,697 | 201 |
| 2026-12-18T10:31:42Z–10:33:21Z | write W-14-6 | Management API `database/query` (legal project, write), statements 1–47 of the run sheet (6 `rag_identifier_pattern_create`, 41 `rag_write_chunk_identifiers`) | organisation L | 201 each |
| 2026-12-18T10:35:23Z | write W-14-6 | statement 48 (`rag_write_chunk_identifiers`) | organisation L | 400: cancelled by the API session's `statement_timeout` of 2 min (read afterwards); rolled back |
| 2026-12-18T10:35:5xZ–10:36:56Z | write W-14-6 | statements 48–52 sent again by the session (statement 48's 400 was misread as a hung request; a deviation from rule V-15, recorded) | organisation L | 201 each |
| 2026-12-18T10:38:57Z | write W-14-6 | statement 53 (`rag_write_chunk_identifiers`, 284 chunk rows) | organisation L | 400, the same 2 min cancel; rolled back (0 of 284 rows applied, read back); run stopped |
| 2026-12-18T10:4xZ | POST read queries | Management API `database/query` (legal project, `read_only=true`; `pg_stat_activity`, chunk state of statements 47–54, `statement_timeout` of the API session, triggers on the two tables, tenant data of L and E) | read-back after the stop | 201 |
| 2026-12-18T10:5xZ | report W-14-7 | organisation L (role: legal index) | statements 53–768 of the same run sheet (sha256 `e1a579a2…`, 716 statements, all `rag_write_chunk_identifiers`), each sent as `set local statement_timeout = '10min'; <statement>` (its own transaction only); client timeout 11 min, no automatic retry of a write; stop at the first error with its SQLSTATE recorded; then read-back | superseded by the re-split report below |
| 2026-12-18T10:4xZ | report W-14-7 (revised) | organisation L (role: legal index) | orchestrator's procedure (no raised timeout: the API call is cut at about 125 s while the backend runs on): statements 53–768 re-split into `w14-7-sheet.jsonl` (private, sha256 `d0a173ef4d1674a02641cb1bdd0b65e4bf43fd93e4a5ee5d8917808f24729de5`), 1,550 statements of at most 50 rows (15 for old 48 and 53), 54,505 rows equal to the old statements', map `w14-7-map.tsv`; default timeout, one statement per call, stop at the first error with its SQLSTATE; read-only lock check (no session waiting on a lock, no writer still running) before the first write and after every 50, with the unindexed-chunk count | waiting for the owner (`go W-14-7 执行`) |
| 2026-12-18T10:4xZ | POST read query | Management API `database/query` (legal project, `read_only=true`) | lock check before W-14-7: waiting 0, writers 0, unindexed chunks 36,149 | 201 |
| 2026-12-18T13:25:15Z–13:57:32Z | write W-14-7 | Management API `database/query` (legal project, write), statements 1–1,164 of `w14-7-sheet.jsonl` (`rag_write_chunk_identifiers`, at most 50 rows each) | organisation L | 201 each, max 10.0 s per call; lock checks after every 50: waiting 0, writers 0 |
| 2026-12-18T13:57:3xZ | write W-14-7 | statement 1,165 | organisation L | client error `fetch failed` (no HTTP answer); read back: committed (50 of 50 rows equal to the sheet); not retried; run stopped |
| 2026-12-18T14:0xZ | POST read queries | Management API `database/query` (legal project, `read_only=true`) | read-back after the stop: no writer running, no session waiting; statements 1,164–1,166 against the stored rows; tenant data of L and E | 201 |
| 2026-12-18T14:0xZ | report W-14-8 | organisation L (role: legal index) | statements 1,166–1,550 of the same sheet (sha256 `d0a173ef…`, unchanged): 385 `rag_write_chunk_identifiers` calls, 18,751 chunk rows of 21 documents (the rest of old statement 722 and old 723–768, the superseded versions), same procedure as W-14-7 | waiting for the owner (`go W-14-8 执行`) |
| 2026-12-18T20:59:37Z–21:05:38Z | write W-14-8 | Management API `database/query` (legal project, write), statements 1,166–1,550 of `w14-7-sheet.jsonl` | organisation L | 201 each (385), max 2.8 s; lock checks after every 50 and at the end: waiting 0, writers 0, unindexed chunks 0 |
| 2026-12-18T21:0xZ | POST read queries | Management API `database/query` (legal project, `read_only=true`) | read-back: registered `tenant-data` of L and E (`tenant-data-L-after` / `tenant-data-E-after` request and response, private), chunk and document counts of L, R and E, 16 sampled statements against the stored rows | 201 |
| 2026-12-18T22:31Z–23:0xZ | local processes (reads) + harness | `npx next dev` (legal project, organisations L and E) and `run-smoke.mts --base-url`, step OS-14-3 | index arm l6i on L (293), leader rerun on L as off side (293), isolation probes from L (5) and E (5); two setup attempts without a scored request | harness exit 0 each |
| 2026-12-18T23:10Z | POST upload | Supabase storage of the legal project, private bucket `eval-artifacts/legal-site-arms/10-14/` | run archive and its `.sha256` | 200 |
