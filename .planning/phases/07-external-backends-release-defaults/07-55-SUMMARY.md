---
phase: 07-external-backends-release-defaults
plan: 55
subsystem: config-ui-monitor
tags: [lang-10, obs-03, config-ui, monitor, i18n, gap-closure]

requires:
  - phase: 07-external-backends-release-defaults
    provides: "07-46 (language_drop rule, LANGUAGE_DROP_RULE_ID, LanguageDropAlert contract)"
  - phase: 05.3-evaluation-gates-and-online-monitoring
    provides: "05.3-44 (monitor panel, MONITOR_RULE_KEYS, MONITOR_LABELS, monitorRuleLabel)"
provides:
  - "rule.language_drop and rule.offline_online_gap labels in en, zh, it (scripts/config-ui/rag-panels/monitor.js)"
  - "monitorMeasurement reads a language_drop alert as the rate sentence (count alerts) or the mean-score sentence (judge alerts)"
  - "tests/ui/monitor-rule-labels.test.ts: drift guard over eval/config/monitor-alerts.json and the source_reconcile_* ids"
affects: [07-50]

actuals:
  tasks: 2
  commits: 3  # Task 1, Task 2, SUMMARY

tech-stack:
  added: []
  patterns:
    - "Drift guard reads rule ids from the committed config and from the SourceAlertKind union, so a new rule cannot ship unlabelled"

key-files:
  created:
    - tests/ui/monitor-rule-labels.test.ts
  modified:
    - scripts/config-ui/rag-panels/monitor.js
    - tests/ui/config-deferred-labels.test.ts
    - tests/ui/monitor-alert-entry.test.ts
---

# Phase 07 Plan 55: Monitor labels for language_drop and offline_online_gap

The monitor panel now gives both rules a name in every locale. A `language_drop` alert row now reads as rule label, language line and a measurement sentence, where it used to show the raw id in code style.

## What changed

- `MONITOR_RULE_KEYS` maps `language_drop` → `rule.language_drop` and `offline_online_gap` → `rule.offline_online_gap`. Each locale table has both keys:

  | Key | en | zh | it |
  | --- | --- | --- | --- |
  | `rule.language_drop` | Quality drop in one language | 单一语言的质量下降 | Calo di qualità in una sola lingua |
  | `rule.offline_online_gap` | Judge score gap between the test set and real questions | 测试集与真实问题的评判分数差距 | Scarto del punteggio del giudice tra set di test e domande reali |

- `monitorMeasurement`: an alert of kind `language_drop` with a count reads with `measure.rate` ("Measured: 30.0% (12 of 40). Usual: 5.0% …"). One without a count (the judge half) reads with `measure.score`. Before, both fell through to `measure.generic`, which printed a rate as a bare score ("0.30"). The crossed line already worked from the band (`changed by … points`, `dropped by …`).
- Nothing changed in the alert payload, the route, the rule or the layout. Unknown rule ids still render as escaped `code`.

## Tests

- `tests/ui/config-deferred-labels.test.ts`: both rules have a label in en, zh and it, and the three locale labels differ.
- `tests/ui/monitor-rule-labels.test.ts` (new):
  - drift guard: every `id` in `eval/config/monitor-alerts.json` and every `source_reconcile_<kind>` id from `SourceAlertKind` has a label in every locale;
  - an unknown id returns null;
  - the `rule.*` key sets match across the three locales;
  - a row built from the `LanguageDropAlert` contract sample (the shape of `countCandidate`): label, language line, rate sentence, crossed line, and accessible action names that contain the label and the language name, never the raw id;
  - the judge half reads as a mean score and a drop;
  - a `MonitorPanel` render: the heading is plain text, and markup in language, tenant and trace fields creates no element.

## Gates

| Gate | Result |
| --- | --- |
| `npx vitest run tests/ui/ tests/rag/monitor` | 126 files, 2619 tests passed |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no errors |
| `check-language-literals`, `check-rag-boundary`, `check-zod-isolation`, `check-settings-classification`, `check-identifier-domain-words`, `scripts/check-config.mjs` | all exit 0 |
| `node scripts/ci/check-frontend-design-summary.mjs .planning/phases/07-external-backends-release-defaults` | exit 0 |

## Design skills

| Skill | Outcome |
| --- | --- |
| frontend-design | n/a: no new interface. Two labels in the existing `MONITOR_LABELS` table, following 05.3-UI-SPEC section 12 (sentence case; "test set" and "real questions" rather than "golden" or "live"; "judge" for the LLM judge) |
| Impeccable | pass with one deferred finding. Critique of the alert row with the new labels: the heading names what is measured, the language line says where, and the measurement now reads as a percentage with counts instead of a bare score (fixed in this plan). Deferred: a count alert does not say which measure dropped (refusals or not-helpful votes), because the stored alert has no metric field; see Follow-ups |
| web-design-guidelines | pass: nothing to fix in the changed code. The heading already has `text-balance break-words min-w-0`, so the long Italian label wraps. The code fallback keeps `translate="no"`. Numbers go through `Intl` (`gatesUiPercent`, `gatesUiNumber`). No straight quotes in the new copy. Sentence case follows the project contract, which overrides the guideline's Title Case |

/gsd-ui-review was not run separately; the phase-level UI audit covers it.

## Deviations

1. **The offline_online_gap copy differs from the plan's proposal.** The plan proposed "Gap between test-set and live scores". The 05.3 copy contract says "real questions" for production traffic, and the rule measures a judge gap (`metric: judge_gap`). The label follows the contract.
2. **One existing test changed its expectation.** In `tests/ui/monitor-alert-entry.test.ts`, the "unknown rule or kind" case used `offline_online_gap` as its unknown id and asserted the gap this plan closes: the raw id in code. It now asserts the label for that rule and checks the code fallback with a truly unknown id (`something_new`).
3. **The measure name is not shown on a language_drop row.** The plan says the row shows "the measure's existing label when the alert names a metric". The stored alert names none: `countCandidate` and `judgeCandidate` put the metric only in `dedup_key`, which the view must not read, and the plan forbids a payload change. The row still tells count alerts from judge alerts by their sentence ("Measured: x%" vs "Mean score"); it does not say whether refusals or not-helpful votes dropped.

## Follow-ups and deferred

- To name the metric on a `language_drop` row, add a `metric` field to the stored alert (or to `observed`) in `src/lib/rag/monitor/language-drop.ts` and the alerts read path, then map it to the existing `rule.refusal_rate`, `rule.not_helpful_rate` and `rule.online_judge_mean` labels in the row. That is a payload change, so it needs its own plan.
- Pre-existing lint error, not touched here: `monitorCountItem` in `monitor.js` is unused (`@typescript-eslint/no-unused-vars`).

## Self-Check: PASSED

- `grep -c "rule.language_drop" scripts/config-ui/rag-panels/monitor.js` = 4; same for `rule.offline_online_gap`.
- `tests/ui/monitor-rule-labels.test.ts` exists; `language_drop` appears in it more than twice.
- Commits 4392b7e2 (Task 1) and dd79278f (Task 2) are on `exec/07-55`.
