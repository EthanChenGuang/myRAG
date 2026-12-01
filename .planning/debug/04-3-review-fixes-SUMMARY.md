# 04-3-review-fixes — SUMMARY

Branch `debug/04.3-review-fixes` from `origin/main` ed1a6d7d. Source: `04.3-REVIEW.md` on `review/04.3` @ 665c3372 (0 critical, 4 high, 10 medium, 14 low). Session file: `.planning/debug/04-3-review-fixes.md`. No migration was applied to any live database. No PR, no deploy. USD 0.

## HIGH findings

| # | State | Fix | Test (fails on base, passes here) |
|---|-------|-----|------|
| H1 | fixed | 0927 (common) redefines `rag_set_document_access_groups`: actor kind `system` with reason `upload` updates only the requested version. Admin and connector relabels still cover the whole lineage. | `tests/rag-db/access-upload.test.mts` "H1: an explicit everyone choice labels only the new version…" (both modes), plus "H1: an admin relabel still relabels every version" |
| H2 | fixed | 0927 mode files add `rag_access_groups_restrict_update` and `_delete` (RESTRICTIVE, TO anon and authenticated, using the 0926 predicate) on documents, document_chunks and document_parents. | `tests/rag-db/access-rls.test.mts` "H2: a member outside the group cannot move restricted documents into an organization they own…" (multi-tenant), "H2: an unfiltered client UPDATE or DELETE cannot touch a restricted row…", and the policy-shape test |
| H3 | fixed | `access-startup.ts`: a switch-off startup only reads the flag and warns `flag_kept_on` when it is on. Only `syncAccessEnforcementNow` (Config UI sync) writes false. A ready process re-reads the flag at most every 30 s and re-runs the checks when it finds it off (`flag_lowered_elsewhere`). | `tests/rag/access/access-startup.test.ts` "H3: switch off at startup never writes the shared flag…", "H3: a ready process notices a flag lowered elsewhere…" |
| H4 | fixed | The chat route writes id-only `usedDocumentIds` in the finish metadata (and on a cache hit), only while access groups are on. The client reader (`extractStreamAnswerMetadata`) and `toDBMessages` keep it (UUIDs only, at most 200). The share check reads it and `documentSources`. A RAG answer with a `ragTraceId`, no `refusal` and no `usedDocumentIds` counts as restricted (fail closed). | `tests/rag/access/shared-chat-access.test.ts`, block "H4 (04.3 review)": 10 tests |

## Mediums fixed on the same lines
- Lane E: a cited id with no `documents` row (deleted or purged) now counts as restricted (`chat-share-access.ts`).
- Lane C: a `not_ready` verdict caused by a timeout, a failed call or a crash is retried at most every 30 s. A `not_ready` from a real readiness gap is kept (`access-startup.ts`).
- Lane A, "last writer wins": covered by H3. The other half, a missing settings row reading as not enforced (`0922:113`), is left for later (see Next).

## Migration
- `0927_access_review_fixes.sql` (common) and `.single-tenant.sql` / `.multi-tenant.sql`. 0927 is in the 0920–0939 block and was free. Idempotent (CREATE OR REPLACE; DROP POLICY IF EXISTS then CREATE).
- Re-run order, recorded in AGENTS.md under Phase 4.3: after re-running 0923, re-run 0927 and then 0410. After re-running 0926, re-run 0927's mode file.

## Changes to existing tests (intended behaviour changes)
- The access-upload test "an explicit everyone choice relabels the whole lineage" is replaced by H1.
- Switch-off startup tests (`access-startup`, `access-startup-vector-sync`, `instrumentation`) now expect a read and no write.
- The access-canary-matrix and review-chunks-live-access tests lower the flag through `syncAccessEnforcementNow`, the operator path.
- quarantine-rls counts restrictive read policies only (`cmd IN ('SELECT','ALL')`).
- security-gaps-rls drops the 0927 policies with the 0926 ones before it rebuilds `is_org_admin`.
- access-migrations-apply applies 0927 in the block.

## Checks
- Access canaries:
  - `tests/rag-db/access-canary-matrix.test.mts`: passes, both modes, in the 166/166 re-run with review-chunks-live-access and quarantine-rls.
  - `tests/rag/access/routes-access-canary.test.ts`: passes, inside the `tests/rag` vitest run.
- rag-db access files (all `access-*`, review-chunks-live-access, quarantine-rls, phase32-migrations-apply): 564 tests. The first run had 12 failures, all the expected switch-off and policy-count updates listed above. After those fixes the three affected files passed 166/166.
- `tests/security-gaps-rls.test.mts`: 48/48.
- `tests/rag-e2e/defaults-equal-phase3.test.mts` (behaviour with the switch off): 19/19.
- Full vitest `tests/rag`: 13,208 passed, 178 skipped, 3 failed in 4 files.
  - Three are the switch-off and retry tests above. They pass on re-run (51/51); one had run during a moment when files on disk were briefly reverted.
  - A later re-run of `tests/rag/access`, `tests/rag/canary`, `tests/rag/chat`, instrumentation, agents-guide and the chat cache, standalone and two-tenant tests: 45 files, 806 passed, 119 skipped, 0 failed.
  - The fourth, `finetune-probe-parity`, fails in this environment because the Python env has no `numpy`. It is unrelated to these changes.
- `npx next typegen && npx tsc --noEmit`: clean. `npm run typecheck:new`: clean.
- `ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci --ignore-scripts`: exit 0.
- eslint on the changed files shows no new error. The one error, `_moved` in `src/types/chat.ts`, is already on main.

## Next (not fixed here)
- Lane D medium: upload dedup returns `duplicateOf` for a document the uploader cannot see.
- Lane B mediums: `rag_validate_chunks` has no access guard; `rag_access_readiness` checks names and the guard string only, and misses the voice keyword leg.
- Lane E medium: ingest resume skips `ingestDocumentAccess`.
- Lane C mediums: voice-calc has no access filter; the eval run accepts any body `user_id` as identity; the embed, chat and eval attribute pre-check uses an unresolved scope; expert review search is dead while the switch is on.
- Lane A medium remainder: a missing `rag_access_group_settings` row reads as not enforced.
- H2 follow-up: add `organization_id` and `user_id` to the 0320 client column guard.
- H4 consequence: answers stored before this fix carry no `usedDocumentIds`. While the switch is on they cannot be shared, and existing links read as unknown (fail closed).
- All 14 lows.

## Design skills
No UI file was touched (`src/app/page.tsx` and the components are unchanged), so the frontend design pipeline does not apply.
