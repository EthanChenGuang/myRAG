-- train83-live.sql: merge train 83 (PR "Merge train 83: whole-version writer timeouts (1032)"). Owner desk only; not run by the builder.
-- Targets: legal (qxtrsysycjypvnamozzt) and finance (muqcvcufvtfwhmrhqdjc); both already have 1028-1031, so step (0) should read
-- has_1031 true, has_0744 true, has_0809 true, has_1032 false.
-- Medical: NOT a target of this file. It has none of 1028-1032; apply 1028, 1029, 1030, 1031 (in order) first, then this file.
-- Deploy order: this SQL first, then the app built from the train 83 merge commit.
-- Below: train-live.sql of fix/whole-version-writer-timeouts, unchanged (its section (1) is 1032 verbatim; checked by diff on train 83).

-- train-live.sql: migration 1032 (whole-version writer timeouts, paged rebuild activation, rollback and rollout sync) for any project.
-- Owner desk only; prepared by debug session whole-version-writer-timeouts (REVIEW HR-01, HR-02 of large-version-publish-timeout), NOT
-- run by it. Apply after branch fix/whole-version-writer-timeouts is merged to main. Run it as one script through the Management API
-- (postgres role) or the SQL editor.
--
-- What it changes: proconfig (statement_timeout 60 s) of 14 existing functions; the bodies of rag_rebuild_activate, rag_rebuild_rollback,
-- rag_rollout_rebuild_publish_tenant, rag_rollout_rebuild_restore_tenant, rag_rollout_rebuild_sync and rag_rollout_set_tenant (0809 and
-- 0744 bodies plus a page budget); four new service-role functions (rag_rebuild_page_begin, rag_rebuild_page_room, rag_rebuild_page_spend,
-- rag_rollout_rebuild_sync_page). No table, role setting or data change.
--
-- Deploy order: this SQL first, then the app of the same merge, with no rebuild activation, rebuild rollback or rebuild_run rollout action
-- in between. The app half calls rag_rollout_rebuild_sync_page after rollout actions, which an older database does not have. In the gap,
-- an older app activates, rolls back or syncs only the first page (1000 chunk rows) of a larger run and reports that page; nothing is
-- lost, and calling the action again after the app deploy continues it. Runs of up to 1000 chunk rows behave exactly as before.
--
-- Order: (0) precondition check; (1) 1032 verbatim; (2) read-only checks.
--
-- Re-run rule: after re-running 0358, 0425, 0744, 0804, 0805, 0806, 0809, 0923, 0925 (then 1012), 0927, 1005 or a setup file, re-run 1032
-- (after 1031 when both run).
--
-- PostgREST 12.2 or later is needed for the 60 s to apply to direct RPC calls (legal: 17.1, checked on train 80). Paging does not depend on
-- it. An operator may run activation from SQL with a larger page, for example: SET rag.rebuild_page_chunks = '5000'; then
-- SELECT * FROM rag_rebuild_activate('<run id>', 'operator'); repeated until no row has outcome 'more' (the SQL editor's own timeout applies).

-- (0) precondition, read-only. Expected: has_1031 true, has_0744 true, has_0809 true, has_1032 false.
SELECT EXISTS (SELECT 1 FROM unnest((SELECT proconfig FROM pg_proc WHERE oid = 'public.rag_publish_document_version(uuid,text)'::regprocedure)) c
                WHERE c = 'statement_timeout=60s') AS has_1031,
       to_regprocedure('public.rag_rollout_rebuild_sync(uuid)') IS NOT NULL AS has_0744,
       to_regprocedure('public.rag_rebuild_activate(uuid,text)') IS NOT NULL AS has_0809,
       to_regprocedure('public.rag_rollout_rebuild_sync_page(uuid)') IS NOT NULL AS has_1032;
-- If has_1031, has_0744 or has_0809 is false, stop and report to the orchestrator. has_1032 true means it was applied already; applying
-- again is harmless (idempotent).

-- (1) migration 1032, verbatim from supabase/migrations/1032_whole_version_writer_timeouts.sql
-- 1032: the whole-version chunk writers 1031 left out, and paged multi-version publishes (debug large-version-publish-timeout, train 80
-- REVIEW HR-01 and HR-02). Same cause as 1031: a whole-version UPDATE of document_chunks is non-HOT, so every chunk row is inserted into
-- the HNSW index again (about 3.4 ms a row live) under the 8 s statement_timeout the service role inherits from authenticator.
-- HR-01: statement_timeout of 60 s (ALTER FUNCTION, bodies untouched) on the writers that update every chunk of a document in one
-- statement: supersession confirm and undo (is_current), document scopes (scopes, GIN), the three attribute setters (attributes, GIN),
-- the access-group setter (access_groups, GIN, through rag_access_groups_propagate) and its SQL caller rag_connector_apply_access, the
-- provisional mark and clear, and the legacy rag_release_quarantine (it calls rag_release_quarantine_reasons from SQL). The import and
-- access-group setters take up to 500 documents a call: 60 s covers about 17,000 chunk rows a call; a larger batch still needs smaller
-- calls (stated limit). PostgREST 12.2 or later hoists a function's statement_timeout into the request; called from SQL or the
-- Management API the SET has no effect.
-- HR-02: rag_rebuild_activate, rag_rebuild_rollback and the rebuild rollout per-tenant publish and restore now stop after a page of at most
-- rag.rebuild_page_chunks chunk rows of the versions they make current (default 1000; always at least one document a page) and then
-- return one row (NULL, NULL, 'more'). Each document's swap stays atomic in one transaction; a run turns activated or rolled_back only
-- on the call that finds no item left, so a partly applied run is resumed by calling again (item states: done -> active -> restored).
-- Rollout start, include/exclude, rollback and cancel apply one page and the new rag_rollout_rebuild_sync_page(rollout id) continues it
-- (no-op for other kinds and for a promoted rollout); the app loops both until no 'more' row comes back. Paging bounds every statement
-- whatever the caller, so it also holds from SQL where a function's SET does not move the running timer; the entry points carry 60 s for
-- the one large document a page may hold. Without paging, one atomic statement over a whole run would need minutes and exceeds the 60 s
-- maxDuration of the admin routes that call it, so a larger timeout alone could not fix it.
-- Both deployment modes (one common file), not folded into the setup files, idempotent. Re-run rules: CREATE OR REPLACE resets SET clauses
-- and these bodies replace 0744's and 0809's, so after re-running 0358, 0425, 0744, 0804, 0805, 0806, 0809, 0923, 0925 (then 1012),
-- 0927, 1005 or a setup file, re-run 1032 (after 1031 when both run).

BEGIN;

DO $whole_version_writer_timeouts$
DECLARE
  v_signature text;
BEGIN
  FOREACH v_signature IN ARRAY ARRAY[
    'public.rag_confirm_supersession(uuid,uuid,uuid)',
    'public.rag_undo_supersession(uuid,uuid)',
    'public.rag_set_document_scopes(uuid,text,text[],uuid)',
    'public.rag_set_document_attributes(text,uuid,jsonb)',
    'public.rag_apply_document_attributes(text,uuid,jsonb)',
    'public.rag_import_document_attributes(text,jsonb,boolean)',
    'public.rag_set_document_access_groups(text,uuid[],text[],uuid,text,text)',
    'public.rag_connector_apply_access(text,uuid,text,jsonb,uuid,text)',
    'public.rag_mark_provisional(uuid,text)',
    'public.rag_clear_provisional(uuid)',
    'public.rag_release_quarantine(uuid,uuid)',
    'public.rag_rebuild_activate(uuid,text)',
    'public.rag_rebuild_rollback(uuid,text)',
    'public.rag_rollout_rebuild_publish_tenant(uuid,text)',
    'public.rag_rollout_rebuild_restore_tenant(uuid,text)',
    'public.rag_rollout_rebuild_sync(uuid)',
    'public.rag_rollout_start(text,jsonb,text,integer,text[],uuid)',
    'public.rag_rollout_set_tenant(uuid,text,text,uuid)',
    'public.rag_rollout_rollback(uuid,uuid)',
    'public.rag_rollout_finish(uuid,text,uuid)'
  ] LOOP
    IF pg_catalog.to_regprocedure(v_signature) IS NULL THEN
      RAISE EXCEPTION '1032: % is missing; apply the migrations up to 1031 first', v_signature USING ERRCODE = '55000';
    END IF;
  END LOOP;
END
$whole_version_writer_timeouts$;

ALTER FUNCTION public.rag_confirm_supersession(uuid, uuid, uuid) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_undo_supersession(uuid, uuid) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_set_document_scopes(uuid, text, text[], uuid) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_set_document_attributes(text, uuid, jsonb) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_apply_document_attributes(text, uuid, jsonb) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_import_document_attributes(text, jsonb, boolean) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_set_document_access_groups(text, uuid[], text[], uuid, text, text) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_connector_apply_access(text, uuid, text, jsonb, uuid, text) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_mark_provisional(uuid, text) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_clear_provisional(uuid) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_release_quarantine(uuid, uuid) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_rollout_start(text, jsonb, text, integer, text[], uuid) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_rollout_rollback(uuid, uuid) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_rollout_finish(uuid, text, uuid) SET statement_timeout = '60s';

-- Page budget of one statement, kept in transaction-local settings: rag.rebuild_page_left (chunk rows still allowed) and
-- rag.rebuild_page_items (documents applied). The operator may set rag.rebuild_page_chunks for a session; any other value keeps 1000.
CREATE OR REPLACE FUNCTION public.rag_rebuild_page_begin()
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_raw text := pg_catalog.current_setting('rag.rebuild_page_chunks', true);
  v_budget integer := 1000;
BEGIN
  IF v_raw ~ '^[0-9]{1,9}$' AND v_raw::integer > 0 THEN
    v_budget := v_raw::integer;
  END IF;
  PERFORM pg_catalog.set_config('rag.rebuild_page_left', v_budget::text, true);
  PERFORM pg_catalog.set_config('rag.rebuild_page_items', '0', true);
END
$fn$;

-- True while the page may take another document: none applied yet, or budget left. A call without a begun page begins one.
CREATE OR REPLACE FUNCTION public.rag_rebuild_page_room()
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_left text := pg_catalog.current_setting('rag.rebuild_page_left', true);
  v_items text := pg_catalog.current_setting('rag.rebuild_page_items', true);
BEGIN
  IF v_left IS NULL OR v_left !~ '^-?[0-9]+$' OR v_items IS NULL OR v_items !~ '^[0-9]+$' THEN
    PERFORM public.rag_rebuild_page_begin();
    RETURN true;
  END IF;
  RETURN v_items::integer = 0 OR v_left::bigint > 0;
END
$fn$;

CREATE OR REPLACE FUNCTION public.rag_rebuild_page_spend(p_chunks integer)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
BEGIN
  PERFORM public.rag_rebuild_page_room();
  PERFORM pg_catalog.set_config('rag.rebuild_page_left',
    (pg_catalog.current_setting('rag.rebuild_page_left', true)::bigint - GREATEST(COALESCE(p_chunks, 0), 0))::text, true);
  PERFORM pg_catalog.set_config('rag.rebuild_page_items', (pg_catalog.current_setting('rag.rebuild_page_items', true)::integer + 1)::text, true);
END
$fn$;

-- Bodies of 0809 and 0744 with the page budget added (and statement_timeout 60 s); everything else is unchanged.
CREATE OR REPLACE FUNCTION public.rag_rebuild_activate(p_run_id uuid, p_actor text)
RETURNS TABLE (document_id uuid, tenant_key text, outcome text)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '60s'
AS $fn$
#variable_conflict use_column
DECLARE
  v_run public.rag_rebuild_runs%ROWTYPE;
  v_item public.rag_rebuild_items%ROWTYPE;
  v_prev public.documents%ROWTYPE;
  v_new public.documents%ROWTYPE;
  v_outcome text;
BEGIN
  SELECT * INTO v_run FROM public.rag_rebuild_runs r WHERE r.id = p_run_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_found' USING ERRCODE = '22023';
  END IF;
  IF v_run.activation <> 'rebuild_batch' THEN
    RAISE EXCEPTION 'activation_refused: not_batch' USING ERRCODE = '55000';
  END IF;
  IF v_run.state = 'activated' THEN
    RAISE EXCEPTION 'activation_refused: already_activated' USING ERRCODE = '55000';
  END IF;
  IF v_run.state = 'rolled_back' THEN
    RAISE EXCEPTION 'activation_refused: already_rolled_back' USING ERRCODE = '55000';
  END IF;
  IF v_run.eval_evidence IS NULL THEN
    RAISE EXCEPTION 'activation_refused: eval_missing' USING ERRCODE = '55000';
  END IF;
  IF (v_run.eval_evidence ->> 'passed') IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'activation_refused: eval_failed' USING ERRCODE = '55000';
  END IF;
  PERFORM public.rag_rebuild_settle(v_run.id);
  SELECT * INTO v_run FROM public.rag_rebuild_runs r WHERE r.id = p_run_id;
  IF v_run.state <> 'complete' THEN
    RAISE EXCEPTION 'activation_refused: incomplete' USING ERRCODE = '55000';
  END IF;

  PERFORM public.rag_rebuild_page_begin();
  FOR v_item IN SELECT * FROM public.rag_rebuild_items i WHERE i.run_id = v_run.id AND i.state = 'done' ORDER BY i.document_id LOOP
    IF NOT public.rag_rebuild_page_room() THEN
      RETURN QUERY SELECT NULL::uuid, NULL::text, 'more'::text;
      RETURN;
    END IF;
    PERFORM public.rag_assert_tenant_key(v_item.tenant_key);
    SELECT * INTO v_prev FROM public.documents d WHERE d.id = v_item.document_id AND d.tenant_key = v_item.tenant_key;
    IF FOUND THEN
      PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_prev.tenant_key || '|' || v_prev.source || '|' || v_prev.source_key, 0));
      SELECT * INTO v_prev FROM public.documents d WHERE d.id = v_item.document_id FOR UPDATE;
    END IF;
    SELECT * INTO v_new FROM public.documents d WHERE d.id = v_item.new_document_id AND d.tenant_key = v_item.tenant_key FOR UPDATE;
    IF v_prev.id IS NULL OR v_new.id IS NULL OR NOT v_prev.is_current OR v_new.is_current
       OR (v_new.metadata -> 'publish_hold' ->> 'batch_id') IS DISTINCT FROM v_item.batch_id::text THEN
      UPDATE public.rag_rebuild_items i SET state = 'superseded', updated_at = pg_catalog.now()
       WHERE i.run_id = v_item.run_id AND i.document_id = v_item.document_id;
      RETURN QUERY SELECT v_item.new_document_id, v_item.tenant_key, 'superseded'::text;
      CONTINUE;
    END IF;

    INSERT INTO public.rag_rebuild_saved_vectors (run_id, chunk_id, document_id, tenant_key, embedding, vectors)
    SELECT v_run.id, c.id, c.document_id, c.tenant_key, c.embedding::text,
           COALESCE((
             SELECT pg_catalog.jsonb_object_agg(e.profile_id, pg_catalog.jsonb_build_object(
               'embedding', e.embedding::text, 'embedding_model', e.embedding_model, 'dims', e.dims, 'embedding_host', e.embedding_host))
               FROM public.chunk_embeddings e WHERE e.chunk_id = c.id
           ), '{}'::jsonb)
      FROM public.document_chunks c
     WHERE c.document_id = v_prev.id AND c.tenant_key = v_prev.tenant_key
    ON CONFLICT (run_id, chunk_id) DO NOTHING;

    PERFORM public.rag_release_publish_hold(v_new.id, v_new.tenant_key);
    SELECT p.outcome INTO v_outcome FROM public.rag_publish_document_version(v_new.id, v_new.tenant_key) AS p;
    IF v_outcome IS DISTINCT FROM 'published' THEN
      RAISE EXCEPTION 'activation_failed: %', COALESCE(v_outcome, 'unknown') USING ERRCODE = '55000';
    END IF;
    PERFORM public.rag_rebuild_page_spend((SELECT pg_catalog.count(*)::integer FROM public.document_chunks c WHERE c.document_id = v_new.id));
    UPDATE public.rag_rebuild_items i SET state = 'active', updated_at = pg_catalog.now()
     WHERE i.run_id = v_item.run_id AND i.document_id = v_item.document_id;
    RETURN QUERY SELECT v_new.id, v_new.tenant_key, 'published'::text;
  END LOOP;

  UPDATE public.rag_rebuild_runs r SET state = 'activated', activated_at = pg_catalog.now(), activated_by = p_actor, updated_at = pg_catalog.now()
   WHERE r.id = v_run.id;
