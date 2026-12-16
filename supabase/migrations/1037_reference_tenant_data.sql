-- 1037: reference tenant data of capability C (CAP-06; D-25, D-26, D-39): the tenant store for reference rule sets and document-key aliases.
-- Tables: rag_reference_rule_sets (one row per tenant: key template, document-key attribute, reference patterns, unit patterns, version) and
-- rag_reference_aliases (tenant, normalized alias, document key; an alias that maps to two document keys is two rows and counted ambiguous).
-- Functions (eight): rag_reference_rule_sets_list, rag_reference_rule_set_upsert, rag_reference_rule_set_delete,
--   rag_reference_aliases_list, rag_reference_alias_upsert, rag_reference_alias_delete: the admin surface. Each takes p_actor and admits only
--   an admin of the named tenant (rag_upload_approval_keys); the lists answer no rows to anyone else, the writers raise not_admin.
--   rag_reference_rules_for: the pipeline read (no actor) with content digests of the rules and the aliases.
--   rag_reference_tenant_data_delete: removes one tenant's rows of both tables (no actor), one result row per table.
-- Security: row security is enabled on both tables and no policy is created; every privilege is revoked from PUBLIC, anon and authenticated
-- and only service_role reads and writes them. The shared tenant key guard (0853) checks the key format of the deployment mode. Every function
-- is SECURITY INVOKER with an empty search_path, schema-qualified names, the tenant assertion first and the tenant in every predicate, revoked
-- from PUBLIC, anon and authenticated and granted to service_role on its exact signature.
-- Limits are counted under one per-tenant advisory lock per table: 1 to 20 reference and unit patterns, names of 80 and patterns of 200
-- characters, 1 to 8 template levels, 64 KiB per rule set, 5,000 aliases per tenant, 1,000 rows per alias call. Refusals put a fixed code word
-- first (not_admin 42501, not_found P0002, limit_reached 54000, invalid_argument 22023, unknown_attribute 22023) with the field in DETAIL.
-- Tenant patterns are data here: SQL checks their length and stores and returns their text; no statement matches anything against a pattern.
-- Pattern safety (static checks and the time-boxed probe) lives in the app and runs before every write. Alias normalization is the app's too.
-- Purge: tenant settings with no document reference; the purge store inventory lists both tables as exempt (plan 09-07); they are removed with
-- the tenant by rag_reference_tenant_data_delete.
-- Common to both deployment modes; redefines nothing; no re-run rule; idempotent; not folded into the setup files.

BEGIN;

DO $reference_tenant_data_precheck$
BEGIN
  IF pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_upload_approval_keys(uuid)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_row_tenant_key_guard()') IS NULL
     OR pg_catalog.to_regclass('public.rag_attribute_definitions') IS NULL THEN
    RAISE EXCEPTION '1037: apply 1001, 1002 and 1003 first' USING ERRCODE = '55000';
  END IF;
END
$reference_tenant_data_precheck$;

-- Tables ---------------------------------------------------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.rag_reference_rule_sets (
  tenant_key text PRIMARY KEY,
  rules jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT rag_reference_rule_sets_version_check CHECK (version >= 1),
  CONSTRAINT rag_reference_rule_sets_rules_check CHECK (
    CASE
      WHEN pg_catalog.jsonb_typeof(rules) = 'object'
       AND pg_catalog.jsonb_typeof(rules -> 'key_template') = 'string'
       AND pg_catalog.jsonb_typeof(rules -> 'reference_patterns') = 'array'
       AND pg_catalog.jsonb_typeof(rules -> 'unit_patterns') = 'array'
        THEN pg_catalog.jsonb_array_length(rules -> 'reference_patterns') BETWEEN 1 AND 20
         AND pg_catalog.jsonb_array_length(rules -> 'unit_patterns') BETWEEN 1 AND 20
         AND pg_catalog.octet_length(rules::text) <= 65536
      ELSE false
    END
  )
);

