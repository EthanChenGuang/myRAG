-- 1057: paged, resumable lexical statistics runs (plan 04-54, LEX-02, LEX-03, LEX-06).
-- Why: rag_lexstats_rebuild(text) and rag_lexstats_check(text) scan every member chunk of a tenant in one or two statements under the
-- 120 s limit of 1042 (about 119 s at 630k chunks), so larger tenants cannot build or check their BM25 statistics. This file adds a run
-- per tenant (rag_lexical_stats_runs) that reads the tenant's chunks in bounded id-keyset pages into shadow tables (counters and the
-- cluster unit ledger) and, at the end, either swaps the shadow into the live tables in one call (kind rebuild) or compares it with them
-- (kind check, writes nothing live). The one-shot functions, every default and every existing body stay as they are.
-- Exactness under concurrent change: three run triggers on document_chunks stage, while a run of the tenant is open, the rows the 0905
-- triggers stage plus the chunk id, into rag_lexical_stats_run_queue. A scan statement reads the next page only when its snapshot sees no
-- queue row of the tenant; a drain statement applies a staged raw or loose row when its chunk id is at or below the cursor (the scan read
-- that chunk before the change was visible) and drops it otherwise (a later scan reads the chunk after the change); once the scan is past
-- the last chunk (phase final) every row applies. A dirty row recomputes that cluster's units over the scanned part. So after every
-- statement that saw no queue row, the shadow equals the recompute over the scanned chunks as of that statement's snapshot.
-- Start race: the first page call stores a snapshot; scanning starts only when every transaction open then has ended. Stated limit: a
-- REPEATABLE READ or SERIALIZABLE writer whose snapshot predates the run can slip through; the repository's writers are READ COMMITTED
-- RPCs, and the check after a rebuild reports such a miss.
-- Security: the five tables have RLS on, no policy, no client grant and the 0853 tenant-key guard trigger; the three run trigger functions
-- are SECURITY DEFINER with no caller input (they read only transition rows and stage only for tenants with an open run), revoked from
-- PUBLIC, anon and authenticated, guarded in 0410; every other function is SECURITY INVOKER, service_role only, calls
-- rag_assert_tenant_key first, names the tenant in every statement and takes the tenant advisory lock of 0902 before it reads the run
-- row. Empty search_path everywhere, no dynamic SQL. rag_lexstats_run_page carries SET statement_timeout = '30s' and the two finish
-- functions '120s' in their definitions, so re-running this file alone restores them.
-- Re-run rules: after re-running 0903 or 0905 (or 0901 or 0902, whose rules re-run 0905), re-run 1014, 1042 and then this file (the purge
-- hook body); after re-running the file that last defined rag_purge_store_inventory (1047), re-run this file, and a later redefinition of
-- the inventory starts from this body; a change to the membership rule or a cluster branch of the 0905 chunk triggers is made in the run
-- triggers here too. Both deployment modes (one common file), idempotent, not folded into the setup files.

BEGIN;

DO $lexstats_paged_precheck$
BEGIN
  IF pg_catalog.to_regclass('public.rag_lexical_stats_state') IS NULL
     OR pg_catalog.to_regclass('public.rag_lexical_cluster_units') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_lexstats_compact_tenant(text, integer)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_row_tenant_key_guard()') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_lexical_dl(tsvector)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_purge_store_inventory()') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_purge_hook_lexical_stats(text, uuid, uuid[])') IS NULL THEN
    RAISE EXCEPTION '1057: apply 0905, 1014 and 1042 first' USING ERRCODE = '55000';
  END IF;
END
$lexstats_paged_precheck$;

-- Tables -----------------------------------------------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.rag_lexical_stats_runs (
  tenant_key text PRIMARY KEY REFERENCES public.rag_lexical_stats_state (tenant_key) ON DELETE CASCADE,
  run_id uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('rebuild', 'check')),
  cluster boolean NOT NULL,
  phase text NOT NULL DEFAULT 'settling' CHECK (phase IN ('settling', 'scanning', 'final', 'done')),
  page_size integer NOT NULL CHECK (page_size BETWEEN 1 AND 20000),
  cursor_id uuid,
  armed_snapshot text,
  pages bigint NOT NULL DEFAULT 0,
  chunks_scanned bigint NOT NULL DEFAULT 0,
  members bigint NOT NULL DEFAULT 0,
  queue_applied bigint NOT NULL DEFAULT 0,
  queue_dropped bigint NOT NULL DEFAULT 0,
  result jsonb,
  started_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TABLE IF NOT EXISTS public.rag_lexical_stats_run_df (
  tenant_key text NOT NULL REFERENCES public.rag_lexical_stats_runs (tenant_key) ON DELETE CASCADE,
  corpus text NOT NULL CHECK (corpus IN ('chunks', 'chunks_cluster')),
  lexeme text NOT NULL,
  chunking_profile_id text NOT NULL,
  language text NOT NULL,
  df bigint NOT NULL,
  CONSTRAINT rag_lexical_stats_run_df_pkey PRIMARY KEY (tenant_key, corpus, lexeme, chunking_profile_id, language)
);

CREATE TABLE IF NOT EXISTS public.rag_lexical_stats_run_corpus (
  tenant_key text NOT NULL REFERENCES public.rag_lexical_stats_runs (tenant_key) ON DELETE CASCADE,
  corpus text NOT NULL CHECK (corpus IN ('chunks', 'chunks_cluster')),
  chunking_profile_id text NOT NULL,
  language text NOT NULL,
  chunk_count bigint NOT NULL,
  total_len bigint NOT NULL,
  CONSTRAINT rag_lexical_stats_run_corpus_pkey PRIMARY KEY (tenant_key, corpus, chunking_profile_id, language)
);

CREATE TABLE IF NOT EXISTS public.rag_lexical_stats_run_units (
  tenant_key text NOT NULL REFERENCES public.rag_lexical_stats_runs (tenant_key) ON DELETE CASCADE,
  dup_cluster_id uuid NOT NULL,
  chunking_profile_id text NOT NULL,
  language text NOT NULL,
  chunk_id uuid NOT NULL,
  lexemes text[] NOT NULL,
  dl integer NOT NULL,
  CONSTRAINT rag_lexical_stats_run_units_pkey PRIMARY KEY (tenant_key, dup_cluster_id, chunking_profile_id, language)
);

CREATE TABLE IF NOT EXISTS public.rag_lexical_stats_run_queue (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_key text NOT NULL REFERENCES public.rag_lexical_stats_runs (tenant_key) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('raw', 'loose', 'dirty')),
  chunk_id uuid,
  dup_cluster_id uuid,
  chunking_profile_id text,
  language text,
  sign smallint,
  lexemes text[],
  dl integer,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE INDEX IF NOT EXISTS rag_lexical_stats_run_queue_tenant_id_idx ON public.rag_lexical_stats_run_queue (tenant_key, id);

ALTER TABLE public.rag_lexical_stats_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rag_lexical_stats_run_df ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rag_lexical_stats_run_corpus ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rag_lexical_stats_run_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rag_lexical_stats_run_queue ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.rag_lexical_stats_runs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.rag_lexical_stats_run_df FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.rag_lexical_stats_run_corpus FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.rag_lexical_stats_run_units FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.rag_lexical_stats_run_queue FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.rag_lexical_stats_run_queue_id_seq FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.rag_lexical_stats_runs TO service_role;
GRANT ALL ON TABLE public.rag_lexical_stats_run_df TO service_role;
GRANT ALL ON TABLE public.rag_lexical_stats_run_corpus TO service_role;
GRANT ALL ON TABLE public.rag_lexical_stats_run_units TO service_role;
GRANT ALL ON TABLE public.rag_lexical_stats_run_queue TO service_role;
GRANT ALL ON SEQUENCE public.rag_lexical_stats_run_queue_id_seq TO service_role;

DROP TRIGGER IF EXISTS rag_lexical_stats_runs_tenant_key_guard ON public.rag_lexical_stats_runs;
CREATE TRIGGER rag_lexical_stats_runs_tenant_key_guard
  BEFORE INSERT OR UPDATE OF tenant_key ON public.rag_lexical_stats_runs
  FOR EACH ROW EXECUTE FUNCTION public.rag_row_tenant_key_guard();

