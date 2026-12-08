# Quick 261207-brand-proof: customer-facing product name myRAG -> Proof

Owner decision 2026-12-07 (orchestrator session): brand family "Proof" — general "Proof", medical "Proof Health", legal "Proof Law", finance "Proof Finance".

## What changed
- Default name is now `Proof`: `src/lib/env.ts` (`NEXT_PUBLIC_APP_NAME`, `getAppName()` fallback; SMTP from name and embed title derive from the app name; new `getEmbedTitle()` = `NEXT_PUBLIC_EMBED_TITLE` or `<app name> Assistant`), `scripts/init-env.js`, `scripts/config-server.js` (template defaults, header logo text falls back to the app name), Config UI placeholders and preview title.
- Hardcoded user-visible "myRAG" replaced by the configured name: header (initial label, and an empty server value now resets to the app name and clears a stale cached `HEADER_LOGO_TEXT`), /auth, /auth/verify-email, pricing-stripe, embed demo, embed script (title, default suggestions, console messages), default suggestion buttons, MCP tools dialog, WhatsApp status modal fallback, WhatsApp placeholder replies, artifact download package/README, audio download filename, and the two WhatsApp strings in all 15 translation files (`${getAppName()}`, as the disclaimer strings already did). Page title already came from `getSiteTitle()` (falls back to the app name).
- Not renamed (by the brief): internal identifiers, `myrag:*` events, `window.myRAGWidget`, storage keys, cookies, package names, env var names, log prefixes, SQL, eval files, docs, OpenRouter `X-Title` headers, operator-only Config UI copy.

## Per-project values for the owner (Vercel, not touched here)
| Vercel project | NEXT_PUBLIC_APP_NAME |
|---|---|
| myrag (general) | Proof |
| rag-med | Proof Health |
| rag-leg | Proof Law |
| rag-fin | Proof Finance |
`NEXT_PUBLIC_SITE_TITLE` only if the tab title should differ (empty falls back to the app name). If a project sets `NEXT_PUBLIC_HEADER_LOGO_TEXT`, `NEXT_PUBLIC_SITE_TITLE`, `NEXT_PUBLIC_EMBED_TITLE`, `NEXT_PUBLIC_SMTP_FROM_NAME` or `NEXT_PUBLIC_WELCOME_TEXT` to a myRAG value, update or remove it, since a set value wins. `NEXT_PUBLIC_*` is inlined at build, so a redeploy is needed.

## Tests
- New `tests/brand/app-name.test.ts` (39 tests): default `Proof`, configured name flows to app name, site title, embed title and translations; header uses `getAppName()`; no user-visible "myRAG" left in translations and touched files. Failed (30) before the change, passes after.

## Gates
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors
- `npm run typecheck:new`: ok
- `node scripts/check-config.mjs`, `check-settings-classification`, `check-language-literals`, `check-rag-boundary`, `check-zod-isolation`: ok
- vitest: tests/ui, tests/scripts, tests/whatsapp, tests/brand, audio-utils, embed-widget-error, env-template-groups, env-file, config-route, config-admin-routes, chat-strict, chat-websearch: all pass (3,500+ tests)
- node tests `scripts/tests/config-server-*`, `init-env-*`: 108 pass, 2 fail in `config-server-rag-gate-e2e` — they fail identically on unchanged main here (`result error, error_reason crashed`: the eval check cannot run in this container), so they are not caused by this change.

## Design skills
- Text-only change, no UI-SPEC needed.
- web-design-guidelines on touched UI files: brand name inline in text now `translate="no"` + `whitespace-nowrap` (auth, verify-email, MCP dialog, embed demo heading); header already had `translate="no"`. Other changed lines pass.

Decision under standing authority (owner may overturn): embed title and SMTP from name derive from the app name; audio filename uses the app name with spaces as hyphens.

## Site branches (cherry-pick of 78543cf0 + f6feb53a, no .planning files; tsc 0 errors and tests/brand 39/39 on each; release branches not pushed)
| branch | base | head |
|---|---|---|
| fix/brand-proof-prod | prod-site-release 022b1a6f | 05ab1f7c |
| fix/brand-proof-medical | medical-site-release 1d0a0a04 (moved past the briefed a6d49ca5c) | 1b1333d8 |
| fix/brand-proof-legal | legal-site-release 022b1a6f | 1bd26d6c |
| fix/brand-proof-finance | finance-site-release 022b1a6f | 90de6d37 |
No conflicts.
