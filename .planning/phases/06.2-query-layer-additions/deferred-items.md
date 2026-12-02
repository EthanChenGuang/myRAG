# 06.2 deferred items

## From 06.2-31 (2026-11-28)

- `tests/rag-e2e/defaults-equal-phase53.reference.json` names the 524-item fixture set; with the 9 version_compare items
  (golden v13) `tests/rag-e2e/defaults-equal-phase53.test.mts` fails "the fixture item set differs from the reference"
  (15 of 16 pass). Re-record on purpose with `PHASE53_RECORD_REFERENCE=1 node --import tsx --test tests/rag-e2e/defaults-equal-phase53.test.mts`
  once the 06.2-31 golden set is final (the 06.2-46 items were handled the same way by quick-261128-t48b).
- `eval/reports/q62-scope-separation/report.json` was produced on golden v12; `tests/rag-db/q62-scope-separation.test.mts`
  "the committed report is the tool output" fails (12 of 13 pass). Re-run the q62 scope separation report on the final
  golden set (same quick-261128-t48b precedent).
- Rewrite-gate routing of the version_compare items: 8 of 9 questions are classified `R11_LONG_COMPLETE` (no comparison
  or compound cue), so decompose and their scripted per-period sub-questions do not run; only `zh-version-compare-003`
  (R3_COMPARISON, R6_COMPOUND) is decomposed. Rewording needs a second golden bump, refit and re-record (an amendment to
  the 06.2-31 one-change rules).
- No q62 arm of 06.2-30 sets `RAG_VERSION_SCOPE` (and the item-level `versions: all` needs it together with
  `RAG_LEXICAL_SEARCH`), so no comparison arm can reach a superseded version; version_compare all-evidence recall is
  bounded by the current version in every arm until an arm with version scope exists.
