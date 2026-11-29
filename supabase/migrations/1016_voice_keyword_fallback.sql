-- 1016: legacy voice keyword fallback in one statement (quick 261128-woi, F2 and F3 of .planning/debug/voice-search-latency-dub1.md).
-- rag_voice_keyword_candidates runs the image, phrase and keyword reads of src/lib/rag/voice/keyword-fallback.ts in one round trip:
--   * tenant: the chunk's indexed tenant_key (idx_document_chunks_tenant_key) plus the same document predicate the old document-id
--     lookup applied (current, ready, the caller's access groups). 's:default' (single-tenant) keeps the old unfiltered read.
--   * chunks: current and ready (D-08) and, with access keys, overlapping access_groups (D-11), as before.
--   * access (Phase 4.3 FILTERED contract, as 0933): p_access_keys and p_access_all. No keys while public.rag_access_enforced() is true
--     raises access_scope_required (42501); an empty key array or one holding NULL raises access_keys_empty (22023). Rows are restricted
--     only with keys and p_access_all not true, so admin_all (['all'], true) and off (no keys) read what the old table reads returned.
--   * each read keeps its old cap and predicate; rows come back ordered by chunk id.
--   * p_timeout_ms: the stage timeout. A per-row guard raises 57014 once it has passed, so the database stops scanning when the stage
--     gives up (PostgREST does not cancel a statement when the client goes away).
-- Trigram expression indexes on metadata->>'name' and metadata->>'image_context' let every ILIKE pattern use an index. They add a small
-- cost to each chunk insert and metadata update. On a large live table build them with the CONCURRENTLY statements in the apply note of
-- the quick task instead of this file's plain CREATE INDEX (which locks writes to document_chunks while it builds).
-- Security: both functions SECURITY INVOKER with an empty search_path, revoked from PUBLIC, anon and authenticated, granted to
-- service_role. The dynamic SQL interpolates only fixed fragments; every value is a bound parameter.
-- Common file (both deployment modes). Idempotent; not folded into the setup files; redefines nothing from an earlier migration.

BEGIN;

-- An earlier draft of this file had no p_access_all; drop that overload so exactly one exists.
DROP FUNCTION IF EXISTS public.rag_voice_keyword_candidates(text, text[], text[], integer, text, integer, text[], text[], integer, integer);

DO $voice_keyword_precheck$
BEGIN
  IF pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_access_enforced()') IS NULL
     OR pg_catalog.to_regclass('public.idx_document_chunks_tenant_key') IS NULL THEN
    RAISE EXCEPTION '1016: apply migrations 0407, 0425 and 0922 first' USING ERRCODE = '55000';
  END IF;
END
$voice_keyword_precheck$;

-- Both setup files create pg_trgm; a project set up by hand may lack it.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

DO $voice_keyword_trgm$
DECLARE
  v_schema text;
BEGIN
  SELECT n.nspname INTO v_schema
  FROM pg_catalog.pg_opclass oc
  JOIN pg_catalog.pg_am am ON am.oid = oc.opcmethod AND am.amname = 'gin'
  JOIN pg_catalog.pg_namespace n ON n.oid = oc.opcnamespace
  WHERE oc.opcname = 'gin_trgm_ops'
  LIMIT 1;
  IF v_schema IS NULL THEN
    RAISE EXCEPTION '1016: pg_trgm gin_trgm_ops operator class not found' USING ERRCODE = '55000';
  END IF;
  EXECUTE pg_catalog.format(
    'CREATE INDEX IF NOT EXISTS idx_document_chunks_meta_name_trgm ON public.document_chunks USING gin ((metadata ->> %L) %I.gin_trgm_ops)',
    'name', v_schema);
  EXECUTE pg_catalog.format(
    'CREATE INDEX IF NOT EXISTS idx_document_chunks_meta_image_context_trgm ON public.document_chunks USING gin ((metadata ->> %L) %I.gin_trgm_ops)',
    'image_context', v_schema);
END
$voice_keyword_trgm$;

-- p_row is unused: passing c.id makes the guard a scan-level filter on document_chunks, evaluated (cheapest first) on every row the
-- scan reads, so a scan that finds no match still stops at the deadline.
CREATE OR REPLACE FUNCTION public.rag_voice_keyword_deadline(p_deadline timestamptz, p_row uuid DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
COST 1
SECURITY INVOKER
SET search_path = ''
AS $fn$
BEGIN
  IF p_deadline IS NOT NULL AND pg_catalog.clock_timestamp() > p_deadline THEN
    RAISE EXCEPTION 'voice keyword fallback deadline passed' USING ERRCODE = '57014';
  END IF;
  RETURN true;
END
$fn$;

CREATE OR REPLACE FUNCTION public.rag_voice_keyword_candidates(
  p_tenant_key text,
  p_access_keys text[] DEFAULT NULL,
  p_image_patterns text[] DEFAULT NULL,
  p_image_limit integer DEFAULT 20,
  p_phrase_pattern text DEFAULT NULL,
  p_phrase_limit integer DEFAULT 100,
  p_keyword_patterns text[] DEFAULT NULL,
  p_content_patterns text[] DEFAULT NULL,
  p_keyword_limit integer DEFAULT 50,
  p_timeout_ms integer DEFAULT NULL,
  p_access_all boolean DEFAULT false
)
RETURNS TABLE (query_kind text, id uuid, document_id uuid, content text, metadata jsonb)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_deadline timestamptz;
  v_base text;
  v_select text := 'SELECT %L::text, c.id, c.document_id, c.content, c.metadata ';
  v_restrict boolean;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_access_keys IS NULL AND public.rag_access_enforced() THEN
    RAISE EXCEPTION 'access_scope_required' USING ERRCODE = '42501';
  END IF;
  IF p_access_keys IS NOT NULL AND (pg_catalog.cardinality(p_access_keys) = 0 OR pg_catalog.array_position(p_access_keys, NULL::text) IS NOT NULL) THEN
    RAISE EXCEPTION 'access_keys_empty' USING ERRCODE = '22023';
  END IF;
  v_restrict := p_access_keys IS NOT NULL AND NOT COALESCE(p_access_all, false);
  IF p_timeout_ms IS NOT NULL THEN
    v_deadline := pg_catalog.clock_timestamp() + pg_catalog.make_interval(secs => GREATEST(p_timeout_ms, 0) / 1000.0);
  END IF;

  IF p_tenant_key = 's:default' THEN
    v_base := 'FROM public.document_chunks c WHERE c.is_current = true AND c.status = ''ready''';
  ELSE
    v_base := 'FROM public.document_chunks c JOIN public.documents d ON d.id = c.document_id'
      || ' WHERE c.tenant_key = $1 AND d.tenant_key = $1 AND d.is_current = true AND d.status = ''ready'''
      || ' AND c.is_current = true AND c.status = ''ready''';
    IF v_restrict THEN
      v_base := v_base || ' AND d.access_groups && $2';
    END IF;
  END IF;
  IF v_restrict THEN
    v_base := v_base || ' AND c.access_groups && $2';
  END IF;
  IF v_deadline IS NOT NULL THEN
    v_base := v_base || ' AND public.rag_voice_keyword_deadline($3, c.id)';
  END IF;

  IF p_image_patterns IS NOT NULL AND pg_catalog.cardinality(p_image_patterns) > 0 THEN
    PERFORM public.rag_voice_keyword_deadline(v_deadline);
    RETURN QUERY EXECUTE pg_catalog.format(v_select, 'image') || v_base
      || ' AND (c.metadata ->> ''image_url'') IS NOT NULL'
      || ' AND ((c.metadata ->> ''image_context'') ILIKE ANY ($4) OR (c.metadata ->> ''name'') ILIKE ANY ($4))'
      || ' ORDER BY c.id LIMIT $5'
      USING p_tenant_key, p_access_keys, v_deadline, p_image_patterns, LEAST(GREATEST(COALESCE(p_image_limit, 20), 1), 200);
  END IF;

  IF p_phrase_pattern IS NOT NULL THEN
    PERFORM public.rag_voice_keyword_deadline(v_deadline);
    RETURN QUERY EXECUTE pg_catalog.format(v_select, 'phrase') || v_base
      || ' AND ((c.metadata ->> ''name'') ILIKE $4 OR (c.metadata ->> ''image_context'') ILIKE $4)'
      || ' ORDER BY c.id LIMIT $5'
      USING p_tenant_key, p_access_keys, v_deadline, p_phrase_pattern, LEAST(GREATEST(COALESCE(p_phrase_limit, 100), 1), 200);
  END IF;

  IF p_keyword_patterns IS NOT NULL AND pg_catalog.cardinality(p_keyword_patterns) > 0 THEN
    PERFORM public.rag_voice_keyword_deadline(v_deadline);
    RETURN QUERY EXECUTE pg_catalog.format(v_select, 'keyword') || v_base
      || ' AND ((c.metadata ->> ''image_context'') ILIKE ANY ($4) OR (c.metadata ->> ''name'') ILIKE ANY ($4)'
      || CASE WHEN p_content_patterns IS NOT NULL AND pg_catalog.cardinality(p_content_patterns) > 0
           THEN ' OR c.content ILIKE ANY ($6)' ELSE '' END
      || ') ORDER BY c.id LIMIT $5'
      USING p_tenant_key, p_access_keys, v_deadline, p_keyword_patterns, LEAST(GREATEST(COALESCE(p_keyword_limit, 50), 1), 200),
        p_content_patterns;
  END IF;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_voice_keyword_deadline(timestamptz, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_voice_keyword_candidates(text, text[], text[], integer, text, integer, text[], text[], integer, integer, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_voice_keyword_deadline(timestamptz, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_voice_keyword_candidates(text, text[], text[], integer, text, integer, text[], text[], integer, integer, boolean)
  TO service_role;

COMMIT;
