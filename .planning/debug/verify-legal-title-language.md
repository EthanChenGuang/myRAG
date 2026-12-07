# Debug: Italian chats get titles in Lithuanian (verify-legal-title-language)

status: investigating
found by: live signed-in verification of rag-leg (release 1bd26d6c), desktop

## Symptom
An Italian question produced a sidebar title in Lithuanian.

## Root cause
`generateSmartTitle` tells the model "The conversation is in <detected language>. You MUST generate the title in
<it>". `detectLanguage` in `src/lib/title-generator.ts` scores 12 languages by word lists and has no Italian, so an
Italian question scores on overlapping words of other lists (Lithuanian "per", Spanish/French articles) and the title
is forced into that language. Same on main.

## Fix
Add Italian to the detector and the language names; titles for Italian conversations are asked in Italian.

## Test
RED: `tests/ui/title-language-italian.test.ts` (3 failed: fr, es, ... instead of it). `detectLanguage` is exported for
the test.
