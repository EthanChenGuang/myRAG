---
status: resolved
trigger: "verify 04.3 G6 / NF-3 residual (RECONCILE.md on exec/quick-stale-verify-reports): rag_review_items.access_sets are not recomputed when a document's access groups are narrowed, so an expert covered by the old label still reads the review item"
created: 2026-12-04
updated: 2026-12-04
branch: fix/review-access-sets-recompute
migration: 0993_review_items_relabel_access_sets.sql
---

# Debug: review items keep their old access sets after a narrowing relabel

## Symptom
A review item written while a document was labelled `[g:A, g:B]` stores `access_sets = [["g:A","g:B"]]`. After an admin narrows the
document to `[g:A]` with `rag_set_document_access_groups`, the group-B expert still reads the item (masked query, candidates, label)
through the restrictive policy `rag_review_items_access_sets`, which evaluates the stored sets with `rag_caller_reads_access_sets`.
Only the chunk text was protected (live `rag_chunks_visible` check in `src/lib/rag/feedback-loop/review-access.ts`).

## Reproduction
`tests/rag-db/review-items-relabel-access-sets.test.mts` (both modes, two groups): RED on main at commit 41c6c73c1, the group-B
expert still read the item after the relabel (`expected false, actual true`), also for an item that names the document only in its
candidates.

## Root cause
The sets are computed once, by the writers (0984 `rag_mine_failed_queries` / `rag_enqueue_review_item`, 0988 the Phase 5.3 writers,
0990 `rag_review_access_sets`). Relabel propagation (0923 `rag_access_groups_propagate*`, AFTER UPDATE OF access_groups ON documents)
reaches chunks, parents, translations and table rows, but no trigger touches `rag_review_items`. The read path
(`review-access.ts` list, get, masked reader) relies on RLS over the stored sets, so it saw the stale, wider set.

## Fix
Migration 0993: `rag_access_groups_propagate_review_items()` (SECURITY INVOKER, empty search_path, service_role only, listed in 0410)
and trigger `rag_documents_access_groups_propagate_review_items` AFTER UPDATE OF access_groups ON documents (label changed). Every item
of the document's tenant that names the document (candidates[].document_id, snapshot.document_ids, snapshot.chunk_ids) and already has
access_sets gets the new label appended as one more set, normalised by `rag_review_access_sets(..., p_strict => false)`.
`rag_caller_reads_access_sets` requires every set to be covered, so the item narrows at once.

Decision: append, not recompute. The stored sets carry no per-document provenance (retrieval-log sets and label sets are merged at write
time), so a recompute from the candidate documents alone could drop a log set and widen the item. Appending never widens: a widened
document's items stay at their narrower sets (tenant admins still read them). NULL rows (written with access off) stay NULL; 0990 already
fails them closed while access is enforced. No TypeScript change: the read path already enforces the stored sets through RLS and the
existing `rag_caller_reads_access_sets` seam.

## Tests
- New: `tests/rag-db/review-items-relabel-access-sets.test.mts` (4 tests x 2 modes).
- Updated: `tests/rag-db/review-chunks-live-access.test.mts` test 3 now expects `not_found` (the item itself is hidden after the
  relabel; before it was reachable and refused only at the chunk check). `tests/rag-db/access-migrations-apply.test.mts` applies 0993.

## Operator
Apply 0993 after 0990 on the live database, then re-run 0410. Items narrowed before 0993 is applied are fixed by its backfill (below).

## Follow-up: backfill (review WR-01, 2026-12-04)
0993 now ends with an append-only backfill after the trigger: every item with access_sets gets the current label of each document it
names (same three id sources as the trigger), normalised by `rag_review_access_sets(..., false)`. Sets the item already holds are
skipped, and an item already holding the unknown key is left alone, so a re-run adds nothing; NULL rows stay NULL; it never widens.
Test: `review-items-relabel-access-sets` test 4 (RED before the backfill: the outside expert still read an item narrowed with the
trigger absent; green after, with a re-run idempotency check).
