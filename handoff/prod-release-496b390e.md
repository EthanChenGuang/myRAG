# Production release checklist: main 496b390e (trains 69–86)

## 给业主的摘要（中文）

- 发布目标从 `cbe81ee7` 改为 `496b390e0de7fbee0ee8c96591c726417c78a79d`（多了第 84–86 批）。旧清单 `handoff/prod-release-cbe81ee7.md` 作废，以本文件为准。
- 新增内容只有三样：一个数据库迁移 **1033**（让发布大文档时不再超时）、一个应用修复（第 85 批：清除文本里的 NUL 字符、重跑解析时按已发布版本收尾，不含 SQL）、以及 11-05 的记录文件。**没有新的环境变量**。
- 生产库执行顺序：1026 的索引（CONCURRENTLY）→ 1026 → 1028 → 1029 → 1030 → 1031 → 1032 → **1033**。1027 仍然可选，不装。
- 1033 在生产库风险很低：`document_chunks` 目前只有 19 行（1 个文档），建索引和改表选项都是瞬间完成。法务库那一步"把旧行挪一下"的空更新 **生产库不需要**。
- 已知副作用：1033 之后，分数完全相同的结果之间先后顺序可能变；答案和分数不变。
- SQL 全部通过后，由你手动跑 **rag-release-gate**（sha 填上面那个完整值，完整跑），成功后再跑 **promote-production**。
- 上线前照旧核对三件事：Railway 侧车的回调超时（不要留 55）、myrag 项目上 `SITE_RELEASE_BRANCH` 未设置、侧车版本不早于 `80fec8dc`。
- 说明：本文件是只读准备，没有对生产做任何写入，也没有跑发布闸门。

---

Prepared 2026-12-05 (read-only). Nothing here has been run. Target: PROD only, Supabase `ppvywaxrycaxrtrrditl` (myRAG, multi-tenant), Vercel project myrag (myrag.laoxiang.app).
Not for the eval projects (medical `fsgaeysipkukqoocgzbx`, legal `qxtrsysycjypvnamozzt`, finance `muqcvcufvtfwhmrhqdjc`); they have their own records.

