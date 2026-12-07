# Debug: Italian chats get titles in Lithuanian (verify-legal-title-language)

status: resolved (branch fix/verify-legal-title-language, not deployed)
found by: live signed-in verification of rag-leg (release 1bd26d6c), desktop

## Symptom
An Italian question produced a sidebar title in Lithuanian.

## Root cause
`generateSmartTitle` tells the model "The conversation is in <detected language>. You MUST generate the title in
<it>". `detectLanguage` in `src/lib/title-generator.ts` scores 12 languages by word lists and has no Italian, so an
Italian question scores on overlapping words of other lists (Lithuanian "per", Spanish/French articles) and the title
is forced into that language. Same on main.

## Fix
`TitleLanguage = Language | 'it'` inside the title generator; Italian word list in the detector, `Italian` in the
language names, Italian formatted like the other Romance languages. The UI language list is unchanged.

## Test
RED: `tests/ui/title-language-italian.test.ts` (3 failed: fr, es, ... instead of it). `detectLanguage` is exported for
the test. GREEN 4/4 (Italian x3, English/Spanish/Lithuanian unchanged); title-generator tests 130/130.
Gates: full `tsc --noEmit` 0 errors, `typecheck:new` clean, CI check scripts exit 0 (language literals ok).
main: same defect.
