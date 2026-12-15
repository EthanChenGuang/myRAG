# Phase 12 run sheet: measurement (S12-0)

## Purpose

VEC-01, D-02: a free, read-only read of where a site's vector bytes are, before any halfvec design is sized or any migration of the phase is applied. The same eight statements are repeated on every site by plan 12-13 before that site's live steps. Every statement is a single SELECT, sent through the Supabase Management API with `"read_only": true`, and returns numbers, object names and settings only: no row text, no chunk id, no tenant key.

Never: a statement without `read_only: true`; `CREATE EXTENSION` (pgstattuple stays unrun); `VACUUM`, `ANALYZE`, `SET`; `SUPABASE_SERVICE_ROLE_KEY`; the general production ref `ppvywaxrycaxrtrrditl` unless the owner has said so in the session.

## How a statement is sent

The session proxy injects the token for `api.supabase.com`; send a placeholder bearer value (`.claude/rules/supabase-access.md`). Each statement must finish well under the API's ~2-minute limit (all eight took under 7 s on medical at 50.6k chunks).

```bash
# body file: {"query": "<one SELECT>", "read_only": true}
curl -sS --max-time 110 -X POST \
  -H "Authorization: Bearer placeholder" -H "Content-Type: application/json" \
  --data @body.json https://api.supabase.com/v1/projects/<ref>/database/query
```

## Target check

1. `GET https://api.supabase.com/v1/projects` (placeholder bearer); find the site's project.
2. Confirm the ref equals the ref the owner names for the site (medical: `myrag-medical`, `fsgaeysipkukqoocgzbx`; finance `muqcvcufvtfwhmrhqdjc`; legal `qxtrsysycjypvnamozzt`). Refuse `ppvywaxrycaxrtrrditl` (general production) unless the owner said so in the session.
3. Write `target check <slug>: passed <UTC time> (<project name>)`.
4. Instance memory and disk are not readable by SQL: read `GET /v1/projects/<ref>/billing/addons` (`selected_addons[].variant.meta.memory_gb`, compute variant) and `GET /v1/projects/<ref>/config/disk` and `/config/disk/util` (provisioned size, used and free bytes). If an endpoint returns nothing, write `instance memory: from the owner`.

## The eight statements

- M-1 versions and settings:
  ```sql
  SELECT (SELECT extversion FROM pg_extension WHERE extname='vector') AS extversion,
   (SELECT default_version FROM pg_available_extensions WHERE name='vector') AS default_version,
   current_setting('server_version') AS server_version,
   (SELECT json_object_agg(name, current_setting(name)) FROM pg_settings WHERE name IN ('maintenance_work_mem','shared_buffers','work_mem','effective_cache_size','max_parallel_maintenance_workers','max_parallel_workers','statement_timeout')) AS settings
  ```
  (`current_setting(name)` gives the value with its unit; `setting || unit` would print `65536` + `8kB`.)
- M-2 relation sizes (an absent relation returns a row of nulls through `to_regclass`):
  ```sql
  SELECT n.rel,
   pg_relation_size(c.oid) AS heap, pg_table_size(c.oid) AS table_size, pg_indexes_size(c.oid) AS indexes,
   pg_total_relation_size(c.oid) AS total,
   CASE WHEN c.reltoastrelid<>0 THEN pg_relation_size(c.reltoastrelid) END AS toast,
   CASE WHEN c.reltoastrelid<>0 THEN pg_indexes_size(c.reltoastrelid) END AS toast_index,
   c.reltuples::bigint AS reltuples, s.n_live_tup, s.n_dead_tup, s.last_autovacuum, s.last_vacuum, c.reloptions
  FROM unnest(array['document_chunks','chunk_embeddings','chunk_translation_embeddings','rag_semantic_cache','rag_scope_centroids','document_parents','rag_chunk_halfvec']) AS n(rel)
  LEFT JOIN pg_class c ON c.oid = to_regclass('public.'||n.rel)
  LEFT JOIN pg_stat_user_tables s ON s.relid = c.oid
  ```
- M-3 indexes and validity (the last column is the 1033 rule, expected false everywhere):
  ```sql
  SELECT t.relname AS tbl, i.relname AS idx, am.amname, oc.opcname, pg_relation_size(x.indexrelid) AS bytes,
   x.indisvalid, x.indisready,
   (pg_get_indexdef(x.indexrelid) ~ '\m(is_current|status)\M') AS names_current_or_status
  FROM pg_index x JOIN pg_class i ON i.oid=x.indexrelid JOIN pg_class t ON t.oid=x.indrelid
  JOIN pg_am am ON am.oid=i.relam
  LEFT JOIN pg_opclass oc ON oc.oid = x.indclass[0]
  WHERE x.indrelid IN (SELECT to_regclass(r) FROM unnest(array['public.document_chunks','public.chunk_embeddings','public.rag_chunk_halfvec']) r WHERE to_regclass(r) IS NOT NULL)
  ORDER BY tbl, bytes DESC
  ```
- M-4 vectors by row class (probe first with `SELECT attname FROM pg_attribute WHERE attrelid='public.document_chunks'::regclass AND attname='chunking_profile_id' AND NOT attisdropped`; drop the fourth column when it is absent):
  ```sql
  SELECT is_current, status, (embedding IS NULL) AS embedding_null, (chunking_profile_id = 'legacy') AS legacy_profile, count(*)
  FROM public.document_chunks GROUP BY 1,2,3,4 ORDER BY 5 DESC
  ```
