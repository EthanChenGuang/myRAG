# Production release checklist: main cbe81ee7 (trains 69–83)

Prepared 2026-12-05 (read-only). Nothing here has been run. Target: PROD only, Supabase `ppvywaxrycaxrtrrditl` (myRAG, multi-tenant), Vercel project myrag (myrag.laoxiang.app).
Not for the eval projects (medical `fsgaeysipkukqoocgzbx`, legal, finance `muqcvcufvtfwhmrhqdjc`); they have their own records.

Release commit: `cbe81ee77ce85d6757522ae8074f5229a1728404` (Merge PR #212, train 83).
Last prod live SQL: train 68 (1025 + 0410 re-run), record `handoff/train68-live-applied.md` on `ops/orchestrator-briefs`.

## 1. What changed after train 68 (55691887 → cbe81ee7)

`supabase/` gained exactly seven new files; no existing migration or setup file was edited (so no re-run is triggered, and 0410 is unchanged).

| # | File (blob at cbe81ee7) | Train | Purpose | Re-run rule (AGENTS.md / file header) |
|---|---|---|---|---|
| 1026 | `1026_medical_lexical_latency.sql` (073b67d3) | 70 | Adds a live-profile test to the lexical queries of `hybrid_search_chunks` (0936 body) and `rag_bm25_search_chunks` (0938 body) plus partial index `idx_document_chunks_live_profile`. Same rows returned; lexical leg uses the index instead of a seq scan. Dense query unchanged. | Precheck 55000 unless 0936 + 0938 are live. After re-running 0936 or 0938 (or anything whose rules re-run them), re-run 1026. Sets its own grants; no 0410 re-run. |
| 1027 | `1027_chunking_profile_retire_purge.sql` (cc0113e2) | 80 (09-01) | 4 nullable columns on `chunking_profiles`, 8 service-role functions for `npm run rag:chunking -- usage/retire/hold/release/purge`, one partial index on `rag_dup_clusters`. | Redefines nothing; no re-run rule. |
| 1028 | `1028_ingest_retry_resume.sql` (a8f44860) | 75 | `rag_set_document_fields` mirrors onto chunks only rows that differ; `rag_retry_ingestion_job` resumes a failed version. | After re-running 0310, 0314, 0319, 0353, 0422, 0425, 0801 or a setup file: re-run 1028 then 1029. Never 1028 alone. |
| 1029 | `1029_ingest_writer_guards.sql` (c7404fb6) | 76 | Status-transition guard in `rag_set_document_fields` (22023 `invalid_status_transition`); `rag_mark_document_failed` no-op on deleted/failed. | Right after 1028. Re-run after 0310, 0314, 0319, 0425, 0801, 1028 or a setup file. |
| 1030 | `1030_ingest_fail_keeps_deleted.sql` (94835b61) | 77 | `rag_fail/advance_ingestion_job` leave a `deleted` version deleted; `rag_retry_ingestion_job` refuses it (`ingest_refused: document_deleted`). | After 1029. Re-run after 0353, 0422, 0425, 0426, 0801, 0810, 1028 or a setup file. No 0410 re-run. |
| 1031 | `1031_large_version_writer_timeouts.sql` (7f58400a) | 80 | `ALTER FUNCTION … SET statement_timeout='60s'` on 14 whole-version writers (bodies untouched). | Precheck 55000 on the 14 signatures. Re-run after re-running any file that defines one of them (list in AGENTS.md, incl. 1028, 1029, 1030). So it must come **after** 1028–1030. |
| 1032 | `1032_whole_version_writer_timeouts.sql` (20ede5a8) | 83 | 60 s timeout on 15 more writers; paged rebuild activate/rollback and rollout publish/restore (`rag.rebuild_page_chunks`, default 1000); new `rag_rollout_rebuild_sync_page(uuid)`. | Precheck 55000 on 20 signatures. After 1031. Re-run after 0358, 0425, 0744, 0804, 0805, 0806, 0809, 0923, 0925 (then 1012), 0927, 1005 or a setup file. |

### 1027 on prod: may it stay unapplied?

Yes. Owner chose `not-now` in 09-01 (10:04Z). Its eight functions (`rag_chunking_retire_check`, `rag_retire_chunking_profile`, `rag_chunking_set_hold`, `rag_chunking_usage_page`, `rag_chunking_storage`, `rag_chunking_tenants`, `rag_chunking_purge_batch`, `rag_chunking_version_class`) are called **only** by the operator CLI `src/lib/rag/chunking/cli.ts` (commands `usage`, `retire`, `hold`, `release`, `purge`). No route, startup check or chat/embed/voice path calls them; `rag_chunking_profile_state` and `rag_chunking_coverage` (used by v2 startup) are older functions already live. Without 1027, those CLI commands fail against prod with PGRST202 and nothing else changes. Apply it only when an operator wants to run those commands (no data change by itself). It is listed below as an optional, separate step.

## 2. Prod state (read-only catalog check, 2026-12-05, via Supabase connector SELECT)

- `list_migrations`: last rows `0927_access_review_fixes` / `.multi-tenant`; train 68's 1025 was run with `execute_sql` and leaves no row (as recorded).
- Not live: 1026 (`live-profile-filter` absent in both search functions; index `idx_document_chunks_live_profile` absent), 1027 (no `retired_at/retired_by/hold_reason/held_at` columns), 1028/1029/1030 (no `IS DISTINCT FROM` mirror / `invalid_status_transition` / `document_deleted` in the bodies), 1031/1032 (none of the target writers has a `statement_timeout` in proconfig; `rag_rollout_rebuild_sync_page` absent).
- Prerequisites present: `rag_bm25_search_chunks` has `p_df_mode` (0938) and `hybrid_search_chunks` has `p_identifiers_norm`, `p_access_keys` (0936 chain) → 1026's precheck passes. All 14 (1031) and 20 (1032) signatures resolve with `to_regprocedure`.
- Size: `document_chunks` ≈ 19 rows (reltuples), so the CONCURRENTLY index and the function swaps are instant. Postgres 17.11, pgvector 0.8.0, 768 public functions.
- Not checkable from SQL: PostgREST version. 1031/1032's function-level timeout only takes effect through PostgREST ≥ 12.2 (legal shows 17.1; Supabase hosted is current). With 19 chunks it does not matter today.

## 3. Apply script (owner desk, prod, one step at a time)

Rules: connector `execute_sql` on `ppvywaxrycaxrtrrditl` only; each file is read from `origin/main` at `cbe81ee7` and sent as **one batch** (the files carry their own BEGIN/COMMIT); check the blob id first (`git rev-parse cbe81ee7:supabase/migrations/<file>`); owner approves each write; stop on any error. No row goes to `supabase_migrations.schema_migrations` (same as train 68; owner chose no backfill). Do not wrap step 1 in a transaction.

```sql
-- ===== Step 0: pre-check (read-only). Expect: lpf false x2, idx 0, timeouts 0, sync_page 0.
SELECT p.proname, pg_catalog.strpos(p.prosrc, 'live-profile-filter') > 0 AS lpf
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks');
SELECT (SELECT count(*) FROM pg_index WHERE indexrelid::text = 'idx_document_chunks_live_profile') AS idx,
       (SELECT count(*) FROM pg_proc WHERE proname = 'rag_publish_document_version'
          AND array_to_string(proconfig, ',') LIKE '%statement_timeout%') AS timeouts,
       to_regprocedure('public.rag_rollout_rebuild_sync_page(uuid)') IS NOT NULL AS sync_page;

-- ===== Step 1: 1026 index, without blocking writes (own statement, no BEGIN)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_document_chunks_live_profile
  ON public.document_chunks (tenant_key, chunking_profile_id)
  WHERE is_current AND status IN ('ready', 'variant') AND lexical_tsv IS NOT NULL;
-- check: one row, indisvalid = true (else DROP INDEX CONCURRENTLY and repeat)
SELECT indexrelid::regclass, indisvalid FROM pg_index
WHERE indexrelid = 'public.idx_document_chunks_live_profile'::regclass;

-- ===== Step 2: paste supabase/migrations/1026_medical_lexical_latency.sql (073b67d3) as one batch
-- check: two rows, overloads 1, live_profile true, anon/auth false, service true
SELECT p.proname, count(*) OVER (PARTITION BY p.proname) AS overloads,
       pg_catalog.strpos(p.prosrc, 'live-profile-filter') > 0 AS live_profile,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec,
       has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_exec
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks');

-- ===== Step 3: paste 1028_ingest_retry_resume.sql (a8f44860)
-- ===== Step 4: paste 1029_ingest_writer_guards.sql (c7404fb6)        -- immediately after 3
-- ===== Step 5: paste 1030_ingest_fail_keeps_deleted.sql (94835b61)
-- check 3-5: each true; every function service_role only
SELECT
  (SELECT pg_catalog.strpos(prosrc, 'invalid_status_transition') > 0 FROM pg_proc WHERE proname = 'rag_set_document_fields') AS g1029_fields,
  (SELECT pg_catalog.strpos(prosrc, 'document_deleted') > 0 FROM pg_proc WHERE proname = 'rag_retry_ingestion_job') AS g1030_retry,
  (SELECT bool_and(NOT has_function_privilege('anon', oid, 'EXECUTE') AND NOT has_function_privilege('authenticated', oid, 'EXECUTE')
                   AND has_function_privilege('service_role', oid, 'EXECUTE'))
     FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN
     ('rag_set_document_fields','rag_retry_ingestion_job','rag_mark_document_failed','rag_fail_ingestion_job','rag_advance_ingestion_job')) AS grants_ok,
  (SELECT bool_and(array_to_string(proconfig, ',') LIKE '%search_path=""%') FROM pg_proc
     WHERE pronamespace = 'public'::regnamespace AND proname IN
     ('rag_set_document_fields','rag_retry_ingestion_job','rag_mark_document_failed','rag_fail_ingestion_job','rag_advance_ingestion_job')) AS path_ok;

-- ===== Step 6: paste 1031_large_version_writer_timeouts.sql (7f58400a)   -- must follow 1028-1030
-- ===== Step 7: paste 1032_whole_version_writer_timeouts.sql (20ede5a8)
-- check 6-7: expect missing_60s = 0 (35 function names from 1031 + 1032 carry statement_timeout=60s), sync_page true
SELECT count(*) FILTER (WHERE NOT array_to_string(proconfig, ',') LIKE '%statement_timeout=60s%') AS missing_60s,
       count(DISTINCT proname) AS names_found,
       to_regprocedure('public.rag_rollout_rebuild_sync_page(uuid)') IS NOT NULL AS sync_page
FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN ('rag_apply_document_attributes','rag_approve_upload','rag_clear_provisional','rag_confirm_supersession','rag_connector_apply_access','rag_hold_document_for_review','rag_import_document_attributes','rag_mark_document_failed','rag_mark_provisional','rag_publish_deferred_ingestion_job','rag_publish_document_version','rag_rebuild_activate','rag_rebuild_rollback','rag_reject_upload','rag_release_quarantine','rag_release_quarantine_reasons','rag_retry_ingestion_job','rag_rollout_finish','rag_rollout_rebuild_publish_tenant','rag_rollout_rebuild_restore_tenant','rag_rollout_rebuild_sync','rag_rollout_rebuild_sync_page','rag_rollout_rollback','rag_rollout_set_tenant','rag_rollout_start','rag_set_document_access_groups','rag_set_document_attributes','rag_set_document_effective_dates','rag_set_document_fields','rag_set_document_scopes','rag_set_upload_scopes','rag_soft_delete_document','rag_undo_supersession','rag_write_chunks','rag_write_profile_chunks');
-- role settings unchanged:
SELECT rolname, rolconfig FROM pg_roles WHERE rolname IN ('authenticator', 'service_role', 'authenticated', 'anon');

-- ===== Step 8 (optional, only if the owner says 1027 now): paste 1027_chunking_profile_retire_purge.sql (cc0113e2)
-- check: 4 columns, 8 functions service_role only
SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'chunking_profiles'
  AND column_name IN ('retired_at', 'retired_by', 'hold_reason', 'held_at');

-- ===== Step 9: refresh PostgREST schema cache (1031/1032 also do it): NOTIFY pgrst, 'reload schema';
-- ===== Final: 0 public functions callable by anon/authenticated that were not before; compare with train 68:
--        768 public functions before; new ones come only from 1032 (rag_rollout_rebuild_sync_page) and, if applied, 1027 (8).
```

Note on step 6–7: before the apply, prod has 7 functions with `statement_timeout=120s` (chunking/embedding profile activate and rollback, binding activate/rollback, `rag_finetune_clear_slot`); none overlaps the 1031/1032 list and they stay as they are. `names_found` should be 35.

Rollback (only if needed): 1026 → re-run 0932, 0936, 0938 in that order, then `DROP INDEX CONCURRENTLY IF EXISTS public.idx_document_chunks_live_profile`. 1028–1030 → re-run the files that defined the previous bodies (0801, 0422, 0425, 0810) — but the app at cbe81ee7 expects 1029/1030 refusals, so roll the app back too. 1031/1032 timeouts → `ALTER FUNCTION … RESET statement_timeout` (no data effect).

## 4. App deploy prerequisites

Order: SQL (section 3) **before** the app. Reason: the app at cbe81ee7 calls `rag_rollout_rebuild_sync_page` (`src/lib/rag/rollout/sync-pages.ts`) after rollout actions and maps 1029/1030 refusals to 409 `writer_refused`; older bodies are tolerated, a missing function is not (only reachable with `RAG_ROLLOUTS=true`, off on prod, but keep the order).

Environment (names and defaults only):
- No new env variable the prod app needs. `RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS` default changed 55 → 110 (sidecar-side; `src/lib/env.ts`, `scripts/init-env.js`, `rag-sidecar/.env.example`). If the prod sidecar service sets it explicitly to 55, change to 110 or remove it.
- `vercel.json` `ignoreCommand` changed from `exit 1` to `bash deploy/vercel-ignore-build.sh`. With `SITE_RELEASE_BRANCH` unset on the myrag project the script always builds (same as before). If `SITE_RELEASE_BRANCH` is set on myrag, production builds come only from that branch — check the project env names before deploying.
- `RAG_SECTION_PATH_FIT` (default `false`) already existed before train 69; train 82 uses it for legal clause paths. Off on prod: byte-identical chunking.

Sidecar (Railway `docling-sidecar`, `Dockerfile.railway`): changed in trains 78 (slim model prefetch, narrower watch patterns), 81 (`no_parser_available` when the chunking extra is missing), 82 (callback read timeout 110 s, retried-slice settle). If prod's ingest uses the Railway sidecar (`RAG_INGEST_ASYNC=on` / worker on), confirm the serving build is from main ≥ 80fec8dc (train 82); Railway builds from main on watched paths, so it may already be current — check its deployment page. Not needed for chat/embed/voice.

Behaviour changes on prod with defaults (after SQL + app):
- Lexical leg (prod runs `RAG_PIPELINE=v2` with `RAG_LEXICAL_SEARCH=true` per ledger 2026-11-26 22:25Z): same rows, faster plan (1026).
- Ingest writers: refused status moves now raise 22023 (1029); deleted versions stay deleted (1030); admin retry of a failed job resumes the failed version (1028); large-version writers get 60 s (1031/1032); rebuild activate/rollback work in pages.
- No change to strict refusal, webSearch/Exa, `source_images`, `{{context}}`, voice or embed paths (no route or prompt change in these files).

## 5. Release flow (AGENTS.md, Phase 5.3)

1. Owner desk applies section 3 on prod, with the read-backs, and records `handoff/prod-cbe81ee7-live-applied.md`.
2. Owner runs **rag-release-gate** by hand: GitHub → Actions → rag-release-gate → Run workflow, `sha = cbe81ee77ce85d6757522ae8074f5229a1728404`, `override_reason` empty, `full_run` as the owner prefers (carry-forward is off while `max_age_days` is null, so expect a full run with model cost). It must post commit status `rag-release-gate = success`; `skipped` or `failed` both block.
3. Owner runs **promote-production**: Actions → promote-production → Run workflow, `sha` = same full sha. It promotes the staged production deployment of that sha only after the gate status. Precondition: a production deployment of cbe81ee7 exists in Vercel and is staged (not yet assigned to myrag.laoxiang.app); if Vercel has none, create it first (earlier trains used the Vercel connector `create_deployment` with gitSource ref main, sha). Note earlier prod deploys went direct; this release is the first through the gate per the owner's plan.
4. After promote: site 200, a chat smoke (one strict-mode knowledge question, one out-of-scope question → "information not available"), and Vercel runtime errors empty for 10 minutes.

## 6. 业主步骤（中文）

1. 在业主桌面会话里说「生产库应用 1026、1028–1032」；会话按第 3 节逐步执行，每一步写入前都等你确认。1027 不装（09-01 已定 not-now，只影响运维命令 `rag:chunking usage/retire/hold/release/purge`），要装时另说「生产库装 1027」。
2. 每步都有只读核对；任何一步报错就停下，不继续。
3. SQL 全部通过后，打开 GitHub → Actions → **rag-release-gate** → Run workflow，sha 填 `cbe81ee77ce85d6757522ae8074f5229a1728404`，override 留空。等状态变成 success（skipped 也算失败）。
4. 再打开 Actions → **promote-production** → Run workflow，填同一个 sha。前提：Vercel 里已有这个 sha 的生产部署（未上线状态）；没有的话先让我们建一个。
5. 上线后看一下网站能打开、问一个库里有的问题和一个库里没有的问题（应回答"信息不可用"）。
6. 若用到摄取服务（Railway 侧车）：确认它的部署版本不早于 80fec8dc；如果那边手动设了 `RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS=55`，改成 110 或删掉。
