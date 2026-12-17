-- 1058: the page read of rag_lexstats_run_page bounds the cursor in the index under a generic plan too (quick 04-56, finding 1 of 04-55).
-- Why: 1057 reads the next page with `(v_run.cursor_id IS NULL OR c.id > v_run.cursor_id)`. Under a PL/pgSQL generic plan that OR is a
-- Filter on the primary-key walk, not an Index Cond, so a page reads every chunk below the cursor again (1.19 s against 4.5 ms at a 620k
-- cursor in the 04-55 bench), which grows with the tenant against the 30 s page limit. This file rewrites only that predicate as
-- `c.id >= COALESCE(v_run.cursor_id, nil uuid) AND c.id IS DISTINCT FROM v_run.cursor_id`: the first term is an Index Cond in custom and
-- generic plans alike, the second removes the cursor row itself (at most one row), and with no cursor the page starts at the nil uuid
-- included, so the rows read are exactly the 1057 rows. Every other line of the 1057 body, its SET statement_timeout = '30s', its
-- search_path and its grants stay as they are.
-- Re-run rules: after re-running 1057 (or a file whose rule re-runs it), re-run this file; a later redefinition of rag_lexstats_run_page
-- starts from this body. Service role only, both deployment modes (one common file), idempotent, not folded into the setup files.

BEGIN;

DO $lexstats_page_cursor_precheck$
BEGIN
  IF pg_catalog.to_regclass('public.rag_lexical_stats_runs') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_lexstats_run_page(text, uuid)') IS NULL THEN
    RAISE EXCEPTION '1058: apply 1057 first' USING ERRCODE = '55000';
  END IF;
END
$lexstats_page_cursor_precheck$;

