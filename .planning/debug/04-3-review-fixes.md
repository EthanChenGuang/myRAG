---
status: resolved
trigger: "04.3 code review (review/04.3 @ 665c3372, 04.3-REVIEW.md): fix H1–H4 (security and tenancy) on debug/04.3-review-fixes from origin/main ed1a6d7d. Failing test first for each; SQL in a new idempotent migration; mediums only on the same lines."
created: 2026-12-01
updated: 2026-12-01
---

## Symptoms
- expected: with RAG_DOC_ACCESS_GROUPS=on, no ordinary caller can widen, move, unlock or share restricted content; with it off, behaviour is byte-identical.
- actual: four HIGH paths in the review (H1 lineage relabel on upload, H2 SELECT-only restrictive RLS, H3 startup flag written false by a switch-off process, H4 share check blind to text-only answers).
- error: none (silent leaks).
- timeline: Phase 4.3 as merged on main (ed1a6d7d).
- repro: per finding, in 04.3-REVIEW.md; each is now a test (below).

## Current Focus
- hypothesis: confirmed for all four (see Evidence).
- next_action: none; open items listed under "Next".

## Evidence
- timestamp: 2026-12-01 — H1: `0923_access_labels_and_resolution.sql:540-544` UPDATEs every version of the lineage; `rag_set_document_access_groups` is reached from `dedup.ts:50` → `access-label.ts` → `access/documents.ts:setUploadAccess` with actor kind `system`, reason `upload`. A lineage is joined by tenant + source + source_key only. Reproduced in `tests/rag-db/access-upload.test.mts` (an `all` upload rewrote v1 and v2 `g:` labels and their chunks): fails on base.
- timestamp: 2026-12-01 — H2: `0926_access_rls.*.sql` policies are `AS RESTRICTIVE FOR SELECT` only; multi-tenant "Users can update documents" lets any org member UPDATE org rows. Reproduced in `tests/rag-db/access-rls.test.mts`: member B (not in group A) runs `UPDATE documents SET organization_id = <own org>` with no WHERE; on base the group A document moves. Fails on base (multi-tenant); single-tenant owner-only update policies already block the outsider case.
- timestamp: 2026-12-01 — H3: `access-startup.ts:161` called `rag_access_set_enforced({p_enforced: on})` unconditionally, and the `ready` verdict was memoized for the process. Tests in `tests/rag/access/access-startup.test.ts` fail on base.
- timestamp: 2026-12-01 — H4: `chat-share-access.ts:177` returned `[]` when no id was found; the chat route writes no document id for a text-only answer with `RAG_CITATIONS` off (`documentSources` only for `isClaudeSonnet4`, and `addCarrier` did not read it). Client persistence (`types/chat.ts persistedMetadataOf`) keeps only picked fields. Tests in `tests/rag/access/shared-chat-access.test.ts` fail on base.
- timestamp: 2026-12-01 — client write grants: `document_parents` has no client UPDATE/DELETE grant (permission denied before RLS), so its new write policies are defense in depth only.

## Eliminated
- hypothesis: H1 needs a visibility check of the lineage before allowing an upload label — not needed once the label lands on the new version only: the restricted versions keep their label, and only a current version is retrieved.

## Resolution
- root_cause: H1 the setter's upload call used the admin relabel scope (whole lineage). H2 restrictive policies existed for SELECT only. H3 every process wrote its own switch value to one deployment-wide flag, and ready processes never re-read it. H4 the share check could only see ids in citation metadata, image parts or answer records, none of which exist for a default text-only answer, and it treated "nothing found" and "id not found" as open.
- fix: migration 0927 (common): `rag_set_document_access_groups` with actor kind `system` and reason `upload` updates only the requested version (admin and connector calls unchanged). 0927 mode files: `rag_access_groups_restrict_update` / `_delete` (RESTRICTIVE, TO anon, authenticated, the 0926 predicate) on documents, document_chunks and document_parents. `access-startup.ts`: a switch-off startup only reads the flag (warns `flag_kept_on` when true); only `syncAccessEnforcementNow` (Config UI sync) writes false; a ready process re-reads the flag at most every 30 s and re-runs the checks when it is off (`flag_lowered_elsewhere`); a not_ready verdict caused by a timeout, failed call or crash is retried at most every 30 s (lane C medium, same lines). `chat-share-access.ts`: reads `usedDocumentIds` and `documentSources`; an assistant answer with a `ragTraceId`, no `refusal` and no `usedDocumentIds` is unverifiable and counts as restricted; a cited id with no `documents` row counts as restricted (lane E medium, same lines). Chat route finish metadata (and the cache-hit finish) carries `usedDocumentIds` (ids only) while the switch is on; `types/chat.ts` persists it (UUIDs only, at most 200).
- verification: see SUMMARY (test counts).
- files_changed: supabase/migrations/0927_access_review_fixes{,.single-tenant,.multi-tenant}.sql, src/lib/rag/tenant/access-startup.ts, src/lib/chat-share-access.ts, src/app/api/chat/route.ts, src/types/chat.ts, AGENTS.md, tests/rag-db/access-upload.test.mts, tests/rag-db/access-rls.test.mts, tests/rag-db/access-migrations-apply.test.mts, tests/security-gaps-rls.test.mts, tests/rag/access/access-startup.test.ts, tests/rag/access/shared-chat-access.test.ts

## Next (not fixed here: different lines or out of scope)
- Lane D medium: upload dedup returns `duplicateOf` for a document the uploader cannot see (`rag_begin_document_version`, process-document, ai-to-rag).
- Lane B medium (lowered from HIGH): `rag_validate_chunks` has no access guard; add it and list it in `rag_access_readiness`.
- Lane B medium: `rag_access_readiness` checks parameter names and the guard string only; add `rag_voice_keyword_candidates` / `rag_validate_chunks` and a predicate marker.
- Lane E medium: `POST /api/rag/ingest/{id}/resume` skips `ingestDocumentAccess`.
- Lane C mediums: voice-calc reads chunks without the access filter; the eval run accepts any body `user_id` as identity; embed and chat attribute pre-check use an unresolved scope; expert review search is dead with the switch on.
- Lane A medium remainder: a missing `rag_access_group_settings` row reads as not enforced (0922:113); fail closed there.
- H2 follow-up: add `organization_id` and `user_id` to the 0320 client column guard (moving an `all` document between orgs a member belongs to is still allowed, as before 04.3).
- H4 note: chats stored before this fix carry no `usedDocumentIds`; while the switch is on, their RAG answers read as unverifiable, so they cannot be shared and existing links read as unknown (fail closed).
- All lows from the review.