DROP TRIGGER IF EXISTS rag_lexical_stats_run_df_tenant_key_guard ON public.rag_lexical_stats_run_df;
CREATE TRIGGER rag_lexical_stats_run_df_tenant_key_guard
  BEFORE INSERT OR UPDATE OF tenant_key ON public.rag_lexical_stats_run_df
  FOR EACH ROW EXECUTE FUNCTION public.rag_row_tenant_key_guard();

DROP TRIGGER IF EXISTS rag_lexical_stats_run_corpus_tenant_key_guard ON public.rag_lexical_stats_run_corpus;
CREATE TRIGGER rag_lexical_stats_run_corpus_tenant_key_guard
  BEFORE INSERT OR UPDATE OF tenant_key ON public.rag_lexical_stats_run_corpus
  FOR EACH ROW EXECUTE FUNCTION public.rag_row_tenant_key_guard();

DROP TRIGGER IF EXISTS rag_lexical_stats_run_units_tenant_key_guard ON public.rag_lexical_stats_run_units;
CREATE TRIGGER rag_lexical_stats_run_units_tenant_key_guard
  BEFORE INSERT OR UPDATE OF tenant_key ON public.rag_lexical_stats_run_units
  FOR EACH ROW EXECUTE FUNCTION public.rag_row_tenant_key_guard();

DROP TRIGGER IF EXISTS rag_lexical_stats_run_queue_tenant_key_guard ON public.rag_lexical_stats_run_queue;
CREATE TRIGGER rag_lexical_stats_run_queue_tenant_key_guard
  BEFORE INSERT OR UPDATE OF tenant_key ON public.rag_lexical_stats_run_queue
  FOR EACH ROW EXECUTE FUNCTION public.rag_row_tenant_key_guard();

-- Run triggers: the 0905 trigger bodies with the state join replaced by the open-run join and the chunk id kept ---------------------
-- A run stages in phases settling, scanning and final (a change after the last page must still reach the final call); phase done and
-- no run stage nothing.

CREATE OR REPLACE FUNCTION public.rag_lexstats_run_chunks_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.rag_lexical_stats_runs r WHERE r.phase <> 'done') THEN
    RETURN NULL;
  END IF;
  INSERT INTO public.rag_lexical_stats_run_queue (tenant_key, kind, chunk_id, chunking_profile_id, language, sign, lexemes, dl)
  SELECT n.tenant_key, 'raw', n.id, n.chunking_profile_id, COALESCE(n.language, 'und'), 1::smallint,
         pg_catalog.tsvector_to_array(n.lexical_tsv), public.rag_lexical_dl(n.lexical_tsv)
    FROM new_rows n
    JOIN public.rag_lexical_stats_runs r ON r.tenant_key = n.tenant_key AND r.phase <> 'done'
   WHERE n.is_current AND n.status IN ('ready', 'variant')
     AND n.lexical_tsv IS NOT NULL AND n.lexical_tsv <> ''::pg_catalog.tsvector
   ORDER BY n.id;

  IF NOT EXISTS (SELECT 1 FROM public.rag_lexical_stats_runs r WHERE r.phase <> 'done' AND r.cluster) THEN
    RETURN NULL;
  END IF;
  INSERT INTO public.rag_lexical_stats_run_queue (tenant_key, kind, chunk_id, chunking_profile_id, language, sign, lexemes, dl)
  SELECT n.tenant_key, 'loose', n.id, n.chunking_profile_id, COALESCE(n.language, 'und'), 1::smallint,
         pg_catalog.tsvector_to_array(n.lexical_tsv), public.rag_lexical_dl(n.lexical_tsv)
    FROM new_rows n
    JOIN public.rag_lexical_stats_runs r ON r.tenant_key = n.tenant_key AND r.phase <> 'done' AND r.cluster
   WHERE n.dup_cluster_id IS NULL
     AND n.is_current AND n.status IN ('ready', 'variant')
     AND n.lexical_tsv IS NOT NULL AND n.lexical_tsv <> ''::pg_catalog.tsvector
   ORDER BY n.id;
  INSERT INTO public.rag_lexical_stats_run_queue (tenant_key, kind, dup_cluster_id)
  SELECT g.tenant_key, 'dirty', g.dup_cluster_id
    FROM (
      SELECT DISTINCT n.tenant_key, n.dup_cluster_id
        FROM new_rows n
        JOIN public.rag_lexical_stats_runs r ON r.tenant_key = n.tenant_key AND r.phase <> 'done' AND r.cluster
       WHERE n.dup_cluster_id IS NOT NULL
         AND n.is_current AND n.status IN ('ready', 'variant')
         AND n.lexical_tsv IS NOT NULL AND n.lexical_tsv <> ''::pg_catalog.tsvector
    ) g
   ORDER BY g.tenant_key, g.dup_cluster_id;
  RETURN NULL;
END
$fn$;

CREATE OR REPLACE FUNCTION public.rag_lexstats_run_chunks_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.rag_lexical_stats_runs r WHERE r.phase <> 'done') THEN
    RETURN NULL;
  END IF;
  WITH pairs AS (
    SELECT o.id,
           o.tenant_key AS o_tenant, o.chunking_profile_id AS o_profile, o.language AS o_language, o.lexical_tsv AS o_tsv,
           COALESCE(o.is_current AND o.status IN ('ready', 'variant') AND o.lexical_tsv IS NOT NULL
                    AND o.lexical_tsv <> ''::pg_catalog.tsvector, false) AS o_member,
           n.tenant_key AS n_tenant, n.chunking_profile_id AS n_profile, n.language AS n_language, n.lexical_tsv AS n_tsv,
           COALESCE(n.is_current AND n.status IN ('ready', 'variant') AND n.lexical_tsv IS NOT NULL
                    AND n.lexical_tsv <> ''::pg_catalog.tsvector, false) AS n_member
      FROM old_rows o
      JOIN new_rows n ON n.id = o.id
  ), changed AS (
    SELECT p.* FROM pairs p
     WHERE (p.o_member OR p.n_member)
       AND (p.o_member IS DISTINCT FROM p.n_member
            OR p.o_tsv IS DISTINCT FROM p.n_tsv
            OR p.o_tenant IS DISTINCT FROM p.n_tenant
            OR p.o_profile IS DISTINCT FROM p.n_profile
            OR p.o_language IS DISTINCT FROM p.n_language)
  ), deltas AS (
    SELECT c.id, c.o_tenant AS tenant_key, c.o_profile AS chunking_profile_id, c.o_language AS language, (-1)::smallint AS sign, c.o_tsv AS tsv
      FROM changed c WHERE c.o_member
    UNION ALL
    SELECT c.id, c.n_tenant, c.n_profile, c.n_language, 1::smallint, c.n_tsv
      FROM changed c WHERE c.n_member
  )
  INSERT INTO public.rag_lexical_stats_run_queue (tenant_key, kind, chunk_id, chunking_profile_id, language, sign, lexemes, dl)
  SELECT x.tenant_key, 'raw', x.id, x.chunking_profile_id, COALESCE(x.language, 'und'), x.sign,
         pg_catalog.tsvector_to_array(x.tsv), public.rag_lexical_dl(x.tsv)
    FROM deltas x
    JOIN public.rag_lexical_stats_runs r ON r.tenant_key = x.tenant_key AND r.phase <> 'done'
   ORDER BY x.id, x.sign;

  IF NOT EXISTS (SELECT 1 FROM public.rag_lexical_stats_runs r WHERE r.phase <> 'done' AND r.cluster) THEN
    RETURN NULL;
  END IF;
  WITH pairs AS (
    SELECT o.id,
           o.tenant_key AS o_tenant, o.chunking_profile_id AS o_profile, o.language AS o_language, o.lexical_tsv AS o_tsv,
           o.dup_cluster_id AS o_cluster,
           COALESCE(o.is_current AND o.status IN ('ready', 'variant') AND o.lexical_tsv IS NOT NULL
                    AND o.lexical_tsv <> ''::pg_catalog.tsvector, false) AS o_member,
           n.tenant_key AS n_tenant, n.chunking_profile_id AS n_profile, n.language AS n_language, n.lexical_tsv AS n_tsv,
           n.dup_cluster_id AS n_cluster,
           COALESCE(n.is_current AND n.status IN ('ready', 'variant') AND n.lexical_tsv IS NOT NULL
                    AND n.lexical_tsv <> ''::pg_catalog.tsvector, false) AS n_member
      FROM old_rows o
      JOIN new_rows n ON n.id = o.id
  ), changed AS MATERIALIZED (
    SELECT p.* FROM pairs p
     WHERE (p.o_member OR p.n_member)
       AND (p.o_member IS DISTINCT FROM p.n_member
            OR p.o_tsv IS DISTINCT FROM p.n_tsv
            OR p.o_tenant IS DISTINCT FROM p.n_tenant
            OR p.o_profile IS DISTINCT FROM p.n_profile
            OR p.o_language IS DISTINCT FROM p.n_language
            OR p.o_cluster IS DISTINCT FROM p.n_cluster)
  ), staged AS (
    INSERT INTO public.rag_lexical_stats_run_queue (tenant_key, kind, chunk_id, chunking_profile_id, language, sign, lexemes, dl)
    SELECT x.tenant_key, 'loose', x.id, x.chunking_profile_id, COALESCE(x.language, 'und'), x.sign,
           pg_catalog.tsvector_to_array(x.tsv), public.rag_lexical_dl(x.tsv)
      FROM (
        SELECT c.id, c.o_tenant AS tenant_key, c.o_profile AS chunking_profile_id, c.o_language AS language, (-1)::smallint AS sign, c.o_tsv AS tsv
          FROM changed c WHERE c.o_member AND c.o_cluster IS NULL
        UNION ALL
        SELECT c.id, c.n_tenant, c.n_profile, c.n_language, 1::smallint, c.n_tsv
          FROM changed c WHERE c.n_member AND c.n_cluster IS NULL
      ) x
      JOIN public.rag_lexical_stats_runs r ON r.tenant_key = x.tenant_key AND r.phase <> 'done' AND r.cluster
     ORDER BY x.id, x.sign
    RETURNING 1
  )
  INSERT INTO public.rag_lexical_stats_run_queue (tenant_key, kind, dup_cluster_id)
  SELECT g.tenant_key, 'dirty', g.dup_cluster_id
    FROM (
      SELECT c.o_tenant AS tenant_key, c.o_cluster AS dup_cluster_id
        FROM changed c WHERE c.o_member AND c.o_cluster IS NOT NULL
      UNION
      SELECT c.n_tenant, c.n_cluster
        FROM changed c WHERE c.n_member AND c.n_cluster IS NOT NULL
    ) g
    JOIN public.rag_lexical_stats_runs r ON r.tenant_key = g.tenant_key AND r.phase <> 'done' AND r.cluster
   ORDER BY g.tenant_key, g.dup_cluster_id;
  RETURN NULL;
