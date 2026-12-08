---
phase: 08-python-retrieval-service
plan: 11
subsystem: stage-gate
tags: [gate, parity, contracts, token, boundary, owner-report, pyr-02]
status: complete

requires:
  - phase: 08-python-retrieval-service
    provides: "08-08 contracts, 08-09 signed retrieve token, 08-10 boundary rules, stage-2 review fixes 4218425f, 90d7a071, dfc81fa9, f677be37"
provides:
  - "eval/reports/phase-08/stage-2/comparison.json and comparison.md: the stage-1 spec re-run after the contract convergence (PASS, 571 compared, 0 differing)"
  - ".planning/phases/08-python-retrieval-service/08-STAGE-2-REPORT.md: the owner's stage-2 report in Chinese"
affects: [08-12]

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - eval/reports/phase-08/stage-2/comparison.json
    - eval/reports/phase-08/stage-2/comparison.md
    - .planning/phases/08-python-retrieval-service/08-STAGE-2-REPORT.md
  modified: []

key-decisions:
  - "Stage-2 gate PASS on all seven command groups; no file was changed to make a check pass"

requirements-completed: [PYR-02]

actuals:
  tokens: 6630      # chars/4 over the three committed files (26529 chars)
  tasks: 2
  commits: 2        # measured before this SUMMARY's own commit
plan_head_before: 77f4b97f165e4324bb25f471614579ea7752e8da
plan_head_after: 634b922d5e22f1c01fd275d7c12f0b15b38b56ef

duration: 57min
completed: 2026-12-02
---

# Phase 8 Plan 11: Stage-2 gate and Chinese report Summary

**Gate result: PASS. All seven command groups exited 0. The re-run stage-1 comparison compared 571 items with 0 differing in both `equal_runs` and `equal_retrieval`. The default smoke gate shows `paired.all_zero == true`. The Chinese report is at `08-STAGE-2-REPORT.md`, and plan 08-12 Task 1 shows it to the owner.**

## Gate (Task 1)