END
$fn$;

CREATE OR REPLACE FUNCTION public.rag_rebuild_rollback(p_run_id uuid, p_actor text)
RETURNS TABLE (document_id uuid, tenant_key text, outcome text)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '60s'
AS $fn$
#variable_conflict use_column
DECLARE
  v_run public.rag_rebuild_runs%ROWTYPE;
  v_item public.rag_rebuild_items%ROWTYPE;
  v_prev public.documents%ROWTYPE;
  v_new public.documents%ROWTYPE;
  has_slug boolean;
  moved_type text;
  moved_slug text;
BEGIN
  SELECT * INTO v_run FROM public.rag_rebuild_runs r WHERE r.id = p_run_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_found' USING ERRCODE = '22023';
  END IF;
  IF v_run.state = 'rolled_back' THEN
    RAISE EXCEPTION 'rollback_refused: already_rolled_back' USING ERRCODE = '55000';
  END IF;
  IF v_run.state <> 'activated' OR v_run.activation <> 'rebuild_batch' THEN
    RAISE EXCEPTION 'rollback_refused: not_activated' USING ERRCODE = '55000';
  END IF;

  has_slug := (
    SELECT pg_catalog.count(*) = 2 FROM pg_catalog.pg_attribute
    WHERE attrelid = 'public.documents'::pg_catalog.regclass AND attname IN ('content_type', 'slug') AND NOT attisdropped
  );

  PERFORM public.rag_rebuild_page_begin();
  FOR v_item IN SELECT * FROM public.rag_rebuild_items i WHERE i.run_id = v_run.id AND i.state = 'active' ORDER BY i.document_id LOOP
    IF NOT public.rag_rebuild_page_room() THEN
      RETURN QUERY SELECT NULL::uuid, NULL::text, 'more'::text;
      RETURN;
    END IF;
    PERFORM public.rag_assert_tenant_key(v_item.tenant_key);
    SELECT * INTO v_prev FROM public.documents d WHERE d.id = v_item.document_id AND d.tenant_key = v_item.tenant_key;
    IF NOT FOUND THEN
      UPDATE public.rag_rebuild_items i SET state = 'superseded', updated_at = pg_catalog.now()
       WHERE i.run_id = v_item.run_id AND i.document_id = v_item.document_id;
      RETURN QUERY SELECT v_item.document_id, v_item.tenant_key, 'superseded'::text;
      CONTINUE;
    END IF;
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_prev.tenant_key || '|' || v_prev.source || '|' || v_prev.source_key, 0));
    SELECT * INTO v_prev FROM public.documents d WHERE d.id = v_item.document_id FOR UPDATE;
    SELECT * INTO v_new FROM public.documents d WHERE d.id = v_item.new_document_id AND d.tenant_key = v_item.tenant_key FOR UPDATE;
    IF v_new.id IS NULL OR NOT v_new.is_current OR v_prev.is_current OR v_prev.status IN ('deleted', 'failed', 'quarantined') THEN
      UPDATE public.rag_rebuild_items i SET state = 'superseded', updated_at = pg_catalog.now()
       WHERE i.run_id = v_item.run_id AND i.document_id = v_item.document_id;
      RETURN QUERY SELECT v_item.document_id, v_item.tenant_key, 'superseded'::text;
      CONTINUE;
    END IF;

    moved_type := NULL;
    moved_slug := NULL;
    IF has_slug THEN
      EXECUTE 'SELECT content_type, slug FROM public.documents WHERE id = $1' INTO moved_type, moved_slug USING v_new.id;
      EXECUTE 'UPDATE public.documents SET content_type = NULL, slug = NULL WHERE id = $1' USING v_new.id;
    END IF;
    UPDATE public.documents d SET is_current = false, superseded_by = v_prev.id,
           metadata = COALESCE(d.metadata, '{}'::jsonb) || pg_catalog.jsonb_build_object('rebuild_rolled_back', v_run.id::text)
     WHERE d.id = v_new.id;
    UPDATE public.document_chunks c SET is_current = false, embedding = NULL WHERE c.document_id = v_new.id;
    DELETE FROM public.chunk_embeddings ce USING public.document_chunks c WHERE ce.chunk_id = c.id AND c.document_id = v_new.id;
    DELETE FROM public.embedding_backfill_gaps g USING public.document_chunks c WHERE g.chunk_id = c.id AND c.document_id = v_new.id;

    UPDATE public.documents d SET is_current = true, status = 'ready', superseded_by = NULL WHERE d.id = v_prev.id;
    IF has_slug AND (moved_type IS NOT NULL OR moved_slug IS NOT NULL) THEN
      EXECUTE 'UPDATE public.documents SET content_type = $2, slug = $3 WHERE id = $1' USING v_prev.id, moved_type, moved_slug;
    END IF;
    UPDATE public.document_chunks c SET is_current = true, status = 'ready',
           embedding = (SELECT s.embedding::public.vector FROM public.rag_rebuild_saved_vectors s WHERE s.run_id = v_run.id AND s.chunk_id = c.id)
     WHERE c.document_id = v_prev.id;
    INSERT INTO public.chunk_embeddings AS ce (chunk_id, profile_id, tenant_key, embedding, embedding_model, dims, embedding_host)
    SELECT s.chunk_id, v.profile_id, s.tenant_key, (v.value ->> 'embedding')::public.halfvec, v.value ->> 'embedding_model',
           (v.value ->> 'dims')::integer, v.value ->> 'embedding_host'
      FROM public.rag_rebuild_saved_vectors s
      CROSS JOIN LATERAL pg_catalog.jsonb_each(s.vectors) AS v(profile_id, value)
     WHERE s.run_id = v_run.id AND s.document_id = v_prev.id
    ON CONFLICT (chunk_id, profile_id) DO UPDATE SET
      embedding = EXCLUDED.embedding,
      embedding_model = EXCLUDED.embedding_model,
      dims = EXCLUDED.dims,
      embedding_host = EXCLUDED.embedding_host;

    PERFORM public.rag_rebuild_page_spend((SELECT pg_catalog.count(*)::integer FROM public.document_chunks c WHERE c.document_id = v_prev.id));
    UPDATE public.rag_rebuild_items i SET state = 'restored', updated_at = pg_catalog.now()
     WHERE i.run_id = v_item.run_id AND i.document_id = v_item.document_id;
    RETURN QUERY SELECT v_prev.id, v_prev.tenant_key, 'restored'::text;
  END LOOP;

  UPDATE public.rag_rebuild_runs r SET state = 'rolled_back', rolled_back_at = pg_catalog.now(), rolled_back_by = p_actor, updated_at = pg_catalog.now()
   WHERE r.id = v_run.id;
