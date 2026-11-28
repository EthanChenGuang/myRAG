---
quick_id: 261128-t48b
status: complete
date: 2026-11-28
---
# Quick 261128-t48b: re-record the Phase 5.3 defaults reference after the 06.2-46 golden additions

- Train/PR: merge train 48 (PR #150), ts-tsx 2/3 red at 85f5ed3a: "defaults equal Phase 5.3: fixture retrieval and answers equal the committed reference (D-57)", 1 subtest failing (`the fixture item set differs from the reference`).
- Files: `tests/rag-e2e/defaults-equal-phase53.reference.json` (re-recorded with its tool, not hand-edited).

## Cause
06.2-46 added 70 golden items (fixture v12) and did not re-record this reference; the probe now returns 524 items against the reference's 454.

## Evidence
- Probe (`tests/rag-e2e/phase53-defaults-probe.mts`) at 85f5ed3a against the reference at af42c250: 70 added ids, 0 removed, 0 of the 454 pre-existing items differ in any field (refused, refusal_reason, answer_sha256, candidates).
- The 70 added ids equal the ids of the lines 06.2-46 adds to `eval/fixtures/golden.jsonl` (`comm -3` empty).
- No D-39 floor effect shows: this probe moves no pre-existing item.
- Re-recorded with `PHASE53_RECORD_REFERENCE=1 node --import tsx --test tests/rag-e2e/defaults-equal-phase53.test.mts`; after it, 0 pre-existing items changed, note unchanged.
- Whole file without the record flag: 16/16 pass (4 suites, 0 skipped).
