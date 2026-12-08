-- 1050: conversion of existing float4 vectors into the half-precision copy (phase 12, plan 12-06, role M4; VEC-03, VEC-04, VEC-07;
-- D-06, D-09, D-10, D-15, D-16, D-22, D-23). Owner decisions Q1-iii and Q3-A (plan 12-01): the copy index built empty by 1047 is
-- filled here, row by row, by bounded batches (the incremental build path); REINDEX/CREATE INDEX CONCURRENTLY stays the recovery path.
-- Adds two columns to public.rag_halfvec_state (1047): convert_cursor (the last chunk id an applied batch wrote; NULL before a sweep and
-- after it) and convert_started_at (when the current sweep began). Redefines rag_halfvec_enable (1047) with the same signature, security
-- and grants so that a new enable, or an enable after a disable, clears both: a disable-and-enable cycle starts a new sweep.
-- Adds six functions, each SECURITY INVOKER with an empty search_path, granted to service_role only and bounded by its own
-- SET statement_timeout = '120s' (the 1027 and 1042 form: PostgREST 12.2 and later hoists it into the request; under the Management
-- API's two-minute limit every call is one bounded statement):
--   rag_halfvec_convert_batch(p_tenant_key, p_after, p_limit, p_apply): the next p_limit (1 to 1000) chunk ids of the tenant that hold a
--     float4 value after p_after, in id order, over idx_document_chunks_tenant_current_id (tenant_key, id) WHERE embedding IS NOT NULL
--     (every row with a float4 value, D-23); counts the copies to insert, to update and unchanged; an apply upserts the plain cast
--     embedding::halfvec(1536) (no provider call, no normalisation), needs the state converting or ready and p_after equal to the stored
--     cursor, moves the cursor, and at the end of the sweep sets converted_at and clears the cursor. A dry run writes nothing and returns
--     the counts the apply would write.
--   rag_halfvec_orphan_batch(p_tenant_key, p_after, p_limit, p_apply): copy rows of the tenant whose chunk has no float4 value or another
--     tenant key (only a disabled period leaves them); an apply deletes them.
--   rag_halfvec_check(p_tenant_key): counts (float4 rows, copy rows, missing, orphans), a sampled cast comparison (every row up to 1,000,
--     else about 1,000 rows by TABLESAMPLE BERNOULLI with a fixed REPEATABLE seed), the copy index's validity and size, and the state's
--     enabled_at, converted_at and stored cursor (where an applying sweep resumes).
--   rag_halfvec_mark_ready(p_tenant_key): the only way to ready; refused with halfvec_not_converted (55000) unless the state is
--     converting, converted_at is set and not older than enabled_at, the check reads 0 missing, 0 orphans, 0 sampled mismatches and the
--     copy index is valid.
--   rag_halfvec_clear_batch(p_tenant_key, p_limit, p_apply): deletes up to p_limit copy rows of a disabled (or absent) tenant; refused
--     with halfvec_enabled (55000) while the tenant is converting or ready.
--   rag_halfvec_removal_report(): no tenant argument; one row for the float4 HNSW index (its catalog definition, for the way back), one
--     for the copy index and one per tenant with float4 vectors (ok only when ready). Counts, sizes and definitions only, never content.
-- Every tenant-scoped function asserts the tenant key first and names p_tenant_key in every predicate. No column or index is added to
-- document_chunks or documents; no writer, search function or 1031/1032/1033 object is touched.
-- Re-run rule: after re-running 1047 (the store migration of plan 12-02), re-run this file (it redefines rag_halfvec_enable).
-- Rollback: DROP FUNCTION the six functions above, then re-run 1047 for the original rag_halfvec_enable; the two state columns are
-- harmless and may stay. Idempotent; one common file for both deployment modes; not folded into the setup files.

BEGIN;

DO $halfvec_convert_precheck$
BEGIN
  IF pg_catalog.to_regclass('public.rag_chunk_halfvec') IS NULL
     OR pg_catalog.to_regclass('public.rag_halfvec_state') IS NULL
     OR pg_catalog.to_regclass('public.rag_chunk_halfvec_hnsw') IS NULL
     OR pg_catalog.to_regclass('public.rag_chunk_halfvec_tenant_idx') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_halfvec_enable(text)') IS NULL
     OR pg_catalog.to_regclass('public.idx_document_chunks_tenant_current_id') IS NULL THEN
    RAISE EXCEPTION '1050: needs the 1047 store (rag_chunk_halfvec, rag_halfvec_state, their indexes, rag_halfvec_enable) and idx_document_chunks_tenant_current_id (1022, 1033); apply them first'
      USING ERRCODE = '55000';
  END IF;
END
$halfvec_convert_precheck$;

ALTER TABLE public.rag_halfvec_state ADD COLUMN IF NOT EXISTS convert_cursor uuid;
ALTER TABLE public.rag_halfvec_state ADD COLUMN IF NOT EXISTS convert_started_at timestamptz;

-- rag_halfvec_enable: the 1047 body with the sweep reset. An enable of a converting or ready tenant still changes nothing.
CREATE OR REPLACE FUNCTION public.rag_halfvec_enable(p_tenant_key text)
RETURNS TABLE (status text, enabled_at timestamptz)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
#variable_conflict use_column
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  INSERT INTO public.rag_halfvec_state AS s (tenant_key, status, enabled_at, updated_at)
  VALUES (p_tenant_key, 'converting', pg_catalog.now(), pg_catalog.now())
  ON CONFLICT (tenant_key) DO UPDATE SET
    status = 'converting',
    enabled_at = pg_catalog.now(),
    converted_at = NULL,
    ready_at = NULL,
    convert_cursor = NULL,
    convert_started_at = NULL,
    updated_at = pg_catalog.now()
  WHERE s.status = 'disabled';
  RETURN QUERY SELECT s.status, s.enabled_at FROM public.rag_halfvec_state s WHERE s.tenant_key = p_tenant_key;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_halfvec_enable(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_halfvec_enable(text) TO service_role;

-- The float4 sweep. One call is one transaction; at the statement timeout it is rolled back whole (57014) and the stored cursor stays
-- where the last completed call left it.
CREATE OR REPLACE FUNCTION public.rag_halfvec_convert_batch(p_tenant_key text, p_after uuid, p_limit integer, p_apply boolean)
RETURNS TABLE (
  scanned integer,
  to_insert bigint,
  to_update bigint,
  unchanged bigint,
  next_after uuid,
  has_more boolean,
  sweep_done boolean
)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '120s'
AS $fn$
#variable_conflict use_column
DECLARE
  v_after uuid := COALESCE(p_after, '00000000-0000-0000-0000-000000000000'::uuid);
  v_status text;
  v_cursor uuid;
  v_ids uuid[];
  v_more boolean;
  v_last uuid;
  v_insert bigint;
  v_update bigint;
  v_unchanged bigint;
  v_done boolean := false;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 1000 THEN
    RAISE EXCEPTION 'invalid_limit: 1 to 1000' USING ERRCODE = '22023';
  END IF;
  IF p_apply IS NULL THEN
    RAISE EXCEPTION 'invalid_apply: true or false' USING ERRCODE = '22023';
  END IF;

  IF p_apply THEN
    SELECT s.status, s.convert_cursor INTO v_status, v_cursor
      FROM public.rag_halfvec_state s WHERE s.tenant_key = p_tenant_key FOR UPDATE;
    IF v_status IS NULL OR v_status NOT IN ('converting', 'ready') THEN
      RAISE EXCEPTION 'halfvec_not_enabled: run rag_halfvec_enable first' USING ERRCODE = '55000';
    END IF;
    IF v_cursor IS DISTINCT FROM p_after THEN
      RAISE EXCEPTION 'halfvec_cursor_mismatch: an applying batch starts at the stored cursor' USING ERRCODE = '55000';
    END IF;
  END IF;

  SELECT pg_catalog.array_agg(x.id ORDER BY x.id) INTO v_ids
    FROM (SELECT c.id
            FROM public.document_chunks c
           WHERE c.tenant_key = p_tenant_key AND c.embedding IS NOT NULL AND c.id > v_after
           ORDER BY c.id
           LIMIT p_limit + 1) x;
  v_ids := COALESCE(v_ids, ARRAY[]::uuid[]);
  v_more := pg_catalog.cardinality(v_ids) > p_limit;
  IF v_more THEN
    v_ids := v_ids[1:p_limit];
  END IF;
  v_last := v_ids[pg_catalog.cardinality(v_ids)];

  SELECT
    pg_catalog.count(*) FILTER (WHERE h.chunk_id IS NULL),
    pg_catalog.count(*) FILTER (WHERE h.chunk_id IS NOT NULL AND (
      h.embedding OPERATOR(public.<>) (c.embedding::public.halfvec(1536)) OR h.tenant_key IS DISTINCT FROM c.tenant_key)),
    pg_catalog.count(*) FILTER (WHERE h.chunk_id IS NOT NULL
      AND NOT (h.embedding OPERATOR(public.<>) (c.embedding::public.halfvec(1536)))
      AND h.tenant_key IS NOT DISTINCT FROM c.tenant_key)
    INTO v_insert, v_update, v_unchanged
    FROM public.document_chunks c
    LEFT JOIN public.rag_chunk_halfvec h ON h.chunk_id = c.id
   WHERE c.id = ANY (v_ids) AND c.tenant_key = p_tenant_key AND c.embedding IS NOT NULL;

  IF p_apply THEN
    INSERT INTO public.rag_chunk_halfvec AS h (chunk_id, tenant_key, embedding)
    SELECT c.id, c.tenant_key, c.embedding::public.halfvec(1536)
      FROM public.document_chunks c
     WHERE c.id = ANY (v_ids) AND c.tenant_key = p_tenant_key AND c.embedding IS NOT NULL
    ON CONFLICT (chunk_id) DO UPDATE SET embedding = EXCLUDED.embedding, tenant_key = EXCLUDED.tenant_key
    WHERE h.embedding OPERATOR(public.<>) EXCLUDED.embedding OR h.tenant_key IS DISTINCT FROM EXCLUDED.tenant_key;

    IF v_more THEN
      UPDATE public.rag_halfvec_state s
         SET convert_cursor = v_last,
             convert_started_at = COALESCE(s.convert_started_at, pg_catalog.now()),
             updated_at = pg_catalog.now()
       WHERE s.tenant_key = p_tenant_key;
    ELSE
      UPDATE public.rag_halfvec_state s
         SET convert_cursor = NULL,
             convert_started_at = COALESCE(s.convert_started_at, pg_catalog.now()),
             converted_at = pg_catalog.now(),
             updated_at = pg_catalog.now()
       WHERE s.tenant_key = p_tenant_key;
      v_done := true;
    END IF;
  END IF;

  RETURN QUERY SELECT pg_catalog.cardinality(v_ids), v_insert, v_update, v_unchanged, v_last, v_more, v_done;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_halfvec_convert_batch(text, uuid, integer, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_halfvec_convert_batch(text, uuid, integer, boolean) TO service_role;

-- The orphan sweep: keyset over rag_chunk_halfvec_tenant_idx (tenant_key, chunk_id).
CREATE OR REPLACE FUNCTION public.rag_halfvec_orphan_batch(p_tenant_key text, p_after uuid, p_limit integer, p_apply boolean)
RETURNS TABLE (scanned integer, orphans bigint, next_after uuid, has_more boolean)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '120s'
AS $fn$
#variable_conflict use_column
DECLARE
  v_after uuid := COALESCE(p_after, '00000000-0000-0000-0000-000000000000'::uuid);
  v_ids uuid[];
  v_orphans uuid[];
  v_more boolean;
  v_last uuid;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 1000 THEN
    RAISE EXCEPTION 'invalid_limit: 1 to 1000' USING ERRCODE = '22023';
  END IF;
  IF p_apply IS NULL THEN
    RAISE EXCEPTION 'invalid_apply: true or false' USING ERRCODE = '22023';
  END IF;

  SELECT pg_catalog.array_agg(x.chunk_id ORDER BY x.chunk_id) INTO v_ids
    FROM (SELECT h.chunk_id
            FROM public.rag_chunk_halfvec h
           WHERE h.tenant_key = p_tenant_key AND h.chunk_id > v_after
           ORDER BY h.chunk_id
           LIMIT p_limit + 1) x;
  v_ids := COALESCE(v_ids, ARRAY[]::uuid[]);
  v_more := pg_catalog.cardinality(v_ids) > p_limit;
  IF v_more THEN
    v_ids := v_ids[1:p_limit];
  END IF;
  v_last := v_ids[pg_catalog.cardinality(v_ids)];

  SELECT COALESCE(pg_catalog.array_agg(h.chunk_id), ARRAY[]::uuid[]) INTO v_orphans
    FROM public.rag_chunk_halfvec h
    LEFT JOIN public.document_chunks c ON c.id = h.chunk_id
   WHERE h.chunk_id = ANY (v_ids) AND h.tenant_key = p_tenant_key
     AND (c.id IS NULL OR c.embedding IS NULL OR c.tenant_key IS DISTINCT FROM p_tenant_key);

  IF p_apply AND pg_catalog.cardinality(v_orphans) > 0 THEN
    DELETE FROM public.rag_chunk_halfvec h WHERE h.chunk_id = ANY (v_orphans) AND h.tenant_key = p_tenant_key;
  END IF;

  RETURN QUERY SELECT pg_catalog.cardinality(v_ids), pg_catalog.cardinality(v_orphans)::bigint, v_last, v_more;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_halfvec_orphan_batch(text, uuid, integer, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_halfvec_orphan_batch(text, uuid, integer, boolean) TO service_role;

-- The check that guards ready. The sample is every copy row of the tenant up to 1,000, else about 1,000 rows chosen by
-- TABLESAMPLE BERNOULLI with the fixed seed 1050 (the same rows on the same table), each compared with the cast of its chunk.
CREATE OR REPLACE FUNCTION public.rag_halfvec_check(p_tenant_key text)
RETURNS TABLE (
  status text,
  float4_rows bigint,
  copy_rows bigint,
  missing bigint,
  orphans bigint,
  sample_size integer,
  mismatched_sample integer,
  index_valid boolean,
  index_bytes bigint,
  enabled_at timestamptz,
  converted_at timestamptz,
  convert_cursor uuid
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '120s'
AS $fn$
#variable_conflict use_column
DECLARE
  v_status text;
  v_float4 bigint;
  v_copy bigint;
  v_missing bigint;
  v_orphans bigint;
  v_sample integer;
  v_mismatch integer;
  v_valid boolean;
  v_bytes bigint;
  v_percent double precision;
  v_enabled timestamptz;
  v_converted timestamptz;
  v_cursor uuid;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  SELECT s.status, s.enabled_at, s.converted_at, s.convert_cursor INTO v_status, v_enabled, v_converted, v_cursor
    FROM public.rag_halfvec_state s WHERE s.tenant_key = p_tenant_key;
  v_status := COALESCE(v_status, 'absent');

  SELECT pg_catalog.count(*) INTO v_float4
    FROM public.document_chunks c WHERE c.tenant_key = p_tenant_key AND c.embedding IS NOT NULL;
  SELECT pg_catalog.count(*) INTO v_copy
    FROM public.rag_chunk_halfvec h WHERE h.tenant_key = p_tenant_key;
  SELECT pg_catalog.count(*) INTO v_missing
    FROM public.document_chunks c
   WHERE c.tenant_key = p_tenant_key AND c.embedding IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.rag_chunk_halfvec h WHERE h.chunk_id = c.id AND h.tenant_key = p_tenant_key);
  SELECT pg_catalog.count(*) INTO v_orphans
    FROM public.rag_chunk_halfvec h
    LEFT JOIN public.document_chunks c ON c.id = h.chunk_id
   WHERE h.tenant_key = p_tenant_key
     AND (c.id IS NULL OR c.embedding IS NULL OR c.tenant_key IS DISTINCT FROM p_tenant_key);

  IF v_copy <= 1000 THEN
    SELECT pg_catalog.count(*)::integer,
           (pg_catalog.count(*) FILTER (WHERE h.embedding OPERATOR(public.<>) (c.embedding::public.halfvec(1536))))::integer
      INTO v_sample, v_mismatch
      FROM public.rag_chunk_halfvec h
      JOIN public.document_chunks c ON c.id = h.chunk_id
     WHERE h.tenant_key = p_tenant_key AND c.tenant_key = p_tenant_key AND c.embedding IS NOT NULL;
  ELSE
    v_percent := LEAST(100.0, 100000.0 / v_copy);
    SELECT pg_catalog.count(*)::integer,
           (pg_catalog.count(*) FILTER (WHERE x.embedding OPERATOR(public.<>) (c.embedding::public.halfvec(1536))))::integer
      INTO v_sample, v_mismatch
      FROM (SELECT h.chunk_id, h.embedding
              FROM public.rag_chunk_halfvec h TABLESAMPLE BERNOULLI (v_percent) REPEATABLE (1050)
             WHERE h.tenant_key = p_tenant_key
             LIMIT 1000) x
      JOIN public.document_chunks c ON c.id = x.chunk_id
     WHERE c.tenant_key = p_tenant_key AND c.embedding IS NOT NULL;
  END IF;

  SELECT COALESCE(pg_catalog.bool_and(i.indisvalid AND i.indisready), false) INTO v_valid
    FROM pg_catalog.pg_index i
   WHERE i.indexrelid = pg_catalog.to_regclass('public.rag_chunk_halfvec_hnsw');
  v_bytes := COALESCE(pg_catalog.pg_relation_size(pg_catalog.to_regclass('public.rag_chunk_halfvec_hnsw')), 0);

  RETURN QUERY SELECT v_status, v_float4, v_copy, v_missing, v_orphans, v_sample, v_mismatch, v_valid, v_bytes, v_enabled, v_converted, v_cursor;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_halfvec_check(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_halfvec_check(text) TO service_role;

-- The only way to ready.
CREATE OR REPLACE FUNCTION public.rag_halfvec_mark_ready(p_tenant_key text)
RETURNS TABLE (status text, ready_at timestamptz)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '120s'
AS $fn$
#variable_conflict use_column
DECLARE
  v_status text;
  v_enabled timestamptz;
  v_converted timestamptz;
  v_check record;
  v_at timestamptz;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  SELECT s.status, s.enabled_at, s.converted_at INTO v_status, v_enabled, v_converted
    FROM public.rag_halfvec_state s WHERE s.tenant_key = p_tenant_key FOR UPDATE;
  IF v_status IS NULL OR v_status <> 'converting' THEN
    RAISE EXCEPTION 'halfvec_not_converted: state is %, not converting', COALESCE(v_status, 'absent') USING ERRCODE = '55000';
  END IF;
  IF v_converted IS NULL OR v_converted < v_enabled THEN
    RAISE EXCEPTION 'halfvec_not_converted: no complete sweep since the last enable' USING ERRCODE = '55000';
  END IF;
  SELECT * INTO v_check FROM public.rag_halfvec_check(p_tenant_key);
  IF v_check.missing <> 0 THEN
    RAISE EXCEPTION 'halfvec_not_converted: % missing copy rows', v_check.missing USING ERRCODE = '55000';
  END IF;
  IF v_check.orphans <> 0 THEN
    RAISE EXCEPTION 'halfvec_not_converted: % orphan copy rows', v_check.orphans USING ERRCODE = '55000';
  END IF;
  IF v_check.mismatched_sample <> 0 THEN
    RAISE EXCEPTION 'halfvec_not_converted: % sampled copy rows differ from the cast', v_check.mismatched_sample USING ERRCODE = '55000';
  END IF;
  IF NOT v_check.index_valid THEN
    RAISE EXCEPTION 'halfvec_not_converted: the copy index is not valid' USING ERRCODE = '55000';
  END IF;
  UPDATE public.rag_halfvec_state s
     SET status = 'ready', ready_at = pg_catalog.now(), updated_at = pg_catalog.now()
   WHERE s.tenant_key = p_tenant_key
  RETURNING s.ready_at INTO v_at;
  RETURN QUERY SELECT 'ready'::text, v_at;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_halfvec_mark_ready(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_halfvec_mark_ready(text) TO service_role;

-- The reclaim lever of a disabled tenant: one bounded delete per call.
CREATE OR REPLACE FUNCTION public.rag_halfvec_clear_batch(p_tenant_key text, p_limit integer, p_apply boolean)
RETURNS TABLE (total bigint, batch_rows integer, has_more boolean)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '120s'
AS $fn$
#variable_conflict use_column
DECLARE
  v_status text;
  v_total bigint;
  v_ids uuid[];
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 1000 THEN
    RAISE EXCEPTION 'invalid_limit: 1 to 1000' USING ERRCODE = '22023';
  END IF;
  IF p_apply IS NULL THEN
    RAISE EXCEPTION 'invalid_apply: true or false' USING ERRCODE = '22023';
  END IF;
  SELECT s.status INTO v_status FROM public.rag_halfvec_state s WHERE s.tenant_key = p_tenant_key FOR UPDATE;
  IF v_status IN ('converting', 'ready') THEN
    RAISE EXCEPTION 'halfvec_enabled: disable the tenant before clearing its copy' USING ERRCODE = '55000';
  END IF;

  SELECT pg_catalog.count(*) INTO v_total FROM public.rag_chunk_halfvec h WHERE h.tenant_key = p_tenant_key;
  SELECT COALESCE(pg_catalog.array_agg(x.chunk_id), ARRAY[]::uuid[]) INTO v_ids
    FROM (SELECT h.chunk_id FROM public.rag_chunk_halfvec h
           WHERE h.tenant_key = p_tenant_key ORDER BY h.chunk_id LIMIT p_limit) x;
  IF p_apply AND pg_catalog.cardinality(v_ids) > 0 THEN
    DELETE FROM public.rag_chunk_halfvec h WHERE h.chunk_id = ANY (v_ids) AND h.tenant_key = p_tenant_key;
  END IF;
  RETURN QUERY SELECT v_total, pg_catalog.cardinality(v_ids), v_total > pg_catalog.cardinality(v_ids);
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_halfvec_clear_batch(text, integer, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_halfvec_clear_batch(text, integer, boolean) TO service_role;

-- The removal report (step S12-5 of 12-GATES.md): what the owner needs to decide whether the float4 HNSW index may be dropped.
CREATE OR REPLACE FUNCTION public.rag_halfvec_removal_report()
RETURNS TABLE (kind text, tenant_key text, rows bigint, bytes bigint, ok boolean, detail text)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '120s'
AS $fn$
#variable_conflict use_column
DECLARE
  v_float4 regclass := pg_catalog.to_regclass('public.idx_document_chunks_embedding');
  v_copy regclass := pg_catalog.to_regclass('public.rag_chunk_halfvec_hnsw');
BEGIN
  RETURN QUERY
    SELECT 'float4_index'::text, NULL::text, NULL::bigint,
           CASE WHEN v_float4 IS NULL THEN NULL ELSE pg_catalog.pg_relation_size(v_float4) END,
           COALESCE((SELECT i.indisvalid AND i.indisready FROM pg_catalog.pg_index i WHERE i.indexrelid = v_float4), false),
           CASE WHEN v_float4 IS NULL THEN NULL ELSE pg_catalog.pg_get_indexdef(v_float4) END;
  RETURN QUERY
    SELECT 'copy_index'::text, NULL::text,
           (SELECT pg_catalog.count(*) FROM public.rag_chunk_halfvec),
           CASE WHEN v_copy IS NULL THEN NULL ELSE pg_catalog.pg_relation_size(v_copy) END,
           COALESCE((SELECT i.indisvalid AND i.indisready FROM pg_catalog.pg_index i WHERE i.indexrelid = v_copy), false),
           CASE WHEN v_copy IS NULL THEN NULL ELSE pg_catalog.pg_get_indexdef(v_copy) END;
  RETURN QUERY
    SELECT 'tenant'::text, t.tenant_key, t.n, NULL::bigint, COALESCE(s.status = 'ready', false), COALESCE(s.status, 'absent')
      FROM (SELECT c.tenant_key, pg_catalog.count(*) AS n
              FROM public.document_chunks c
             WHERE c.embedding IS NOT NULL AND c.tenant_key IS NOT NULL
             GROUP BY c.tenant_key) t
      LEFT JOIN public.rag_halfvec_state s ON s.tenant_key = t.tenant_key
     ORDER BY t.tenant_key;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_halfvec_removal_report() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_halfvec_removal_report() TO service_role;

COMMIT;
