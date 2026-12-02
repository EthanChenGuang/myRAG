# Medical project: re-import of the 35 not-ready 08.1-06 files (quick task 261202-rlr)

Target: medical project `fsgaeysipkukqoocgzbx` only. Owner decision (orchestrator session, 2026-12-02): 「同意：医疗库应用 1022；调 Large 导入剩下 35 个文件，导完调回 Micro」. Owner start phrase, typed in this executor session at 2026-12-02T19:52Z: 「医疗库：应用 1022，调 Large，导入 35 个文件，完成后调回 Micro：开始」. Code: main 7417cc15 (merge train 62). Credentials come from the session environment and the proxy, are checked for presence only and are never printed. One line per call; this log holds counts, ids and error classes only.

| UTC | Method | Endpoint kind | Purpose / result | Status |
|---|---|---|---|---|
| 2026-12-02T19:4x | GET/POST | management API, project, addons, read-only SQL | prep: ACTIVE_HEALTHY, ci_micro; 1020 applied, 1022 not; ledger: 228 added, 193 ready, 35 not ready (bcd4c601: 29 queued, 1 chunking, 5 failed) | 200/201 |
| 2026-12-02T19:52:48Z | POST | management API, database query | 1022 prebuild: CREATE INDEX CONCURRENTLY idx_document_chunks_tenant_current_id (14 s); valid and ready | 201 |
| 2026-12-02T19:53:15Z | POST | management API, database migrations | 1022_finetune_export_keyset applied (version 20261202195317); body has v_after, VOLATILE, EXECUTE service_role only | 200 |
| 2026-12-02T19:53:29Z | PATCH | management API, billing addons | compute to Large (ci_large) under the owner's phrase | 200 |
| 2026-12-02T19:54:35Z | GET | management API, project status (polled from 19:53:58Z) | RESIZING, then ACTIVE_HEALTHY, addon ci_large | 200 |
| 2026-12-02T19:55Z–19:58Z | GET | storage, private eval bucket (service role, read) | fresh container: listing plus restore of the v2 addition manifest (sha256 d4af939c…, matches) and the 228 PDFs (six in parallel); every PDF sha256 matches its ledger file_sha256 | 200 |
| 2026-12-02T19:56Z | GET | management API, read-only SQL | stored job settings of bcd4c601 (fixed routing, cloud off, ocr it, profile general@1), active embedding profile openai-3-small-1536; the 193 ready added documents carry two ingest fingerprints (ab95a9b0… 150, b6adc83b… 43) | 201 |
| 2026-12-02T19:57Z | LOCAL | `uv sync --locked` (extras ray, preflight, chunking, docling); `npm ci` with the CUDA binaries of onnxruntime-node skipped | lockfiles only, no package added | 0 |
| 2026-12-02T19:58Z | LOCAL | sidecar parse service on 127.0.0.1:8090 (worker off, session-only secret) and `next dev` on 127.0.0.1:3100 (recorded plain values of the site: unified, async, cloud parse off, PDF image chunks off, embeddings via openrouter, languages it; embed checkpoint on, callback read timeout 1200 s; placeholder keys), started with setsid nohup | sidecar health 200; internal route without the secret 401 | 200/401 |
| 2026-12-02T19:59:53Z | CLI | `rag:backfill --resume bcd4c601 --runner ray` (concurrency 1, budget 1.00 as created) | at start: ingest ready 12, skipped_duplicate 181, failed 5, chunking 1, queued 29 | running |
| 2026-12-02T20:57:11Z | CLI | end of `rag:backfill --resume bcd4c601` | end report: ingest ready 40 (12 at start, so 28 more of the 35), skipped_duplicate 181, failed 7 (profile_write_failed 2: 025767, 043004; lease_expired 3: 042739, 045318, 048946; callback_transient 2: 041562, 047048); recorded actual $0.059; the Ray process logged a native stack trace at shutdown, after the last job | exit |
| 2026-12-02T20:57:21Z | CLI | `rag:backfill --source manifest:… --budget 1.00 --concurrency 1 --runner ray` (one catch-up batch, as planned) | inventory: skipped_duplicate 221; sample dry run first, then the open files | running |
| 2026-12-02T20:57Z–21:24Z | CLI | catch-up batch 73c513af-b2df-40bb-b825-fd57f8084d56 | its two sample dry runs (tiered, parsed in the Ray worker) were killed by the container's memory limit again and again: about 50 Ray worker processes of the first runner had outlived its crash at shutdown (about 7 GB). Both samples ended `lease_expired` (retries 4); with no sample the projection was $0 and the CLI refused it against the $1.00 budget, so no ingest job was enqueued. The batch stays `pending` with two failed dry runs and nothing queued | exit |
| 2026-12-02T21:24Z | LOCAL | 43 orphaned Ray workers of the first runner stopped (started before 20:57Z), then the remaining Ray processes | memory used 14 GB → 4 GB | — |
| 2026-12-02T21:25:14Z | CLI | second catch-up batch, same command (`--budget 1.00 --concurrency 1 --runner ray`) | running | running |
| 2026-12-02T21:25:14Z–22:19:30Z | CLI | catch-up batch 6f0a214c-777c-4bc2-b3f1-fbd0ccc69e47 (`--budget 1.00 --concurrency 1 --runner ray`) | sample 2 ready, projection $0.001261, fits; 7 ingest jobs enqueued; end report: ready 5, skipped_duplicate 221, failed 2 (045318_RCP.pdf and 048946_RCP.pdf, both lease_expired, dead letter); recorded actual $0.034; about 30 Ray workers outlived the runner again | exit |
| 2026-12-02T22:19Z | GET | management API, read-only SQL | added files ready: 226 of 228 (not ready: 045318_RCP.pdf, 048946_RCP.pdf); stale chunks 0 (34436 current ready chunks of the tenant, lexical version 2); tenant documents 1015 current, 1015 ready; ingest fingerprints of the 33 documents published today: ab95a9b0… 31, b6adc83b… 2 (both already present among the earlier 193) | 201 |
| 2026-12-02T22:20:08Z | CLI | `rag:relex --tenant <eval tenant>` | 0 rows | 0 |
| 2026-12-02T22:20:25Z | CLI | `rag:lexstats -- compact` and `check --tenant <eval tenant>` | ready, chunks 254297, pending 0, df_mismatch 0, clean true | 0 |
| 2026-12-02T22:22:21Z | LOCAL | Ray, runner, local app and sidecar stopped | — | stopped |
| 2026-12-02T22:22:30Z | PATCH | management API, billing addons | compute back to Micro (ci_micro), as the owner's phrase requires | 200 |
| 2026-12-02T22:23:15Z | GET | management API, project status (polled from 22:22:49Z) | RESIZING, then ACTIVE_HEALTHY, addon ci_micro | 200 |
| 2026-12-02T22:24Z | GET | management API, read-only SQL | no job of the tenant is queued, leased or running; batches e3a63ed2, bcd4c601, 6f0a214c completed; 73c513af and the old dry-run batch 9d3052e3 pending with nothing queued | 201 |

## Result
- added documents ready: 226 of 228 (99.1%; 33 of the 35 imported in this run)
- not ready: 045318_RCP.pdf, 048946_RCP.pdf (lease_expired in every round, including today's two)
- stale chunks: 0; lexical statistics clean (254297 chunks, pending 0)
- migration 1022 applied on the medical project (index built concurrently first)
- Large compute: 19:53:29Z to 22:22:30Z, about 2 h 29 min at $0.1517/h, about $0.38
- embedding spend: the ledger records $0.059 (bcd4c601) plus $0.034 (6f0a214c) = $0.093; these are ledger prices, the provider key is shared, so the provider charge cannot be isolated
