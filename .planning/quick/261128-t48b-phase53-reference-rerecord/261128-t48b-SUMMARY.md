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

## Second item: q62 scope separation report (ts-db 4/12)
- Red at 85f5ed3a in `tests/rag-db/q62-scope-separation.test.mts`: "scope separation measurement on the committed fixtures (D-34, F-12)" and "scope separation with a real embedding profile (06.2-42, D-34 review)". The committed `eval/reports/q62-scope-separation/report.json` predates the 06.2-46 golden items.
- Re-run with its tool, `node --import tsx eval/harness/scope-separation.mts`. Diff against the committed report: 70 added items (68 near_miss, 2 answerable), 0 removed, 0 pre-existing items changed; every grouping threshold unchanged (doc_type 0.033).
- Counts: answerable 339 → 341, near_miss 58 → 126, cross_lingual 40 → 42; dev_answerable 204 and out_of_domain 6 unchanged.
- Only grouping change: doc_type `near_miss_below` 3 → 4 (en 0 → 1), the new item `en-dom-no-answer-001` (0.027 < 0.033).
- Verdict unchanged: `d34_separates_at_least_as_well` true, `out_of_domain_below` 0/0, `answerable_below` 14/14.
- The real-profile reports under `eval/reports/q62-scope-separation-real/` are live measurements and were not touched.
- File after the re-run: 13/13 pass (2 suites, 0 skipped).