END
$fn$;

CREATE OR REPLACE FUNCTION public.rag_lexstats_run_chunks_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.rag_lexical_stats_runs r WHERE r.phase <> 'done') THEN
    RETURN NULL;
  END IF;
  INSERT INTO public.rag_lexical_stats_run_queue (tenant_key, kind, chunk_id, chunking_profile_id, language, sign, lexemes, dl)
  SELECT o.tenant_key, 'raw', o.id, o.chunking_profile_id, COALESCE(o.language, 'und'), (-1)::smallint,
         pg_catalog.tsvector_to_array(o.lexical_tsv), public.rag_lexical_dl(o.lexical_tsv)
    FROM old_rows o
    JOIN public.rag_lexical_stats_runs r ON r.tenant_key = o.tenant_key AND r.phase <> 'done'
   WHERE o.is_current AND o.status IN ('ready', 'variant')
     AND o.lexical_tsv IS NOT NULL AND o.lexical_tsv <> ''::pg_catalog.tsvector
   ORDER BY o.id;

  IF NOT EXISTS (SELECT 1 FROM public.rag_lexical_stats_runs r WHERE r.phase <> 'done' AND r.cluster) THEN
    RETURN NULL;
  END IF;
  INSERT INTO public.rag_lexical_stats_run_queue (tenant_key, kind, chunk_id, chunking_profile_id, language, sign, lexemes, dl)
  SELECT o.tenant_key, 'loose', o.id, o.chunking_profile_id, COALESCE(o.language, 'und'), (-1)::smallint,
         pg_catalog.tsvector_to_array(o.lexical_tsv), public.rag_lexical_dl(o.lexical_tsv)
    FROM old_rows o
    JOIN public.rag_lexical_stats_runs r ON r.tenant_key = o.tenant_key AND r.phase <> 'done' AND r.cluster
   WHERE o.dup_cluster_id IS NULL
     AND o.is_current AND o.status IN ('ready', 'variant')
     AND o.lexical_tsv IS NOT NULL AND o.lexical_tsv <> ''::pg_catalog.tsvector
   ORDER BY o.id;
  INSERT INTO public.rag_lexical_stats_run_queue (tenant_key, kind, dup_cluster_id)
  SELECT g.tenant_key, 'dirty', g.dup_cluster_id
    FROM (
      SELECT DISTINCT o.tenant_key, o.dup_cluster_id
        FROM old_rows o
        JOIN public.rag_lexical_stats_runs r ON r.tenant_key = o.tenant_key AND r.phase <> 'done' AND r.cluster
       WHERE o.dup_cluster_id IS NOT NULL
         AND o.is_current AND o.status IN ('ready', 'variant')
         AND o.lexical_tsv IS NOT NULL AND o.lexical_tsv <> ''::pg_catalog.tsvector
    ) g
   ORDER BY g.tenant_key, g.dup_cluster_id;
  RETURN NULL;
END
$fn$;

DROP TRIGGER IF EXISTS rag_lexstats_run_chunks_insert ON public.document_chunks;
CREATE TRIGGER rag_lexstats_run_chunks_insert
  AFTER INSERT ON public.document_chunks
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.rag_lexstats_run_chunks_insert();

DROP TRIGGER IF EXISTS rag_lexstats_run_chunks_update ON public.document_chunks;
CREATE TRIGGER rag_lexstats_run_chunks_update
  AFTER UPDATE ON public.document_chunks
  REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.rag_lexstats_run_chunks_update();

DROP TRIGGER IF EXISTS rag_lexstats_run_chunks_delete ON public.document_chunks;
CREATE TRIGGER rag_lexstats_run_chunks_delete
  AFTER DELETE ON public.document_chunks
  REFERENCING OLD TABLE AS old_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.rag_lexstats_run_chunks_delete();

-- Start, page, status, abort ---------------------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.rag_lexstats_run_start(
  p_tenant_key text,
  p_kind text,
  p_page_size integer DEFAULT 5000,
  p_restart boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_run public.rag_lexical_stats_runs%ROWTYPE;
  v_cluster boolean;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_kind IS NULL OR p_kind NOT IN ('rebuild', 'check') THEN
    RAISE EXCEPTION 'lexical_stats_run_kind' USING ERRCODE = '22023';
  END IF;
  IF p_page_size IS NULL OR p_page_size < 1 OR p_page_size > 20000 THEN
    RAISE EXCEPTION 'lexical_stats_run_page_size' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.rag_lexical_stats_state s WHERE s.tenant_key = p_tenant_key) THEN
    RAISE EXCEPTION 'lexical_stats_not_enabled' USING ERRCODE = '55000';
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('rag_lexstats:' || p_tenant_key, 0));
  SELECT s.cluster_status IS NOT NULL INTO v_cluster FROM public.rag_lexical_stats_state s WHERE s.tenant_key = p_tenant_key;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'lexical_stats_not_enabled' USING ERRCODE = '55000';
  END IF;

  SELECT * INTO v_run FROM public.rag_lexical_stats_runs r WHERE r.tenant_key = p_tenant_key FOR UPDATE;
  IF FOUND AND v_run.phase <> 'done' AND NOT COALESCE(p_restart, false) THEN
    IF v_run.kind = p_kind THEN
      RETURN (pg_catalog.to_jsonb(v_run) - 'tenant_key' - 'armed_snapshot' - 'cursor_id' - 'result')
             || pg_catalog.jsonb_build_object('resumed', true);
    END IF;
    RAISE EXCEPTION 'lexical_stats_run_open' USING ERRCODE = '55000', DETAIL = v_run.kind;
  END IF;

  DELETE FROM public.rag_lexical_stats_runs r WHERE r.tenant_key = p_tenant_key;
  INSERT INTO public.rag_lexical_stats_runs (tenant_key, kind, cluster, phase, page_size)
  VALUES (p_tenant_key, p_kind, v_cluster, 'settling', p_page_size)
  RETURNING * INTO v_run;
  RETURN (pg_catalog.to_jsonb(v_run) - 'tenant_key' - 'armed_snapshot' - 'cursor_id' - 'result')
         || pg_catalog.jsonb_build_object('resumed', false);