CREATE OR REPLACE FUNCTION public.rag_lexstats_run_page(p_tenant_key text, p_run_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '30s'
AS $fn$
DECLARE
  v_now_snapshot pg_catalog.pg_snapshot := pg_catalog.pg_current_snapshot();
  v_run public.rag_lexical_stats_runs%ROWTYPE;
  v_cluster boolean;
  v_outcome text;
  v_busy boolean;
  v_read bigint;
  v_last uuid;
  v_members bigint;
  v_all boolean;
  v_round integer;
  v_taken bigint;
  v_applied bigint;
  v_dropped bigint;
  v_clusters uuid[];
  v_df_corpus text[];
  v_df_lexeme text[];
  v_df_profile text[];
  v_df_language text[];
  v_c_corpus text[];
  v_c_profile text[];
  v_c_language text[];
  v_queue_left bigint;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('rag_lexstats:' || p_tenant_key, 0));
  SELECT * INTO v_run FROM public.rag_lexical_stats_runs r
   WHERE r.tenant_key = p_tenant_key AND r.run_id = p_run_id AND r.phase <> 'done'
   FOR UPDATE;
  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('outcome', 'gone');
  END IF;
  SELECT s.cluster_status IS NOT NULL INTO v_cluster FROM public.rag_lexical_stats_state s WHERE s.tenant_key = p_tenant_key;
  IF v_cluster IS DISTINCT FROM v_run.cluster THEN
    RAISE EXCEPTION 'lexical_stats_run_stale' USING ERRCODE = '55000';
  END IF;

  -- Settle: scanning starts only when every transaction open at arming has ended (the snapshot is read before this call's own writes).
  IF v_run.phase = 'settling' THEN
    IF v_run.armed_snapshot IS NULL THEN
      UPDATE public.rag_lexical_stats_runs r
         SET armed_snapshot = v_now_snapshot::text, updated_at = pg_catalog.now()
       WHERE r.tenant_key = p_tenant_key;
      v_outcome := 'waiting';
    ELSIF pg_catalog.pg_snapshot_xmin(v_now_snapshot) >= pg_catalog.pg_snapshot_xmax(v_run.armed_snapshot::pg_catalog.pg_snapshot) THEN
      UPDATE public.rag_lexical_stats_runs r
         SET phase = 'scanning', updated_at = pg_catalog.now()
       WHERE r.tenant_key = p_tenant_key;
      v_run.phase := 'scanning';
    ELSE
      v_outcome := 'waiting';
    END IF;
  END IF;

  IF v_run.phase = 'scanning' THEN
    -- Scan: one statement; it reads the next page only when its snapshot sees no queue row of the tenant.
    WITH q AS MATERIALIZED (
      SELECT EXISTS (SELECT 1 FROM public.rag_lexical_stats_run_queue x WHERE x.tenant_key = p_tenant_key) AS busy
    ), page AS MATERIALIZED (
      SELECT c.id, c.dup_cluster_id, c.chunking_profile_id, c.language, c.lexical_tsv, c.is_current, c.status
        FROM public.document_chunks c
       WHERE c.tenant_key = p_tenant_key
         AND c.id >= COALESCE(v_run.cursor_id, '00000000-0000-0000-0000-000000000000'::uuid)
         AND c.id IS DISTINCT FROM v_run.cursor_id
         AND NOT (SELECT q.busy FROM q)
       ORDER BY c.id
       LIMIT v_run.page_size
    ), member AS MATERIALIZED (
      SELECT p.id, p.dup_cluster_id, p.chunking_profile_id, COALESCE(p.language, 'und') AS language, p.lexical_tsv
        FROM page p
       WHERE p.is_current AND p.status IN ('ready', 'variant')
         AND p.lexical_tsv IS NOT NULL AND p.lexical_tsv <> ''::pg_catalog.tsvector
    ), new_units AS (
      INSERT INTO public.rag_lexical_stats_run_units AS u (tenant_key, dup_cluster_id, chunking_profile_id, language, chunk_id, lexemes, dl)
      SELECT DISTINCT ON (m.dup_cluster_id, m.chunking_profile_id, m.language)
             p_tenant_key, m.dup_cluster_id, m.chunking_profile_id, m.language, m.id,
             pg_catalog.tsvector_to_array(m.lexical_tsv), public.rag_lexical_dl(m.lexical_tsv)
        FROM member m
       WHERE v_run.cluster AND m.dup_cluster_id IS NOT NULL
       ORDER BY m.dup_cluster_id, m.chunking_profile_id, m.language, m.id
      ON CONFLICT (tenant_key, dup_cluster_id, chunking_profile_id, language) DO NOTHING
      RETURNING u.chunking_profile_id, u.language, u.lexemes, u.dl
    ), contrib AS (
      SELECT 'chunks'::text AS corpus, m.chunking_profile_id, m.language,
             pg_catalog.tsvector_to_array(m.lexical_tsv) AS lexemes, public.rag_lexical_dl(m.lexical_tsv) AS dl
        FROM member m
      UNION ALL
      SELECT 'chunks_cluster'::text, m.chunking_profile_id, m.language,
             pg_catalog.tsvector_to_array(m.lexical_tsv), public.rag_lexical_dl(m.lexical_tsv)
        FROM member m
       WHERE v_run.cluster AND m.dup_cluster_id IS NULL
      UNION ALL
      SELECT 'chunks_cluster'::text, n.chunking_profile_id, n.language, n.lexemes, n.dl
        FROM new_units n
    ), df_up AS (
      INSERT INTO public.rag_lexical_stats_run_df AS f (tenant_key, corpus, lexeme, chunking_profile_id, language, df)
      SELECT p_tenant_key, x.corpus, w.lexeme, x.chunking_profile_id, x.language, pg_catalog.count(*)::bigint
        FROM contrib x
       CROSS JOIN LATERAL pg_catalog.unnest(x.lexemes) AS w(lexeme)
       GROUP BY x.corpus, w.lexeme, x.chunking_profile_id, x.language
       ORDER BY x.corpus, w.lexeme, x.chunking_profile_id, x.language
      ON CONFLICT (tenant_key, corpus, lexeme, chunking_profile_id, language) DO UPDATE SET df = f.df + EXCLUDED.df
      RETURNING 1
    ), corpus_up AS (
      INSERT INTO public.rag_lexical_stats_run_corpus AS k (tenant_key, corpus, chunking_profile_id, language, chunk_count, total_len)
      SELECT p_tenant_key, x.corpus, x.chunking_profile_id, x.language, pg_catalog.count(*)::bigint, pg_catalog.sum(x.dl)::bigint
        FROM contrib x
       GROUP BY x.corpus, x.chunking_profile_id, x.language
       ORDER BY x.corpus, x.chunking_profile_id, x.language
      ON CONFLICT (tenant_key, corpus, chunking_profile_id, language)
        DO UPDATE SET chunk_count = k.chunk_count + EXCLUDED.chunk_count, total_len = k.total_len + EXCLUDED.total_len
      RETURNING 1
    )
    SELECT (SELECT q.busy FROM q),
           (SELECT pg_catalog.count(*) FROM page),
           (SELECT p.id FROM page p ORDER BY p.id DESC LIMIT 1),
           (SELECT pg_catalog.count(*) FROM member)
      INTO v_busy, v_read, v_last, v_members;

    IF NOT v_busy THEN
      UPDATE public.rag_lexical_stats_runs r
         SET cursor_id = COALESCE(v_last, r.cursor_id),
             pages = r.pages + 1,
             chunks_scanned = r.chunks_scanned + v_read,
             members = r.members + v_members,
             phase = CASE WHEN v_read < r.page_size THEN 'final' ELSE 'scanning' END,
             updated_at = pg_catalog.now()
       WHERE r.tenant_key = p_tenant_key
      RETURNING * INTO v_run;
      v_outcome := CASE WHEN v_run.phase = 'final' THEN 'final' ELSE 'more' END;
    ELSE
      v_outcome := 'more';
    END IF;
  END IF;

  -- Drain: in phase final always, in phase scanning when the scan abstained; at most 3 statements of 5,000 queue rows.
  IF v_run.phase = 'final' OR (v_run.phase = 'scanning' AND v_busy) THEN
    v_all := v_run.phase = 'final';
    v_outcome := COALESCE(v_outcome, 'final');
    FOR v_round IN 1..3 LOOP
      WITH taken AS (
        DELETE FROM public.rag_lexical_stats_run_queue q
         WHERE q.tenant_key = p_tenant_key
           AND q.id IN (
             SELECT x.id FROM public.rag_lexical_stats_run_queue x
              WHERE x.tenant_key = p_tenant_key
              ORDER BY x.id
              LIMIT 5000
           )
        RETURNING q.kind, q.chunk_id, q.dup_cluster_id, q.chunking_profile_id, q.language, q.sign, q.lexemes, q.dl
      ), applied AS MATERIALIZED (
        SELECT CASE WHEN t.kind = 'raw' THEN 'chunks' ELSE 'chunks_cluster' END AS corpus,
               t.chunking_profile_id, t.language, t.sign, t.lexemes, t.dl
          FROM taken t
         WHERE t.kind IN ('raw', 'loose')
           AND (v_all OR (v_run.cursor_id IS NOT NULL AND t.chunk_id <= v_run.cursor_id))
      ), df_delta AS (
        SELECT a.corpus, w.lexeme, a.chunking_profile_id, a.language, pg_catalog.sum(a.sign)::bigint AS d
          FROM applied a
         CROSS JOIN LATERAL pg_catalog.unnest(a.lexemes) AS w(lexeme)
         GROUP BY a.corpus, w.lexeme, a.chunking_profile_id, a.language
        HAVING pg_catalog.sum(a.sign) <> 0
      ), df_up AS (
        INSERT INTO public.rag_lexical_stats_run_df AS f (tenant_key, corpus, lexeme, chunking_profile_id, language, df)
        SELECT p_tenant_key, x.corpus, x.lexeme, x.chunking_profile_id, x.language, x.d
          FROM df_delta x
         ORDER BY x.corpus, x.lexeme, x.chunking_profile_id, x.language
        ON CONFLICT (tenant_key, corpus, lexeme, chunking_profile_id, language) DO UPDATE SET df = f.df + EXCLUDED.df
        RETURNING f.corpus, f.lexeme, f.chunking_profile_id, f.language, f.df
      ), corpus_delta AS (
        SELECT a.corpus, a.chunking_profile_id, a.language,
               pg_catalog.sum(a.sign)::bigint AS n, pg_catalog.sum(a.sign::bigint * a.dl)::bigint AS len
          FROM applied a
         GROUP BY a.corpus, a.chunking_profile_id, a.language
        HAVING pg_catalog.sum(a.sign) <> 0 OR pg_catalog.sum(a.sign::bigint * a.dl) <> 0
      ), corpus_up AS (
        INSERT INTO public.rag_lexical_stats_run_corpus AS k (tenant_key, corpus, chunking_profile_id, language, chunk_count, total_len)
        SELECT p_tenant_key, x.corpus, x.chunking_profile_id, x.language, x.n, x.len
          FROM corpus_delta x
         ORDER BY x.corpus, x.chunking_profile_id, x.language
        ON CONFLICT (tenant_key, corpus, chunking_profile_id, language)
          DO UPDATE SET chunk_count = k.chunk_count + EXCLUDED.chunk_count, total_len = k.total_len + EXCLUDED.total_len
        RETURNING k.corpus, k.chunking_profile_id, k.language, k.chunk_count
      )
      SELECT (SELECT pg_catalog.count(*) FROM taken),
             (SELECT pg_catalog.count(*) FROM applied),
             (SELECT pg_catalog.count(*) FROM taken t WHERE t.kind IN ('raw', 'loose')),
             (SELECT COALESCE(pg_catalog.array_agg(DISTINCT t.dup_cluster_id), '{}'::uuid[]) FROM taken t WHERE t.kind = 'dirty'),
             z.dc, z.dl, z.dp, z.dg, y.cc, y.cp, y.cg
        INTO v_taken, v_applied, v_dropped, v_clusters,
             v_df_corpus, v_df_lexeme, v_df_profile, v_df_language, v_c_corpus, v_c_profile, v_c_language
        FROM (SELECT pg_catalog.array_agg(d.corpus) AS dc, pg_catalog.array_agg(d.lexeme) AS dl,
                     pg_catalog.array_agg(d.chunking_profile_id) AS dp, pg_catalog.array_agg(d.language) AS dg
                FROM df_up d WHERE d.df <= 0) z,
             (SELECT pg_catalog.array_agg(k.corpus) AS cc, pg_catalog.array_agg(k.chunking_profile_id) AS cp,
                     pg_catalog.array_agg(k.language) AS cg
                FROM corpus_up k WHERE k.chunk_count <= 0) y;
      v_dropped := v_dropped - v_applied;

      DELETE FROM public.rag_lexical_stats_run_df f
       USING ROWS FROM (pg_catalog.unnest(v_df_corpus), pg_catalog.unnest(v_df_lexeme), pg_catalog.unnest(v_df_profile), pg_catalog.unnest(v_df_language)) AS k(corpus, lexeme, chunking_profile_id, language)
       WHERE f.tenant_key = p_tenant_key
         AND f.corpus = k.corpus AND f.lexeme = k.lexeme
         AND f.chunking_profile_id = k.chunking_profile_id AND f.language = k.language
         AND f.df <= 0;

      DELETE FROM public.rag_lexical_stats_run_corpus c
       USING ROWS FROM (pg_catalog.unnest(v_c_corpus), pg_catalog.unnest(v_c_profile), pg_catalog.unnest(v_c_language)) AS k(corpus, chunking_profile_id, language)
       WHERE c.tenant_key = p_tenant_key
         AND c.corpus = k.corpus AND c.chunking_profile_id = k.chunking_profile_id AND c.language = k.language
         AND c.chunk_count <= 0;

      -- Dirty clusters: subtract the shadow ledger rows of those clusters, add their units recomputed over the scanned part, rewrite
      -- the ledger rows (delete and upsert touch disjoint keys, so one statement is safe).
      IF v_run.cluster AND pg_catalog.cardinality(v_clusters) > 0 AND (v_all OR v_run.cursor_id IS NOT NULL) THEN
        WITH old_u AS MATERIALIZED (
          SELECT u.dup_cluster_id, u.chunking_profile_id, u.language, u.lexemes, u.dl
            FROM public.rag_lexical_stats_run_units u
           WHERE u.tenant_key = p_tenant_key AND u.dup_cluster_id = ANY (v_clusters)
        ), new_u AS MATERIALIZED (
          SELECT DISTINCT ON (c.dup_cluster_id, c.chunking_profile_id, COALESCE(c.language, 'und'))
                 c.dup_cluster_id, c.chunking_profile_id, COALESCE(c.language, 'und') AS language, c.id AS chunk_id,
                 pg_catalog.tsvector_to_array(c.lexical_tsv) AS lexemes, public.rag_lexical_dl(c.lexical_tsv) AS dl
            FROM public.document_chunks c
           WHERE c.tenant_key = p_tenant_key
             AND c.dup_cluster_id = ANY (v_clusters)
             AND (v_all OR c.id <= v_run.cursor_id)
             AND c.is_current AND c.status IN ('ready', 'variant')
             AND c.lexical_tsv IS NOT NULL AND c.lexical_tsv <> ''::pg_catalog.tsvector
           ORDER BY c.dup_cluster_id, c.chunking_profile_id, COALESCE(c.language, 'und'), c.id
        ), delta AS (
          SELECT (-1)::smallint AS sign, o.chunking_profile_id, o.language, o.lexemes, o.dl FROM old_u o
          UNION ALL
          SELECT 1::smallint, n.chunking_profile_id, n.language, n.lexemes, n.dl FROM new_u n
        ), df_delta AS (
          SELECT w.lexeme, t.chunking_profile_id, t.language, pg_catalog.sum(t.sign)::bigint AS d
            FROM delta t
           CROSS JOIN LATERAL pg_catalog.unnest(t.lexemes) AS w(lexeme)
           GROUP BY w.lexeme, t.chunking_profile_id, t.language
          HAVING pg_catalog.sum(t.sign) <> 0
        ), df_up AS (
          INSERT INTO public.rag_lexical_stats_run_df AS f (tenant_key, corpus, lexeme, chunking_profile_id, language, df)
          SELECT p_tenant_key, 'chunks_cluster', x.lexeme, x.chunking_profile_id, x.language, x.d
            FROM df_delta x
           ORDER BY x.lexeme, x.chunking_profile_id, x.language
          ON CONFLICT (tenant_key, corpus, lexeme, chunking_profile_id, language) DO UPDATE SET df = f.df + EXCLUDED.df
          RETURNING f.corpus, f.lexeme, f.chunking_profile_id, f.language, f.df
        ), corpus_delta AS (
          SELECT t.chunking_profile_id, t.language,
                 pg_catalog.sum(t.sign)::bigint AS n, pg_catalog.sum(t.sign::bigint * t.dl)::bigint AS len
            FROM delta t
           GROUP BY t.chunking_profile_id, t.language
          HAVING pg_catalog.sum(t.sign) <> 0 OR pg_catalog.sum(t.sign::bigint * t.dl) <> 0
        ), corpus_up AS (
          INSERT INTO public.rag_lexical_stats_run_corpus AS k (tenant_key, corpus, chunking_profile_id, language, chunk_count, total_len)
          SELECT p_tenant_key, 'chunks_cluster', x.chunking_profile_id, x.language, x.n, x.len
            FROM corpus_delta x
           ORDER BY x.chunking_profile_id, x.language
          ON CONFLICT (tenant_key, corpus, chunking_profile_id, language)
            DO UPDATE SET chunk_count = k.chunk_count + EXCLUDED.chunk_count, total_len = k.total_len + EXCLUDED.total_len
          RETURNING k.corpus, k.chunking_profile_id, k.language, k.chunk_count
        ), gone_u AS (
          DELETE FROM public.rag_lexical_stats_run_units u
           WHERE u.tenant_key = p_tenant_key AND u.dup_cluster_id = ANY (v_clusters)
             AND NOT EXISTS (
               SELECT 1 FROM new_u n
                WHERE n.dup_cluster_id = u.dup_cluster_id AND n.chunking_profile_id = u.chunking_profile_id AND n.language = u.language
             )
          RETURNING 1
        ), put_u AS (
          INSERT INTO public.rag_lexical_stats_run_units AS u (tenant_key, dup_cluster_id, chunking_profile_id, language, chunk_id, lexemes, dl)
          SELECT p_tenant_key, n.dup_cluster_id, n.chunking_profile_id, n.language, n.chunk_id, n.lexemes, n.dl
            FROM new_u n
           ORDER BY n.dup_cluster_id, n.chunking_profile_id, n.language
          ON CONFLICT (tenant_key, dup_cluster_id, chunking_profile_id, language)
            DO UPDATE SET chunk_id = EXCLUDED.chunk_id, lexemes = EXCLUDED.lexemes, dl = EXCLUDED.dl
          RETURNING 1
        )
        SELECT z.dc, z.dl, z.dp, z.dg, y.cc, y.cp, y.cg
          INTO v_df_corpus, v_df_lexeme, v_df_profile, v_df_language, v_c_corpus, v_c_profile, v_c_language
          FROM (SELECT pg_catalog.array_agg(d.corpus) AS dc, pg_catalog.array_agg(d.lexeme) AS dl,
                       pg_catalog.array_agg(d.chunking_profile_id) AS dp, pg_catalog.array_agg(d.language) AS dg
                  FROM df_up d WHERE d.df <= 0) z,
               (SELECT pg_catalog.array_agg(k.corpus) AS cc, pg_catalog.array_agg(k.chunking_profile_id) AS cp,
                       pg_catalog.array_agg(k.language) AS cg
                  FROM corpus_up k WHERE k.chunk_count <= 0) y;

        DELETE FROM public.rag_lexical_stats_run_df f
         USING ROWS FROM (pg_catalog.unnest(v_df_corpus), pg_catalog.unnest(v_df_lexeme), pg_catalog.unnest(v_df_profile), pg_catalog.unnest(v_df_language)) AS k(corpus, lexeme, chunking_profile_id, language)
         WHERE f.tenant_key = p_tenant_key
           AND f.corpus = k.corpus AND f.lexeme = k.lexeme
           AND f.chunking_profile_id = k.chunking_profile_id AND f.language = k.language
           AND f.df <= 0;

        DELETE FROM public.rag_lexical_stats_run_corpus c
         USING ROWS FROM (pg_catalog.unnest(v_c_corpus), pg_catalog.unnest(v_c_profile), pg_catalog.unnest(v_c_language)) AS k(corpus, chunking_profile_id, language)
         WHERE c.tenant_key = p_tenant_key
           AND c.corpus = k.corpus AND c.chunking_profile_id = k.chunking_profile_id AND c.language = k.language
           AND c.chunk_count <= 0;
      END IF;

      UPDATE public.rag_lexical_stats_runs r
         SET queue_applied = r.queue_applied + v_applied,
             queue_dropped = r.queue_dropped + v_dropped,
             updated_at = pg_catalog.now()
       WHERE r.tenant_key = p_tenant_key
      RETURNING * INTO v_run;
      EXIT WHEN v_taken < 5000;
    END LOOP;
  END IF;

  SELECT pg_catalog.count(*) INTO v_queue_left
    FROM (SELECT 1 FROM public.rag_lexical_stats_run_queue x WHERE x.tenant_key = p_tenant_key LIMIT 100000) l;

  RETURN pg_catalog.jsonb_build_object(
    'outcome', v_outcome,
    'run_id', v_run.run_id,
    'kind', v_run.kind,
    'phase', v_run.phase,
    'pages', v_run.pages,
    'chunks_scanned', v_run.chunks_scanned,
    'members', v_run.members,
    'queue_left', v_queue_left);
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_lexstats_run_page(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_page(text, uuid) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
