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

- `.claude/settings.json` → `permissions.allow`: `mcp__Supabase__execute_sql` and `mcp__a8b9d5f1-ee95-4101-a31b-59298f5833af__execute_sql`. This exists only on branch `ops/admin-grant-verify` (commit f7f922c5). The owner decided in the orchestrator session not to merge it to main, so main sessions do not carry it.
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
| Merge | `.claude/rules/supabase-access.md` and this file go to main through branch `ops/supabase-access-rule` (orchestrator train 100). `ops/admin-grant-verify` itself is not merged, and the settings allow rule stays off main (owner decision). | Orchestrator's merge train. |
| Disk IO | Optional: re-read the dashboard after the upgrade (Reports → Database, 24–48 h: IOwait, Disk IO) to confirm the effect: https://supabase.com/dashboard/project/fsgaeysipkukqoocgzbx/reports/database | Owner or desk. |

## Contacts at the time of writing

- Orchestrator session: `session_01Jf64a4whAqBZZohmEdvkMm`. Report results there with `send_message`.
- The medical debugger session `session_01Jf64a5iSjHYm1R32sgMYCS` is inactive; route medical findings through the orchestrator.
- These session ids belong to the original account. A session on another account cannot message them; use the owner and this file instead.

## Further optimisation options for medical (read-only analysis, 2026-12-07 ~12:50, after the Medium upgrade)

Facts behind them:
- `document_chunks`: heap 1.08 GB, TOAST 5.9 GB, indexes 1.5 GB. Average per row: `embedding` 6.1 KB (`vector(1536)`, storage external, so it sits in TOAST uncompressed), `lexical_tsv` 1.2 KB, `content` 0.6 KB, `metadata` 0.9 KB.
- The keyword (GIN) index `idx_document_chunks_lexical_tsv` (71 MB) is used: 2,099 scans, but 280 M index tuples read, about 133k rows per search. It is not selective.
- Why: in the served `legacy` profile of tenant `o:83d6…` (34k rows), common leaflet words match a large share of the rows: `medicinale` 11.9k, `dose` 11.6k, `effetti` 10.8k, `piu` 9.5k. The GIN index also covers every profile and every tenant (288k rows), so each search gathers matches from the variant copies too. Only `sono` of the 13 test tokens is in the Italian stopword list (50 words).
- `idx_document_chunks_tenant_key`: 486 scans, 127 M tuples read (about 262k rows per scan; likely the coverage scan).
- 10 indexes have 0 scans (about 100 MB: attributes/scopes/identifiers/access_groups GIN, trigram, organization_id, tenant_current_id, live_profile, tenant_content_hash). Most belong to switches that are off; keep them.
- Extensions available, not installed: `btree_gin`, `rum`, `pg_prewarm`. pgvector 0.8.2 (iterative HNSW scan supported; `RAG_HNSW_ITERATIVE_SCAN=off`).

Options, cheapest first (each is an owner decision; anything that changes retrieval results goes through the eval gate in AGENTS.md):
1. Purge the variant / failed rows (see Purge above). It cuts the lexical gather and the HNSW graph about 6x for this tenant. Highest effect, no new code.
2. Turn on the bounds that are already installed: `rag.lexical_gather_limit` (1043) and, for BM25, `rag.bm25_first_pass_limit` (1036). This is a role setting with RESET rollback. AGENTS.md: results may change above the bound, so an eval gate is needed first.
3. Stopwords / common-term cutoff: grow the Italian lexical stopword list (`config/rag/language-packs.json` + sidecar copy), or drop query terms whose tenant df share is above a threshold (df is already in `rag_lexical_df`). Code + eval change; it shrinks the OR query.
4. A narrower keyword index: a partial GIN `WHERE chunking_profile_id = 'legacy'`, or a `btree_gin` composite `(tenant_key, chunking_profile_id, lexical_tsv)`, so the index itself filters tenant and profile. It must not name `is_current` or `status` (migration 1033 rule, `tests/rag-db/publish-hot-flip.test.mts`). Needs a migration and a plan check that `hybrid_search_chunks` / `rag_bm25_search_chunks` use it. Mostly moot after option 1.
5. `rum` index on `lexical_tsv`: ranks inside the index without reading `lexical_tsv` from TOAST. Bigger index and a function rewrite; consider only if 1–3 are not enough.
6. `halfvec(1536)` for the embedding and the HNSW index: halves HNSW (1.2 GB → ~0.6 GB) and the TOAST vectors. It is an embedding-storage change: profile migration, re-index and eval.
7. `pg_prewarm` the HNSW index after restarts (now that 4 GB RAM can hold it). Small, low risk.
8. Code side: ship `a116a52b` (coverage scan) and add a per-request statement timeout on the search RPCs, so an abandoned request does not keep reading.