END
$fn$;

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
         AND (v_run.cursor_id IS NULL OR c.id > v_run.cursor_id)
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

CREATE OR REPLACE FUNCTION public.rag_lexstats_run_status(p_tenant_key text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_run public.rag_lexical_stats_runs%ROWTYPE;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  SELECT * INTO v_run FROM public.rag_lexical_stats_runs r WHERE r.tenant_key = p_tenant_key;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  RETURN (pg_catalog.to_jsonb(v_run) - 'tenant_key' - 'armed_snapshot' - 'cursor_id')
         || pg_catalog.jsonb_build_object(
              'queue', (SELECT pg_catalog.count(*) FROM public.rag_lexical_stats_run_queue q WHERE q.tenant_key = p_tenant_key),
              'age_s', pg_catalog.floor(EXTRACT(EPOCH FROM pg_catalog.now() - v_run.started_at))::bigint);
END
$fn$;

CREATE OR REPLACE FUNCTION public.rag_lexstats_run_abort(p_tenant_key text)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('rag_lexstats:' || p_tenant_key, 0));
  DELETE FROM public.rag_lexical_stats_runs r WHERE r.tenant_key = p_tenant_key;
  RETURN FOUND;
END
$fn$;

-- Finals --------------------------------------------------------------------------------------------------------------------------
-- Both need phase final and answer more (writing nothing) when a statement's snapshot sees a staged queue row: the shadow then equals
-- the recompute as of that statement's snapshot.

CREATE OR REPLACE FUNCTION public.rag_lexstats_run_finish_rebuild(p_tenant_key text, p_run_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '120s'
AS $fn$
DECLARE
  v_run public.rag_lexical_stats_runs%ROWTYPE;
  v_cluster boolean;
  v_queue bigint;
  v_pending bigint;
  v_chunks bigint;
  v_lexeme_rows bigint;
  v_corpus_rows bigint;
  v_result jsonb;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('rag_lexstats:' || p_tenant_key, 0));
  SELECT * INTO v_run FROM public.rag_lexical_stats_runs r
   WHERE r.tenant_key = p_tenant_key AND r.run_id = p_run_id AND r.phase <> 'done'
   FOR UPDATE;
  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('outcome', 'gone');
  END IF;
  IF v_run.kind <> 'rebuild' THEN
    RAISE EXCEPTION 'lexical_stats_run_kind' USING ERRCODE = '55000';
  END IF;
  IF v_run.phase <> 'final' THEN
    RAISE EXCEPTION 'lexical_stats_run_not_final' USING ERRCODE = '55000';
  END IF;
  SELECT s.cluster_status IS NOT NULL INTO v_cluster FROM public.rag_lexical_stats_state s WHERE s.tenant_key = p_tenant_key;
  IF v_cluster IS DISTINCT FROM v_run.cluster THEN
    RAISE EXCEPTION 'lexical_stats_run_stale' USING ERRCODE = '55000';
  END IF;

  -- One statement, one snapshot: with no staged queue row visible, the shadow is the recompute as of this snapshot, so the pending rows
  -- and markers it deletes are exactly those whose changes the shadow holds (the one-shot rule); a later change keeps its pending row.
  WITH qn AS MATERIALIZED (
    SELECT pg_catalog.count(*) AS n FROM (SELECT 1 FROM public.rag_lexical_stats_run_queue x WHERE x.tenant_key = p_tenant_key LIMIT 1) l
  ), pn AS MATERIALIZED (
    SELECT pg_catalog.count(*) AS n FROM (
      SELECT 1 FROM public.rag_lexical_stats_pending p
       WHERE p.tenant_key = p_tenant_key AND (p.corpus = 'chunks' OR (v_run.cluster AND p.corpus = 'chunks_cluster'))
       LIMIT 50001) l
  ), gone AS (
    DELETE FROM public.rag_lexical_stats_pending p
     WHERE p.tenant_key = p_tenant_key AND (p.corpus = 'chunks' OR (v_run.cluster AND p.corpus = 'chunks_cluster'))
       AND (SELECT qn.n FROM qn) = 0 AND (SELECT pn.n FROM pn) <= 50000
    RETURNING 1
  ), gone_marks AS (
    DELETE FROM public.rag_lexical_cluster_dirty d
     WHERE d.tenant_key = p_tenant_key AND v_run.cluster
       AND (SELECT qn.n FROM qn) = 0 AND (SELECT pn.n FROM pn) <= 50000
    RETURNING 1
  )
  SELECT (SELECT qn.n FROM qn), (SELECT pn.n FROM pn)
    INTO v_queue, v_pending;

  IF v_queue > 0 THEN
    RETURN pg_catalog.jsonb_build_object('outcome', 'more');
  END IF;
  IF v_pending > 50000 THEN
    RETURN pg_catalog.jsonb_build_object('outcome', 'compact_first');
  END IF;

  DELETE FROM public.rag_lexical_df f WHERE f.tenant_key = p_tenant_key AND f.corpus = 'chunks';
  INSERT INTO public.rag_lexical_df (tenant_key, corpus, lexeme, chunking_profile_id, language, df)
  SELECT p_tenant_key, 'chunks', g.lexeme, g.chunking_profile_id, g.language, g.df
    FROM public.rag_lexical_stats_run_df g
   WHERE g.tenant_key = p_tenant_key AND g.corpus = 'chunks'
   ORDER BY g.lexeme, g.chunking_profile_id, g.language;
  GET DIAGNOSTICS v_lexeme_rows = ROW_COUNT;

  DELETE FROM public.rag_lexical_corpus c WHERE c.tenant_key = p_tenant_key AND c.corpus = 'chunks';
  INSERT INTO public.rag_lexical_corpus (tenant_key, corpus, chunking_profile_id, language, chunk_count, total_len)
  SELECT p_tenant_key, 'chunks', g.chunking_profile_id, g.language, g.chunk_count, g.total_len
    FROM public.rag_lexical_stats_run_corpus g
   WHERE g.tenant_key = p_tenant_key AND g.corpus = 'chunks'
   ORDER BY g.chunking_profile_id, g.language;
  GET DIAGNOSTICS v_corpus_rows = ROW_COUNT;

  SELECT COALESCE(pg_catalog.sum(g.chunk_count), 0)::bigint INTO v_chunks
    FROM public.rag_lexical_stats_run_corpus g WHERE g.tenant_key = p_tenant_key AND g.corpus = 'chunks';

  IF v_run.cluster THEN
    DELETE FROM public.rag_lexical_df f WHERE f.tenant_key = p_tenant_key AND f.corpus = 'chunks_cluster';
    INSERT INTO public.rag_lexical_df (tenant_key, corpus, lexeme, chunking_profile_id, language, df)
    SELECT p_tenant_key, 'chunks_cluster', g.lexeme, g.chunking_profile_id, g.language, g.df
      FROM public.rag_lexical_stats_run_df g
     WHERE g.tenant_key = p_tenant_key AND g.corpus = 'chunks_cluster'
     ORDER BY g.lexeme, g.chunking_profile_id, g.language;

    DELETE FROM public.rag_lexical_corpus c WHERE c.tenant_key = p_tenant_key AND c.corpus = 'chunks_cluster';
    INSERT INTO public.rag_lexical_corpus (tenant_key, corpus, chunking_profile_id, language, chunk_count, total_len)
    SELECT p_tenant_key, 'chunks_cluster', g.chunking_profile_id, g.language, g.chunk_count, g.total_len
      FROM public.rag_lexical_stats_run_corpus g
     WHERE g.tenant_key = p_tenant_key AND g.corpus = 'chunks_cluster'
     ORDER BY g.chunking_profile_id, g.language;

    DELETE FROM public.rag_lexical_cluster_units u WHERE u.tenant_key = p_tenant_key;
    INSERT INTO public.rag_lexical_cluster_units (tenant_key, dup_cluster_id, chunking_profile_id, language, chunk_id, lexemes, dl)
    SELECT p_tenant_key, x.dup_cluster_id, x.chunking_profile_id, x.language, x.chunk_id, x.lexemes, x.dl
      FROM public.rag_lexical_stats_run_units x
     WHERE x.tenant_key = p_tenant_key
     ORDER BY x.dup_cluster_id, x.chunking_profile_id, x.language;

    UPDATE public.rag_lexical_stats_state s
       SET status = 'ready', rebuilt_at = pg_catalog.now(), cluster_status = 'ready', cluster_rebuilt_at = pg_catalog.now()
     WHERE s.tenant_key = p_tenant_key;
  ELSE
    UPDATE public.rag_lexical_stats_state s
       SET status = 'ready', rebuilt_at = pg_catalog.now()
     WHERE s.tenant_key = p_tenant_key;
  END IF;

  v_result := pg_catalog.jsonb_build_object('chunk_count', v_chunks, 'lexeme_rows', v_lexeme_rows, 'corpus_rows', v_corpus_rows);
  DELETE FROM public.rag_lexical_stats_run_df g WHERE g.tenant_key = p_tenant_key;
  DELETE FROM public.rag_lexical_stats_run_corpus g WHERE g.tenant_key = p_tenant_key;
  DELETE FROM public.rag_lexical_stats_run_units g WHERE g.tenant_key = p_tenant_key;
  DELETE FROM public.rag_lexical_stats_run_queue g WHERE g.tenant_key = p_tenant_key;
  UPDATE public.rag_lexical_stats_runs r
     SET phase = 'done', result = v_result, updated_at = pg_catalog.now()
   WHERE r.tenant_key = p_tenant_key;
  RETURN v_result || pg_catalog.jsonb_build_object('outcome', 'done');
