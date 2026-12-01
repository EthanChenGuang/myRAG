---
quick_id: 261128-wzt
mode: quick
---
# nightly.yml manual-only

Owner decision 2026-11-28: `.github/workflows/nightly.yml` runs only when started by hand (cost control; `judge`, `injection-sec`, `answer-rules`, `calc-live`, `online-judge` make live OpenRouter calls). Same pattern as the release gate (PR #156).

1. nightly.yml: drop both `schedule` crons; `workflow_dispatch` input `tier` (choice all|daily|weekly, default all); daily jobs `if: inputs.tier != 'weekly'`, weekly jobs `if: inputs.tier != 'daily'` (weekly-report keeps `always() &&`). No job logic, threshold, judge or golden-set change (D-37).
2. scripts/ci/check-workflows.py + scripts/tests/test_check_workflows.py: forbid schedule on nightly, require the tier input and a tier condition on every job.
3. Freshness audit; one line each in AGENTS.md and README_RAG_PIPELINE.md. judge-calibration.yml untouched.
4. Verify: `python3 scripts/ci/check-workflows.py`, `python3 -m pytest -q scripts/tests/test_check_workflows.py`.
