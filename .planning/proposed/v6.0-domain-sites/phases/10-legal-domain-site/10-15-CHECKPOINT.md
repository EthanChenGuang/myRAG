# Plan 10-15 checkpoint (wait: after outcome, then decision 25 caps)

Status: **waiting for the owner**. Nothing was started. Spend: $0.00. Branch `exec/10-15` from `main` at 789f50a2.

## Why it stopped

1. Rule G16-12: `eval/reports/phase-10-live/real-set.md` carries `legal scorecard: not built (no real set, G14)` and `after outcome: asked 2026-12-06T09:13`. The owner's only answer is `after outcome: run 10-12 2026-12-06T12:00`. It does not name 10-15, so `stop-answers --plan 10-15` fails and every preflight of this plan fails.
2. Even with 10-15 named, the README reads `decision 25 (ft-pilot): not approved`, `decision 25 (ft-stage1): not approved` and `decision 25 (query-vectors): not approved` (final total USD 67). Task 1 would then close the arm with `fine-tune data: not run (cap not approved)` before the consent step. That reading is the plan's own registered end. Plan 10-18 then records `training: not run (no fine-tune data)`.

Recorded in `eval/reports/phase-10-live/finetune.md` as `waiting for the owner: after outcome`.

## What the owner can say (exact words; only the owner's own words count)

A. End the arm without spending. Either phrase works:

   `after outcome: run 10-15 <UTC time>`

   Write this under the question in `real-set.md`, then continue. A continuation run writes the opening lines and the price file, then records `fine-tune data: not run (cap not approved)`. Cost $0.00.

   `after outcome: none <UTC time>`

   10-15 then stays unstarted.

B. Run the fine-tune data arm. This needs both lines below.

   `after outcome: run 10-15 <UTC time>`

   `approve decision 25 (ft-pilot): USD 3.00, decision 25 (ft-stage1): USD 20.00, decision 25 (query-vectors): USD 0.50 for plan 10-15`

   The README cap lines change through the orchestrator's records process. A continuation run then does task 1 up to step OS-15-1 and stops for three owner-started steps, each with a preflight:
   - `OS-15-1 done`: the owner runs `ft-consent grant`. This is the one irreversible database write.
   - `OS-15-2 done`: the pilot, about $1.20 projected, at most $3.00.
   - `OS-15-3 done`: stage 1, about $20, plus query vectors under $0.10.

   Each start is above the $3 auto-run limit, or irreversible, so the session never starts it.

## Credentials (names only)

- `MYRAG_EVAL_ANTHROPIC_KEY`: generator and judge of decision 26 (b) on E-06. `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` and `FT_ANTHROPIC_API_KEY` stay unset.
- OpenAI embeddings for the query vectors (E-01/E-02), proxy-injected.
- The legal project's service read for `export` and `export-vectors`: owner-run under the orchestrator brief, which forbids service-role keys in this session.
