# Phase 12 live record (plan 12-13)

One section per site, in the owner's order (D-12). Line forms are those of `12-GATES.md`, section "Steps". Commands, estimates, locks and ways back are in `12-RUNSHEET-LIVE.md`. Counts, sizes, times and verdicts only: no tenant key, no row text.

Medical is not in this record yet (another plan is writing to it). The general production site is not touched.

## Shared statements (both sites below)

### Trunk-gap probe (read-only; run before S12-1 and again right before the apply)

The migration ledger (`supabase_migrations.schema_migrations`) is not the source of truth on these sites: on legal it ends at 1022 and on finance at 1025, while the catalog holds the effects of 1023 to 1039, 1042 and 1043. The probe reads one object or setting per file:

```sql
WITH f AS (SELECT p.proname, p.prosrc, coalesce(array_to_string(p.proconfig,','),'') AS cfg, pg_get_function_identity_arguments(p.oid) AS args
           FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public')
SELECT json_build_object(
 '1040', EXISTS(SELECT 1 FROM f WHERE proname='rag_reference_lookup'),
 '1041', EXISTS(SELECT 1 FROM f WHERE proname='rag_as_of_valid_chunks'),
 '1043', EXISTS(SELECT 1 FROM f WHERE proname='hybrid_search_chunks' AND prosrc LIKE '%lexical-gather-bounded%')
         AND EXISTS(SELECT 1 FROM f WHERE proname='rag_bm25_search_chunks' AND prosrc LIKE '%lexical-gather-bounded%'),
 '1044', to_regclass('public.rag_runtime_settings') IS NOT NULL,
 '1045', to_regclass('public.idx_document_chunks_lexical_tenant_profile') IS NOT NULL,
 '1046', EXISTS(SELECT 1 FROM f WHERE proname='hybrid_search_chunks' AND cfg LIKE '%statement_timeout=15s%'),
 '1047', to_regclass('public.rag_chunk_halfvec') IS NOT NULL,
 '1048', EXISTS(SELECT 1 FROM f WHERE proname='hybrid_search_chunks' AND args LIKE '%p_dense_storage%'),
 '1049', EXISTS(SELECT 1 FROM f WHERE proname='match_documents_by_workspace' AND args LIKE '%p_dense_storage%'),
 '1050', EXISTS(SELECT 1 FROM f WHERE proname='rag_halfvec_convert_batch'),
 'halfvec_type', to_regtype('public.halfvec') IS NOT NULL,
 '1047_prereqs', to_regprocedure('public.rag_assert_tenant_key(text)') IS NOT NULL AND to_regprocedure('public.rag_row_tenant_key_guard()') IS NOT NULL
                 AND to_regprocedure('public.rag_purge_store_inventory()') IS NOT NULL) AS applied
```

### S12-1 apply (both sites are multi-tenant: mode file `.multi-tenant.sql`)

Each file is sent whole as one Management API request (`POST /v1/projects/<ref>/database/query`, body `{"query": <file text>}`, no `read_only`), in this order, stopping at the first error:

| # | file | why |
|---|---|---|
| 1 | `supabase/migrations/1044_lexical_gather_default.sql` | trunk, lacking; 1048's precheck needs `rag_runtime_settings` and the `rs-fallback:*` lines |
| 2 | `supabase/migrations/1046_search_rpc_statement_timeout.sql` | trunk, lacking; 15 s on the six search RPCs (G12-OFF-6) |
| 3 | `supabase/migrations/1047_halfvec_store.sql` | phase: copy table, state table, empty HNSW, sync trigger |
| 4 | `supabase/migrations/1048_halfvec_search.sql` | phase: `p_dense_storage` on `hybrid_search_chunks`, `rag_bm25_search_chunks` |
| 5 | `supabase/migrations/1049_halfvec_legacy_rpcs.sql` | phase: common file (no statement) |
| 6 | `supabase/migrations/1049_halfvec_legacy_rpcs.multi-tenant.sql` | phase: `p_dense_storage` on `match_documents_by_workspace` |
| 7 | `supabase/migrations/1050_halfvec_convert.sql` | phase: conversion, check, mark ready, clear, removal report |
| 8 | `supabase/migrations/0410_security_definer_rpc_grants.sql` | grants after 1049 (AGENTS.md rule) |
| 9–14 | re-apply: 1047, 1048, 1049 common, 1049 multi-tenant, 1050, 0410 | idempotence (12-GATES.md S12-1) |

