# 06-60 A-15 query-layer flip test: decision record

status: verdict_written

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
| Ship check (real population) | not_run:real_set_too_small |
| Latency (real population, budget 2000 ms) | not_measured |

06-60 verdict: candidate=prod; not_run:real_set_too_small,latency_not_measured

## Medical candidate (condense only)

| Part | Result |
| --- | --- |
| Fixture proof (both modes) | pass (after AM-1; first run failed on the spec defect only) |
| Fixture extras | pass (frameworks exit 0; protected-token losses 0) |
| Live reading (report-only) | 23 calls; condense p50 1066 / p95 1552 ms, within 1050 ms 0.478; $0.0011 |
| Ship check (real population) | not_run:real_set_too_small |
| Latency (real population, budget 2000 ms) | not_measured |

06-60 verdict: candidate=medical; not_run:real_set_too_small,latency_not_measured

## D-17 fallback counts (fixtures, no UI or previous-turn hint)

Both candidates, both modes: 8 `zh` and 38 `it` items resolve to the primary language.

## Note for the owner's reading

Under `keep_2000` about a third (PROD condense) to a half (medical condense, PROD translate) of real query-model calls finish later than the 1050 ms limit; in chat those calls are skipped and the original query is retrieved alone. The fixture proof shows no harm and a multi_turn gain with the fake model, which is wiring evidence only.

## Task 4

Owner lines typed in this session: `CAP 06-60 $12`, `START 06-60 both` (reply "Allow Task 4 both", 2026-12-17). Neither site holds a real gate population: medical golden v1 is all `claude_draft` (machine-reviewed), and no real domain set exists for the PROD site (plan 05.1.1-23 halted). By the registered rule both read `not_run:real_set_too_small`; no site was called.

## Spend

06-60 spend: $0.0048 + $0

Owner reading: READ 06-60 prod=collect_more medical=collect_more d17=collect_more, relayed by the orchestrator (session_01Jf64a4whAqBZZohmEdvkMm) under the owner's relay rule: the owner wrote "上面这几条都按你的建议来执行。" at about 2026-12-17T12:26Z, answering the orchestrator's recommended reading; at about 12:27Z the owner set the relay rule ("改一下规则，以后你通知他们就行了。我不要一个一个去通知他们了。"). Not typed in the executing session. The plan's options for d17 are keep|plan_change; `collect_more` is read as no change to the Phase 6.2 D-17 rules now (equivalent to keep), the fallback counts (8 zh, 38 it) to be re-read with the real sets. No default, site setting, timeout, budget or gate-population file changed.
Owner signature:
