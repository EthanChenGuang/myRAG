# Run sheet: migrations 1051, 1052, 1053 on the four sites

Written 2026-12-14 on branch `plan/scale-rollout` (base `main` at `f39932c5`). Planning only: no code, no hosted database call, nothing
spent. Every SQL text below is shown, not run. Every write to a site and every deployment value is the owner's, after the report and the
owner's go typed in the executing session (the rules of `12-RUNSHEET-LIVE.md`, "Common rules", apply unchanged: target check first, one
file per Management API request, nothing `CONCURRENTLY` through the API, disk read before every write step).

Marks: **[REPO]** read from a file here, **[DERIVED]** arithmetic on those, **[NOT MEASURED]** nobody has measured it on that site.

## 0. 结论（给 owner）

1. 四个站点都可以先只“装上”1051、1052、1053（开关默认关，搜索结果不变）。真正需要建部分索引并打开 `dense_profile_scope` 的，今天只有
   **medical**（一个 HNSW 索引里有两套切块方案）。legal、finance、general 只有一套方案：建 legacy 部分索引等于把全量索引再建一遍，
   多占约 0.35 GB、写入慢一倍、搜索没有任何变化，所以现在不建、不开。
2. 1052 在 legal 和 finance 上不是“几秒钟的迁移”：副本表各有约 4.2 万行，迁移在一个事务里给每一行补 `chunking_profile_id`，
   这期间副本表被 ACCESS EXCLUSIVE 锁住，`document_chunks` 被 SHARE ROW EXCLUSIVE 锁住（所有写入等待）。最坏约 28 分钟，
   超过 Management API 的 2 分钟上限。本文给出“先分批预填、再跑迁移文件”的做法（第 4 节），锁只持续毫秒级。
3. 1052 不能落在某个站点 S12-3 的 float4 读数和 halfvec 读数之间。finance：先把 S12-3 的结论行记下来；legal：S12-3 整个做完再装，
   或者先装再整个做 S12-3，二选一。
4. finance 的 1051 和两个租户索引由 11-21 修订 5 负责（W-21-3、W-21-4），本文不重复，只规定 1052、1053 排在它后面。
5. 顺序建议：medical → finance → legal → general（生产库，最后做，需要 owner 在会话里点名）。

## 1. What the three files do, and what they cost when applied

| File | Effect with the switch off (no `dense_profile_scope` row) | Locks while applying | Needs |
|---|---|---|---|
| `1051_dense_profile_scope.sql` | none: the dense query text is the 1048 text [REPO file header] | a moment of ACCESS EXCLUSIVE on `rag_runtime_settings` (the check constraint is replaced; the search functions read that table for the 1044 fallback rows, so a search waits milliseconds); catalog locks for the in-place rewrite of `hybrid_search_chunks` | 1044 and the 1048 body (so 1047 before it) |
| `1052_halfvec_profile_scope.sql` | none for search. Adds `rag_chunk_halfvec.chunking_profile_id` (NOT NULL), two triggers, backfills every copy row | **ACCESS EXCLUSIVE on `rag_chunk_halfvec` and SHARE ROW EXCLUSIVE on `document_chunks` (the follow trigger is created before the backfill) from the first statement to COMMIT**: every write to `document_chunks` waits, reads go on; a deployment on `RAG_DENSE_STORAGE=halfvec` waits on the copy | 1047 and 1051 |
| `1053_legacy_dense_profile_scope.sql`, then `.single-tenant.sql` or `.multi-tenant.sql` | none: each legacy RPC runs its 1049 query | catalog locks only (`CREATE OR REPLACE`) | 1051 and the 1049 bodies (`p_dense_storage`) |

Length of the 1052 backfill [DERIVED, NOT MEASURED]: the copy value (3,076 bytes) is stored out of line, so the UPDATE writes a small heap
tuple and keeps the stored vector. If the new tuple fits its page (HOT), no index is touched and 42k rows take seconds. If it does not
(pages of a table filled by one sweep are full), every row is re-inserted into `rag_chunk_halfvec_hnsw`: W12-1 measured about 20 s per 500
rows on Micro on both sites [REPO `12-LIVE-RECORD.md`], so up to about 28 minutes, and the copy index roughly doubles (169 MB and 174 MB
today) until a VACUUM. Plan for the worst case. Section 4 avoids the long lock.

## 2. Order against Phase 12 (S12-3, S12-4) and plan 11-21

Rules, for every site:

- **R-1.** 1052 never lands between a site's S12-3 float4 reading and its halfvec reading (steps 1 to 3 of S12-3 in `12-RUNSHEET-LIVE.md`).
  The same holds for a partial index build and for the switch: the four dense arms and both eval-route runs are taken in one index state.
  The Phase 12 record names it: `S12-3 <slug>: taken before 1052 | after 1052`, `float4 ANN arm index: full | profile | tenant`.
