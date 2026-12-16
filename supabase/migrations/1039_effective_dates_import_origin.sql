-- 1039: import origin for effective dates (plan 09-17, CAP-04; migration role 3 of 09-PLAN-INDEX.md).
-- The check documents_effective_dates_origin_values (0801) gains a third value, import, for validity dates supplied by a backfill
-- manifest or an upload. rag_set_document_effective_dates and rag_propose_document_effective_dates are rebuilt on their 0807 bodies:
--   rag_set_document_effective_dates   service path (p_actor NULL) accepts origin extracted or import (any other origin raises
--                                      invalid_origin; import with a non-NULL confidence raises invalid_confidence; import stores a NULL
--                                      confidence). Precedence, decided under the row lock whatever the order of arrival: admin-set dates
--                                      stay (kept_admin for every service-path origin, as in 0807); an extracted write on imported dates
--                                      returns the new outcome kept_import and changes nothing; an import replaces extracted dates or an
--                                      earlier import. The admin path is unchanged (origin import with an actor raises invalid_origin), so
--                                      an admin write replaces an import. Messages, signature and return shape unchanged.
--   rag_propose_document_effective_dates  returns kept_import and writes nothing when the stored origin is import.
-- Nothing writes origin import until plan 09-18 adds the writer behind RAG_IMPORT_VALIDITY, so with this file applied behaviour equals
-- today. No table, column, index or trigger; no row written.
-- Security: the setter stays SECURITY DEFINER (it writes rag_admin_audit on the admin path), the proposer stays SECURITY INVOKER; both keep
-- SET search_path TO '' and every name schema-qualified; REVOKE from PUBLIC, anon, authenticated and GRANT to service_role on the exact
-- signatures as in 0807; the existing 0410 entry holds by signature. The setter's definition carries SET statement_timeout = '60s' itself,
-- because CREATE OR REPLACE drops what 1031's ALTER FUNCTION set.
-- The check is widened by one ALTER TABLE (drop and re-add under the same name) only when its definition does not already name import, so
-- documents is validated under a short exclusive lock on the first apply only.
-- Both deployment modes (one common file), not folded into the setup files, idempotent.
-- Re-run rule: after re-running 0807, re-run this file (0807 restores the two-origin bodies and drops the timeout). Re-running 0801 keeps the
-- widened check (0801 adds the check only when no check of that name exists). Re-running 1031 after this file sets the same value again.

BEGIN;

DO $effective_dates_import_origin_precheck$
BEGIN
  IF pg_catalog.to_regclass('public.documents') IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_constraint
       WHERE conrelid = pg_catalog.to_regclass('public.documents') AND conname = 'documents_effective_dates_origin_values'
     )
     OR pg_catalog.to_regprocedure('public.rag_set_document_effective_dates(uuid,text,date,date,text,real,uuid)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_propose_document_effective_dates(uuid,text,date,date,real,text,text)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_upload_approval_keys(uuid)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_cache_invalidate(text,uuid[])') IS NULL THEN
    RAISE EXCEPTION '1039: apply 0801 and 0807 first' USING ERRCODE = '55000';
  END IF;
END
$effective_dates_import_origin_precheck$;

DO $effective_dates_import_origin_check$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.documents'::regclass AND conname = 'documents_effective_dates_origin_values'
      AND pg_catalog.pg_get_constraintdef(oid) LIKE '%''import''%'
  ) THEN
    ALTER TABLE public.documents
      DROP CONSTRAINT documents_effective_dates_origin_values,
      ADD CONSTRAINT documents_effective_dates_origin_values
        CHECK (effective_dates_origin IS NULL OR effective_dates_origin IN ('extracted', 'admin', 'import'));
  END IF;
END
$effective_dates_import_origin_check$;

CREATE OR REPLACE FUNCTION public.rag_set_document_effective_dates(
  p_document_id uuid,
  p_tenant_key text,
  p_from date,
  p_to date,
  p_origin text,
  p_confidence real DEFAULT NULL,
  p_actor uuid DEFAULT NULL
)
 RETURNS TABLE(
   outcome text,
   document_id uuid,
   effective_from date,
   effective_to date,
   effective_dates_origin text,
   effective_dates_confidence real,
   chunks_updated integer
 )
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout = '60s'
AS $function$
#variable_conflict use_column
DECLARE
  doc public.documents%ROWTYPE;
  updated integer;