CREATE TABLE IF NOT EXISTS public.rag_reference_aliases (
  tenant_key text NOT NULL,
  alias_norm text NOT NULL,
  doc_key text NOT NULL,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT rag_reference_aliases_pkey PRIMARY KEY (tenant_key, alias_norm, doc_key),
  CONSTRAINT rag_reference_aliases_alias_check CHECK (
    pg_catalog.length(alias_norm) BETWEEN 1 AND 200 AND alias_norm = pg_catalog.btrim(alias_norm) AND alias_norm !~ '[[:cntrl:]]'
  ),
  CONSTRAINT rag_reference_aliases_doc_key_check CHECK (
    pg_catalog.length(doc_key) BETWEEN 1 AND 200 AND doc_key = pg_catalog.btrim(doc_key) AND doc_key !~ '[[:cntrl:]]'
  )
);

ALTER TABLE public.rag_reference_rule_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rag_reference_aliases ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.rag_reference_rule_sets FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.rag_reference_aliases FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.rag_reference_rule_sets TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.rag_reference_aliases TO service_role;

DROP TRIGGER IF EXISTS rag_reference_rule_sets_tenant_key_guard ON public.rag_reference_rule_sets;
CREATE TRIGGER rag_reference_rule_sets_tenant_key_guard
  BEFORE INSERT OR UPDATE OF tenant_key ON public.rag_reference_rule_sets
  FOR EACH ROW EXECUTE FUNCTION public.rag_row_tenant_key_guard();

DROP TRIGGER IF EXISTS rag_reference_aliases_tenant_key_guard ON public.rag_reference_aliases;
CREATE TRIGGER rag_reference_aliases_tenant_key_guard
  BEFORE INSERT OR UPDATE OF tenant_key ON public.rag_reference_aliases
  FOR EACH ROW EXECUTE FUNCTION public.rag_row_tenant_key_guard();

-- Rule sets ------------------------------------------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.rag_reference_rule_sets_list(p_actor uuid, p_tenant_key text)
RETURNS TABLE (rules jsonb, version integer, rules_digest text, created_at timestamptz, updated_at timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $fn$
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_actor IS NULL OR NOT (p_tenant_key = ANY (public.rag_upload_approval_keys(p_actor))) THEN
    RETURN;
  END IF;
  RETURN QUERY
  SELECT r.rules, r.version, pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(r.rules::text, 'UTF8')), 'hex'),
         r.created_at, r.updated_at
  FROM public.rag_reference_rule_sets r
  WHERE r.tenant_key = p_tenant_key;
END
$fn$;

