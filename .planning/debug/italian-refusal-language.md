---
status: resolved
slug: italian-refusal-language
branch: fix/italian-refusal-language
base: origin/main b7742282
source: .planning/quick/261204-svr-stale-verify/RECONCILE.md (05.2 owner decision on `isSpanishText`)
---

# Italian questions got the Spanish (or English) strict refusal

## Symptom
With `RAG_REGISTRY_TEXTS` off, or on with the languages unset (legacy text source), an Italian question on an English UI got the
Spanish "Información no disponible" refusal, or the English one. The chat route picked the legacy language with `isSpanishText`
(route.ts :828, :1611): any hit of a Spanish word list (`la`, `una`, `con`, `un`, ...) on an English UI meant `es`, and Italian
shares those words. `noKnowledgeBaseResponse` also had only English and Spanish, so even an Italian UI got the English refusal.
Affects the web chat and WhatsApp (both through `/api/chat`); the Italian sites hit it directly.

## Reproduction (RED, cc3d7e89)
`tests/rag/generation/registry-texts-route.test.ts`: four new cases failed on assertions on the old code:
- Italian question, English UI → expected the Italian registry `notices.no_information`, got English.
- Italian question, Italian UI → got English.
- Italian question sharing `la`/`con`/`una` with the Spanish list, English UI → got Spanish.
- Knowledge-base unavailable, Italian question, English UI → got English (`knowledgeBaseUnavailableMessage('it')` exists).

## Root cause
A hand-written Spanish word list decided the language of every Latin-script question on an English UI; the language registry
(`config/rag/language-packs.json`, detection stopwords) was never consulted on the legacy path, and the legacy refusal table had no
Italian entry.

## Fix (orchestrator decision: fix detection, do not require languages to be configured)
- `legacyRefusalLanguage(question, uiLanguage)` in `src/lib/rag/generation/messages.ts` (exported from `@/lib/rag`) replaces
  `isSpanishText` in the chat route:
  - a non-English UI language is kept (unchanged);
  - `¿`/`¡` → `es` (unchanged);
  - the registry detector (`detectLanguageWithConfidence`) names a stopword language other than English, confidently, and that
    language's detection-stopword hits exceed the Spanish word-list hits → that language;
  - otherwise today's rule: any Spanish word → `es`, else `en`. Ties go to Spanish, so Spanish keeps Spanish.
- `noKnowledgeBaseResponse(Language)`: `en` and `es` keep their constants byte for byte; a Latin-script registry language other
  than English (today `it`) renders its registry `notices.no_information`; `zh` and unknown codes stay English (unchanged).
- No new language-code literal; the Spanish list moved verbatim from the route. `src/lib/rag/lang/detect.ts` is untouched (it is
  an input hash of `eval/config/language-confidence-calibration.json`; changing it fails `lang-confidence.test.ts`).
- Registry text source (`textsSource: 'registry'`) is unchanged: `registryLanguage(turn)` still wins in every helper.

## Behaviour change
- Italian questions on an English UI with detectable Italian stopwords: Italian refusal, Italian unavailable message, Italian
  identifier suggestion and empty-reply notice (all already present for `it`).
- Italian UI: Italian refusal (was English).
- English, Chinese, Spanish: unchanged. Embed is unaffected (no strict refusal; unavailable text from Accept-Language only).
- `tests/fixtures/characterization/chat.json` regenerated (`UPDATE_CHARACTERIZATION=1`): 48 refused entries, all `it-*` or
  `xl-it-*` questions, change from the Spanish (16) or English (32) refusal to the Italian one; nothing else changed.

## Known limits
Italian questions without any detection stopword ("ciao", "Quanto pesa?", "I coristi firmano spesso?") still get English, as
before; "Con quale modalità vengono spediti i pacchi molto pesanti?" ties 1–1 with the Spanish list and keeps Spanish. Configuring
`RAG_SUPPORTED_LANGUAGES` with `RAG_REGISTRY_TEXTS=true` remains the complete answer-language path.

## Gates
- `npm ci --ignore-scripts` ok; `npx next typegen && npx tsc --noEmit -p tsconfig.json` 0 errors; `npm run typecheck:new` ok.
- vitest: 80 files (every test importing `generation/messages`, `lang/detect` or `api/chat/route`, the characterize-chat,
  -chat-overview, -embed, -defaults fixtures, `tests/rag/lang`, the new `legacy-refusal-language.test.ts`): 1441 passed, 5 skipped.
- `check-language-literals`, `check-rag-boundary`, `check-config`, `check-settings-classification`: ok.
