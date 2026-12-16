---
quick_id: 261207-eyf
type: quick
mode: quick
branch: exec/quick-ui-italian
base: 789f50a24
---
# Quick 261207-eyf: Italian UI and an Italian default for the medical site

Owner decision 2026-12-07 (orchestrator session). Planned inline by the executor under standing authority (no planner subagent: one-file translation plus wiring).

## Task 1: tests first
- `tests/translations/it-locale.test.ts`: every en key exists in it with the same type, same `{placeholder}` set and the same nested keys; it.ts holds no literal product name; `it` is in the supported list and picker names; `resolveInitialLanguage` honours `NEXT_PUBLIC_DEFAULT_LANGUAGE=it`, a stored choice wins, unknown values fall back to en; Config UI default-language select and settings picker offer `it`; init-env default stays `en`.
## Task 2: implementation
- `src/translations/it.ts` (Lei form), registered in `index.ts`; `Language` derived from the translations map (no hard-coded union, keeps check-language-literals green); `isLanguage`, `supportedLanguages`, `resolveInitialLanguage` in `src/translations/resolve.ts`.
- Language provider uses `resolveInitialLanguage`; settings picker and Config UI select gain Italiano; title-generator language name; system-prompts route validator uses `isLanguage`.
- /auth page strings move to translation keys (en + it) so the default language reaches the sign-in page.
## Task 3: gates, screenshots (390px), site branches fix/ui-italian-medical and fix/ui-italian-finance (cherry-pick only).
