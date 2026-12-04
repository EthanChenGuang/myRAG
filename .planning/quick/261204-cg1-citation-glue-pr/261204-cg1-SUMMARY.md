---
quick_id: 261204-cg1
slug: citation-glue-pr
status: complete
branch: fix/citation-glue
base: 20c6b1f8 (origin/main)
key-files:
  modified:
    - src/components/ui/chat-message.tsx
    - src/components/ui/markdown.tsx
    - src/lib/chat/citation-glue.ts
    - tests/ui/citation-glue.test.ts
---
# Quick 261204-cg1: citation glue as its own PR

Git-only task: the citation glue fix from `claude/kind-turing-93ajay` (dd9afa58) split off the iOS send-button merge.

## Commits (cherry-picked onto origin/main 20c6b1f8, in order)
- 9762f747 -> `fix(chat): keep citation chips on the line of the word they cite`
- dd9afa58 -> `fix(chat): glue the whole citation chip group to its word and full stop`

Not taken: the merges 5cb3a1c1 and b823b247 and the iOS commits 8a10501f, 35097869, 463e802f (fix/ios-send-button, PR #179).
The resulting file contents equal those at dd9afa58 (`git diff dd9afa58 HEAD` on the four files is empty). No iOS file
(use-chat-viewport.ts, chat-input.tsx, chat-shell.css, chat-send-tap / chat-viewport-chrome tests) is in the diff.

## Behaviour
`rehypeCitationGlue` runs only when the message is citation-aware (`markerCitations`); it wraps the cited word, the
whole run of `#cite-` chips and trailing punctuation in a `whitespace-nowrap` span so the chips never wrap to a new
line alone. Messages without marker citations get no plugin, so their markup is unchanged.

## Gates
- `npm ci --ignore-scripts`: pass
- `npx vitest run tests/ui`: 129 files / 2611 tests pass
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors
- `npm run typecheck:new`: no errors
- `node scripts/ci/check-frontend-design-summary.mjs .planning/quick/261204-cg1-citation-glue-pr`: see below

## Design skills
| Skill | Outcome |
| --- | --- |
| frontend-design | n/a (no new interface; layout fix of existing chips) |
| Impeccable | n/a (no visual change beyond keeping chips on the line) |
| web-design-guidelines | pass: touched files reviewed by hand; no new interactive element, chip focus ring and aria-labels unchanged, no new colours or motion |

## Deferred
None.
