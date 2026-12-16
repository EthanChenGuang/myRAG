# Plan 11-21, gates Revision 5 (proposed): the dense leg of organisation R while organisation L is loaded

Status: **proposed, not registered.** Written 2026-12-14 on branch `plan/11-21-gates-rev` (base `main` at `be955c5e`). Planning only: no code, no helper change, no call to a project or a vendor, nothing spent. Every SQL text below is shown, not run. `11-GATES.md`, `11-OWNER-STEPS.md`, `configs/` and `checks/` are **not** changed by this branch (see "How this becomes a registered rule").

It is a revision in the sense of "How a rule changes" of `11-GATES.md`: step OS-21-1 has not started and no result of plan 11-21 exists (task 1, the helper change, is merged; task 2 and the owner step are held). What caused it is a result from outside the plan: the local bench of quick 261213-oy6 (`.planning/quick/261213-oy6-hnsw-profile-isolation/261213-oy6-SUMMARY.md`, addendum 1).

## 1. Why OS-21-1 is held

- Organisations R and L share `document_chunks` and its one HNSW index `idx_document_chunks_embedding`. The dense leg of `hybrid_search_chunks` walks that index for `ef_search` = 2 x limit candidates and applies the tenant test afterwards. With L holding the same corpus as R, about half of every candidate list of R is L's rows.
- Bench, two tenants of 43,002 rows, limit 75, `ef_search` 150, shared index: 9 of 20 requests came back short (minimum 63 rows), recall 0.968; with topics a tenant lacks, 10 of 20 requests returned 0 rows. With one partial HNSW index per tenant: 75 rows for all 20, recall 1.000, at the latency of a one-tenant index.
- The same holds the other way: without its own index L's dense leg is shortened by R, and rule G10-3 (equivalence of L with R) would measure the crowding, not the re-ingest.
- Revision 4 says "No SQL migration is needed". That sentence is what this revision changes.

Not caused by this: the lexical legs, the candidate vectors of plan 11-12 (`chunk_embeddings` has its own per-profile indexes), and the half-precision copy (section 7).

## 2. What changes (ledger)

