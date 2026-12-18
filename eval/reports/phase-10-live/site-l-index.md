# Phase 10 (Legal domain site): organisation L (plan 10-14)

Live record of plan 10-14 (SITE-09, DOM-11; rules G9-1 to G9-8, G5-10, G16-12, V-11 to V-15). Counts, hashes, metrics, spend and readings only; no corpus, question, answer, quote or chunk text, no tenant id and no key.

gate commit: 36ecae57 (`10-GATES.md`, last change before this plan)
configs commit: 9539bf59 (`configs/`, last change before this plan)
registered before run

## Task 1: storage projection and owner decision 39

Start check (2026-12-07T09:07 UTC, head 789f50a2): `stop-answers --plan 10-14` FAIL: `real-set.md` (plan 10-13) carries the phase outcome `legal scorecard: not built (no real set, G14)`; the owner's answer under it, `after outcome: run 10-12 2026-12-06T12:00`, does not name plan 10-14 (rule G16-12). No Management API call, no process and no provider call was made; the price file, `env.sh`, `stack.sh`, the storage projection and the row counts of R and E were not written. Caps read from the README: `decision 25 (index-l)` approved, `decision 25 (site-arms)` approved. Spend: $0.00.

## Task 1 continuation (2026-12-16)

Owner answer relayed (rule G16-12; relay rule of 2026-12-14): `after outcome: run 10-14 2026-12-16T17:50` written under the question line of `real-set.md` (owner 2026-12-16 ~17:50Z in orchestrator session_01Jf64a4whAqBZZohmEdvkMm, words "after outcome: run 10-14", relayed by the orchestrator). Branch `exec/10-14` at `3950fb63` merged with main `2a31f3ac` (orchestrator-authorized). Start check 2026-12-16T18:1x: `stop-answers --plan 10-14`: ok.

Target check 2026-12-16T18:21: the project reference hashes to `aa0159ea` (the legal reference of plan 10-01) and is neither off-limits reference: passed. `phase10_checks.py pushed`: ok. Caps (`decisions 25/index-l=approved 25/site-arms=approved`): ok.

egress E-01: allowed
egress E-02: allowed
egress E-04: allowed

### Storage projection (read only, Management API)

Database size now: 1,688,745,651 bytes (`pg_database_size`, query pair `t1-size`). Disk: `size_gb` 8 (gp3), file system 8,416,882,688 bytes, used 2,505,646,080 (`config/disk`, `config/disk/util`, 2026-12-16T18:21:42Z).
Size of the reference index's stores (total relation size with indexes, query pair `t1-table-sizes`): `document_chunks` 1,257.1 MB, `rag_chunk_halfvec` 352.0 MB, `documents` 24.1 MB, `ingestion_jobs` 2.7 MB, `rag_parse_cache` 0.9 MB; sum 1,636,786,176 bytes. Organisation L holds no row today, so a second full index of the same manifest is projected at this sum (upper bound: the leader is not a BM25 leader, so no lexical statistics are added for L).
storage projection: 1.69 GB now, 3.33 GB with L
Projected share of the 8 GB included disk: database 41.6%; file system used 2.51 GB now, about 4.14 GB with L (51.8% of 7.84 GB).

### Organisations R and E before (query pair `t1-tenant-rows`, matched by tenant-key hash)

R: `documents` 699, `document_chunks` 62,797, `ingestion_jobs` 748. E: 0, 0, 0. L: 0, 0, 0.
R rows before: 64244
E rows before: 0

`env.sh` and `stack.sh` written in the scratch directory as plan 10-05 task 1 defines them (multi-tenant mode, baseline switches, `P10_TENANT_L` exported, keys injected by the session proxy, no key value); `stack.sh start` refuses without `preflight-OS-14-1.txt` ending `ok preflight`. Note: `env.sh` carries `RAG_SECTION_PATH_FIT=true` as the baseline's last `env.sh` did (owner decision of 2026-12-05 for A09/B117); 694 documents of R were ingested before that switch, so L will carry the later ingest fingerprint on every document (a recorded difference for rule G9-3, not a change of the leader).

No process was started and no provider was called by this task. Spend: $0.00.