Release commit: `496b390e0de7fbee0ee8c96591c726417c78a79d` (Merge PR #215, train 86). Replaces the plan for `cbe81ee7` (`handoff/prod-release-cbe81ee7.md`).
Last prod live SQL: train 68 (1025 + 0410 re-run), record `handoff/train68-live-applied.md` on `ops/orchestrator-briefs`.

## 0. What moved since the cbe81ee7 plan (cbe81ee7 → 496b390e, 30 files)

| Train | Content | SQL | Env |
|---|---|---|---|
| 84 (PR #213) | `supabase/migrations/1033_publish_hot_flip.sql` (new, blob 9a33b13f); tests `publish-hot-flip`, `live-profile-filter`, `schema-equality`; tie-order references re-recorded (characterization chat/embed/voice/voice-v2-default, `defaults-equal-phase53.reference.json`); AGENTS.md rule for 1033; debug record and `train84-live.sql` | 1033 | none |
| 85 (PR #214) | App fix `fix/finance-ingest-22p05`: `src/lib/rag/ingest/nul-text.ts` (new) strips U+0000 from parse output and writer content (Postgres 22P05); `callbacks/parse-external.ts` and `callbacks/advance.ts` settle a re-run parse from its already published version (409 `job_settled` instead of a dead refusal); `runner.ts`, `stages/parse.ts`, `writer.ts`; four test files | none (debug record: "no SQL changed; 1034 not claimed") | none |
| 86 (PR #215) | 11-05 records only: `.planning/phases/11-finance-domain-site/11-05-*`, `eval/reports/phase-11-live/*`, live-migration log | none | none |

Checked for anything else:
- `supabase/`: exactly one file added (1033); no existing migration or setup file edited, so no re-run rule fires and 0410 is unchanged.
- `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js`: no diff. No `process.env` line added anywhere under `src/`.
- `rag-sidecar/`, `voice-agent/`, `baileys-whatsapp/`, `config/`, `package.json`, `vercel.json`: no diff. The sidecar needs no new build for trains 84–86; the 409 `job_settled` answer is an ordinary refusal to the existing sidecar.

## 1. Migrations to apply on prod (after train 68)

Eight new files since train 68; seven are applied, 1027 stays optional.

| # | File (blob at 496b390e) | Train | Purpose | Re-run rule (AGENTS.md / file header) |
|---|---|---|---|---|
| 1026 | `1026_medical_lexical_latency.sql` (073b67d3) | 70 | Live-profile test in the lexical queries of `hybrid_search_chunks` (0936 body) and `rag_bm25_search_chunks` (0938 body) plus partial index `idx_document_chunks_live_profile`. Same rows returned. | Precheck 55000 unless 0936 + 0938 are live. After re-running 0936 or 0938, re-run 1026. **Applying 1026 after 1033 means re-running 1033.** |
| 1027 | `1027_chunking_profile_retire_purge.sql` (cc0113e2) | 80 (09-01) | Operator CLI functions for `rag:chunking usage/retire/hold/release/purge`. | Redefines nothing; no re-run rule. Optional (below). |
| 1028 | `1028_ingest_retry_resume.sql` (a8f44860) | 75 | `rag_set_document_fields` mirrors only differing rows; `rag_retry_ingestion_job` resumes a failed version. | After re-running 0310, 0314, 0319, 0353, 0422, 0425, 0801 or a setup file: 1028 then 1029. Never 1028 alone. |
| 1029 | `1029_ingest_writer_guards.sql` (c7404fb6) | 76 | Status-transition guard (22023 `invalid_status_transition`); `rag_mark_document_failed` no-op on deleted/failed. | Right after 1028. |
| 1030 | `1030_ingest_fail_keeps_deleted.sql` (94835b61) | 77 | Deleted versions stay deleted; retry refuses them. | After 1029. |
| 1031 | `1031_large_version_writer_timeouts.sql` (7f58400a) | 80 | `SET statement_timeout='60s'` on 14 whole-version writers. | After 1028–1030. |
| 1032 | `1032_whole_version_writer_timeouts.sql` (20ede5a8) | 83 | 60 s on 15 more writers; paged rebuild/rollout; new `rag_rollout_rebuild_sync_page(uuid)`. | After 1031. |
| **1033** | `1033_publish_hot_flip.sql` (9a33b13f) | 84 | `document_chunks` `fillfactor = 50`; `idx_document_chunks_tenant_current_id` (1022) becomes `(tenant_key, id) WHERE embedding IS NOT NULL AND id IS NOT NULL`; `idx_document_chunks_live_profile` (1026) becomes `(tenant_key, chunking_profile_id) WHERE lexical_tsv IS NOT NULL`; stops with 55000 if any other index on `document_chunks` names `is_current` or `status`. No function, grant or 0410 delta. | Precheck 55000 unless `document_chunks` and `rag_publish_document_version(uuid, text)` exist. After re-running 1022 or 1026 on a database where the index was dropped, or applying 1026 after 1033, re-run 1033. No later index on `document_chunks` may name `is_current` or `status`. |

Blob ids for 1026–1032 are unchanged from the cbe81ee7 plan (verified with `git rev-parse 496b390e:supabase/migrations/<file>`).

### 1027 on prod: may it stay unapplied?

Yes, unchanged from the old plan. Owner chose `not-now` in 09-01. Its eight functions are called only by the operator CLI `src/lib/rag/chunking/cli.ts`; without 1027 those commands fail against prod with PGRST202 and nothing else changes. Its one index is on `rag_dup_clusters`, not on `document_chunks`, so it does not interact with 1033.

## 2. Prod state (read-only, 2026-12-05)

Carried from the cbe81ee7 plan (same day, catalog SELECTs): 1026–1032 not live; prerequisites for 1026, 1031 and 1032 present; Postgres 17.11, pgvector 0.8.0, 768 public functions.

Added for 1033, one catalog and count SELECT on prod (through the Supabase connector; the Management API read-only route `/v1/projects/ppvywaxrycaxrtrrditl/database/query/read-only` answered "account does not have the necessary privileges" from this session, so it could not be used; no service-role key was used):

- `document_chunks`: **19 rows** (count and reltuples), 1 row in `documents`, largest version 19 chunks; all 19 have a vector and a `lexical_tsv`. Heap 112 kB, total with indexes 1,576 kB, 19 indexes.
- `reloptions` null (fillfactor 100, the default).
- `idx_document_chunks_tenant_current_id` is **absent** on prod, so migration 1022 looks unapplied there (not verified further; a second catalog read was not run). `idx_document_chunks_live_profile` absent (1026 not applied yet).
- No index on `document_chunks` names `is_current` or `status` today, so 1033's final check will pass; step 1 below adds the 1026 index, which does name them, and step 8 redefines it.
- `rag_publish_document_version(uuid, text)` exists, so 1033's precheck passes.

Consequence of the missing 1022 index: 1033 creates `idx_document_chunks_tenant_current_id` itself, in its new definition. If 1022 is applied on prod later, its `CREATE INDEX IF NOT EXISTS` finds the name and keeps the 1033 definition; no 1033 re-run is needed in that case. Whether 1018/1020/1022 (fine-tune export, `RAG_FINETUNE=off` on prod) should be applied is outside this release; check at the desk preflight (step 0b).

## 3. Apply script (owner desk, prod, one step at a time)

Rules: prod `ppvywaxrycaxrtrrditl` only; each file is read from `origin/main` at `496b390e` and sent as **one batch** (the files carry their own BEGIN/COMMIT); check the blob id first (`git rev-parse 496b390e:supabase/migrations/<file>`); owner approves each write; stop on any error. No row goes to `supabase_migrations.schema_migrations` (same as train 68). Steps 1 and 8a must not be wrapped in a transaction (CONCURRENTLY).

```sql
-- ===== Step 0: pre-check (read-only). Expect: lpf false x2, idx 0, timeouts 0, sync_page false.
SELECT p.proname, pg_catalog.strpos(p.prosrc, 'live-profile-filter') > 0 AS lpf
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks');
SELECT (SELECT count(*) FROM pg_index WHERE indexrelid::regclass::text = 'idx_document_chunks_live_profile') AS idx,
       (SELECT count(*) FROM pg_proc WHERE proname = 'rag_publish_document_version'
          AND array_to_string(proconfig, ',') LIKE '%statement_timeout%') AS timeouts,
       to_regprocedure('public.rag_rollout_rebuild_sync_page(uuid)') IS NOT NULL AS sync_page;

-- ===== Step 0b: 1033 preflight (read-only). Expect today: reloptions null, chunks 19, tenant_current_id null,
--        live_profile null, blocking 0. If chunks is above ~50,000, keep to the CONCURRENTLY path of step 8a strictly.
SELECT (SELECT reloptions FROM pg_class WHERE oid = 'public.document_chunks'::regclass) AS reloptions,
       (SELECT count(*) FROM public.document_chunks) AS chunks,
       pg_size_pretty(pg_total_relation_size('public.document_chunks')) AS total_size,
       (SELECT pg_get_indexdef(pg_catalog.to_regclass('public.idx_document_chunks_tenant_current_id'))) AS tenant_current_id,
       (SELECT pg_get_indexdef(pg_catalog.to_regclass('public.idx_document_chunks_live_profile'))) AS live_profile,
       (SELECT count(*) FROM pg_index i WHERE i.indrelid = 'public.document_chunks'::regclass
          AND pg_get_indexdef(i.indexrelid) ~ '\m(is_current|status)\M') AS blocking_indexes,
       to_regprocedure('public.rag_publish_document_version(uuid, text)') IS NOT NULL AS publish_fn;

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
-- check 6-7: expect missing_60s = 0, names_found = 35, sync_page true
SELECT count(*) FILTER (WHERE NOT array_to_string(proconfig, ',') LIKE '%statement_timeout=60s%') AS missing_60s,
       count(DISTINCT proname) AS names_found,
       to_regprocedure('public.rag_rollout_rebuild_sync_page(uuid)') IS NOT NULL AS sync_page
FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN ('rag_apply_document_attributes','rag_approve_upload','rag_clear_provisional','rag_confirm_supersession','rag_connector_apply_access','rag_hold_document_for_review','rag_import_document_attributes','rag_mark_document_failed','rag_mark_provisional','rag_publish_deferred_ingestion_job','rag_publish_document_version','rag_rebuild_activate','rag_rebuild_rollback','rag_reject_upload','rag_release_quarantine','rag_release_quarantine_reasons','rag_retry_ingestion_job','rag_rollout_finish','rag_rollout_rebuild_publish_tenant','rag_rollout_rebuild_restore_tenant','rag_rollout_rebuild_sync','rag_rollout_rebuild_sync_page','rag_rollout_rollback','rag_rollout_set_tenant','rag_rollout_start','rag_set_document_access_groups','rag_set_document_attributes','rag_set_document_effective_dates','rag_set_document_fields','rag_set_document_scopes','rag_set_upload_scopes','rag_soft_delete_document','rag_undo_supersession','rag_write_chunks','rag_write_profile_chunks');
-- role settings unchanged:
SELECT rolname, rolconfig FROM pg_roles WHERE rolname IN ('authenticator', 'service_role', 'authenticated', 'anon');

-- ===== Step 8a: 1033 index redefinitions, built CONCURRENTLY first (builder's note for finance/medical/prod; header of 1033).
--        Each statement is its own call, no BEGIN. After this, the 1033 file finds the new definitions and only sets fillfactor.
-- (i) live_profile: new definition under a temporary name, drop the old one, rename.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_document_chunks_live_profile_1033
  ON public.document_chunks (tenant_key, chunking_profile_id)
  WHERE lexical_tsv IS NOT NULL;
SELECT indexrelid::regclass, indisvalid FROM pg_index
WHERE indexrelid = 'public.idx_document_chunks_live_profile_1033'::regclass;      -- expect indisvalid = true before going on
DROP INDEX CONCURRENTLY IF EXISTS public.idx_document_chunks_live_profile;
ALTER INDEX public.idx_document_chunks_live_profile_1033 RENAME TO idx_document_chunks_live_profile;
-- (ii) tenant_current_id: absent on prod today (step 0b), so build it directly under its own name in the 1033 definition.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_document_chunks_tenant_current_id
  ON public.document_chunks (tenant_key, id)
  WHERE embedding IS NOT NULL AND id IS NOT NULL;
--      Only if step 0b showed it present with a predicate naming is_current/status, use the same three moves instead:
--      CREATE INDEX CONCURRENTLY idx_document_chunks_tenant_current_id_1033 ON public.document_chunks (tenant_key, id)
--        WHERE embedding IS NOT NULL AND id IS NOT NULL;
--      DROP INDEX CONCURRENTLY IF EXISTS public.idx_document_chunks_tenant_current_id;
--      ALTER INDEX public.idx_document_chunks_tenant_current_id_1033 RENAME TO idx_document_chunks_tenant_current_id;
-- check: both valid, neither definition names is_current or status
SELECT c.relname, i.indisvalid, pg_get_indexdef(i.indexrelid) AS def
FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
WHERE c.relname IN ('idx_document_chunks_live_profile', 'idx_document_chunks_tenant_current_id');

-- ===== Step 8b: paste supabase/migrations/1033_publish_hot_flip.sql (9a33b13f) as one batch
--        (sets fillfactor 50; both index branches are no-ops after 8a; final check raises 55000 if an index still names the columns)
-- check: {fillfactor=50}; tenant_current_id "... (tenant_key, id) WHERE ((embedding IS NOT NULL) AND (id IS NOT NULL))";
--        live_profile "... (tenant_key, chunking_profile_id) WHERE (lexical_tsv IS NOT NULL)"; blocking_indexes 0
SELECT (SELECT reloptions FROM pg_class WHERE oid = 'public.document_chunks'::regclass) AS reloptions,
       (SELECT pg_get_indexdef('public.idx_document_chunks_tenant_current_id'::regclass)) AS tenant_current_id,
       (SELECT pg_get_indexdef('public.idx_document_chunks_live_profile'::regclass)) AS live_profile,
       (SELECT count(*) FROM pg_index i WHERE i.indrelid = 'public.document_chunks'::regclass
          AND pg_get_indexdef(i.indexrelid) ~ '\m(is_current|status)\M') AS blocking_indexes,
       (SELECT count(*) FROM pg_index i WHERE i.indrelid = 'public.document_chunks'::regclass AND NOT i.indisvalid) AS invalid_indexes;

-- ===== Step 9 (optional, only if the owner says 1027 now): paste 1027_chunking_profile_retire_purge.sql (cc0113e2)
-- check: 4 columns, 8 functions service_role only
SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'chunking_profiles'
  AND column_name IN ('retired_at', 'retired_by', 'hold_reason', 'held_at');

-- ===== Step 10: refresh PostgREST schema cache (1031/1032 also do it): NOTIFY pgrst, 'reload schema';
-- ===== Final: 0 public functions callable by anon/authenticated that were not before; compare with train 68:
--        768 public functions before; new ones come only from 1032 (rag_rollout_rebuild_sync_page) and, if applied, 1027 (8).
--        1033 adds no function.
```

Note on steps 6–7: before the apply, prod has 7 functions with `statement_timeout=120s` (profile and binding activate/rollback, `rag_finetune_clear_slot`); none overlaps the 1031/1032 list and they stay as they are.

### 1033 on prod: locks, duration, side effects

- **Size.** 19 chunk rows, 1,576 kB with indexes (section 2). Every build in step 8a is a few milliseconds.
- **Locks in step 8a.** `CREATE INDEX CONCURRENTLY` and `DROP INDEX CONCURRENTLY` take SHARE UPDATE EXCLUSIVE: reads and writes on `document_chunks` continue; each waits for transactions that are open on the table to finish, so do not run it while a long ingest transaction is open. `ALTER INDEX … RENAME` takes SHARE UPDATE EXCLUSIVE on the index (Postgres 12 and later) and is instant. A CONCURRENTLY build that fails leaves an invalid index: drop it with `DROP INDEX CONCURRENTLY` and repeat (the `indisvalid` checks catch it).
- **Window between drop and rename (step 8a i).** For those moments no index is named `idx_document_chunks_live_profile`; the lexical queries stay correct (the planner can already use `…_1033`, whose predicate their `lexical_tsv` test implies) and nothing fails.
- **Locks in step 8b.** `ALTER TABLE … SET (fillfactor = 50)` takes SHARE UPDATE EXCLUSIVE and rewrites nothing. After 8a the file's `DROP INDEX` / `CREATE INDEX` branches do not run. If 8a were skipped, the file's plain `DROP INDEX` and `CREATE INDEX` take ACCESS EXCLUSIVE and SHARE locks on `document_chunks` (writes, and for the drop also reads, wait) for the length of a btree build: the header measures seconds for about 60k rows, and it would be milliseconds at 19 rows. The plan still uses 8a so the step is safe whatever the table holds at apply time.
- **Duration risk as prod grows.** None today. The fix exists because a flip of a large version re-inserted every row into HNSW (about 15 ms a row on legal at about 60k vectors); prod has no version above 19 chunks.
- **Storage.** Pages of `document_chunks` written from now on are half full, so the heap grows about twice as fast as before (legal: heap 165 MB of a 1.17 GB relation; the HNSW and GIN indexes dominate). Negligible on prod now.
- **Known side effect: tie order.** With fillfactor 50, rows land on other heap pages, so candidates with exactly equal scores can come back in another physical order. Train 84 re-recorded the test references for this and checked them item by item: score sequences, refusal decisions and answers are unchanged; only ids inside equal-score groups swap (two voice-v2 items moved pool-normalized scores by at most 4.7e-5 because the tie at the pool cutoff changed; rank 1 stays 1.0). On prod the 19 existing rows keep their pages, so nothing moves until new documents are written.
- **Plans.** `idx_document_chunks_live_profile` now also holds rows of non-current versions of the live profiles; the lexical queries keep `is_current` and `status` in their WHERE and filter those on the heap. Same rows returned.
- **Order with the app.** 1033 changes a storage option and two index definitions only (no function, grant or app code): safe before or after the deploy. Keep it in the SQL block before the app, with the rest.

### Does the no-op UPDATE step apply to prod?

No. Sections (0), (3) and (4) of `train84-live.sql` (nine `UPDATE … SET status = c.status` statements of at most 400 rows) move the rows of legal's A02 version 3, a 3,284-chunk version written on full pages before 1033 whose publish was pending. They name a legal document id and apply to legal only. Prod has one 19-chunk document, already published; it has no pending large publish, and a later re-version of it flips 19 rows the old way at no measurable cost. Rows written after 1033 get half-full pages by themselves. Run nothing from sections (0), (3), (4) or (5) on prod.

Rollback (only if needed): 1033 → `ALTER TABLE public.document_chunks RESET (fillfactor);` (no rewrite); the old index predicates need not come back (the new ones serve the same queries), and re-running 1022 or 1026 will not restore them because the names exist. 1026 → re-run 0932, 0936, 0938 in that order, then `DROP INDEX CONCURRENTLY IF EXISTS public.idx_document_chunks_live_profile`. 1028–1030 → re-run the files that defined the previous bodies (0801, 0422, 0425, 0810), and roll the app back too. 1031/1032 timeouts → `ALTER FUNCTION … RESET statement_timeout`.

## 4. App deploy prerequisites

Order: SQL (section 3) **before** the app. Reason (unchanged): the app calls `rag_rollout_rebuild_sync_page` after rollout actions and maps 1029/1030 refusals to 409 `writer_refused`; a missing function is not tolerated (only reachable with `RAG_ROLLOUTS=true`, off on prod, but keep the order). Trains 84–86 add no ordering constraint: 1033 is order-free and the train 85 fix has no SQL.

Environment (names and defaults only):
- No new env variable in cbe81ee7 → 496b390e (section 0), and none the prod app needs from trains 69–83.
- **Pre-release check 1, sidecar callback timeout.** `RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS` default changed 55 → 110 in train 82 (sidecar-side). If the Railway sidecar service sets it explicitly to 55, change it to 110 or remove it.
- **Pre-release check 2, `SITE_RELEASE_BRANCH` unset.** `vercel.json` `ignoreCommand` is `bash deploy/vercel-ignore-build.sh`. With `SITE_RELEASE_BRANCH` unset on the myrag project the script always builds. If it is set on myrag, production builds come only from that branch: check the project env names before deploying.
- `RAG_SECTION_PATH_FIT` (default `false`) is off on prod: byte-identical chunking.

**Pre-release check 3, sidecar build.** Railway `docling-sidecar` (`Dockerfile.railway`) changed in trains 78, 81 and 82. If prod's ingest uses the Railway sidecar (`RAG_INGEST_ASYNC=on` / worker on), confirm the serving build is from main ≥ `80fec8dc` (train 82) on its deployment page. Trains 84–86 do not touch `rag-sidecar/`, so 80fec8dc remains the floor. Not needed for chat/embed/voice.

Behaviour changes on prod with defaults (after SQL + app):
- Lexical leg (prod runs `RAG_PIPELINE=v2` with `RAG_LEXICAL_SEARCH=true` per ledger 2026-11-26 22:25Z): same rows, faster plan (1026); tie order among equal scores may change once new rows are written (1033).
- Ingest writers: refused status moves raise 22023 (1029); deleted versions stay deleted (1030); admin retry resumes the failed version (1028); large-version writers get 60 s (1031/1032); rebuild activate/rollback work in pages; a publish flips rows in place (1033).
- Ingest app (train 85): U+0000 in parsed text is stripped before chunk writes instead of failing with 22P05; a parse re-run for a job whose version is already published closes the job (409 `job_settled`) instead of leaving it failed.
- No change to strict refusal, webSearch/Exa, `source_images`, `{{context}}`, voice or embed paths.

## 5. Release flow (AGENTS.md, Phase 5.3)

1. Owner desk applies section 3 on prod, with the read-backs, and records `handoff/prod-496b390e-live-applied.md`.
2. Owner runs **rag-release-gate** by hand: GitHub → Actions → rag-release-gate → Run workflow, `sha = 496b390e0de7fbee0ee8c96591c726417c78a79d`, `override_reason` empty, **full run** (carry-forward is off while `max_age_days` is null; set `full_run` to make it explicit; expect model cost). It must post commit status `rag-release-gate = success`; `skipped` or `failed` both block.
3. Owner runs **promote-production**: Actions → promote-production → Run workflow, `sha` = the same full sha. Precondition: a production deployment of 496b390e exists in Vercel and is staged (not yet assigned to myrag.laoxiang.app); if Vercel has none, create it first (earlier trains used the Vercel connector `create_deployment` with gitSource ref main, sha).
4. After promote: site 200, a chat smoke (one strict-mode knowledge question, one out-of-scope question → "information not available"), and Vercel runtime errors empty for 10 minutes.

## 6. 业主步骤（中文）

1. 上线前先核对三件事：Railway 侧车没有把 `RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS` 设成 55（是的话改成 110 或删掉）；Vercel myrag 项目没有设置 `SITE_RELEASE_BRANCH`；侧车部署版本不早于 `80fec8dc`。
2. 在业主桌面会话里说「生产库应用 1026、1028–1033」；会话按第 3 节逐步执行，每一步写入前都等你确认。顺序：1026 索引 → 1026 → 1028 → 1029 → 1030 → 1031 → 1032 → 1033（先 8a 并发建索引，再 8b 粘贴 1033 文件）。1027 不装，要装时另说「生产库装 1027」。
3. 每步都有只读核对；任何一步报错就停下，不继续。法务库那几条"空更新挪行"的语句不要在生产库跑。
4. SQL 全部通过后，打开 GitHub → Actions → **rag-release-gate** → Run workflow，sha 填 `496b390e0de7fbee0ee8c96591c726417c78a79d`，override 留空，完整跑。等状态变成 success（skipped 也算失败）。
5. 再打开 Actions → **promote-production** → Run workflow，填同一个 sha。前提：Vercel 里已有这个 sha 的生产部署（未上线状态）；没有的话先让我们建一个。
6. 上线后看一下网站能打开、问一个库里有的问题和一个库里没有的问题（应回答"信息不可用"）。
