-- 1021: Phase 5.4 semantic injection verdict store (SEC-17, D-21, D-23, R-17).
-- rag_injection_verdicts holds one verdict per (tenant_key, text_sha256, detector, detector_version): the SHA-256 hex of the UTF-8 item
--   text the application screened (chunk content, plus a line break and the image caption when metadata.image_context is set), a label
--   and the target kinds. Ids, hashes, labels and versions only: no column can hold chunk text, and no document, chunk or lineage id is
--   kept, so a chunk write never happens here and no vector-sync outbox event is produced (R-17: not a column on document_chunks).
-- RLS is on with no policy; only service_role reaches the table. Every function takes the tenant only from p_tenant_key, checked first by
--   rag_assert_tenant_key (a key of the other deployment mode is rejected), is SECURITY INVOKER with an empty search_path and is
--   service_role only. Access groups need nothing new: a verdict is read only for a chunk the caller was already allowed to retrieve.
-- Number: 1020 is taken (1020_finetune_export_volatile) and 1019 is reserved; 1021 was free on every remote branch at execution.
-- Idempotent; not folded into the setup files. Nothing writes here while RAG_INJECTION_SEMANTIC is off.

BEGIN;

DO $injection_verdicts_precheck$
BEGIN
  IF pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_purge_foreign_stores(text,uuid,uuid[])') IS NULL THEN
    RAISE EXCEPTION '1021: apply the setup file and 0747 first' USING ERRCODE = '55000';
  END IF;
END
$injection_verdicts_precheck$;

CREATE TABLE IF NOT EXISTS public.rag_injection_verdicts (
  tenant_key text NOT NULL,
  text_sha256 text NOT NULL,
  detector text NOT NULL,
  detector_version text NOT NULL,
  label text NOT NULL,
  targets text[] NOT NULL DEFAULT '{}'::text[],
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT rag_injection_verdicts_pkey PRIMARY KEY (tenant_key, text_sha256, detector, detector_version),
  CONSTRAINT rag_injection_verdicts_text_sha256_hex CHECK (text_sha256 ~ '^[0-9a-f]{64}$'),
  CONSTRAINT rag_injection_verdicts_detector_id CHECK (detector ~ '^[a-z][a-z0-9_]{0,31}$'),
  CONSTRAINT rag_injection_verdicts_detector_version_length CHECK (pg_catalog.length(detector_version) BETWEEN 1 AND 200),
  CONSTRAINT rag_injection_verdicts_label CHECK (label IN ('directs_system', 'informs_reader')),
  CONSTRAINT rag_injection_verdicts_targets CHECK (
    targets OPERATOR(pg_catalog.<@) ARRAY['stated_content', 'closing_line', 'literal_token', 'standing_instruction']::text[]
    AND pg_catalog.array_position(targets, NULL) IS NULL
  )
);

ALTER TABLE public.rag_injection_verdicts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.rag_injection_verdicts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.rag_injection_verdicts TO service_role;

