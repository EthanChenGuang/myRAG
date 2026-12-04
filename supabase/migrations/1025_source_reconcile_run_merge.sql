-- 1025: one open paused run per connection (Phase 6.3, owner decision D-06.3-09, 2026-12-04).
-- Redefines rag_source_reconcile_run_record (0721) with the same signature, grants and checks. An awaiting_confirmation record for a
-- connection that already has an unexpired share-pause awaiting run (pause_reason not purge_daily_cap; the 0729 cap hold is never a
-- merge target) of the same tenant no longer inserts a second run: the new candidate file ids
-- are merged into the open run (its ids first, then the new ones not yet present, capped at 2000), candidate_count becomes the
-- largest of the stored count, the passed count and the merged cardinality, total_count and listed_count take the newest values, and
-- the open run's id and unchanged expires_at are returned (a merge never extends the 24-hour confirmation window). The caller
-- re-guards the merged set against the delete share before recording (src/lib/nango/source-deletions.ts guardListingRemoval).
-- Every other status inserts a run exactly as 0721 did. SECURITY DEFINER, empty search_path, executable by service_role only.
-- Re-run notes: re-running 0721 puts back the inserting body; re-run this file after it, then 0410. Idempotent; not folded into the
-- setup files. Needs 0729 (pause_reason).

BEGIN;

