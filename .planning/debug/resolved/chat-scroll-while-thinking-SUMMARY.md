---
slug: chat-scroll-while-thinking
status: resolved
key-files:
  created:
    - src/lib/hooks/use-chat-auto-follow.ts
    - tests/ui/chat-auto-follow.test.ts
  modified:
    - src/app/page.tsx
---

# Chat list cannot be scrolled by touch during Thinking (fix/chat-scroll-while-thinking)

Root cause: the in-flight auto-follow interval (400 ms smooth `scrollTo(bottom)`) only broke free on an
upward wheel, so a touch drag was pulled back mid-gesture. Fix: touch, wheel and scroll-up keys stop
following, nothing scrolls programmatically while a finger is down, following resumes at the bottom, and
the end-of-response scroll skips a user who scrolled away. Details: `chat-scroll-while-thinking.md`.

Commits: c445da52 (refactor + RED test), aa010d8e (fix).

Not touched: `src/lib/hooks/use-chat-viewport.ts`, `src/app/chat-shell.css` (keyboard clearance work on
fix/ios-composer-keyboard-gap).

## Gates
- `npm ci --ignore-scripts`: pass
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors
- `npm run typecheck:new`: pass
- `npx vitest run tests/ui`: 135 files, 2746 tests pass (includes the new test and every test importing page.tsx or the hook)
- `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification`: pass
- `check-frontend-design-summary .planning/debug/resolved`: pass
- ESLint on the new files: 0 problems
- Playwright repro (Chromium, iPhone 13 emulation): before 0 px, after 285 px kept

## Design skills
| Skill | Outcome |
|---|---|
| frontend-design | n/a (behaviour fix, no new interface or visual change) |
| Impeccable | n/a (no visual change) |
| web-design-guidelines | pass; all findings resolved (follow scroll now honours prefers-reduced-motion; passive touch/wheel/scroll listeners; no layout reads in render) |

## Deferred
- `handleWheel`-style break-free on the scroller's keydown only fires while the scroller has focus; page-level keyboard scrolling is unchanged.
- page.tsx still has a separate 100 ms `scrollToBottom()` right after send (intended: jump to the new question).
