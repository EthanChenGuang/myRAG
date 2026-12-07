---
status: fixed
trigger: "verify-prod signed-in run 2026-12-07 (myrag.laoxiang.app, release 05ab1f7c): the phone chat list shows the raw key 'oneMinuteAgo' under a chat updated a minute ago"
created: 2026-12-07
updated: 2026-12-07
branch: fix/verify-prod-one-minute-ago
---

# Debug: chat list shows the raw translation key "oneMinuteAgo"

## Symptom
Pixel 7 profile, sidebar drawer: the relative time under a chat updated one minute earlier reads `oneMinuteAgo`.

## Reproduction
`tests/i18n/relative-time-keys.test.ts`: RED on 05ab1f7c, 19 of 19 failing (every language lacks `oneMinuteAgo`; `sw` lacks all seven
relative-time keys), and `getRelativeTimeCached` returns the key for a date 61 s old.

## Root cause
`src/lib/utils/date-grouping.ts` calls `t('oneMinuteAgo')` for a one-minute difference, but no translation file defines the key, so
`t` returns the key itself. `sw.ts` also never had the relative-time block.

## Fix
Add `oneMinuteAgo` to all 18 translation files (next to `justNow`) and the seven relative-time keys to `sw.ts`. No code change.

## Gates
vitest tests/i18n + tests/translations 21 passed; tsc 0 errors; typecheck:new ok; check-language-literals ok.

## Main
origin/main has no `oneMinuteAgo` in any translation file: same defect.
