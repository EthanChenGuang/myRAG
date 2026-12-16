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

-- Grants ----------------------------------------------------------------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.rag_lexstats_run_chunks_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_lexstats_run_chunks_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_lexstats_run_chunks_delete() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_lexstats_run_start(text, text, integer, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_lexstats_run_page(text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_lexstats_run_status(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_lexstats_run_abort(text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_chunks_insert() TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_chunks_update() TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_chunks_delete() TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_start(text, text, integer, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_page(text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_status(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_abort(text) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