| # | Command group | Exit | Result |
|---|---|---|---|
| 1 | `npm run gen:schemas` run three times: twice in a row, then once more after the sidecar pytest suite. Each run followed by `git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts src/lib/rag/lang/texts.generated.ts tests/fixtures/contracts/samples.json` | 0 / 0 / 0, diff 0 | no diff after any run, so generation is deterministic and order-independent |
| 2 | `uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q` | 0 | 3467 passed, 13 skipped |
| 2 | `uv run --directory eval pytest -q` | 0 | 3298 passed (771 s) |
| 3 | `npm test` (vitest run) | 0 | 1042 files passed, 4 skipped; 19840 tests passed, 177 skipped |
| 4 | `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 | clean |
| 5 | `node --test scripts/tests/check-rag-boundary.node-test.mjs`, `node scripts/ci/check-rag-boundary.mjs`, `node scripts/ci/check-zod-isolation.mjs` | 0 / 0 / 0 | 99/99 pass; ok, 3177 files, 0 violations; ok |
| 6 | `npm run test-rag -- --out eval/out/smoke --gates-report-only false_refusal_rate` then `jq -e '.paired.all_zero == true' eval/out/smoke/gate.json` | 0 / 0 | gate PASS (9 skipped), absolute gate PASS, `all_zero` true |
| 7 | `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase8-stage1-comparison.json --out eval/reports/phase-08/stage-2` | 0 | PASS |

Re-run comparison, from `comparison.json`:
- `equal_runs:v2-all-off`: 571 items compared, 0 differing.
- `equal_retrieval:v2-all-off`: 571 compared, 0 differing.
  - 0 items are missing a trace.
  - In the Python arm, 0 items lack `python_runtime`.
  - In the reference arm, 0 items carry `python_runtime`.
- Both arms have Recall@5 0.8406, Recall@10 0.8580, MRR 0.7959, correct refusal 1.0000 and false refusal 0.0492, the same as stage 1.
- The latency `against` rule passes.
  - `retrieval_total` p95: 45 ms in the Python arm, 34 ms in the reference arm. The rule limit is 34 × 1.5 + 5 = 56 ms. In stage 1, both arms had 37 ms.
  - `python_runtime` p95 is 8.08 ms.
  - These are local fixture numbers. They are reported, not gated.

Other checks:
- `pgrep -af eval_app` after the comparison found nothing (exit 1).
- `git status --porcelain eval/baselines eval/config/noise.json supabase` is empty.
- Since `ebbe09f8`, stage 2 has an empty diff on `package.json`, the lockfiles, `supabase/`, `src/app/`, `src/lib/env.ts`, `scripts/init-env.js` and `scripts/config-server.js`. So stage 2 added no package, env variable, route or SQL (D-06, D-07, D-14, D-38).
- Cost: 0 USD. No live database, no paid API, no deploy and no key was read (D-29).

## Report (Task 2)

`08-STAGE-2-REPORT.md` is in Chinese and follows the stage-1 format. It covers:
- **做了什么:** the four contracts, the generated Zod and the CI `schema-parity` check. The token: who mints it, its claims, its 60-second lifetime with 30-second skew, and the `bh` binding to the whole payload. It also covers the 109 shared vectors and the four boundary rules with their pytest twin.
- **评估结果:** the gate table and the 571/0 comparison table.
- **遇到的问题:** WR-01..WR-04 fixed. WR-02's claim-consistency rule set is flagged for human verification. Stage-1 WR-03 is still open, and IN-01..IN-06 are open.
- **下一步:** the two stage-3 owner decisions, and the cost so far, 0 USD.

The items-differing count in the report (0) equals `items_differing` of the `equal_retrieval` check in `comparison.json`. The owner sees the report, with the gate result, at plan 08-12 Task 1.

## Commits

- `aa6b58cf` test(08-11): stage-2 gate re-runs the stage-1 comparison after contract convergence
- `634b922d` docs(08-11): stage-2 report for the owner in Chinese

## Deviations from Plan

The plan was executed as written. One operational note: the first `npm test` run was started in the background with a 10-minute limit. The harness stopped it at that limit before it finished, and it reported no result. It was re-run with a longer limit and exited 0. That second run is the one recorded above. No file was changed between the two runs.

## Open items

- **WR-02 needs human verification.** The rule set that ties the token claims together (tk to uid/oid, am to ash, lowercase UUIDs) has not been confirmed by a human. See `08-STAGE-2-REVIEW.md`.
- **Stage-1 WR-03 (`08-REVIEW.md`) is still open.** Python failure, timeout and abort semantics are not yet reproduced, so the parity evidence covers the success path only. Planned for stage 4.
- **IN-01..IN-06 of `08-STAGE-2-REVIEW.md` are open:**
  - IN-01: there is no single verify-and-parse entry point.
  - IN-02: the payload is not validated before it is sent, and Pydantic and Zod count string lengths in different units.
  - IN-03: the forbidden-field checks look at the top level only.
  - IN-04: error paths can carry metadata keys.
  - IN-05: there is no error-reply contract.
  - IN-06: two rules are literal-only.
- Per-run harness output under `eval/reports/phase-08/stage-2/harness/` is untracked (gitignored), and `eval/out/smoke` is untracked.

## Known Stubs

None.

## Threat Flags

None. T-08-28 is mitigated: the re-run comparison exited 0 with zero paired differences, and the smoke gate shows `all_zero` true. T-08-SC: no package was installed.

## Self-Check: PASSED

- FOUND: eval/reports/phase-08/stage-2/comparison.json
- FOUND: eval/reports/phase-08/stage-2/comparison.md
- FOUND: .planning/phases/08-python-retrieval-service/08-STAGE-2-REPORT.md
- FOUND: aa6b58cf, 634b922d (ancestors of HEAD)
