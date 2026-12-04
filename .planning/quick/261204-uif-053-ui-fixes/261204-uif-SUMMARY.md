---
quick_id: 261204-uif
slug: 053-ui-fixes
branch: exec/quick-053-ui-fixes
base: origin/main + review/05.3-ui (05.3-UI-REVIEW.md only), fetched 2026-12-04
date: 2026-12-04
source: .planning/phases/05.3-evaluation-gates-and-online-monitoring/05.3-UI-REVIEW.md (3 MEDIUM, 6 LOW)
status: complete
migrations: []
key-files:
  modified:
    - scripts/config-ui/rag-panels/monitor.js
    - scripts/config-ui/rag-panels/gates-ui.js
    - scripts/config-ui/rag-panels/setting-check.js
    - scripts/config-ui/rag-panels/judge-calibration.js
    - scripts/config-ui/index.html
    - tests/ui/monitor-alert-entry.test.ts
    - tests/ui/setting-check-guard.test.ts
    - tests/ui/rag-attention-banner.test.ts
---

# Quick 261204-uif: Phase 5.3 Config UI review fixes

Config UI only. No app route, env variable, migration or server text changed. All server text still goes in through `textContent`.

## Findings

| # | Severity | Fix | Commit |
|---|----------|-----|--------|
| F1 | MEDIUM | `MonitorPanel.actionFailed`: 409, or a 404 whose body names a missing alert (`error: "Alert not found"` or `code: alert_not_found`, new helper `monitorAlertMissing`), reloads and says `error.alertGone`. Any other 404 goes through `gatesUiMapError` with `switchedOn: this.enabled()`: kind `off` → `renderOff()` (panel off state); kind `switchedOff` → `loadFailed()` (error.switchedOffApp, list hidden). | f611ca59 |
| F2 | MEDIUM | `#rag-attention-banner` is `role="status" aria-live="polite"` with `aria-labelledby="rag-attention-banner-title"`; the banner `h2` carries that id. | 9a046a45 |
| F3 | MEDIUM | Setting-check poll 404: `gate_off` when the saved `RAG_CONFIG_GATE` now reads off (guard's own `savedConfig()` + `settingCheckConfiguredMode`), else `check_expired`. New labels `reason.gate_off` and `reason.check_expired` in en/zh/it (gates-ui.js). Timeouts and failed polls keep `no_answer`. | 561c7ca8 |
| F4 | LOW | `mt-0.5` → `mt-1` on the three alert icons (gates-ui.js ×2, setting-check.js ×1). | 9a046a45, 561c7ca8 |
| F5 | LOW | Question sources description `mb-1` → `mb-2`; monitor `dd` `mb-1` → `mb-2`; monitor `summary` `py-1` → `py-2`. | 9a046a45, f611ca59 |
| F6 | LOW | Webhook secret toggle uses `<i class="bi bi-eye" aria-hidden="true">` with `data-reveal-icon` and `aria-pressed`, like the REDIS_URL toggle (the existing handler swaps to `bi-eye-slash`). | 9a046a45 |
| F7 | LOW | Banner now named by its heading (with F2). A `region` landmark is not added because the host is a status region; one role per element. | 9a046a45 |
| F8 | LOW | Verified: the only spinner in monitor/judge-calibration/question-sources/gates-ui/setting-check is `gatesUiSpinner` (`motion-reduce:hidden`). No change. | — |
| F9 | LOW | Judge "below floor" icons sit on a warning chip (`bg-warning text-warning-content rounded px-1`) so the glyph contrast follows the theme pair instead of `text-warning` on `bg-base-200`. | 75527717 |

## Tests (failed before the fix)

- `tests/ui/monitor-alert-entry.test.ts`: bare 404 with switch on → switchedOffApp, not alertGone; bare 404 after the switch went off → "Monitoring is off" (both failed on old code); 404 "Alert not found" → reload + alertGone (regression guard).
- `tests/ui/setting-check-guard.test.ts`: poll 404 → check expired text; poll 404 after gate off → gate off text (both failed on old code).
- `tests/ui/rag-attention-banner.test.ts`: skeleton role/aria-live/aria-labelledby, h2 id, no `mt-0.5` on the icon (both failed on old code).

## Gates run

- `npx vitest run` on every tests/ui file referencing the touched files: 67 files, 1702 tests passed.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- `node scripts/check-config.mjs`, `check-rag-boundary`, `check-language-literals`, `check-settings-classification`: ok.
- `node scripts/ci/check-frontend-design-summary.mjs .planning/phases/05.3-evaluation-gates-and-online-monitoring`: PASS.

## Design skills

| Skill | Role | Outcome |
|-------|------|---------|
| frontend-design | Not applied: fixes inside an approved contract (05.3-UI-SPEC.md), no new interface | n/a |
| Impeccable | Not run: fix list came from the 05.3 UI audit | n/a |
| web-design-guidelines | `references/command.md` applied to every touched file: icon-only button has `aria-label` + `aria-pressed`, decorative icons `aria-hidden`, async banner `aria-live="polite"`, curly quotes/ellipsis in new copy, no emoji | pass, no open findings |

## Deviations

- F3: the config server's `GET /api/config/rag-gate/check/:id` answers only `not_found`, so "gate off" is read from the Config UI's saved configuration at poll time, not from the response.

## Deferred

- None.
