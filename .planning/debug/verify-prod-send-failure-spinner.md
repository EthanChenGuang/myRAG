---
status: fixed
trigger: "verify-prod signed-in run 2026-12-07 (myrag.laoxiang.app, release 05ab1f7c): after a dropped /api/chat the 'Searching the knowledge base…' placeholder stays on screen and the user is told nothing"
created: 2026-12-07
updated: 2026-12-07
branch: fix/verify-prod-send-failure-spinner
---

# Debug: a failed chat send leaves "Searching the knowledge base…" on screen and shows no error

## Symptom
Live site, desktop, iPhone 15 and Pixel 7 profiles: when the POST /api/chat fails (network drop, simulated by aborting the request
in the browser), "Searching the knowledge base…" stays for 30 s and more, no error appears, Send is enabled again, and after a reload
the question is gone. Same path for an HTTP error status (the page throws `Error(statusText)`).

## Reproduction
- Live: `prod-signed-in.cjs network-failure-recovers` FAIL on all three devices (placeholder visible 10 s later, error text 0).
- Unit: `tests/chat/submit-failure.test.ts`, RED on 05ab1f7c (module missing; the page catch block cleaned up on AbortError only).
- Browser, local stub build of the fix (`launch.sh`, `/api/chat` aborted or answered 500, desktop and Pixel 7): 4 of 4 PASS
  (placeholder gone, toast "Your message could not be sent…" shown at 1.5 s, the question kept).

## Root cause
`handleSubmit` in `src/app/page.tsx` adds a `thinking` placeholder message (rendered as the searching status). Its catch block removed
the `thinking`/`streaming` placeholders only when `error.name === 'AbortError'`; a `TypeError: Failed to fetch` or the
`Error(statusText)` thrown for a non-OK response only logged to the console.

## Fix
`src/lib/chat/submit-failure.ts` (`isAbortError`, `messagesAfterFailedSubmit`). The catch block now removes the placeholders on every
failure and, unless the user pressed Stop, shows a destructive toast with `t('chatSendFailed')` (en and zh added; other languages fall
back to English through `t`).

## Gates
tsc 0 errors (after next typegen); typecheck:new ok; check-rag-boundary and check-language-literals ok;
vitest tests/chat + tests/i18n + tests/translations 132 passed; browser check above 4/4.

## Main
origin/main has the same catch block (page.tsx ~2536): same defect.

## Note
The toast closes after Radix's default 5 s; checks must read it early.
