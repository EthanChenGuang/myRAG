---
quick_id: 261128-wj6
slug: release-gate-manual-only
status: complete
date: 2026-11-28
branch: quick/release-gate-manual-only
code_commit: f2de7b42
---

# Quick 261128-wj6 summary: rag-release-gate is manual only

## Changes
- `.github/workflows/rag-release-gate.yml`: `push: branches: [main]` removed. The only trigger is `workflow_dispatch` with the existing `sha` (required) and `override_reason` (optional) inputs. Concurrency group, run-name, jobs, gate logic, thresholds, timeout and judges unchanged (D-37).
- `scripts/ci/check-workflows.py` (`check_release_gate`): used to require `push` on `[main]`; now reports any trigger other than `workflow_dispatch` ("only the manual workflow_dispatch trigger is allowed").
- `scripts/tests/test_check_workflows.py`: `test_push_to_another_branch_fails` replaced by `test_any_automatic_trigger_fails` (push, release, workflow_call).
- Docs: `README_RAG_PIPELINE.md` (Gates line) and `AGENTS.md` (Phase 5.3 "Release gate" line) say the gate runs only by hand: GitHub → Actions → rag-release-gate → Run workflow, with the sha to gate. `.planning/OWNER-LIVE-RUNBOOK.md` does not mention an automatic run, so it is unchanged.

## Status posting on a manual run (confirmed by reading the code)
- `status-pending` and `status-final` use `GATE_SHA = inputs.sha || github.sha`; on a dispatch that is the typed sha, so pending (`gh api .../statuses/$GATE_SHA`) and final (`post-release-status.mjs`, which also refuses a result whose `sha` differs) both land on that sha, not on main HEAD.
- The sha must be a full 40-char sha and an ancestor of `origin/main`; a sha not on main is refused and no status is posted (unchanged).
- `promote-production.mjs` `runProblem` accepts `workflow_dispatch` runs: path `rag-release-gate.yml`, `head_branch` = default branch (dispatch from main), completed/success, `display_title` = `rag-release-gate <sha>` (run-name still `inputs.sha || github.sha`). The head-sha check applies only to `push` runs, so a dispatch gating an older main sha passes. `GATE_EVENTS` still lists `push` (left as is: harmless, no push runs any more). Covered by `scripts/tests/promote-production.node-test.mjs` (pass).
- Note: the dispatch must be started from the `main` ref (the default in the Run workflow form); a dispatch from another branch fails the `head_branch` check in promote-production.

## Dependents on the status per push
- Branch protection: `check-branch-protection.mjs` requires only `pr-smoke`; `rag-release-gate` is reported as information only. The gate never posted on PR heads (sha must already be on main), so it cannot be a required PR check today without having blocked every PR. Live protection settings not read from here (no GitHub API for that in this session).
- `pr-smoke.yml`: does not wait for `rag-release-gate`; it only runs the release-status node tests.
- `promote-production.yml`: manual, reads the status of the sha it is given; works with a manual gate run.
- Possible blocker, not changed: runbook H-3 (Vercel Deployment Checks on `rag-release-gate`, option A) is deferred. If it is ever turned on, production deployments from main pushes will wait until someone runs the gate by hand for that sha.

## Verification
- `python3 -I scripts/ci/check-workflows.py`: OK.
- `python3 -m pytest -q scripts/tests/test_check_workflows.py`: 255 passed.
- `node --test scripts/tests/post-release-status.node-test.mjs scripts/tests/promote-production.node-test.mjs scripts/tests/check-branch-protection.node-test.mjs`: 41 pass, 0 fail.
- `uv run --directory eval python -m pytest -q tests/test_release_gate.py tests/test_config_files.py tests/test_gates_report.py`: 74 passed.
- actionlint: not installed and not used by the repo; `check-workflows.py` is the repo's workflow lint.

## Deviation
- The quick task was done inline instead of through spawned planner and executor agents (two-line workflow change).
- The request said "optional sha"; the `sha` input stays required (the checker enforces it, and it was not in scope to change).
