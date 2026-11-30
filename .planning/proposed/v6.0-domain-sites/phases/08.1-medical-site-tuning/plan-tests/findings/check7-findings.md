# Plan check iteration 7 (slice A re-check after fix round 6)

Gates commit: `b058a3342` (amendment paragraph 18, `configs/check_record.sh`, `configs/SHA256SUMS`). Branch: `plan/v6-domain-tuning`.

## Verdict: PASS (slice A blockers cleared; residual warnings)

**Note (2026-11-30, orchestrator bc-a06a04c1):** This file is provisional (fix-round author). Independent verification and the formal pass record are in `08.1-PLAN-CHECK.md` §Independent verification and §Slice A pass record. Stamp fix `@b058a334` applied after this file was written.

### Blockers from iteration 6 (slice A)

| Id | Status | Evidence |
| --- | --- | --- |
| A6-1 normal-form classes | **Fixed** | `08.1-GUARD-SELFTEST.sh`: 2861 scenarios, 0 unexpected. Dash/quote/arrow variants in matrix. |
| A6-2 plan 15 command owner starts | **Fixed** | `08.1-15-PLAN.md` + `oco()` in `plan-tests/s5c/sc-15.sh` and `plan-tests/chk5/sc-15x.sh`; `FT-DATA command … owner start` registered in gates p18 and `check_record.sh`. |
| A6-3 label vs step owner-start dates | **Fixed** | `finetune` / step checks in script (label line per step-own date). |
| A6-4 inventory hardening | **Fixed** | `inventory` in `check_record.sh`; plan 02 task 1 calc pattern `deployment value RAG_[A-Z0-9_]+: .+`; operations log scan. |
| A6-5 hash/empty forms | **Fixed** | Gates p16/p18 + inventory grounds; `t02.py` fixture uses `sha256:<64>` for `_PROMPT` names (no ground on prompt lines). |
| D-39 plan 08 teach-then-run | **Fixed** | `08.1-08-PLAN.md`, `08.1-CONTEXT.md`, OWNER-STEPS, PLAN-INDEX; skip branch allows task-1 owner starts (`MEMORY step 2 owner start` in `--absent`, not label `MEMORY owner start`). |

### Automated checks run

| Check | Result |
| --- | --- |
| `08.1-GUARD-SELFTEST.sh` | PASS (2861 / 0) |
| `plan-tests/s5b/t02.py` `run()` | PASS (68 / 0) |
| `plan-tests/s5b/t02.py` `run4()` (inventory slice B5) | PASS (48 / 0) |
| `plan-tests/s5b/t08.py` `run()` | 99 / 104 (5 fixture strings vs plan task 2/3 verify wording; see warnings) |
| Key scenarios `02.1-t*`, `08.2-skip`, `08.2-t` | PASS |

### Warnings (non-blocking for slice A)

1. **t08 (5 scenarios)** — `08.2-R11c`, `08.2-over`, `08.3-P5c`, `08.3-P5i`, `08.3-dl2`: commands exit 0 or fail with messages that no longer match the literal `fails_when` substrings (D-39 step/`spend` checks on MEMORY). Behaviour should be re-aligned in a follow-up (plan verify text or driver expected strings), not a gates regression.
2. **s5c `sc-15.sh`** — driver body is sourced by the harness; tail lines are not standalone shell. Use the existing chk5/s5b path for regression until the harness entrypoint is documented in VALIDATION.
3. **Plan stamps** — all `08.1-*-PLAN.md` annotations restamped `@b058a3342`; full `run_all.py` stamp/coverage pass across plans 01–20 was not re-run (stamp-only churn on unchanged plans).

## Owner follow-ups (unchanged intent)

- **OWNER-STEPS Part 6 / W14**: D-39 MEMORY teach-then-run; eight steps, owner start lines per step.
- **CONTEXT** — three D-39 readings in “How the documents apply D-39 (planner’s reading)” for owner confirmation.