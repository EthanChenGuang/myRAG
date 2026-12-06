# Debug: embed error screen shows setting names to visitors (verify-embed-error-text)

status: resolved (decision: orchestrator 2026-12-06 11:53Z under the owner's standing authority)
found by: customer-site verification, reading src/app/embed/window/page.tsx

## Symptom
When the embed window cannot load its configuration, third-party site visitors saw "Configuration Error", the raw
error text, and a checklist naming `NEXT_PUBLIC_EMBED_ENABLED`, "Your myRAG server is running" and "Browser console".
`/api/config/embed/live` also returned a `debug` block (env flag value, request URL, overrides) and the raw exception
text in `details` to every caller.

## Fix
- Window: generic localized message (en, zh, it by `navigator.language`, `EMBED_UNAVAILABLE_STRINGS` next to the
  rating strings), `role="alert"`, a Try Again button. The cause stays in the console log.
- Live config route: no `debug` block, no `details`; `[Embed]` server log lines name the setting.

## Reported, not changed (needs a decision)
`/api/config/embed/live` forces `embedEnabled = true` and applies `title`, `welcomeMessage`, `primaryColor` from the URL
for the demo's live preview. Anyone can link to `<customer host>/embed/window?welcomeMessage=...` and show their own
text (markdown links included) inside the customer's trusted chat window: content spoofing. A fix would restrict the
overrides to the authenticated demo/admin context.

## Test
`tests/ui/embed-error-text.test.ts` (RED commit: 3 failed).
