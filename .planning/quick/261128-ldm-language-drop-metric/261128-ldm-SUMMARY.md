---
quick: 261128-ldm
subsystem: config-ui-monitor
tags: [lang-10, obs-03, config-ui, monitor, i18n, contracts]

requires:
  - phase: 07-external-backends-release-defaults
    provides: "07-55 (monitor labels for language_drop, the follow-up this closes)"
provides:
  - "MonitorBand.metric (MonitorBandMetric) in the monitor contract; written by the language_drop writer"
  - "Measure line and metric-qualified action names on language_drop rows, en, zh and it"

key-files:
  modified:
    - rag-sidecar/src/rag_sidecar/contracts/monitor.py
    - rag-sidecar/schemas/MonitorAlert.schema.json
    - src/lib/rag-eval/contracts.generated.ts
    - tests/fixtures/contracts/samples.json
    - src/lib/rag/monitor/language-drop.ts
    - src/lib/rag/monitor/cli.ts
    - scripts/config-ui/rag-panels/monitor.js
    - tests/ui/monitor-rule-labels.test.ts
    - tests/rag/monitor/language-drop.test.ts
---

# Quick 261128-ldm: language_drop alerts name the measure that dropped

Base: `main` at `1e18d2a6`.

## What changed

- **Payload only, no migration.** The alert's `band` is jsonb already, and the 0963 checks accept any code string in it. `MonitorBand` (Pydantic, `extra="forbid"`) gets `metric: MonitorBandMetric | None = None`, where `MonitorBandMetric` is `refusal_rate | not_helpful_rate | kb_unavailable_rate | low_confidence_rate | judge_mean`. The schemas and Zod were regenerated with `npm run gen:schemas`. No column change and no SQL function change.
- **Writer.** `countCandidate` sets `band.metric` to the alert's count metric, and `judgeCandidate` sets it to `judge_mean` (`src/lib/rag/monitor/language-drop.ts`). The `dedup_key` is unchanged. The `test-alert` band in `cli.ts` sets `metric: null`.
- **View.** For `kind === 'language_drop'` with a known `band.metric`, the row adds a meta line after the language (`Measure: Refusal rate` / `指标：拒答率` / `Misura: Tasso di rifiuto`). Ack, resolve and the resolve confirmation then read `Quality drop in one language (Refusal rate) …`, so two rows for the same language no longer share action names. The view never reads `dedup_key`.
- **Old rows.** If `band.metric` is absent, null or unknown, or the alert is another kind, the row renders exactly as before: no metric line and the same aria text. There is no guess.
- **Lint.** `monitorCountItem` came from 05.3-44 and was never called; the summary row builders use their own keys. I removed it, and its `count.item` label in all three locales, which nothing else in `monitor.js` read. `question-sources.js` keeps its own `count.item`.

## Tests

- `tests/ui/monitor-rule-labels.test.ts`, the extended 07-55 guard: 79 tests pass. New tests cover:
  - the metric line and distinct action names in each locale;
  - the exact en line;
  - old rows (absent, null, no band) in each locale;
  - an unknown metric, a markup string and a metric on another kind (no line);
  - a drift guard: `MONITOR_DROP_METRICS` equals the writer's `LANGUAGE_COUNT_METRICS` plus `LANGUAGE_JUDGE_METRIC` and the Pydantic `MonitorBandMetric`, with labels in en, zh and it.
- `tests/rag/monitor/language-drop.test.ts`: the end-to-end daily run on PGlite stores `band.metric = refusal_rate` and the webhook payload carries it. `fromAlertRow` and `alertFromRow` read it back. A row with the key stripped parses with `metric` null.
- The monitor vitest set: 11 files, 229 tests pass.
- Every vitest file that references the monitor panel, `src/lib/rag/monitor/`, `MonitorAlert`, `contracts.generated`, `count.item` or `samples.json`: 198 files, 3942 pass, 1 skipped, 0 fail. The unfiltered `npx vitest run` exceeded a 20-minute local timeout and gave no result, so CI is the full-suite check.
- `node --import tsx --test` over `monitor-daily`, `monitor-storage` and `language-quality-cells`: 88 tests, 87 pass, 1 skipped, 0 fail.
- `tests/contracts.test.ts` and `tests/schema-parity.test.ts`: 565 pass.
- Sidecar `test_monitor_contracts.py` and `test_revision4_contracts.py`: 121 pass.
- `eval/tests/test_config_files.py`: 23 pass.
- The full sidecar suite has 13 failed and 13 errors, all in preflight and ingest files. The same files fail the same way on unmodified `main` (missing optional deps), so they are pre-existing and unrelated.

## Gates

| Command | Result |
| --- | --- |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | exit 0, 0 errors |
| `npm run typecheck:new` | no Phase 1 type errors |
| `npx eslint` on the touched files | 0 errors (was 1: `monitorCountItem`) |
| `node scripts/ci/check-frontend-design-summary.mjs .planning/quick/261128-ldm-language-drop-metric` | PASS (1 of 1), exit 0 |
| `node scripts/ci/check-frontend-design-summary.mjs .planning/phases/07-external-backends-release-defaults` | PASS (6 UI of 48), exit 0 |

## Design skills

| Skill | Outcome |
| --- | --- |
| frontend-design | n/a: no new interface. One more meta line in the existing alert row and seven labels in `MONITOR_LABELS`, in the 05.3-UI-SPEC section 12 voice (sentence case, "judge" for the LLM judge, full-width punctuation in zh) |
| Impeccable | pass: this closes the deferred 07-55 finding. The row now says which measure dropped, next to the language it dropped in. The action names carry it too, so screen-reader users can tell two same-language alerts apart |
| web-design-guidelines | pass: nothing to fix in the changed code. The new line is plain text through the existing meta renderer, so markup in `band.metric` never reaches the DOM (it also fails the allow-list). The copy uses curly quotes. Nothing renders when the field is missing (empty-state rule). Numbers are untouched |

## Deviations

- The metric lives in `band`, not as a top-level alert field: a top-level field would need a column, so a migration.

## Self-Check: PASSED
