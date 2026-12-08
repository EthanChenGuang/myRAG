-- medical-search-timeout: READ-ONLY owner-desk diagnostics for the medical database (Supabase ref fsgaeysipkukqoocgzbx).
-- Priority order: Q1 decides H3 (orphaned searches), Q2 decides which search body runs (H1 bound), Q3 the database-side timeouts,
-- Q4 where time goes, Q5-Q6 shape, Q7 one bounded real search. Every statement carries its own SET statement_timeout so it can be
-- sent alone through the Management API. Nothing here writes. Q7 runs inside BEGIN ... ROLLBACK; skip it if Q1 shows several
-- hybrid_search_chunks calls already running (the database is saturated and Q7 would add to it).

-- Q1. What is running now (decides H3: orphaned searches piling up after the app's 15 s client-side timeout).
SET statement_timeout = '5s'; SELECT pid, usename, state, wait_event_type, wait_event,
       now() - query_start AS running_for,
       left(regexp_replace(query, '\s+', ' ', 'g'), 120) AS query_head
FROM pg_stat_activity
WHERE datname = current_database() AND pid <> pg_backend_pid() AND state <> 'idle'
ORDER BY query_start;

-- Q1b. Connection use by role and state.
SET statement_timeout = '5s'; SELECT usename, state, count(*) FROM pg_stat_activity WHERE datname = current_database() GROUP BY 1, 2 ORDER BY 1, 2;

-- Q2. Which search bodies are installed (markers of 1026, 1035, 1036, 1043; the medical-site-release branch carries up to 1036).
SET statement_timeout = '5s'; SELECT p.oid::regprocedure AS fn,
       strpos(p.prosrc, 'live-profile-filter') > 0          AS has_1026_live_profile,
       strpos(p.prosrc, 'rag.lexical_candidate_limit') > 0  AS has_1035_bounded_rank,
       strpos(p.prosrc, 'bm25-first-pass-bounded') > 0      AS has_1036_bm25_bound,
       strpos(p.prosrc, 'rag.lexical_gather_limit') > 0     AS has_1043_gather_bound,
       strpos(p.prosrc, 'identifier-document-filter:begin') > 0 AS has_0936_identifier_filter,
       md5(p.prosrc) AS body_md5
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks');

-- Q2b. Migration ledger, if the project keeps one (owner-desk applies through the SQL editor may not be listed here).
SET statement_timeout = '5s'; SELECT version, name FROM supabase_migrations.schema_migrations
WHERE version >= '1020' OR name ~ '^(10[2-4][0-9])' ORDER BY version;

-- Q3. Timeouts that bound a search on the database side (role settings and function-level SET clauses).
SET statement_timeout = '5s'; SELECT rolname, rolconfig FROM pg_roles
WHERE rolname IN ('authenticator', 'service_role', 'authenticated', 'anon', 'postgres') ORDER BY 1;
SET statement_timeout = '5s'; SELECT p.oid::regprocedure AS fn, p.proconfig
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks', 'hybrid_search_translations');
SET statement_timeout = '5s'; SELECT name, setting, unit, source FROM pg_settings
WHERE name IN ('statement_timeout', 'shared_buffers', 'effective_cache_size', 'work_mem', 'max_connections',
               'random_page_cost', 'max_parallel_workers_per_gather', 'hnsw.ef_search', 'hnsw.iterative_scan')
   OR name LIKE 'rag.%'
ORDER BY name;
SET statement_timeout = '5s'; SELECT r.rolname, d.datname, s.setconfig
FROM pg_db_role_setting s LEFT JOIN pg_roles r ON r.oid = s.setrole LEFT JOIN pg_database d ON d.oid = s.setdatabase;

-- Q4. Statement statistics (needs pg_stat_statements; Supabase enables it by default).
SET statement_timeout = '5s'; SELECT calls, round(mean_exec_time) AS mean_ms, round(max_exec_time) AS max_ms, round(total_exec_time / 1000) AS total_s,
       shared_blks_read, temp_blks_written,
       left(regexp_replace(query, '\s+', ' ', 'g'), 140) AS query_head
FROM extensions.pg_stat_statements
WHERE query ILIKE ANY (ARRAY['%hybrid_search_chunks%', '%rag_bm25_search_chunks%', '%match_%', '%hybrid_search_translations%',
                             '%rag_chunking%', '%document_chunks%'])
ORDER BY mean_exec_time DESC LIMIT 25;
SET statement_timeout = '5s'; SELECT calls, round(mean_exec_time) AS mean_ms, round(total_exec_time / 1000) AS total_s,
       left(regexp_replace(query, '\s+', ' ', 'g'), 140) AS query_head
FROM extensions.pg_stat_statements ORDER BY total_exec_time DESC LIMIT 15;
-- Cache hit ratio (disk-bound database: Micro compute, 2.2 GB HNSW index against 1 GB RAM in the 2026-12-03 record).
SET statement_timeout = '5s'; SELECT sum(heap_blks_hit)::float / nullif(sum(heap_blks_hit) + sum(heap_blks_read), 0) AS heap_hit_ratio,
       sum(idx_blks_hit)::float / nullif(sum(idx_blks_hit) + sum(idx_blks_read), 0)  AS idx_hit_ratio
FROM pg_statio_user_tables WHERE relname = 'document_chunks';

-- Q5. Indexes on document_chunks: validity, size, definitions (1026 live-profile index, 1033 redefinitions, HNSW).
SET statement_timeout = '5s'; SELECT i.indexrelid::regclass AS index_name, ix.indisvalid, ix.indisready,
       pg_size_pretty(pg_relation_size(i.indexrelid)) AS size,
       pg_get_indexdef(i.indexrelid) AS def
FROM pg_index ix JOIN pg_class c ON c.oid = ix.indrelid
JOIN LATERAL (SELECT ix.indexrelid) i ON true
WHERE c.oid = 'public.document_chunks'::regclass
ORDER BY pg_relation_size(i.indexrelid) DESC;
SET statement_timeout = '5s'; SELECT reloptions FROM pg_class WHERE oid = 'public.document_chunks'::regclass;
SET statement_timeout = '5s'; SELECT relname, n_live_tup, n_dead_tup, seq_scan, idx_scan, last_autovacuum, last_autoanalyze
FROM pg_stat_user_tables WHERE relname IN ('document_chunks', 'documents');
SET statement_timeout = '5s'; SELECT pg_size_pretty(pg_total_relation_size('public.document_chunks')) AS chunks_total;

-- Q6. Rows per tenant and row type (how much the medical team tenant's lexical leg has to look at).
SET statement_timeout = '30s'; SELECT tenant_key, is_current, status, chunking_profile_id, count(*) AS rows,
       count(*) FILTER (WHERE embedding IS NOT NULL) AS with_vector,
       count(*) FILTER (WHERE lexical_tsv IS NOT NULL) AS with_tsv
FROM public.document_chunks
GROUP BY 1, 2, 3, 4 ORDER BY 1, rows DESC;

-- Q7. One real search, bounded, rolled back. Placeholders: the profile id is the active embedding profile of the tenant
--    (SELECT id, status FROM public.embedding_profiles;), the vector is any stored chunk vector of the tenant (a stand-in
--    for the query vector), and the tokens are the lexical tokens of an Italian question as the app builds them.
--    The 13 tokens below are the ones of the 2026-12-04 record (medical-lexical-latency.md); replace if the app's differ.
BEGIN;
SET LOCAL statement_timeout = '20s';
EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, SUMMARY ON)
SELECT count(*) FROM public.hybrid_search_chunks(
  p_tenant_key        => 'o:83d6f698-2623-49e5-9188-ad3326198cfa',
  p_profile_id        => '<ACTIVE_EMBEDDING_PROFILE_ID>',
  p_query_embedding   => (SELECT embedding FROM public.document_chunks
                          WHERE tenant_key = 'o:83d6f698-2623-49e5-9188-ad3326198cfa' AND is_current AND embedding IS NOT NULL LIMIT 1),
  p_lexical_tokens    => ARRAY['effetti','indesiderati','comuni','cosa','devo','fare','dimentico','prendere','dose','medicinale',
                               'quali','sono','piu'],
  p_dense_limit       => 75,
  p_lexical_limit     => 75
);
ROLLBACK;

-- Q7b. Same call, dense leg only (p_lexical_limit 0): separates the dense (HNSW, cache) cost from the lexical cost.
BEGIN;
SET LOCAL statement_timeout = '20s';
EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, SUMMARY ON)
SELECT count(*) FROM public.hybrid_search_chunks(
  p_tenant_key        => 'o:83d6f698-2623-49e5-9188-ad3326198cfa',
  p_profile_id        => '<ACTIVE_EMBEDDING_PROFILE_ID>',
  p_query_embedding   => (SELECT embedding FROM public.document_chunks
                          WHERE tenant_key = 'o:83d6f698-2623-49e5-9188-ad3326198cfa' AND is_current AND embedding IS NOT NULL LIMIT 1),
  p_lexical_tokens    => ARRAY[]::text[],
  p_dense_limit       => 75,
  p_lexical_limit     => 0
);
ROLLBACK;


-- Outside SQL (Supabase dashboard, project myrag-medical): Reports -> Database -> "Disk IO % consumed" and CPU for the last 48 h,
-- and Settings -> Compute and Disk (compute size, disk IO baseline/burst). A Micro instance that has spent its daily IO burst budget
-- serves every query from throttled disk, which would also explain the startup "[RAG Chunking] coverage unchecked { reason: 'timeout' }".