END
$fn$;

CREATE OR REPLACE FUNCTION public.rag_rollout_rebuild_publish_tenant(p_run_id uuid, p_tenant_key text)
RETURNS TABLE (document_id uuid, tenant_key text, outcome text)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '60s'
AS $fn$
#variable_conflict use_column
DECLARE
  v_run record;
  v_item record;
  v_prev public.documents%ROWTYPE;
  v_new public.documents%ROWTYPE;
  v_outcome text;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  SELECT * INTO v_run FROM public.rag_rebuild_runs r WHERE r.id = p_run_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'rollout_refused: run_not_found' USING ERRCODE = '22023';
  END IF;
  IF v_run.activation <> 'rebuild_batch' THEN
    RAISE EXCEPTION 'rollout_refused: not_batch' USING ERRCODE = '55000';
  END IF;
  IF v_run.eval_evidence IS NULL THEN
    RAISE EXCEPTION 'rollout_refused: eval_missing' USING ERRCODE = '55000';
  END IF;
  IF (v_run.eval_evidence ->> 'passed') IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'rollout_refused: eval_failed' USING ERRCODE = '55000';
  END IF;
  IF v_run.state NOT IN ('complete', 'activated') THEN
    PERFORM public.rag_rebuild_settle(v_run.id);
    SELECT * INTO v_run FROM public.rag_rebuild_runs r WHERE r.id = p_run_id;
    IF v_run.state <> 'complete' THEN
      RAISE EXCEPTION 'rollout_refused: run_not_complete' USING ERRCODE = '55000';
    END IF;
  END IF;

  FOR v_item IN
    SELECT * FROM public.rag_rebuild_items i WHERE i.run_id = v_run.id AND i.tenant_key = p_tenant_key AND i.state = 'done' ORDER BY i.document_id
  LOOP
    IF NOT public.rag_rebuild_page_room() THEN
      RETURN QUERY SELECT NULL::uuid, NULL::text, 'more'::text;
      RETURN;
    END IF;
    v_prev := NULL;
    v_new := NULL;
    SELECT * INTO v_prev FROM public.documents d WHERE d.id = v_item.document_id AND d.tenant_key = v_item.tenant_key;
    IF FOUND THEN
      PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_prev.tenant_key || '|' || v_prev.source || '|' || v_prev.source_key, 0));
      SELECT * INTO v_prev FROM public.documents d WHERE d.id = v_item.document_id FOR UPDATE;
    END IF;
    SELECT * INTO v_new FROM public.documents d WHERE d.id = v_item.new_document_id AND d.tenant_key = v_item.tenant_key FOR UPDATE;
    IF v_prev.id IS NULL OR v_new.id IS NULL OR NOT v_prev.is_current OR v_new.is_current
       OR (v_new.metadata -> 'publish_hold' ->> 'batch_id') IS DISTINCT FROM v_item.batch_id::text THEN
      UPDATE public.rag_rebuild_items i SET state = 'superseded', updated_at = pg_catalog.now()
       WHERE i.run_id = v_item.run_id AND i.document_id = v_item.document_id;
      RETURN QUERY SELECT v_item.new_document_id, v_item.tenant_key, 'superseded'::text;
      CONTINUE;
    END IF;

    INSERT INTO public.rag_rebuild_saved_vectors (run_id, chunk_id, document_id, tenant_key, embedding, vectors)
    SELECT v_run.id, c.id, c.document_id, c.tenant_key, c.embedding::text,
           COALESCE((
             SELECT pg_catalog.jsonb_object_agg(e.profile_id, pg_catalog.jsonb_build_object(
               'embedding', e.embedding::text, 'embedding_model', e.embedding_model, 'dims', e.dims, 'embedding_host', e.embedding_host))
               FROM public.chunk_embeddings e WHERE e.chunk_id = c.id
           ), '{}'::jsonb)
      FROM public.document_chunks c
     WHERE c.document_id = v_prev.id AND c.tenant_key = v_prev.tenant_key
    ON CONFLICT (run_id, chunk_id) DO NOTHING;

    PERFORM public.rag_release_publish_hold(v_new.id, v_new.tenant_key);
    SELECT p.outcome INTO v_outcome FROM public.rag_publish_document_version(v_new.id, v_new.tenant_key) AS p;
    IF v_outcome IS DISTINCT FROM 'published' THEN
      RAISE EXCEPTION 'rollout_failed: %', COALESCE(v_outcome, 'unknown') USING ERRCODE = '55000';
    END IF;
    PERFORM public.rag_rebuild_page_spend((SELECT pg_catalog.count(*)::integer FROM public.document_chunks c WHERE c.document_id = v_new.id));
    UPDATE public.rag_rebuild_items i SET state = 'active', updated_at = pg_catalog.now()
     WHERE i.run_id = v_item.run_id AND i.document_id = v_item.document_id;
    RETURN QUERY SELECT v_new.id, v_new.tenant_key, 'published'::text;
  END LOOP;