| Id | What | Where it would be registered |
|---|---|---|
| R5-01 | "No SQL migration is needed" becomes: migration `1051_dense_profile_scope.sql` is applied on the finance database before step OS-21-1 (write run W-21-3). It takes no new number | Revision 5 paragraph of `11-GATES.md`; plan objective |
| R5-02 | Two partial HNSW indexes, one per tenant, exist and are valid before the start word is accepted: L's built while L is empty, then R's (write run W-21-4, owner's psql, `CREATE INDEX CONCURRENTLY`) | group G10, new rule G10-10 |
| R5-03 | The switch `dense_profile_scope` stays off (no row in `rag_runtime_settings`) for the whole of plan 11-21. The tenant index needs no switch | rule G10-10 |
| R5-04 | The dense guard: a sample of 20 on R through the product function, ANN against exact, read before anything, after 1051, after the indexes, between rank files, and after the ingest; once on L after the ingest | rule G10-10, registered probe text (section 5) |
| R5-05 | Storage: the projection of decision 30 adds the two tenant indexes (720 MB); a disk stop before the build | rule G10-6 (amended line), rule G7-4 (reserve) |
| R5-06 | New preflight conditions of OS-21-1, new exits, one threat row | group G10 tables; plan threat register |
| R5-07 | Half-precision copy: L is not enabled for it by this plan; the order with Phase 12's finance reading and with the follow-up on `exec/quick-halfvec-isolation` | rule G10-10 (d), section 7 |
| R5-08 | Owner step O-46 (three goes at the desk) | `11-OWNER-STEPS.md` Part 3 |

What does not move: the cap `index-l` $3.00, the estimate, the word `start finance index L`, decision 30's values, the stack commit, rules G10-1 to G10-5 and G10-7 to G10-9, every reading of the equivalence, every rule of plans 11-01 to 11-18. No spend is added: every step here is SQL on the finance database.

## 3. Numbers this revision rests on

| Fact | Value | Source, and whether measured on finance |
|---|---|---|
| R's vectors | 42,167 current ready chunks (about 43,000 rows) | `eval/reports/phase-11-live/baseline-ingest.md`; measured |
| Full HNSW index today | 345 MB (8.2 KB a row: one 1536-dim float4 element fills one 8 KB page) | `.planning/research/VECTOR-SCALE.md` section 1; measured |
| One tenant index at 43k rows | about 352 to 360 MB | quick 261213-oy6, local bench; not measured on finance |
| Both tenant indexes | about 720 MB | derived |
| The ingest of L without tenant indexes | about 1,150 MB (rule G7-4's figure; R measured about 0.96 GB) | registered |
| Lasting growth with this revision | about 1,870 MB; peak about 2,230 MB while R's index is built (its WAL) | derived |
| Free disk | about 6.27 GB of 8 GB | dispatcher's brief of 2026-12-14; not read by this session |
| Compute | Micro (1 GB RAM, `shared_buffers` 256 MB) | VECTOR-SCALE, inferred; check C1 reads it |
| HNSW bytes after L | full index about 690 MB + 720 MB of tenant indexes = about 1.4 GB on 1 GB of RAM | derived |
| What R's search reads after L | R's tenant index only, about 352 MB: today's footprint | bench (`Index Scan using` the tenant index, switch off) |
| Build time of R's index on Micro | not measured. Local: 62 to 98 s with 3 workers. Medical on Micro: 76 minutes for 461k rows. Plan for 7 to 30 minutes | quick summary; owner desk hand-off of 2026-12-07 |
| Extra write cost | every chunk written for R or L enters two HNSW indexes (full and its tenant's): about 3.4 ms more a row, about 2.5 minutes over L's whole ingest of 4.5 hours | `OWNER-HANDOFF.md` of the quick |
| Whole-version writers (60 s budget of 1031 and 1032) | about 8,800 rows a version with one extra index, instead of 17,600 | same; check C2 reads the largest version |

Two consequences to keep in view. The 1.4 GB of HNSW no longer fits RAM, so the hours of the ingest (writes into the full index and L's index) compete with R's reads for the cache: this is why the guard is also read between rank files. And the full index stays: media and overview retrieval and the legacy match RPCs read it and carry no tenant constant, so they are not protected by a tenant index (section 8, limit 1). The finance deployment runs `RAG_PIPELINE=v2` (`configs/site-variables.json`), so chat and embed are protected.

## 4. Order at the owner's desk

All of it happens before the word `start finance index L` counts. Read steps are sent by the session through the Management API with `read_only: true` unless marked psql. Write steps are the owner's, each after its report and its go (rule V-10).

| # | Step | Kind | Who | Line it leaves in `REC/site-l-index.md` |
|---|---|---|---|---|
| 1 | Target check (rule V-9): the project ref is finance, `muqcvcufvtfwhmrhqdjc` | read | session | as today |
| 2 | C1 catalog and settings, C2 tenants and sizes (section 6) | read | session | `dense prerequisites: 1048 body yes, 1051 no, scope row none, pgvector <v>, shared_buffers <MB>`; `storage projection (L)` in its amended form |
| 3 | Guard reading B0 on R (section 5), run twice, the second is read | psql, rolled back | owner | `dense guard R (B0): ...` and `dense guard R (B0): holds` |
| 4 | **W-21-3**: apply `supabase/migrations/1051_dense_profile_scope.sql` | write | owner, after `go W-21-3` | `write W-21-3: 1051 applied <UTC minute>`; C3: `1051: patched 1 of 1, timeout 15s kept, grants service_role only` |
| 5 | Guard reading B1 on R | psql, rolled back | owner | `dense guard R (B1, after 1051): holds` |
| 6 | **W-21-4**: `CREATE INDEX CONCURRENTLY` for L (empty, instant), then for R | write, psql direct or session connection | owner, after `go W-21-4` | `dense tenant index L: valid, <MB>`; `dense tenant index R: valid, <MB>, built in <minutes>` |
| 7 | C4 validity and sizes; guard reading B2 on R with the index-use read | read; psql | session; owner | `dense index used by R: tenant`; `dense guard R (B2, indexed): holds` |
| 8 | C5 disk | read, dashboard | owner | `disk before L: <GB> free of 8, database <MB>` |
| 9 | The word `start finance index L` (unchanged). The preflight of OS-21-1 now also requires the lines of steps 4 to 8 | owner-started | owner | as today |
| 10 | Between rank files: guard reading D-n on R. `fails`: the next rank file is not started | psql | owner or continuation session's ask | `dense guard R (D-<n>): holds` |
| 11 | After the ingest and before any run of OS-21-2: guard readings A on R and on L; C4 again; C5 again | psql; read | owner; session | `dense guard R (after L): holds`; `dense guard L: holds`; `G10-10: PASS` |

Steps 3 to 8 fit one sitting of about an hour, most of it the build of R's index. A quiet hour is better: the build uses the one CPU that R's searches use.

## 5. The dense guard (rule G10-10 (c))

**What is measured.** The product's own function, not a copy of its query: `hybrid_search_chunks` with the tenant, the active embedding profile, a stored chunk vector as the query, dense limit 75, no lexical leg. ANN arm: default arguments (`ef_search` 150, iterative scan off), as chat sends them. Exact arm: `p_exact_scan_cutoff => 100000`, which makes the function rank every row of the tenant (the tenant holds fewer than 100,000 vectors). So the reading goes through the 1051-patched body, the real filter and the real planner choice.

**Sample.** 20 current, ready chunks of the tenant, fixed by `ORDER BY md5(id::text || 'p11-21-dense-guard'), id`. R is not written by plan 11-21 (rule G10-1), so every reading uses the same 20 vectors. Stated limit: stored chunk vectors are not question vectors; the reading shows what the index returns, not answer quality.

**Values of one reading.** `errors`; `rows_median` and `rows_min` of the ANN arm; `recall` = ANN ids found in the exact ids, over the exact count, as mean and minimum; `ann_p50_ms` and `ann_p95_ms` (nearest rank over the 20 calls, measured inside the database, so without network); the modes the two arms reported. Shown, never read: the same sample with `p_dense_storage => 'halfvec'` (section 7).

**Run twice in a row; the second run is read** (warm cache). The first is recorded as `cold`.

**`holds` exactly when all of these are true:**

1. `errors` is 0, the ANN arm reported `ann` and the exact arm `exact`;
2. `rows_median` is at least 68 and `rows_min` is at least 68 (nine tenths of the limit, the form of 08.1-32; the minimum is added because a tenant of 42,000 rows can only come back short through the filter effect);
3. `recall_mean` is at least 0.95, and from B1 on not more than 0.02 below B0's;
4. from B1 on: `ann_p50_ms` at most 1.25 x B0's + 10 ms and `ann_p95_ms` at most 1.5 x B0's + 25 ms. For the readings between rank files (D-n) the latency bound is 3 x B0's p95 + 50 ms, because the ingest is running; conditions 1 to 3 are unchanged.

Shown beside it, not read: `search budget 400 ms: within | above` (the chat budget of `eval/config/latency-budgets.json`; the probe's time is not the stage time).

**What each `fails` leads to.**

| Reading | `fails` leads to |
|---|---|
| B0 | Nothing is applied or built. `plan 11-21 stopped: dense guard R (B0)`: R's dense leg is already outside the thresholds, which is a finding about the site, not about L |
| B1 | Rollback 1 (section 9). `plan 11-21 stopped: dense guard R (B1)` |
| B2, or `dense index used by R: full` | The word is not accepted. Rollback 2 is offered. `waiting for the owner: dense guard R (B2)` |
| D-n | The next rank file is not started; the batch stays resumable. After 15 minutes without ingest the guard is read once more: `holds` continues the ingest, a second `fails` is `waiting for the owner: dense guard R (during the ingest)` |
| A on R | `G10-10: FAIL (R)` and `plan 11-21 stopped: dense guard R (after L)`: a stop (decision 16), never a phase outcome, and no run of OS-21-2 starts. Section 9, rollback 4 lists what the owner can choose |
| A on L | `G10-10: FAIL (L)`; the runs on L do not start, because rule G10-3 would read the index effect as a re-ingest difference. Same stop |

**Probe text (psql, one tenant per run; shown, not run).** The function creates a temporary table and is therefore not a read-only statement for the API; nothing permanent is written and the transaction is rolled back. `:tenant_key` is the tenant key of R (or L) from `PRIV/site/organisations.json`; `:profile_id` is the `active profile` of the registered line `R before (11-21)`. Neither value is committed or printed in a record.

```sql
\set ON_ERROR_STOP on
SELECT set_config('p11.tenant', :'tenant_key', false) <> '' AS tenant_set,
       set_config('p11.profile', :'profile_id', false) <> '' AS profile_set;

-- index use, before: counters of the HNSW indexes on document_chunks
SELECT indexrelname, idx_scan FROM pg_stat_user_indexes
WHERE schemaname = 'public' AND relname = 'document_chunks'
  AND (indexrelname = 'idx_document_chunks_embedding' OR indexrelname LIKE 'idx_dc_emb_t_%') ORDER BY 1;

BEGIN;
DO $guard$
DECLARE
  c_limit constant integer := 75;
  c_n constant integer := 20;
  v_tenant text := current_setting('p11.tenant');
  v_profile text := current_setting('p11.profile');
  v_s record;
  v_t0 timestamptz;
  v_ann text[]; v_exact text[]; v_half text[];
  v_mode_ann text; v_mode_exact text;
  v_modes_ok boolean := true;
  v_ms numeric[] := '{}'; v_rows integer[] := '{}'; v_recall numeric[] := '{}'; v_half_recall numeric[] := '{}';
  v_errors integer := 0; v_half_state text := 'not asked';
  v_hit integer;
BEGIN
  FOR v_s IN
    SELECT c.id, c.embedding FROM public.document_chunks c
    WHERE c.tenant_key = v_tenant AND c.is_current AND c.status = 'ready' AND c.embedding IS NOT NULL
    ORDER BY md5(c.id::text || 'p11-21-dense-guard'), c.id LIMIT c_n
  LOOP
    BEGIN
      v_t0 := clock_timestamp();
      SELECT array_agg(h.chunk_id::text), min(h.dense_mode) INTO v_ann, v_mode_ann
      FROM public.hybrid_search_chunks(p_tenant_key => v_tenant, p_profile_id => v_profile, p_query_embedding => v_s.embedding,
        p_lexical_tokens => ARRAY['p11guard'], p_dense_limit => c_limit, p_lexical_limit => 0) h;
      v_ms := v_ms || round((1000 * extract(epoch FROM clock_timestamp() - v_t0))::numeric, 1);
      DROP TABLE IF EXISTS pg_temp._hybrid_eff_profile;

      SELECT array_agg(h.chunk_id::text), min(h.dense_mode) INTO v_exact, v_mode_exact
      FROM public.hybrid_search_chunks(p_tenant_key => v_tenant, p_profile_id => v_profile, p_query_embedding => v_s.embedding,
        p_lexical_tokens => ARRAY['p11guard'], p_dense_limit => c_limit, p_lexical_limit => 0, p_exact_scan_cutoff => 100000) h;
      DROP TABLE IF EXISTS pg_temp._hybrid_eff_profile;

      v_modes_ok := v_modes_ok AND v_mode_ann = 'ann' AND v_mode_exact = 'exact';
      SELECT count(*) INTO v_hit FROM unnest(COALESCE(v_ann, '{}')) a WHERE a = ANY (COALESCE(v_exact, '{}'));
      v_rows := v_rows || COALESCE(cardinality(v_ann), 0);
      v_recall := v_recall || round(v_hit::numeric / greatest(COALESCE(cardinality(v_exact), 0), 1), 4);
    EXCEPTION WHEN OTHERS THEN
      v_errors := v_errors + 1;
      RAISE NOTICE 'guard request failed: %', SQLSTATE;
    END;

    -- shown, never read: the same request served from the half-precision copy (section 7)
    BEGIN
      SELECT array_agg(h.chunk_id::text) INTO v_half
      FROM public.hybrid_search_chunks(p_tenant_key => v_tenant, p_profile_id => v_profile, p_query_embedding => v_s.embedding,
        p_lexical_tokens => ARRAY['p11guard'], p_dense_limit => c_limit, p_lexical_limit => 0, p_dense_storage => 'halfvec') h;
      DROP TABLE IF EXISTS pg_temp._hybrid_eff_profile;
      SELECT count(*) INTO v_hit FROM unnest(COALESCE(v_half, '{}')) a WHERE a = ANY (COALESCE(v_exact, '{}'));
      v_half_recall := v_half_recall || round(v_hit::numeric / greatest(COALESCE(cardinality(v_exact), 0), 1), 4);
      v_half_state := 'served';
    EXCEPTION WHEN OTHERS THEN
      v_half_state := 'not served (' || SQLSTATE || ')';
    END;
  END LOOP;

  RAISE NOTICE 'dense guard sample: limit=% n=% errors=% modes_ok=% rows_median=% rows_min=% recall_mean=% recall_min=% ann_p50_ms=% ann_p95_ms=% halfvec=% halfvec_recall_mean=%',
    c_limit, cardinality(v_rows) + v_errors, v_errors, v_modes_ok,
    (SELECT percentile_disc(0.5) WITHIN GROUP (ORDER BY x) FROM unnest(v_rows) x),
    (SELECT min(x) FROM unnest(v_rows) x),
    (SELECT round(avg(x), 3) FROM unnest(v_recall) x),
    (SELECT min(x) FROM unnest(v_recall) x),
    (SELECT percentile_disc(0.5) WITHIN GROUP (ORDER BY x) FROM unnest(v_ms) x),
    (SELECT percentile_disc(0.95) WITHIN GROUP (ORDER BY x) FROM unnest(v_ms) x),
    v_half_state,
    (SELECT round(avg(x), 3) FROM unnest(v_half_recall) x);
END
$guard$;
ROLLBACK;

-- index use, after (wait a few seconds: the counters are flushed when the transaction ends)
SELECT indexrelname, idx_scan FROM pg_stat_user_indexes
WHERE schemaname = 'public' AND relname = 'document_chunks'
  AND (indexrelname = 'idx_document_chunks_embedding' OR indexrelname LIKE 'idx_dc_emb_t_%') ORDER BY 1;
```

Reading of the two counter reads: from B2 on, the counter of R's tenant index rose by at least 20 and the counter of the full index by less than 20 (other traffic may add a few): `dense index used by R: tenant`. Otherwise `dense index used by R: full`, which fails B2 whatever the sample says: before L exists both indexes return the same rows, so the counter is the only evidence that R will not read the shared index once L is in it.

The probe text was not executed. The helper task (section 10) proves it on a local database before the owner sees it, and the proven text is what gets registered.

## 6. Read-only checks, in order (shown, not run)

Sent by the session through `POST https://api.supabase.com/v1/projects/muqcvcufvtfwhmrhqdjc/database/query` with `read_only: true`. `<R>`, `<L>` are tenant keys, substituted by the session from the private file and never written to a record.

**C1. Catalog and settings (before anything).**

```sql
SELECT
  (SELECT extversion FROM pg_extension WHERE extname = 'vector')                                   AS pgvector,
  current_setting('shared_buffers')                                                                 AS shared_buffers,
  current_setting('maintenance_work_mem')                                                           AS maintenance_work_mem,
  current_setting('max_parallel_maintenance_workers')                                               AS parallel_maintenance_workers,
  to_regclass('public.rag_runtime_settings') IS NOT NULL                                            AS has_1044,
  (SELECT count(*) FROM pg_proc WHERE proname = 'hybrid_search_chunks' AND pronamespace = 'public'::regnamespace) AS search_overloads,
  (SELECT count(*) FROM pg_proc WHERE proname = 'hybrid_search_chunks' AND pronamespace = 'public'::regnamespace
     AND strpos(prosrc, 'v_halfvec') > 0)                                                           AS with_1048_body,
  (SELECT count(*) FROM pg_proc WHERE proname = 'hybrid_search_chunks' AND pronamespace = 'public'::regnamespace
     AND strpos(prosrc, 'dense-profile-scope') > 0)                                                 AS with_1051_body,
  to_regprocedure('public.rag_dense_tenant_index(text)') IS NOT NULL                                AS has_tenant_index_fn;

SELECT key, value FROM public.rag_runtime_settings ORDER BY key;          -- expect no row with key dense_profile_scope

SELECT c.relname AS index_name, i.indisvalid, i.indisready, pg_relation_size(c.oid) / 1048576 AS mb,
       pg_get_indexdef(c.oid) AS definition
FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
WHERE i.indrelid = 'public.document_chunks'::regclass AND pg_get_indexdef(c.oid) LIKE '%hnsw%' ORDER BY 1;
```

Expected before W-21-3: `search_overloads` 1, `with_1048_body` 1, `with_1051_body` 0, `has_1044` true, no `dense_profile_scope` row, one HNSW index (`idx_document_chunks_embedding`, valid). `with_1048_body` 0 is the stop `plan 11-21 stopped: 1048 not applied` (1051 refuses with 55000 anyway). pgvector below 0.8 changes nothing here; it only rules out the iterative-scan alternative of section 8.

**C2. Tenants, sizes, largest version, half-precision state.**

```sql
SELECT tenant_key = '<R>' AS is_r, tenant_key = '<L>' AS is_l,
       count(*) AS chunks, count(*) FILTER (WHERE embedding IS NOT NULL) AS vectors,
       count(DISTINCT chunking_profile_id) AS chunking_profiles
FROM public.document_chunks GROUP BY tenant_key ORDER BY vectors DESC;    -- expect R about 43,000; L absent; one profile

SELECT max(n) AS largest_version_chunks FROM (
  SELECT count(*) AS n FROM public.document_chunks WHERE tenant_key = '<R>' GROUP BY document_id) s;

SELECT pg_database_size(current_database()) / 1048576                               AS database_mb,
       pg_total_relation_size('public.document_chunks') / 1048576                   AS document_chunks_mb,
       pg_relation_size('public.idx_document_chunks_embedding') / 1048576           AS full_hnsw_mb,
       (SELECT coalesce(sum(size), 0) / 1048576 FROM pg_ls_waldir())                AS wal_mb;

SELECT (s.tenant_key = '<R>') AS is_r, (s.tenant_key = '<L>') AS is_l, s.status FROM public.rag_halfvec_state s;
SELECT (h.tenant_key = '<R>') AS is_r, count(*) AS copy_rows FROM public.rag_chunk_halfvec h GROUP BY 1;
```

Readings: `largest version (R): <n> chunks`, with the note `above 5,000` when it is (a whole-version re-insert of that document then nears the 60 s budget with two indexes; it does not block this plan, it is carried to plans 11-19 and 11-20). The amended projection line, replacing the form of rule G10-6: `storage projection (L): <now> MB now, <now + 1870> MB with L and both tenant indexes, of 4096`, followed by the unchanged fixed line on the candidate vectors of plan 11-12. Above 4,096 it is shown, and the answer stays the owner's (OP-8 of the plan, unchanged). If `pg_ls_waldir()` is refused for the role, `wal_mb` reads `not read` and the dashboard figure of C5 stands alone.

**C3. After W-21-3 (migration 1051).**

```sql
SELECT count(*) FILTER (WHERE strpos(p.prosrc, 'dense-profile-scope') > 0) AS patched, count(*) AS total,
       bool_and(p.proconfig @> ARRAY['statement_timeout=15s'])  AS timeout_kept,
       bool_and(p.proconfig @> ARRAY['search_path=""'])          AS search_path_empty,
       bool_and(NOT has_function_privilege('anon', p.oid, 'EXECUTE')
            AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
            AND has_function_privilege('service_role', p.oid, 'EXECUTE')) AS grants_ok
FROM pg_proc p WHERE p.proname = 'hybrid_search_chunks' AND p.pronamespace = 'public'::regnamespace;   -- expect 1 | 1 | t | t | t

SELECT count(*) AS scope_rows FROM public.rag_runtime_settings WHERE key = 'dense_profile_scope';      -- expect 0
SELECT index_name, index_present, index_valid FROM public.rag_dense_tenant_index('<R>');               -- expect present false
SELECT index_name, index_present, index_valid FROM public.rag_dense_tenant_index('<L>');               -- expect present false
```

The exact spelling of the `search_path` entry in `proconfig` is checked by the helper task against a local apply; if it differs the line is corrected before registration, not at the desk.

**W-21-4, the owner's psql (direct connection or session pooler, port 5432; not the Management API, not the transaction pooler; shown, not run).**

```sql
\set ON_ERROR_STOP on
SHOW maintenance_work_mem;
SET statement_timeout = 0;
SET lock_timeout = '5s';
-- L first: the tenant is empty, the index is created at once and grows as rows are written
SELECT create_sql FROM public.rag_dense_tenant_index(:'l_key') \gexec
-- then R: about 43,000 rows; do not close the terminal; a cancelled build leaves an invalid index (drop_sql, then again)
SELECT create_sql FROM public.rag_dense_tenant_index(:'r_key') \gexec
```

`\gexec` sends the statement the function returns, so no key is typed into a statement and nothing runs inside a transaction block. `maintenance_work_mem` is left at the instance's value on Micro: raising it to the 0.5 GB the graph wants would take half the RAM from the running site.

**C4. After W-21-4, and again after the ingest.**

```sql
SELECT 'R' AS org, index_present, index_valid, pg_relation_size(to_regclass('public.' || index_name)) / 1048576 AS mb
FROM public.rag_dense_tenant_index('<R>')
UNION ALL
SELECT 'L', index_present, index_valid, pg_relation_size(to_regclass('public.' || index_name)) / 1048576
FROM public.rag_dense_tenant_index('<L>');

SELECT count(*) AS indexes_naming_flip_columns FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
WHERE i.indrelid = 'public.document_chunks'::regclass
  AND (pg_get_indexdef(c.oid) ~ '\mis_current\M' OR pg_get_indexdef(c.oid) ~ '\mstatus\M');             -- expect 0 (migration 1033)
```

Expected after the build: both present and valid; R about 350 MB, L one page. After the ingest: L about the size of R's (within 15%), and the full index about twice its size of C2. An `index_valid` false is repaired by its `drop_sql` and a new build, inside the same go.

**C5. Disk.** The Supabase dashboard of the finance project, Database, disk usage (SQL cannot read the volume). Before W-21-4 and again before the word: at least **3.0 GB free** (1.87 GB of lasting growth, 0.36 GB of build WAL, the rest margin). Below it: `waiting for the owner: disk below 3 GB free`, and nothing is built. After the ingest the figure is recorded (`disk after L: <GB> free of 8, database <MB>`); below 2.0 GB free the record carries `disk after L: below 2 GB free`, which plans 11-12, 11-19 and 11-20 read before their own writes.

## 7. Half-precision copy (Phase 12) and the isolation follow-up

State on finance, as briefed: migrations 1047 to 1050 applied, write run W12-1 done (R converted, `ready`), `RAG_DENSE_STORAGE` still `float4` on the deployment, so no search reads the copy today.

| Point | What holds | What this revision registers |
|---|---|---|
| L's ingest and the copy | The sync trigger of 1047 writes a copy row only for a tenant whose state is `converting` or `ready`. L has no state row, so the ingest writes nothing into `rag_chunk_halfvec`; the copy and its one index `rag_chunk_halfvec_hnsw` stay R-only | Check C2 before, and after the ingest: no state row for L, 0 copy rows for L. Line `half-precision copy: R only` |
| Enabling L | The copy has no tenant or profile predicate in its index. With L enabled the copy index would hold both tenants and R's half-precision search would be shortened exactly as section 1 describes, with no tenant index to prevent it | Rule G10-10 (d): plan 11-21 runs no `rag:halfvec` command. On finance, while L exists, no `rag:halfvec enable` for L and no `--all` form, until follow-up A (`exec/quick-halfvec-isolation`: profile column and partial indexes on the copy) is merged, applied on finance and a guard reading on the halfvec arm holds for R; or the owner says otherwise in the executing session |
| A later flip to `RAG_DENSE_STORAGE=halfvec` on finance (Phase 12, owner step) | R is `ready` and is served from the R-only copy; L is not ready and is served by float4 through its tenant index (`dense_storage_unavailable`, not degraded). Both stay isolated | Nothing changes here. After such a flip R's float4 tenant index is no longer read by v2 search; it is kept as the way back until the flip is settled, then its `drop_sql` returns about 0.36 GB (owner step, not of this plan) |
| Phase 12's finance reading (`dense-leg-run.mts`, four arms on R) | Its float4 ANN arm reads R's tenant index once that exists. Taken between L's load and a tenant index it would read a shortened float4 arm and favour halfvec for the wrong reason | The reading is taken either before W-21-4 or after `G10-10: PASS`, never between the start of OS-21-1 and that line; the Phase 12 record names which (`float4 ANN arm index: full | tenant`) |
| `rag:halfvec removal-report` | It refuses (exit 3) while a tenant with float4 vectors is not `ready`: with L loaded and not enabled it refuses, which is right, because L reads float4. The two tenant indexes are float4 HNSW indexes the report does not list for dropping | Stated limit 3 of section 8 |
| The follow-up migration, when it lands | If it redefines or rewrites `hybrid_search_chunks`, the marker `dense-profile-scope` must survive (re-run rule of 1051), and the guard is read once on R after it is applied on finance (`dense guard R (after <migration>)`), before any other write | One sentence of rule G10-10 (d). Until then nothing of plan 11-21 waits for the follow-up |
| The guard's halfvec arm | Shown, never read: `halfvec=served`, `halfvec_recall_mean`. It gives Phase 12 a free before-and-after of R on the copy across L's load | Section 5 |

## 8. Stated limits and what is not done

1. **Media and overview retrieval, and any `RAG_PIPELINE=legacy` reader, are not protected.** `match_document_chunks` and `match_documents_by_workspace` carry no tenant constant on the chunk row, so they keep reading the full index, which holds L after the ingest. With `ef_search` at least 100 and two equal tenants a request for up to about 40 rows still fills; recall is not measured here. The finance deployment runs v2. This is follow-up B of the quick, not this plan.
2. **The switch `dense_profile_scope` is not turned on.** Finance has one chunking profile. When a later plan builds a second profile on L (11-19, 11-20), L's own tenant index holds both profiles and L's dense leg is shortened; R's is not, because R's index holds R's rows only. That is a question for the revision that registers those plans.
3. **The full index stays** and keeps growing with every tenant; nothing here drops it.
4. **The cache does not fit.** About 1.4 GB of HNSW on 1 GB of RAM. R's reads touch 352 MB of it, as today. If the guard holds on rows and recall but fails on latency after the ingest, the remedy is the compute size (Micro to Small, about $5 a month more, a restart of about a minute), an owner decision outside this plan; VECTOR-SCALE stage 1 (halfvec) halves the footprint for R at no cost.
5. **Alternative not taken:** `RAG_HNSW_ITERATIVE_SCAN=relaxed_order` on the deployment instead of the indexes. It restores the row count (PGlite reading) but needs pgvector 0.8, keeps one shared index in the cache and was not measured on real Postgres. Check C1 records the version so the owner can still choose it.
6. **The guard is a sample of 20 stored vectors on one day.** It detects the filter effect (rows, recall against exact) reliably; its latency bounds are relative to a baseline taken minutes earlier on a shared Micro instance and can trip on noise, which is why each reading is run twice and D-n is repeated once.

## 9. Rollback

| # | When | Steps (the owner's, each by its own go) | What it leaves |
|---|---|---|---|
| 1 | After W-21-3, before any index (B1 `fails`, or the owner stops) | 1051 holds no down file. With no `dense_profile_scope` row the dense query text is the 1048 text, so the first step is only to confirm C3 (`scope_rows` 0). If the function itself must go back: re-run `1048_halfvec_search.sql` (it drops and recreates the function with its 15 s timeout), then C1 must read `with_1051_body` 0; the three helper functions of 1051 stay and are inert | the state before W-21-3 |
| 2 | After W-21-4, before the word | From psql: `SELECT drop_sql FROM public.rag_dense_tenant_index(:'r_key') \gexec` and the same for L (`DROP INDEX CONCURRENTLY IF EXISTS`). Then C4 (`index_present` false twice) and one guard reading on R | the state after W-21-3; about 0.36 GB returned |
| 3 | During the ingest (D-n `fails` twice) | No rank file is started; the running batch is left to finish or is resumed later with `--resume` (no row is deleted to retry, as today). The owner chooses: wait and read again; continue at a quiet hour; or stop the plan (decision 16) | a partial L, which the existing cleanup rule of group G10 already covers |
| 4 | After the ingest (`G10-10: FAIL`) | In this order, each a separate decision: (i) read C4 and the index-use counters; an invalid or unused tenant index is rebuilt (`drop_sql`, `create_sql`); (ii) a fail on latency only: the compute size (limit 4); (iii) removing L: plan 11-21 deletes no row of L (registered). It would be a later write run the owner asks for, followed by `REINDEX INDEX CONCURRENTLY public.idx_document_chunks_embedding` and `VACUUM (ANALYZE) public.document_chunks`, because deleted rows stay in the HNSW graph until then | as chosen; R's tenant index stays in every case, it is what keeps R correct while L exists |
| 5 | Never by this plan | Dropping R's tenant index while L holds rows; turning the scope switch on; enabling L for the half-precision copy | |

## 10. How this becomes a registered rule

A commit of `11-GATES.md` that the helper's `GATE_AMENDMENTS` does not name becomes the gates commit of every step, and every saved preflight of plans 11-01 to 11-18 would then fail (`11-PLAN-INDEX.md`, "Merge order of a gates revision"). The helper is code, and this session writes none. So this file is the complete text to register, and the registration is three commits on one branch, merged together:

1. **Gates and owner steps** (planning, branch `plan/11-21-rev5`, started from the `main` that holds this file): the paragraph "Revision 5" in the header of `11-GATES.md` (section 2 of this file); rule G10-10 with parts (a) migration and switch, (b) tenant indexes and index use, (c) the guard of section 5, (d) the half-precision copy; the amended projection line of rule G10-6; in rule G7-4 the reserve for organisation L read as 1,860 MB instead of 1,500 MB while L is not ingested (L's tenant index, 360 MB; R's is already in `db-size` once built); write runs W-21-3 and W-21-4 in the write-run table; the new waits (`go W-21-3`, `go W-21-4`, `dense guard R (B2)`, `dense guard R (during the ingest)`, `disk below 3 GB free`) and stops (`1048 not applied`, `dense guard R (B0)`, `dense guard R (B1)`, `dense guard R (after L)`) in the exits table; owner step O-46 in `11-OWNER-STEPS.md`. The sentence of Revision 4 "No SQL migration is needed" is marked `Revision 5` in place.
2. **Helper** (executor, Opus; "Amendment 8", in the form of task 1 of plan 11-21, tests first): `GATE_AMENDMENTS` names the commit of item 1 with OS-21-1 and OS-21-2 alone; `preflight --step OS-21-1` additionally requires the lines `write W-21-3`, `dense tenant index L: valid`, `dense tenant index R: valid`, `dense index used by R: tenant`, `dense guard R (B2, indexed): holds` and `disk before L`; a command `dense-guard --notice F --baseline F --kind b0|b1|b2|during|after --record R --label L` that recomputes `holds | fails` from a saved probe output by the four conditions of section 5; `l-projection` prints the amended line; `readings --rules g10` requires `G10-10: PASS` before the closing line; the probe text of section 5 and the checks C1 to C4 are proven on a local Postgres with two fixture tenants (the bench of the quick) and stored with their hashes. One case per `fails` row of section 5.
3. **Plan text**: tasks 2 and 3 of `11-21-PLAN.md` gain the steps of section 4 (task 2: steps 1 to 8, with the two goes; task 3: steps 10 and 11), and the threat register gains the row below.

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-11-210 | Denial of service | a second tenant in the shared HNSW index shortens and slows the dense leg of the live organisation R; the build or the ingest exhausts the disk or the cache | high | mitigate | migration 1051 and one partial index per tenant before the word (`dense tenant index R: valid`, `dense index used by R: tenant`); the guard at B0, B1, B2, between rank files and after the ingest (`G10-10`); the disk stop at 3 GB free; rollbacks 1 to 4 |

Until all three are merged, OS-21-1 stays held and the word `start finance index L` starts nothing.

## 11. What the owner approves

Approving this revision approves its registration (section 10) and nothing on the database. The two database writes are approved separately, at the desk, each after its own report.

**The text to approve (shown to the owner as it stands):**

> Plan 11-21, gates Revision 5. Before organisation L is loaded into the finance database:
> 1. migration 1051 is applied on finance (it changes one expression of the search function; with its switch off, which it stays, search results do not change);
> 2. two partial vector indexes are built from my psql, one for L (empty, instant) and one for R (about 43,000 rows, 7 to 30 minutes, about 0.36 GB each, 0.72 GB in all when L is loaded);
> 3. R's dense search is measured before and after each of these, between the rank files of the ingest and after it (20 requests, limit 75; it holds when no request fails, at least 68 of 75 rows come back, recall against the exact result is at least 0.95, and latency stays within 1.25 x + 10 ms at p50 and 1.5 x + 25 ms at p95 of today's reading);
> 4. nothing is built with less than 3.0 GB of free disk; with L and both indexes the database grows by about 1.87 GB;
> 5. organisation L is not enabled for the half-precision copy, and the scope switch stays off;
> 6. if R's reading fails after the ingest, the plan stops and asks me; it deletes nothing.
> Known and accepted: media and overview retrieval still read the shared index; the vector indexes together (about 1.4 GB) are larger than the instance's memory. No money is spent by this revision; the cap `index-l` $3.00 and the word `start finance index L` are unchanged.

**Reply that approves it:** `11-21 revision 5: approved`

**Later, at the desk, each after its report:** `go W-21-3` (apply migration 1051), then `go W-21-4` (build the two indexes). The answer to decision 30, the cap line and the word keep their registered form: `30 a; index-l approved; start finance index L`.

A reply `11-21 revision 5: not approved` leaves OS-21-1 held; the alternatives are limit 5 of section 8 (iterative scan), or decision 30 (b).

## Sources

`11-21-PLAN.md`, `11-GATES.md` (group G10, rules G7-4, V-4, V-8, V-10), `11-REVISION-4-LEDGER.md`, `11-PLAN-INDEX.md`; `supabase/migrations/1051_dense_profile_scope.sql`, `1048_halfvec_search.sql`, `1047_halfvec_store.sql`, `1049_halfvec_legacy_rpcs.multi-tenant.sql`; `.planning/quick/261213-oy6-hnsw-profile-isolation/261213-oy6-SUMMARY.md` and `OWNER-HANDOFF.md`; `.planning/research/VECTOR-SCALE.md`; `08.1-32-PLAN.md` (the guard's form); `AGENTS.md` (Phase 12, profile-scoped dense search). Not read: the finance database, the dashboard, the branch `exec/quick-halfvec-isolation`.
