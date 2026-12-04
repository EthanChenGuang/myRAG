---
quick_id: 261203-uk9
slug: citation-chip-layout
status: complete
branch: quick/citation-chip-layout
code_commit: cdc3f232
---
# Quick 261203-uk9: citation chips inline again on touch devices

## Root cause
`src/app/globals.css` gives every `button` `min-height: 44px; min-width: 44px` under `@media (pointer: coarse)`
(two copies, ~L497 and ~L3470). `CitationChip` is a `<button>` with `h-4 min-w-4` and no `min-h-*`, so on a phone
(and only there; desktop has a fine pointer) each chip became a 16x44 pill. Inside `<sup class="align-super">`
that inflated the line box: blank line above the chips, period pushed out. Separate inline-flex chips could also
break between each other, leaving an orphan "6" at the start of the next line.
Measured in the harness at 390px: chip height 44 to 16, paragraph 176px to 144px (n=3), desktop line box 76 to 72px
(the old `align-super` grew it by 4px there too).

## Changes (`cdc3f232`)
- `src/components/ui/citation-chip.tsx`: `min-h-0 leading-none` on the button; `<sup>` now `ml-0.5` only (Tailwind
  preflight's `sup` = relative top, line-height 0, so no layout shift). Hit area `after:-inset-y-1 after:-inset-x-px`:
  24px tall, and horizontally no overlap with the next chip (the old `-inset-2` let chip n+1 take taps on chip n's right half).
  Width 18px relies on the WCAG 2.5.8 inline exception. New `groupCitationChips(children)` wraps each run of adjacent
  `#cite-` links in `<span class="whitespace-nowrap">`.
- `src/components/ui/chat-message.tsx`: `p` and `li` renderers call `groupCitationChips` only when `markerCitations`
  is set (citation-aware messages); off means no change to the markup.
- `tests/ui/citation-chat-message.test.ts`: group/no-wrap/period-adjacency/min-h-0 test.

## Verification
- `npx tsc --noEmit -p tsconfig.json` clean (after `next typegen`); eslint clean on touched files; `vitest run tests/ui` 128 files / 2602 tests pass.
- Playwright (iPhone 13 emulation, coarse pointer; desktop 1280): harness CSS compiled from the real `globals.css` + `tailwind.config.ts`.
  Before/after rows use class strings extracted from `origin/main` vs this branch; the "real component" shots use
  `ChatMessage` server-rendered with the test mocks (1, 3, 6 chips; dark and light).
- Click: esbuild bundle of the real `CitationChip` with stubbed providers on iPhone emulation: a tap calls `setSources` and
  `trackedSetIsSourcesOpen(true, 'CitationChip_USER_CLICK')`; a tap 3px above the chip also hits; aria-label "Mostra la fonte 1";
  keyboard Tab reaches the chip with a visible ring (desktop shot, last row).
- Design pass (web-design-guidelines / impeccable, by hand on the touched files): focus-visible ring kept, aria-label localized,
  `touch-manipulation`, `transition-colors` only with `motion-reduce:transition-none`, tabular-nums; colors unchanged (contrast as before).
  Not run: live app with Supabase (no DB/env in this $0 task).

## Screenshots (`screens/`)
- `before-vs-after-harness-iphone-dark.png`, `before-vs-after-harness-iphone-light.png`: top row before (1/3/6 chips), bottom row after.
- `after-real-component-iphone.png`: real ChatMessage markup, dark (top) and light (bottom), 1/3/6 chips.
- `after-real-component-desktop.png`: dark 1/6, light 1/6, keyboard focus on chip 1.

## Handoff
Branch pushed, no PR. Optional follow-up: the global coarse-pointer `button` rule also affects any other inline button in
prose (e.g. source-link inline buttons, if any); not touched here.
