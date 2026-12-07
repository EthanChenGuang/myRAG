-- 1040: reference read functions (Phase 9, role 4, slug reference_read_functions; CAP-08, CAP-09, D-12, D-26, D-27, D-35, D-40, D-48).
-- Adds:
--   rag_reference_lookup   the exact reference leg: for each reference of p_refs (names and a unit path), the chunks that hold the asked
--                          unit (match_kind exact), else the deepest stored ancestor (ancestor), else the stored descendants (descendant).
--                          A reference resolves only when its names (and the tenant's alias targets of those names) lead to exactly one
--                          document key with at least one key row visible to this caller under the call's predicates.
--   rag_reference_cited    one-hop expansion: the units that the given visible chunks cite, each resolved within its own document key
--                          to exact, else ancestor rows; targets that are themselves citing ids, or already returned, are skipped.
-- Both copy the access guard, the version-scope parsing and the predicate block of rag_table_lookup (0936) unchanged, the identifier
-- fragment with its two marker comments included, and add the p_effective_on, p_document_ids and p_chunking_override predicates of
-- hybrid_search_chunks (1026 body). A one-day range { mode: range, from: D, to: D } serves the version valid on D.
-- Security: SECURITY INVOKER, empty search_path, the tenant asserted first and named on every key, alias, chunk and document row, the
-- guard before any other argument is read; one overload each, executable by service_role only on the exact signature (no 0410 row).
-- The readiness and sentinel registrations of both names are 1038's and the 09-07 tests'.
-- Redefines nothing; no re-run rule. Common to single-tenant and multi-tenant (rag_assert_tenant_key decides the mode).
-- Idempotent; not folded into the setup files. Needs 1037 and 1038 applied first.

BEGIN;

DO $reference_read_functions_precheck$
BEGIN
  IF pg_catalog.to_regclass('public.rag_reference_keys') IS NULL
     OR pg_catalog.to_regclass('public.rag_reference_aliases') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_version_history_ok(uuid, text)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_version_period_ok(uuid, text, date, date)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_access_enforced()') IS NULL THEN
    RAISE EXCEPTION '1040: apply the reference tenant data and key store migrations first' USING ERRCODE = '55000';
  END IF;
END
$reference_read_functions_precheck$;

CREATE OR REPLACE FUNCTION public.rag_reference_lookup(
  p_tenant_key text,
  p_refs jsonb,
  p_limit integer,
  p_version_scope jsonb DEFAULT NULL,
  p_effective_on date DEFAULT NULL,
  p_document_ids uuid[] DEFAULT NULL,
  p_chunking_override jsonb DEFAULT NULL,
  p_identifiers_norm text[] DEFAULT NULL,
  p_access_keys text[] DEFAULT NULL,
  p_access_all boolean DEFAULT false
)
RETURNS TABLE (
  ref_index integer,
  match_kind text,
  match_depth integer,
  doc_key text,
  unit_path text[],
  chunk_id uuid,
  document_id uuid,
  content text,
  metadata jsonb,
  chunk_index integer,
  doc_type text,
  language text,
  parent_id uuid,
  section_path text[],
  chunk_kind text,
  document_filename text,
  document_created_at timestamptz,
  document_metadata jsonb,
  document_content_preview text,
  dup_cluster_id uuid,
  is_current boolean,
  document_version integer
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $fn$
#variable_conflict use_column
DECLARE
  v_restrict boolean;
  v_anchor_keys text[];
  v_scope_mode text := 'current';
  v_widen boolean;
  v_range boolean;
  v_range_from date;
  v_range_to date;
  v_part text;
  v_key text;
  v_val text;
  v_i integer;
  v_names text[];
  v_path text[];
  v_len integer;
  v_doc_types text[] := ARRAY[
    'financial_report', 'contract_legal', 'invoice_receipt',
    'product_technical', 'scanned_image', 'general'
  ];
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_access_keys IS NULL AND public.rag_access_enforced() THEN
    RAISE EXCEPTION 'access_scope_required' USING ERRCODE = '42501';
  END IF;
  IF p_access_keys IS NOT NULL AND (pg_catalog.cardinality(p_access_keys) = 0 OR pg_catalog.array_position(p_access_keys, NULL::text) IS NOT NULL) THEN
    RAISE EXCEPTION 'access_keys_empty' USING ERRCODE = '22023';
  END IF;
  v_restrict := p_access_keys IS NOT NULL AND NOT COALESCE(p_access_all, false);
  v_anchor_keys := CASE WHEN v_restrict THEN p_access_keys END;

  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 50 THEN
    RAISE EXCEPTION 'rag_reference_lookup: limit must be within 1..50' USING ERRCODE = '22023';
  END IF;
  IF p_refs IS NULL OR pg_catalog.jsonb_typeof(p_refs) <> 'array' OR pg_catalog.jsonb_array_length(p_refs) NOT BETWEEN 1 AND 8 THEN
    RAISE EXCEPTION 'rag_reference_lookup: refs must be an array of 1 to 8 references' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_catalog.jsonb_array_elements(p_refs) AS r(ref)
    WHERE pg_catalog.jsonb_typeof(r.ref) <> 'object'
       OR NOT (r.ref ?& ARRAY['names', 'unit_path'])
       OR EXISTS (SELECT 1 FROM pg_catalog.jsonb_object_keys(r.ref) AS k(name) WHERE k.name NOT IN ('names', 'unit_path'))
       OR pg_catalog.jsonb_typeof(r.ref -> 'names') IS DISTINCT FROM 'array'
       OR pg_catalog.jsonb_array_length(r.ref -> 'names') NOT BETWEEN 1 AND 8
       OR EXISTS (
         SELECT 1 FROM pg_catalog.jsonb_array_elements(r.ref -> 'names') AS n(name)
         WHERE pg_catalog.jsonb_typeof(n.name) <> 'string' OR pg_catalog.char_length(n.name #>> '{}') NOT BETWEEN 1 AND 200
       )
       OR pg_catalog.jsonb_typeof(r.ref -> 'unit_path') IS DISTINCT FROM 'array'
       OR pg_catalog.jsonb_array_length(r.ref -> 'unit_path') NOT BETWEEN 1 AND 8
       OR EXISTS (
         SELECT 1 FROM pg_catalog.jsonb_array_elements(r.ref -> 'unit_path') AS e(element)
         WHERE pg_catalog.jsonb_typeof(e.element) <> 'string' OR (e.element #>> '{}') !~ '^[a-z][a-z0-9_]{0,23}=[^=[:cntrl:]]{1,40}$'
       )
  ) THEN
    RAISE EXCEPTION 'rag_reference_lookup: each reference needs names (1 to 8 of 1..200 characters) and unit_path (1 to 8 elements level=marker)' USING ERRCODE = '22023';
  END IF;
  IF p_identifiers_norm IS NOT NULL AND pg_catalog.cardinality(p_identifiers_norm) > 100 THEN
    RAISE EXCEPTION 'rag_reference_lookup: at most 100 identifiers' USING ERRCODE = '22023';
  END IF;

  IF p_chunking_override IS NOT NULL AND pg_catalog.jsonb_typeof(p_chunking_override) <> 'object' THEN
    RAISE EXCEPTION 'rag_reference_lookup: invalid chunking override' USING ERRCODE = '22023';
  END IF;
  IF p_chunking_override IS NOT NULL THEN
    FOR v_key, v_val IN SELECT o.key, o.value FROM pg_catalog.jsonb_each_text(p_chunking_override) AS o(key, value) LOOP
      IF NOT EXISTS (SELECT 1 FROM public.chunking_profiles cp WHERE cp.doc_type = v_key AND cp.id = v_val) THEN
        RAISE EXCEPTION 'rag_reference_lookup: unknown chunking profile in override' USING ERRCODE = '22023';
      END IF;
    END LOOP;
  END IF;

  IF p_version_scope IS NOT NULL THEN
    IF pg_catalog.jsonb_typeof(p_version_scope) <> 'object'
       OR pg_catalog.jsonb_typeof(p_version_scope -> 'mode') IS DISTINCT FROM 'string'
       OR EXISTS (SELECT 1 FROM pg_catalog.jsonb_object_keys(p_version_scope) AS k(name) WHERE k.name NOT IN ('mode', 'from', 'to')) THEN
      RAISE EXCEPTION 'invalid_version_scope: an object with mode current, all or range' USING ERRCODE = '22023';
    END IF;
    v_scope_mode := p_version_scope ->> 'mode';
    IF v_scope_mode NOT IN ('current', 'all', 'range') THEN
      RAISE EXCEPTION 'invalid_version_scope: unknown mode' USING ERRCODE = '22023';
    END IF;
    IF v_scope_mode <> 'range' AND (p_version_scope ? 'from' OR p_version_scope ? 'to') THEN
      RAISE EXCEPTION 'invalid_version_scope: from and to need mode range' USING ERRCODE = '22023';
    END IF;
    FOREACH v_part IN ARRAY ARRAY['from', 'to'] LOOP
      CONTINUE WHEN NOT p_version_scope ? v_part;
      IF pg_catalog.jsonb_typeof(p_version_scope -> v_part) <> 'string'
         OR (p_version_scope ->> v_part) !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
        RAISE EXCEPTION 'invalid_version_scope: dates are YYYY-MM-DD' USING ERRCODE = '22023';
      END IF;
      BEGIN
        IF v_part = 'from' THEN v_range_from := (p_version_scope ->> v_part)::date; ELSE v_range_to := (p_version_scope ->> v_part)::date; END IF;
      EXCEPTION WHEN others THEN
        RAISE EXCEPTION 'invalid_version_scope: dates are YYYY-MM-DD' USING ERRCODE = '22023';
      END;
    END LOOP;
    IF v_range_from IS NOT NULL AND v_range_to IS NOT NULL AND v_range_from > v_range_to THEN
      RAISE EXCEPTION 'invalid_version_scope: from is later than to' USING ERRCODE = '22023';
    END IF;
  END IF;
  v_widen := v_scope_mode IN ('all', 'range');
  v_range := v_scope_mode = 'range';

  FOR v_i IN 0 .. pg_catalog.jsonb_array_length(p_refs) - 1 LOOP
    v_names := ARRAY(
      SELECT n.name FROM pg_catalog.jsonb_array_elements_text(p_refs -> v_i -> 'names') WITH ORDINALITY AS n(name, ord) ORDER BY n.ord
    );
    v_path := ARRAY(
      SELECT e.element FROM pg_catalog.jsonb_array_elements_text(p_refs -> v_i -> 'unit_path') WITH ORDINALITY AS e(element, ord) ORDER BY e.ord
    );
    v_len := pg_catalog.cardinality(v_path);

    RETURN QUERY
    WITH eff AS (
      SELECT dt.doc_type,
             COALESCE(
               NULLIF(pg_catalog.btrim(p_chunking_override ->> dt.doc_type), ''),
               (SELECT cp.id FROM public.chunking_profiles cp WHERE cp.doc_type = dt.doc_type AND cp.status = 'active' ORDER BY cp.id LIMIT 1),
               'legacy'
             ) AS profile_id
      FROM pg_catalog.unnest(v_doc_types) AS dt(doc_type)
    ),
    cand AS (
      SELECT n.name AS doc_key FROM pg_catalog.unnest(v_names) AS n(name)
      UNION
      SELECT a.doc_key FROM public.rag_reference_aliases a
      WHERE a.tenant_key = p_tenant_key AND a.alias_norm = ANY (v_names)
    ),
    vis AS (
      SELECT k.doc_key AS key_doc, k.unit_path AS key_path,
             c.id AS c_id, c.document_id AS c_document_id, c.content AS c_content, c.metadata AS c_metadata,
             c.chunk_index AS c_chunk_index, c.doc_type AS c_doc_type, c.language AS c_language, c.parent_id AS c_parent_id,
             c.section_path AS c_section_path, c.chunk_kind AS c_chunk_kind, d.filename AS d_filename, d.created_at AS d_created_at,
             d.metadata AS d_metadata, pg_catalog.left(d.content, 200) AS d_preview, c.dup_cluster_id AS c_dup_cluster_id,
             c.is_current AS c_is_current, d.version AS d_version
      FROM public.rag_reference_keys k
      JOIN public.document_chunks c ON c.id = k.chunk_id AND c.tenant_key = p_tenant_key
      JOIN public.documents d ON d.id = c.document_id AND d.tenant_key = p_tenant_key
      WHERE k.tenant_key = p_tenant_key
        AND k.role = 'holds'
        AND k.doc_key IN (SELECT cand.doc_key FROM cand)
        AND c.tenant_key = p_tenant_key
        AND c.status IN ('ready', 'variant')
        AND d.status = 'ready'
        AND (NOT v_restrict OR (c.access_groups OPERATOR(pg_catalog.&&) p_access_keys AND d.access_groups OPERATOR(pg_catalog.&&) p_access_keys))
        AND (
          (d.is_current AND c.is_current)
          OR (v_widen AND NOT c.is_current AND NOT c.provisional AND public.rag_version_history_ok(c.document_id, p_tenant_key))
        )
        AND EXISTS (
          SELECT 1 FROM eff ep WHERE ep.doc_type = c.doc_type AND (
            c.chunking_profile_id = ep.profile_id
            OR (ep.profile_id <> 'legacy' AND c.chunking_profile_id = 'legacy' AND c.chunk_kind IN ('image', 'invoice_header'))
            OR (ep.profile_id <> 'legacy' AND c.chunking_profile_id = 'legacy'
                AND NOT EXISTS (
                  SELECT 1 FROM public.document_chunks c2
                  WHERE c2.document_id = c.document_id AND c2.tenant_key = p_tenant_key
                    AND c2.is_current = c.is_current AND c2.chunking_profile_id = ep.profile_id
                ))
          )
        )
        AND (p_identifiers_norm IS NULL OR /* identifier-document-filter:begin */ c.document_id IN (SELECT ic.document_id FROM public.document_chunks ic WHERE ic.tenant_key = p_tenant_key AND ic.status IN ('ready', 'variant') AND ic.identifiers_norm OPERATOR(pg_catalog.&&) p_identifiers_norm AND (v_anchor_keys IS NULL OR ic.access_groups OPERATOR(pg_catalog.&&) v_anchor_keys)) /* identifier-document-filter:end */)
        AND (NOT v_range OR public.rag_version_period_ok(c.document_id, p_tenant_key, v_range_from, v_range_to))
        AND (p_effective_on IS NULL OR ((c.effective_from IS NULL OR c.effective_from <= p_effective_on) AND (c.effective_to IS NULL OR c.effective_to >= p_effective_on)))
        AND (p_document_ids IS NULL OR c.document_id = ANY (p_document_ids))
    ),
    resolved AS (
      SELECT pg_catalog.min(v.key_doc) AS key_doc FROM vis v HAVING pg_catalog.count(DISTINCT v.key_doc) = 1
    ),
    tiered AS (
      SELECT v.*,
             CASE
               WHEN v.key_path = v_path THEN 0
               WHEN pg_catalog.cardinality(v.key_path) < v_len AND v.key_path = v_path[1:pg_catalog.cardinality(v.key_path)] THEN 1
               WHEN pg_catalog.cardinality(v.key_path) > v_len AND v.key_path[1:v_len] = v_path THEN 2
             END AS tier,
             pg_catalog.cardinality(v.key_path) AS depth
      FROM vis v
      JOIN resolved r ON r.key_doc = v.key_doc
    ),
    chosen AS (
      SELECT t.*
      FROM tiered t
      WHERE t.tier = (SELECT pg_catalog.min(t2.tier) FROM tiered t2)
        AND (t.tier <> 1 OR t.depth = (SELECT pg_catalog.max(t3.depth) FROM tiered t3 WHERE t3.tier = 1))
    ),
    per_chunk AS (
      SELECT DISTINCT ON (ch.c_id) ch.*
      FROM chosen ch
      ORDER BY ch.c_id, ch.depth, ch.key_path
    )
    SELECT v_i, CASE pc.tier WHEN 0 THEN 'exact' WHEN 1 THEN 'ancestor' ELSE 'descendant' END, pc.depth, pc.key_doc, pc.key_path,
           pc.c_id, pc.c_document_id, pc.c_content, pc.c_metadata, pc.c_chunk_index, pc.c_doc_type, pc.c_language, pc.c_parent_id,
           pc.c_section_path, pc.c_chunk_kind, pc.d_filename, pc.d_created_at, pc.d_metadata, pc.d_preview, pc.c_dup_cluster_id,
           pc.c_is_current, pc.d_version
    FROM per_chunk pc
    ORDER BY pc.c_chunk_index, pc.c_id
    LIMIT p_limit;
  END LOOP;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_reference_lookup(text, jsonb, integer, jsonb, date, uuid[], jsonb, text[], text[], boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_reference_lookup(text, jsonb, integer, jsonb, date, uuid[], jsonb, text[], text[], boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.rag_reference_cited(
  p_tenant_key text,
  p_chunk_ids uuid[],
  p_limit integer,
  p_version_scope jsonb DEFAULT NULL,
  p_effective_on date DEFAULT NULL,
  p_document_ids uuid[] DEFAULT NULL,
  p_chunking_override jsonb DEFAULT NULL,
  p_identifiers_norm text[] DEFAULT NULL,
  p_access_keys text[] DEFAULT NULL,
  p_access_all boolean DEFAULT false
)
RETURNS TABLE (
  citing_chunk_id uuid,
  cite_ordinal integer,
  match_kind text,
  match_depth integer,
  doc_key text,
  unit_path text[],
  chunk_id uuid,
  document_id uuid,
  content text,
  metadata jsonb,
  chunk_index integer,
  doc_type text,
  language text,
  parent_id uuid,
  section_path text[],
  chunk_kind text,
  document_filename text,
  document_created_at timestamptz,
  document_metadata jsonb,
  document_content_preview text,
  dup_cluster_id uuid,
  is_current boolean,
  document_version integer
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $fn$
#variable_conflict use_column
DECLARE
  v_restrict boolean;
  v_anchor_keys text[];
  v_scope_mode text := 'current';
  v_widen boolean;
  v_range boolean;
  v_range_from date;
  v_range_to date;
  v_part text;
  v_key text;
  v_val text;
  v_doc_types text[] := ARRAY[
    'financial_report', 'contract_legal', 'invoice_receipt',
    'product_technical', 'scanned_image', 'general'
  ];
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_access_keys IS NULL AND public.rag_access_enforced() THEN
    RAISE EXCEPTION 'access_scope_required' USING ERRCODE = '42501';
  END IF;
  IF p_access_keys IS NOT NULL AND (pg_catalog.cardinality(p_access_keys) = 0 OR pg_catalog.array_position(p_access_keys, NULL::text) IS NOT NULL) THEN
    RAISE EXCEPTION 'access_keys_empty' USING ERRCODE = '22023';
  END IF;
  v_restrict := p_access_keys IS NOT NULL AND NOT COALESCE(p_access_all, false);
  v_anchor_keys := CASE WHEN v_restrict THEN p_access_keys END;

  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 50 THEN
    RAISE EXCEPTION 'rag_reference_cited: limit must be within 1..50' USING ERRCODE = '22023';
  END IF;
  IF p_chunk_ids IS NULL OR pg_catalog.cardinality(p_chunk_ids) NOT BETWEEN 1 AND 10
     OR pg_catalog.array_position(p_chunk_ids, NULL::uuid) IS NOT NULL THEN
    RAISE EXCEPTION 'rag_reference_cited: chunk ids must hold 1 to 10 ids' USING ERRCODE = '22023';
  END IF;
  IF p_identifiers_norm IS NOT NULL AND pg_catalog.cardinality(p_identifiers_norm) > 100 THEN
    RAISE EXCEPTION 'rag_reference_cited: at most 100 identifiers' USING ERRCODE = '22023';
  END IF;

  IF p_chunking_override IS NOT NULL AND pg_catalog.jsonb_typeof(p_chunking_override) <> 'object' THEN
    RAISE EXCEPTION 'rag_reference_cited: invalid chunking override' USING ERRCODE = '22023';
  END IF;
  IF p_chunking_override IS NOT NULL THEN
    FOR v_key, v_val IN SELECT o.key, o.value FROM pg_catalog.jsonb_each_text(p_chunking_override) AS o(key, value) LOOP
      IF NOT EXISTS (SELECT 1 FROM public.chunking_profiles cp WHERE cp.doc_type = v_key AND cp.id = v_val) THEN
        RAISE EXCEPTION 'rag_reference_cited: unknown chunking profile in override' USING ERRCODE = '22023';
      END IF;
    END LOOP;
  END IF;

  IF p_version_scope IS NOT NULL THEN
    IF pg_catalog.jsonb_typeof(p_version_scope) <> 'object'
       OR pg_catalog.jsonb_typeof(p_version_scope -> 'mode') IS DISTINCT FROM 'string'
       OR EXISTS (SELECT 1 FROM pg_catalog.jsonb_object_keys(p_version_scope) AS k(name) WHERE k.name NOT IN ('mode', 'from', 'to')) THEN
      RAISE EXCEPTION 'invalid_version_scope: an object with mode current, all or range' USING ERRCODE = '22023';
    END IF;
    v_scope_mode := p_version_scope ->> 'mode';
    IF v_scope_mode NOT IN ('current', 'all', 'range') THEN
      RAISE EXCEPTION 'invalid_version_scope: unknown mode' USING ERRCODE = '22023';
    END IF;
    IF v_scope_mode <> 'range' AND (p_version_scope ? 'from' OR p_version_scope ? 'to') THEN
      RAISE EXCEPTION 'invalid_version_scope: from and to need mode range' USING ERRCODE = '22023';
    END IF;
    FOREACH v_part IN ARRAY ARRAY['from', 'to'] LOOP
      CONTINUE WHEN NOT p_version_scope ? v_part;
      IF pg_catalog.jsonb_typeof(p_version_scope -> v_part) <> 'string'
         OR (p_version_scope ->> v_part) !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
        RAISE EXCEPTION 'invalid_version_scope: dates are YYYY-MM-DD' USING ERRCODE = '22023';
      END IF;
      BEGIN
        IF v_part = 'from' THEN v_range_from := (p_version_scope ->> v_part)::date; ELSE v_range_to := (p_version_scope ->> v_part)::date; END IF;
      EXCEPTION WHEN others THEN
        RAISE EXCEPTION 'invalid_version_scope: dates are YYYY-MM-DD' USING ERRCODE = '22023';
      END;
    END LOOP;
    IF v_range_from IS NOT NULL AND v_range_to IS NOT NULL AND v_range_from > v_range_to THEN
      RAISE EXCEPTION 'invalid_version_scope: from is later than to' USING ERRCODE = '22023';
    END IF;
  END IF;
  v_widen := v_scope_mode IN ('all', 'range');
  v_range := v_scope_mode = 'range';

  RETURN QUERY
  WITH eff AS (
    SELECT dt.doc_type,
           COALESCE(
             NULLIF(pg_catalog.btrim(p_chunking_override ->> dt.doc_type), ''),
             (SELECT cp.id FROM public.chunking_profiles cp WHERE cp.doc_type = dt.doc_type AND cp.status = 'active' ORDER BY cp.id LIMIT 1),
             'legacy'
           ) AS profile_id
    FROM pg_catalog.unnest(v_doc_types) AS dt(doc_type)
  ),
  citing AS (
    SELECT c.id AS citing_id, pg_catalog.array_position(p_chunk_ids, c.id) AS pos
    FROM public.document_chunks c
    JOIN public.documents d ON d.id = c.document_id AND d.tenant_key = p_tenant_key
    WHERE c.id = ANY (p_chunk_ids)
      AND c.tenant_key = p_tenant_key
      AND c.status IN ('ready', 'variant')
      AND d.status = 'ready'
      AND (NOT v_restrict OR (c.access_groups OPERATOR(pg_catalog.&&) p_access_keys AND d.access_groups OPERATOR(pg_catalog.&&) p_access_keys))
      AND (
        (d.is_current AND c.is_current)
        OR (v_widen AND NOT c.is_current AND NOT c.provisional AND public.rag_version_history_ok(c.document_id, p_tenant_key))
      )
      AND EXISTS (
        SELECT 1 FROM eff ep WHERE ep.doc_type = c.doc_type AND (
          c.chunking_profile_id = ep.profile_id
          OR (ep.profile_id <> 'legacy' AND c.chunking_profile_id = 'legacy' AND c.chunk_kind IN ('image', 'invoice_header'))
          OR (ep.profile_id <> 'legacy' AND c.chunking_profile_id = 'legacy'
              AND NOT EXISTS (
                SELECT 1 FROM public.document_chunks c2
                WHERE c2.document_id = c.document_id AND c2.tenant_key = p_tenant_key
                  AND c2.is_current = c.is_current AND c2.chunking_profile_id = ep.profile_id
              ))
        )
      )
      AND (p_identifiers_norm IS NULL OR /* identifier-document-filter:begin */ c.document_id IN (SELECT ic.document_id FROM public.document_chunks ic WHERE ic.tenant_key = p_tenant_key AND ic.status IN ('ready', 'variant') AND ic.identifiers_norm OPERATOR(pg_catalog.&&) p_identifiers_norm AND (v_anchor_keys IS NULL OR ic.access_groups OPERATOR(pg_catalog.&&) v_anchor_keys)) /* identifier-document-filter:end */)
      AND (NOT v_range OR public.rag_version_period_ok(c.document_id, p_tenant_key, v_range_from, v_range_to))
      AND (p_effective_on IS NULL OR ((c.effective_from IS NULL OR c.effective_from <= p_effective_on) AND (c.effective_to IS NULL OR c.effective_to >= p_effective_on)))
      AND (p_document_ids IS NULL OR c.document_id = ANY (p_document_ids))
  ),
  cites AS (
    SELECT ci.citing_id, ci.pos, k.ordinal::integer AS ordinal, k.doc_key AS cite_doc, k.unit_path AS cite_path
    FROM citing ci
    JOIN public.rag_reference_keys k ON k.chunk_id = ci.citing_id AND k.role = 'cites' AND k.tenant_key = p_tenant_key
  ),
  vis AS (
    SELECT k.doc_key AS key_doc, k.unit_path AS key_path,
           c.id AS c_id, c.document_id AS c_document_id, c.content AS c_content, c.metadata AS c_metadata,
           c.chunk_index AS c_chunk_index, c.doc_type AS c_doc_type, c.language AS c_language, c.parent_id AS c_parent_id,
           c.section_path AS c_section_path, c.chunk_kind AS c_chunk_kind, d.filename AS d_filename, d.created_at AS d_created_at,
           d.metadata AS d_metadata, pg_catalog.left(d.content, 200) AS d_preview, c.dup_cluster_id AS c_dup_cluster_id,
           c.is_current AS c_is_current, d.version AS d_version
    FROM public.rag_reference_keys k
    JOIN public.document_chunks c ON c.id = k.chunk_id AND c.tenant_key = p_tenant_key
    JOIN public.documents d ON d.id = c.document_id AND d.tenant_key = p_tenant_key
    WHERE k.tenant_key = p_tenant_key
      AND k.role = 'holds'
      AND k.doc_key IN (SELECT ct.cite_doc FROM cites ct)
      AND c.tenant_key = p_tenant_key
      AND c.status IN ('ready', 'variant')
      AND d.status = 'ready'
      AND (NOT v_restrict OR (c.access_groups OPERATOR(pg_catalog.&&) p_access_keys AND d.access_groups OPERATOR(pg_catalog.&&) p_access_keys))
      AND (
        (d.is_current AND c.is_current)
        OR (v_widen AND NOT c.is_current AND NOT c.provisional AND public.rag_version_history_ok(c.document_id, p_tenant_key))
      )
      AND EXISTS (
        SELECT 1 FROM eff ep WHERE ep.doc_type = c.doc_type AND (
          c.chunking_profile_id = ep.profile_id
          OR (ep.profile_id <> 'legacy' AND c.chunking_profile_id = 'legacy' AND c.chunk_kind IN ('image', 'invoice_header'))
          OR (ep.profile_id <> 'legacy' AND c.chunking_profile_id = 'legacy'
              AND NOT EXISTS (
                SELECT 1 FROM public.document_chunks c2
                WHERE c2.document_id = c.document_id AND c2.tenant_key = p_tenant_key
                  AND c2.is_current = c.is_current AND c2.chunking_profile_id = ep.profile_id
              ))
        )
      )
      AND (p_identifiers_norm IS NULL OR /* identifier-document-filter:begin */ c.document_id IN (SELECT ic.document_id FROM public.document_chunks ic WHERE ic.tenant_key = p_tenant_key AND ic.status IN ('ready', 'variant') AND ic.identifiers_norm OPERATOR(pg_catalog.&&) p_identifiers_norm AND (v_anchor_keys IS NULL OR ic.access_groups OPERATOR(pg_catalog.&&) v_anchor_keys)) /* identifier-document-filter:end */)
      AND (NOT v_range OR public.rag_version_period_ok(c.document_id, p_tenant_key, v_range_from, v_range_to))
      AND (p_effective_on IS NULL OR ((c.effective_from IS NULL OR c.effective_from <= p_effective_on) AND (c.effective_to IS NULL OR c.effective_to >= p_effective_on)))
      AND (p_document_ids IS NULL OR c.document_id = ANY (p_document_ids))
  ),
  matched AS (
    SELECT ct.citing_id, ct.pos, ct.ordinal, v.*,
           CASE WHEN v.key_path = ct.cite_path THEN 0 ELSE 1 END AS tier,
           pg_catalog.cardinality(v.key_path) AS depth
    FROM cites ct
    JOIN vis v ON v.key_doc = ct.cite_doc
     AND (
       v.key_path = ct.cite_path
       OR (pg_catalog.cardinality(v.key_path) < pg_catalog.cardinality(ct.cite_path)
           AND v.key_path = ct.cite_path[1:pg_catalog.cardinality(v.key_path)])
     )
  ),
  best AS (
    SELECT m.*, pg_catalog.rank() OVER (PARTITION BY m.citing_id, m.ordinal ORDER BY m.tier, m.depth DESC) AS rnk
    FROM matched m
  ),
  targets AS (
    SELECT b.*, pg_catalog.row_number() OVER (PARTITION BY b.c_id ORDER BY b.pos, b.ordinal, b.c_chunk_index, b.key_path) AS seen
    FROM best b
    WHERE b.rnk = 1 AND NOT (b.c_id = ANY (p_chunk_ids))
  )
  SELECT t.citing_id, t.ordinal, CASE t.tier WHEN 0 THEN 'exact' ELSE 'ancestor' END, t.depth, t.key_doc, t.key_path,
         t.c_id, t.c_document_id, t.c_content, t.c_metadata, t.c_chunk_index, t.c_doc_type, t.c_language, t.c_parent_id,
         t.c_section_path, t.c_chunk_kind, t.d_filename, t.d_created_at, t.d_metadata, t.d_preview, t.c_dup_cluster_id,
         t.c_is_current, t.d_version
  FROM targets t
  WHERE t.seen = 1
  ORDER BY t.pos, t.ordinal, t.c_chunk_index, t.c_id
  LIMIT p_limit;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_reference_cited(text, uuid[], integer, jsonb, date, uuid[], jsonb, text[], text[], boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_reference_cited(text, uuid[], integer, jsonb, date, uuid[], jsonb, text[], text[], boolean) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
