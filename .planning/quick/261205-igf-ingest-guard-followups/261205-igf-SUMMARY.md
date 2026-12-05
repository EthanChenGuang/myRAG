---
quick_id: 261205-igf
slug: ingest-guard-followups
status: complete
date: 2026-12-05
branch: exec/quick-ingest-guard-followups
base: 320ca897
migration: none
review: .planning/quick/261205-iwg-ingest-writer-guards/REVIEW.md
---

# Quick 261205-igf: follow-ups of the 261205-iwg review (MR-01, MR-02, LR-01..03, IN-03)

## Tasks and commits
1. **MR-01: writer refusals are classified positively** (red `a1f9827c`, fix `60644f3f`).
   `isWriterRefusalCode` (`src/lib/rag/ingest/writer.ts`) is true only for P0001, P0002, 42501, 55000, SQLSTATE classes 22, 23 and
   54, and the writer-local refusals `no_row`, `bad_response`, `invalid_tenant_key`. `callbacks/common.ts` `isWriterRefusal` replaces
   `isTransientWriterFailure` (removed, no other caller): `mapError` answers 409 `writer_refused` for a refusal and 500
   `callback_failed` for everything else; the advance rehydrate path fails the job (`rehydrate_write_refused`) only on a refusal and
   rethrows the rest (57P01/02/03, 08001/08004/08P01, 53xxx, 58xxx, XX000, PGRST300/301, `db_unavailable`, unknown codes).
   `TRANSIENT_CODES` (in-call retry of the idempotent writes) gains 08001, 08004, 08P01, 57P01, 57P02, 57P03, 53100, 53200, 53400,
   58000, 58030.
2. **MR-02: the rescan skips a candidate changed mid-run** (red `5a97fc90`, fix `889b2b2f`). `RescanRpcError` now carries the
   SQLSTATE and only the leading reason word when it is `invalid_status_transition` or `tenant_mismatch`. A setter refusal with one of
   those words (22023/P0001) counts the candidate as `skipped`, logs `{check, documentId, reason}` and the run goes on; it is not
   listed in `affectedIds`. Any other failure still ends the run with `unavailable`.
3. **LR-03: the inline resume (`status.ts`) uses the same classification** (red `d41954f6`, fix `683dd0d5`). A writer refusal during
   rehydrate marks the version failed with `rehydrate_write_refused` and returns `failed`; any other error keeps
   `processing('resume_input_unavailable')`. The log line adds rpc, code and reason word. `REHYDRATE_WRITE_REFUSED` moved to
   `callbacks/common.ts` (advance re-exports it, so existing imports keep working).
4. **LR-01: the sidecar treats 409 `writer_refused` as permanent** (`1d435842`). `AppRefusedError` (error class `writer_refused`) is
   raised by advance, parse-external, translate and detect-vlm only for a 409 whose JSON body is `{"error": "writer_refused"}`;
   `process_job` records `_fail(..., "writer_refused", retryable=False)`. Every other 4xx (lease_lost, job_refused, cursor_invalid,
   ...) keeps today's transient handling. The contract allows it: the app answers that body only for a positive refusal (task 1).
   A TS test pins the shared literal and the 409 check in the sidecar client.
5. **LR-02: re-run rules** (`a11fe4c5`). Header comments only: 1029 lists 0310, 0314, 0319, 0425, 0801, 1028 or a setup file (also in
   `1029-live.sql`); 1028 lists 0310, 0314, 0319, 0353, 0422, 0425, 0801 or a setup file, then 1029. AGENTS.md §6 "Ingestion queue"
   gets one bullet for 1028/1029, their re-run order and the 409 contract (owner allowed this doc update). Function bodies unchanged;
   no live re-apply is needed for a comment change.
6. **IN-03** (`2ed7b7f3`): DB test that processing → pending_review and processing → deleted carry the status to every chunk.
7. **IN-01 deferred**: dropping `processing → pending_review` from the guard needs a full redefinition of `rag_set_document_fields` in
   1030 and one more link in the re-run chain, for a service-role-only function no caller uses that way. Recorded DEFERRED in REVIEW.md.
   No migration was written; 1030 stays free.

## Tests that failed before the fix
- vitest: 19 (13 rehydrate cases with failover/connection/unknown codes answered as refusals, 1 mapError case, 5 in-call retry cases).
- DB `rescan-injection-rules`: 2 (MR-02 test in both modes: the old run returned `{ok: false, reason: 'unavailable'}`).
- vitest `runner.test.ts`: 1 (LR-03: the old inline resume stayed `processing`).
- Sidecar: the new tests import `AppRefusedError`, which did not exist (collection error on the old code, not an assertion); the
  behaviour they pin (409 writer_refused → permanent) was `AppTransientError`/`callback_transient` before.

## Gates run
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: no Phase 1 type errors.
- `scripts/ci/check-rag-boundary.mjs`, `scripts/check-config.mjs`, `check-language-literals.mjs`, `check-settings-classification.mjs`,
  `check-zod-isolation.mjs`: all exit 0.
- vitest: every test file importing the ingest writer, status, callbacks or rescan modules plus all of `tests/rag/ingest/`:
  118 files, 2,165 passed, 25 skipped.
- DB (node --test, both modes): `rescan-injection-rules` 52/52; `ingest-writer-guards` 34/34; `ingest-retry-resume`,
  `ingest-writer`, `ingestion-queued-quarantine`, `rescan-candidates`, `rag-e2e/security-fixture-gates`: 106 pass, 3 skipped, 0 fail.
- Sidecar pytest: `test_ingest_clients`, `test_ingest_process_job`, `test_process_job_translate` 82 passed; `-k "ingest or
  process_job or tiered or worker or translate"` 586 passed, 3 skipped. ruff on touched files: no new finding (the 11 remaining are
  pre-existing on trunk; one import-order finding I introduced was fixed).
- Not run: grants and search-path DB suites (no SQL body changed), test-rag eval tiers (no retrieval or generation change), full suites (train).

## Deviations / notes
- No SQL body change, no new env variable, package or UI. No live SQL file (nothing to apply).
- `REVIEW.md` of 261205-iwg carries a Status line per finding handled here.
