---
quick_id: 261207-eyf
status: complete
branch: exec/quick-ui-italian
base: 789f50a24
date: 2026-12-07
---
# Quick 261207-eyf: Italian UI, usable as the medical site's default

Owner decision 2026-12-07 (orchestrator session): "add an Italian UI and default the medical site to Italian; do it together with the finance site's Italian". Planned and executed inline by the executor (Opus) under standing authority; no planner/executor subagents (one translation file plus wiring).

## What changed
- `src/translations/it.ts`: every key of `en.ts` (234 + 17 new sign-in keys), formal Italian (Lei form), placeholders identical (`{count}`, `{providerName}`, `{selected}`, `{total}`, `{workspace}`, `{phoneNumber}`, `{time}`). Typography per web-design-guidelines: `…` instead of `...`, curly quotes in the example sentences.
- `src/translations/index.ts`: `it` registered, `languageNames.it = 'Italiano'`; `Language` is now `keyof typeof translations` and `supportedLanguages` is derived from the map (no hard-coded code union, so `check-language-literals` stays green with the zh/en/it registry).
- `src/translations/resolve.ts`: `isLanguage`, `resolveInitialLanguage(stored, NEXT_PUBLIC_DEFAULT_LANGUAGE)` (stored choice wins, then the deployment default, then en). `language-provider.tsx` uses it (replaces the 18-way `stored === …` chain).
- Pickers: settings General tab `Italiano (Italian)`; Config UI default-language select `<option value="it">Italiano</option>`. Shipped default stays `en` (init-env, env.ts unchanged; test asserts it).
- `/auth` page: all visible strings moved to `auth*` keys (en + it) and read through `useLanguage()` so the default language reaches the sign-in page; error box gets `role="alert"`.
- `title-generator.ts`: `it: 'Italian'` (required by `Record<Language, string>`). `api/config/system-prompts/[lang]` validates with `isLanguage` instead of a hard-coded 12-code list (decision under standing authority: an `it`, `yo`, … request now returns the en templates by the manager's existing fallback instead of 400; owner may overturn).
- `answer-quality.ts`, `source-links.ts`, `scope-tag-labels.ts`, `replaces-labels.ts` already carried `it` blocks at the base; untouched.

## Product name (reconcile with exec/quick-brand-proof)
At the base, en.ts uses `${getAppName()}` for the disclaimers but a literal "myRAG" in `whatsAppStatusDescription` and `whatsAppWorkingMessage` (left as they are on this branch: brand-proof owns them), and `/auth` had literal "myRAG". it.ts writes no "myRAG": it uses `${getAppName()}` in the two WhatsApp strings. The sign-in subtitle keys (`authSignInSubtitle`, `authSignUpSubtitle`) hold only the lead text ("Sign in to continue to" / "Acceda per continuare su"); `/auth` renders `{t(...)}{' '}<span translate="no" className="whitespace-nowrap">{getAppName()}</span>`, the same markup the brand commit already on medical-site-release and finance-site-release uses, so the train builder should see at most a trivial conflict in that line and the import block of `src/app/auth/page.tsx`: keep the `t(...)` lead plus brand-proof's span and both imports.

## Tests and gates (exec/quick-ui-italian)
- RED first: `tests/translations/it-locale.test.ts` committed failing (80bc0704), GREEN after the change. 8/8 in `tests/translations/`.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: ok.
- `check-config` ok (304), `check-settings-classification` ok, `check-language-literals` ok (1767 files), `check-rag-boundary` ok, `check-zod-isolation` ok.
- Tests of touched files and importers (97 files, 1866 passed): only failure is `tests/rag/v2/python-core-seam.test.ts` (uv cannot download pygments/pydantic-core wheels in this container; network, unrelated).
- UI: web-design-guidelines on `src/app/auth/page.tsx` and `GeneralTab.tsx` (changed lines): fixed ellipses/quotes in it.ts and added `role="alert"`; pre-existing, left alone: email placeholder without `…`, `focus:` rings instead of `focus-visible:`, `<html lang>` fixed to the server value. Playwright 390×844, deviceScaleFactor 1, `NEXT_PUBLIC_DEFAULT_LANGUAGE=it`, fresh browser (no stored language): `screens/auth-390.png`, `screens/auth-signup-390.png`, `screens/home-390.png` (composer). Italian renders on first visit, no horizontal overflow, buttons fit. Strings outside en.ts stay English (e.g. the "Open toolbar" aria label, model names).

## Site branches
- `fix/ui-italian-medical`: based on the current `origin/medical-site-release` tip 1b1333d8 (a6d49ca5c is an ancestor; the release branch had moved 4 commits, incl. the brand commit). Commits 187419d7 (test), 9df0f8d9 (change). /auth conflict with the brand commit resolved as above. Gates: tsc 0; 53 test files / 977 tests (translations, brand, UI, routes, WhatsApp importers) pass; check-language-literals ok.
- `fix/ui-italian-finance`: based on `origin/finance-site-release` tip 90de6d37 (022b1a6f7 is an ancestor; moved 1 commit, the brand commit). Commits 3a0fe516 (test), 690363dd (change), applied cleanly. Gates: tsc 0; 7 files / 109 tests pass; check-language-literals ok.
- The *-site-release branches were not pushed.

## Owner items
1. Set `NEXT_PUBLIC_DEFAULT_LANGUAGE=it` on the Vercel project **rag-med** (medical site), all environments that should default to Italian, then redeploy (NEXT_PUBLIC_ is inlined at build time). Same for the finance project if it should default to Italian. Not done here (no Vercel/env writes).
2. A native Italian speaker should review `src/translations/it.ts` (and the `it` blocks of answer-quality/source-links, which use the informal "tu" form while it.ts uses "Lei") before or soon after go-live.
3. Users who already chose a language keep it (localStorage `selectedLanguage`); the default applies to new browsers only.
