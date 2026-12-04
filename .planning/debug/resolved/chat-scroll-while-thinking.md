---
status: resolved
trigger: "After sending a question, while the assistant shows the Thinking indicator (and the stop button), the conversation cannot be scrolled by touch (iPhone, Microsoft Edge for iOS). Scrolling works again once the answer streams. The chat already had earlier turns."
created: 2026-12-04
updated: 2026-12-04
---

## Symptoms
- expected: during Thinking and streaming the user can swipe the message list up or down; a user scroll wins over auto-follow.
- actual: during Thinking a touch swipe does not move the list (it snaps back to the bottom).
- error: none.
- timeline: reported 2026-12-04 by the owner on a real iPhone (Edge for iOS).
- repro: long chat, send a question, swipe the list while "Thinking" shows.

## Current Focus
- hypothesis: confirmed (see Resolution).
- next_action: owner check on device after deploy.

## Evidence
- timestamp: 2026-12-04. `src/app/page.tsx` ran, while `isStreaming || isChatLoading`, a 400 ms interval calling `container.scrollTo({ top: scrollHeight, behavior: 'smooth' })` unless `userBrokeFromAutoScroll`. Only an upward `wheel` set that flag; no touch, key or scroll handler did.
- timestamp: 2026-12-04. Playwright, pre-installed Chromium, `devices['iPhone 13']` (isMobile, hasTouch), local `next dev` (process-env placeholders, `NEXT_PUBLIC_AUTH_ENABLED=false`, Supabase host stubbed), `/api/chat` routed: 4 seeded answers, then a request held 10 s before any byte (Thinking). CDP `Input.dispatchTouchEvent` swipe of 300 px. Script: `chat-scroll-while-thinking-repro.cjs` (this folder).
  - before fix, Thinking: scrollTop 3556 → 3556 after the swipe; the scroll log shows the drag moving 3541→3421 and then `scrollTo({top:4220,behavior:'smooth'})` from the interval pulling it back to 3556 in mid-gesture.
  - before fix, idle control (same swipe after the response): 4372 → 4047/3930. Wheel during Thinking: 3556 → 3156 and stays.
  - after fix, Thinking: 3556 → 3271 and stays 3271 1.2 s later; wheel 3271 → 2871 stays; idle swipe 4372 → 4087 stays.
- timestamp: 2026-12-04. Other candidates checked and ruled out: element under the finger is the message text (touch-action auto, pointer-events auto, no overlay); `.chat-scroll` has `overscroll-behavior-y: contain` only; no body scroll lock or `touchmove` preventDefault in the chat path; the scroller is not remounted during Thinking (same element through the run); the scroll-to-bottom button only acts on click.

## Eliminated
- hypothesis: an invisible overlay or pointer-events layer covers the list. Evidence: elementFromPoint chain.
- hypothesis: touch-action / overscroll CSS blocks touch scrolling. Evidence: computed styles; the idle swipe scrolls.
- hypothesis: body scroll lock or a remounted scroller. Evidence: no lock in the path; the drag moves the same element before being pulled back.

## Resolution
- root_cause: the in-flight auto-follow loop broke free only on an upward wheel. A touch drag never stopped it, so every 400 ms a smooth `scrollTo(bottom)` cancelled the drag and returned the list to the bottom. During Thinking the list sits at the bottom with nothing new arriving, so every swipe is undone at once. During streaming the same loop runs; the stub delivers the answer in one chunk, so the streaming phase was not observed separately here (the owner reported it working; the fix covers both phases because the loop is the same).
- fix: the loop moved to `src/lib/hooks/use-chat-auto-follow.ts` (`attachChatAutoFollow`, `useChatAutoFollow`, `finishAutoFollow`). A touchmove, an upward wheel or ArrowUp/PageUp/Home stops following; no programmatic scroll runs while a finger is on the list; following resumes when the user brings the list back to the bottom (scroll or touchend at the bottom, or the scroll-to-bottom button as before). State is read lazily, because `handleNewChat` swaps the state object. The end-of-response final scroll in `page.tsx` runs only when the list was still following, so a user who scrolled up keeps their place. The follow scroll uses `behavior: 'auto'` under `prefers-reduced-motion`.
- verification: `tests/ui/chat-auto-follow.test.ts` (RED on the extracted old logic in c445da52: 3 failures on assertions; 8 pass after the fix). Playwright repro above, before/after.
- files_changed: src/lib/hooks/use-chat-auto-follow.ts (new), src/app/page.tsx, tests/ui/chat-auto-follow.test.ts (new).

## Simulated, not observed
Chromium with touch emulation is not iOS WebKit or Edge for iOS (which uses WebKit). Simulated: the touch input (CDP touch events), the device metrics and the cancellation of a touch scroll by a programmatic smooth scroll. Chromium reproduced the owner's symptom exactly and the fix removes the cause (no programmatic scroll while a finger is down, and none after a drag), so it holds whether or not WebKit's momentum handling differs. Not exercised: iOS momentum scrolling after lifting the finger, and real token-by-token streaming.

## Owner check after deploy (1 minute, iPhone)
1. Open a chat with several earlier turns, send a question.
2. While "Thinking" shows, swipe the list up: it must move and stay where you leave it.
3. Let the answer stream: the list must not jump back down while you are reading higher up, and must not jump at the end.
4. Swipe back to the bottom (or tap the down-arrow button): new text follows the bottom again.
5. Send another question without scrolling: the answer is followed to the bottom as before.
