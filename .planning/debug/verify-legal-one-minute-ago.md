# Debug: phone sidebar shows the raw key "oneMinuteAgo" (verify-legal-one-minute-ago)

status: investigating
found by: live signed-in verification of rag-leg (release 1bd26d6c), Pixel 7 and iPhone 15 profiles

## Symptom
Under a chat saved one minute ago, the phone drawer shows `oneMinuteAgo` instead of a relative time.

## Root cause
`src/lib/utils/date-grouping.ts` asks for `t('oneMinuteAgo')`; no translation file defines it (0 of 18 languages;
`oneHourAgo`, `oneDayAgo`, `oneWeekAgo` exist in all). `t` falls back to the key. Same on main.

## Fix
Add `oneMinuteAgo` to every language file, next to `justNow` / `minutesAgo`.

## Test
RED: `tests/ui/relative-time-one-minute.test.ts` (18 failed).
