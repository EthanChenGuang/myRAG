# Quick: docs re-run order (exec/quick-docs-rerun-order)

Owner approved documentation edits including AGENTS.md (2026-12-04).

## Changes
1. Migration header comments only (no SQL change): 0944, 0950, 0967 and 0974 named 0986 (tenant doc types) where the review-queue writer is 0988; fixed.
2. AGENTS.md section 6: review-queue writer re-run order (0944/0950 -> 0984, 0988, 0990, 0410; 0967/0974 -> 0988, 0990, 0410), `rag_caller_reads_access_sets` (0934), 0980 after 0472, 1023 after 0723 (then 0410), 1024 and 0410, third Phase 5.2 all-off difference (review-item route serves `output_guard` / `version_conflict`, 05.2-38). `{{context}}` and other rules untouched.
3. ROADMAP.md line 692: migrations 0960-0978. Historical plan/index text and OWNER-LIVE-RUNBOOK left as written.
4. tests/rag-db/phase53-migrations.test.mts: comment on NOT_PHASE_OWNED_FUNCTIONS only.

## Gates run
tsc (next typegen + tsc --noEmit), vitest agents-guide + rag-pipeline-doc (374 pass), node --test phase53-migrations (13 pass), check-config, check-rag-boundary, check-language-literals, check-settings-classification.

## Deferred
- 0993 (relabel propagation) is mentioned in AGENTS.md only as a re-run dependency; its own re-run rule is in its header.