## DONE: medical profile purge (owner approved "执行" in the owner desk session, 2026-12-07 ~13:20Z)

- Done: `rag_retire_chunking_profile(<id>, NULL, 'general')` for med-b2-fixed2048, med-c2-struct2048 and med-d2-qrd2048, all three `changed=true`. med-c2's stale build run was cancelled.
- Running: `rag_chunking_purge_batch(<tenant>, 'profile', <id>, 'general', NULL, <after>, 50, true)`, looped per tenant (o:83d6…, then o:71bd…) and per profile. About 3k chunks a batch, about 1 min each. Expected total about 235.9k chunk rows. Script: `.planning/handoffs/scripts/medical-profile-purge.sh`; it needs a `rw.sh` beside it that POSTs `{"query": ...}` to `/v1/projects/fsgaeysipkukqoocgzbx/database/query`.
- If it stopped mid-way: each batch is its own transaction, so a cut batch rolled back and the earlier ones stay. Re-run the same loop from cursor NULL; it finds the chunks that are left. The profiles are retired and no search reads them.
- Check what is left: `select chunking_profile_id, count(*) from public.document_chunks where chunking_profile_id in ('med-b2-fixed2048','med-c2-struct2048','med-d2-qrd2048') group by 1;` (read_only). Expect 0 when the purge is done.
- Then, all approved: `REINDEX INDEX CONCURRENTLY public.idx_document_chunks_embedding;`, `REINDEX INDEX CONCURRENTLY public.idx_document_chunks_lexical_tsv;`, `VACUUM (ANALYZE) public.document_chunks;`, `select public.rag_lexstats_check('o:83d6f698-2623-49e5-9188-ad3326198cfa');`. Skip scope-centroids, dup-clusters and vector-sync (none in use on medical). Report counts to the owner and the orchestrator.

### Purge result (2026-12-07 13:33Z) and paused state

- The purge finished. Each batch was 20 documents; Management API 502s were retried. Read-only count afterwards: no chunk row of med-b2-fixed2048, med-c2-struct2048 or med-d2-qrd2048 is left in any tenant.
- Rows left in `document_chunks`, all in profile `legacy`: o:83d6… 34,977, o:71bd… 14,877, o:c93a… 750, total 50,604 (was 286,455).
- Rows deleted: about 235.9k. Per tenant and profile, from the batch logs: 83d6 c2 52,777 and d2 64,189; 71bd b2 22,865, c2 18,532 and d2 16,680. 83d6 b2 (60,808) was deleted by the first two runs, whose batch log was overwritten.
- Index sizes are unchanged until the rebuild: idx_document_chunks_embedding 1225 MB, idx_document_chunks_lexical_tsv 71 MB.
- PAUSED for the account handover before the rebuild. Remaining steps, all covered by the owner's "执行"; run them at low traffic, one statement per API call:
  1. `REINDEX INDEX CONCURRENTLY public.idx_document_chunks_embedding;` (expect about 0.2 GB after)
  2. `REINDEX INDEX CONCURRENTLY public.idx_document_chunks_lexical_tsv;`
  3. `VACUUM (ANALYZE) public.document_chunks;`
  4. `select public.rag_lexstats_check('o:83d6f698-2623-49e5-9188-ad3326198cfa');`
  5. Re-read index sizes and the Q4 statement statistics, then report to the owner and the orchestrator.
- There is nothing to resume on the purge itself. If any variant row ever reappears, re-run `.planning/handoffs/scripts/medical-profile-purge.sh`; it restarts each profile from cursor NULL, and the profiles are retired.

### Rebuild result (2026-12-07 14:09Z, owner approved "执行 REINDEX 和 VACUUM", then option 1 "non-concurrent")

- idx_document_chunks_lexical_tsv: REINDEX CONCURRENTLY, 71 MB → 22 MB.
- idx_document_chunks_embedding (HNSW): REINDEX CONCURRENTLY was cut by the Management API's 2 min statement cap (57014); the invalid `_ccnew` left behind (207 MB) was dropped. Then a non-concurrent `REINDEX INDEX` in one request with `SET statement_timeout='40min'; SET maintenance_work_mem='1GB'` completed: 1225 MB → 293 MB. 0 invalid indexes.
- `VACUUM` cannot run through the API: in one request with a SET it fails with 25001 (transaction block), and alone it is cut at 2 min. `ANALYZE public.document_chunks` done. n_live 49,921, n_dead 235,391: autovacuum will clean them, or the owner can run `VACUUM (ANALYZE) public.document_chunks;` in the SQL editor.
- `rag_lexstats_check(83d6)`: clean, ready, pending 169,921, 0 mismatches with pending counted. A compact is due (`npm run rag:lexstats -- compact --tenant o:83d6…`, or `rag_lexstats_compact_tenant`).

