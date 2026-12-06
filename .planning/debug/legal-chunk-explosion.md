---
status: resolved
trigger: "Legal 10-05 resume (exec/10-05-resume @ be19550a): A09 rank 1 (document 7379ebcf, 480,234 bytes) produced an embed target of 33,488 chunks (largest ready document 1,744); B117 rank 1 (job 87c04256) ended with its document ready and current while the job was dead-lettered callback_transient, because the sidecar's 55 s callback read timeout aborted a publish that still committed."
created: 2026-12-05
updated: 2026-12-05
---

## Symptoms
- A09: expected a few hundred chunks for a 480 KB Markdown act; actual 33,488 chunks, about 30 written per 2-minute advance slice, holding the worker (concurrency 1) for an estimated day or more.
- B117: expected job `ready`; actual document `ready` and current, job `failed` `callback_transient` (dead letter). The advance retries were refused 409 because the version was no longer processing.
- timeline: 2026-12-05, second resume of 10-05 after migration 1031 (publish of a 2,376 to 3,247-chunk version takes 44 to 55 s).

## Evidence (A09)
- Source: legal project private bucket `eval-artifacts`, `legal-corpus/2026-12-04/legal-corpus-md-meta-2026-12-04.tar.gz` (sha256 `b47b9b04…523e`, matches its `.sha256` object); one LIST and two GETs, read-only; only `corpus/md/A09/v2015-09-24.md` (480,234 bytes, 5,655 lines) was extracted, the archive deleted, nothing committed.
- Local reproduction with the app chunker, profile `contract_legal@1` (`legal_clauses`, max_tokens 768), the 10-05 settings (no section rules, no boilerplate, no outline, `RAG_SECTION_PATH_FIT` unset = false): **33,488 chunks**, median content 13 characters, minimum 6. 33,045 of them sit under the six `## Allegato A.n` sections.
- Each of those sections opens with a `### (Provvedimento … )` line: the source act's preamble paragraph (up to 9,557 characters, about 2,774 tokens) rendered as a level-3 heading. It becomes an outer `section_path` element of every clause (`#### Art. n`) under it.
- `legal_clauses` measures every chunk on the embedding text (`buildEmbeddingText({ section_path, content })`), so the path alone exceeds max_tokens; `splitAtom` then cuts with `hardBudget = Math.max(1, …)` = 1 token, giving one chunk per token or two of clause text (`"Art. 1\n il"`, `"Art. 1\n sog"`, …). Each such chunk still carries the ~2,774-token path in its embedding text, so the embed volume is about 33,488 × 2,800 ≈ 93 M tokens, far beyond the byte-based bound V-11 assumes.
- The repository already had the fix for this shape behind `RAG_SECTION_PATH_FIT` (quick 261204-sop: `fitSectionPath`, default false so chunk output equals main). `markdown_sections`, `table_aware` and parent-child honour it; `legal_clauses` passes it only to its text spans (`chunkSection`) and builds every clause path as `[...span.outer, label]` without the fit. So even with the switch on, the legal chunker exploded.

## Evidence (B117)
- `src/app/api/internal/rag/ingest/jobs/[id]/advance/route.ts` passes `req.signal`; the sidecar's `_SLICE_READ_TIMEOUT = 55.0` aborted the slice whose publish then committed. The slice's ledger cursor save (after publish) never ran, so the cursor stayed before `publish`.
- The sidecar re-sends a timed-out callback with the same cursor. `handleAdvance` closed a job from its version's own status only when the cursor was already `publish`; otherwise `buildQueuedContext` refused `document_not_processing` (409, not `writer_refused`), which the sidecar maps to `AppTransientError` → dead letter after the retries.
- The 55 s value was chosen to stay below the routes' 60 s `maxDuration` (`fix/advance-callback-read-timeout`). Since 1031 one whole-version writer may run 60 s by itself after a 40 s slice (`ADVANCE_SLICE_MS`), so a read timeout below 60 s aborts exactly the publishes 1031 made possible; on a host with a route limit the platform answers at 60 s anyway, and on a host without one (the 10-05 `next dev`) the slice needs up to about 100 s.
- `rag_retry_ingestion_job` (1030 body) re-queues a failed job and leaves a ready version untouched (it only resets `failed`, non-current versions), so a retried B117 job reaches `handleAdvance` with its old cursor and a ready version.
- The worker heartbeat (`ray_runner.py`, 40 s) runs beside the callback, so a longer wait keeps the lease (10-05 ran at 300 s without lease loss).