END
$fn$;

CREATE OR REPLACE FUNCTION public.rag_lexstats_run_finish_check(p_tenant_key text, p_run_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '120s'
AS $fn$
DECLARE
  v_run public.rag_lexical_stats_runs%ROWTYPE;
  v_cluster boolean;
  v_busy boolean;
  v_state text;
  v_cluster_status text;
  v_pending bigint;
  v_df_mismatch bigint;
  v_df_mismatch_p bigint;
  v_count_diff bigint;
  v_count_diff_p bigint;
  v_len_diff bigint;
  v_len_diff_p bigint;
  v_cl_df bigint;
  v_cl_count bigint;
  v_cl_len bigint;
  v_cl_ledger bigint;
  v_cl_dirty bigint;
  v_out jsonb;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('rag_lexstats:' || p_tenant_key, 0));
  SELECT * INTO v_run FROM public.rag_lexical_stats_runs r
   WHERE r.tenant_key = p_tenant_key AND r.run_id = p_run_id AND r.phase <> 'done'
   FOR UPDATE;
  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('outcome', 'gone');
  END IF;
  IF v_run.kind <> 'check' THEN
    RAISE EXCEPTION 'lexical_stats_run_kind' USING ERRCODE = '55000';
  END IF;
  IF v_run.phase <> 'final' THEN
    RAISE EXCEPTION 'lexical_stats_run_not_final' USING ERRCODE = '55000';
  END IF;
  SELECT s.cluster_status IS NOT NULL, s.status, s.cluster_status INTO v_cluster, v_state, v_cluster_status
    FROM public.rag_lexical_stats_state s WHERE s.tenant_key = p_tenant_key;
  IF v_cluster IS DISTINCT FROM v_run.cluster THEN
    RAISE EXCEPTION 'lexical_stats_run_stale' USING ERRCODE = '55000';
  END IF;

  -- The raw fields of rag_lexstats_check with the shadow in the place of the member recompute.
  WITH busy AS MATERIALIZED (
    SELECT EXISTS (SELECT 1 FROM public.rag_lexical_stats_run_queue x WHERE x.tenant_key = p_tenant_key) AS b
  ), re_df AS (
    SELECT g.lexeme, g.chunking_profile_id, g.language, g.df AS v
      FROM public.rag_lexical_stats_run_df g
     WHERE g.tenant_key = p_tenant_key AND g.corpus = 'chunks'
  ), ct_df AS (
    SELECT f.lexeme, f.chunking_profile_id, f.language, f.df AS v
      FROM public.rag_lexical_df f
     WHERE f.tenant_key = p_tenant_key AND f.corpus = 'chunks'
  ), pd_df AS (
    SELECT u.lexeme, p.chunking_profile_id, p.language, pg_catalog.sum(p.sign)::bigint AS v
      FROM public.rag_lexical_stats_pending p CROSS JOIN LATERAL pg_catalog.unnest(p.lexemes) AS u(lexeme)
     WHERE p.tenant_key = p_tenant_key AND p.corpus = 'chunks'
     GROUP BY u.lexeme, p.chunking_profile_id, p.language
  ), df_cmp AS (
    SELECT COALESCE(r.v, 0) AS r, COALESCE(c.v, 0) AS c, COALESCE(d.v, 0) AS d
      FROM re_df r
      FULL JOIN ct_df c USING (lexeme, chunking_profile_id, language)
      FULL JOIN pd_df d USING (lexeme, chunking_profile_id, language)
  )
  SELECT (SELECT busy.b FROM busy),
         (SELECT pg_catalog.count(*) FROM public.rag_lexical_stats_pending p WHERE p.tenant_key = p_tenant_key),
         pg_catalog.count(*) FILTER (WHERE x.r <> x.c), pg_catalog.count(*) FILTER (WHERE x.r <> x.c + x.d)
    INTO v_busy, v_pending, v_df_mismatch, v_df_mismatch_p
    FROM df_cmp x;
  IF v_busy THEN
    RETURN pg_catalog.jsonb_build_object('outcome', 'more');
  END IF;

  WITH busy AS MATERIALIZED (
    SELECT EXISTS (SELECT 1 FROM public.rag_lexical_stats_run_queue x WHERE x.tenant_key = p_tenant_key) AS b
  ), re_c AS (
    SELECT g.chunking_profile_id, g.language, g.chunk_count AS n, g.total_len AS len
      FROM public.rag_lexical_stats_run_corpus g
     WHERE g.tenant_key = p_tenant_key AND g.corpus = 'chunks'
  ), ct_c AS (
    SELECT c.chunking_profile_id, c.language, c.chunk_count AS n, c.total_len AS len
      FROM public.rag_lexical_corpus c
     WHERE c.tenant_key = p_tenant_key AND c.corpus = 'chunks'
  ), pd_c AS (
    SELECT p.chunking_profile_id, p.language, pg_catalog.sum(p.sign)::bigint AS n, pg_catalog.sum(p.sign::bigint * p.dl)::bigint AS len
      FROM public.rag_lexical_stats_pending p
     WHERE p.tenant_key = p_tenant_key AND p.corpus = 'chunks'
     GROUP BY p.chunking_profile_id, p.language
  ), c_cmp AS (
    SELECT COALESCE(r.n, 0) AS rn, COALESCE(c.n, 0) AS cn, COALESCE(d.n, 0) AS dn,
           COALESCE(r.len, 0) AS rl, COALESCE(c.len, 0) AS cl, COALESCE(d.len, 0) AS dl
      FROM re_c r
      FULL JOIN ct_c c USING (chunking_profile_id, language)
      FULL JOIN pd_c d USING (chunking_profile_id, language)
  )
  SELECT (SELECT busy.b FROM busy),
         COALESCE(pg_catalog.sum(pg_catalog.abs(x.rn - x.cn)), 0)::bigint,
         COALESCE(pg_catalog.sum(pg_catalog.abs(x.rn - x.cn - x.dn)), 0)::bigint,
         COALESCE(pg_catalog.sum(pg_catalog.abs(x.rl - x.cl)), 0)::bigint,
         COALESCE(pg_catalog.sum(pg_catalog.abs(x.rl - x.cl - x.dl)), 0)::bigint
    INTO v_busy, v_count_diff, v_count_diff_p, v_len_diff, v_len_diff_p
    FROM c_cmp x;
  IF v_busy THEN
    RETURN pg_catalog.jsonb_build_object('outcome', 'more');
  END IF;

  v_out := pg_catalog.jsonb_build_object(
    'state', v_state,
    'pending', v_pending,
    'df_mismatch', v_df_mismatch,
    'df_mismatch_with_pending', v_df_mismatch_p,
    'chunk_count_diff', v_count_diff,
    'chunk_count_diff_with_pending', v_count_diff_p,
    'total_len_diff', v_len_diff,
    'total_len_diff_with_pending', v_len_diff_p,
    'clean', v_df_mismatch_p = 0 AND v_count_diff_p = 0 AND v_len_diff_p = 0);

  IF v_run.cluster THEN
    -- Invariant 1 of rag_lexstats_check: its recompute is the cluster-less members plus the live ledger. The shadow chunks_cluster
    -- counters are the cluster-less members plus the shadow ledger, so the recompute is the shadow minus the shadow ledger plus the
    -- live ledger.
    WITH busy AS MATERIALIZED (
      SELECT EXISTS (SELECT 1 FROM public.rag_lexical_stats_run_queue x WHERE x.tenant_key = p_tenant_key) AS b
    ), re_df AS (
      SELECT y.lexeme, y.chunking_profile_id, y.language, pg_catalog.sum(y.v)::bigint AS v
        FROM (
          SELECT g.lexeme, g.chunking_profile_id, g.language, g.df AS v
            FROM public.rag_lexical_stats_run_df g
           WHERE g.tenant_key = p_tenant_key AND g.corpus = 'chunks_cluster'
          UNION ALL
          SELECT w.lexeme, u.chunking_profile_id, u.language, -1
            FROM public.rag_lexical_stats_run_units u CROSS JOIN LATERAL pg_catalog.unnest(u.lexemes) AS w(lexeme)
           WHERE u.tenant_key = p_tenant_key
          UNION ALL
          SELECT w.lexeme, u.chunking_profile_id, u.language, 1
            FROM public.rag_lexical_cluster_units u CROSS JOIN LATERAL pg_catalog.unnest(u.lexemes) AS w(lexeme)
           WHERE u.tenant_key = p_tenant_key
        ) y
       GROUP BY y.lexeme, y.chunking_profile_id, y.language
    ), ct_df AS (
      SELECT f.lexeme, f.chunking_profile_id, f.language, f.df AS v
        FROM public.rag_lexical_df f
       WHERE f.tenant_key = p_tenant_key AND f.corpus = 'chunks_cluster'
    ), pd_df AS (
      SELECT x.lexeme, p.chunking_profile_id, p.language, pg_catalog.sum(p.sign)::bigint AS v
        FROM public.rag_lexical_stats_pending p CROSS JOIN LATERAL pg_catalog.unnest(p.lexemes) AS x(lexeme)
       WHERE p.tenant_key = p_tenant_key AND p.corpus = 'chunks_cluster'
       GROUP BY x.lexeme, p.chunking_profile_id, p.language
    )
    SELECT (SELECT busy.b FROM busy),
           pg_catalog.count(*) FILTER (WHERE COALESCE(r.v, 0) <> COALESCE(c.v, 0) + COALESCE(d.v, 0))
      INTO v_busy, v_cl_df
      FROM re_df r
      FULL JOIN ct_df c USING (lexeme, chunking_profile_id, language)
      FULL JOIN pd_df d USING (lexeme, chunking_profile_id, language);
    IF v_busy THEN
      RETURN pg_catalog.jsonb_build_object('outcome', 'more');
    END IF;

    WITH busy AS MATERIALIZED (
      SELECT EXISTS (SELECT 1 FROM public.rag_lexical_stats_run_queue x WHERE x.tenant_key = p_tenant_key) AS b
    ), re_c AS (
      SELECT y.chunking_profile_id, y.language, pg_catalog.sum(y.n)::bigint AS n, pg_catalog.sum(y.len)::bigint AS len
        FROM (
          SELECT g.chunking_profile_id, g.language, g.chunk_count AS n, g.total_len AS len
            FROM public.rag_lexical_stats_run_corpus g
           WHERE g.tenant_key = p_tenant_key AND g.corpus = 'chunks_cluster'
          UNION ALL
          SELECT u.chunking_profile_id, u.language, -1, -u.dl::bigint
            FROM public.rag_lexical_stats_run_units u
           WHERE u.tenant_key = p_tenant_key
          UNION ALL
          SELECT u.chunking_profile_id, u.language, 1, u.dl::bigint
            FROM public.rag_lexical_cluster_units u
           WHERE u.tenant_key = p_tenant_key
        ) y
       GROUP BY y.chunking_profile_id, y.language
    ), ct_c AS (
      SELECT c.chunking_profile_id, c.language, c.chunk_count AS n, c.total_len AS len
        FROM public.rag_lexical_corpus c
       WHERE c.tenant_key = p_tenant_key AND c.corpus = 'chunks_cluster'
    ), pd_c AS (
      SELECT p.chunking_profile_id, p.language, pg_catalog.sum(p.sign)::bigint AS n, pg_catalog.sum(p.sign::bigint * p.dl)::bigint AS len
        FROM public.rag_lexical_stats_pending p
       WHERE p.tenant_key = p_tenant_key AND p.corpus = 'chunks_cluster'
       GROUP BY p.chunking_profile_id, p.language
    )
    SELECT (SELECT busy.b FROM busy),
           COALESCE(pg_catalog.sum(pg_catalog.abs(COALESCE(r.n, 0) - COALESCE(c.n, 0) - COALESCE(d.n, 0))), 0)::bigint,
           COALESCE(pg_catalog.sum(pg_catalog.abs(COALESCE(r.len, 0) - COALESCE(c.len, 0) - COALESCE(d.len, 0))), 0)::bigint
      INTO v_busy, v_cl_count, v_cl_len
      FROM re_c r
      FULL JOIN ct_c c USING (chunking_profile_id, language)
      FULL JOIN pd_c d USING (chunking_profile_id, language);
    IF v_busy THEN
      RETURN pg_catalog.jsonb_build_object('outcome', 'more');
    END IF;

    -- Invariant 2: for every cluster without a marker row, the live ledger equals the units (the shadow ledger).
    WITH busy AS MATERIALIZED (
      SELECT EXISTS (SELECT 1 FROM public.rag_lexical_stats_run_queue x WHERE x.tenant_key = p_tenant_key) AS b
    ), dirty AS MATERIALIZED (
      SELECT DISTINCT d.dup_cluster_id FROM public.rag_lexical_cluster_dirty d WHERE d.tenant_key = p_tenant_key
    ), re_u AS (
      SELECT u.dup_cluster_id, u.chunking_profile_id, u.language, u.chunk_id, u.lexemes, u.dl
        FROM public.rag_lexical_stats_run_units u
       WHERE u.tenant_key = p_tenant_key
    ), ld_u AS (
      SELECT u.dup_cluster_id, u.chunking_profile_id, u.language, u.chunk_id, u.lexemes, u.dl
        FROM public.rag_lexical_cluster_units u
       WHERE u.tenant_key = p_tenant_key
    )
    SELECT (SELECT busy.b FROM busy),
           (SELECT pg_catalog.count(*) FROM public.rag_lexical_cluster_dirty d WHERE d.tenant_key = p_tenant_key),
           pg_catalog.count(*)
      INTO v_busy, v_cl_dirty, v_cl_ledger
      FROM re_u r
      FULL JOIN ld_u l USING (dup_cluster_id, chunking_profile_id, language)
     WHERE NOT EXISTS (SELECT 1 FROM dirty k WHERE k.dup_cluster_id = COALESCE(r.dup_cluster_id, l.dup_cluster_id))
       AND (r.chunk_id IS DISTINCT FROM l.chunk_id
            OR r.dl IS DISTINCT FROM l.dl
            OR ARRAY(SELECT pg_catalog.unnest(r.lexemes) ORDER BY 1) IS DISTINCT FROM ARRAY(SELECT pg_catalog.unnest(l.lexemes) ORDER BY 1));
    IF v_busy THEN
      RETURN pg_catalog.jsonb_build_object('outcome', 'more');
    END IF;

    v_out := v_out || pg_catalog.jsonb_build_object(
      'cluster_status', v_cluster_status,
      'cluster_dirty', v_cl_dirty,
      'cluster_df_diff', v_cl_df,
      'cluster_chunk_count_diff', v_cl_count,
      'cluster_total_len_diff', v_cl_len,
      'cluster_ledger_diff', v_cl_ledger,
      'clean', v_df_mismatch_p = 0 AND v_count_diff_p = 0 AND v_len_diff_p = 0
               AND v_cl_df = 0 AND v_cl_count = 0 AND v_cl_len = 0 AND v_cl_ledger = 0);
  END IF;

  DELETE FROM public.rag_lexical_stats_run_df g WHERE g.tenant_key = p_tenant_key;
  DELETE FROM public.rag_lexical_stats_run_corpus g WHERE g.tenant_key = p_tenant_key;
  DELETE FROM public.rag_lexical_stats_run_units g WHERE g.tenant_key = p_tenant_key;
  DELETE FROM public.rag_lexical_stats_run_queue g WHERE g.tenant_key = p_tenant_key;
  UPDATE public.rag_lexical_stats_runs r
     SET phase = 'done', result = v_out, updated_at = pg_catalog.now()
   WHERE r.tenant_key = p_tenant_key;
  RETURN v_out || pg_catalog.jsonb_build_object('outcome', 'done');
