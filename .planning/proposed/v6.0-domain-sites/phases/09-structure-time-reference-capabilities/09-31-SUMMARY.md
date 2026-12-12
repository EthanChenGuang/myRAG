---
phase: 09-structure-time-reference-capabilities
plan: 31
status: stopped
stop: "plan 09-31 stopped: G9-MAIN-1"  # fresh run of plan 09-36 Task 4; first run stopped at G9-B-3
requirements: [CAP-10]
branch: exec/09-31
base: d18eb8fd463ce1707636472d3b65a88551af59ed (main)
key-files:
  created:
    - eval/reports/phase-09/off-identity.md
    - eval/reports/phase-09/comparison.json
    - eval/reports/phase-09/comparison.md
    - eval/reports/phase-09/fixture-runs.md
    - eval/reports/phase-09/fixture-gates/gates.json
    - eval/reports/phase-09/fixture-gates/README.md
    - eval/reports/phase-09/proof.md
---

# 09-31 SUMMARY: proof of CAP-10 on the complete tree (STOPPED on G9-B-3)

Executed on Opus. Records only: no product file, test, gate file, run configuration, golden file, fixture or baseline changed; no baseline recorded; no hosted project, paid call, deploy or migration. Every run was in process with the fixture fakes.

## Result

The plan stopped under rule V9-6: three gating rules read FAIL on the fixture set. Nothing was tuned. `proof.md` ends with `plan 09-31 stopped: G9-B-3` (the first failing rule in 09-GATES.md order). The continuation is the owner's or the orchestrator's `plan 09-31 resumed after: G9-B-3 (<who>, <UTC time>)`.

| Rule | Verdict | Evidence |
|------|---------|----------|
| G9-OFF-1 to G9-OFF-6 | PASS | `off-identity.md`; `comparison.json` all-off runs |
| G9-MAIN-1 | PASS | `comparison.json` (all ten runs passed); phase9_gate G9-MAIN-1-trace |
| G9-MAIN-2 | reported | 0 of 571 changed prechunked, 0 of 719 ingest |
| G9-B-1, G9-B-2, G9-B-4 | PASS | named tests |
| **G9-B-3** | **FAIL** | gold span in top 10 on 17 of 21 (prechunked) and 18 of 21 (ingest); floor 95%; wrong-version kept 0 |
| **G9-B-5** | **FAIL** | gold span in top 10 on 8 of 12 in both modes; floor 95%; wrong-version kept 0; unit tests 39 of 39 pass |
| G9-C-1 to G9-C-4 | PASS | phase9_gate and named tests |
| **G9-C-5** | **FAIL** | cited unit in context 14 of 15; invalid citation rate 0.1418 / 0.1560 (must be 0); no-answer items cap-en-exp-008, cap-it-exp-006, cap-zh-exp-007 not refused (both modes); appended tokens 461 / 397 within 800 |
| G9-X-1 to G9-X-4 | PASS | phase9_gate (X-1); named tests (X-2 to X-4) |
| R9-LAT | reported | `reference_resolve` p95 68 ms prechunked and 76 ms ingest, over its report-only budget of 60 ms; the other stages are within budget |
| R9-CTL | reported | 30 items stripped of 100 |
| `version@1` | reported | 0.6667 prechunked, 0.5238 ingest (n 21) |

`phase9_checks.py proof` exits 1 (the three FAIL lines plus the open stop line) and `exits` exits 1 (the open stop line), as V9-6 requires until a resume line is written.

## Commits

| Task | Commit |
|------|--------|
| 1 off identity | 0c19bdbe |
| 2 main-set comparison | ecc5199e |
| 2 fixture runs and gate result | c642a685 |
| 3 proof record | (see `git log` on `exec/09-31`) |

## Run times of the long steps

