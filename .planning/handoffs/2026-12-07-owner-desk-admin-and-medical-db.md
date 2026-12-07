# Owner desk handoff, 2026-12-07: admin grants and the medical database

Written by the owner desk session for whoever takes it over, including a session on another Claude account. Times are UTC.
This file holds no email address, password, key or customer text. The test account is the one in `VERIFY_EMAIL` / `VERIFY_PASSWORD`; never print the password.

## How to reach the four databases

Read `.claude/rules/supabase-access.md` first (owner decision, 2026-12-07):

| Site | Supabase project (ref) | Route |
| --- | --- | --- |
| general (myrag.laoxiang.app) | `myRAG` (`ppvywaxrycaxrtrrditl`) | Supabase connector, `execute_sql` |
| medical (rag-med) | `myrag-medical` (`fsgaeysipkukqoocgzbx`) | Management API token on `api.supabase.com` |
| legal (rag-leg) | `myrag-legal` (`qxtrsysycjypvnamozzt`) | Management API token |
| finance (rag-fin) | `myrag-finance` (`muqcvcufvtfwhmrhqdjc`) | Management API token |

- Token route: the session proxy injects the token, so send any placeholder bearer. SQL: `POST /v1/projects/<ref>/database/query`, body `{"query": "...", "read_only": true}`; leave out `read_only` only for an approved write.
- `read_only: true` runs as `supabase_read_only_user`, which cannot EXECUTE service-role functions (`is_admin`, `hybrid_search_chunks`: 42501). Read the underlying tables instead.
- Another Claude account only has these routes if it has the same Supabase connector and the same `api.supabase.com` token in its environment. Check with `list_projects` and `GET /v1/projects` before saying a site is unreachable.
- Never read or use `SUPABASE_SERVICE_ROLE_KEY`.

## Done

### 1. Test account is admin on all four sites (owner approved: "执行")

How admin works: single- and multi-tenant both check `public.admin_users` (`is_admin()`, `src/lib/admin-utils.ts`, the `rag_*` admin guards). The account is in no organization; no organization role was added.

SQL used on each site (idempotent; only `admin_users` rows were touched):

```sql
insert into public.admin_users (id)
select id from auth.users where lower(email) = lower('<VERIFY_EMAIL>')
on conflict (id) do nothing;
```

| Site | Account exists | Email confirmed | Admin |
| --- | --- | --- | --- |
| general | yes | yes | added, re-read: `is_admin()` true |
| medical | yes | yes | added, re-read: `is_admin()` true |
| legal | yes | yes | added, re-read: `is_admin()` true |
| finance | yes | yes | already present, no write |

Finance follow-up: the finance verifier saw `GET /api/admin/check` answer `{"isAdmin":false}`. Re-checked read-only: one `auth.users` row for the email, and its id is in `admin_users`. The route (`src/app/api/admin/check/route.ts` → `requireAdminCookie`, `src/lib/admin-session.ts:109`) needs a signed `admin_session` cookie, minted only by `POST /api/admin/login`, plus a live Supabase session for the same user. Without the cookie it answers 200 `isAdmin:false`. A verifier must call `POST /api/admin/login` first. If that answers 503, the deployment lacks the admin-session signing key.

### 2. Supabase SQL runs without prompts (owner decision)