CREATE OR REPLACE FUNCTION public.rag_reference_rule_set_upsert(p_actor uuid, p_tenant_key text, p_rules jsonb)
RETURNS TABLE (rules jsonb, version integer, rules_digest text, changed boolean, created_at timestamptz, updated_at timestamptz)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_level constant text := '^[a-z][a-z0-9_]{0,23}$';
  v_template text;
  v_rest text;
  v_levels text[] := '{}'::text[];
  v_placeholder text;
  v_attribute text;
  v_list text;
  v_lists jsonb := '{}'::jsonb;
  v_entries jsonb;
  v_entry jsonb;
  v_names text[];
  v_patterns text[];
  v_name text;
  v_pattern text;
  v_flags text;
  v_rules jsonb;
  v_row public.rag_reference_rule_sets%ROWTYPE;
  v_now timestamptz := pg_catalog.clock_timestamp();
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_actor IS NULL OR NOT (p_tenant_key = ANY (public.rag_upload_approval_keys(p_actor))) THEN
    RAISE EXCEPTION 'not_admin' USING ERRCODE = '42501';
  END IF;

  IF p_rules IS NULL OR pg_catalog.jsonb_typeof(p_rules) <> 'object'
     OR EXISTS (
       SELECT 1 FROM pg_catalog.jsonb_object_keys(p_rules) AS k(key)
       WHERE k.key NOT IN ('key_template', 'document_key_attribute', 'reference_patterns', 'unit_patterns')
     )
     OR NOT (p_rules ?& ARRAY['key_template', 'document_key_attribute', 'reference_patterns', 'unit_patterns']) THEN
    RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = 'rules';
  END IF;

  -- Key template: starts with {doc}; 1 to 8 further levels, each named once and not doc; no brace outside a placeholder.
  IF pg_catalog.jsonb_typeof(p_rules -> 'key_template') <> 'string' THEN
    RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = 'key_template';
  END IF;
  v_template := p_rules ->> 'key_template';
  IF pg_catalog.length(v_template) NOT BETWEEN 1 AND 200 OR pg_catalog.left(v_template, 5) <> '{doc}' THEN
    RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = 'key_template';
  END IF;
  v_rest := pg_catalog.substr(v_template, 6);
  FOR v_placeholder IN SELECT m[1] FROM pg_catalog.regexp_matches(v_rest, '\{([^{}]*)\}', 'g') AS m LOOP
    IF v_placeholder !~ v_level OR v_placeholder = 'doc' OR v_placeholder = ANY (v_levels) THEN
      RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = 'key_template';
    END IF;
    v_levels := pg_catalog.array_append(v_levels, v_placeholder);
  END LOOP;
  IF pg_catalog.cardinality(v_levels) NOT BETWEEN 1 AND 8
     OR pg_catalog.strpos(pg_catalog.regexp_replace(v_rest, '\{[^{}]*\}', '', 'g'), '{') > 0
     OR pg_catalog.strpos(pg_catalog.regexp_replace(v_rest, '\{[^{}]*\}', '', 'g'), '}') > 0 THEN
    RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = 'key_template';
  END IF;

  -- Document-key attribute: an attribute definition of the tenant of type code or text.
  IF pg_catalog.jsonb_typeof(p_rules -> 'document_key_attribute') <> 'string'
     OR (p_rules ->> 'document_key_attribute') !~ '^[a-z][a-z0-9_]{0,39}$' THEN
    RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = 'document_key_attribute';
  END IF;
  v_attribute := p_rules ->> 'document_key_attribute';
  IF NOT EXISTS (
    SELECT 1 FROM public.rag_attribute_definitions d
    WHERE d.tenant_key = p_tenant_key AND d.key = v_attribute AND d.type IN ('code', 'text')
  ) THEN
    RAISE EXCEPTION 'unknown_attribute' USING ERRCODE = '22023', DETAIL = 'document_key_attribute';
  END IF;

  -- Pattern lists: entries { name, pattern, flags }; names and patterns unique within their list; flags u or iu (default u).
  FOREACH v_list IN ARRAY ARRAY['reference_patterns', 'unit_patterns'] LOOP
    IF pg_catalog.jsonb_typeof(p_rules -> v_list) <> 'array' OR pg_catalog.jsonb_array_length(p_rules -> v_list) < 1 THEN
      RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = v_list;
    END IF;
    IF pg_catalog.jsonb_array_length(p_rules -> v_list) > 20 THEN
      RAISE EXCEPTION 'limit_reached' USING ERRCODE = '54000', DETAIL = v_list;
    END IF;
    v_entries := '[]'::jsonb;
    v_names := '{}'::text[];
    v_patterns := '{}'::text[];
    FOR v_entry IN SELECT e.value FROM pg_catalog.jsonb_array_elements(p_rules -> v_list) WITH ORDINALITY AS e(value, ord) ORDER BY e.ord LOOP
      IF pg_catalog.jsonb_typeof(v_entry) <> 'object' OR EXISTS (
        SELECT 1 FROM pg_catalog.jsonb_object_keys(v_entry) AS k(key) WHERE k.key NOT IN ('name', 'pattern', 'flags')
      ) THEN
        RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = v_list;
      END IF;
      IF pg_catalog.jsonb_typeof(v_entry -> 'name') IS DISTINCT FROM 'string' THEN
        RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = 'name';
      END IF;
      v_name := v_entry ->> 'name';
      IF pg_catalog.length(v_name) NOT BETWEEN 1 AND 80 OR v_name = ANY (v_names) THEN
        RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = 'name';
      END IF;
      v_names := pg_catalog.array_append(v_names, v_name);
      IF pg_catalog.jsonb_typeof(v_entry -> 'pattern') IS DISTINCT FROM 'string' THEN
        RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = 'pattern';
      END IF;
      v_pattern := v_entry ->> 'pattern';
      IF pg_catalog.length(v_pattern) NOT BETWEEN 1 AND 200 OR v_pattern = ANY (v_patterns) THEN
        RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = 'pattern';
      END IF;
      v_patterns := pg_catalog.array_append(v_patterns, v_pattern);
      IF COALESCE(pg_catalog.jsonb_typeof(v_entry -> 'flags'), 'string') <> 'string' THEN
        RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = 'flags';
      END IF;
      v_flags := COALESCE(v_entry ->> 'flags', 'u');
      IF v_flags NOT IN ('u', 'iu') THEN
        RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = 'flags';
      END IF;
      v_entries := v_entries || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('name', v_name, 'pattern', v_pattern, 'flags', v_flags));
    END LOOP;
    v_lists := v_lists || pg_catalog.jsonb_build_object(v_list, v_entries);
  END LOOP;

  v_rules := pg_catalog.jsonb_build_object(
    'key_template', v_template,
    'document_key_attribute', v_attribute,
    'reference_patterns', v_lists -> 'reference_patterns',
    'unit_patterns', v_lists -> 'unit_patterns'
  );
  IF pg_catalog.octet_length(v_rules::text) > 65536 THEN
    RAISE EXCEPTION 'limit_reached' USING ERRCODE = '54000', DETAIL = 'rules';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('rag_reference_rule_sets|' || p_tenant_key, 0));

  SELECT * INTO v_row FROM public.rag_reference_rule_sets r WHERE r.tenant_key = p_tenant_key FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.rag_reference_rule_sets AS r (tenant_key, rules, version, created_by, created_at, updated_by, updated_at)
    VALUES (p_tenant_key, v_rules, 1, p_actor, v_now, p_actor, v_now)
    RETURNING r.* INTO v_row;
    changed := true;
  ELSIF v_row.rules = v_rules THEN
    changed := false;
  ELSE
    UPDATE public.rag_reference_rule_sets AS r
       SET rules = v_rules,
           version = r.version + 1,
           updated_by = p_actor,
           updated_at = GREATEST(v_now, r.updated_at + interval '1 microsecond')
     WHERE r.tenant_key = p_tenant_key
    RETURNING r.* INTO v_row;
    changed := true;
  END IF;

  rules := v_row.rules;
  version := v_row.version;
  rules_digest := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_row.rules::text, 'UTF8')), 'hex');
  created_at := v_row.created_at;
  updated_at := v_row.updated_at;
  RETURN NEXT;
