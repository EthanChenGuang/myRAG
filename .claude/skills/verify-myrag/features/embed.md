# Embed widget

Third-party sites load `/embed/chat.js`, which injects a launcher and an iframe of `/embed/window`; visitors chat
anonymously through `/api/embed/chat`.

## Sub-features

- `window-greeting-contrast@light|dark` greeting and input text reach 4.5:1 contrast whatever the visitor's OS theme.
- `window-send-and-answer`, `window-enter-sends`, `window-send-disabled-empty`.
- `widget-script-on-demo` `/embed/demo` gets a launcher from the script with no page error.

## How to get to it (user POV)

- Open a page that embeds the script (here `/embed/demo`), click the launcher; or open `/embed/window` directly.

## Driving it with Playwright (scripts/embed.cjs)

Preconditions:

- Launch build with `NEXT_PUBLIC_EMBED_ENABLED=true` (launch.sh sets it); `/api/embed/chat` is stubbed by the script.

- **Contrast.** Read computed `color` of the greeting text and the first non-transparent ancestor background; WCAG ratio >= 4.5.
- **Send.** Fill the input, click "Send"; the stubbed answer renders and the input clears.

## Gotchas

- The window inherits `<html class="dark">` from the app layout (first visit stores `dark`), so colours must be set on
  the embed surface itself.
- The error screen ("Configuration Error") appears when `/api/config/embed/live` fails; it lists env var names.