END
$fn$;

CREATE OR REPLACE FUNCTION public.rag_rollout_rebuild_restore_tenant(p_run_id uuid, p_tenant_key text)
RETURNS TABLE (document_id uuid, tenant_key text, outcome text)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '60s'
AS $fn$
#variable_conflict use_column
DECLARE
  v_item record;
  v_prev public.documents%ROWTYPE;
  v_new public.documents%ROWTYPE;
  has_slug boolean;
  moved_type text;
  moved_slug text;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  PERFORM 1 FROM public.rag_rebuild_runs r WHERE r.id = p_run_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'rollout_refused: run_not_found' USING ERRCODE = '22023';
  END IF;
  has_slug := (
    SELECT pg_catalog.count(*) = 2 FROM pg_catalog.pg_attribute
    WHERE attrelid = 'public.documents'::pg_catalog.regclass AND attname IN ('content_type', 'slug') AND NOT attisdropped
  );

  FOR v_item IN
    SELECT * FROM public.rag_rebuild_items i WHERE i.run_id = p_run_id AND i.tenant_key = p_tenant_key AND i.state = 'active' ORDER BY i.document_id
  LOOP
    IF NOT public.rag_rebuild_page_room() THEN
      RETURN QUERY SELECT NULL::uuid, NULL::text, 'more'::text;
      RETURN;
    END IF;
    v_prev := NULL;
    v_new := NULL;
    SELECT * INTO v_prev FROM public.documents d WHERE d.id = v_item.document_id AND d.tenant_key = v_item.tenant_key;
    IF NOT FOUND THEN
      UPDATE public.rag_rebuild_items i SET state = 'superseded', updated_at = pg_catalog.now()
       WHERE i.run_id = v_item.run_id AND i.document_id = v_item.document_id;
      RETURN QUERY SELECT v_item.document_id, v_item.tenant_key, 'superseded'::text;
      CONTINUE;
    END IF;
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_prev.tenant_key || '|' || v_prev.source || '|' || v_prev.source_key, 0));
    SELECT * INTO v_prev FROM public.documents d WHERE d.id = v_item.document_id FOR UPDATE;
    SELECT * INTO v_new FROM public.documents d WHERE d.id = v_item.new_document_id AND d.tenant_key = v_item.tenant_key FOR UPDATE;
    IF v_new.id IS NULL OR NOT v_new.is_current OR v_prev.is_current OR v_prev.status IN ('deleted', 'failed', 'quarantined') THEN
      UPDATE public.rag_rebuild_items i SET state = 'superseded', updated_at = pg_catalog.now()
       WHERE i.run_id = v_item.run_id AND i.document_id = v_item.document_id;
      RETURN QUERY SELECT v_item.document_id, v_item.tenant_key, 'superseded'::text;
      CONTINUE;
    END IF;

    INSERT INTO public.rag_rebuild_saved_vectors (run_id, chunk_id, document_id, tenant_key, embedding, vectors)
    SELECT p_run_id, c.id, c.document_id, c.tenant_key, c.embedding::text,
           COALESCE((
             SELECT pg_catalog.jsonb_object_agg(e.profile_id, pg_catalog.jsonb_build_object(
               'embedding', e.embedding::text, 'embedding_model', e.embedding_model, 'dims', e.dims, 'embedding_host', e.embedding_host))
               FROM public.chunk_embeddings e WHERE e.chunk_id = c.id
           ), '{}'::jsonb)
      FROM public.document_chunks c
     WHERE c.document_id = v_new.id AND c.tenant_key = v_new.tenant_key
    ON CONFLICT (run_id, chunk_id) DO NOTHING;

    moved_type := NULL;
    moved_slug := NULL;
    IF has_slug THEN
      EXECUTE 'SELECT content_type, slug FROM public.documents WHERE id = $1' INTO moved_type, moved_slug USING v_new.id;
      EXECUTE 'UPDATE public.documents SET content_type = NULL, slug = NULL WHERE id = $1' USING v_new.id;
    END IF;
    UPDATE public.documents d SET is_current = false, superseded_by = v_prev.id,
           metadata = COALESCE(d.metadata, '{}'::jsonb) || pg_catalog.jsonb_build_object('rollout_restored', p_run_id::text)
     WHERE d.id = v_new.id;
    UPDATE public.document_chunks c SET is_current = false, embedding = NULL WHERE c.document_id = v_new.id;
    DELETE FROM public.chunk_embeddings ce USING public.document_chunks c WHERE ce.chunk_id = c.id AND c.document_id = v_new.id;
    DELETE FROM public.embedding_backfill_gaps g USING public.document_chunks c WHERE g.chunk_id = c.id AND c.document_id = v_new.id;

    UPDATE public.documents d SET is_current = true, status = 'ready', superseded_by = NULL WHERE d.id = v_prev.id;
    IF has_slug AND (moved_type IS NOT NULL OR moved_slug IS NOT NULL) THEN
      EXECUTE 'UPDATE public.documents SET content_type = $2, slug = $3 WHERE id = $1' USING v_prev.id, moved_type, moved_slug;
    END IF;
    UPDATE public.document_chunks c SET is_current = true, status = 'ready',
           embedding = (SELECT s.embedding::public.vector FROM public.rag_rebuild_saved_vectors s WHERE s.run_id = p_run_id AND s.chunk_id = c.id)
     WHERE c.document_id = v_prev.id;
    INSERT INTO public.chunk_embeddings AS ce (chunk_id, profile_id, tenant_key, embedding, embedding_model, dims, embedding_host)
    SELECT s.chunk_id, v.profile_id, s.tenant_key, (v.value ->> 'embedding')::public.halfvec, v.value ->> 'embedding_model',
           (v.value ->> 'dims')::integer, v.value ->> 'embedding_host'
      FROM public.rag_rebuild_saved_vectors s
      CROSS JOIN LATERAL pg_catalog.jsonb_each(s.vectors) AS v(profile_id, value)
     WHERE s.run_id = p_run_id AND s.document_id = v_prev.id
    ON CONFLICT (chunk_id, profile_id) DO UPDATE SET
      embedding = EXCLUDED.embedding,
      embedding_model = EXCLUDED.embedding_model,
      dims = EXCLUDED.dims,
      embedding_host = EXCLUDED.embedding_host;

    PERFORM public.rag_rebuild_page_spend((SELECT pg_catalog.count(*)::integer FROM public.document_chunks c WHERE c.document_id = v_prev.id));
    UPDATE public.rag_rebuild_items i SET state = 'restored', updated_at = pg_catalog.now()
     WHERE i.run_id = v_item.run_id AND i.document_id = v_item.document_id;
    RETURN QUERY SELECT v_prev.id, v_prev.tenant_key, 'restored'::text;
  END LOOP;