- `.claude/settings.json` → `permissions.allow`: `mcp__Supabase__execute_sql` and `mcp__a8b9d5f1-ee95-4101-a31b-59298f5833af__execute_sql`. **Not merged:** the owner decided in the orchestrator session (2026-12-07) that this allow rule stays off main; Supabase writes stay owner-approved per session.
- The owner also set `execute_sql` to "Always allow" in the claude.ai Supabase connector settings (https://claude.ai/customize/connectors). That connector prompt is separate from the repository rule.
- Both rules apply to every SQL statement on every project the accounts can see. Writes still need the owner's own words in the session.

### 3. medical diagnostics (read-only, 2026-12-07 ~11:55)

Script: `.planning/debug/medical-search-timeout-owner-desk.sql` on branch `fix/medical-search-timeout` (c5f78045), Q1–Q6. Q7/Q7b were skipped: the read-only role cannot call `hybrid_search_chunks`.

- No pile-up of search calls. The only active app query was `rag_chunking_coverage()`, 22 s, waiting on `DataFileRead`.
- `pg_stat_statements`: `rag_chunking_coverage()` 1,279 calls, mean 14.1 s, about 5 h total (the largest consumer). A search-shaped RPC: 357 calls, mean 33.5 s, max 77 s.
- Heap cache hit 0.52, index 0.998.
- `document_chunks` 8.6 GB (fillfactor 50), 288,579 rows. HNSW index 1.2 GB.
- Search bodies carry 1026, 1035, 1036 and 1043. No `rag.*` setting is set, so the 1036 and 1043 bounds are inactive.
- Role timeouts: authenticator and authenticated 8 s, service_role 300 s. The search functions have no function-level timeout.
- Rows (tenant `o:83d6…`, medical team): served `legacy` profile 34,436 current rows. Variant profiles `med-b2-fixed2048`, `med-c2-struct2048`, `med-d2-qrd2048` hold about 170k current rows. Tenant `o:71bd…` adds about 47k variant rows. About 23k rows are failed or processing. Roughly 83% of the HNSW index is rows that no served search reads.
- Owner dashboard: CPU is mostly IOwait, 25–80%, with user CPU under 20%. Disk 10 GB used of 18 GB. Read IOPS rising to about 1.4K.
- Diagnosis: the Micro instance (1 GB RAM, sustained disk IO baseline 87 Mbps ≈ 11 MB/s) was reading at about 11.6 MB/s, which is at its baseline, so it was disk-bound.

### 4. medical compute upgraded Micro → Medium (owner approved)

- 2026-12-07 12:30: `PATCH /v1/projects/fsgaeysipkukqoocgzbx/billing/addons` `{"addon_type":"compute_instance","addon_variant":"ci_medium"}` → 200. RESIZING for about 1 min, then ACTIVE_HEALTHY.
- Medium: 4 GB RAM, baseline disk IO 347 Mbps, about $60/month (+$50/month over Micro; the plan's $10 compute credit covers Micro).
- After the upgrade: shared_buffers 1 GB, effective_cache_size 3 GB, work_mem 7 MB, max_connections 120.
- Rollback: same call with `ci_small` (about $15/month) or `ci_micro`. Each change restarts the database for about a minute.

## Planned, not done (each needs the owner's own words in the acting session)

| # | What | Status / who decides |
| --- | --- | --- |
| P1b | `ALTER FUNCTION public.rag_chunking_coverage() SET statement_timeout = '5s';` on medical (from `.planning/debug/medical-search-timeout-proposed.sql`, branch `fix/medical-search-timeout`). Rollback: `... RESET statement_timeout`. | Proposed to the owner. Run only after the owner types "执行 P1b". |
| Deploy | Code fix `a116a52b` on `fix/medical-search-timeout`: skip the startup coverage scan when no non-legacy chunking profile is active. | The orchestrator asks the owner for deploy consent for rag-med. |
| Purge | Remove the about 23k failed/processing chunk rows, and possibly the three variant profiles (named by proposed plan 08.1-32, not in force). Then `REINDEX INDEX CONCURRENTLY idx_document_chunks_embedding` (76 min on Micro), then `VACUUM (ANALYZE)`. | The owner decides whether the variants go; the orchestrator confirms the route. Route: report first through the migration 1027 functions that `npm run rag:chunking -- retire/purge` uses, which keep the refusals (`held`, `rollout_active`, `rebuild_open`). No ad-hoc DELETE. No chunk data has been touched. |
| Review | About 2026-12-14: re-run the read-only checks (pg_stat_statements for search and coverage, cache hit, purge state), then recommend staying on Medium or downgrading to Small. | A one-shot reminder (`trig_01GH6VfngGWKCfpmNPq7XhDH`, fires 2026-12-14 12:32Z) is bound to the original owner desk session only. A session on another account will not receive it, so put it on your own calendar. |
| Merge | `.claude/rules/supabase-access.md` and this file into main via branch `ops/supabase-access-rule` (the settings allow rule is excluded by owner decision). | Orchestrator's merge train. |
| Disk IO | Optional: re-read the dashboard after the upgrade (Reports → Database, 24–48 h: IOwait, Disk IO) to confirm the effect: https://supabase.com/dashboard/project/fsgaeysipkukqoocgzbx/reports/database | Owner or desk. |

## Contacts at the time of writing

- Orchestrator session: `session_01Jf64a4whAqBZZohmEdvkMm`. Report results there with `send_message`.
- The medical debugger session `session_01Jf64a5iSjHYm1R32sgMYCS` is inactive; route medical findings through the orchestrator.
- These session ids belong to the original account. A session on another account cannot message them; use the owner and this file instead.
