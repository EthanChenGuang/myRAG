---
status: resolved
slug: composer-mobile-keyboard
branch: fix/medical-composer-mobile
key-files:
  modified:
    - src/lib/chat-composer-state.ts
    - src/components/ui/chat-input.tsx
    - src/lib/hooks/use-chat-viewport.ts
  created:
    - tests/ui/composer-enter-touch.test.ts
    - tests/ui/chat-viewport-android-keyboard.test.ts
    - .planning/debug/composer-mobile-keyboard/gap-repro.cjs
---

# Phone composer: Enter sends, and an empty band sits between the composer and the keyboard

## 1. Enter sends on a phone
- Cause: `handleKeyDown` sent on every Enter without Shift; a soft keyboard has no Shift+Enter.
- Fix: `getComposerEnterAction` (pure) and `detectTouchKeyboard` / `isTouchKeyboardDevice` in
  `chat-composer-state.ts`. Touch keyboard (coarse primary pointer and no fine pointer, or a phone/tablet user agent
  with a coarse pointer): Enter is a newline, the send button sends, `enterKeyHint="enter"`. Desktop: Enter sends,
  Shift+Enter newline, Enter while streaming does nothing, `enterKeyHint="send"`. The IME guard still returns first.

## 2. Gap between the composer and the keyboard
- Root cause: `useChatViewport` counted the keyboard as open only when it shrank the *visual* viewport by 80px or
  more beyond the layout viewport. Android Chrome runs with `interactive-widget=resizes-content` (layout.tsx), so the
  keyboard shrinks the layout viewport and the visual one together: inset 0, `data-chat-keyboard="closed"`, and the
  dock kept its closed-keyboard padding `max(8px, env(safe-area-inset-bottom))`. Edge-to-edge Chrome
  (`viewport-fit=cover`) reports the gesture/nav bar as the bottom safe area, so that bar's height stayed as an empty
  band above the keyboard. Same rule on iOS: when Safari pans the visual viewport over most of the keyboard, the
  remainder (< 80px) was dropped to 0 and the 34px home-indicator padding came back, so the card slid partly under
  the keyboard.
- Fix: `resolveKeyboardState`: open when the visual viewport shrank by 80px+, or, with a field focused, the layout
  viewport shrank by 80px+ against the tallest height seen at this width. While open the inset is the exact
  un-panned keyboard part (no threshold) and the dock uses `8px + --chat-kb-chrome` (existing CSS, unchanged).

## Measured (Playwright, local next dev, placeholder env, keyboard = 45% of the screen)
| Case | Before | After |
| --- | --- | --- |
| Pixel 7, resizes-content, 48px bottom safe area | 48px gap | 8px |
| iPhone 13, visual viewport stubbed, no pan | 8px | 8px |
| iPhone 13, Safari pan 220 of 299px | -45px (card under keyboard) | 8px |
| Enter on phone profiles | sent | newline, no POST |
| Desktop 1280x800: Shift+Enter / Enter | newline / send | newline / send |

8px is the dock's designed padding. Script: `gap-repro.cjs` (this folder).

## Simulated only
No device. Android keyboard = window resize (resizes-content); safe area via CDP
`Emulation.setSafeAreaInsetsOverride`; iOS = stubbed `visualViewport`. Whether Android Chrome keeps the nav-bar inset
with the keyboard up varies by version; the fix no longer depends on it. The per-browser iOS clearances
(Edge 40px, Firefox 64px, `keyboardChromeClearance`) are unchanged and still unmeasured on a device: on Edge for iOS
up to ~38px of band above the URL strip can remain by design.

## Design skills
- frontend-design: n/a (no new interface; behaviour and spacing fix).
- Impeccable: n/a (no visual change beyond removing the band; the dock keeps its 8px padding token).
- web-design-guidelines: pass on chat-input.tsx (textarea `enterKeyHint` matches the Enter behaviour per device) and
  use-chat-viewport.ts (layout reads in rAF, read then write per apply, safe area kept while the keyboard is closed).
