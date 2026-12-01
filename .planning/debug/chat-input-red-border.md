---
status: awaiting_human_verify
trigger: "After signing in (Google OAuth, multi-tenant, NEXT_PUBLIC_AUTH_ENABLED=true) the owner lands on the home page and the chat input card ('Ask anything', model picker, mic) shows a red border / red rectangle around its wrapper. It disappears after clicking anywhere. Medical site, deployment bf3eae95, Edge/Chromium desktop."
created: 2026-11-29T17:00:00Z
updated: 2026-11-29T17:25:00Z
---

## Current Focus

hypothesis: confirmed. The desktop mount autofocus (src/components/ui/chat-input.tsx, autofocus effect, focus() at line 531 on origin/main) focuses the textarea 100 ms after mount; the card then matches `:focus-within` and src/app/chat-shell.css:425-427 paints `border-color: var(--chat-focus)` (rgba(255,122,51,0.6) dark / rgba(242,97,26,0.55) light), the orange-red edge. A click elsewhere blurs the textarea and the hairline returns.
test: tests/ui/chat-composer-autofocus-ring.test.ts (RED 2/3 before the fix, GREEN 3/3 after); Playwright computed-style checks in .planning/debug/chat-input-red-border/
expecting: confirmed
next_action: owner verifies on the medical site after the next deploy

## Symptoms

expected: no red border on first load after sign-in
actual: orange-red border around the composer card until the first click
errors: none
timeline: production, desktop Chromium/Edge (any desktop UA: the autofocus is skipped on mobile/tablet UAs)
reproduction: load / on a desktop browser, no click

## Evidence

- Playwright (Chromium 1440x900, local dev, auth off via env only), before the fix, first paint: activeElement TEXTAREA[Ask anything], form :focus-within true, border 1px solid rgba(255,122,51,0.6). After a click on the page: activeElement BODY, border rgba(255,236,220,0.1) (hairline).
- Not an error state: the only red/error classes near the card are docProcessingError (attachment chip) and the recording mic button; neither applied. No aria-invalid, no :invalid, no drag highlight. outline is `none` on the form; box-shadow is the neutral card shadow. The colour is the brand focus token, which reads as red on the dark canvas.
- Not auth-specific: auth rehydration only remounts the home page, which re-runs the mount autofocus; reproduced with auth disabled.
- After the fix: first paint border is the hairline, focus is still in the textarea (typing works immediately); after one key press the attribute clears and the border is rgba(255,122,51,0.6) again.

## Eliminated

- hypothesis: :invalid / aria-invalid / validation state — no such attributes on the textarea or form.
- hypothesis: drag-and-drop highlight — no drag state classes on the card at load.
- hypothesis: travelling comet border — stroke is --chat-comet-rgb (slate/blue), not red; it only dims under :focus-within.
- hypothesis: focus-visible outline — the textarea outline is none (globals.css and the component style block); the edge is the card border.

## Resolution

root_cause: Mount autofocus of the composer textarea on desktop (src/components/ui/chat-input.tsx autofocus effect) + `form.chat-composer-card:focus-within { border-color: var(--chat-focus) }` (src/app/chat-shell.css:425) paints the focus border before any user interaction.
fix: Keep the autofocus (typing still works at once) but mark the card `data-autofocused` when the focus came from the mount effect; a capture-phase pointerdown/keydown listener clears the mark on the first user input. CSS `form.chat-composer-card[data-autofocused]:focus-within { border-color: var(--chat-hairline) }` keeps the resting border until then. Any key press (including Tab) or click restores the normal focus border, so keyboard users still get a visible indicator.
verification: tests/ui/chat-composer-autofocus-ring.test.ts 3/3; tests/ui 119 files / 2525 tests pass; tsc --noEmit 0 errors; typecheck:new clean; Playwright before/after screenshots in .planning/debug/chat-input-red-border/.
files_changed:
- src/components/ui/chat-input.tsx
- src/app/chat-shell.css
- tests/ui/chat-composer-autofocus-ring.test.ts
