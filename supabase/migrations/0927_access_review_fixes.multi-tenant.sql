-- 0927 (multi-tenant): restrictive client write policies for access groups (04.3-REVIEW.md, H2).
-- The 0926 policies cover SELECT only, and Postgres applies SELECT policies to an UPDATE or DELETE only when its WHERE or RETURNING reads
-- the table. An unfiltered PostgREST PATCH of documents.organization_id could move restricted rows into an organization the caller owns,
-- where the admin bypass then shows them. rag_access_groups_restrict_update and rag_access_groups_restrict_delete on documents,
-- document_chunks and document_parents, TO anon, authenticated, apply the 0926 predicate to the rows an UPDATE or DELETE touches: a row
-- outside the caller's keys is neither changed nor removed while enforcement is on. The admin bypass reads the row's own organization, so a
-- row may only be moved out of an organization by that organization's owner or admin. Restrictive policies only narrow access; no existing
-- policy changes, and the service role is unaffected. Needs 0926 (common) for the helpers. Idempotent: DROP POLICY IF EXISTS then CREATE.

BEGIN;

DROP POLICY IF EXISTS rag_access_groups_restrict_update ON public.documents;
CREATE POLICY rag_access_groups_restrict_update ON public.documents
  AS RESTRICTIVE FOR UPDATE TO anon, authenticated
  USING (
    (SELECT public.rag_access_enforced()) IS NOT TRUE
    OR access_groups OPERATOR(pg_catalog.&&) (SELECT public.rag_caller_access_keys())
    OR (organization_id IS NOT NULL AND public.is_org_admin(organization_id))
  );

DROP POLICY IF EXISTS rag_access_groups_restrict_delete ON public.documents;
CREATE POLICY rag_access_groups_restrict_delete ON public.documents
  AS RESTRICTIVE FOR DELETE TO anon, authenticated
  USING (
    (SELECT public.rag_access_enforced()) IS NOT TRUE
    OR access_groups OPERATOR(pg_catalog.&&) (SELECT public.rag_caller_access_keys())
    OR (organization_id IS NOT NULL AND public.is_org_admin(organization_id))
  );

DROP POLICY IF EXISTS rag_access_groups_restrict_update ON public.document_chunks;
CREATE POLICY rag_access_groups_restrict_update ON public.document_chunks
  AS RESTRICTIVE FOR UPDATE TO anon, authenticated
  USING (
    (SELECT public.rag_access_enforced()) IS NOT TRUE
    OR access_groups OPERATOR(pg_catalog.&&) (SELECT public.rag_caller_access_keys())
    OR (organization_id IS NOT NULL AND public.is_org_admin(organization_id))
  );

DROP POLICY IF EXISTS rag_access_groups_restrict_delete ON public.document_chunks;
CREATE POLICY rag_access_groups_restrict_delete ON public.document_chunks
  AS RESTRICTIVE FOR DELETE TO anon, authenticated
  USING (
    (SELECT public.rag_access_enforced()) IS NOT TRUE
    OR access_groups OPERATOR(pg_catalog.&&) (SELECT public.rag_caller_access_keys())
    OR (organization_id IS NOT NULL AND public.is_org_admin(organization_id))
  );

DROP POLICY IF EXISTS rag_access_groups_restrict_update ON public.document_parents;
CREATE POLICY rag_access_groups_restrict_update ON public.document_parents
  AS RESTRICTIVE FOR UPDATE TO anon, authenticated
  USING (
    (SELECT public.rag_access_enforced()) IS NOT TRUE
    OR access_groups OPERATOR(pg_catalog.&&) (SELECT public.rag_caller_access_keys())
    OR (organization_id IS NOT NULL AND public.is_org_admin(organization_id))
  );

DROP POLICY IF EXISTS rag_access_groups_restrict_delete ON public.document_parents;
CREATE POLICY rag_access_groups_restrict_delete ON public.document_parents
  AS RESTRICTIVE FOR DELETE TO anon, authenticated
  USING (
    (SELECT public.rag_access_enforced()) IS NOT TRUE
    OR access_groups OPERATOR(pg_catalog.&&) (SELECT public.rag_caller_access_keys())
    OR (organization_id IS NOT NULL AND public.is_org_admin(organization_id))
  );

NOTIFY pgrst, 'reload schema';

COMMIT;
