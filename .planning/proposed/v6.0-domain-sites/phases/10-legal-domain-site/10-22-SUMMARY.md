---
phase: 10-legal-domain-site
plan: 22
subsystem: eval (legal domain site, terminology review and dry runs)
tags: [terminology, G6-8, G6-10, SITE-13, amendment-2]
requires: [10-09]
provides:
  - eval/reports/phase-10-live/terminology.md (review part: no-reviewer reading of G6-8, source lines, final file hashes, review recorded, terminology build recorded)
  - eval/reports/phase-10-live/operations-10-22.md (target check and read-only bucket calls)
affects: [10-17]
key-files:
  modified:
    - eval/reports/phase-10-live/terminology.md
    - eval/reports/phase-10-live/operations-10-22.md
  other branch:
    - ops/orchestrator-briefs: eval-legal/build_terms.py (commit 4a42357c, script only, sha256 842332e6…)
  private (git-ignored, not committed):
    - eval/golden/private/legal/terminology/build/ and build-before-review/ (fetched read-only from the private bucket; hashes equal plan 10-09)
decisions:
  - "Decision 48 is (b) (README, helper `decisions 48=b` ok). Under Amendment 2 point (3) it is the owner's reply that no reviewer is available, so Task 1 took the no-reviewer branch: `G6-8: not met: no reviewer`, nothing handed to a reviewer, no pack, no marks, no abbreviation rows."
  - "Source 2 reads `source 2 reviewed: not used (owner decision 34)`, not `not importable`. The plan registers that reading for a source that was never taken, and the record of plan 10-09 says `IATE: not used (owner decision 34)`. Both verify branches accept it. Sources 1 and 3 read `not importable`."
  - "There was no rebuild. Without a reviewer the 10-09 build stands as it was. The final file hashes equal the 10-09 hashes (s1-eurovoc.csv, union.csv and union-dense.csv, all 50e1f614…)."
  - "No bucket upload was made. Nothing changed and no review files exist, and the orchestrator allowed reads only."
requirements-completed: []
requirements-partial: [SITE-13 (second part: closed with the registered no-reviewer reading)]
completed: 2026-12-06
---

# Plan 10-22 summary: terminology review and dry runs (no reviewer)

Owner decision 48 is (b). Per Amendment 2 of `10-GATES.md`, plan 10-22 keeps its registered no-reviewer reading. G6-8 is not met: no reviewer. No source is importable and no dry run was sent. Nothing was written to the terminology store or to any database. The record closes with `review recorded` and `terminology build recorded`. Plan 10-17 then reads `terminology arms: not run (G6-8 not met)` under rule G10-4.

## Commits (branch `exec/10-22`, from `23ba74f5`)

| Task | Commit | What |
|---|---|---|
| 1 and 2 | `93535a2b` | terminology record (review part) and operations-10-22.md |
| 2 (other branch) | `4a42357c` on `ops/orchestrator-briefs` | `eval-legal/build_terms.py`, identical to the file 10-09 recorded |
| summary | this commit | 10-22-SUMMARY.md |

## Results

- Reviewer rejection rates per stratum: none. No sample was drawn and no reviewer was available.
- Abbreviation rows approved: 0. Workaround rows: 0. Sample rows marked: 0.
- G6-8: not met: no reviewer. Source 1: not importable. Source 2: not used (owner decision 34). Source 3: not importable.
- Dry runs: `dry run files: 0 (G6-8 not met)`. No call went to the site, no Auth admin call was made and no operator token was obtained.
- Single-letter reading: not tested (no importable file).
- Final file sha256 values, unchanged from 10-09: s1-eurovoc.csv, union.csv and union-dense.csv are all `50e1f614c93776b08623255c24fca90162d62da08241ddc2e3c9a8ff6c809868`.
- Read-only checks: the 9 bucket objects of plan 10-09 were downloaded once each (target check passed, legal reference prefix `aa0159ea`). Every sha256 equals the recorded value, train-df.json `47e43b6f…` included.
- Generic capability gap met: none.

## Gates run (foreground)

- Plan verify, Task 1: rc 0 (`ok pushed`, `ok decisions`, `ok sha`, `ok terms`).
- Plan verify, Task 2: rc 0 (`ok stop-answers`, `ok terms`, script on `origin/ops/orchestrator-briefs`, no product or package path changed, no private file tracked).
- `phase10_checks.py decisions 48=b`, `decisions 24 35`, `decisions 41=a`, `pushed` and `stop-answers --plan 10-22`: all ok.
- `check-rag-boundary`, `check-config`, `check-language-literals` and `check-settings-classification`: all ok.
- Not run: tsc and vitest. No code, test or package file changed; the only changes are records under `eval/reports/`.

## Deviations

- The brief says "push no other branch", but the plan requires `eval-legal/build_terms.py` on `ops/orchestrator-briefs`, and the Task 2 verify checks for it. The script was pushed there as a plain commit on the fetched tip. The first push was refused (stale tip) and the second, after a fresh fetch, succeeded.
- Source 2's reading line: see the decisions above.

## Operator actions / deferred

- None for this plan. A reviewer named later (decision 48 (a)) serves a new registration, not this closed plan (Amendment 2).