END
$fn$;

CREATE OR REPLACE FUNCTION public.rag_reference_rule_set_delete(p_actor uuid, p_tenant_key text)
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_version integer;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_actor IS NULL OR NOT (p_tenant_key = ANY (public.rag_upload_approval_keys(p_actor))) THEN
    RAISE EXCEPTION 'not_admin' USING ERRCODE = '42501';
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('rag_reference_rule_sets|' || p_tenant_key, 0));
  DELETE FROM public.rag_reference_rule_sets r
   WHERE r.tenant_key = p_tenant_key
  RETURNING r.version INTO v_version;
  IF v_version IS NULL THEN
    RAISE EXCEPTION 'not_found' USING ERRCODE = 'P0002';
  END IF;
  RETURN v_version;
END
$fn$;

-- Aliases --------------------------------------------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.rag_reference_aliases_list(
  p_actor uuid,
  p_tenant_key text,
  p_after_alias text DEFAULT NULL,
  p_after_doc_key text DEFAULT NULL,
  p_limit integer DEFAULT 500
)
RETURNS TABLE (alias text, doc_key text, created_at timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $fn$
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF (p_after_alias IS NULL) <> (p_after_doc_key IS NULL) THEN
    RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = 'cursor';
  END IF;
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 1000 THEN
    RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = 'limit';
  END IF;
  IF p_actor IS NULL OR NOT (p_tenant_key = ANY (public.rag_upload_approval_keys(p_actor))) THEN
    RETURN;
  END IF;
  RETURN QUERY
  SELECT a.alias_norm, a.doc_key, a.created_at
  FROM public.rag_reference_aliases a
  WHERE a.tenant_key = p_tenant_key
    AND (
      p_after_alias IS NULL
      OR a.alias_norm COLLATE "C" > p_after_alias COLLATE "C"
      OR (a.alias_norm COLLATE "C" = p_after_alias COLLATE "C" AND a.doc_key COLLATE "C" > p_after_doc_key COLLATE "C")
    )
  ORDER BY a.alias_norm COLLATE "C", a.doc_key COLLATE "C"
  LIMIT p_limit;
END
$fn$;

CREATE OR REPLACE FUNCTION public.rag_reference_alias_upsert(p_actor uuid, p_tenant_key text, p_rows jsonb, p_dry_run boolean DEFAULT false)
RETURNS TABLE (received integer, inserted integer, existing integer, ambiguous integer, stored_before integer, stored_after integer)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_aliases text[];
  v_doc_keys text[];
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_actor IS NULL OR NOT (p_tenant_key = ANY (public.rag_upload_approval_keys(p_actor))) THEN
    RAISE EXCEPTION 'not_admin' USING ERRCODE = '42501';
  END IF;
  IF p_rows IS NULL OR pg_catalog.jsonb_typeof(p_rows) <> 'array' OR pg_catalog.jsonb_array_length(p_rows) > 1000 THEN
    RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = 'aliases';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.jsonb_array_elements(p_rows) AS e(value)
    WHERE pg_catalog.jsonb_typeof(e.value) <> 'object'
       OR EXISTS (SELECT 1 FROM pg_catalog.jsonb_object_keys(e.value) AS k(key) WHERE k.key NOT IN ('alias', 'doc_key'))
       OR pg_catalog.jsonb_typeof(e.value -> 'alias') IS DISTINCT FROM 'string'
       OR pg_catalog.jsonb_typeof(e.value -> 'doc_key') IS DISTINCT FROM 'string'
       OR pg_catalog.length(e.value ->> 'alias') NOT BETWEEN 1 AND 200
       OR pg_catalog.length(e.value ->> 'doc_key') NOT BETWEEN 1 AND 200
       OR (e.value ->> 'alias') <> pg_catalog.btrim(e.value ->> 'alias')
       OR (e.value ->> 'doc_key') <> pg_catalog.btrim(e.value ->> 'doc_key')
       OR (e.value ->> 'alias') ~ '[[:cntrl:]]'
       OR (e.value ->> 'doc_key') ~ '[[:cntrl:]]'
  ) THEN
    RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = 'aliases';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('rag_reference_aliases|' || p_tenant_key, 0));

  SELECT COALESCE(pg_catalog.array_agg(d.alias_norm ORDER BY d.alias_norm, d.doc_key), '{}'::text[]),
         COALESCE(pg_catalog.array_agg(d.doc_key ORDER BY d.alias_norm, d.doc_key), '{}'::text[])
    INTO v_aliases, v_doc_keys
  FROM (
    SELECT DISTINCT e.value ->> 'alias' AS alias_norm, e.value ->> 'doc_key' AS doc_key
    FROM pg_catalog.jsonb_array_elements(p_rows) AS e(value)
  ) d;
  received := pg_catalog.cardinality(v_aliases);

  SELECT pg_catalog.count(*)::integer INTO stored_before FROM public.rag_reference_aliases a WHERE a.tenant_key = p_tenant_key;
  SELECT pg_catalog.count(*)::integer INTO inserted
  FROM unnest(v_aliases, v_doc_keys) AS b(alias_norm, doc_key)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.rag_reference_aliases a WHERE a.tenant_key = p_tenant_key AND a.alias_norm = b.alias_norm AND a.doc_key = b.doc_key
  );
  existing := received - inserted;
  SELECT pg_catalog.count(*)::integer INTO ambiguous
  FROM (
    SELECT u.alias_norm
    FROM (
      SELECT b.alias_norm, b.doc_key FROM unnest(v_aliases, v_doc_keys) AS b(alias_norm, doc_key)
      UNION
      SELECT a.alias_norm, a.doc_key FROM public.rag_reference_aliases a
      WHERE a.tenant_key = p_tenant_key AND a.alias_norm = ANY (v_aliases)
    ) u
    GROUP BY u.alias_norm
    HAVING pg_catalog.count(*) >= 2
  ) amb;
  stored_after := stored_before + inserted;

  IF NOT COALESCE(p_dry_run, false) THEN
    IF stored_after > 5000 THEN
      RAISE EXCEPTION 'limit_reached' USING ERRCODE = '54000', DETAIL = 'aliases';
    END IF;
    INSERT INTO public.rag_reference_aliases (tenant_key, alias_norm, doc_key, created_by)
    SELECT p_tenant_key, b.alias_norm, b.doc_key, p_actor FROM unnest(v_aliases, v_doc_keys) AS b(alias_norm, doc_key)
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEXT;
END
$fn$;

