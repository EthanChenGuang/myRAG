---
status: resolved
trigger: "Legal DB, plan 10-05 resume (2026-12-05): 4 of the 21 re-queued ingestion jobs failed in rag_publish_document_version with SQLSTATE 57014 (statement timeout) on versions of 2,376–3,247 chunks; the largest ready document has 1,744 chunks. service_role inherits statement_timeout=8s from authenticator. Also report the embed_failed and callback_transient failures."
created: 2026-12-05
updated: 2026-12-05
---

## Symptoms

- expected: a version of any size that the pipeline wrote publishes (and can be marked failed or given effective dates).
- actual: `rag_publish_document_version`, `rag_set_document_effective_dates` and `rag_mark_document_failed` raise 57014 for versions of 2,376 chunks and more; every version at or below 1,744 chunks passed.
- error: `canceling statement due to statement timeout` (57014) at stage `write` (`publish_failed`).
- timeline: 10-05 resume, 2026-12-05T09:56Z–10:21Z (record: `exec/10-05-resume` @ c033f4bf, `eval/reports/phase-10-live/baseline-ingest.md` "Task 2 again", 10-05-CHECKPOINT).
- repro: write a version of about 3,000 chunks (with vectors) and publish it through the service-role API under the 8 s role timeout.

## Current Focus
- hypothesis: resolved.
- next_action: owner desk applies `.planning/debug/large-version-publish-timeout/train-live.sql` on the legal project, then decision 46 (a) re-queues the 6 jobs.

## Evidence

