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
