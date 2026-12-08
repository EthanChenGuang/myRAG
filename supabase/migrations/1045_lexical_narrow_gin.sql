-- 1045 (quick-lexical-partial-gin, medical performance list item 4): a narrower GIN index for the lexical legs.
-- idx_document_chunks_lexical_tsv (0401) is a GIN index over lexical_tsv alone, across every tenant and chunking profile. Both lexical
-- legs (hybrid_search_chunks, 1043 body; rag_bm25_search_chunks, 1043 body) filter on c.tenant_key = $2,
-- c.chunking_profile_id = ANY (<live profiles>) and c.lexical_tsv @@ <one-term or OR tsquery>, but with that index only the tsquery is an
-- index condition: a common term is looked up for every tenant, and every matching row of the other tenants is fetched from the heap and
-- thrown away by the filter. On a project with a few tenants of one profile (medical: legacy only, about 50k rows, 3 tenants) a frequent
-- term costs heap fetches across all of them.
-- This file adds idx_document_chunks_lexical_tenant_profile, a btree_gin composite GIN index over (tenant_key, chunking_profile_id,
-- lexical_tsv) WHERE lexical_tsv IS NOT NULL. A bitmap index scan then takes all three as index conditions (= on tenant_key, = ANY on
-- chunking_profile_id, which bitmap scans expand per element, and @@ on lexical_tsv), so only the caller's tenant and live profiles come
-- back from the index. A partial GIN index on chunking_profile_id = 'legacy' was not chosen: on an all-legacy project it is the old
-- index again and narrows nothing, and it is not used for a non-legacy profile.
-- The predicate lexical_tsv IS NOT NULL is implied by the strict @@ in both legs, so the index serves them and leaves out rows that have
-- no lexical text. No function is redefined: the query text, rows, ranks and scores are unchanged (the planner only gets a cheaper
-- path). The index names neither is_current nor status (1033 rule), so the publish flip stays HOT.
-- btree_gin (contrib, available on Supabase) provides the GIN operator classes for text; it is created in schema extensions where that
-- schema exists (Supabase), else in the current schema. Index creation picks the default operator class whatever schema holds it.
-- The old index is kept: dropping it is an operator step after the new one is seen in use (OWNER-APPLY.md of the quick task).
-- Live databases: CREATE INDEX below takes a SHARE lock on document_chunks (writes wait) for the length of the build. On a live table
-- build it first with CREATE INDEX CONCURRENTLY under the same name and definition (see the OWNER-APPLY.md of the quick task); this file
-- then finds the name and skips it. An INVALID index of that name (a failed concurrent build) is dropped and built again here.
-- Common file (both deployment modes); idempotent; not folded into the setup files; no re-run rule (redefines nothing).

BEGIN;

DO $lexical_narrow_gin_precheck$
BEGIN
  IF pg_catalog.to_regclass('public.document_chunks') IS NULL THEN
    RAISE EXCEPTION '1045: apply the setup file first' USING ERRCODE = '55000';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_attribute a
                 WHERE a.attrelid = 'public.document_chunks'::regclass AND a.attname = 'lexical_tsv' AND NOT a.attisdropped)
     OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_attribute a
                    WHERE a.attrelid = 'public.document_chunks'::regclass AND a.attname = 'chunking_profile_id' AND NOT a.attisdropped) THEN
    RAISE EXCEPTION '1045: apply the lexical (0401) and chunking profile migrations first' USING ERRCODE = '55000';
  END IF;
END
$lexical_narrow_gin_precheck$;

DO $lexical_narrow_gin_extension$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_extension e WHERE e.extname = 'btree_gin') THEN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_namespace n WHERE n.nspname = 'extensions') THEN
      CREATE EXTENSION IF NOT EXISTS btree_gin WITH SCHEMA extensions;
    ELSE
      CREATE EXTENSION IF NOT EXISTS btree_gin;
    END IF;
  END IF;
END
$lexical_narrow_gin_extension$;

DO $lexical_narrow_gin_index$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_index i
             WHERE i.indexrelid = pg_catalog.to_regclass('public.idx_document_chunks_lexical_tenant_profile') AND NOT i.indisvalid) THEN
    DROP INDEX public.idx_document_chunks_lexical_tenant_profile;
  END IF;
  CREATE INDEX IF NOT EXISTS idx_document_chunks_lexical_tenant_profile ON public.document_chunks
    USING gin (tenant_key, chunking_profile_id, lexical_tsv) WHERE lexical_tsv IS NOT NULL;
END
$lexical_narrow_gin_index$;

COMMIT;