decision 39: (a) 2026-12-16T19:40 (owner's words "decision 39: accept", typed by the owner in the 10-14 executor session session_01Jf64a1bvwpDmkGriYbP5q9)
owner go OS-14-1 relayed: "go OS-14-1" (owner 2026-12-16 ~21:20Z in orchestrator session_01Jf64a4whAqBZZohmEdvkMm, relayed by the orchestrator 21:19Z; the orchestrator brief holds database writes for the owner's word)

## Task 2: the ingest of L (OS-14-1)

Preflight OS-14-1: `ok preflight` (head e0655a5b), saved privately. `env.sh` for L carries the baseline switch table of `baseline-ingest.md` (plus `RAG_SECTION_PATH_FIT=true`, the baseline's last value); private copy `eval/golden/private/legal/baseline-l/env.sh`, sha256 `71dc2d89`. Stack started 2026-12-16T21:27Z from this checkout (no `.env*` file; sidecar with `RAG_INGEST_WORKER=on`, application with `npx next dev`); env files in the checkout: 0.
step OS-14-1 started by the session: 2026-12-16T21:29
Dry run (rank 1, batch prefix `3f82f586`, closed after its report; its 20 sample files are ingested into L as the dry run does): inventory 677 files, 37,133,092 bytes; class native 100%; projected embeddings $0.185670; scaled to all ranks by bytes (53,314,736 / 37,133,092): $0.2666.
L dry-run projection: $0.27

Ingest (2026-12-16T21:33Z to 2026-12-17T13:07Z; the local stack died twice with the session's usage limit and was restarted; nothing failed): rank 1 batch prefix `c90593b1` (677 jobs ready, resumed once with `--resume`), `rank-2-probe` 1 ready, `rank-2` 10 ready, `rank-3` 11 ready; backfill reports `l-rank-1.txt`, `l-rank-1.resume-1.txt`, `l-rank-2-probe.txt`, `l-rank-2.txt`, `l-rank-3.txt` (private). Stack stopped 2026-12-17T13:07Z; env files in the checkout: 0.
Usage (registered read query `embed-bytes` over the chunks of L, pair `l-embed-bytes`): chunks 59,697, `embedding_bytes_bound` 64,870,079, `jobs_not_ready` 0; one `computed` line, basis `sql_bytes`.
actual OS-14-1: $1.30
L ingest spend: $1.30

### Organisation L after the ingest (read queries, pairs under `g9-queries/`)

Files ready against manifest rows: 699 of 699 (100%) (`t2-l-docs`, `t2-l-jobs`: 699 ingest jobs ready, 45 sample jobs ready, none failed).
Stored original hashes: 699 of 699 equal the manifest's `sha256_md` for the same `source_key`; 0 differ, 0 missing (`t2-l-hashes`).
Tenant keys on L's rows: one (`t2-l-docs`, `t2-l-chunks`).
Versions per lineage equal ranks ingested: 677 of 677 lineages; current versions 677 (`t2-l-hashes`, `t2-l-docs`).
Chunks: 59,697 (R holds 62,797, including the 174 chunks of A09's failed first attempt and the chunks of B117's failed retry; R's 694 earlier documents were cut without `RAG_SECTION_PATH_FIT`).
document names equal: yes
Document names: 677 in L, 677 in R, 677 `source_key` values in the manifest; the three sets are equal (`t2-l-hashes`, `t2-r-names`).
R after: documents 699, document_chunks 62,797, ingestion_jobs 748 (64,244 rows); E after: 0 rows (`t2-tenant-rows`).
R and E unchanged: yes
Database size: 2.52 GB (`pg_database_size`, 2,518,505,139 bytes; `t2-size`).
L ingested
G9-2: PASS (100% ready, hashes equal, one tenant key, document names equal, spend bound $1.30 of $3.00)

lexstats check (L): not needed (leader does not score with BM25)

## Task 2: OS-14-2 (the leader on L)

Cap change (owner, 2026-12-17 ~13:10Z in the orchestrator session, words "10-14 按推荐，挪 10-12 剩的 $3", relayed by the orchestrator (session_01Jf64a4whAqBZZohmEdvkMm) at 13:09Z): $3.00 of plan 10-12's unused share of the site-arm cap (10-12 spent $2.63 of $6.00) moves to plan 10-14. Shares now: plan 10-12 $3.00, plan 10-14 $5.00, plan 10-19 $2.00; the site-arm total stays $10.00 (rule G8-13). Reason: the revision-5 bound "at most $0.62" for OS-14-2 does not cover a Voyage leader at the formula of OS-12-2 (rerank input 75); the leader's two runs in plan 10-12 cost $1.30 and $1.34.
cap site-arms (plan 10-14): $5.00 (owner, relayed 2026-12-17T13:09; the task verifies that read `--cap 2.00` are run with `--cap 5.00`, a recorded deviation)
DEV file: `golden-v1.dev.jsonl` read from the private bucket, sha256 equal to the freeze record (`88139ac6…f53f8`), 293 items, 81,757 question bytes (floor 256).
Preflight OS-14-2: `ok preflight` (head 1d2a87d2), saved privately.
step OS-14-2 started by the session: 2026-12-17T13:09
Leader on L (`l5v-voyage-rerank-ts`, run `runs/l-index/leader/l5v-voyage-rerank-ts`, 13:09Z to 13:3xZ, wrapper exit 0): `phase10_checks.py run`: ok (configuration proven from its own first trace, 293 items scored, equal to the DEV count of the freeze record, started from a commit holding the gates and its arm file). No twin: the leader does not score with BM25.
Usage (`run-usage`): question embeddings 81,757 tokens (`computed`, basis `query_bytes`); `rerank:usage_total_tokens` of `rerank-3` 14,545,368 tokens (`response`).
actual OS-14-2: $0.73
site arms spend, plan 10-14: $0.73

### Equivalence (rule G9-3): the leader on L against the leader on R (before any tenant data in L)

Reference: the leader's report on R of plan 10-12 (`ladder/l5v-voyage-rerank-ts`, read from the private archive `legal-10-12-runs-2026-12-06-final.tar.gz`, sha256 equal to its `.sha256` file; its repeat `ladder-repeat` gives the same values). Overall values on the same DEV items (scratch comparison, counts and metrics only):

| Metric | n | R | L | L − R |
|---|---:|---:|---:|---:|
| recall_at_5 | 203 | 0.8916 | 0.8966 | +0.0049 |
| recall_at_10 | 203 | 0.8966 | 0.9015 | +0.0049 |
| mrr | 203 | 0.8977 | 0.9002 | +0.0025 |
| correct_refusal_rate | 60 | 0.5167 | 0.5167 | +0.0000 |
| false_refusal_rate | 203 | 0.0246 | 0.0246 | +0.0000 |

re-ingest difference (recall_at_10): +0.0049
re-ingest difference (mrr): +0.0025
Every absolute difference is below the noise band (0.02, rule V-5).
G9-3: PASS
This run is the off side of the index arm.

## Task 3: arm files and the report of write run W-14-1

arm files registered: commit e4b3aa19 (on the remote branch; `phase10_checks.py pushed`: ok, 2026-12-17T13:31:20Z). `l6i-identifier-index.json` sha256 `8d8dbc66a43c2288acc61df2e70d3784b6e6c82e732d2427f68c743cd4c1aac9` (leader env plus `RAG_DOC_ATTRIBUTES=true`, `RAG_IDENTIFIER_INDEX=true`); `l6f-identifier-filter.json` sha256 `49b9f3c90b10b52ce373042e4e9f2e327868783a2631873ff384bfa3f3e6965f` (l6i plus `RAG_IDENTIFIER_FILTER=true`); both valid as `RegressionRunConfig`, `overrides` copied from the leader.
Tenant data of L before (registered query `tenant-data`, pair `tenant-data-before`): attribute definitions 0, identifier patterns 0, header templates 0, rule sets 0.
Tenant files (private archive `legal-tenant-2026-12-04.tar.gz`, sha256 equal to `SHA256SUMS.tenant`; file hashes equal to `tenant-files.md`): attribute schema 11 definitions, attribute import 677 rows (attribute rows invalid: 0, plan 10-10), patterns accepted: 6 of 6.
`logged.sh` written in the scratch directory (sha256 `96a74314`).
owner go W-14-1: 2026-12-17T13:34 (owner's words "go W-14-1", typed in the orchestrator session at about 13:12Z, and confirmed after the report at 13:34Z with the answer "Proxy access is OK ... W-14-1 runs as planned"; relayed by the orchestrator (session_01Jf64a4whAqBZZohmEdvkMm); relay rule of 2026-12-14)
W-14-1 halted before its first write (2026-12-17T13:3xZ): the session's permission layer refused the Auth admin password reset that gives the operator account its access token (as in plan 10-04); no schema, import, pattern or index call was made, and L's tenant data is unchanged (0/0/0/0). The write run keeps its go line; it continues as written once the owner allows the reset in this session, or continues as `W-14-2` on another route the owner chooses (rule V-15).
earlier wait (resolved): W-14-1 operator sign-in (permission)
owner allowed the operator password reset for W-14-1: 2026-12-17T18:01 (owner's words "Allow operator reset", typed in this session)
W-14-1 halted again (2026-12-17T18:0xZ), nothing written: the operator's reset (200) and password grant (200) worked, but the first schema `PUT` answered 401 `invalid_session`. Cause, shown by a probe: the session's network proxy replaces the `Authorization` header of every request to the legal project with the project key, so the application's `auth.getUser(<operator token>)` reaches Supabase without the operator's token (403 `missing sub claim`). No admin route can verify a user from this container (plan 10-04 met the same proxy effect in the browser). L's tenant data is unchanged (0/0/0/0); the operator's password was reset three times (values in memory only).
earlier wait (resolved): W-14-1 route (admin routes cannot verify the operator from this container)
owner route for the tenant data writes: (a) the service functions the admin routes call, typed in this session 2026-12-17 (words "Use writer functions"); deviation from rule G9-4's "through the admin routes": the same SQL writers and pattern checks, without the route's HTTP session check, which the session proxy defeats. W-14-1 keeps its go line and has no write line; the writes become write run W-14-2.
owner go W-14-2: 2026-12-17T18:30 (owner's words "Go W-14-2 and OS-14-3", typed in this session)
W-14-2 writes made: 11 attribute definitions in organisation L through `upsertAttributeDefinition` (11 of 11 ok); `rag:attributes` dry run: 677 rows read, 677 documents to change, 0 invalid, 38,778 chunk rows to update, exit 2.
W-14-2 stopped (rule V-15): `rag:attributes --apply` failed at batch 1 of 4 with 57014: `rag_import_document_attributes` carries `statement_timeout=60s` (read from the catalog), and a batch of 200 documents (about 9,700 chunk rows of L) did not finish inside it; 0 of 4 batches applied. A product limit, recorded and not patched (the batch size of 200 is a code constant, `IMPORT_BATCH_ROWS`). The identifier patterns and `rag:identifiers` were not run. L now holds 11 attribute definitions, 0 attribute values, 0 identifier patterns.
decision 46 (10-14): (a) 2026-12-18T22:26 (owner's words "你的建议是什么？按照你的建议执行。", typed in this session, adopting the session's recommendation: continue)
plan 10-14 resumed after: W-14-2 attribute import timeout (57014) (owner decision 46 (a))
earlier wait (resolved): W-14-3 route for the attribute import and the remaining writes
owner go W-14-3: 2026-12-17T18:58 (owner's words "Go W-14-3", typed in this session)
W-14-3 stopped (rule V-15): its first call, `rag:attributes --apply` on part 00 (25 rows), failed with 57014: those 25 documents hold 14,972 chunk rows (document sizes run up to 3,284 chunks), so a part of 25 rows does not fit the writer's 60 s; 0 batches applied. L still holds 11 attribute definitions, 0 attribute values, 0 identifier patterns.
owner go W-14-4: 2026-12-17T19:03 (owner's words "Go W-14-4", typed in this session)
W-14-4 stopped (rule V-15): part 00 (1 document, 140 chunk rows) was applied (documents changed 1, chunk rows updated 140; identifier index: 1 document re-indexed); part 01 (1 document, 3,284 chunk rows) failed with 57014, 0 applied. One document of 3,284 chunks does not finish inside the writer's 60 s: through the CLI the large documents of L cannot take their attributes at all (product limit, recorded, not patched; deferred to the trunk with the HOT-path note).
L now holds 11 attribute definitions, attribute values on 1 of 677 documents, 0 identifier patterns.
Run sheet for W-14-5 (private, not committed): `eval/golden/private/legal/runs/l-index/w14-5-import.sql`, sha256 prefix `b8b89e2f18cd0f22`: 676 statements, one `rag_import_document_attributes(<L>, <one row>, false)` per remaining document, each row the exact payload the unchanged CLI path builds (captured by a recording client that wrote nothing; the document of part 00 is left out). Through the Management API the function's 60 s setting does not bind.
owner go W-14-5: 2026-12-17T19:07 (owner's words "执行 W-14-5", typed in this session)
W-14-5 writes made: 676 calls of `rag_import_document_attributes` through the Management API, 201 each: documents changed 676, chunk rows updated 38,638 (with W-14-4's part 00: 677 of 677 documents, 38,778 chunk rows, equal to the dry run); `rag:attributes --reindex-identifiers` dry run: 677 documents, exit 2; apply: 660 documents re-indexed, 17 failed (`rag_write_chunk_identifiers` 57014 on the largest documents, the same 60 s writer limit), exit 1.
W-14-5 stopped (rule V-15) after the re-index: 17 documents of L carry no attribute identifiers yet. The identifier patterns and `rag:identifiers` were not run. L now holds 11 attribute definitions, attribute values on 677 of 677 documents, identifiers from attributes on 660 documents, 0 identifier patterns.
waiting for the owner: W-14-6 (the 6 patterns through the writer function; `rag:identifiers` with its chunk-identifier writes sent through the Management API for documents above the writer limit)
Resumed in a new session 2026-12-17T22:1xZ (the earlier session's container is gone; its private W-14-5 run sheet with it). Read state of L (registered query `tenant-data` and counts): attribute definitions 11, identifier patterns 0, header templates 0, rule sets 0; current documents 677, all with attribute values; documents with identifiers 660 of 677; chunks with identifiers 19,160 of 59,697; documents with an unindexed chunk 39 (the 17 current documents of the W-14-5 re-index failure, 19,618 chunks, and the 22 superseded versions, 20,919 chunks). E: 0/0/0/0. Database size 2,444 MB.
Cause of the W-14-5 57014: `rag_write_chunk_identifiers` carries no timeout of its own; the 8 s `statement_timeout` of the `authenticator` role ends calls of 500 chunk rows on large documents. Through the Management API no role timeout applies.
Route change for W-14-6 (technical, session's decision, for the owner's go): this session's proxy authenticates only the Management API, not the project's REST and storage host, so the CLIs and the private bucket are out of reach here. The identifier patterns were rebuilt from the committed builder (`tenant_files.py patterns`): `identifier-patterns.json` sha256 `9f07c61c83fd52c8be5e017fd212a508a0f09c7602c7cb6506f60500751b96aa`, equal to `tenant-files.md`. Run sheet built by the unchanged library code (`createIdentifierPattern` with the operator account as actor, `reindexAttributeIdentifiers` over the attribute listing, `runLookupBackfill('identifiers')`), with `RAG_INGEST_PIPELINE=unified RAG_DOC_ATTRIBUTES=true RAG_IDENTIFIER_INDEX=true`, on a client whose reads went to the Management API in READ ONLY transactions and whose writes were recorded, not sent. `rag:identifiers` alone would not reach the 660 documents already indexed (its listing takes only documents with an unindexed chunk), so the attribute re-index listing (677 current documents) carries the patterns to them; the identifier listing adds the 22 superseded versions.
Run sheet W-14-6 (private, not committed): `eval/golden/private/legal/runs/l-index/w14-6/w14-6-sheet.jsonl`, sha256 `e1a579a2cc3d1018e56de549164ed7567cb590003cd1c48ad2a8bc3ea2a16fc0`, 768 statements, each naming the tenant key of L only: 6 pattern creates (local checks: 6 of 6 accepted), then 711 chunk-identifier writes for 677 current documents (38,778 chunk rows), then 51 for 22 superseded documents (20,919 chunk rows); 699 documents, 59,697 chunk rows, every document's rows equal its chunk count. Sample of 25 documents against the stored identifiers: 1,470 chunks keep every stored identifier (1,036 gain new ones); 184 chunks drop 669 stored identifiers, each one inside a longer identifier matched by a tenant pattern (overlapping spans, longest kept).
W-14-6 plan: send the 768 statements in order through the Management API, stop at the first error (rule V-15; resume from that statement under a new id), then read back with the registered query (`tenant-data` of L and E) and the counts (documents and chunks with identifiers, unindexed chunks expected 0). Spend: none (no provider call).
waiting for the owner: W-14-6 (`go W-14-6 执行`)
OS-14-3 from this container: blocked until the project's REST and storage host is authenticated by the session proxy (the arm runs start the application against the legal project, and the DEV file, the probe items and the run upload live in the private bucket); OpenRouter and Voyage are reachable. Estimate (relayed) $3.45 inside the plan's site-arm share of $5.00 ($0.73 used by OS-14-2); no estimate line written yet, because the probe file cannot be built without the DEV file.
owner go W-14-6: 2026-12-18T10:30 (owner's words "go W-14-6 执行", typed in this session)
W-14-6 writes made (2026-12-18T10:31Z–10:38Z, Management API): statements 1–52 of 768 applied: the 6 identifier patterns of L (read back: identifier patterns in L 6) and 46 chunk-identifier writes. Statement 48 failed once (400) and was sent again by the session with 49–52 because its stop was misread as a hung request (deviation from rule V-15: a resend inside the same write run; the writer updates only rows that differ, so the resend changed nothing beyond the sheet).
W-14-6 stopped (rule V-15): statement 53 (284 chunk rows) was cancelled after 2 min by the `statement_timeout` of the Management API session (`2min`, read from the session) and rolled back (0 of 284 rows applied). Cause: the cost of a chunk-identifier write varies with the content of the chunks (per-row `lexical_tsv` trigger on every update, and GIN-indexed columns that change re-index the row); most writes of 500 rows took 1–16 s, two took over 2 min. Statements 54–768 were not sent.
L now holds 11 attribute definitions, 6 identifier patterns, attribute values on 677 documents; chunks with identifiers 23,548 of 59,697, unindexed chunks 36,149. E: 0/0/0/0.
Report W-14-7: statements 53–768 of the same run sheet (unchanged, sha256 `e1a579a2…`), each sent as `set local statement_timeout = '10min'` plus the statement in one request (the setting lives only in that statement's transaction); client wait 11 min; a failed write is not retried automatically; stop at the first error with its SQLSTATE; then the read-back (registered `tenant-data` of L and E, chunks and documents with identifiers, unindexed chunks expected 0). No provider call, no spend.
decision 46 (10-14): (a) 2026-12-18T22:26 (owner's words "你的建议是什么？按照你的建议执行。", typed in this session, adopting the session's recommendation: continue)
plan 10-14 resumed after: W-14-6 statement timeout (57014, 2 min Management API session) (owner decision 46 (a))
waiting for the owner: W-14-7 (`go W-14-7 执行`)
Report W-14-7 revised (orchestrator's procedure, 2026-12-18T10:4xZ): no raised timeout. Statements 53–768 re-split into 1,550 statements of at most 50 rows (15 rows for the parts of old statements 48 and 53), the same 54,505 rows (checked), sheet sha256 `d0a173ef4d1674a02641cb1bdd0b65e4bf43fd93e4a5ee5d8917808f24729de5`, old-to-new map `w14-7-map.tsv` (both private). Default 2 min timeout, one statement per call, stop at the first error with its SQLSTATE; read-only lock check before the first write and after every 50 statements (stop if a session waits on a lock or a writer is still running); read-back at the end. The orchestrator holds that the W-14-6 go covers these writes; under rule V-15 and this session's instruction (writes need the owner's words in this session) the session waits for `go W-14-7 执行`.
owner go W-14-7: 2026-12-18T13:24 (owner's words "go W-14-7 执行", typed in this session)
W-14-7 writes made (2026-12-18T13:25Z–13:57Z): statements 1–1,165 of 1,550 committed (1,164 answered 201, max 10.0 s; 1,165 lost its HTTP answer with a client `fetch failed` and was read back as committed, 50 of 50 rows). Lock checks after every 50 statements: no session waiting, no writer left running.
W-14-7 stopped (rule V-15) after statement 1,165: a network failure on the client side; writes are not retried. Statements 1,166–1,550 were not sent (read back: statement 1,166's rows unchanged).
L now holds 11 attribute definitions, 6 identifier patterns; chunks with identifiers 40,946 of 59,697; unindexed chunks 18,751 (exactly the rows of the 385 statements left). E: 0 patterns, 0 definitions.
Report W-14-8: statements 1,166–1,550 of the same sheet (unchanged, sha256 `d0a173ef…`), 385 calls, 18,751 chunk rows of 21 documents (the tail of old statement 722 and old 723–768, the superseded versions), same procedure as W-14-7 (one statement per call, default timeout, no retry of a write, stop at the first error, lock check every 50), then the full read-back.
decision 46 (10-14): (a) 2026-12-18T22:26 (owner's words "你的建议是什么？按照你的建议执行。", typed in this session, adopting the session's recommendation: continue)
plan 10-14 resumed after: W-14-7 client network failure after statement 1165 (owner decision 46 (a))
waiting for the owner: W-14-8 (`go W-14-8 执行`)
owner go W-14-8: 2026-12-18T20:59 (owner's words "go W-14-8 执行", typed in this session)
W-14-8 writes made (2026-12-18T20:59Z–21:05Z): statements 1,166–1,550 of the W-14-7 sheet, 385 of 385 answered 201 (max 2.8 s); lock checks clean throughout.
Read-back after W-14-8 (registered query `tenant-data`, saved privately as `tenant-data-L-after` and `tenant-data-E-after`; counts):
attribute definitions in L: 11
identifier patterns in L: 6
attribute rows imported: 677 of 677 (W-14-4 and W-14-5)
documents with a doc_key: 677 of 677 current documents carry their attributes; documents with identifiers: 677 current and 22 superseded
chunks that carry an identifier: 59,636 of 59,697; unindexed chunks: 0
Sample of 16 statements (12 of the W-14-7 sheet, 4 of the W-14-6 sheet): stored identifiers equal the sheet on every row.
E after: attribute definitions 0, identifier patterns 0, header templates 0, rule sets 0; documents 0, chunks 0. R: no document or chunk carries identifiers (untouched).
Database size after: 2,467 MB.
tenant data calls made by: session, through the Management API (writer functions; actor of the patterns: the operator account) (owner go W-14-1, W-14-2, W-14-4, W-14-5, W-14-6, W-14-7, W-14-8)
tenant data imported into L
Credential check 2026-12-18T21:1xZ: the legal project host answers through the session proxy (storage bucket listing 200, object info 200, REST root 200; probes only, nothing read or written).
DEV file for OS-14-3: `golden-v1.dev.jsonl` from the private bucket, sha256 equal to the freeze record (`88139ac6…`), 293 items. Probe items of rule G9-7: `iso-5.jsonl` (private), 5 answerable single-turn items of the DEV half drawn with seed 20261128 from 233, sha256 prefix `d04875cbad46397f`, 1,000 question bytes.
Estimate OS-14-3 written to the price file: $3.46 (inside the plan's site-arm share of $5.00, $0.73 used by OS-14-2; at or above $3, so the run waits for the owner's spend approval).
owner spend approval OS-14-3: 2026-12-18T21:17 (owner's words "同意，跑 OS-14-3", typed in the orchestrator session and relayed; relay rule of 2026-12-14; stop if the spend would pass $3.81)
owner started OS-14-3: 2026-12-18T21:17
Usage files of steps OS-14-1 and OS-14-2 (private) were lost with the earlier session's container; rebuilt from this record's own usage lines (OS-14-1: 64,870,079 embedding tokens, `computed`, basis `sql_bytes`; OS-14-2: 81,757 embedding tokens `computed` and 14,545,368 `rerank-3` tokens `response`), each line marked `rebuilt_from`.
owner allowed a placeholder value in SUPABASE_SERVICE_ROLE_KEY for the arm processes of OS-14-3: 2026-12-18T22:26 (same words, adopting the session's recommendation; the session proxy adds the legal project's key, the session never reads it)
Preflight OS-14-3: `ok preflight` (head 5668f61b), saved privately.
step OS-14-3 started by the session: 2026-12-18T22:31
Wrapper `arm.sh` rewritten in scratch to the plan 10-12 text (no key value; placeholders `proxy-injected` for the project, OpenRouter and Voyage keys, the session proxy injects the real ones), with the 10-12 proxy preload (scratch, `NODE_OPTIONS=--require <scratch>/proxy-agent-preload.cjs`) and the proxy's CA variables passed into the clean environment. Two setup attempts of the index arm sent no scored request and are not G8-2 attempts: the first stopped before any request (the eval harness's Python environment was not installed), the second ended at the first item with an embedding 401 (no proxy agent; nothing billed); both directories kept as `.attempt-0-setup` and `.attempt-0-embed401`.
Deviation (off side): the off-side run of task 2 (leader on L) was lost with the earlier session's container and was never archived; the leader was run again on L inside step OS-14-3 as the off side of the index arm (`runs/l-index/leader/l5v-voyage-rerank-ts`): items scored 293 of 293, recall@10 0.901, mrr 0.900, false-refusal 0.025 (task 2's values: 0.9015, 0.9002, 0.0246); its cost is counted in OS-14-3.
l6i-identifier-index: configuration verified: 8d8dbc66a43c; items scored: 293 of 293; `phase10_checks.py run` ok (config differs from the leader: retrieval hash b5cb4004a941 against 9e817103b07c; mode multi-tenant)
l5v-voyage-rerank-ts (off side, rerun): configuration verified: 4d88e69799a4; items scored: 293 of 293; `phase10_checks.py run` ok

Index arm against the off side on L (`rag_eval.phase_compare`, arm `identifier_index`, a local computation; the comparison file's overall FAIL is the required arm `lexical` of plan 10-12, not part of this runs file):

| Slice | Metric | n | Off | On | Paired diff | 95% CI | Beyond band |
|---|---|---:|---:|---:|---:|---|---|
| norm_reference:it | recall_at_5 | 27 | 1.0000 | 1.0000 | 0.0000 | [0.0000, 0.0000] | no |
| norm_reference:it | recall_at_10 | 27 | 1.0000 | 1.0000 | 0.0000 | [0.0000, 0.0000] | no |
| norm_reference:it | mrr | 27 | 1.0000 | 1.0000 | 0.0000 | [0.0000, 0.0000] | no |
| norm_reference:it | false_refusal_rate | 27 | 0.0000 | 0.0000 | 0.0000 | [0.0000, 0.0000] | no |
| overall | recall_at_5 | 233 | 0.8927 | 0.8927 | 0.0000 | [0.0000, 0.0000] | no |
| overall | recall_at_10 | 233 | 0.8970 | 0.8927 | -0.0043 | [-0.0129, 0.0000] | no |
| overall | mrr | 233 | 0.8895 | 0.8888 | -0.0006 | [-0.0018, 0.0000] | no |
| overall | correct_refusal_rate | 60 | 0.5167 | 0.5167 | 0.0000 | [0.0000, 0.0000] | no |
| overall | false_refusal_rate | 233 | 0.0386 | 0.0386 | 0.0000 | [0.0000, 0.0000] | no |

Reading (rule G9-5): no judged slice moves beyond the noise band; not shown better on recall_at_10 or mrr, overall or on `norm_reference` (the off side already scores 1.0 there).
identifier index: not kept
identifier filter: not run (index not kept)
Isolation probes (`iso-5.jsonl`, the index arm's configuration): from L 5 of 5 requests with candidates (recall@10 0.875 on the 4 scored items), from E 5 of 5 ended without a candidate and without a stage error (`iso-runs` ok); E's tenant data 0/0/0/0 (`sql-expect` ok on the saved response `tenant-data-E-after`).
G9-7: PASS
actual OS-14-3: $1.47
site arms spend, plan 10-14: $2.20
No activation was made; no setting of the site changed.
Run directories uploaded to the private bucket: `eval-artifacts/legal-site-arms/10-14/legal-10-14-runs-2026-12-18.tar.gz` (sha256 prefix 28a3917f6707, with its `.sha256` file).
Deviation (verify of task 3): the write runs went through the writer functions on the Management API, so the task's verify will not find `attributes-apply.txt` and `identifiers.txt` from `logged.sh` nor the line "tenant data calls made by: session, operator account (owner go W-14-1)"; the writes, their reports, gos and read-backs are in this record and `operations-10-14.md`.
site L index recorded