END
$fn$;

-- Purge wiring -------------------------------------------------------------------------------------------------------------------

-- rag_purge_hook_lexical_stats is copied whole from 0905 with one added statement: a purge deletes the tenant's open run (its shadow and
-- queue rows go by the cascade), so no lexeme of a purged chunk stays in run working rows. Security mode, volatility, empty search_path
-- and grants are unchanged.
CREATE OR REPLACE FUNCTION public.rag_purge_hook_lexical_stats(p_tenant_key text, p_lineage_id uuid, p_document_ids uuid[])
RETURNS bigint
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_folded bigint;
  v_total bigint := 0;
  v_round integer := 0;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF EXISTS (
    SELECT 1 FROM public.documents d
    WHERE d.id = ANY (COALESCE(p_document_ids, '{}'::uuid[]))
      AND (d.tenant_key IS DISTINCT FROM p_tenant_key OR (p_lineage_id IS NOT NULL AND d.lineage_id IS DISTINCT FROM p_lineage_id))
  ) THEN
    RAISE EXCEPTION 'rag_purge_hook_lexical_stats: a document id is outside the tenant or lineage' USING ERRCODE = '22023';
  END IF;
  DELETE FROM public.rag_lexical_stats_runs r WHERE r.tenant_key = p_tenant_key AND r.phase <> 'done';
  IF NOT EXISTS (SELECT 1 FROM public.rag_lexical_stats_state s WHERE s.tenant_key = p_tenant_key) THEN
    RETURN 0;
  END IF;
  INSERT INTO public.rag_lexical_cluster_dirty (tenant_key, dup_cluster_id)
  SELECT p_tenant_key, g.dup_cluster_id
    FROM (
      SELECT DISTINCT u.dup_cluster_id
        FROM public.rag_lexical_cluster_units u
       WHERE u.tenant_key = p_tenant_key
         AND NOT EXISTS (SELECT 1 FROM public.document_chunks c WHERE c.id = u.chunk_id)
    ) g
   ORDER BY g.dup_cluster_id;
  LOOP
    v_round := v_round + 1;
    v_folded := public.rag_lexstats_compact(p_tenant_key, 5000);
    v_total := v_total + v_folded;
    EXIT WHEN v_folded = 0 OR v_round >= 200;
  END LOOP;
  RETURN v_total;