CREATE OR REPLACE FUNCTION public.rag_reference_alias_delete(p_actor uuid, p_tenant_key text, p_alias text, p_doc_key text DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_count integer;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_actor IS NULL OR NOT (p_tenant_key = ANY (public.rag_upload_approval_keys(p_actor))) THEN
    RAISE EXCEPTION 'not_admin' USING ERRCODE = '42501';
  END IF;
  IF p_alias IS NULL THEN
    RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023', DETAIL = 'alias';
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('rag_reference_aliases|' || p_tenant_key, 0));
  DELETE FROM public.rag_reference_aliases a
   WHERE a.tenant_key = p_tenant_key AND a.alias_norm = p_alias AND (p_doc_key IS NULL OR a.doc_key = p_doc_key);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count = 0 THEN
    RAISE EXCEPTION 'not_found' USING ERRCODE = 'P0002';
  END IF;
  RETURN v_count;
END
$fn$;

-- Pipeline read --------------------------------------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.rag_reference_rules_for(p_tenant_key text, p_with_aliases boolean DEFAULT false)
RETURNS TABLE (rules jsonb, version integer, rules_digest text, alias_count integer, aliases_digest text, aliases jsonb)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $fn$
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  RETURN QUERY
  SELECT r.rules,
         r.version,
         pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(r.rules::text, 'UTF8')), 'hex'),
         agg.n,
         pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(agg.body, 'UTF8')), 'hex'),
         CASE WHEN COALESCE(p_with_aliases, false) THEN agg.pairs ELSE NULL END
  FROM public.rag_reference_rule_sets r
  CROSS JOIN LATERAL (
    SELECT pg_catalog.count(*)::integer AS n,
           COALESCE(
             pg_catalog.string_agg(a.alias_norm || E'\t' || a.doc_key, E'\n' ORDER BY a.alias_norm COLLATE "C", a.doc_key COLLATE "C"),
             ''
           ) AS body,
           COALESCE(
             pg_catalog.jsonb_agg(pg_catalog.jsonb_build_array(a.alias_norm, a.doc_key) ORDER BY a.alias_norm COLLATE "C", a.doc_key COLLATE "C"),
             '[]'::jsonb
           ) AS pairs
    FROM public.rag_reference_aliases a
    WHERE a.tenant_key = p_tenant_key
  ) agg
  WHERE r.tenant_key = p_tenant_key;
