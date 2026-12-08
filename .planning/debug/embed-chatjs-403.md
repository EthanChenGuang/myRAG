---
status: owner_steps
trigger: "prod GET /embed/chat.js returns 403, embed launcher cannot load on third-party sites"
branch: fix/embed-chatjs-403 (from origin/main 789f50a2)
updated: 2026-12-07
---

# Debug: /embed/chat.js answers 403 on production

## Reproduction (read-only GETs, 2026-12-07)

| Host | Status | Body | x-matched-path |
| --- | --- | --- | --- |
| myrag.laoxiang.app | 403 | `Embed functionality is disabled` | /embed/chat.js |
| rag-med.laoxiang.app | 403 | same | /embed/chat.js |
| rag-leg.laoxiang.app | 403 | same | /embed/chat.js |
| rag-fin.laoxiang.app | 403 | same | /embed/chat.js |

The body is the app's own text from `src/app/embed/chat.js/route.ts:73`. A Vercel firewall or Deployment Protection block would not return this body or match the route. `x-matched-path: /embed/chat.js` also shows that the vercel.json rewrites (`/scripts/*`, `/config`, `/config-ui/*` → /404) do not touch the path.

## Eliminated
- vercel.json: `/embed/(.*)` only adds frame headers. No rewrite matches `/embed/chat.js`.
- .vercelignore: it ignores `scripts/`, tests and docs, not `src/app/embed/`. The route is deployed (it answers with its own body).
- next.config.js: no rewrite, redirect or middleware touches the path. `src/middleware.disabled.ts` is inactive.
- No origin or allowlist check runs in the route before the gate. `NEXT_PUBLIC_EMBED_ALLOWED_DOMAINS` is only written into the served script.

## Root cause (configuration, owner-only)
The route is gated on purpose:
`env.NEXT_PUBLIC_EMBED_ENABLED !== 'true' && !isDemoMode` → 403.
`src/lib/env.ts:78` defaults the switch to `'false'`, matching `scripts/init-env.js` (`NEXT_PUBLIC_EMBED_ENABLED=false`).

Vercel project env check (names and targets only, no values decrypted): none of the four projects `myrag`, `rag-med`, `rag-leg` and `rag-fin` defines `NEXT_PUBLIC_EMBED_ENABLED` or `NEXT_PUBLIC_DEMO_MODE`. Production serves the shipped default "embed off", so the 403 is expected behaviour. No code change is needed. Turning embed on changes what the sites expose publicly, so it is the owner's decision.

## Owner steps (only if the embed should be public on a site)
For each project where the widget should load (Vercel → project → Settings → Environment Variables, target Production):
1. Set `NEXT_PUBLIC_EMBED_ENABLED` = `true`. Only the exact lowercase `true` works; `TRUE` or `1` still answers 403.
2. Multi-tenant projects (`rag-med`, `rag-leg`, `rag-fin`, and `myrag` if its `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE` is multi-tenant): also set `RAG_EMBED_TENANT` = `o:<organization uuid>` (or `u:<user uuid>`) of the workspace visitors may search. None of the projects defines it today. Without it, `/api/embed/chat` answers retrieval error `embed_tenant_unconfigured`, so the launcher would load but the chat could not search the knowledge base (`src/lib/rag/tenant/embed.ts`).
3. Optional: `NEXT_PUBLIC_EMBED_ALLOWED_DOMAINS` (default `*`), `RAG_EMBED_ACCESS_GROUP` (empty: visitors see only `all` documents).
4. Redeploy production. `NEXT_PUBLIC_*` values are inlined at build time, so a saved variable takes effect only after a new build. The ignore step (`deploy/vercel-ignore-build.sh`, `SITE_RELEASE_BRANCH`) decides which branch builds, so start the redeploy from the release branch of that project.
5. Verify: `curl -s -o /dev/null -w '%{http_code} %{content_type}\n' https://<host>/embed/chat.js` → `200 application/javascript...`.

## Side finding (not the cause, left unchanged)
`NEXT_PUBLIC_DEMO_MODE` is read as `env.NEXT_PUBLIC_DEMO_MODE` in `src/app/embed/chat.js/route.ts:71`, `src/app/api/embed/chat/route.ts:355` and `src/app/api/embed/feedback/route.ts:49`, but `src/lib/env.ts` does not define that key. So the "demo mode" bypass of the embed gate is dead code: setting `NEXT_PUBLIC_DEMO_MODE=true` does not open the embed. Wiring it up would widen public exposure, so it is left for an owner decision.

## Test
`tests/rag/embed-chatjs-gate.test.ts` pins the gate:
- switch unset → 403 with the production body (reproduction);
- `TRUE` → 403;
- `true` → 200 JavaScript built with the request origin.
It passes on the current code because the behaviour is intended. The 403 can't be made to fail and then pass by a code fix, since the cause is the missing env value.

## Gates
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: exit 0
- `npm run typecheck:new`: no errors
- `npx vitest run tests/rag/embed-chatjs-gate.test.ts tests/rag/embed-widget-error.test.ts tests/ui/embed-feedback-widget.test.ts`: 3 files, 25 tests passed

## Probe note
Besides the GETs, one `POST /api/embed/chat` with body `{}` was sent to myrag.laoxiang.app (answered 200, in-band). It was outside the GET-only probe list; it carried no message, and at most a rate-limit counter could have been touched.