- timestamp: 2026-12-05 — newest publish body (0806): one `UPDATE public.document_chunks SET is_current = true, status = 'ready' WHERE document_id = $doc` over the whole version (plus the previous version's rows with `embedding = NULL`). 0807 effective dates and 1029 mark-failed each run one whole-version chunk UPDATE as well.
- timestamp: 2026-12-05 — PGlite profile, 600-chunk version with vectors, that UPDATE alone: 1,464 ms; with `idx_document_chunks_embedding` (HNSW, m 64, ef_construction 200) dropped: 61 ms; with every user trigger disabled (HNSW kept): 1,061 ms. The cost is the HNSW index, not the triggers.
- timestamp: 2026-12-05 — why every row hits HNSW: `is_current` and `status` appear in partial index predicates (`idx_document_chunks_tenant_current_id`, `idx_document_chunks_live_profile`), so the update is never HOT and each new row version is inserted into every index, HNSW included. Live: 8 s / 2,376 rows ≈ 3.4 ms a row, consistent with the 1,744 pass / 2,376 fail split.
- timestamp: 2026-12-05 — a 3,000-chunk publish takes 26.6 s in PGlite and is not cancelled under `statement_timeout = 500ms`: PGlite has no statement timer, so the test cannot fail on time. It instead pins the timeout each writer carries and runs the PostgREST order (role 8 s, then the hoisted function value) on a 3,000-chunk version.
- timestamp: 2026-12-05 — real PostgreSQL 16 (local, `/usr/lib/postgresql/16`): under `SET statement_timeout = '300ms'`, `SELECT f()` where `f` has `SET statement_timeout = '5s'` and sleeps 1 s is cancelled at 300 ms. A function-level SET does not move the timer of a running statement. It only works because PostgREST 12.2+ hoists a function's `statement_timeout` into the request transaction before the call (`db-hoisted-tx-settings`). So it helps only top-level RPC calls, and a function that calls the publish from SQL needs the value itself.
- timestamp: 2026-12-05 — callers: `src/lib/rag/ingest/writer.ts` calls `rag_publish_document_version`, `rag_mark_document_failed`, `rag_set_document_fields`, `rag_write_chunks` and `rag_write_profile_chunks` directly; `versions/effective-dates.ts` calls `rag_set_document_effective_dates`; `ledger.ts` calls `rag_publish_deferred_ingestion_job` and `rag_retry_ingestion_job`. The publish is nested in `rag_publish_deferred_ingestion_job`, `rag_approve_upload` and `rag_release_quarantine_reasons`. `rag_advance_ingestion_job` and `rag_fail_ingestion_job` change no chunk row (catalog scan), so they need no change.
- timestamp: 2026-12-05 — new test `tests/rag-db/large-version-writer-timeout.test.mts` fails on 448c7d13 in both modes (no `statement_timeout` on the writers; effective timeout `8s`, expected `1min`) and passes with 1031.

## Eliminated

- batching the publish: retrieval decides visibility on the chunk row (`c.is_current AND c.status IN ('ready','variant')` in `hybrid_search_chunks`), and every chunk needs at least one non-HOT update into a visible state. A batched flip would show both versions (or neither) for the length of the batches. Keeping the swap atomic needs the time in one statement.
- making the update HOT: it would need `is_current`/`status` out of the partial-index predicates and a lower fillfactor on `document_chunks`. That is a schema change far larger than the defect.
- triggers: disabling all of them saves about 30%; not the cause.
- role setting for `service_role`: excluded by the task (owner decision).

## Resolution

- root_cause: a whole-version chunk UPDATE is non-HOT, so each chunk is inserted into the HNSW index again (about 3.4 ms a row live). Versions above about 2,400 chunks exceed the 8 s statement timeout the service role inherits from `authenticator`.
- fix: migration `1031_large_version_writer_timeouts.sql`: `ALTER FUNCTION … SET statement_timeout = '60s'` on the 14 writers that change every chunk of one version, including the three functions that call the publish from SQL. Bodies are untouched: ALTER changes only proconfig, so each body stays the one of its newest file (1028, 1029, 1030 and older). That is why ALTER was used instead of copying 14 bodies. 60 s matches `maxDuration` of the internal ingest routes and covers about 15,000 chunks at the live cost. Role settings are unchanged. Precheck raises 55000 when a function is missing. Idempotent. Ends with `NOTIFY pgrst, 'reload schema'`, because PostgREST reads hoisted settings from its schema cache. Re-run rule in the file header and AGENTS.md (CREATE OR REPLACE resets SET clauses).
- verification (2026-12-05, foreground, PGlite, both tenancy modes): new test red on 448c7d13 (effective `8s`, no proconfig), green with 1031 (4/4). DB tests of the touched functions and every test that re-runs a file defining them: 54 files, 0 failures after updates; 10 assertions in 8 files learned the 1031 rule (exact proconfig now via `tests/helpers/large-version-writers.ts`; the 0351, 0801, 0806 and 08xx re-apply tests re-run 1031 last). vitest grants/search-path suites 149/149. `tsc --noEmit` 0 errors, `npm run typecheck:new` clean, scripts/ci checks (migration numbers, rag boundary, zod isolation, language literals, settings classification, identifier words, vercel ignore, node runtime, workflows) and `scripts/check-config.mjs` pass. `train-live.sql` dry run on a multi-tenant fixture: precondition true/true, 14 writers with `statement_timeout=60s`, idempotent on a second apply.
- files_changed: `supabase/migrations/1031_large_version_writer_timeouts.sql`, `tests/rag-db/large-version-writer-timeout.test.mts`, `tests/helpers/large-version-writers.ts`, 7 existing `tests/rag-db` files (1031 rule), `AGENTS.md` (re-run rule), `.planning/debug/large-version-publish-timeout/train-live.sql`.
- note for the 1027 precedent (exec/09-01): `rag_chunking_purge_batch`'s `SET statement_timeout = '120s'` works only when it is called as a top-level PostgREST RPC on PostgREST 12.2+; called from SQL or the Management API it has no effect.
- assumption to confirm on the legal dashboard: PostgREST ≥ 12.2. On an older version, 1031 is harmless but does not fix the publish.

## Other failures of the resume (reported, not fixed)

- `embed_failed` (1 job, 46,702 bytes, stage `images`, no chunk written): an error from the embed provider call inside the slice, with no SQLSTATE and no writer code. Nothing in the repo reproduces it, and it matches the transient embed failures of the first attempt (14 jobs, fixed by retry). Action: re-queue with the other 5.
- `callback_transient` (1 job, 480,234 bytes): the `advance` from `enrich` ran 118 s and was aborted (`ResponseAborted`). The slice deadline (`ADVANCE_SLICE_MS = 40_000`) is checked only between stages, so one long stage (extract/images/embed of a large document, or a whole-version writer hitting the same HNSW cost) overruns. The sidecar's retry then got 409 (lease lost or `document_not_processing`), and after 4 attempts the job went to dead letter. Probably the same family. 1031 removes the writer half; a stage that alone outlasts the slice needs a per-stage deadline check. That is not trivial, so it is left as a follow-up. Action: re-queue it after 1031 and read its log lines if it fails again.
