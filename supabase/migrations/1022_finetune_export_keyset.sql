-- 1022: rag_finetune_export_vectors (0653, VOLATILE since 1020) pages through one tenant's current, ready chunks in chunk id order after a
-- keyset cursor. Its cursor test was `(p_after IS NULL OR c.id > p_after)`. PL/pgSQL switches to a generic plan after a few calls in one
-- session (PostgREST keeps sessions pooled), and in a generic plan that OR cannot bound an index scan: every page then walked the chunk
-- primary key from the first id and filtered tenant, version and status row by row, so page N read about N pages of rows plus every
-- non-qualifying row before them (plan 08.1-15: 1.5 s to 74 s per page on Micro compute, then the 125 s gateway timeout).
-- This file:
--   * replaces the cursor test with `c.id > v_after`, where v_after is p_after or the nil uuid (gen_random_uuid never returns it), so
--     the query has no NULL branch and the cursor is an index bound in custom and generic plans alike;
--   * adds idx_document_chunks_tenant_current_id, a partial btree over (tenant_key, id) for current, ready chunks, so a page reads the
--     tenant's qualifying chunks in id order from the cursor and stops after p_limit; chunk_embeddings is reached by its primary key
--     (chunk_id, profile_id) and documents by theirs.
-- The signature, result columns, refusals, consent check, VOLATILE (1020), SECURITY DEFINER, empty search_path and service_role-only grants
-- are unchanged. Rows come back as before (same predicate, same order).
-- Index build: plain CREATE INDEX holds a write lock on document_chunks while it builds (about a second for some 30k rows). On a large
-- live table build it first with the CONCURRENTLY statement below, outside a transaction; this file then finds it and skips the build:
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_document_chunks_tenant_current_id ON public.document_chunks (tenant_key, id)
--     WHERE is_current AND status = 'ready' AND id IS NOT NULL;
-- The index predicate also states `id IS NOT NULL`: the export's strict `c.id > v_after` implies it, a retrieval query that puts no
-- condition on id does not, so the search functions keep their plans (and the order of equal-score rows) and only the export uses it.
-- Re-running 0653 or a setup file (both fold 0653) puts back the 0653 body (and STABLE); re-run this file after it (1020 is then not
-- needed: this body is VOLATILE). Common file (both deployment modes). Idempotent; not folded into the setup files.

BEGIN;

DO $finetune_export_keyset_precheck$
BEGIN
  IF pg_catalog.to_regprocedure('public.rag_finetune_export_vectors(text, text, text, uuid, integer)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_finetune_consent_for_export(text[], text)') IS NULL THEN
    RAISE EXCEPTION '1022: apply migrations 0651 and 0653 first' USING ERRCODE = '55000';
  END IF;
END
$finetune_export_keyset_precheck$;

CREATE INDEX IF NOT EXISTS idx_document_chunks_tenant_current_id ON public.document_chunks (tenant_key, id)
  WHERE is_current AND status = 'ready' AND id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.rag_finetune_export_vectors(
  p_tenant_key text,
  p_purpose text,
  p_profile_id text,
  p_after uuid,
  p_limit integer
)
RETURNS TABLE (chunk_id uuid, embedding real[], embedding_model text, dims integer)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $fn$
#variable_conflict use_column
DECLARE
  v_profile public.embedding_profiles%ROWTYPE;
  v_after uuid := COALESCE(p_after, '00000000-0000-0000-0000-000000000000'::uuid);
BEGIN
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 1000 THEN
    RAISE EXCEPTION 'export_refused: invalid_limit (1 to 1000)' USING ERRCODE = '22023';
  END IF;

  BEGIN
    PERFORM public.rag_finetune_consent_for_export(ARRAY[p_tenant_key], p_purpose);
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE EXCEPTION 'export_refused: consent of % does not cover %', p_tenant_key, p_purpose USING ERRCODE = '42501';
  END;

  SELECT * INTO v_profile FROM public.embedding_profiles AS p WHERE p.id = p_profile_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'export_refused: unknown_profile' USING ERRCODE = 'P0002';
  END IF;
  IF v_profile.model = 'unbound' THEN
    RAISE EXCEPTION 'export_refused: unbound (profile % has no model bound)', v_profile.id USING ERRCODE = '55000';
  END IF;

  IF v_profile.storage = 'legacy_column' THEN
    RETURN QUERY
      SELECT c.id, (c.embedding)::real[], v_profile.model, v_profile.dims
      FROM public.document_chunks AS c
      JOIN public.documents AS d ON d.id = c.document_id
      WHERE c.tenant_key = p_tenant_key AND c.is_current AND c.status = 'ready' AND c.embedding IS NOT NULL
        AND d.tenant_key = p_tenant_key AND d.is_current AND d.status = 'ready'
        AND c.id > v_after
      ORDER BY c.id
      LIMIT p_limit;
  ELSE
    RETURN QUERY
      SELECT c.id, ((e.embedding)::public.vector)::real[], e.embedding_model, e.dims
      FROM public.chunk_embeddings AS e
      JOIN public.document_chunks AS c ON c.id = e.chunk_id
      JOIN public.documents AS d ON d.id = c.document_id
      WHERE e.profile_id = v_profile.id AND e.tenant_key = p_tenant_key
        AND c.tenant_key = p_tenant_key AND c.is_current AND c.status = 'ready'
        AND d.tenant_key = p_tenant_key AND d.is_current AND d.status = 'ready'
        AND c.id > v_after
      ORDER BY c.id
      LIMIT p_limit;
  END IF;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_finetune_export_vectors(text, text, text, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_finetune_export_vectors(text, text, text, uuid, integer) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