Lacking but not applied by S12-1 (not needed by the phase; owner's separate call): 1040 and 1041 (Phase 9 read functions; Management API, seconds each) and 1045 (narrow lexical GIN, `CREATE INDEX CONCURRENTLY`: psql only).

Ledger: the Management API query endpoint writes no `schema_migrations` row. If the owner wants the ledger kept, the same text can be sent to `POST /v1/projects/<ref>/database/migrations` with `{"name": "<slug>_<file stem>", "query": <file text>}` (the form the existing `<slug>_10xx_*` rows came from); the order and the re-apply are unchanged.

### S12-1 catalog read (read-only, after the re-apply)

```sql
WITH f AS (SELECT p.oid, p.proname, p.prosecdef, p.proconfig FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public')
SELECT json_build_object(
 'fns', (SELECT json_agg(json_build_object('f', proname, 'definer', prosecdef, 'cfg', proconfig,
          'anon', has_function_privilege('anon', oid, 'EXECUTE'), 'auth', has_function_privilege('authenticated', oid, 'EXECUTE'),
          'svc', has_function_privilege('service_role', oid, 'EXECUTE')) ORDER BY proname)
         FROM f WHERE proname LIKE 'rag_halfvec%' OR proname IN ('rag_chunk_halfvec_guard','hybrid_search_chunks','rag_bm25_search_chunks',
           'match_document_chunks','match_documents_by_workspace','hybrid_search_translations','match_chunks_by_profile')),
 'overloads', (SELECT json_object_agg(proname, c) FROM (SELECT proname, count(*) c FROM f WHERE proname IN ('hybrid_search_chunks','rag_bm25_search_chunks','match_documents_by_workspace') GROUP BY 1) s),
 'copy_index', (SELECT json_build_object('valid', indisvalid, 'ready', indisready, 'bytes', pg_relation_size(indexrelid)) FROM pg_index WHERE indexrelid = to_regclass('public.rag_chunk_halfvec_hnsw')),
 'copy_rows', (SELECT count(*) FROM public.rag_chunk_halfvec),
 'state_rows', (SELECT count(*) FROM public.rag_halfvec_state),
 'rls', (SELECT json_object_agg(relname, relrowsecurity) FROM pg_class WHERE oid IN (to_regclass('public.rag_chunk_halfvec'), to_regclass('public.rag_halfvec_state'))),
 'trigger', EXISTS(SELECT 1 FROM pg_trigger WHERE tgname='rag_chunk_halfvec_sync' AND tgrelid='public.document_chunks'::regclass),
 'rule_1033', (SELECT bool_or(pg_get_indexdef(indexrelid) ~ '\m(is_current|status)\M') FROM pg_index WHERE indrelid='public.document_chunks'::regclass)
) AS catalog
```

Expected: `anon` and `auth` false on every `rag_halfvec_*` and trigger function, `svc` true; `definer` true only for `rag_chunk_halfvec_guard`, `rag_halfvec_copy_sync` and `match_documents_by_workspace`; `search_path=""` in every `cfg`; `statement_timeout=15s` on the six search functions; one overload each; copy index valid and ready, 0 copy rows, 0 state rows, RLS true on both, trigger true, `rule_1033` false.

### W12-1 dry run (free; possible only after S12-1, since the functions come with 1050)

Owner's machine: `npm run rag:halfvec -- status --all`, `enable --all --dry-run`, then (after enable is applied) `convert --all --batch-size 500 --dry-run`. Or, with the owner's go, through the Management API (read-only for the reports):

```sql
SELECT * FROM public.rag_halfvec_status((SELECT DISTINCT tenant_key FROM public.document_chunks WHERE embedding IS NOT NULL));
SELECT scanned, to_insert, to_update, unchanged, has_more, sweep_done
  FROM public.rag_halfvec_convert_batch((SELECT DISTINCT tenant_key FROM public.document_chunks WHERE embedding IS NOT NULL), NULL, 500, false);
```

(`enable` has no dry-run SQL form: its report is the CLI's `--dry-run` or the status read above. A convert dry run on a tenant without a state row reports the counts and writes nothing.)

## legal

S12-0 legal: read 9 statements, read_only, 2026-12-13T16:52:48Z

- target check legal: passed 2026-12-13T16:52Z (myrag-legal); measurement in `12-MEASUREMENT.md`, "legal 2026-12-13".
- Reading: 41,878 float4 vectors, one tenant, multi-tenant mode; float4 HNSW 365,780,992 B (136% of the 256 MB shared_buffers); Micro, 1 GB RAM; disk 8 GB, 6.29 GB free.
- trunk gap legal (catalog, 2026-12-13T16:57:59Z): lacking 1040, 1041, 1044, 1045, 1046 and the phase's 1047 to 1050; present 0993, 1023 to 1039, 1042, 1043 (1024 and 1025 present in the catalog though absent from the ledger). Prereqs of 1047: present (halfvec type, pgvector 0.8.2).
- S12-1 legal, coordination with plan 09-33 (dispatcher note, 2026-12-13T16:57Z): the S33-1 apply list of 09-33 (branch `exec/09-33`) already holds 1047, 1048, 1049, 1049 multi-tenant and 1050 for legal, pending the owner. S12-1 legal prepares no second apply of those files and runs no write while S33-1 is open. When S33-1 is closed, S12-1 legal is:
  1. the trunk-gap probe above (read-only); it decides the rest;
  2. if 1047 to 1050 read applied: only the re-apply (1047, 1048, 1049 common, 1049 multi-tenant, 1050, 0410: 6 requests) and the catalog read; whether 1044 and 1046 came with S33-1 is read from the same probe (1048's precheck needs 1044, so 1047 to 1050 present means 1044 is present; a missing 1046 is applied before the re-apply, since the re-run of 1048 and 1049 restores the 15 s setting on what it recreates and 1046 covers the other four search RPCs);
  3. if they read absent (S33-1 not run or declined): the full 14 requests of the shared table.
  Estimate under 2 minutes either way; lock: a moment of SHARE ROW EXCLUSIVE on `document_chunks` at `CREATE TRIGGER` (re-apply included).
- W12-1 legal: estimate 2.4 to 10.5 min of statement time (84 batches of 500), 0.31 to 0.37 GB of disk plus WAL; fits.

Owner checkpoint (superseded 2026-12-13T23:29Z): S33-1 of plan 09-33 was applied on legal at 23:28Z (dispatcher; exec/09-33 9d4f30080: 1040, 1041, 1044 to 1050, 0410).

re-read S12-1 legal (read-only, 2026-12-13T23:29:47Z to 23:29:57Z; target check passed, myrag-legal): trunk-gap probe 1040 to 1050 all true; catalog read as expected: every rag_halfvec_* and trigger function EXECUTE service_role only, search_path "" everywhere; statement_timeout=15s on the six search RPCs; one overload each of hybrid_search_chunks, rag_bm25_search_chunks, match_documents_by_workspace; SECURITY DEFINER on rag_chunk_halfvec_guard, rag_halfvec_copy_sync, match_documents_by_workspace and match_chunks_by_profile (pre-existing); rag_chunk_halfvec_hnsw valid and ready, 16,384 B; 0 copy rows, 0 state rows; RLS on; trigger present; rule 1033 false. Status absent; removal report: float4 index 365,780,992 B, tenant 41,878 float4 rows absent. Disk 8,416,882,688 B, 6,261,710,848 B free. Latest backup COMPLETED 2026-12-13T01:53:14Z, PITR off.
step S12-1 legal: not run by this plan (applied by plan 09-33 S33-1, 2026-12-13T23:28Z; the re-apply proof of idempotence was not repeated here; whether S33-1 re-applied once is 09-33's record).

owner go W12-1 legal: typed in this session ("开始 W12-1 legal"), read at 2026-12-13T23:42:38Z; target check passed (myrag-legal); disk 6,261,657,600 B free (23:42:39Z)
write W12-1 legal: rag_halfvec_enable (Management API, owner role), status converting, 2026-12-13T23:42:40Z
write W12-1 legal: rag_halfvec_convert_batch x 84 (83 x 500 + 378, applied), 23:42:4xZ to 2026-12-14T00:10:25Z, sweep_done; 41,878 inserted, 0 updated, 0 unchanged; no retry; about 20 s a batch
check W12-1 legal (2026-12-14T00:10:28Z): float4_rows 41,878, copy_rows 41,878, missing 0, orphans 0, sample 991, mismatched 0, index valid, 169,238,528 B, converted, cursor cleared
write W12-1 legal: rag_halfvec_mark_ready, status ready, 2026-12-14T00:10:38Z
S12-2 legal (read 00:10:4xZ): rag_chunk_halfvec_hnsw valid and ready, 169,238,528 B (estimate 171,532,288; worst 228,709,717); no rebuild. Copy table total 351,952,896 B with its indexes; database 1,688,024,755 B (was 1,309,619,891); filesystem 5,916,921,856 B free (00:10:42Z).
removal report legal (00:10:4xZ): float4 index 365,780,992 B ok; copy index 41,878 rows ok; tenant ready ok. S12-5 still needs S12-3 and S12-4 first.

golden S12-3 legal: DEV half downloaded 2026-12-14 from the owner's signed URL to eval/golden/private/legal/golden/dev/golden-v1.dev.jsonl (git-ignored), 327,871 B, 293 lines, sha256 88139ac6…53f8: matches.
owner go S12-3 legal: typed in this session ("这个结束完， 开始 S12-3 legal"), 2026-12-14T10:3xZ, to start after finance; run by this session as for finance (same adapter, same deviations)
owner started S12-3 legal: 2026-12-14T13:27:59Z
- dense-leg: 293 items, 13:28:00Z to 16:06:49Z, iterative scan off, access off; output eval/out/phase-12-legal (git-ignored).
- eval route: float4 arm 13:27:59Z to 13:36:25Z; halfvec arm 13:51:05Z to 13:59:02Z on the deployment with RAG_DENSE_STORAGE=halfvec (traces read halfvec; the float4 traces carry no value); back to float4 about 14:00Z (promotion of the float4 deployment). float4: recall@5 0.788, recall@10 0.828, MRR 0.698, correct refusal 0.517, false refusal 0.025; halfvec: the same with MRR 0.699.
site legal: halfvec equivalent
- G12-SITE-0 PASS (233 answerable); G12-SITE-1 PASS (H-ANN minus F-ANN: 0 on every metric, 0 items differ); G12-SITE-2 PASS (overlap with F-EXACT: H-ANN 0.9863 @10, 0.9859 @50 against F-ANN 0.9805, 0.9829); G12-SITE-3 PASS (H-EXACT overlap 1.0, Δcos 0: the stored float4 values are exact half-precision values, as on finance); G12-SITE-4 PASS (refusal agreement 1.0 over 293 items, 0 flips); G12-SITE-5 PASS.
R12-STORE legal: copy table 351,952,896 B with indexes, copy HNSW 169,238,528 B; float4 HNSW 365,780,992 B (S12-5 not taken)
R12-LAT legal (in-database ms, p50/p95): F-ANN 1,394/2,426; H-ANN 1,449/2,494; F-EXACT 9,381/10,649; H-EXACT 14,049/18,208
R12-CONV legal: W12-1 84 batches, 28 min, 41,878 rows, 0 missing, 0 mismatched
R12-MEM legal: copy HNSW 169 MB = 66% of 256 MB shared_buffers (float4 HNSW 366 MB = 143%)

owner decision S12-4 legal: switch-on (owner, 2026-12-14T21:40:54Z)
step 2 legal: deferred (12-PLAN-INDEX.md, Deferred)

owner started S12-4 legal: 2026-12-14T21:5xZ (dispatcher: RAG_DENSE_STORAGE=halfvec on the legal production deployment, redeployed from the same commit, READY; eval endpoint closed; no other deployment reads the legal database; consent by the owner in the orchestrator session, 2026-12-14)
check S12-4 legal (read-only, 2026-12-14T21:53Z to 22:0xZ): halfvec status ready, copy index valid, 41,878 rows; rag_halfvec_status as service_role reads ready; active embedding profile openai-3-small-1536. No live search has reached the new deployment yet (copy HNSW last scan 16:06Z, my dense-leg run).
finding S12-4 legal: the application's halfvec reads do not use the copy HNSW. During the halfvec eval-route arm (13:51Z to 13:59Z, 293 searches) the copy index's idx_scan did not move (293 = the dense-leg H-ANN arm only), while rag_chunk_halfvec seq_scan is 625 with 25,082,883 tuples read (about 2 x 293 full scans of 41.8k rows: the dense-leg H-EXACT arm and the application's searches). So the planner serves the application's dense query on the copy as an exact scan; results then equal exact search (which is why the eval route agreed), and the search-stage latency was unchanged (float4 p50 979 ms, p95 2,395 ms; halfvec p50 991 ms, p95 2,195 ms). The index-memory gain the phase aimed at is therefore not realised for application traffic; the copy heap and TOAST (about 183 MB) are read per search instead. Not a correctness problem; a follow-up (EXPLAIN of the application's call shape) is needed before S12-5, since after S12-5 a float4 fallback would also be exact.
correction S12-4 legal (2026-12-14T21:58Z, read-only EXPLAIN, 12-S12-4-LEGAL-EXPLAIN.md): the finding above misread the counters. The copy's sequential scans are this session's dense-leg exact arm; the planner does use the copy HNSW for the app's call shape (115.6 ms warm). During the app's halfvec eval-route arm the copy was not read at all: the app did not send p_dense_storage halfvec and float4 served (silent not-ready path of halfvecReady). The eval-route half of G12-SITE-4 compared float4 with float4; the dense-leg rules read the copy. Baseline for a live check: copy HNSW idx_scan 298, float4 HNSW 2,458 at 21:58:02Z.
cause S12-4 legal (2026-12-14T23:3xZ, git read): the legal production code (branch legal-site-release, a613f911) holds none of the phase-12 application code (no src/lib/rag/halfvec/readiness.ts, no RAG_DENSE_STORAGE in the config, no p_dense_storage argument), so RAG_DENSE_STORAGE=halfvec on that deployment is read by nothing: the halfvec eval-route arm and today's switch-on both serve float4. The switch takes effect only with a deployment of code that contains plans 12-03 to 12-08 (main beba5a29 or later). The site verdict rests on the dense-leg arms, which read the copy directly.
pre-deploy check legal (2026-12-14T23:3xZ, read-only) for main beba5a29: 1047 to 1050 applied; 0409's new grant entries already hold (service_role only on the 1049 overload and the 1047 trigger functions; the 1052 trigger functions do not exist); 1051, 1052, 1053 not applied. Main calls no RPC argument the legal database lacks: p_dense_storage on hybrid_search_chunks, rag_bm25_search_chunks and match_documents_by_workspace (1048, 1049), rag_halfvec_status and the rag_halfvec_state table (1047, 1050) exist; rag_dense_profile_indexes and rag_halfvec_profile_indexes (1051, 1052) are read only by the chunking admin path, which returns null when they are missing; the dense profile scope of 1051 to 1053 is a database-side switch that stays off without its migrations. Verdict: SAFE.

## finance

S12-0 finance: read 9 statements, read_only, 2026-12-13T16:53:03Z

- target check finance: passed 2026-12-13T16:52Z (myrag-finance); measurement in `12-MEASUREMENT.md`, "finance 2026-12-13".
- Reading: 42,167 float4 vectors, one tenant, multi-tenant mode; float4 HNSW 344,801,280 B (128% of the 256 MB shared_buffers); Micro, 1 GB RAM; disk **2 GB, 86.2% used, 0.29 GB free**.
- trunk gap finance (catalog, 2026-12-13T16:58:00Z): lacking 1040, 1041, 1044, 1045, 1046 and the phase's 1047 to 1050; present 0993, 1023 to 1039, 1042, 1043. Prereqs of 1047: present.
- S12-1 finance: 14 requests as in the shared table; estimate under 2 minutes; disk use negligible (empty tables and index).
- 1045 finance: skipped (`CREATE INDEX CONCURRENTLY`, psql only; not needed by the phase; dispatcher note 2026-12-13T16:58Z).
- W12-1 finance: estimate 2.4 to 10.6 min of statement time (85 batches of 500), 0.32 to 0.37 GB of disk plus WAL: **does not fit** (0.29 GB free; 95% read-only point 183 MB away). Precondition: the owner grows the disk (dashboard, Project Settings, Compute and Disk; to 4 GB or more) before W12-1.

- disk target finance: 8 GB (dispatcher decision under standing authority, relayed 2026-12-13T17:48Z; owner may overturn). Read 2026-12-13T17:48:14Z: still 2 GB provisioned, 286,531,584 B free (unchanged).

owner go S12-1 finance: typed in this session, read at 2026-12-13T21:38:54Z ("备份：<最近备份时间>，开始 S12-1 finance。")
backup note finance: the owner wrote a placeholder; the session read the latest backup from the Management API: physical daily backup COMPLETED 2026-12-13T07:43:17Z (correction at 2026-12-13T23:29:57Z: the first reading named 2026-12-08T07:43:35Z, the oldest of the three entries it printed, because the list is newest first; daily backups run normally, 8 listed, 2026-12-06 to 2026-12-13), PITR off, WAL-G on (2026-12-13T21:38:54Z). S12-1 is additive and its way back needs no restore.
disk finance: provisioned 8 GB (changed 2026-12-13T21:38:15Z); the filesystem still read 2,077,073,408 B with 286,527,488 B free at 21:38:55Z (resize in progress).
owner started S12-1 finance: 2026-12-13T21:39:10Z
write S12-1 finance: 1044, 1046, 1047, 1048, 1049, 1049 multi-tenant, 1050, 0410 through the Management API, each HTTP 201, 21:39:10Z to 21:39:17Z
write S12-1 finance: re-apply 1047, 1048, 1049, 1049 multi-tenant, 1050, 0410, each HTTP 201, 21:39:27Z to 21:39:34Z (idempotent)
catalog S12-1 finance (2026-12-13T21:39:33Z): trunk-gap probe 1044 to 1050 true (1040, 1041, 1045 false, not applied); every rag_halfvec_* function and the two trigger functions EXECUTE service_role only (anon and authenticated false), search_path "" on all, statement_timeout 120s on the six 1050 functions; statement_timeout=15s on hybrid_search_chunks, rag_bm25_search_chunks, hybrid_search_translations, match_chunks_by_profile, match_document_chunks, match_documents_by_workspace; one overload each of the recreated functions; SECURITY DEFINER on rag_chunk_halfvec_guard, rag_halfvec_copy_sync, match_documents_by_workspace and match_chunks_by_profile (the last one is not a phase function and is unchanged); rag_chunk_halfvec_hnsw valid and ready, 16,384 B; 0 copy rows, 0 state rows; RLS on both tables; trigger rag_chunk_halfvec_sync present; rule 1033 false.
report W12-1 finance (2026-12-13T21:39:54Z, owner role inside BEGIN TRANSACTION READ ONLY, never committed; the read-only role has no EXECUTE on these functions): status absent, copy index valid; first convert batch dry run scanned 500, to_insert 500, to_update 0, unchanged 0, has_more true; removal report: float4 index 344,801,280 B, copy index 16,384 B, 1 tenant with 42,167 float4 rows, ok false (absent).

disk finance re-read 2026-12-13T21:40:32Z (owner reported "财务站磁盘已扩到 8 GB" via the dispatcher): provisioned 8 GB gp3 (changed 21:38:15Z); the filesystem metric (sampled 21:38:55Z, not refreshed since) still 2,077,073,408 B, 286,527,488 B free. W12-1 waits for the filesystem to show the new size.

owner go W12-1 finance: typed in this session ("开始 W12-1 finance"), read at 2026-12-13T21:41:40Z
disk finance before W12-1: filesystem grew at 21:43:56Z to 8,416,882,688 B, 6,625,992,704 B free; the session waited for it before the first write.
write W12-1 finance: rag_halfvec_enable (Management API, owner role), status converting, 2026-12-13T21:44:07Z
write W12-1 finance: rag_halfvec_convert_batch x 23 (500 rows each, applied), 21:44:12Z to 21:51:35Z; the 23rd response was lost to a connection reset (curl 56); rag_halfvec_check then read copy_rows 11,500, so batch 23 had committed
write W12-1 finance: rag_halfvec_convert_batch x 62 resumed from the stored cursor (61 x 500 + 167), 21:51:56Z to 22:12:36Z, sweep_done; 42,167 inserted in total, 0 updated, 0 unchanged; about 20 s a batch (above the 7.5 s estimate; each call far below 120 s)
check W12-1 finance (22:12:38Z): float4_rows 42,167, copy_rows 42,167, missing 0, orphans 0, sample 997, mismatched 0, index valid, 174,440,448 B, converted, cursor cleared
write W12-1 finance: rag_halfvec_mark_ready, status ready, 2026-12-13T22:12:47Z
S12-2 finance (read 22:12:5xZ): rag_chunk_halfvec_hnsw valid and ready, 174,440,448 B (estimate 172,716,032; worst 230,288,043); no rebuild. Copy table total 358,416,384 B with its indexes; database 1,365,448,371 B (was 1,006,810,803); filesystem 8,416,882,688 B, 6,273,929,216 B free (22:12:51Z).
removal report finance (22:12:5xZ): float4 index 344,801,280 B ok; copy index 42,167 rows ok; tenant ready ok. S12-5 still needs S12-3 (equivalent verdict) and S12-4 (switch served) first.

step S12-3 finance (first attempt): not run (correction 2026-12-14T09:45Z, dispatcher: no golden file and no eval/out/phase-12-finance exist on the owner's machine; the owner's "S12-3 finance 跑完了" of 2026-12-13T23:29Z did not produce a reading; the owner will run it again with the DEV half: finance project storage bucket eval-artifacts, golden/11-06/dev/golden-v1.dev.jsonl, 357 items, sha256 e3133fb0…8b31, copied to eval/golden/private/finance/golden/dev/)

golden S12-3 finance: DEV half downloaded 2026-12-14 from the owner's signed URL to eval/golden/private/finance/golden/dev/golden-v1.dev.jsonl (git-ignored), 278,545 B, 357 lines, sha256 e3133fb0…8b31: matches.
owner go S12-3 finance: typed in this session ("开始 S12-3 finance"), 2026-12-14T10:2xZ; run by this session (owner's request), not on the owner's machine
owner started S12-3 finance: 2026-12-14T10:36:53Z
- dense-leg: eval/harness/dense-leg-run.mts functions (runDenseLegs, writeDenseLegs) driven by a scratch adapter outside the repo: hybrid_search_chunks through the Management API as the owner role, in a transaction never committed (BEGIN without COMMIT: the function creates a temp table, so READ ONLY is refused; nothing persists); call time = in-database time (statement start to end), not the round trip; query embeddings through OpenRouter openai/text-embedding-3-small (the site's own route: RAG_OPENAI_EMBEDDINGS_VIA=openrouter). Iterative scan off, access off (site values: RAG_HNSW_ITERATIVE_SCAN and RAG_DOC_ACCESS_GROUPS unset). 357 items, 10:36:53Z to 13:26:36Z. Output eval/out/phase-12-finance (git-ignored).
- eval route: run-smoke --base-url https://<finance site> --no-gate --org <tenant org> --deployment-mode multi-tenant, golden DEV (357 items). float4 arm 10:37:25Z to 10:46:54Z; halfvec arm 11:08:22Z to 11:17:34Z on the deployment with RAG_DENSE_STORAGE=halfvec (trace rag_env reads halfvec); back to float4 about 11:58Z by rollback to the earlier deployment (Vercel daily deploy cap). Both arms: recall@5 0.311, recall@10 0.368, MRR 0.246, correct refusal 0.805, false refusal 0.371 (identical).
site finance: halfvec not equivalent (G12-SITE-1, G12-SITE-2)
- G12-SITE-0 PASS (280 answerable); G12-SITE-1 FAIL (H-ANN minus F-ANN, paired, n 280: recall@5 -0.036 [-0.061, -0.014], recall@10 -0.039 [-0.064, -0.018], recall@20 -0.043 [-0.068, -0.018], MRR@10 -0.030 [-0.051, -0.012], nDCG@10 -0.032 [-0.054, -0.013]; 12 to 14 items differ); G12-SITE-2 FAIL (overlap with F-EXACT: H-ANN 0.9571 @10, 0.9582 @50 against F-ANN 0.9745, 0.9719); G12-SITE-3 PASS (H-EXACT overlap@10 1.0, Δcos p99 0, max 0); G12-SITE-4 PASS (refusal agreement 1.0, 0 flips over 357 items); G12-SITE-5 PASS.
- Finding: Δcos is exactly 0 because the stored float4 vectors are already exactly half-precision values (2026-12-14 read: 753 of 753 sampled finance rows and 825 of 825 legal rows satisfy embedding::halfvec::vector = embedding), so the copy loses nothing and H-EXACT equals F-EXACT item for item. The whole difference is the copy's HNSW graph (built row by row by W12-1) returning a worse approximate top 50 than the float4 graph at ef_search 100.
R12-STORE finance: copy table 358,416,384 B with indexes, copy HNSW 174,440,448 B; float4 HNSW 344,801,280 B (unchanged; S12-5 not taken)
R12-LAT finance (in-database ms, p50/p95): F-ANN 1,395/2,609; H-ANN 1,394/2,585; F-EXACT 7,509/8,748; H-EXACT 12,516/17,269
R12-CONV finance: W12-1 85 batches, 28 min, 42,167 rows, 0 missing, 0 mismatched
R12-MEM finance: copy HNSW 174 MB = 66% of 256 MB shared_buffers (float4 HNSW 345 MB = 128%)

owner decision S12-4 finance: switch-off (owner, 2026-12-14T21:40:54Z; keep the copy and float4, the recommended option; no new reading)
step 2 finance: deferred (12-PLAN-INDEX.md, Deferred)
