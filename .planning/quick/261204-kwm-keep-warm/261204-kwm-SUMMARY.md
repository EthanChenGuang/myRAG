---
quick_id: 261204-kwm
slug: keep-warm
status: complete
branch: exec/quick-keep-warm
base: fdad302c (origin/main) + merge of origin/fix/rag-med-citations-latency (1be970b8, "[Chat Timing] first_token")
red_commits: [031a575e, 6ee11c7e]
code_commits: [14665a29, 1deb5e91]
key-files:
  created:
    - src/lib/chat/keep-warm.ts
    - supabase/optional/keep-warm-schedule.sql
    - tests/chat/keep-warm.test.ts
    - tests/chat/keep-warm-route.test.ts
    - tests/chat/keep-warm-schedule.test.ts
    - tests/chat/session-lookup-overlap.test.ts
  modified:
    - src/app/api/chat/route.ts
    - src/lib/env.ts
    - scripts/init-env.js
    - scripts/config-server.js
    - scripts/rag/env-manifest.json (drives the Config UI RAG settings panel)
    - config/rag/settings-classification.json
    - README_RAG_PIPELINE.md (generated switch table, `node scripts/rag/gen-pipeline-doc.mjs`)
---
# Quick 261204-kwm: keep the chat function warm (RAG_KEEP_WARM)

Owner decision (orchestrator session): real users should rarely hit a cold `/api/chat`. Measured on rag-med
(`.planning/debug/rag-med-chat-ttft.md`): scope resolution before retrieval took ≈ 3.2 s cold vs ≈ 0.44 s warm.

## What changed
- **`GET` / `HEAD /api/chat`** (same App Router function as `POST /api/chat`), in `src/lib/chat/keep-warm.ts`:
  - With `RAG_KEEP_WARM=true` and the secret `RAG_KEEP_WARM_SECRET` (≥ 32 characters) sent as `x-keep-warm-secret: <secret>`
    or `Authorization: Bearer <secret>` (Vercel Cron), compared in constant time (`internalApiKeyMatches`):
    loads the modules scope resolution imports lazily (`@/lib/supabase`, `@/lib/supabase/server`,
    `@/lib/auth/organization-handler`), initializes the Supabase admin client, and opens a connection to the Supabase origin
    through its public `GET /auth/v1/health` (3 s timeout, anon `apikey`). Answers `204`, `Cache-Control: no-store`, no body.
    It reads and writes no row, calls no `auth.getUser`, no retrieval, no embedding and no model.
  - Log: one line per ping, `[Keep Warm] ping {"coldStart":bool,"ms":n,"supabase":"ok|unreachable|not_configured"}`.
    A failing warm-up still answers 204 (`supabase: unreachable`).
  - Every other case (switch off or unset, secret unset/short, missing or wrong secret) answers exactly what Next.js answers
    today for GET/HEAD on a POST-only route: `new Response(null, { status: 405 })` (no body, no headers), with no log line.
  - `OPTIONS` is exported explicitly with today's automatic answer (`204`, `Allow: OPTIONS, POST`); without it, exporting GET
    would have changed `Allow` to `GET, HEAD, OPTIONS, POST`.
  - The handler reads the request headers before anything else so the build never treats the GET as static.
- **Cold-path cut (no product or security decision):** in multi-tenant mode the route now starts the memoized session lookup
  (`auth.getUser`) before `await req.json()`, so it overlaps the body read. Multi-tenant scope resolution always reads the
  session user, so the call count is unchanged (test: exactly one `getUser`); repair → membership → access still run in their
  order on the same result. Single-tenant mode is untouched (no lookup before the body). A rejected early lookup is marked
  handled (no unhandled rejection; test).
- **Config sync** (two new variables, both query-side, `ragAffecting: false`, group "Tracing and monitoring"):
  `RAG_KEEP_WARM=false`, `RAG_KEEP_WARM_SECRET=` in `src/lib/env.ts`, `scripts/init-env.js`, `scripts/config-server.js`
  (both templates, the save template and the < 32-character warning list), `scripts/rag/env-manifest.json` (Config UI RAG
  settings panel renders it, secret field type), `config/rag/settings-classification.json`, generated `README_RAG_PIPELINE.md`.
- **Scheduler recipe:** `supabase/optional/keep-warm-schedule.sql` (operator-run, not a migration): Vault secrets
  `rag_keep_warm_url` and `rag_keep_warm_secret`, pg_cron job `rag-keep-warm-chat` every 4 minutes
  (`net.http_get` with the `x-keep-warm-secret` header read from Vault; never in the job text), daily cleanup job.
  No `crons` entry was added to the committed `vercel.json` (test asserts it).

