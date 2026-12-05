---
phase: 10-legal-domain-site
plan: 06
checkpoint: human-action
task: 2
blocker: owner-started step OS-06-2 (Amendment 1 machine read; cap machine-review set by the owner's start phrase)
status: resolved (golden v1 frozen 2026-12-05, see 10-06-SUMMARY.md)
---

# CHECKPOINT: human-action (10-06, Task 2 of 3, Amendment 1)

**State.** Task 1 done (OS-06-1, $10.14, 677 checked items, draft sha `295bf2ab…82c0`; point_in_time TEST shortfall accepted by the owner, (a)). Amendment 1 (owner decision 47, 2026-12-05) replaces the lawyer's review with one machine read of every item; the review pack of 2026-12-04 is not used. Branch `exec/10-06` fast-forwarded to `exec/10-24` (`a4e79139`), then the task-2 preparation commits; pushed.

**Prepared (no paid call):** driver `review` / `review-collect` written and tested offline; reader prompt = last spot-check system text (sha256 `5d1fc7c4…4889`); batch price lines ($4 / $20 per MTok, Anthropic page, 2026-12-05) committed and pushed; `pushed` ok; `egress E-06` ok.

**Counted bound:** 677 requests, 2,568,892 input tokens (free counting endpoint) → round-1 upper bound **$21.11**; + $3.00 round-2 reserve = $24.11. **Recommended cap: $35.00.** Plan estimate $20.31.

## Start phrase (owner, typed in the 10-06 session)

`start OS-06-2 machine review cap $<amount>`

A phrase without an amount starts nothing; a cap below $21.11 is recorded and the step waits.

## What the session then runs (from /home/user/myRAG; S=/tmp/claude-0/s/121032499634/scratchpad/s10-06)

0. Record `decision 47: approved $<amount> [...]` in README.md and `owner started OS-06-2`, `cap machine-review` in golden.md; commit, push.
1. Preflight: `mkdir -p eval/golden/private/legal/preflight && python3 -I .planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/checks/phase10_checks.py preflight --step OS-06-2 --record eval/reports/phase-10-live/golden.md --prices eval/reports/phase-10-live/prices-10-06.md --decisions 47=approved --egress E-06 --must-allow E-06 --prior OS-06-1 --usage eval/golden/private/legal/golden/usage.jsonl | tee eval/golden/private/legal/preflight/preflight-OS-06-2.txt`
2. `env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY uv run --project eval --frozen python -I "/tmp/claude-0/s/121032499634/scratchpad/s10-06/golden_draft.py" review --round 1 --cap <C>`
3. `env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY uv run --project eval --frozen python -I "/tmp/claude-0/s/121032499634/scratchpad/s10-06/golden_draft.py" review-collect --round 1`
4. Only for technical no-verdicts (not succeeded, or cut at max_tokens): the same with `--round 2`.

Credential: `MYRAG_EVAL_ANTHROPIC_KEY` only (host api.anthropic.com).

## Note for the orchestrator (helper, plan 10-24)

`golden-review --machine-read` takes each item's type from an item field `type`; the draft items carry the type only as the tag `type:<name>`, so the helper's per-type 10% reading (`G3-5 machine errors`) sees all items as one type. The machine-read file does carry `type`. The session will write the per-type table from that file; the helper's `G3-5 machine errors` line will be whatever the helper computes.
