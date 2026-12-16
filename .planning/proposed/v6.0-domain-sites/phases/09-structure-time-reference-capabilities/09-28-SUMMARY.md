---
phase: 09-structure-time-reference-capabilities
plan: 28
subsystem: testing
tags: [eval, golden, fixture, phase9, cap]
requires:
  - phase: 09-03
    provides: RetrievalFilters.as_of in the GoldenItem contract
  - phase: 09-05
    provides: cap fixture tenant routing (tag cap_fixture), stub golden file and manifests
  - phase: 09-27
    provides: cap corpus and manifest (units, quotes, citations, reference_cases)
provides:
  - eval/fixtures/cap/golden.jsonl with 111 Phase 9 fixture items plus the kept stub item
  - golden-set manifest set cap-fixture version 2
  - item-rule split manifest, every item dev
affects: [09-26 gate module runs, 09-29, 09-31, 09-33]
actuals:
  tasks: 3
  commits: 4
key-files:
  modified:
    - eval/fixtures/cap/golden.jsonl
    - eval/fixtures/cap/golden.manifest.json
    - eval/fixtures/cap/split-manifest.json
    - tests/eval-cap-routing.test.ts
key-decisions:
  - "The stub item en-cap-stub-002 fits no composition row; its line is kept byte for byte (tag feature:stub, which no gate reads)."
  - "Fixture-set loading runs use --run-config eval/config/runs/cap-all-on.json --citations: with every switch off the eval route refuses as_of (G9-OFF-3), so a plain --no-gate run stops at the first dated item."
requirements-completed: [CAP-10]
---

# Plan 09-28 Summary: the Phase 9 fixture golden items

Base: `90393042f` on `ci/merge-train-100d` (the sha the dispatcher named; the branch tip had moved on to `202d06220`, of which `90393042f` is an ancestor). Branch `exec/09-28`.

## Commits

| Commit | Task |
|--------|------|
| db97ac078 | Task 1: point-in-time items |
| 9a5ebea1d | Task 2: reference lookup and unresolved items |
| e4dc6945a | Task 3: expansion, proposal and plain items; golden-set manifest v2; split manifest |
| 1ccd62266 | Deviation: plan 09-05's routing test no longer pins the cap file at one item |

The items were produced by one generator script (scratchpad, not committed) reading `eval/fixtures/cap-corpus/manifest.json` for every quote, case, spelling and citation, and written as `GoldenItem.model_dump(mode="json")` with sorted keys. Commits 1 and 2 hold the subsets of the final file in its final order.

## Item counts (all `dev`)

| Tag | en | it | zh | Total | Registered minimum |
|-----|----|----|----|-------|--------------------|
| `feature:point_in_time` | 9 | 9 | 9 | 27 | 21 |
| `feature:reference_lookup` | 10 | 10 | 10 | 30 | 30 |
| `feature:reference_unresolved` | 4 | 4 | 4 | 12 | 12 |
| `feature:reference_expansion` | 6 | 6 | 6 | 18 | 15 |
| `feature:as_of_proposal` | 4 | 4 | 4 | 12 | 12 |
| plain (no feature tag) | 4 | 4 | 4 | 12 | 10 scored (G9-X-1) |
| stub `en-cap-stub-002` (`feature:stub`) | 1 | | | 1 | none |

Total 112 lines (111 new). Every item carries `cap_fixture`.

- Point in time, per language: as-of `2023-06-15` (unit 2.1, v1), `2024-06-15` (3.1, v2), `2025-06-15` (4.1, v3), `2023-12-31` (3.2, v1), `2024-12-31` (4.2, v2), `2024-01-01` (2.2, v2), `2025-01-01` (4.3, v3), `2022-06-15` (2.1, `no_answer`), control without the as-of key (3.2, v3). Seven handbook units. Questions hold no date and no unit marker.
- Reference lookup: two items per lookup case (one per spelling, verbatim), category `exact_term`, gold the current quote; case `*-ref-04` carries `as_of` `2024-06-15` on both items with the v2 quote (and the tag `asked_date:2024-06-15`). Unresolved: `*-ref-06`, `*-ref-07` `no_answer`; `*-ref-08` (unknown alias, unit 3.1) gold the handbook 3.1 current quote; `*-ref-09` (unknown alias, unit 4.1) gold the guide 4.1 quote; both questions also name the unit's topic words.
- Expansion: citing units handbook 2.2, 3.2, 4.2, 4.3 and guide 5.2, gold [citing current quote, cited quote]; the no-answer item asks about the cloth bins of guide 3.3, which only a citation reaches.
- Plain: guide 3.2, guide 4.2, sheet 8.2, sheet 9.1.

