---
phase: 10-legal-domain-site
plan: 06
checkpoint: human-action
task: 1
blocker: owner-started step OS-06-1, route B (Anthropic direct; estimate $7.10, cap $15.00)
status: waiting
---

# CHECKPOINT: human-action (10-06, Task 1 of 3)

**Progress:** task 1 is prepared with no model call (rule V-13). Branch `exec/10-06` = `origin/main` `989a134e` + `exec/10-04` (merged `--no-ff`, 10-04 SUMMARY present; dependencies 10-01, 10-02, 10-04 and 10-08 all have a SUMMARY). Pushed. Tasks 2 (lawyer review) and 3 (freeze) not started.

## Done by the session (2026-12-04)

- `phase10_checks.py decisions 7=a 12=approved`: ok. `stop-answers --plan 10-06`: ok. `egress E-01 E-06` with `--must-allow E-01 E-06`: ok.
- Record `eval/reports/phase-10-live/golden.md`: gate commit, corpus manifest hash, `egress E-01: allowed`, `egress E-06: allowed`, `drafting vendor rows: E-01 E-06`, route and why, two contract deviations (below).
- Price file `eval/reports/phase-10-live/prices-10-06.md`: four price lines (OpenRouter list, read 2026-12-04) and the estimate, **$7.10** (cap $15.00; above $3.00, so the owner starts it).
- `pushed --registered prices-10-06.md`: ok at `1b2238e1`. Dry-run preflight at the same head: `ok preflight` (kept in scratch, not saved as the step's file).
- Driver `golden_draft.py` written and tested offline (fake mode: every subcommand ran, every item validated against `GoldenItem`, `draft` refused to start without a saved `ok preflight`).
- Corpus downloaded with the ops script (699/699, both checksum levels OK) to `eval/golden/private/legal/corpus/`. eval environment installed from the lockfile (`uv sync --locked --all-extras`), which the driver re-executes itself in.

## Route B (owner, about 13:50Z, relayed by the orchestrator)

The OpenRouter route was put on hold and replaced: the driver now calls the Anthropic Messages API directly with `MYRAG_EVAL_ANTHROPIC_KEY` (resolved by `rag_eval.golden_review.credentials.resolve_anthropic_key`; org id tail `56e72` checked from a free model-list header), models `claude-sonnet-5-5` (draft) and `claude-opus-5-5` (spot check). Record: `drafting vendor rows: E-06`, E-01 not used (owner route choice). Price file: route B lines appended from Anthropic's own price page (same prices; earlier lines unedited and unused). Estimate unchanged: **$7.10**. Commit `00dcad4b`: `pushed` ok; dry-run preflight (`--must-allow E-06`) ok, kept in scratch. Driver sha256 now `42b44a60cbff6cfe96a16bbc93b911e031c29ee519f689c45630d756b4c89b58`; fake-mode run passed again.

## Where the commands run

`$S` = `/tmp/claude-0/s/121032499634/scratchpad/s10-06` in the container of executor session `session_01Jf64a2W7Ebo5BgPxj2fkC4` (checkout `/home/user/myRAG`, branch `exec/10-06`). The OpenRouter key comes from that container's proxy (no key in any file). The driver is not in the repository (plan rule: no edit under `scripts/` or `eval/src/`); `golden_draft.py` sha256 `dda72f38ea79b99175ac49e45d7301a4ef14fb8d33a6f086b87f0f0c582ca286` at the time of writing — the orchestrator may copy it to `ops/orchestrator-briefs/eval-legal/` as was done for `exp1.py`. Running elsewhere needs: this branch, the corpus at `eval/golden/private/legal/corpus/` (ops script), `uv sync --locked --all-extras` in `eval/`, the driver at the same `$S`, and `MYRAG_EVAL_ANTHROPIC_KEY` in the environment.

## Owner commands (step OS-06-1), in this order, from `/home/user/myRAG`

0. Preflight (run first; go on only if its last line reads `ok preflight`):

```
mkdir -p eval/golden/private/legal/preflight && python3 -I .planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/checks/phase10_checks.py preflight --step OS-06-1 --record eval/reports/phase-10-live/golden.md --prices eval/reports/phase-10-live/prices-10-06.md --decisions 7=a 12=approved --egress E-01 E-06 --must-allow E-06 | tee eval/golden/private/legal/preflight/preflight-OS-06-1.txt
```

1. `python3 -I /tmp/claude-0/s/121032499634/scratchpad/s10-06/golden_draft.py draft --budget 15` — reply 'done'; the session then runs `checks` (local, no call) and names any type below its target.
2. Only for each type the session names: `python3 -I /tmp/claude-0/s/121032499634/scratchpad/s10-06/golden_draft.py redraft --type <type>`
3. `python3 -I /tmp/claude-0/s/121032499634/scratchpad/s10-06/golden_draft.py spotcheck --n 60`
4. Only for each type the session names after the spot check: `python3 -I /tmp/claude-0/s/121032499634/scratchpad/s10-06/golden_draft.py redraft --type <type>`

Reply 'done' after each command and 'OS-06-1 done' after the last, with the UTC time at which command 1 started (`YYYY-MM-DDTHH:MM`), or paste the error line.

Credentials (route B): `MYRAG_EVAL_ANTHROPIC_KEY` only (host `api.anthropic.com`; present in the executor container's environment; `ANTHROPIC_API_KEY` unset, `ANTHROPIC_BASE_URL` = `https://api.anthropic.com`). No OpenRouter call.

## After the owner's reply (session)

Record `owner started OS-06-1: <time>`, the counts per type and half, `draft file sha256`, `actual OS-06-1`, G3-1 to G3-4, 'draft complete' and 'machine checks recorded'; then build the review pack of task 2 (at least 150 items, `review_key` = first 16 hex of SHA-256 of the question) for the owner to hand to the lawyer. The next human stop is the reviewer's returned file `eval/golden/private/legal/golden/review/returned.csv` (columns `review_key`, `mark`, `note`).

## Deviations so far

1. `point_in_time` uses category `version_compare` (two sub-questions) without the `versions` sub-model: every version of an act gets the same document name in the backfill (`baseName(source_key)`), and `VersionsSpec` refuses two spans of one document name.
2. `paraphrase` links to its `rule_lookup` item by the tag `pair:<id>`, because the contract allows `pair_of` only for the cache categories.
3. Spot-check model is `claude-opus-5-5` (second model, same vendor row E-06).
4. Route B replaces the OpenRouter route (owner's choice); E-01 is recorded as not used.