## Eliminated
- Table-row serialization, header repeat: the file has no table rows (0 lines start with `|`); both switches are ingestion defaults in 10-05 and `legal_clauses` does not repeat headers.
- Parser output loop: the Markdown is the corpus file itself; parse of `.md` passes it through; the chunker alone gives 33,488 on the raw file.
- Parent/child mis-split: `contract_legal@1` has `parent_child: null`.
- Per-line chunks as a rule: other acts chunk normally (largest ready 1,744); the explosion is confined to clauses under the over-long headings.
- A migration: no SQL function is wrong; the retry function already keeps a ready version ready. No migration added (1033 not taken).

## Resolution
- root_cause:
  1. A09: a preamble paragraph marked as a heading in the source Markdown makes a section path longer than the chunk budget; `legal_clauses` did not apply `fitSectionPath` to clause paths (even with `RAG_SECTION_PATH_FIT=true`), so its hard split fell to 1-token pieces. With the switch off (10-05 and the default) every chunker keeps today's path by design.
  2. B117: the sidecar's 55 s callback read timeout was below one slice plus one 1031 writer, and a retried slice whose publish had committed before its cursor was saved was refused 409 instead of being closed from the published version.
- fix:
  - `src/lib/rag/ingest/chunkers/legal-clauses.ts`: clause paths go through `fitSectionPath` when `sectionPathFit` is on, as in the other chunkers. Off is byte-identical (test). A09 with the switch on: **548 chunks** (median 468 characters, minimum 28), in line with the corpus.
  - `src/lib/rag/ingest/callbacks/advance.ts`: `settleFromVersion` (the former `position === 'publish'` branch, unchanged there) is also used when `buildQueuedContext` refuses `document_not_processing`: a version that is `ready`, `quarantined` or `pending_review` closes the job with that status (needs_review reason kept; a provisional run completes as provisional); `failed`, `deleted` or a missing version keep the 409. Logged `[RAG Ingest] advance settled a job from its published version` (stage only).
  - Sidecar `_SLICE_READ_TIMEOUT` 55 → **110 s** (one 40 s slice + the 60 s writer timeout of 1031 + margin, and above the 60 s route limit so the sidecar never gives up before the platform). The test reads `ADVANCE_SLICE_MS`, `PARSE_SLICE_MS`, the largest `statement_timeout` in 1031 and each route's `maxDuration` from the sources. `RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS` default synced to 110 in `src/lib/env.ts`, `scripts/init-env.js`, `scripts/config-server.js` (3 templates), Config UI placeholder, `scripts/rag/env-manifest.json`, `rag-sidecar/.env.example`, `eval/config/rag-eval-env.json`, README_RAG_PIPELINE.md (generated).
- not changed (owner decisions): the `RAG_SECTION_PATH_FIT` default stays false (quick 261204-sop gated it so chunk output equals main). Known limitation, as before: under the fit the over-long heading is truncated in the path and its full text is in no chunk's content.
- verification: tests that fail on main and pass here — `tests/rag/ingest/legal-clauses.test.ts` (over-long path block: 801 chunks on main vs bound 6), `tests/rag/ingest/advance-settle-from-version.test.ts` (5 of 9 fail on main; the 4 regression cases pass on both), `rag-sidecar/tests/test_ingest_clients.py` (new bound and 110 s default).
- files_changed: src/lib/rag/ingest/chunkers/legal-clauses.ts, src/lib/rag/ingest/callbacks/advance.ts, rag-sidecar/src/rag_sidecar/ingest/app_client.py, env sync files listed above, tests/rag/ingest/legal-clauses.test.ts, tests/rag/ingest/advance-settle-from-version.test.ts, rag-sidecar/tests/test_ingest_clients.py, rag-sidecar/tests/test_process_job_translate.py.

## For the 10-05 executor (after merge and a restart of app and sidecar on the merged head)
- B117 (job 87c04256): `rag_retry_ingestion_job(87c04256…, operator admin)`; the worker's next advance finds the ready version and closes the job `ready` without writing chunks. Expected: job ready, document unchanged.
- A09 (job 7379ebcf, queued, 174 chunks written): needs `RAG_SECTION_PATH_FIT=true` in `env.sh` before the stack restarts (ingestion-side setting, mechanism `rechunk`; it changes the ingest fingerprint of documents ingested after it and the content of no document whose paths fit). Setting it for the 10-05 run is an owner decision. With it the queued job can simply resume: a resumed slice re-runs the chunk stage from the stored parse text under the current config (`rehydrateFromStore`), the saved embed progress is discarded because its total (33,488) differs (`usableEmbedProgress`), the deterministic-id upserts overwrite the 174 rows and the final trim removes the rest. Expected about 548 chunks and one ordinary publish. Without the switch, do not resume it (it would keep cutting 1-token chunks; estimated embed volume about 93 M tokens). A09 ranks 2 and 3 need the same switch.
- `RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS=300` in `env.sh` can be removed (110 is the new default) or kept (local `next dev` has no route limit).