## Ids skipped because their bucket read `test`

cap-en-pit-001, -005, -008, -010; cap-en-ref-010; cap-en-unr-001, -004; cap-en-exp-006, -007; cap-en-prop-004; cap-en-plain-003, -005; cap-it-pit-004, -006, -010; cap-it-ref-001, -002, -005, -009, -011, -012; cap-it-unr-002; cap-it-prop-004; cap-it-plain-002, -005; cap-zh-pit-003, -008; cap-zh-ref-003, -008, -009; cap-zh-unr-001, -003; cap-zh-exp-004; cap-zh-prop-002, -005, -006 (36 ids).

## Stub item

`en-cap-stub-002` fits no row of the composition; its line is unchanged (it still carries `feature:stub`, which is no gated tag and no `-plain-` id, so it counts toward no gate). The manifest keeps it active.

## Manifests

- Golden-set manifest: set `cap-fixture`, version 2 (added 111, changed 0), 112 active items, `manifest_sha256` `27c50eaa96c194a1c09b300b9899f7c992bd5aa76699830ec8d888d88f4a2320`.
- Split manifest: rule `sha256-first8hex-mod100-lt70-dev`, 112 assignments, all `dev` (written with `rag_eval.split.write_manifest`).

## Proposal date forms (each checked with `findDateSpans`: exactly one full-date span equal to `asked_date`)

| Language | Form | Example |
|----------|------|---------|
| en | month name, day, comma, year | `June 15, 2023` |
| it | day, month name, year | `15 giugno 2023` |
| zh | `YYYY年M月D日` | `2023年6月15日` |

Dates per language: 2023-06-15 (unit 2.2, v1), 2024-03-14 (4.1, v2), 2024-11-30 (3.1, v2), 2025-06-15 (4.2, v3). No other item's question yields a date span.

## Gates run

- `rag_sidecar.contracts.validate --model GoldenItem` on the cap file: 112 valid.
- Task 1 check: `ok pit 27`. Task 2 check: `ok ref 30 12`. Task 3 composition check: all five tags at or above the minimum, plain 12. (Run with `uv run --project eval`; the plan's `--directory eval` makes the relative paths miss, see deviations.)
- Dated gold quotes: every answerable item with `asked_date` names the version the period rule gives (0 wrong).
- Unit markers: no question outside `feature:reference_lookup` / `feature:reference_unresolved` matches a manifest reference pattern or holds a case spelling; every reference question matches one.
- `rag_eval.golden_set verify`: ok, version 2.
- Fixture set, `--run-config eval/config/runs/cap-all-on.json --citations --no-gate`: prechunked exit 0 (112 traces; documents named: cap-pell-guide, cap-orrin-handbook, cap-orrin-sheet, cap-stub only), ingest exit 0. No score is read.
- Main smoke tiers (`--gates-report-only false_refusal_rate`): prechunked and ingest both `paired.all_zero == true`, gate PASS.
- `git diff --name-only 90393042f...HEAD -- eval/fixtures/golden.jsonl eval/fixtures/golden.manifest.json eval/fixtures/split-manifest.json eval/baselines`: 0 lines.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification`: ok.
- `npm run gen:schemas`: no diff.
- pytest `eval/tests/test_phase9_gate.py test_golden_set.py test_split.py`: 111 passed. vitest `tests/eval-cap-routing.test.ts`: 8 passed (after the deviation below; it failed `expected 112 to be 1` before).

## Deviations

1. Base sha: `ci/merge-train-100d` had moved to `202d06220`; the branch was cut from the named `90393042f` (an ancestor).
2. The fixture-set runs add `--run-config eval/config/runs/cap-all-on.json --citations` (the flags of the registered fixture runs in `eval/config/phase9-gates.json`). Without a run config the eval route answers 400 to the first dated item, as rule G9-OFF-3 requires while `RAG_AS_OF_FILTER` is off.
3. The plan's inline checks use `uv run --directory eval` with repo-relative paths; run as written they fail with FileNotFoundError. They were run unchanged with `--project eval`.
4. `tests/eval-cap-routing.test.ts` (plan 09-05) asserted the cap file holds exactly one item; changed to more than one. File outside `files_modified`.
5. Gold `section` is the inner heading as written including its number (for example `2.1 Gate lamps`); matching does not read it.
