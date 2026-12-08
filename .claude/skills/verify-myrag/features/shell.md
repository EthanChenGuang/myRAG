# App shell (sidebar, header, settings)

The chrome around the chat: sidebar, new chat, theme, incognito, the account menu with Settings (language, sound,
background) and the composer toggles (web search, upload, image/video generation, voice mode).

## Sub-features

- `sidebar-open-close`, `new-chat-resets`, `theme-toggle`, `incognito-toggle` (banner "Incognito Chat Active").
- `settings-open-close` Settings opens from the account menu and closes with Escape.
- `account-menu-keyboard` the account menu items are menuitems: Enter, ArrowDown, Enter opens Settings.
- `language-switch-zh` choosing 中文 changes the UI strings (placeholder becomes 询问任何问题).
- `web-search-toggle-in-request` the request carries the web-search flag after toggling "Search".
- `upload-menu` "Upload file(s)" offers "Upload image" and "Upload temporary document".
- `image-mode-toggle`, `voice-entry-no-crash` (voice token stubbed 503: the user sees a message, no page error).

## How to get to it (user POV)

- Top-left pill: sidebar and new chat. Top-right pill: theme, incognito, account (avatar) menu -> Settings.
- Composer tool row: +, model pill, globe (web search), palette (image), camera (video), mic, voice waveform.

## Driving it with Playwright (scripts/shell.cjs)

Preconditions:

- Same launch as the composer; locale en-US; no saved `ui-theme` in localStorage (fresh context).

- **Settings.** Click role button "Settings" (the avatar), then the text "Settings" in the menu; "Select language" shows.
  Escape closes it.
- **Language.** In Settings, open the first combobox, choose the option /中文|Chinese/, Escape; the composer placeholder changes.
- **Web search.** Click the last role button named "Search", send; the recorded body matches `"webSearch":true`.

## Gotchas

- The avatar button's accessible name is "Settings" (or the email when signed in), the same word as the menu entry.
- The incognito control exposes no pressed state; assert the banner text.
- Settings blocks Escape while a select is open (`select-portal-opened`); close the select first.