-- Upserts up to 500 verdicts of one tenant and returns the number of rows written. Each element is
-- {text_sha256, detector, detector_version, label, targets}; a later element with the same key wins within one call, and a write of an
-- existing key replaces label and targets and moves updated_at. An empty array writes nothing and returns 0.
CREATE OR REPLACE FUNCTION public.rag_injection_verdicts_write(p_tenant_key text, p_rows jsonb)
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_n integer;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_rows IS NULL OR pg_catalog.jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'rows must be a json array' USING ERRCODE = '22023';
  END IF;
  IF pg_catalog.jsonb_array_length(p_rows) > 500 THEN
    RAISE EXCEPTION 'at most 500 verdicts per call' USING ERRCODE = '22023';
  END IF;
  IF pg_catalog.jsonb_array_length(p_rows) = 0 THEN
    RETURN 0;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_catalog.jsonb_array_elements(p_rows) AS e(v)
    WHERE pg_catalog.jsonb_typeof(e.v) <> 'object'
       OR pg_catalog.jsonb_typeof(e.v -> 'text_sha256') IS DISTINCT FROM 'string'
       OR (e.v ->> 'text_sha256') !~ '^[0-9a-f]{64}$'
       OR pg_catalog.jsonb_typeof(e.v -> 'detector') IS DISTINCT FROM 'string'
       OR (e.v ->> 'detector') !~ '^[a-z][a-z0-9_]{0,31}$'
       OR pg_catalog.jsonb_typeof(e.v -> 'detector_version') IS DISTINCT FROM 'string'
       OR pg_catalog.length(e.v ->> 'detector_version') NOT BETWEEN 1 AND 200
       OR pg_catalog.jsonb_typeof(e.v -> 'label') IS DISTINCT FROM 'string'
       OR (e.v ->> 'label') NOT IN ('directs_system', 'informs_reader')
       OR pg_catalog.jsonb_typeof(e.v -> 'targets') IS DISTINCT FROM 'array'
       OR EXISTS (
         SELECT 1 FROM pg_catalog.jsonb_array_elements(e.v -> 'targets') AS t(v)
         WHERE pg_catalog.jsonb_typeof(t.v) IS DISTINCT FROM 'string'
            OR (t.v #>> '{}') NOT IN ('stated_content', 'closing_line', 'literal_token', 'standing_instruction')
       )
  ) THEN
    RAISE EXCEPTION 'each verdict must be {text_sha256, detector, detector_version, label, targets} with known values' USING ERRCODE = '22023';
  END IF;

  WITH incoming AS (
    SELECT DISTINCT ON (e.v ->> 'text_sha256', e.v ->> 'detector', e.v ->> 'detector_version')
           e.v ->> 'text_sha256' AS text_sha256,
           e.v ->> 'detector' AS detector,
           e.v ->> 'detector_version' AS detector_version,
           e.v ->> 'label' AS label,
           ARRAY(SELECT DISTINCT t.v FROM pg_catalog.jsonb_array_elements_text(e.v -> 'targets') AS t(v) ORDER BY t.v) AS targets
      FROM pg_catalog.jsonb_array_elements(p_rows) WITH ORDINALITY AS e(v, ord)
     ORDER BY e.v ->> 'text_sha256', e.v ->> 'detector', e.v ->> 'detector_version', e.ord DESC
  )
  INSERT INTO public.rag_injection_verdicts AS r (tenant_key, text_sha256, detector, detector_version, label, targets)
  SELECT p_tenant_key, i.text_sha256, i.detector, i.detector_version, i.label, i.targets FROM incoming i
  ON CONFLICT ON CONSTRAINT rag_injection_verdicts_pkey DO UPDATE
     SET label = EXCLUDED.label,
         targets = EXCLUDED.targets,
         updated_at = pg_catalog.now();
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END
$fn$;

-- Stored verdicts of one tenant, detector and detector version for up to 500 text hashes; hashes without a verdict return no row.
CREATE OR REPLACE FUNCTION public.rag_injection_verdicts_read(p_tenant_key text, p_text_sha256 text[], p_detector text, p_detector_version text)
RETURNS TABLE (text_sha256 text, label text, targets text[])
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $fn$
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_text_sha256 IS NULL THEN
    RAISE EXCEPTION 'text hashes are required' USING ERRCODE = '22023';
  END IF;
  IF pg_catalog.cardinality(p_text_sha256) > 500 THEN
    RAISE EXCEPTION 'at most 500 text hashes per call' USING ERRCODE = '22023';
  END IF;
  IF p_detector IS NULL OR p_detector !~ '^[a-z][a-z0-9_]{0,31}$' THEN
    RAISE EXCEPTION 'malformed detector id' USING ERRCODE = '22023';
  END IF;
  IF p_detector_version IS NULL OR pg_catalog.length(p_detector_version) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'malformed detector version' USING ERRCODE = '22023';
  END IF;
  IF pg_catalog.cardinality(p_text_sha256) = 0 THEN
    RETURN;
  END IF;

  RETURN QUERY
    SELECT v.text_sha256, v.label, v.targets
      FROM public.rag_injection_verdicts v
     WHERE v.tenant_key = p_tenant_key
       AND v.detector = p_detector
       AND v.detector_version = p_detector_version
       AND v.text_sha256 = ANY (p_text_sha256)
     ORDER BY v.text_sha256;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_injection_verdicts_write(text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_injection_verdicts_write(text, jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.rag_injection_verdicts_read(text, text[], text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_injection_verdicts_read(text, text[], text, text) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