END
$fn$;

CREATE OR REPLACE FUNCTION public.rag_rollout_rebuild_sync(p_rollout_id uuid)
RETURNS TABLE (document_id uuid, tenant_key text, outcome text)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '60s'
AS $fn$
#variable_conflict use_column
DECLARE
  v_rollout public.rag_rollouts%ROWTYPE;
  v_run_id uuid;
  v_key text;
BEGIN
  SELECT * INTO v_rollout FROM public.rag_rollouts r WHERE r.id = p_rollout_id;
  IF NOT FOUND OR v_rollout.kind <> 'rebuild_run' THEN
    RETURN;
  END IF;
  PERFORM public.rag_rebuild_page_begin();
  v_run_id := (v_rollout.candidate_ref ->> 'rebuild_run_id')::uuid;
  FOR v_key IN SELECT DISTINCT i.tenant_key FROM public.rag_rebuild_items i WHERE i.run_id = v_run_id ORDER BY 1 LOOP
    IF v_rollout.state = 'active' AND public.rag_rollout_in_arm(p_rollout_id, v_key) THEN
      RETURN QUERY SELECT * FROM public.rag_rollout_rebuild_publish_tenant(v_run_id, v_key);
    ELSE
      RETURN QUERY SELECT * FROM public.rag_rollout_rebuild_restore_tenant(v_run_id, v_key);
    END IF;
  END LOOP;