- Smoke tiers: 87 s prechunked, 133 s ingest.
- Tests: defaults-equal-phase9 289 s; defaults-equal-phase54 323 s; defaults-equal-phase53 87 s; phase32-all-off 54 s; as-of-legs 174 s; phase9-two-tenant 92 s.
- `rag_eval.phase_compare` (ten main-set runs): 1168 s.
- Sixteen fixture runs: 50 to 79 s each.
- `tsc --noEmit`: 105 s.

## Gates run

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- `check-rag-boundary`, `check-language-literals`, `check-zod-isolation`, `check-config`, `check-settings-classification`: all ok.
- Every command of Tasks 1 to 3, with the counts recorded in `off-identity.md`, `fixture-runs.md` and `proof.md`.

## Deviations

1. **Environment preparation (no repository change).** On its first attempts `tests/rag-e2e/phase32-all-off.test.mts` was cancelled (14 tests cancelled, 0 failed) because the container lacked the tiktoken cache and the synced sidecar environment. I ran `python3 scripts/ci/fill-tiktoken-cache.py` and `uv sync --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text` (the CI form), and then the unchanged test passed 14 of 14.
2. **One skipped case in `tests/rag-db/as-of-legs.test.mts`.** The second-tenant case is skipped by design in single-tenant mode, where the key-mode refusal is its counterpart (rule G9-X-2). It was counted as 25 pass and 1 skip, with no failure.
3. **`origin/main` form of the guard.** The scope check `git diff --name-only origin/main...HEAD` lists only `eval/reports/phase-09/` files and this SUMMARY.

## Notes for whoever resumes (facts only; nothing was changed)

- G9-B-3 and G9-B-5 both miss on rank only: the wrong-version count is 0 in both. In each, the asked version's gold span is outside the top 10 on 3 or 4 items per mode.
- In G9-C-5, the three unrefused no-answer items are the expansion items whose only link is a cited unit (D-27). The invalid citation rate above 0 comes from the expansion runs.
- The per-item offenders are in `fixture-gates/gates.json`. The run directories are kept locally in `eval/reports/phase-09/harness/` (ignored); the run ids and hashes are in `fixture-runs.md`.

## Fresh run, 2026-12-12 (plan 09-36 Task 4, branch exec/09-31-fix, tree 0e723ed5)

The records under eval/reports/phase-09/ were rewritten after the citation metric fix (6aa5cfcb) and the owner amendment (c77d0f3d). Every phase9_gate rule passes (10 of 10), including G9-B-3 (21/21 both modes), G9-B-5 (12/12) and G9-C-5 (invalid citation rate 0, cited unit in context 15/15, no-answer items refused by rule O-1). Every other gating rule is unchanged at PASS.

New failure: G9-MAIN-1. Turning on RAG_VERSION_SCOPE_DENSE=query_time in cap-all-on (owner decision 1) also changes main-set retrieval for version_compare items. retrieval_unchanged fails: overall recall_at_5 14 items moved prechunked and 13 ingest. Every move is a gain: 28 items rank a second gold span, none loses one, and refusals are unchanged (109 and 134). Proof stop line: `plan 09-31 stopped: G9-MAIN-1`. The registered rule asks for equality, so closing it is the owner's decision (a dated amendment, or a different scope for the switch); nothing was tuned.

## Re-gate after amendment 2, 2026-12-12 (tree 3a4d6663)

The owner amended G9-MAIN-1 (`09-GATES.md` amendment 2, owner's confirmation cited in `021a52cc`). Items of `version_compare` and the items listed with the same cause (it-general-007, zh-general-008) may gain and never lose. Every other item stays equal, and refusals are unchanged. The comparison and the gate were re-run:
- G9-MAIN-1: PASS. Gain-only items: 28 gained prechunked and 27 ingest, 0 lost. Refusals: 109 and 134.
- phase9_gate: PASS, 10/10.

Every gating rule now reads PASS. proof.md still ends with `plan 09-31 stopped: G9-MAIN-1`, and `phase9_checks.py proof` fails only on the missing resume line, which is the owner's to write.
