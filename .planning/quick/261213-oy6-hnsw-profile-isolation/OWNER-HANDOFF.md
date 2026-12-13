# Owner hand-off: profile-scoped dense search (quick 261213-oy6, migration 1051)

Nothing here was run on a hosted database. Every step is the owner's, report first. The switch is off until step 5; steps 1 to 4 change no
search result. Medical (rag-med, project `myrag-medical`) first; the other sites the same way when a second chunking profile is built there.

## Cost of each extra index (read before building one)

Write cost. Every row whose `embedding` is written (a new chunk, a re-embed, a rechunk, a restored vector) is inserted into every HNSW
index whose predicate it matches: the full `idx_document_chunks_embedding` and, after this hand-off, its profile partial index and, on a
multi-tenant site, its tenant partial index. One extra matching index doubles the HNSW insert work per vector written; a profile index and
a tenant index triple it. So ingest, `rag:rechunk` and `rag:reembed` throughput drops by about half per extra matching index. The
whole-version writers that re-insert every chunk of a version run under the 60 s budgets of migrations 1031 and 1032 (about 3.4 ms an HNSW
insert live, so about 17,600 rows in 60 s with the full index alone): with one partial index about 8,800 rows, with two about 5,900. Status
and is_current flips are HOT updates (1033) and insert nothing, so publish, supersede and quarantine are not affected. Measure the slowest
writer of the site (the largest version) against its budget after building an index.

Sizes (measured, m 64, 1536 float4, about 8.2 KB a row):

| index | rows | size |
| --- | --- | --- |
| legacy partial (medical) | ~45k | ~307 MB (medical's full index before the second profile) to 352 MB (local bench) |
| second-profile partial (`med-c3-struct2048`) | ~178k | ~1.4 GB |
| tenant partial (finance R or L) | ~43k | ~352 MB |

The full index stays (media and overview retrieval and the legacy pipeline read it), so these sizes add to it.

## 1. Apply migration 1051

Apply `supabase/migrations/1051_dense_profile_scope.sql` (common file, both modes) after 1048 and 1050. It adds the settings key, three
service-role functions and rewrites `hybrid_search_chunks` in place. With no `dense_profile_scope` row the dense query text is the 1048
text. Check:

```sql
SELECT count(*) FILTER (WHERE strpos(prosrc, 'dense-profile-scope') > 0) AS patched, count(*) AS total
FROM pg_proc WHERE proname = 'hybrid_search_chunks' AND pronamespace = 'public'::regnamespace;   -- expect 1 | 1
```

## 2. Report (read only)

```sql
SELECT profile_id, index_name, index_present, index_valid, scope_on, create_sql
FROM public.rag_dense_profile_indexes();
```

or `npm run rag:chunking -- dense-index`. On medical today: `legacy` and `med-c3-struct2048` missing, `scope_on` false.

Sizes to expect: the legacy partial index is about the size the full index had before the second profile (307 MB measured on
medical before 08.1-32's build); the full index stays as it is (1.12 GB).

## 3. Build the legacy partial index (psql, direct connection)

`CREATE INDEX CONCURRENTLY` cannot run inside a transaction: use psql on the direct connection or the session pooler (port 5432), not the
Management API query endpoint, not the transaction pooler. In one psql session:

```sql
SHOW maintenance_work_mem;                 -- the build is fastest when the graph fits: about 0.5 GB for 45k rows at m 64
SET maintenance_work_mem = '512MB';        -- only if the compute size allows it; otherwise leave the default (slower build)
SET statement_timeout = 0;
-- paste create_sql of the legacy row from step 2, it reads:
CREATE INDEX CONCURRENTLY IF NOT EXISTS <index_name> ON public.document_chunks USING hnsw (embedding public.vector_cosine_ops)
  WITH (m = 64, ef_construction = 200) WHERE chunking_profile_id = 'legacy' AND embedding IS NOT NULL;
```

Local reference: 45,000 rows of 1536 dimensions built in 61 s with three parallel workers (benchmark machine, 4 CPUs).

## 4. Verify the index is valid

Re-run step 2: `legacy` must read `index_present = true` and `index_valid = true`. If `index_valid` is false (a cancelled concurrent
build), run its `drop_sql`, then step 3 again.

Optional, only when a request serves the second profile (an eval arm with `p_chunking_override`, or after activating it): build its
partial index the same way (`med-c3-struct2048`, about 1.1 GB; locally 180,000 rows took about 4 minutes). A request whose serving
profiles are `{med-c3-struct2048, legacy}` runs two branches, one per index.

## 5. Turn the switch on

```sql
INSERT INTO public.rag_runtime_settings (key, value) VALUES ('dense_profile_scope', 'on')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
```

Effective at once for every new search; no deploy. Then run 08.1-32's dense guard sample (20 requests, limit 75): expected median 75 and
the p50/p95 of the state before the second profile was built.

## 6. Rollback

```sql
DELETE FROM public.rag_runtime_settings WHERE key = 'dense_profile_scope';   -- the 1048 query text returns at once
```

then, if wanted, the `drop_sql` of each partial index from psql (`DROP INDEX CONCURRENTLY IF EXISTS ...`).

## Later

- Activating a profile with the switch on: `npm run rag:chunking -- activate <id>` refuses `dense_profile_index_missing` (exit 3) and
  prints the CREATE statement until that profile's index is valid.
- Purging a profile: `npm run rag:chunking -- purge --profile <id> ...` prints the profile's DROP statement; run it from psql after the
  purge.
- Re-running 1044 while the `dense_profile_scope` row exists stops with 23514 (its check does not know the key): delete the row, re-run
  1044 and 1051, insert the row again. After re-running 1048, re-run 1051.
- The full index `idx_document_chunks_embedding` stays: the legacy match RPCs (RAG_PIPELINE=legacy), the halfvec-off exact counts and the
  switch-off path read it. Dropping it is a separate owner decision once every reader is scoped.
- Not covered: `RAG_DENSE_STORAGE=halfvec` (the copy `rag_chunk_halfvec` has no profile column, so its index stays shared) and the legacy
  match RPCs (they have no profile test at all today; see SUMMARY).

## Multi-tenant sites: a per-tenant partial index (finance, plan 11-21)

A second tenant in the same profile shortens the first tenant's dense leg the same way (SUMMARY, addendum 1). A per-tenant partial index
fixes it with no switch and no query change, because the dense query already compares `tenant_key` with a constant:

```sql
SELECT * FROM public.rag_dense_tenant_index('<tenant key>');   -- report: index_name, index_present, index_valid, create_sql, drop_sql
```

Run `create_sql` from psql (direct or session connection, not in a transaction), for each tenant. Build a new tenant's index while the
tenant is still empty: it then costs nothing to build and grows as rows are written. Size: about 0.36 GB per 43k rows (8.2 KB a row).
Check `index_valid = true`, then run a dense guard sample for each tenant (20 requests, limit 75, median at least 68). Rollback: its
`drop_sql`. The full `idx_document_chunks_embedding` stays: media and overview retrieval and the legacy pipeline read it.
