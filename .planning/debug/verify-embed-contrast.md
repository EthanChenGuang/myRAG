# Debug: embed chat window text is near-invisible (verify-embed-contrast)

status: resolved
found by: customer-site verification, `pages.cjs embed-window@desktop` screenshot and computed colours

## Symptom
On /embed/window (the iframe third-party sites show) the greeting and every assistant reply render
rgb(243,244,246) text on a white bubble (contrast about 1.1:1), and the message input is a dark grey field with
light text inside a white panel. Same with the visitor's OS in light or dark mode.

## Root cause
The embed page is styled as a light surface but sets no text colour; it inherits the root layout's `<html class="dark">`
body colour (the inline theme script in src/app/client-layout.tsx stores `dark` on a first visit) and the dark form
control styles.

## Fix
`text-gray-900 [color-scheme:light]` on the chat, loading and error surfaces; the input gets `bg-white text-gray-900
placeholder-gray-500`. Web-design-guidelines review of the touched file: input gets `name`, `aria-label`,
`autoComplete="off"`; placeholder and loading text end with an ellipsis character.

## Follow-up
/embed/demo had the same leak (section headings white on white, dark inputs); the same classes are set on its
root surfaces, inputs, selects and textareas.

## Not changed (reported to the owner)
The inline script forces `dark` on a first visit and ignores NEXT_PUBLIC_DEFAULT_THEME (default `system`); the error
screen lists environment variable names to end visitors.

## Test
`tests/ui/embed-window-contrast.test.ts` (RED commit: 3 failed).