BEGIN
  IF p_document_id IS NULL OR p_tenant_key IS NULL THEN
    RAISE EXCEPTION 'invalid_argument';
  END IF;
  IF p_from IS NOT NULL AND p_to IS NOT NULL AND p_from > p_to THEN
    RAISE EXCEPTION 'invalid_window';
  END IF;
  IF p_confidence IS NOT NULL AND (p_confidence < 0 OR p_confidence > 1 OR p_confidence <> p_confidence) THEN
    RAISE EXCEPTION 'invalid_confidence';
  END IF;

  IF p_actor IS NOT NULL THEN
    IF p_origin IS DISTINCT FROM 'admin' THEN
      RAISE EXCEPTION 'invalid_origin';
    END IF;
    IF NOT (p_tenant_key = ANY (public.rag_upload_approval_keys(p_actor))) THEN
      RAISE EXCEPTION 'not_found';
    END IF;
  ELSE
    IF p_origin IS NULL OR p_origin NOT IN ('extracted', 'import') THEN
      RAISE EXCEPTION 'invalid_origin';
    END IF;
    IF p_origin = 'import' AND p_confidence IS NOT NULL THEN
      RAISE EXCEPTION 'invalid_confidence';
    END IF;
    PERFORM public.rag_assert_tenant_key(p_tenant_key);
  END IF;

  SELECT * INTO doc FROM public.documents d
  WHERE d.id = p_document_id AND d.tenant_key = p_tenant_key AND d.status IS DISTINCT FROM 'deleted'
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_found';
  END IF;

  IF p_actor IS NULL AND doc.effective_dates_origin = 'admin' THEN
    RETURN QUERY SELECT 'kept_admin'::text, doc.id, doc.effective_from, doc.effective_to, doc.effective_dates_origin,
                        doc.effective_dates_confidence, 0;
    RETURN;
  END IF;
  IF p_actor IS NULL AND p_origin = 'extracted' AND doc.effective_dates_origin = 'import' THEN
    RETURN QUERY SELECT 'kept_import'::text, doc.id, doc.effective_from, doc.effective_to, doc.effective_dates_origin,
                        doc.effective_dates_confidence, 0;
    RETURN;
  END IF;

  UPDATE public.documents d
  SET effective_from = p_from,
      effective_to = p_to,
      effective_dates_origin = p_origin,
      effective_dates_confidence = CASE WHEN p_actor IS NOT NULL OR p_origin = 'import' THEN NULL ELSE p_confidence END,
      metadata = COALESCE(d.metadata, '{}'::jsonb) - 'effective_date_proposal'
  WHERE d.id = doc.id;

  UPDATE public.document_chunks c
  SET effective_from = p_from, effective_to = p_to
  WHERE c.document_id = doc.id;
  GET DIAGNOSTICS updated = ROW_COUNT;

  PERFORM public.rag_cache_invalidate(doc.tenant_key, ARRAY[doc.id]);

  IF p_actor IS NOT NULL THEN
    INSERT INTO public.rag_admin_audit (action, document_id, lineage_id, tenant_key, version, actor, rule_ids)
    VALUES ('set_effective_dates', doc.id, doc.lineage_id, doc.tenant_key, doc.version, p_actor, '{}'::text[]);
  END IF;

  RETURN QUERY SELECT 'set'::text, doc.id, p_from, p_to, p_origin,
                      CASE WHEN p_actor IS NOT NULL OR p_origin = 'import' THEN NULL::real ELSE p_confidence END, updated;
END
$function$;

CREATE OR REPLACE FUNCTION public.rag_propose_document_effective_dates(
  p_document_id uuid,
  p_tenant_key text,
  p_from date,
  p_to date,
  p_confidence real,
  p_evidence_quote text,
  p_status text
)
 RETURNS TABLE(outcome text, document_id uuid)
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
DECLARE
  doc public.documents%ROWTYPE;
BEGIN
  IF p_document_id IS NULL OR p_tenant_key IS NULL THEN
    RAISE EXCEPTION 'invalid_argument';
  END IF;
  IF p_from IS NULL AND p_to IS NULL THEN
    RAISE EXCEPTION 'invalid_window';
  END IF;
  IF p_from IS NOT NULL AND p_to IS NOT NULL AND p_from > p_to THEN
    RAISE EXCEPTION 'invalid_window';
  END IF;
  IF p_confidence IS NULL OR p_confidence < 0 OR p_confidence > 1 OR p_confidence <> p_confidence THEN
    RAISE EXCEPTION 'invalid_confidence';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('awaiting_confirmation', 'low_confidence') THEN
    RAISE EXCEPTION 'invalid_status';
  END IF;
  IF p_evidence_quote IS NOT NULL AND pg_catalog.length(p_evidence_quote) > 2000 THEN
    RAISE EXCEPTION 'invalid_evidence';
  END IF;
  PERFORM public.rag_assert_tenant_key(p_tenant_key);

  SELECT * INTO doc FROM public.documents d
  WHERE d.id = p_document_id AND d.tenant_key = p_tenant_key AND d.status IS DISTINCT FROM 'deleted'
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_found';
  END IF;
  IF doc.effective_dates_origin = 'admin' THEN
    RETURN QUERY SELECT 'kept_admin'::text, doc.id;
    RETURN;
  END IF;
  IF doc.effective_dates_origin = 'import' THEN
    RETURN QUERY SELECT 'kept_import'::text, doc.id;
    RETURN;
  END IF;

  UPDATE public.documents d
  SET metadata = COALESCE(d.metadata, '{}'::jsonb) || pg_catalog.jsonb_build_object(
    'effective_date_proposal',
    pg_catalog.jsonb_build_object(
      'from', p_from,
      'to', p_to,
      'confidence', p_confidence,
      'evidence_quote', p_evidence_quote,
      'status', p_status,
      'proposed_at', pg_catalog.now()
    )
  )
  WHERE d.id = doc.id;

  RETURN QUERY SELECT 'stored'::text, doc.id;
END
$function$;

REVOKE ALL ON FUNCTION public.rag_set_document_effective_dates(uuid, text, date, date, text, real, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_set_document_effective_dates(uuid, text, date, date, text, real, uuid) TO service_role;
REVOKE ALL ON FUNCTION public.rag_propose_document_effective_dates(uuid, text, date, date, real, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_propose_document_effective_dates(uuid, text, date, date, real, text, text) TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