END
$fn$;

-- rag_purge_store_inventory is copied whole from its newest body (1047) with only these additions: the four run shadow and queue tables
-- (purge_step) and rag_lexical_stats_runs (exempt). Security mode, volatility, empty search_path and grants are unchanged.
CREATE OR REPLACE FUNCTION public.rag_purge_store_inventory()
RETURNS TABLE (relation text, store_id text, handling text, reason text)
LANGUAGE sql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT v.relation, v.store_id, v.handling, v.reason
    FROM (VALUES
      ('documents', 'documents', 'purge_step', 'every version of the lineage is deleted by rag_purge_lineage (0727)'),
      ('document_chunks', 'chunks', 'purge_step', 'deleted explicitly by rag_purge_lineage; the single-tenant schema has no cascade'),
      ('ingestion_jobs', 'ingestion_jobs', 'purge_step', 'deleted by tenant and lineage or version id (0727)'),
      ('ingestion_jobs_archive', 'ingestion_jobs', 'purge_step', 'deleted by tenant and lineage or version id (0727)'),
      ('rag_parse_cache', 'parse_cache', 'purge_step', 'rows whose file hash no other lineage of the tenant shares are deleted (0727)'),
      ('rag_semantic_cache', 'semantic_cache', 'purge_step', 'invalidated by version id through rag_cache_invalidate (0727)'),
      ('rag_answer_records', 'answer_citations', 'purge_step', 'citation snapshots scrubbed by rag_purge_scrub_answer_records (0724)'),
      ('chats', 'chat_messages', 'purge_step', 'saved citations scrubbed by rag_purge_scrub_chats (0724)'),
      ('nango_sync_records', 'sync_records', 'purge_step', 'deleted by version id or connection and file id (0727)'),
      ('chunk_translations', 'translations', 'purge_step', 'rag_purge_hook_chunk_translations (0810) through rag_purge_foreign_stores'),
      ('chunk_translation_gaps', 'translation_gaps', 'purge_step', 'rag_purge_hook_chunk_translation_gaps (0820) through rag_purge_foreign_stores'),
      ('rag_table_rows', 'table_rows', 'purge_step', 'rag_purge_hook_table_rows (0852) through rag_purge_foreign_stores'),
      ('rag_dup_clusters', 'duplicate_groups', 'purge_step', 'rag_purge_hook_dup_clusters (0853) removes the members and marks the cluster for recompute'),
      ('rag_supersession_candidates', 'supersession', 'purge_step', 'rag_purge_hook_supersession (0806) through rag_purge_foreign_stores'),
      ('rag_supersession_links', 'supersession', 'purge_step', 'rag_purge_hook_supersession (0806) through rag_purge_foreign_stores'),
      ('rag_rebuild_items', 'rebuild', 'purge_step', 'rag_purge_hook_rebuild (0809) through rag_purge_foreign_stores'),
      ('rag_rebuild_saved_vectors', 'rebuild', 'purge_step', 'rag_purge_hook_rebuild (0809) through rag_purge_foreign_stores'),
      ('rag_recaption_items', 'recaption', 'purge_step', 'rag_purge_hook_recaption (0813) through rag_purge_foreign_stores'),
      ('chunk_embeddings', 'vectors', 'cascade', 'ON DELETE CASCADE from document_chunks; counted before the chunk delete'),
      ('embedding_backfill_gaps', 'vectors', 'cascade', 'ON DELETE CASCADE from document_chunks'),
      ('document_parents', 'parents', 'cascade', 'ON DELETE CASCADE from documents; counted before the delete'),
      ('chunking_build_gaps', 'chunks', 'cascade', 'ON DELETE CASCADE from documents'),
      ('chunk_translation_embeddings', 'translations', 'cascade', 'ON DELETE CASCADE from chunk_translations'),
      ('rag_golden_evidence_index', 'golden_items', 'purge_step', 'rag_purge_hook_golden_items (0976) through rag_purge_foreign_stores'),
      ('rag_judge_labels', 'golden_items', 'purge_step', 'answer-check labels of the purged evidence, cleared by rag_purge_hook_golden_items (0976)'),
      ('rag_lexical_stats_pending', 'lexical_stats', 'purge_step', 'staged signed deltas, folded by rag_purge_hook_lexical_stats (0903, 0905), which rag_purge_lineage runs after its chunk delete (0746)'),
      ('rag_lexical_df', 'lexical_stats', 'purge_step', 'per-tenant document frequencies (no document id); the purged chunks are folded out by rag_purge_hook_lexical_stats (0746)'),
      ('rag_injection_verdicts', 'injection_verdicts', 'purge_step', 'per-tenant semantic injection verdicts keyed by text hash (no document id, no text); rag_purge_hook_injection_verdicts (1021) folds out the hashes of the purged chunks through rag_purge_foreign_stores'),
      ('rag_lexical_corpus', 'lexical_stats', 'purge_step', 'per-tenant chunk count and length (no document id); the purged chunks are folded out by rag_purge_hook_lexical_stats (0746)'),
      ('rag_lexical_cluster_dirty', 'lexical_stats', 'purge_step', 'markers of clusters to reconcile (no document id), emptied by the compaction rag_purge_hook_lexical_stats runs (0905, 0746)'),
      ('rag_lexical_cluster_units', 'lexical_stats', 'purge_step', 'cluster unit ledger (chunk id, lexemes, length); rag_purge_hook_lexical_stats marks every row whose chunk is gone and reconciles it away (0905, 0746)'),
      ('rag_connector_document_access', 'access_labels', 'cascade', 'ON DELETE CASCADE from documents (0925)'),
      ('rag_connector_document_principals', 'access_labels', 'cascade', 'ON DELETE CASCADE from documents (0920)'),
      ('rag_dup_chunk_bands', 'duplicate_groups', 'cascade', 'ON DELETE CASCADE from document_chunks (0857); the clusters are purged by rag_purge_hook_dup_clusters'),
      ('rag_purge_audit', '', 'exempt', 'the purge''s own record; ids and hashes only, kept on purpose as the tombstone record (D-12, D-35)'),
      ('rag_admin_audit', '', 'exempt', 'admin action log; ids only, no document content (D-37)'),
      ('rag_lexical_stats_state', '', 'exempt', 'per-tenant lexical statistics settings and status (0900, 0905); no document reference'),
      ('rag_access_audit', '', 'exempt', 'access label and group change log (0920); ids, groups and reasons only, no document content (D-37)'),
      ('rag_access_security_events', '', 'exempt', 'access violation events (0920); tenant, user, chunk and document ids only, no content (D-37)'),
      ('rag_security_events', '', 'exempt', 'security finding events (0942); ids, rule ids and counts only, no content (D-37)'),
      ('vector_sync_purges', '', 'exempt', 'the purge''s own outbox record for external backends (0740); tenant, lineage and version ids only (D-45)'),
      ('vector_sync_outbox', '', 'exempt', 'ids only; the purge enqueues its own delete rows here for the external backends (D-45)'),
      ('chunking_build_runs', '', 'exempt', 'run cursor: one position id, no content; a resumed run skips missing rows (D-37)'),
      ('embedding_backfill_runs', '', 'exempt', 'run cursor: one position id, no content; a resumed run skips missing rows (D-37)'),
      ('rag_recaption_runs', '', 'exempt', 'run cursor: one position id, no content; a resumed run skips missing rows (D-37)'),
      ('rag_rebuild_runs', '', 'exempt', 'run header: counts and settings, no document content; its items are purged (D-37)'),
      ('rag_retrieval_log', '', 'exempt', 'ids only, 30 and 90 day retention'),
      ('rag_review_items', 'review_items', 'purge_step', 'the purged versions candidate and source ids are removed from candidates and snapshot by rag_purge_hook_review_items (0747); the masked query stays; an item left without ids is tagged source_purged (owner decision 12a)'),
      ('rag_upload_approval_exemptions', '', 'exempt', 'tenant and user configuration, not per-document data'),
      ('ingestion_batches', '', 'exempt', 'batch header and hold_publish flag, not per-document data'),
      ('rag_identifier_patterns', '', 'exempt', 'tenant settings, not per-document data'),
      ('rag_staged_attributes', 'doc_attributes', 'purge_step', 'keyed by (source, source_key), no document id; the rows of the purged documents are deleted by rag_purge_hook_doc_attributes (1009) through rag_purge_foreign_stores (0747)'),
      ('rag_finetune_consent', 'finetune', 'purge_step', 'one consent row per tenant, no document id: a document purge keeps it, a tenant purge deletes it, both through rag_purge_hook_finetune (0992, 0747)'),
      ('embedding_model_versions', 'finetune', 'purge_step', 'tenant_keys only, no document id: every version trained on the tenant is tainted by rag_purge_hook_finetune (0992) through rag_purge_foreign_stores (0747)'),
      ('rag_section_rule_sets', '', 'exempt', 'tenant rule data (Phase 3.3), not per-document data; removed with the tenant by rag_tenant_rule_data_delete (1009)'),
      ('rag_boilerplate_rules', '', 'exempt', 'tenant rule data (Phase 3.3), not per-document data; removed with the tenant by rag_tenant_rule_data_delete (1009)'),
      ('rag_attribute_definitions', '', 'exempt', 'tenant attribute schema (Phase 3.3), not per-document data; removed with the tenant by rag_tenant_rule_data_delete (1009)'),
      ('rag_attribute_header_templates', '', 'exempt', 'tenant header template (Phase 3.3), not per-document data; removed with the tenant by rag_tenant_rule_data_delete (1009)'),
      ('rag_reference_keys', 'reference_keys', 'cascade', 'ON DELETE CASCADE from document_chunks and documents (1038); a purged or deleted chunk takes its held and cited keys with it'),
      ('rag_reference_key_state', 'reference_keys', 'cascade', 'ON DELETE CASCADE from documents (1038); one stamp row per indexed document version'),
      ('rag_reference_rule_sets', '', 'exempt', 'tenant reference rules (Phase 9), not per-document data; removed with the tenant by rag_reference_tenant_data_delete'),
      ('rag_reference_aliases', '', 'exempt', 'tenant reference aliases (Phase 9), not per-document data; removed with the tenant by rag_reference_tenant_data_delete'),
      ('rag_chunk_halfvec', 'vectors', 'cascade', 'ON DELETE CASCADE from document_chunks (1047); the half-precision copy of a chunk''s float4 vector goes with its chunk'),
      ('rag_halfvec_state', '', 'exempt', 'per-tenant half-precision copy settings and status (1047); no document reference'),
      ('rag_lexical_stats_run_df', 'lexical_stats', 'purge_step', 'paged-run shadow document frequencies (no document id); run-scoped working rows; rag_purge_hook_lexical_stats deletes the tenant''s open run (1057)'),
      ('rag_lexical_stats_run_corpus', 'lexical_stats', 'purge_step', 'paged-run shadow chunk count and length (no document id); run-scoped working rows; rag_purge_hook_lexical_stats deletes the tenant''s open run (1057)'),
      ('rag_lexical_stats_run_units', 'lexical_stats', 'purge_step', 'paged-run shadow cluster unit ledger (chunk id, lexemes, length); run-scoped working rows; rag_purge_hook_lexical_stats deletes the tenant''s open run (1057)'),
      ('rag_lexical_stats_run_queue', 'lexical_stats', 'purge_step', 'paged-run staged changes (chunk id, lexemes, length); run-scoped working rows; rag_purge_hook_lexical_stats deletes the tenant''s open run (1057)'),
      ('rag_lexical_stats_runs', '', 'exempt', 'paged-run cursor, phase and counts (1057); no document reference')
    ) AS v(relation, store_id, handling, reason)
   ORDER BY v.relation
$$;

-- Grants ----------------------------------------------------------------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.rag_lexstats_run_chunks_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_lexstats_run_chunks_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_lexstats_run_chunks_delete() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_lexstats_run_start(text, text, integer, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_lexstats_run_page(text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_lexstats_run_status(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_lexstats_run_abort(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_lexstats_run_finish_rebuild(text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_lexstats_run_finish_check(text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_purge_hook_lexical_stats(text, uuid, uuid[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_purge_store_inventory() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_chunks_insert() TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_chunks_update() TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_chunks_delete() TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_start(text, text, integer, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_page(text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_status(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_abort(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_finish_rebuild(text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_finish_check(text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_purge_hook_lexical_stats(text, uuid, uuid[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_purge_store_inventory() TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