- M-5 stored size per value (1% block sample; the `_gt_2k` counts show how many rows hold a value above the ~2 KB TOAST target):
  ```sql
  SELECT count(*) AS sample_rows, round(avg(pg_column_size(embedding))) AS embedding, round(avg(pg_column_size(content))) AS content,
   round(avg(pg_column_size(lexical_tsv))) AS lexical_tsv, round(avg(pg_column_size(metadata))) AS metadata,
   count(*) FILTER (WHERE pg_column_size(content)>2000) AS content_gt_2k, count(*) FILTER (WHERE pg_column_size(lexical_tsv)>2000) AS tsv_gt_2k,
   count(*) FILTER (WHERE pg_column_size(metadata)>2000) AS metadata_gt_2k
  FROM public.document_chunks TABLESAMPLE SYSTEM (1) WHERE embedding IS NOT NULL
  ```
- M-6 tenants with vectors, counts only (the keys are grouped on, never selected):
  ```sql
  SELECT count(*) AS tenants_with_vectors, max(n) AS max_per_tenant, percentile_cont(0.5) WITHIN GROUP (ORDER BY n) AS median_per_tenant
  FROM (SELECT count(*) AS n FROM public.document_chunks WHERE embedding IS NOT NULL GROUP BY tenant_key) t
  ```
- M-7 the database:
  ```sql
  SELECT pg_database_size(current_database()) AS database_bytes
  ```
- M-8 the phase's own stores (nulls before the phase's migrations; once `rag_halfvec_state` exists, add `SELECT status, count(*) FROM public.rag_halfvec_state GROUP BY 1` as a separate read-only statement):
  ```sql
  SELECT to_regclass('public.rag_halfvec_state') AS state_table, to_regclass('public.rag_chunk_halfvec') AS copy_table,
   CASE WHEN to_regclass('public.rag_chunk_halfvec') IS NOT NULL THEN (xpath('/row/c/text()', query_to_xml('select count(*) as c from public.rag_chunk_halfvec', false, true, '')))[1]::text::bigint END AS copy_rows
  ```

## Record form

In `12-MEASUREMENT.md`, one section per site headed `## <slug> <UTC date>`:

1. `target check <slug>: passed <UTC time> (<project name>)`
2. instance memory, compute variant, provisioned disk, used and free disk (Management API).
3. One table per statement M-1 to M-8, numbers as returned.
4. `S12-0 <slug>: read <n> statements, read_only, <UTC time>`
5. `research read reproduced: yes` or `no (<numbers that differ>)` (first site only; later sites compare with their previous reading).
6. The "Savings" subsection from the formulas below.

## Formulas

Every free-space number is derived, not measured (`pgstattuple` needs `CREATE EXTENSION`, a write; an owner-approved `pgstattuple` read is an option, not a step). Write `derived` beside each.

| Item | Formula |
|---|---|
| vectors with a value | M-4: sum of `count` where `embedding_null` is false |
| bytes on disk per float4 value | M-5 `embedding` + ceil(M-5 `embedding` / 1,996) x ~32 bytes of TOAST chunk header |
| live float4 TOAST (derived) | vectors with a value x bytes on disk per float4 value |
| out-of-line share of other columns (derived) | a column whose M-5 average exceeds ~2 KB counts as out of line: rows x its average; otherwise 0 (sensitivity: the `_gt_2k` share x rows x ~4 KB as an upper bound) |
| reclaimable TOAST (derived) | M-2 `toast` - live float4 TOAST - out-of-line share of other columns |
| live heap (derived) | live rows (M-4 total) x inline row size, at the table's fillfactor: rows of 2.0-3.7 KB at fillfactor 50 hold 1-2 rows per 8 KB page, so live heap = rows x 4,096 to rows x 8,192 |
| reclaimable heap (derived) | M-2 `heap` - live heap |
| live data of the table, placement-independent (derived) | rows x (sum of the M-5 averages + ~300 bytes of fixed columns and header) |
| distinct HNSW elements (derived) | float4 HNSW bytes (M-3) / 8,192 |
| halfvec HNSW (derived) | elements x 4,096 (worst case per 12-RESEARCH.md assumption A2: elements x 8,192 / 1.5) |
| copy table (derived) | vectors with a value x ~3,400 bytes (3,080 value bytes, two TOAST chunks, ~100 bytes of heap row) |
| shared_buffers fill point | float4: shared_buffers / 8,192 distinct elements; halfvec: shared_buffers / 4,096 |
| index share of memory | HNSW bytes / shared_buffers and / instance memory |
| disk needed by a rewrite | live data + rebuilt indexes (a rewrite writes the compacted copy beside the old file, then unlinks the old file); HNSW builds may also write temporary files of up to a few GB |

## Per-site repeat procedure (plan 12-13, task 1)

1. Target check for the site (above); refuse `ppvywaxrycaxrtrrditl` without the owner's word in the session.
2. Run M-1 to M-8 in order, one request each; record the UTC time of the first and the last.
3. Write the site section with the record form and the savings formulas.
4. Compare with the site's previous section, if any; a change of more than 10% in vectors with a value, HNSW bytes or TOAST bytes is named in one line.
5. Commit the record; never write a number of it under `src/`, `scripts/`, `tests/`, `config/`, `supabase/` or `eval/`.
