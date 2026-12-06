# Production read-only verification, train 94

Target: https://myrag.laoxiang.app, main 3eb87c20 (deployment dpl_Gk3memCat5N7dV5zchKn7ojJBKeC), 2026-12-06.
Signed out, no sign-in, no submit, no chat message: `live.cjs` aborts every non-GET request the page makes.
Devices: desktop (Chromium 1280x800), Pixel 7 (Chromium), iPhone 15 profile (Chromium; WebKit is not installed here).

Result: 9 pass, 5 fail on each device (identical across devices). `<device>/live.json` has every row.

| Check | Result | Cause |
|---|---|---|
| signed-out `/` -> /auth, auth/signup/verify-email render, typing, paste, IME Enter does not submit, 404 | PASS | |
| pricing, source-unavailable, shared link stay public | FAIL (sent to /auth) | auth-provider redirect; fix/verify-public-routes |
| first visit on a light OS paints light | FAIL (dark) | fix/verify-default-theme, not in train 94 |
| `/api/config/embed/live` has no `debug` block | FAIL | fix/verify-embed-error-text, not in train 94 |
| embed window and script | not applicable | embed disabled on this deployment (`/embed/chat.js` 403) |

Noise seen on every signed-out page: `GET /api/chats` and `GET /api/folders` answer 401 (console errors).