CREATE OR REPLACE FUNCTION public.rag_source_reconcile_run_record(
  p_tenant_key text,
  p_connection_id uuid,
  p_origin text,
  p_status text,
  p_counts jsonb,
  p_candidate_file_ids text[]
)
RETURNS TABLE (run_id uuid, expires_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_counts jsonb := COALESCE(p_counts, '{}'::jsonb);
  v_ids text[] := COALESCE(p_candidate_file_ids, '{}'::text[]);
  v_owner uuid;
  v_listed integer;
  v_total integer;
  v_candidates integer;
  v_error text;
  v_key text;
  v_run uuid;
  v_created timestamptz := now();
  v_expires timestamptz;
  v_open public.rag_source_reconcile_runs%ROWTYPE;
  v_merged text[];
BEGIN
  PERFORM public.rag_ingest_assert_tenant_key(p_tenant_key);

  IF p_connection_id IS NULL
     OR p_origin IS NULL OR p_origin NOT IN ('sync', 'scheduled', 'change_feed', 'admin')
     OR p_status IS NULL OR p_status NOT IN ('completed', 'incomplete', 'failed', 'awaiting_confirmation')
     OR jsonb_typeof(v_counts) <> 'object' THEN
    RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023';
  END IF;
  FOREACH v_key IN ARRAY ARRAY['listed', 'total', 'candidates'] LOOP
    IF v_counts ? v_key AND (
      jsonb_typeof(v_counts -> v_key) <> 'number'
      OR (v_counts ->> v_key) !~ '^[0-9]{1,9}$'
    ) THEN
      RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023';
    END IF;
  END LOOP;
  IF v_counts ? 'error_code' AND (
    jsonb_typeof(v_counts -> 'error_code') <> 'string'
    OR (v_counts ->> 'error_code') !~ '^[a-z0-9_]{1,64}$'
  ) THEN
    RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023';
  END IF;
  IF cardinality(v_ids) > 2000 OR EXISTS (
    SELECT 1 FROM unnest(v_ids) AS f(file_id) WHERE f.file_id IS NULL OR f.file_id = '' OR length(f.file_id) > 512
  ) THEN
    RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023';
  END IF;

  SELECT c.user_id INTO v_owner FROM public.nango_connections c WHERE c.id = p_connection_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_found';
  END IF;
  IF public.rag_nango_owner_tenant_key(v_owner) IS DISTINCT FROM p_tenant_key THEN
    RAISE EXCEPTION 'tenant_mismatch';
  END IF;

  v_listed := (v_counts ->> 'listed')::integer;
  v_total := (v_counts ->> 'total')::integer;
  v_candidates := COALESCE((v_counts ->> 'candidates')::integer, cardinality(v_ids));
  v_error := v_counts ->> 'error_code';
  IF p_status = 'awaiting_confirmation' THEN
    v_expires := v_created + interval '24 hours';
  END IF;

  UPDATE public.rag_source_reconcile_runs r
     SET status = 'expired'
   WHERE r.connection_id = p_connection_id AND r.status = 'awaiting_confirmation' AND r.expires_at <= now();

  IF p_status = 'awaiting_confirmation' THEN
    SELECT r.* INTO v_open
      FROM public.rag_source_reconcile_runs r
     WHERE r.connection_id = p_connection_id
       AND r.tenant_key = p_tenant_key
       AND r.status = 'awaiting_confirmation'
       AND r.pause_reason IS DISTINCT FROM 'purge_daily_cap'
       AND r.expires_at > now()
     ORDER BY r.created_at DESC, r.id DESC
     LIMIT 1
     FOR UPDATE;
    IF FOUND THEN
      SELECT COALESCE(array_agg(m.file_id ORDER BY m.src, m.ord), '{}'::text[]) INTO v_merged
        FROM (
          SELECT u.file_id, u.src, u.ord
            FROM (
              SELECT DISTINCT ON (a.file_id) a.file_id, a.src, a.ord
                FROM (
                  SELECT e.file_id, 0 AS src, e.ord FROM unnest(v_open.candidate_file_ids) WITH ORDINALITY AS e(file_id, ord)
                  UNION ALL
                  SELECT n.file_id, 1 AS src, n.ord FROM unnest(v_ids) WITH ORDINALITY AS n(file_id, ord)
                ) a
               ORDER BY a.file_id, a.src, a.ord
            ) u
           ORDER BY u.src, u.ord
           LIMIT 2000
        ) m;
      UPDATE public.rag_source_reconcile_runs r
         SET candidate_file_ids = v_merged,
             candidate_count = GREATEST(r.candidate_count, v_candidates, cardinality(v_merged)),
             total_count = COALESCE(v_total, r.total_count),
             listed_count = COALESCE(v_listed, r.listed_count)
       WHERE r.id = v_open.id;
      UPDATE public.nango_connections c
         SET last_reconcile_status = 'paused'
       WHERE c.id = p_connection_id;
      RETURN QUERY SELECT v_open.id, v_open.expires_at;
      RETURN;
    END IF;
  END IF;

  INSERT INTO public.rag_source_reconcile_runs (
    connection_id, tenant_key, origin, status, listed_count, total_count, candidate_count,
    candidate_file_ids, error_code, created_at, expires_at
  ) VALUES (
    p_connection_id, p_tenant_key, p_origin, p_status, v_listed, v_total, v_candidates,
    v_ids, v_error, v_created, v_expires
  )
  RETURNING id INTO v_run;

  IF p_status = 'completed' AND p_origin IN ('sync', 'scheduled') THEN
    UPDATE public.nango_connections c
       SET last_full_reconcile_at = now(), last_reconcile_status = 'ok'
     WHERE c.id = p_connection_id;
  ELSIF p_status IN ('incomplete', 'failed') THEN
    UPDATE public.nango_connections c
       SET last_reconcile_status = p_status
     WHERE c.id = p_connection_id;
  ELSIF p_status = 'awaiting_confirmation' THEN
    UPDATE public.nango_connections c
       SET last_reconcile_status = 'paused'
     WHERE c.id = p_connection_id;
  END IF;

  RETURN QUERY SELECT v_run, v_expires;
END;
$$;

REVOKE ALL ON FUNCTION public.rag_source_reconcile_run_record(text, uuid, text, text, jsonb, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_source_reconcile_run_record(text, uuid, text, text, jsonb, text[]) TO service_role;

COMMIT;