END
$fn$;

CREATE OR REPLACE FUNCTION public.rag_rollout_set_tenant(p_rollout_id uuid, p_tenant_key text, p_membership text, p_actor uuid DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '60s'
AS $fn$
DECLARE
  v_rollout public.rag_rollouts%ROWTYPE;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_membership IS NULL OR p_membership NOT IN ('include', 'exclude') THEN
    RAISE EXCEPTION 'rollout_refused: bad_membership' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_rollout FROM public.rag_rollouts r WHERE r.id = p_rollout_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'rollout_refused: not_found' USING ERRCODE = '22023';
  END IF;
  IF v_rollout.state <> 'active' THEN
    RAISE EXCEPTION 'rollout_refused: not_active' USING ERRCODE = '55000';
  END IF;
  INSERT INTO public.rag_rollout_tenants (rollout_id, tenant_key, membership, changed_by)
  VALUES (p_rollout_id, p_tenant_key, p_membership, p_actor)
  ON CONFLICT (rollout_id, tenant_key) DO UPDATE SET membership = EXCLUDED.membership, changed_by = EXCLUDED.changed_by, changed_at = pg_catalog.now();
  IF v_rollout.kind = 'rebuild_run' THEN
    PERFORM public.rag_rebuild_page_begin();
    IF public.rag_rollout_in_arm(p_rollout_id, p_tenant_key) THEN
      PERFORM public.rag_rollout_rebuild_publish_tenant((v_rollout.candidate_ref ->> 'rebuild_run_id')::uuid, p_tenant_key);
    ELSE
      PERFORM public.rag_rollout_rebuild_restore_tenant((v_rollout.candidate_ref ->> 'rebuild_run_id')::uuid, p_tenant_key);
    END IF;
  END IF;
  RETURN p_membership;
END
$fn$;

-- Continues the rebuild rollout sync after a page stopped (one row with outcome 'more'); empty for other kinds and promoted rollouts.
CREATE OR REPLACE FUNCTION public.rag_rollout_rebuild_sync_page(p_rollout_id uuid)
RETURNS TABLE (document_id uuid, tenant_key text, outcome text)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '60s'
AS $fn$
#variable_conflict use_column
DECLARE
  v_rollout public.rag_rollouts%ROWTYPE;
BEGIN
  SELECT * INTO v_rollout FROM public.rag_rollouts r WHERE r.id = p_rollout_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'rollout_refused: not_found' USING ERRCODE = '22023';
  END IF;
  IF v_rollout.kind <> 'rebuild_run' OR v_rollout.state = 'promoted' THEN
    RETURN;
  END IF;
  RETURN QUERY SELECT * FROM public.rag_rollout_rebuild_sync(p_rollout_id);
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_rebuild_page_begin() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_rebuild_page_room() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_rebuild_page_spend(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_rollout_rebuild_sync_page(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_rebuild_page_begin() TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_rebuild_page_room() TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_rebuild_page_spend(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_rollout_rebuild_sync_page(uuid) TO service_role;

COMMIT;

-- PostgREST reads the hoisted settings and the new function from its schema cache.
NOTIFY pgrst, 'reload schema';

-- (2) read-only checks. Expected: timeouts 21, page_functions 4, anon_can_execute 0, uncovered_publish_callers 0.
SELECT (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND 'statement_timeout=60s' = ANY (p.proconfig)
          AND p.proname IN ('rag_confirm_supersession', 'rag_undo_supersession', 'rag_set_document_scopes', 'rag_set_document_attributes',
                            'rag_apply_document_attributes', 'rag_import_document_attributes', 'rag_set_document_access_groups',
                            'rag_connector_apply_access', 'rag_mark_provisional', 'rag_clear_provisional', 'rag_release_quarantine',
                            'rag_rebuild_activate', 'rag_rebuild_rollback', 'rag_rollout_rebuild_publish_tenant',
                            'rag_rollout_rebuild_restore_tenant', 'rag_rollout_rebuild_sync', 'rag_rollout_rebuild_sync_page',
                            'rag_rollout_start', 'rag_rollout_set_tenant', 'rag_rollout_rollback', 'rag_rollout_finish')) AS timeouts,
       (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
          AND p.proname IN ('rag_rebuild_page_begin', 'rag_rebuild_page_room', 'rag_rebuild_page_spend', 'rag_rollout_rebuild_sync_page')) AS page_functions,
       (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
          AND p.proname IN ('rag_rebuild_page_begin', 'rag_rebuild_page_room', 'rag_rebuild_page_spend', 'rag_rollout_rebuild_sync_page')
          AND (has_function_privilege('anon', p.oid, 'EXECUTE') OR has_function_privilege('authenticated', p.oid, 'EXECUTE'))) AS anon_can_execute,
       (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname <> 'rag_publish_document_version'
          AND p.prosrc LIKE '%rag_publish_document_version(%'
          AND NOT EXISTS (SELECT 1 FROM unnest(p.proconfig) c WHERE c LIKE 'statement_timeout=%')) AS uncovered_publish_callers;
-- uncovered_publish_callers counts SQL callers of the publish still without a timeout of their own; expected 0.
