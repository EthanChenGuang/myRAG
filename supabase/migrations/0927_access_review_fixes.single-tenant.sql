-- 0927 (single-tenant): restrictive client write policies for access groups (04.3-REVIEW.md, H2).
-- The 0926 policies cover SELECT only; an UPDATE or DELETE without a WHERE that reads the table skips them. rag_access_groups_restrict_update
-- and rag_access_groups_restrict_delete on documents, document_chunks and document_parents, TO anon, authenticated, apply the 0926 predicate
-- (enforcement off, the caller's keys, or an admin of the one tenant) to the rows an UPDATE or DELETE touches. Restrictive policies only
-- narrow access; no existing policy changes, and the service role is unaffected. Needs 0926 (common and single-tenant) for the helpers.
-- Idempotent: DROP POLICY IF EXISTS then CREATE.

BEGIN;

DROP POLICY IF EXISTS rag_access_groups_restrict_update ON public.documents;
CREATE POLICY rag_access_groups_restrict_update ON public.documents
  AS RESTRICTIVE FOR UPDATE TO anon, authenticated
  USING (
    (SELECT public.rag_access_enforced()) IS NOT TRUE
    OR access_groups OPERATOR(pg_catalog.&&) (SELECT public.rag_caller_access_keys())
    OR (SELECT public.rag_caller_is_access_admin())
  );

DROP POLICY IF EXISTS rag_access_groups_restrict_delete ON public.documents;
CREATE POLICY rag_access_groups_restrict_delete ON public.documents
  AS RESTRICTIVE FOR DELETE TO anon, authenticated
  USING (
    (SELECT public.rag_access_enforced()) IS NOT TRUE
    OR access_groups OPERATOR(pg_catalog.&&) (SELECT public.rag_caller_access_keys())
    OR (SELECT public.rag_caller_is_access_admin())
  );

DROP POLICY IF EXISTS rag_access_groups_restrict_update ON public.document_chunks;
CREATE POLICY rag_access_groups_restrict_update ON public.document_chunks
  AS RESTRICTIVE FOR UPDATE TO anon, authenticated
  USING (
    (SELECT public.rag_access_enforced()) IS NOT TRUE
    OR access_groups OPERATOR(pg_catalog.&&) (SELECT public.rag_caller_access_keys())
    OR (SELECT public.rag_caller_is_access_admin())
  );

DROP POLICY IF EXISTS rag_access_groups_restrict_delete ON public.document_chunks;
CREATE POLICY rag_access_groups_restrict_delete ON public.document_chunks
  AS RESTRICTIVE FOR DELETE TO anon, authenticated
  USING (
    (SELECT public.rag_access_enforced()) IS NOT TRUE
    OR access_groups OPERATOR(pg_catalog.&&) (SELECT public.rag_caller_access_keys())
    OR (SELECT public.rag_caller_is_access_admin())
  );

DROP POLICY IF EXISTS rag_access_groups_restrict_update ON public.document_parents;
CREATE POLICY rag_access_groups_restrict_update ON public.document_parents
  AS RESTRICTIVE FOR UPDATE TO anon, authenticated
  USING (
    (SELECT public.rag_access_enforced()) IS NOT TRUE
    OR access_groups OPERATOR(pg_catalog.&&) (SELECT public.rag_caller_access_keys())
    OR (SELECT public.rag_caller_is_access_admin())
  );

DROP POLICY IF EXISTS rag_access_groups_restrict_delete ON public.document_parents;
CREATE POLICY rag_access_groups_restrict_delete ON public.document_parents
  AS RESTRICTIVE FOR DELETE TO anon, authenticated
  USING (
    (SELECT public.rag_access_enforced()) IS NOT TRUE
    OR access_groups OPERATOR(pg_catalog.&&) (SELECT public.rag_caller_access_keys())
    OR (SELECT public.rag_caller_is_access_admin())
  );

NOTIFY pgrst, 'reload schema';

COMMIT;
