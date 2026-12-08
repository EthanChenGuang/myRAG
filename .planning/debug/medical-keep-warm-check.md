---
status: resolved
trigger: Is keep-warm really on for the medical site (Vercel rag-med, Supabase fsgaeysipkukqoocgzbx)?
created: 2026-12-08
updated: 2026-12-08
---

# Medical site keep-warm check (read-only)

## Verdict: NOT ON (app side proven; Supabase cron side not verifiable this session)

## 1. What turning it on takes (code, train 67)
- App (`src/lib/chat/keep-warm.ts`): `RAG_KEEP_WARM=true` and `RAG_KEEP_WARM_SECRET` (32+ characters). With either missing, `GET/HEAD /api/chat` answers a plain 405 and does nothing.
- Scheduler (`supabase/optional/keep-warm-schedule.sql`, operator-run, not a migration): needs extensions `pg_cron`, `pg_net`, `supabase_vault`; stores Vault secrets `rag_keep_warm_url` and `rag_keep_warm_secret`; pg_cron jobs `rag-keep-warm-chat` (`*/4 * * * *`, GET `<APP_URL>/api/chat` with header `x-keep-warm-secret`) and `rag-keep-warm-cleanup` (daily `23 4 * * *`). The app log line is `[Keep Warm] ping`.
- Vercel Cron is not an option on Hobby (daily only).

## 2. Vercel (rag-med, prj_IT8cHCr5fWy1BpxF0eHUlaUFAxL1), names only
- Production and preview env lists contain neither `RAG_KEEP_WARM` nor `RAG_KEEP_WARM_SECRET` (nor `CRON_SECRET`). So the route answers 405 to every ping, whatever Supabase does.
- Runtime logs (Hobby keeps 1 hour; queried last 50 min, production): zero entries, no `/api/chat` or `[Keep Warm]` lines.

## 3. Supabase (fsgaeysipkukqoocgzbx)
- Management API `POST /v1/projects/<ref>/database/query` with a placeholder bearer returned 401 `Invalid access token` (also on `GET /v1/projects`): the proxy did not inject a token this session.
- The Supabase connector lists only the other account's projects (myRAG ppvywaxrycaxrtrrditl and three inactive ones), not medical. Nothing queried, nothing written.
- Not verified: whether pg_cron/pg_net/pg_prewarm are installed, whether `rag-keep-warm-*` jobs exist, recent `cron.job_run_details`. Even if the jobs exist, they get 405 until the Vercel variables are set.

## 4. Owner steps to turn it on (not executed)
1. Generate a secret of 32+ characters (outside chat).
2. Vercel rag-med, Production: set `RAG_KEEP_WARM=true` and `RAG_KEEP_WARM_SECRET=<secret>` (mark it sensitive), redeploy.
3. Supabase medical SQL editor: enable `pg_cron`, `pg_net`, `supabase_vault`; edit the two placeholders in `supabase/optional/keep-warm-schedule.sql` (`<APP_URL>` = https://rag-med.laoxiang.app, `<RAG_KEEP_WARM_SECRET>`) and run it.
4. Check: `select status_code, created from net._http_response order by created desc limit 5;` (204 = warm, 405 = switch/secret wrong); Vercel logs show `[Keep Warm] ping`.
5. To re-verify the cron side read-only, refresh the Management API token injection for api.supabase.com and run: `select jobname, schedule, active from cron.job limit 20`.
