# 06-60 A-15 query-layer flip test: decision record

status: verdict_written (interim: Task 4, the real gate population, not reached; awaiting the owner's CAP/START or DECLINE lines)

shipped_defaults_changed: false

- Registration: `eval/decisions/06-flip-test-prereg.md`, commit 62ad688d4cdec2aa1205722ab8e076d613e67dd4; amendment AM-1 (orchestrator-authorised, not an owner signature) commit c19d7a4b5c46b97c5ea35a4239a92674fbaf4a0d.
- Timeouts: option `keep_2000` (condense, translate, decompose, expand 1050 ms; group deadline 1050; query budget chat 1200; `pre_generation.chat.p95_ms` 2000).
- Verdicts written by `eval/harness/flip-test-rule.mts` (numbers in `eval/reports/phase-06-live/flip-test.json`; operations in `eval/reports/phase-06-live/operations-06-60.md`).

## PROD candidate (condense, translate, date normalization)

| Part | Result |
| --- | --- |
| Fixture proof (both modes) | pass (after AM-1; first run failed on the spec defect only) |
| Fixture extras | pass (frameworks exit 0; protected-token losses 0) |
| Live reading (report-only) | 99 calls; condense p50 923 / p95 1777 ms, within 1050 ms 0.652; translate p50 1016 / p95 1516 ms, within 1050 ms 0.566; $0.0037 |
| Ship check (real population) | not_run:awaiting_owner |
| Latency (real population, budget 2000 ms) | not_measured |

06-60 verdict: candidate=prod; not_run:awaiting_owner,latency_not_measured

## Medical candidate (condense only)

| Part | Result |
| --- | --- |
| Fixture proof (both modes) | pass (after AM-1; first run failed on the spec defect only) |
| Fixture extras | pass (frameworks exit 0; protected-token losses 0) |
| Live reading (report-only) | 23 calls; condense p50 1066 / p95 1552 ms, within 1050 ms 0.478; $0.0011 |
| Ship check (real population) | not_run:awaiting_owner |
| Latency (real population, budget 2000 ms) | not_measured |

06-60 verdict: candidate=medical; not_run:awaiting_owner,latency_not_measured

## D-17 fallback counts (fixtures, no UI or previous-turn hint)

Both candidates, both modes: 8 `zh` and 38 `it` items resolve to the primary language.

## Note for the owner's reading

Under `keep_2000` about a third (PROD condense) to a half (medical condense, PROD translate) of real query-model calls finish later than the 1050 ms limit; in chat those calls are skipped and the original query is retrieved alone. The fixture proof shows no harm and a multi_turn gain with the fake model, which is wiring evidence only.

## Spend

06-60 spend: $0.0048 + $0 (Task 4 not run)

Owner reading:
Owner signature:
