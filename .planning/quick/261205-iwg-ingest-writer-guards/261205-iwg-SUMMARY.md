---
quick_id: 261205-iwg
slug: ingest-writer-guards
status: complete
date: 2026-12-05
branch: exec/quick-ingest-gaps
base: 6e57e246
migration: 1029
---

# Quick 261205-iwg: ingest writer guards (deferred gaps of debug legal-ingest-advance-500)

## Tasks
1. **rag_set_document_fields status-transition guard (SQL).** The gap was deferred at the 09-01 checkpoint: status moves were guarded in
   TypeScript only. The body is 1028's (chunk mirror skips unchanged rows) plus a guard. Allowed moves (sending the row's own status is
   always accepted and changes nothing):
   processing → quarantined | failed | deleted | pending_review; pending_review → quarantined | failed | deleted;
   ready → quarantined (security rescan); quarantined → failed | deleted; failed and deleted: no moves.
   Any other move raises `invalid_status_transition: <old> -> <new>` (SQLSTATE 22023) and writes nothing, including the other fields
   of that call. `ready` stays refused (`invalid_status`). Each allowed move matches an existing caller: scan quarantine, content
   duplicate (deleted), rescan quarantine of a published version, and publish hold. Holds go through publish, while approval, release
   and retry have their own functions.
2. **rag_mark_document_failed** (body from 0425): the chunk statement updates only chunks `IS DISTINCT FROM 'failed'`; the document
   row and the outcome are unchanged.
3. **Rehydrate writer errors** (`callbacks/advance.ts`): an `IngestWriterError` thrown by `rehydrateFromStore` is handled by code type.
   A refusal (any non-transient code, including a second module copy with the same name) marks the version failed and fails the job
   with reason `rehydrate_write_refused` (reply 200 `{stage: failed, done: true, status: failed}`), logging rpc, code and reason word.
   A transient code (`55P03`, `57014`, deadlock, serialization, PGRST00x, connection codes, none) is rethrown and stays a retryable
   500 `callback_failed`. In `mapError` (all callbacks), a non-transient writer error now answers **409 `writer_refused`** instead of
   500, and transient errors stay 500. The sidecar treats every ≥400 advance/parse-external answer as transient, so the worker
   contract is unchanged. `writer.ts` adds `invalid_status_transition` to the known reason words.

## Migration 1029 (`supabase/migrations/1029_ingest_writer_guards.sql`)
Common file only (no tenancy difference), idempotent, service_role only (REVOKE PUBLIC/anon/authenticated), not folded into the setup files.
**Re-run rule:** re-run 1029 after re-running 0310, 0425, 0801, 1028 or a setup file. 1028 must be live first: re-running 1028 alone
drops the guard. The re-run lists in `tests/rag-db/ingestion-schema.test.mts` and `phase32-columns-checks.test.mts` include 1029.

## Tests (red first, commit f77dd6bc)
- `tests/rag-db/ingest-writer-guards.test.mts` (new, both modes, 11 each): on the old code 12 of 22 fail on assertions
  (terminal, quarantined, pending_review and ready moves accepted; mark-failed rewrote failed chunks).
- `tests/rag/ingest/advance-outcomes.test.ts`: 7 new rehydrate cases. 2 fail on the old advance.ts (500 instead of a failed job).
- `tests/rag/ingest/advance-writer-error.test.ts`: 409 writer_refused, transient stays 500, reason word parsed. 2 fail on the old code.
- `tests/rag-db/phase32-columns-checks.test.mts`: a pending_review retrieval fixture used the setter to move a **published** version to
  pending_review and back to processing. No product path does that. The fixture now moves the status directly and asserts that the
  setter refuses it.

## Gates run
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: no Phase 1 type errors.
- `node scripts/ci/check-rag-boundary.mjs`, `scripts/check-config.mjs`, `check-language-literals.mjs`,
  `check-settings-classification.mjs`, `check-zod-isolation.mjs`: all exit 0.
- vitest: tests/rag/ingest/* plus every test importing the ingest writer/callbacks: 118 files, 2,132 passed, 25 skipped.
- DB (node --test, both modes), 3 shards: ingest-writer-guards, ingest-retry-resume, ingest-writer, ingestion-queued-quarantine,
  ingest-originals (133/133); ingestion-schema, phase32-columns-checks (44/44 after the fixture fix), access-catalog-sentinel,
  ingest-tracer, invoices (green); profile-chunk-writer, recaption, reembed, supersession-peers, tenant-rule-functions,
  base-invoker-grants, definer-search-path-pglite, search-path-empty (149/149).
- Not run: test-rag eval tiers (no retrieval/generation change), full suites (train).

## Owner desk
`.planning/quick/261205-iwg-ingest-writer-guards/1029-live.sql` (not run): 1028 precondition check, 1029 verbatim, read-only checks.
Legal (qxtrsysycjypvnamozzt) needs it right after train75-live.sql. Medical gets it with its 1028 apply. Finance needs it before a
queued bulk ingest. Production can wait for the next desk batch after 1028.

## Deviations / notes
- No new env variables, packages or UI. Nothing deferred from the three tasks.