END
$fn$;

-- Tenant-data delete ---------------------------------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.rag_reference_tenant_data_delete(p_tenant_key text)
RETURNS TABLE (relation text, deleted bigint)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_count bigint;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);

  DELETE FROM public.rag_reference_rule_sets t WHERE t.tenant_key = p_tenant_key;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  relation := 'rag_reference_rule_sets'; deleted := v_count; RETURN NEXT;

  DELETE FROM public.rag_reference_aliases t WHERE t.tenant_key = p_tenant_key;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  relation := 'rag_reference_aliases'; deleted := v_count; RETURN NEXT;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_reference_rule_sets_list(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_reference_rule_sets_list(uuid, text) TO service_role;
REVOKE ALL ON FUNCTION public.rag_reference_rule_set_upsert(uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_reference_rule_set_upsert(uuid, text, jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.rag_reference_rule_set_delete(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_reference_rule_set_delete(uuid, text) TO service_role;
REVOKE ALL ON FUNCTION public.rag_reference_aliases_list(uuid, text, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_reference_aliases_list(uuid, text, text, text, integer) TO service_role;
REVOKE ALL ON FUNCTION public.rag_reference_alias_upsert(uuid, text, jsonb, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_reference_alias_upsert(uuid, text, jsonb, boolean) TO service_role;
REVOKE ALL ON FUNCTION public.rag_reference_alias_delete(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_reference_alias_delete(uuid, text, text, text) TO service_role;
REVOKE ALL ON FUNCTION public.rag_reference_rules_for(text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_reference_rules_for(text, boolean) TO service_role;
REVOKE ALL ON FUNCTION public.rag_reference_tenant_data_delete(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_reference_tenant_data_delete(text) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