### Keyword search on, compute back to Small (owner approved in the owner desk session, 2026-12-07 ~14:20Z)

- rag-med production `RAG_LEXICAL_SEARCH` false → true (Vercel env id WSoUscPlA4QHl4qb). Redeployed the same commit 5ad314b8: dpl_CgLYfraAXYBwohP97adwxhzEfU7e, READY. Rollback: set it back to false and redeploy.
- Not turned on: `RAG_LEXICAL_SCORING=bm25` stays preview-only. `rag_bm25_search_chunks` measured 1.6–2.6 s DB time, and 2 of 3 runs did not return within the API's 2 min window; it needs the 1036/1043 bounds plus an eval first. Voyage rerank-3 (the chat model for 'it') measured 0.3–0.4 s for 40 or 150 candidates; RAG_RERANKER=voyage was already on.
- Compute Medium → Small (`ci_small`, about $15/month), ACTIVE_HEALTHY at 14:22Z. shared_buffers 512 MB, effective_cache_size 1.5 GB.
- Hybrid search on Small: cold cache after the restart 1.8–5.6 s; warm repeats 0.1–0.4 s; new queries 0.9–2.6 s while the cache fills. Medium was a steady 0.3–0.5 s.
- If medical users report slow answers, go back to Medium (`ci_medium`, about 1 min restart). The 2026-12-14 review stands.
- Still open: VACUUM (owner, SQL editor), lexstats compact, P1b, deploy of a116a52b.

### Remaining items done (owner: "剩下的几件事儿，你来帮我做，我给你授权")

- P1b applied: `rag_chunking_coverage()` now has `statement_timeout=5s` (proconfig verified). Rollback: `ALTER FUNCTION public.rag_chunking_coverage() RESET statement_timeout;`
- VACUUM: autovacuum ran at 14:09Z, n_dead_tup 0.
- lexstats compact for o:83d6…: 169,921 pending rows applied. `rag_lexstats_check`: clean, pending 0, 0 mismatches.
- Deploy of a116a52b to rag-med: handed to the orchestrator (merge into medical-site-release).
- Scaling playbook and a reusable review prompt: `.planning/handoffs/medical-performance-scaling-playbook.md`.

### PENDING: medical `rag.lexical_gather_limit` (migration 1043), waiting on Supabase support (2026-12-07 ~21:30Z)

- Owner approved ("执行") setting `rag.lexical_gather_limit = '50000'` on medical only. Both lexical functions read it (1043 applied). It was unset.
- Refused twice with 42501 "permission denied to set parameter": `ALTER ROLE authenticator SET ...` and `ALTER FUNCTION public.hybrid_search_chunks(...) SET ...`. The Management API and SQL editor run as `postgres`, which lacks SET on this placeholder. Nothing changed.
- The owner opened a Supabase support ticket for project fsgaeysipkukqoocgzbx: run `ALTER ROLE authenticator SET rag.lexical_gather_limit = '50000';` as superuser, or `GRANT SET ON PARAMETER rag.lexical_gather_limit TO postgres;`.
- Measured with `SET LOCAL` in BEGIN/ROLLBACK (Small, dense 75 + lexical 75): 13-token query cold 2730 → 1037 ms, warm 421 → 535 ms; 5-token query 1712 → 324 ms.
- Caveat for the owner: results stay identical only while the sum, over the query's lexemes, of the matching rows is ≤ 50,000. The 13-token test question is about 59k by `rag_lexical_df`, so long common-word questions may change slightly (AGENTS.md: owner decision after an eval gate).
- Once support grants it: run the ALTER ROLE (if not done by support), then `NOTIFY pgrst, 'reload config';`, check `select rolconfig from pg_roles where rolname='authenticator'`, and time 2–3 hybrid searches. Rollback: `ALTER ROLE authenticator RESET rag.lexical_gather_limit;`. Do not touch `rag.bm25_first_pass_limit`.
- Fallback without support: a migration giving 1043 a built-in default when the setting is unset (dev + review + eval gate).