Switch off = today, byte for byte: GET/HEAD → plain 405 (tests compare to Next's handler body/headers), OPTIONS → same Allow,
POST unchanged (the multi-tenant overlap moves only the start time of an identical call).

## Owner steps per site (each of the four sites decides on its own; nothing changes until both are done)
1. Generate a secret: `openssl rand -hex 32`.
2. In that site's Vercel project, Environment Variables (Production): `RAG_KEEP_WARM=true`, `RAG_KEEP_WARM_SECRET=<secret>`. Redeploy.
3. Schedule the ping, one of:
   - **Any plan (recommended): Supabase pg_cron + pg_net.** In that site's Supabase project enable `pg_cron`, `pg_net`,
     `supabase_vault` (Database → Extensions). Open `supabase/optional/keep-warm-schedule.sql`, replace `<APP_URL>` with the
     site's production URL (https) and `<RAG_KEEP_WARM_SECRET>` with the secret, run it in the SQL editor.
     Check after ~5 minutes: `SELECT status_code, created FROM net._http_response ORDER BY created DESC LIMIT 5;` → 204
     (405 means the switch is off or the secrets differ). Vercel runtime logs show `[Keep Warm] ping {..."coldStart":false...}`.
   - **Vercel Pro only: Vercel Cron.** Set `CRON_SECRET=<same secret>` in the project and add the cron in the Vercel project
     settings (or a site-local `vercel.json` not committed here): `{"path": "/api/chat", "schedule": "*/4 * * * *"}`.
     Hobby allows only daily crons, which do not keep a function warm.
4. To turn it off: `RAG_KEEP_WARM=false` (pings get 405) and `SELECT cron.unschedule('rag-keep-warm-chat');`.

Limits: one ping keeps one instance warm. Concurrent users beyond it can still land on a new cold instance; Vercel Fluid
compute reuses warm instances for concurrent requests, which makes that rarer. Vercel may still recycle instances after deploys.
rag-med is region `dub1` and its Supabase is eu-west-1, so pg_cron there pings from the same region.

## Deferred
| item | why |
|---|---|
| `repairOwnerMembership` then `resolveTenantScope` read `organizations`/`organization_members` twice for an owner (two round trips) | merging changes the shape of the tenant decision; needs a security review |
| `accessReadyForResolve()` then `rag_resolve_access_scope` run in series; could run in parallel and discard on not-ready | the readiness check gates the lookup; order arguably carries security meaning |
| `resolveScopesFilter` and `checkExplicitAttributeFilter` in series | parallel would change which 400 wins when both fail |
| embedding the query in parallel with scope resolution | runs before tenant verification; needs a security review (owner rule) |
| undici keep-alive is ~4 s idle, so the pinged TLS connection itself is usually gone by the next user; the gain is the warm instance (module init) plus DNS/TLS session reuse | measure on rag-med with the `[Chat Timing] first_token` `scopeMs` field after enabling |
| Vercel Fluid compute / minimum instances for rag-med | plan / cost decision |

## Gates run
- `npm ci --ignore-scripts`: ok.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: no errors.
- vitest, new files: keep-warm (12), keep-warm-route (4), keep-warm-schedule (3), session-lookup-overlap (3): all pass; RED commits
  031a575e / 6ee11c7e failed on assertions (405 vs 204, getUser not called before the body).
- vitest, batch 1 (60 files: every test importing `app/api/chat/route`, tests/chat/*, config/manifest/doc tests incl.
  rag-pipeline-doc, env-template-groups, config-rag-pipeline-panel, config-server-security): 990 passed.
- vitest, route-fixture users run one by one (45 of 62 files before the orchestrator stopped the broad run): all passed,
  incl. characterize-chat, characterize-chat-overview, characterize-embed, routes-access-canary (44), chat-two-tenant, citations
  routes. `characterize-defaults` and `route-fixture-env` (they read env defaults) rerun together with a long timeout: 19 passed,
  3 skipped. The remaining ~17 route-fixture files are deferred to the train CI. The full `npx vitest run` exceeded 590 s here
  with no output and was not completed (deferred to train CI).
- `node scripts/check-config.mjs` ok (300); `check-settings-classification` ok (248); `check-rag-boundary` ok;
  `check-language-literals` ok; `check-zod-isolation` ok; `check-release-defaults` ok;
  `node --test` check-release-defaults / check-settings-classification / check-config tests: 121 pass.
- No migration (the SQL file is optional, operator-run), so no rag-db tests.

## Design skills
Not a UI change: the Config UI field comes from the manifest-driven RAG settings panel; no hand-built UI was touched.
