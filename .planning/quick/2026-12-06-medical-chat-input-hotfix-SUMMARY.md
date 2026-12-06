# Quick: medical site chat-input hotfix

Branch `fix/medical-chat-input`, based on `medical-site-release` at 036062be (train 69). Contains only the composer fixes from main. No DB, migration or other feature changes. Not merged into medical-site-release and not deployed.

## Commits taken (cherry-pick -x, in order)

| main | what |
| --- | --- |
| 1a8fbcce, 803c0c4e | send no longer locks on answer text or finished media (RED test + fix) |
| 2eea1216, a402090a | IME Enter/Escape ignored while composing (RED test + fix). The fix commit also adds the same one-line guard to the sidebar rename, workspace name, org switcher, URL scraper and embed widget inputs; it is taken whole because `tests/ui/ime-enter.test.ts` asserts all of them |
| 2fa4bd9c, f952178c | a different message sent within 2 s is no longer dropped (RED test + fix) |
| fb9932a2, 28bf67cb | paste lands at the caret; long pastes stay visible |
| 2df31ca0 | composer textarea accessible name |
| d9ab106b (part) | ported by hand: only the chat-input.tsx hunk (long-input logs quiet). The model-selector, header and a11y-batch test parts were left out |

Conflicts were import lines in chat-input.tsx and adjacent new exports in `src/lib/chat-composer-state.ts`; both sides kept.

## Gates

- `npm ci --ignore-scripts`: exit 0
- `npx tsc --noEmit -p tsconfig.json`: exit 0, 0 errors
- `npm run typecheck:new`: exit 0
- vitest, every test referencing chat-input / chat-composer-state / ime-composition: 10 files, 61 tests passed