- **R-2.** 1051 and 1053 change no query text while the switch is off, so they are not bound by R-1; they are still applied in the same
  sitting as 1052 to keep one catalog read per site.
- **R-3.** S12-4 (the site's `RAG_DENSE_STORAGE=halfvec`) does not wait for this sheet and this sheet does not wait for S12-4. If S12-4 is
  already served when the switch is turned on, the copy partial indexes of the serving profiles are built first (section 5); if they are
  missing, 1052 falls back to the shared copy index for that request (no error, no isolation).
- **R-4.** A verdict of S12-3 taken before the switch is not re-read after it. The guard of section 6 is read on the float4 arm and on the
  halfvec arm instead; a `fails` on the halfvec arm puts the site back to `float4` by the S12-4 way back.
- **R-5.** S12-5 (dropping `idx_document_chunks_embedding`) is out of scope: the full index stays on every site. The remaining blockers are
  the list at the end of `.planning/quick/261214-lrp-legacy-rpc-profile/261214-lrp-SUMMARY.md`.

Per site:

| Site | Phase 12 state [REPO `12-LIVE-RECORD.md`] | Where 1051 to 1053 go |
|---|---|---|
| medical | none of 1047 to 1050; not in the record (plan 08.1-32 writes there) | after 08.1-32 releases the site: S12-1 (the prerequisite files, its own go) → 1051, 1052 (copy empty: instant), 1053 + mode file → legacy partial index → guard → switch on. W12-1 and S12-3 on medical come later and are taken wholly in the final index state |
| finance | 1044 to 1050 applied; W12-1 done (42,167 copy rows, `ready`); S12-3 reported done, verdict line not yet pasted | 1. the S12-3 verdict line is recorded (a re-read, if one is needed, is taken whole first, and per Revision 5 section 7 either before W-21-4 or after `G10-10: PASS`). 2. Revision 5 runs as written: W-21-3 (1051), W-21-4 (tenant indexes), OS-21-1, `G10-10: PASS`. 3. then 1052 (pre-fill, section 4) and 1053 + multi-tenant file, then `dense guard R (after 1052)` as Revision 5 rule G10-10 (d) asks. Nothing of this sheet runs between the start of OS-21-1 and `G10-10: PASS` |
| legal | 1040, 1041, 1044 to 1050 applied (09-33 S33-1); W12-1 done (41,878 copy rows, `ready`); S12-3 waiting on the owner's machine | recommended: S12-3 whole first, then 1051, 1052 (pre-fill), 1053 + multi-tenant file. Alternative: the three files first (with the VACUUM of section 4), then S12-3 whole. Never in between |
| general (production `ppvywaxrycaxrtrrditl`) | not touched by Phase 12; state not recorded [NOT MEASURED] | last. Pre-checks only until the owner names the production ref in the session. Needs the S12-1 prerequisite files first, which is its own decision |

## 3. Pre-checks at the owner's desk (read-only)

Sent by the session with `read_only: true` (medical, legal, finance: Management API; general: the Supabase connector's `execute_sql`).
Counts, sizes and hashes only: no tenant key, no row text. Record lines go to a `## <slug>` section of a live record next to this file.

**C0 target and disk.** `GET /v1/projects` (the ref equals the site's), `GET /v1/projects/<ref>/config/disk/util`, latest backup time.
Line: `target check <slug>: passed <UTC>`; `disk <slug>: <bytes> free of <bytes>`; `backup note <slug>: <time>`.

**C1 catalog and settings.**

```sql
WITH f AS (SELECT p.proname, p.prosrc, coalesce(array_to_string(p.proconfig, ','), '') AS cfg,
                  pg_get_function_identity_arguments(p.oid) AS args
           FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public')
SELECT json_build_object(
 'mode', CASE WHEN EXISTS (SELECT 1 FROM f WHERE proname = 'match_documents_by_workspace') THEN 'multi-tenant' ELSE 'single-tenant' END,
 '1044', to_regclass('public.rag_runtime_settings') IS NOT NULL,
 '1046', EXISTS (SELECT 1 FROM f WHERE proname = 'hybrid_search_chunks' AND cfg LIKE '%statement_timeout=15s%'),
 '1047', to_regclass('public.rag_chunk_halfvec') IS NOT NULL,
 '1048', EXISTS (SELECT 1 FROM f WHERE proname = 'hybrid_search_chunks' AND args LIKE '%p_dense_storage%'),
 '1049', EXISTS (SELECT 1 FROM f WHERE proname IN ('match_documents_by_workspace', 'match_document_chunks') AND args LIKE '%p_dense_storage%'),
 '1050', EXISTS (SELECT 1 FROM f WHERE proname = 'rag_halfvec_convert_batch'),
 '1051', EXISTS (SELECT 1 FROM f WHERE proname = 'hybrid_search_chunks' AND prosrc LIKE '%dense-profile-scope%'),
 '1052', EXISTS (SELECT 1 FROM f WHERE proname = 'hybrid_search_chunks' AND prosrc LIKE '%dense-profile-scope-halfvec%'),
 '1053', EXISTS (SELECT 1 FROM f WHERE proname IN ('match_documents_by_workspace', 'match_document_chunks')
                 AND args LIKE '%p_dense_storage%' AND prosrc LIKE '%dense-profile-scope%'),
 'hsc_overloads', (SELECT count(*) FROM f WHERE proname = 'hybrid_search_chunks'),
 'pgvector', (SELECT extversion FROM pg_extension WHERE extname = 'vector'),
 'shared_buffers', current_setting('shared_buffers'),
 'maintenance_work_mem', current_setting('maintenance_work_mem'),
 'max_parallel_maintenance_workers', current_setting('max_parallel_maintenance_workers')) AS c1;
-- only where 1044 reads true:
SELECT key, value FROM public.rag_runtime_settings ORDER BY key;
```

Line: `catalog C1 <slug>: mode <m>, lacking <files>, scope row <none|on|off>, pgvector <v>, shared_buffers <MB>`.
`pgvector` below 0.8 on a site: the 1053 block still runs but without iterative scan; record it.

**C2 vectors by profile and tenant** (a sequential pass over `document_chunks`; on medical run it in a quiet minute).

```sql
SELECT chunking_profile_id,
       count(*) FILTER (WHERE embedding IS NOT NULL) AS vectors,
       count(*) FILTER (WHERE embedding IS NOT NULL AND is_current AND status = 'ready') AS served_ready,
       count(*) FILTER (WHERE embedding IS NOT NULL AND is_current AND status = 'variant') AS variant,
       count(DISTINCT tenant_key) FILTER (WHERE embedding IS NOT NULL) AS tenants
FROM public.document_chunks GROUP BY 1 ORDER BY 2 DESC;
SELECT left(md5(tenant_key), 8) AS tenant_hash, chunking_profile_id, count(*) AS vectors
FROM public.document_chunks WHERE embedding IS NOT NULL GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 20;
SELECT max(n) AS largest_version_vectors
FROM (SELECT document_id, count(*) AS n FROM public.document_chunks WHERE embedding IS NOT NULL GROUP BY 1) s;
```

Line: `vectors C2 <slug>: <profile> <vectors> (<tenants> tenants), ...; largest tenant share <pct>; largest version <n>`.
This reading decides section 5 (which indexes) and section 8 (which writer budget is at risk).

**C3 HNSW indexes and their use.**

```sql
SELECT t.relname AS tbl, c.relname AS idx, pg_relation_size(i.indexrelid) AS bytes, i.indisvalid, i.indisready,
       pg_get_expr(i.indpred, i.indrelid) AS predicate, s.idx_scan
FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid JOIN pg_class t ON t.oid = i.indrelid
JOIN pg_am am ON am.oid = c.relam LEFT JOIN pg_stat_user_indexes s ON s.indexrelid = i.indexrelid
WHERE am.amname = 'hnsw' AND t.relname IN ('document_chunks', 'rag_chunk_halfvec') ORDER BY 1, 2;
SELECT bool_or(pg_get_indexdef(indexrelid) ~ '\m(is_current|status)\M') AS rule_1033_broken
FROM pg_index WHERE indrelid = 'public.document_chunks'::regclass;
```

**C4 half-precision copy** (only where 1047 reads true).

```sql
SELECT (SELECT json_object_agg(status, n) FROM (SELECT status, count(*) AS n FROM public.rag_halfvec_state GROUP BY 1) s) AS states,
       (SELECT count(*) FROM public.rag_chunk_halfvec) AS copy_rows,
       pg_total_relation_size('public.rag_chunk_halfvec') AS copy_bytes,
       (SELECT n_dead_tup FROM pg_stat_user_tables WHERE relname = 'rag_chunk_halfvec') AS dead;
```

Line: `copy C4 <slug>: <rows> rows, states <json>, <bytes>`. More than 0 rows selects the pre-fill path of section 4.

**C5 quiet check, right before each write step.**

```sql
SELECT count(*) FILTER (WHERE state = 'active' AND now() - xact_start > interval '30 seconds') AS long_tx,
       (SELECT count(*) FROM public.ingestion_jobs
        WHERE status NOT IN ('ready', 'failed', 'quarantined', 'needs_review', 'skipped_duplicate')) AS ingest_open
FROM pg_stat_activity WHERE datname = current_database();
```

(The terminal states are those of migration 0353; the executing session checks the column against the site's catalog before sending
it.) A long transaction or an open ingestion job: the write step waits.

**C6 after 1051 (and after 1052).** `SELECT * FROM public.rag_dense_profile_indexes();`, `SELECT * FROM public.rag_halfvec_profile_indexes();`
(these two run as the owner role inside `BEGIN TRANSACTION READ ONLY`, as W12-1's report did, because the read-only role has no EXECUTE),
or `npm run rag:chunking -- dense-index` on the owner's machine. They print each profile's index state and the `create_sql` / `drop_sql`.

## 4. Apply order and re-run rules

**Prerequisites** (medical, general; only the files C1 reads as lacking, in this order, each its own request): `1044`, `1046`, `1047`,
`1048`, `1049` common, `1049` mode file, `1050`, `0410`. This is step S12-1 of `12-RUNSHEET-LIVE.md` and takes that step's lines and
go; it is listed here because 1051 stops with 55000 without 1044 and the 1048 body, 1052 without 1047, 1053 without 1049.

**The three files** (legal and finance: 1052 after the pre-fill below):

| # | File | Through |
|---|---|---|
| 1 | `supabase/migrations/1051_dense_profile_scope.sql` (finance: this is W-21-3 of Revision 5, not repeated here) | Management API, one request |
| 2 | `supabase/migrations/1052_halfvec_profile_scope.sql` | Management API where C4 reads 0 copy rows, or after the pre-fill; psql (`SET statement_timeout = 0; SET lock_timeout = '5s';`) if the owner chooses the plain file on a filled copy |
| 3 | `supabase/migrations/1053_legacy_dense_profile_scope.sql` | Management API |
| 4 | `supabase/migrations/1053_legacy_dense_profile_scope.<mode>.sql` (mode from C1) | Management API |
| 5 to 8 | re-apply 1051, 1052, 1053 common, 1053 mode once (idempotence) | Management API |

No `0410` re-run is needed after these (`CREATE OR REPLACE` keeps the grants; 1052 revokes its own trigger functions).

**Pre-fill for a filled copy (legal, finance; recommended).** The same statements as the file, split so that no lock outlives a batch.
Each is a write and needs the owner's go; all are idempotent.

```sql
-- P1, once: the column (a moment of ACCESS EXCLUSIVE on the copy; metadata only)
SET lock_timeout = '5s';
ALTER TABLE public.rag_chunk_halfvec ADD COLUMN IF NOT EXISTS chunking_profile_id text;
-- P2, repeated until it reports UPDATE 0 (row locks only; 500 rows a call, each call far below 120 s)
UPDATE public.rag_chunk_halfvec h SET chunking_profile_id = c.chunking_profile_id
FROM public.document_chunks c
WHERE c.id = h.chunk_id
  AND h.chunk_id IN (SELECT chunk_id FROM public.rag_chunk_halfvec WHERE chunking_profile_id IS NULL ORDER BY chunk_id LIMIT 500);
-- P3, read: SELECT count(*) FROM public.rag_chunk_halfvec WHERE chunking_profile_id IS NULL;   -- expect 0
-- P4: the 1052 file. Its UPDATE now changes no row (a row a concurrent writer added during P2 is filled there), SET NOT NULL scans the heap once.
-- P5, psql or SQL editor, not in a transaction: VACUUM (ANALYZE) public.rag_chunk_halfvec;
-- P6, read: rag_halfvec_check for the tenant: 0 missing, 0 orphans, 0 mismatched, index valid (the W12-1 statement).
```

Estimate [DERIVED]: 84 or 85 batches; seconds each if the updates are HOT, up to about 20 s each if not (the W12-1 figure), so 2 to
28 minutes of statement time with search and ingest running; disk up to the size of the copy index again (about 0.17 GB) plus WAL until P5.
Legal has 5.9 GB free and finance about 6.3 GB [REPO]. Time the first batch: it says which case the site is in.

**Catalog read after** (read-only; line `catalog DPS-1 <slug>: ...`):

```sql
WITH f AS (SELECT p.oid, p.proname, p.prosrc, p.proconfig FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public')
SELECT json_build_object(
 'hsc', (SELECT json_agg(json_build_object('scope', prosrc LIKE '%dense-profile-scope%', 'halfvec', prosrc LIKE '%dense-profile-scope-halfvec%', 'cfg', proconfig)) FROM f WHERE proname = 'hybrid_search_chunks'),
 'legacy', (SELECT json_agg(json_build_object('f', proname, 'scope', prosrc LIKE '%dense-profile-scope%', 'cfg', proconfig)) FROM f WHERE proname IN ('match_documents_by_workspace', 'match_document_chunks')),
 'new_fns', (SELECT json_agg(json_build_object('f', proname, 'anon', has_function_privilege('anon', oid, 'EXECUTE'), 'auth', has_function_privilege('authenticated', oid, 'EXECUTE'), 'svc', has_function_privilege('service_role', oid, 'EXECUTE')) ORDER BY proname)
             FROM f WHERE proname LIKE 'rag_dense_%' OR proname LIKE 'rag_halfvec_profile%' OR proname IN ('rag_halfvec_tenant_index', 'rag_chunk_halfvec_profile', 'rag_chunk_halfvec_profile_follow')),
 'copy_column_not_null', (SELECT attnotnull FROM pg_attribute WHERE attrelid = 'public.rag_chunk_halfvec'::regclass AND attname = 'chunking_profile_id'),
 'triggers', (SELECT json_agg(tgname ORDER BY tgname) FROM pg_trigger WHERE tgname IN ('rag_chunk_halfvec_profile', 'rag_chunk_halfvec_profile_follow', 'rag_chunk_halfvec_sync', 'rag_chunk_halfvec_guard')),
 'scope_row', (SELECT value FROM public.rag_runtime_settings WHERE key = 'dense_profile_scope')) AS catalog;
```

Expected: one `hybrid_search_chunks` with both markers and `statement_timeout=15s`; the site's legacy RPC with the marker and 15 s;
`anon` and `auth` false, `svc` true on every new function; column NOT NULL; four triggers; `scope_row` null.

**Re-run rules** [REPO file headers, AGENTS.md]:

- after re-running 1048 or 1044 (or a file whose rule re-runs them: 1026, 1035, 1036, 1043, 1046): re-run 1051, then 1052;
- 1044 with the `dense_profile_scope` row present stops with 23514: delete the row, re-run 1044, 1051, 1052, put the row back (the switch
  is off for those seconds: searches read the full index, nothing fails);
- after re-running 1051: re-run 1052. Re-running 1047 keeps 1052's column and triggers (and still needs 1050 after it);
- after re-running 1049 (common file, then the mode file) and its 0410: re-run 1053 common, then the 1053 mode file;
- the full chain after a 1046 re-run is therefore: 1048, 1049 common, 1049 mode, 0410, 1051, 1052, 1053 common, 1053 mode.

## 5. Which partial indexes, per site

All builds are the owner's, from psql on the direct connection or the session pooler (port 5432), never the Management API or the
transaction pooler, using the `create_sql` that C6 prints:

```sql
SET statement_timeout = 0;
SET maintenance_work_mem = '256MB';          -- Micro and Small; the default 128 MB also works, slower
-- paste create_sql (CREATE INDEX CONCURRENTLY IF NOT EXISTS ... WITH (m = 64, ef_construction = 200) WHERE ...)
-- second session: SELECT phase, blocks_done, blocks_total, tuples_done, tuples_total FROM pg_stat_progress_create_index;
```

then C6 again: `index_valid = true`. An invalid index (a cancelled build): its `drop_sql`, then build again. Lock: SHARE UPDATE
EXCLUSIVE (reads and writes go on). Disk rule: free bytes below the 90% line must exceed twice the estimate plus 1 GB, else the build
waits for the owner to grow the disk.

Sizes use 8.2 KB a float4 vector and 4.1 KB a halfvec vector [REPO measured on three sites]. Build times are [NOT MEASURED] on any hosted
site; the anchors are 61 s for 45k rows locally with 3 workers, and 76 minutes for 461k rows on Micro [REPO].

| Site | Compute, disk [REPO unless marked] | Build now | Size, time, disk | Build later, and when |
|---|---|---|---|---|
| **medical** | Small (2 GB, `shared_buffers` 512 MB); 18 GB disk, 9.4 GB free on 2026-12-08, less now (C0 reads it); 3 tenants with vectors (largest 34,552) | float4 **legacy** partial index (`rag_dense_profile_indexes`, row `legacy`) | about 50k vectors: **0.41 GB**; 10 to 40 min (graph larger than `maintenance_work_mem`, 2 shared vCPUs); disk about 0.8 GB with WAL | `med-c3-struct2048` (about 178k vectors, **1.4 GB**, 30 to 120 min): only when the owner decides to serve or activate it; 1.4 GB does not fit 2 GB of RAM with the rest, so that step comes with a compute or halfvec decision (`VECTOR-SCALE.md` section 4). Per-tenant float4 index: only for a tenant whose guard reading fails with the switch on (section 6). Copy indexes: after medical's W12-1, before its S12-3 |
| **finance** | Micro (1 GB, 256 MB); 8 GB disk, about 6.3 GB free | nothing from this sheet. The two float4 tenant indexes (R, L; 0.36 GB each) are W-21-4 of Revision 5 | Revision 5 section 3 | copy tenant index for R (`rag_halfvec_tenant_index`, about 0.17 GB, 3 to 15 min) and for L (built while L's copy is empty): only if the owner lifts rule G10-10 (d) and enables L for the copy. Profile indexes: when a second chunking profile is created (rule below) |
| **legal** | Micro (1 GB, 256 MB); 8 GB disk, 5.9 GB free; one tenant, 41,878 vectors | nothing, if C2 shows one profile with vectors | – | when a second chunking profile is created (rule below): float4 legacy 0.34 to 0.37 GB, 7 to 30 min; copy legacy 0.17 GB, 3 to 15 min |
| **general** | [NOT MEASURED] (C0 to C3 read it) | nothing until C2 is read | – | by the same rule; on a site with many small tenants no per-tenant index is built for tenants below about 10k vectors (an exact scan through `RAG_EXACT_SCAN_CUTOFF` serves them better) |

**Why nothing is built on a one-profile site.** A legacy partial index there holds the same rows as the full index: same size again on
disk, a second HNSW insert on every vector write, and the search reads an index of the same size as before. It buys nothing until a second
profile's rows enter `document_chunks`.

**Rule for a second chunking profile (any site, later).** Before `npm run rag:rechunk -- --profile <new>` writes its first row:
(1) build the legacy partial index (float4, and the copy's if the site reads the copy); (2) guard and switch on (sections 6, 7);
(3) create the new profile's partial index while it has no rows (the build is instant; rows enter as they are written). `rag:chunking
activate` then passes its `dense_profile_index_missing` / `halfvec_profile_index_missing` gate without a later build. Medical is past step
(3) already (178k rows written), which is why its second-profile index is a real build.

## 6. The guard reading

The probe is the one registered in `11-21-GATES-REVISION-5.md`, section 5 (the product function `hybrid_search_chunks`, 20 stored chunk
vectors of one tenant in a fixed order, dense limit 75, ANN arm with default arguments against the exact arm with
`p_exact_scan_cutoff => 100000`, run twice, the second run read, in a transaction that is rolled back, from psql). Differences here:

- the sample salt is `'dps-<slug>'`; on medical the probe is run once per tenant with vectors (3 runs), since a tenant above 100,000
  vectors would be refused by the exact arm and none is;
- **the switch is read before it is set**: the session setting wins over the row [REPO 1051], so reading G2 runs the same probe after
  `SELECT set_config('rag.dense_profile_scope', 'on', true);` inside its transaction. No other session is affected;
- the index counters are read before and after each run (`pg_stat_user_indexes.idx_scan` of every HNSW index of C3): with the switch on,
  the profile (or tenant) partial index must have advanced and `idx_document_chunks_embedding` must not have, for the ANN arm;
- where the site reads the copy (`RAG_DENSE_STORAGE=halfvec` served), a second ANN arm passes `p_dense_storage => 'halfvec'` and is read
  by the same conditions against the same exact arm.

Readings: **G0** before anything (switch off, no partial index); **G1** after the files and the builds, switch off; **G2** session
switch on; **G3** after the row is `on` (no session setting); **G4** one day later, same hour as G0.

`holds` exactly when:

1. `errors` is 0; the ANN arm reported `ann` and the exact arm `exact`;
2. `rows_median` ≥ 68 and `rows_min` ≥ 68 (nine tenths of the limit);
3. `recall_mean` ≥ 0.95, and not more than 0.02 below the best earlier reading of the site;
4. latency, measured in the database: G1 against G0: `ann_p50_ms` ≤ 1.25 × G0 + 10 ms and `ann_p95_ms` ≤ 1.5 × G0 + 25 ms (the switch
   is off, nothing may move). G2, G3, G4 against G0: the same bounds. Shown beside every reading, not read: `search budget 400 ms:
   within | above` (`eval/config/latency-budgets.json`);
5. G2, G3, G4 only: the index-counter condition above.

Medical is the site where G0 is expected to fail conditions 2 and 4 on its own (median 64 of 75, p50 1,004 ms, p95 1,868 ms at the last
reading [REPO `VECTOR-SCALE.md`]). There G0 and G1 are recorded, not required to hold, and the target of G2 to G4 is the state before the
second profile was built: conditions 1 to 3 and 5, `ann_p50_ms` ≤ 525 and `ann_p95_ms` ≤ 940 (1.25 × the 419 / 751 ms of 2026-12-08). A
medical tenant that fails only condition 2 at G2 gets its per-tenant index (`rag_dense_tenant_index`), then G2 again for that tenant.

**Legacy RPC reading (1053).** On a multi-tenant site with the switch on, `match_documents_by_workspace` keeps ANN and moves to the legacy
partial index: read it with the media or overview path of the site's smoke run (rows returned unchanged in count). On a **single-tenant**
site `match_document_chunks` moves from an exact scan to ANN: before the switch, 20 sample vectors, `match_count` 75, the function once
with the session switch on and once off (exact, today's): recall of on against off ≥ 0.95 mean and the same row count for every sample.
Only general can be single-tenant (C1 reads the mode).

What a `fails` leads to: G1: the files changed something they must not; rollback 1 of section 9 and a finding. G2: the row is not
inserted; if condition 5 failed (the planner did not take the partial index) record the EXPLAIN of one sample and stop. G3 or G4: delete
the row (rollback 2), record, stop.

## 7. When the switch is turned on

```sql
INSERT INTO public.rag_runtime_settings (key, value) VALUES ('dense_profile_scope', 'on')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
```

Effective for every new search at once, no deploy. The owner inserts it only when all of these hold on the site:

1. C2 shows two or more chunking profiles with vectors in `document_chunks` (or the next step is the rechunk that creates the second);
2. C6 shows `index_valid` for `legacy` and for every profile that is active or about to be activated; where the copy is served, the
   same in `rag_halfvec_profile_indexes()`;
3. `G2 <slug>: holds` (every tenant read), and on a single-tenant site the legacy RPC reading holds;
4. no S12-3 reading of the site is open (R-1), and on finance plan 11-21 is past `G10-10: PASS` (Revision 5 keeps the switch off for the
   whole plan);
5. C5 is quiet.

Today that is **medical only**. Legal, finance and general end this sheet with the files applied and no row.

## 8. Write-throughput cost

Every vector written enters every HNSW index whose predicate it matches, inside the writer's own statement [REPO `OWNER-HANDOFF.md`
of quick 261213-oy6]. Status and `is_current` flips are HOT (1033) and insert nothing, so publish, supersede and quarantine are not
affected. Figures: 3.4 ms an insert measured live for float4 (up to 15 ms on Micro), about 40 ms a row measured for the copy write on Micro
during W12-1 (function overhead included).

| Site | HNSW inserts per vector written, today → after this sheet | Effect [DERIVED] |
|---|---|---|
| medical | legacy profile: 1 (full) → 2 (full + legacy); a tenant with its own index: 3. `med-c3-struct2048` rows: 1 → 1 until its index is built, then 2 | ingest, `rag:rechunk`, `rag:reembed` of legacy rows at about half the vector-write rate; a 60 s whole-version write (1031, 1032) holds about 8,800 rows instead of 17,600 (5,900 with a tenant index). C2's `largest version` is compared with that |
| finance | R and L: 2 (full + copy for R) → after Revision 5: 3 for R (full, tenant, copy), 2 for L. This sheet adds nothing while no copy tenant index is built | Revision 5 section 3: about 2.5 minutes over L's ingest |
| legal | 2 (full + copy) → 2 | none now. With a second profile later: 4 for a legacy vector (full, legacy, copy, copy legacy) |
| general | unchanged | none now |

After a build on a site, one timed reading of the largest ordinary write (one ingest batch of the site's usual size) is recorded against
its statement budget: `write reading <slug>: <rows> rows in <s> s (budget 60 s)`. More than 50% of the budget: a finding for the owner
before the next bulk import.

Memory [DERIVED]: medical's search goes from walking a 1.12 GB index to a 0.41 GB one (80% of `shared_buffers`, the stage 1 trigger of
`VECTOR-SCALE.md`: halfvec is the next step there). The full index stays on disk and is still written, so its pages compete for cache
during ingest; a guard reading during a bulk import is the way to see it (the D-n form of Revision 5).

## 9. Rollback

| # | When | Steps |
|---|---|---|
| 1 | a file misbehaves with the switch off | 1053: re-run 1049 common and mode, then 0410. 1052: re-run 1048, then 1051 (removes the halfvec patch); the column and the two triggers may stay (they change no search), or `DROP TRIGGER rag_chunk_halfvec_profile ON public.rag_chunk_halfvec; DROP TRIGGER rag_chunk_halfvec_profile_follow ON public.document_chunks; ALTER TABLE public.rag_chunk_halfvec DROP COLUMN chunking_profile_id;` after dropping every `idx_hv_emb_p_%` index. 1051: re-run 1048 (the 1048 body has no call to `rag_dense_hits_sql`); the functions and the settings key can stay |
| 2 | the switch is on and a reading fails | `DELETE FROM public.rag_runtime_settings WHERE key = 'dense_profile_scope';` The 1048 and 1049 query texts return at once; no deploy |
| 3 | an index is not wanted | its `drop_sql` from psql (`DROP INDEX CONCURRENTLY IF EXISTS ...`), after rollback 2 if the switch was on. With the switch on, dropping a serving profile's float4 index leaves its branch to the full index (slower and shorter, no error); dropping a copy index makes 1052 fall back to the shared copy index |

None of the rollbacks needs a restore; the backup note of C0 is for the record.

## 10. Steps and owner approval lines

Steps per site: **DPS-0** pre-checks (read-only, no approval), **DPS-1** the files (and the pre-fill where C4 has rows), **DPS-2** index
builds, **DPS-3** the switch, **DPS-4** the day-after reading G4 and the write reading. The owner types the line in the executing session;
the session reads it back with the UTC time, as in `12-LIVE-RECORD.md`.

| Site | Line | What it approves |
|---|---|---|
| medical | `go S12-1 medical` (Phase 12's line, with its backup note) | the prerequisite files C1 reads as lacking, and `0410` |
| medical | `go DPS-1 medical` | 1051, 1052, 1053 common, 1053 mode file, one re-apply |
| medical | `go DPS-2 medical legacy` | `CREATE INDEX CONCURRENTLY` of the float4 legacy partial index (about 0.41 GB) from the owner's psql |
| medical | `go DPS-2 medical tenant <hash>` | only if a tenant fails condition 2 at G2: that tenant's partial index |
| medical | `go DPS-3 medical` | the `dense_profile_scope = on` row, after `G2 medical: holds` |
| finance | `go W-21-3`, `go W-21-4` | Revision 5's own lines (1051, the two tenant indexes); not of this sheet |
| finance | `go DPS-1 finance prefill` | P1 and the P2 batches on `rag_chunk_halfvec` (42,167 rows), after the S12-3 verdict line is recorded and `G10-10: PASS` |
| finance | `go DPS-1 finance` | 1052, 1053 common, 1053 multi-tenant, one re-apply, the VACUUM; then `dense guard R (after 1052)` |
| legal | `go DPS-1 legal prefill` | P1 and the P2 batches (41,878 rows), after S12-3 legal is complete (or before it starts) |
| legal | `go DPS-1 legal` | 1051, 1052, 1053 common, 1053 multi-tenant, one re-apply, the VACUUM |
| general | `go DPS-0 general` | reading the production project `ppvywaxrycaxrtrrditl` (read-only), which the Phase 12 rule refuses unless the owner names it |
| general | `go S12-1 general`, then `go DPS-1 general` | the prerequisite files, then the three files; proposed only after medical has run a week with the switch on |

Not approved by any line above: a switch on finance, legal or general; the `med-c3-struct2048` index; any copy index; S12-4 and S12-5.

Outcome lines: `DPS <slug>: files applied, switch off` (finance, legal, general) or `DPS medical: switch on <UTC>, G3 holds, G4 holds`.

## 11. Open points

1. Whether the 1052 backfill is HOT on a filled copy: the first pre-fill batch on legal or finance answers it.
2. Hosted build times for a 0.4 GB float4 HNSW on Small and Micro: the medical build is the first measurement.
3. Whether the hosted planner picks the partial index without help (fixture proof only so far): condition 5 of the guard is that reading.
4. General's mode, tenants and profile counts.
5. Medical's free disk and exact vector counts per profile today.

## Sources

`supabase/migrations/1051_dense_profile_scope.sql`, `1052_halfvec_profile_scope.sql`, `1053_legacy_dense_profile_scope*.sql`,
`1047_halfvec_store.sql`; `AGENTS.md` section 6 ("Half-precision vector storage", "Profile-scoped dense search");
`.planning/research/VECTOR-SCALE.md`; `.planning/quick/261213-oy6-hnsw-profile-isolation/261213-oy6-SUMMARY.md` and `OWNER-HANDOFF.md`;
`.planning/quick/261214-hv1-halfvec-profile-isolation/261214-hv1-PLAN.md`; `.planning/quick/261214-lrp-legacy-rpc-profile/261214-lrp-SUMMARY.md`;
`.planning/proposed/v6.0-domain-sites/phases/12-halfvec-vector-storage/12-RUNSHEET-LIVE.md`, `12-LIVE-RECORD.md`, `12-MEASUREMENT.md`;
`.planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/11-21-GATES-REVISION-5.md`.
