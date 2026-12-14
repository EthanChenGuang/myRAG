# Phase 12 run sheet: live steps (S12-1 to S12-5, W12-1)

Written once by plan 12-13 (branch `exec/12-13`, base `main` @ `e48361dd`); every site reuses it. Steps and record lines are those of `12-GATES.md`, section "Steps". Every write to a site's database and every deployment value is the owner's: the session runs a write only after the owner's go typed in the executing session, and never reads `SUPABASE_SERVICE_ROLE_KEY`. Numbers per site come from that site's section of `12-MEASUREMENT.md`; the per-site statements are in `12-LIVE-RECORD.md`, under `## <slug>`.

Common rules for every step:

- Target check first (`12-RUNSHEET-MEASURE.md`, "Target check"): `GET /v1/projects`, the ref equals the site's ref; the general production ref `ppvywaxrycaxrtrrditl` is refused unless the owner names it in the session. Medical is not touched while another plan writes to it.
- Management API: `POST https://api.supabase.com/v1/projects/<ref>/database/query`, placeholder bearer (the session proxy injects the token), body `{"query": "<file text or one statement>"}` (plus `"read_only": true` for reads). The API ends a request after about 2 minutes: one migration file per request, every batch under 120 s. Nothing `CONCURRENTLY` through the API or the dashboard (Pitfall 7: an interrupted concurrent build leaves an invalid index); those statements run from psql only.
- psql (owner's machine): the direct connection `db.<ref>.supabase.co:5432` or the session pooler (port 5432 of the pooler host); never the transaction pooler (port 6543), which cannot hold `SET` and `CONCURRENTLY`.
- Disk headroom is read before every write step: `GET /v1/projects/<ref>/config/disk/util`. Supabase grows a disk by 50% when it reaches 90% use, at most once every 6 hours, and puts the database in read-only mode at 95%; a step whose estimate does not fit in the free bytes below 90% waits for the owner to grow the disk (dashboard: Project Settings, Compute and Disk).

## S12-1

Apply the phase's migrations, with the trunk migrations the site lacks that the phase needs listed first; one re-apply; the catalog read.

- Who: the owner (backup note and go), then the session through the Management API, one file per request, or the owner from psql (`psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f <file>`).
- Before: the backup note the owner gives: the time of the last daily backup (dashboard: Database, Backups) or the PITR window; recorded as `backup note <slug>: <text> (<UTC time>)`.
- Which trunk files the site lacks: decided from the catalog, not from `supabase_migrations.schema_migrations` (on legal and finance the ledger stops at 1022/1025 while the catalog holds 1023 to 1039 and 1042, 1043). The read-only probe is in `12-LIVE-RECORD.md` (per site, "trunk gap"). Needed by the phase's prechecks: 1044 (`rag_runtime_settings` and the `rs-fallback:*` lines that 1048 checks) and 1046 (the 15 s `statement_timeout` that G12-OFF-6 reads on the recreated search functions). Not needed by the phase and not applied by this step: 1040, 1041 (Phase 9 read functions) and 1045 (`CREATE INDEX CONCURRENTLY`, psql only); they are listed for the owner.
- Order (common file, then the site's mode file): `1044_lexical_gather_default.sql`, `1046_search_rpc_statement_timeout.sql`, `1047_halfvec_store.sql`, `1048_halfvec_search.sql`, `1049_halfvec_legacy_rpcs.sql`, `1049_halfvec_legacy_rpcs.<mode>.sql`, `1050_halfvec_convert.sql`, then `0410_security_definer_rpc_grants.sql` (AGENTS.md: after 1046 is re-run or redefined over, 1048 and 1049, then 0410).
- Re-apply once (idempotence): `1047`, `1048`, `1049` (common, mode), `1050`, `0410` in that order (1047 re-run needs 1050 after it; 1044 and 1046 are not re-run, since a 1046 re-run would need 1048 and 1049 again).
- Estimate (upper bound): USD 0 metered; each file seconds (no row is read or written: 1047 creates two empty tables and builds the HNSW and btree on the empty copy table, 1048/1049 replace functions, 1050 adds functions and two state columns); under 2 minutes of wall time for all twelve requests.
- Lock: the trigger creation in 1047 takes a SHARE ROW EXCLUSIVE lock on `document_chunks` for the moment of `CREATE TRIGGER` (it waits behind a running writer; queued readers wait behind it, usually milliseconds). 1048 and 1049 drop and recreate the search functions inside one transaction each: a search arriving between them waits on the catalog lock, never sees a missing function.
- Check after (read-only, recorded as `catalog S12-1 <slug>: ...`): every `rag_halfvec_*` function and the two trigger functions with EXECUTE for `service_role` only (`has_function_privilege` for anon, authenticated false); `prosecdef` (true only for `rag_chunk_halfvec_guard`, `rag_halfvec_copy_sync` and `match_documents_by_workspace`), `proconfig` with `search_path=""`; `statement_timeout=15s` on `hybrid_search_chunks`, `rag_bm25_search_chunks`, `match_document_chunks`, `match_documents_by_workspace` (and on `hybrid_search_translations`, `match_chunks_by_profile` from 1046); exactly one overload of each recreated function, each with `p_dense_storage`; `rag_chunk_halfvec_hnsw` with `indisvalid` and `indisready` true, 0 rows; `rag_halfvec_state` 0 rows; RLS on both tables; trigger `rag_chunk_halfvec_sync` present; the 1033 rule (no index naming `is_current` or `status`) still false everywhere. The statement is in `12-LIVE-RECORD.md`.
- Way back: `RAG_DENSE_STORAGE` is unset on the site, so nothing reads the copy. Drop in reverse: re-run 1043, 1044, 1046 (recreates the old search signatures and their settings), re-run the 0930 mode file and 1046 for the legacy RPC, `DROP TRIGGER rag_chunk_halfvec_sync ON public.document_chunks; DROP TABLE public.rag_chunk_halfvec, public.rag_halfvec_state;` then re-run 1038 (headers of 1047 to 1050). 1044 and 1046 are trunk files and stay.

## W12-1

The conversion write run, per tenant with float4 vectors: `enable`, `convert`, `check`, `ready`.

- Who: the owner. Report first (free), then the owner's go, then the writes. Either on the owner's machine with the service-role key (the session never reads it):
  ```bash
  npm run rag:halfvec -- status --all
  npm run rag:halfvec -- enable  --all --dry-run
  npm run rag:halfvec -- enable  --all --apply --database-host <host the report printed>
  npm run rag:halfvec -- convert --all --batch-size 500 --dry-run
  npm run rag:halfvec -- convert --all --batch-size 500 --apply --database-host <host>
  npm run rag:halfvec -- check   --all
  npm run rag:halfvec -- ready   --all --dry-run
  npm run rag:halfvec -- ready   --all --apply --database-host <host>
  ```
  (`--all` is every tenant with float4 vectors; legal and finance each have one, so no tenant key is written anywhere. Exit codes: 0 done, 1 database error, 2 report only, 3 refused by a gate.)
  Or, with the owner's go in the session, the same SQL functions through the Management API, batch by batch, the tenant key taken in SQL and never printed:
  ```sql
  -- report (dry run, writes nothing), then the same with p_apply = true
  SELECT * FROM public.rag_halfvec_enable((SELECT DISTINCT tenant_key FROM public.document_chunks WHERE embedding IS NOT NULL));
  SELECT scanned, to_insert, to_update, unchanged, has_more, sweep_done
    FROM public.rag_halfvec_convert_batch((SELECT DISTINCT tenant_key FROM public.document_chunks WHERE embedding IS NOT NULL), <next_after or NULL>, 500, false);
  SELECT status, float4_rows, copy_rows, missing, orphans, sample_size, mismatched_sample, index_valid, index_bytes, converted_at IS NOT NULL AS converted
    FROM public.rag_halfvec_check((SELECT DISTINCT tenant_key FROM public.document_chunks WHERE embedding IS NOT NULL));
  SELECT * FROM public.rag_halfvec_mark_ready((SELECT DISTINCT tenant_key FROM public.document_chunks WHERE embedding IS NOT NULL));
  ```
  (`DISTINCT tenant_key` returns one row on a one-tenant site; on a site with several tenants the statement fails and the CLI path is used. `next_after` is carried from one batch's result to the next call in the session only; an apply needs `p_after` equal to the stored cursor, so a lost value is read back from `rag_halfvec_check(...).convert_cursor`.)
- Estimate (upper bound): USD 0 metered. Statement time = vectors x 3.4 to 15 ms (one HNSW insert per row; Micro shared CPU at the upper end): legal 41,878 vectors 2.4 to 10.5 min, finance 42,167 vectors 2.4 to 10.6 min; batches of 500 take at most 7.5 s each (84 or 85 batches). Disk: copy table vectors x 3,400 B plus the halfvec HNSW vectors x 4,096 B (worst x 8,192 / 1.5), plus WAL of about the same size until the next checkpoint: legal ~0.31 to 0.37 GB, finance ~0.32 to 0.37 GB.
- Lock: row locks only (upserts into `rag_chunk_halfvec`); `document_chunks` is read, not locked beyond ACCESS SHARE. The trigger keeps the copy equal for writes that land during the sweep.
- Check after: `rag:halfvec -- check` (or `rag_halfvec_check`) reads 0 missing, 0 orphans, 0 mismatched in the sample, index valid; `ready` refuses otherwise (`halfvec_not_converted`). Record lines: `report W12-1 <slug>: <counts>`, `owner go W12-1 <slug>: <UTC time>`, one `write W12-1 <slug>: <command>, <status>` per apply.
- Way back: `npm run rag:halfvec -- disable --all --apply --database-host <host>` (instant; writes stop, reads refuse `halfvec_not_ready` and the app serves float4), then `clear --all --apply` deletes the copy rows of the disabled tenant in batches.

## S12-2

The copy index's validity and size.

- Who: the session reads; only if the index is invalid, the owner rebuilds from psql.
- Read (read-only): `SELECT indisvalid, indisready, pg_relation_size(indexrelid) FROM pg_index WHERE indexrelid = 'public.rag_chunk_halfvec_hnsw'::regclass`; expected valid and ready, about vectors x 4,096 B (legal ~172 MB, finance ~173 MB; worst ~229 MB / 230 MB).
- Rebuild path, only if `indisvalid` is false (psql, owner):
  ```sql
  -- disk first: GET /v1/projects/<ref>/config/disk/util must show free bytes above the index size plus a few GB of temporary files
  SET maintenance_work_mem = '256MB';          -- Micro has 1 GB; the graph (~172 MB) then fits in memory
  SET max_parallel_maintenance_workers = 1;
  SET statement_timeout = '0';
  DROP INDEX CONCURRENTLY IF EXISTS public.rag_chunk_halfvec_hnsw;
  CREATE INDEX CONCURRENTLY rag_chunk_halfvec_hnsw ON public.rag_chunk_halfvec
    USING hnsw (embedding public.halfvec_cosine_ops) WITH (m = 64, ef_construction = 200);
  -- progress, from a second session:
  SELECT phase, blocks_done, blocks_total, tuples_done, tuples_total FROM pg_stat_progress_create_index;
  ```
  then the read above again. Estimate: 42k vectors at m = 64, ef_construction = 200 on 2 shared vCPUs: 3 to 15 minutes; with 256 MB of `maintenance_work_mem` no spill; below it the build spills to temporary files of a few hundred MB. Lock: SHARE UPDATE EXCLUSIVE on `rag_chunk_halfvec` (writes go on; the copy is not read while the tenant is not ready). Record: `owner started S12-2 <slug>: <UTC time>`.
- Way back: none needed (the copy is not served until `ready`; `disable` stops writes).

## S12-3

The site reading: dense leg and the two eval-route runs.

- Who: the owner, on the owner's machine (service-role key and the private golden file stay there). The session records `owner started S12-3 <slug>: <UTC time>`, the verdict line verbatim and the R12-STORE, R12-LAT, R12-CONV, R12-MEM lines.
- Commands:
  ```bash
  # 1. dense leg, four arms (query embeddings: under USD 0.01 for 500 items)
  node --import tsx eval/harness/dense-leg-run.mts --golden <private golden file> --tenant <key> \
    --out eval/out/phase-12-<slug> --iterative-scan <site RAG_HNSW_ITERATIVE_SCAN; relaxed_order when access groups are on> [--access-admin-all]
  # 2. eval route, deployment at RAG_DENSE_STORAGE=float4 (today's value)
  npx tsx eval/harness/run-smoke.mts --golden <private golden file> --no-gate --base-url <site URL> --out eval/out/phase-12-<slug>-float4
  # 3. owner sets RAG_DENSE_STORAGE=halfvec on the site's deployment and redeploys, then
  npx tsx eval/harness/run-smoke.mts --golden <private golden file> --no-gate --base-url <site URL> --out eval/out/phase-12-<slug>-halfvec
  #    then back to float4 and redeploy until S12-4
  # 4. verdict
  uv run --directory eval python -m rag_eval.dense_compare --dense-leg-dir eval/out/phase-12-<slug> --golden <private golden file> \
    --site <slug> --eval-reports eval/out/phase-12-<slug>-float4/<report.json> eval/out/phase-12-<slug>-halfvec/<report.json> --out <git-ignored dir>
  ```
- Estimate: embeddings under USD 0.01; the two eval-route runs cost the site's own generation per item (estimated from the item count before the step); fewer than 30 answerable items gives `not read (golden set too small)` (N12-7). A tenant above 100,000 vectors is refused by the exact arms (`exact_not_taken`, N12-10); legal and finance hold about 42k.
- Lock: none (reads).
- Check after: the verdict line `site <slug>: halfvec equivalent | not equivalent (...) | not read (...)` copied verbatim.
- Way back: the deployment value back to `float4` and a redeploy (step 3 already does this).

## S12-4

The site's switch.

- Who: the owner (checkpoint:decision), only after `site <slug>: halfvec equivalent`.
- What: `RAG_DENSE_STORAGE=halfvec` on every deployment that reads the site's database (Vercel project of the site; the voice agent and any other reader of the same database too); Vercel needs a redeploy for the value to apply.
- Estimate: USD 0; one redeploy.
- Lock: none.
- Check after: a chat on the site, then the trace's search stage shows `dense_storage_halfvec`; `npm run rag:halfvec -- status --all` reads `ready`.
- Way back: immediate: `npm run rag:halfvec -- disable --all --apply --database-host <host>` (reads refuse `halfvec_not_ready`, the app serves float4 and records `dense_storage_unavailable`); then `RAG_DENSE_STORAGE=float4` and a redeploy.

## S12-5

Step 1 of the float4 removal: drop the float4 HNSW.

- Who: the owner (checkpoint:decision), after the switch has served and `removal-report` prints no blocker, with a backup note.
- Commands:
  ```bash
  npm run rag:halfvec -- removal-report   # exit 0 and no blocker; it prints the DROP statement and the catalog definition for the way back
  ```
  ```sql
  -- psql, direct connection or session pooler
  SET statement_timeout = '0';
  DROP INDEX CONCURRENTLY public.idx_document_chunks_embedding;
  ```
- Estimate: USD 0; seconds (waits for running transactions that touch `document_chunks`). Frees the float4 HNSW: legal 365,780,992 B, finance 344,801,280 B at the S12-0 read (medical 307,322,880 B).
- Lock: SHARE UPDATE EXCLUSIVE on `document_chunks` (reads and writes go on).
- Check after: `SELECT to_regclass('public.idx_document_chunks_embedding')` is NULL; R12-STORE read again; record `owner started S12-5 <slug>: <UTC time>`.
- Way back: from psql, the definition the report printed (today on legal and finance: `CREATE INDEX idx_document_chunks_embedding ON public.document_chunks USING hnsw (embedding vector_cosine_ops) WITH (m='64', ef_construction='200')`), run as `CREATE INDEX CONCURRENTLY ...` with `SET maintenance_work_mem = '512MB'` (the float4 graph is ~0.35 GB) and `SET statement_timeout = '0'`; 5 to 30 minutes on Micro. Meanwhile a site switched back to `float4` searches float4 by exact scan (slower, same results).

## Deferred

Not steps of this plan (12-PLAN-INDEX.md, "Deferred"; owner decision Q1-iii):

- Step 2 of the float4 removal (clearing the float4 values, then a rewrite): a one-way door for precision; the record carries `step 2 <slug>: deferred (12-PLAN-INDEX.md, Deferred)`.
- Reclaiming free space (`VACUUM FULL public.document_chunks` under ACCESS EXCLUSIVE for the whole rewrite, or `pg_repack -k` online after `CREATE EXTENSION pg_repack`): needs free disk for the compacted copy beside the old file (live data plus rebuilt indexes) and a few GB of HNSW temporary files. Recommended before the copy lands on a site (12-MEASUREMENT.md, medical). On legal and finance the reclaimable share is small (about 0.2 GB of TOAST each), so the reclaim gains little there.
