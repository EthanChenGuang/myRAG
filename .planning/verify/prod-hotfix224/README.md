# Prod re-check after hotfix #224 (public routes)

Deployment dpl_Eb2jCNyzWixrUH5x8xMXMyuyTRFk (main 1eb202e04), https://myrag.laoxiang.app, 2026-12-06.
Signed out, read-only (non-GET requests aborted, none attempted). Devices: desktop Chromium, Pixel 7, iPhone 15 profile on Chromium (WebKit not installed).

| Route | desktop | Pixel 7 | iPhone 15 |
|---|---|---|---|
| / -> /auth | pass | pass | pass |
| /pricing stays | pass | pass | pass |
| /pricing-stripe stays | pass | pass | pass |
| /source-unavailable stays | pass | pass | pass |
| /embed/window stays | pass | pass | pass |
| /embed/demo stays | pass | pass | pass |
| /shared/<unknown id> stays, friendly | pass | pass | pass |

/shared with a real public share: skipped (no existing public share known; none created on prod).

Still failing, fixes not yet on main: theme-first-visit-light-os (fix/verify-default-theme) and embed-live-config-has-no-debug (fix/verify-embed-error-text, fix/verify-embed-preview-overrides).
Embed launcher: N/A, /embed/chat.js answers 403 (embed disabled on prod).
