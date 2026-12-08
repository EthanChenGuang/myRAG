-- Optional: buffer cache hit-ratio alert to Telegram and pg_prewarm after a restart. OPERATOR-RUN, NOT A MIGRATION.
--
-- No setup script, migration runner or app code path applies this file; the migrations loader reads supabase/migrations/ only. The
-- owner runs the whole file once in the Supabase SQL editor of one site's project. Running it again changes nothing that exists:
-- the schema, tables and settings row are created only when missing, the functions are replaced, and the job is re-scheduled.
--
-- What it installs (schema rag_ops, which PostgREST does not expose; RLS on, no policy, nothing granted to PUBLIC, anon,
-- authenticated or service_role; only the owner role, postgres, through pg_cron, uses it):
--   * rag_ops.cache_hit_settings   one row: index_threshold (0.99), consecutive_required (2), cooldown (6 hours), retention
--                                  (14 days), prewarm_indexes, database_label (NULL: current_database()). Edit with UPDATE.
--   * rag_ops.cache_hit_snapshots  every 15 minutes: the summed idx_blks_hit/read of pg_statio_user_indexes, the summed
--                                  heap_blks_hit/read of pg_statio_user_tables and pg_postmaster_start_time(); numbers only.
--   * rag_ops.cache_hit_state      consecutive low samples, last alert and last restart notice.
--   * rag_ops.cache_hit_events     alert, restart, prewarm and delivery outcomes (numbers, index names from the settings, codes).
--   * job myrag-cache-hit-sample   '*/15 * * * *': SELECT rag_ops.cache_hit_tick();
--
-- Rules: the hit ratio is computed from the difference with the previous snapshot, hit / (hit + read). A sample with no block
-- access (difference 0), counters lower than before (pg_stat_reset) or a changed postmaster start time is skipped and never
-- alerts. When the index ratio is below index_threshold in consecutive_required measured samples in a row, one Telegram message
-- is sent, then none for `cooldown`. When the postmaster start time changed (database restart), the indexes in prewarm_indexes
-- are loaded with pg_prewarm (an index that does not exist is skipped) and one "restarted and prewarmed" message is sent, with its
-- own cooldown marker. Messages carry the database label, ratios, counts and times only, never row content.
--
-- Prerequisites (Supabase: Database > Extensions): pg_cron, pg_net, pg_prewarm, supabase_vault. Without pg_cron the file installs
-- everything except the job (one notice). Without pg_net or Vault the job records the outcome and sends nothing. Without
-- pg_prewarm the restart is recorded and nothing is prewarmed. None of them raises an error.
--
-- Vault: create two secrets (Project Settings > Vault, or vault.create_secret) with exactly these names; their values never
-- appear in this file, in the repository or in cron.job:
--   * telegram_alert_bot_token   the bot token from BotFather
--   * telegram_alert_chat_id     the chat id the bot posts to
-- With either one missing or empty, nothing is sent and the event reads delivery/missing_secret. pg_net keeps the request URL,
-- which holds the bot token, in net.http_request_queue only until the request is sent.
--
-- Read-only pre-checks (run before applying):
--   SELECT extname, extversion FROM pg_extension WHERE extname IN ('pg_cron', 'pg_net', 'pg_prewarm', 'supabase_vault');
--   SELECT to_regclass('public.idx_document_chunks_embedding') AS embedding, to_regclass('public.idx_document_chunks_lexical_tsv') AS lexical;
--   SELECT name FROM vault.secrets WHERE name IN ('telegram_alert_bot_token', 'telegram_alert_chat_id');
--   SELECT sum(idx_blks_hit)::numeric / nullif(sum(idx_blks_hit) + sum(idx_blks_read), 0) AS index_ratio_since_reset
--     FROM pg_statio_user_indexes;
--   SELECT pg_postmaster_start_time();
--   SELECT jobname FROM cron.job WHERE jobname = 'myrag-cache-hit-sample';
--
-- After applying: SELECT * FROM rag_ops.cache_hit_snapshots ORDER BY taken_at DESC LIMIT 5;
--                 SELECT * FROM rag_ops.cache_hit_events ORDER BY at DESC LIMIT 20;
-- Rollback: the uninstall section at the end of this file (unschedule, drop schema; the two Vault secrets are optional to delete).

CREATE SCHEMA IF NOT EXISTS rag_ops;

CREATE TABLE IF NOT EXISTS rag_ops.cache_hit_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  index_threshold numeric NOT NULL DEFAULT 0.99 CHECK (index_threshold > 0 AND index_threshold <= 1),
  consecutive_required integer NOT NULL DEFAULT 2 CHECK (consecutive_required >= 1),
  cooldown interval NOT NULL DEFAULT interval '6 hours' CHECK (cooldown >= interval '0'),
  retention interval NOT NULL DEFAULT interval '14 days' CHECK (retention >= interval '1 day'),
  prewarm_indexes text[] NOT NULL DEFAULT ARRAY['public.idx_document_chunks_embedding', 'public.idx_document_chunks_lexical_tsv'],
  database_label text CHECK (database_label IS NULL OR database_label ~ '^[A-Za-z0-9._-]{1,64}$')
);
INSERT INTO rag_ops.cache_hit_settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS rag_ops.cache_hit_snapshots (
  id bigserial PRIMARY KEY,
  taken_at timestamptz NOT NULL,
  postmaster_started_at timestamptz NOT NULL,
  idx_hit bigint NOT NULL,
  idx_read bigint NOT NULL,
  tbl_hit bigint NOT NULL,
  tbl_read bigint NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('baseline', 'measured', 'idle', 'reset', 'restart')),
  index_ratio numeric,
  table_ratio numeric
);
CREATE INDEX IF NOT EXISTS cache_hit_snapshots_taken_at ON rag_ops.cache_hit_snapshots (taken_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS rag_ops.cache_hit_state (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  consecutive_low integer NOT NULL DEFAULT 0,
  last_alert_at timestamptz,
  last_restart_notice_at timestamptz
);
INSERT INTO rag_ops.cache_hit_state (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS rag_ops.cache_hit_events (
  id bigserial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  kind text NOT NULL CHECK (kind IN ('alert', 'restart', 'prewarm', 'delivery')),
  detail jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS cache_hit_events_at ON rag_ops.cache_hit_events (at DESC);

ALTER TABLE rag_ops.cache_hit_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE rag_ops.cache_hit_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE rag_ops.cache_hit_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE rag_ops.cache_hit_events ENABLE ROW LEVEL SECURITY;

-- Core rule, pure SQL: records one snapshot and returns what to do. No extension is touched here.
CREATE OR REPLACE FUNCTION rag_ops.cache_hit_observe(
  p_idx_hit bigint,
  p_idx_read bigint,
  p_tbl_hit bigint,
  p_tbl_read bigint,
  p_started_at timestamptz,
  p_now timestamptz DEFAULT pg_catalog.now()
) RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $fn$
DECLARE
  v_set rag_ops.cache_hit_settings%ROWTYPE;
  v_state rag_ops.cache_hit_state%ROWTYPE;
  v_prev rag_ops.cache_hit_snapshots%ROWTYPE;
  v_has_prev boolean;
  v_outcome text;
  v_idx numeric;
  v_tbl numeric;
  v_d_ih bigint;
  v_d_ir bigint;
  v_d_th bigint;
  v_d_tr bigint;
  v_consecutive integer;
  v_alert boolean := false;
  v_restart boolean := false;
  v_notice boolean := false;
BEGIN
  IF p_idx_hit IS NULL OR p_idx_read IS NULL OR p_tbl_hit IS NULL OR p_tbl_read IS NULL OR p_started_at IS NULL OR p_now IS NULL THEN
    RAISE EXCEPTION 'cache_hit_observe: every argument is required' USING ERRCODE = '22004';
  END IF;

  INSERT INTO rag_ops.cache_hit_settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;
  INSERT INTO rag_ops.cache_hit_state (id) VALUES (true) ON CONFLICT (id) DO NOTHING;
  SELECT * INTO v_set FROM rag_ops.cache_hit_settings WHERE id;
  SELECT * INTO v_state FROM rag_ops.cache_hit_state WHERE id FOR UPDATE;

  SELECT * INTO v_prev FROM rag_ops.cache_hit_snapshots ORDER BY taken_at DESC, id DESC LIMIT 1;
  v_has_prev := FOUND;
  v_consecutive := v_state.consecutive_low;

  IF NOT v_has_prev THEN
    v_outcome := 'baseline';
  ELSIF v_prev.postmaster_started_at IS DISTINCT FROM p_started_at THEN
    v_outcome := 'restart';
    v_restart := true;
  ELSIF p_idx_hit < v_prev.idx_hit OR p_idx_read < v_prev.idx_read OR p_tbl_hit < v_prev.tbl_hit OR p_tbl_read < v_prev.tbl_read THEN
    v_outcome := 'reset';
  ELSE
    v_d_ih := p_idx_hit - v_prev.idx_hit;
    v_d_ir := p_idx_read - v_prev.idx_read;
    v_d_th := p_tbl_hit - v_prev.tbl_hit;
    v_d_tr := p_tbl_read - v_prev.tbl_read;
    IF v_d_ih + v_d_ir > 0 THEN
      v_idx := pg_catalog.round(v_d_ih::numeric / (v_d_ih + v_d_ir), 6);
    END IF;
    IF v_d_th + v_d_tr > 0 THEN
      v_tbl := pg_catalog.round(v_d_th::numeric / (v_d_th + v_d_tr), 6);
    END IF;
    v_outcome := CASE WHEN v_idx IS NULL THEN 'idle' ELSE 'measured' END;
  END IF;

  IF v_outcome = 'measured' THEN
    v_consecutive := CASE WHEN v_idx < v_set.index_threshold THEN v_consecutive + 1 ELSE 0 END;
  ELSIF v_outcome IN ('restart', 'reset') THEN
    v_consecutive := 0;
  END IF;

  IF v_outcome = 'measured' AND v_consecutive >= v_set.consecutive_required
     AND (v_state.last_alert_at IS NULL OR p_now - v_state.last_alert_at >= v_set.cooldown) THEN
    v_alert := true;
    v_state.last_alert_at := p_now;
  END IF;

  IF v_restart AND (v_state.last_restart_notice_at IS NULL OR p_now - v_state.last_restart_notice_at >= v_set.cooldown) THEN
    v_notice := true;
    v_state.last_restart_notice_at := p_now;
  END IF;

  UPDATE rag_ops.cache_hit_state
     SET consecutive_low = v_consecutive, last_alert_at = v_state.last_alert_at, last_restart_notice_at = v_state.last_restart_notice_at
   WHERE id;

  INSERT INTO rag_ops.cache_hit_snapshots (taken_at, postmaster_started_at, idx_hit, idx_read, tbl_hit, tbl_read, outcome, index_ratio, table_ratio)
  VALUES (p_now, p_started_at, p_idx_hit, p_idx_read, p_tbl_hit, p_tbl_read, v_outcome, v_idx, v_tbl);

  IF v_alert THEN
    INSERT INTO rag_ops.cache_hit_events (at, kind, detail)
    VALUES (p_now, 'alert', pg_catalog.jsonb_build_object('index_ratio', v_idx, 'table_ratio', v_tbl, 'consecutive_low', v_consecutive,
                                                         'threshold', v_set.index_threshold));
  END IF;
  IF v_restart THEN
    INSERT INTO rag_ops.cache_hit_events (at, kind, detail)
    VALUES (p_now, 'restart', pg_catalog.jsonb_build_object('started_at', p_started_at, 'previous_started_at', v_prev.postmaster_started_at,
                                                           'notice', v_notice));
  END IF;

  DELETE FROM rag_ops.cache_hit_snapshots WHERE taken_at < p_now - v_set.retention;
  DELETE FROM rag_ops.cache_hit_events WHERE at < p_now - v_set.retention;

  RETURN pg_catalog.jsonb_build_object(
    'outcome', v_outcome,
    'index_ratio', v_idx,
    'table_ratio', v_tbl,
    'consecutive_low', v_consecutive,
    'threshold', v_set.index_threshold,
    'alert', v_alert,
    'restart', v_restart,
    'restart_notice', v_notice,
    'prewarm', v_restart
  );
END
$fn$;

-- Thin read layer: the live cumulative counters.
CREATE OR REPLACE FUNCTION rag_ops.cache_hit_sample(
  OUT idx_hit bigint,
  OUT idx_read bigint,
  OUT tbl_hit bigint,
  OUT tbl_read bigint,
  OUT started_at timestamptz
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $fn$
  SELECT (SELECT COALESCE(pg_catalog.sum(i.idx_blks_hit), 0)::bigint FROM pg_catalog.pg_statio_user_indexes i),
         (SELECT COALESCE(pg_catalog.sum(i.idx_blks_read), 0)::bigint FROM pg_catalog.pg_statio_user_indexes i),
         (SELECT COALESCE(pg_catalog.sum(t.heap_blks_hit), 0)::bigint FROM pg_catalog.pg_statio_user_tables t),
         (SELECT COALESCE(pg_catalog.sum(t.heap_blks_read), 0)::bigint FROM pg_catalog.pg_statio_user_tables t),
         pg_catalog.pg_postmaster_start_time()
$fn$;

-- Thin prewarm layer: one index through pg_prewarm, resolved in the extension's own schema. Never raises.
CREATE OR REPLACE FUNCTION rag_ops.cache_hit_prewarm_index(p_index regclass)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $fn$
DECLARE
  v_schema text;
  v_blocks bigint;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_class c WHERE c.oid = p_index AND c.relkind = 'i') THEN
    RETURN pg_catalog.jsonb_build_object('status', 'not_index');
  END IF;
  SELECT n.nspname INTO v_schema
    FROM pg_catalog.pg_extension e JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
   WHERE e.extname = 'pg_prewarm';
  IF v_schema IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('status', 'unavailable');
  END IF;
  EXECUTE pg_catalog.format('SELECT %I.pg_prewarm($1)', v_schema) INTO v_blocks USING p_index;
  RETURN pg_catalog.jsonb_build_object('status', 'prewarmed', 'blocks', v_blocks);
EXCEPTION WHEN OTHERS THEN
  RETURN pg_catalog.jsonb_build_object('status', 'failed', 'sqlstate', SQLSTATE);
END
$fn$;

CREATE OR REPLACE FUNCTION rag_ops.cache_hit_prewarm()
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $fn$
DECLARE
  v_name text;
  v_rel regclass;
  v_one jsonb;
  v_results jsonb := '[]'::jsonb;
  v_total integer := 0;
  v_done integer := 0;
BEGIN
  FOR v_name IN
    SELECT pg_catalog.unnest(s.prewarm_indexes) FROM rag_ops.cache_hit_settings s WHERE s.id
  LOOP
    v_total := v_total + 1;
    v_rel := pg_catalog.to_regclass(v_name);
    IF v_rel IS NULL THEN
      v_one := pg_catalog.jsonb_build_object('status', 'missing');
    ELSE
      v_one := rag_ops.cache_hit_prewarm_index(v_rel);
    END IF;
    IF v_one ->> 'status' = 'prewarmed' THEN
      v_done := v_done + 1;
    END IF;
    v_results := v_results || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('index', v_name) || v_one);
  END LOOP;
  RETURN pg_catalog.jsonb_build_object('indexes', v_total, 'prewarmed', v_done, 'results', v_results);
END
$fn$;

-- Thin send layer: Telegram sendMessage through pg_net with the two Vault secrets. Returns a code, never raises.
CREATE OR REPLACE FUNCTION rag_ops.cache_hit_deliver(p_text text)
RETURNS text
LANGUAGE plpgsql
SET search_path = ''
AS $fn$
DECLARE
  v_token text;
  v_chat text;
BEGIN
  IF pg_catalog.to_regclass('vault.decrypted_secrets') IS NULL THEN
    RETURN 'vault_unavailable';
  END IF;
  SELECT s.decrypted_secret INTO v_token FROM vault.decrypted_secrets s WHERE s.name = 'telegram_alert_bot_token' LIMIT 1;
  SELECT s.decrypted_secret INTO v_chat FROM vault.decrypted_secrets s WHERE s.name = 'telegram_alert_chat_id' LIMIT 1;
  IF COALESCE(pg_catalog.btrim(v_token), '') = '' OR COALESCE(pg_catalog.btrim(v_chat), '') = '' THEN
    RETURN 'missing_secret';
  END IF;
  IF pg_catalog.to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') IS NULL THEN
    RETURN 'pg_net_unavailable';
  END IF;
  PERFORM net.http_post(
    url := 'https://api.telegram.org/bot' || pg_catalog.btrim(v_token) || '/sendMessage',
    body := pg_catalog.jsonb_build_object('chat_id', pg_catalog.btrim(v_chat), 'text', p_text, 'disable_web_page_preview', true),
    params := '{}'::jsonb,
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 10000
  );
  RETURN 'queued';
EXCEPTION WHEN OTHERS THEN
  RETURN 'failed';
END
$fn$;

-- The scheduled entry point: sample, decide, prewarm, send.
CREATE OR REPLACE FUNCTION rag_ops.cache_hit_tick(p_now timestamptz DEFAULT pg_catalog.now())
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $fn$
DECLARE
  v_s record;
  v_r jsonb;
  v_prewarm jsonb;
  v_label text;
  v_status text;
BEGIN
  SELECT * INTO v_s FROM rag_ops.cache_hit_sample();
  v_r := rag_ops.cache_hit_observe(v_s.idx_hit, v_s.idx_read, v_s.tbl_hit, v_s.tbl_read, v_s.started_at, p_now);
  SELECT COALESCE(s.database_label, pg_catalog.current_database()) INTO v_label FROM rag_ops.cache_hit_settings s WHERE s.id;

  IF (v_r ->> 'prewarm')::boolean THEN
    v_prewarm := rag_ops.cache_hit_prewarm();
    INSERT INTO rag_ops.cache_hit_events (at, kind, detail) VALUES (p_now, 'prewarm', v_prewarm);
    v_r := v_r || pg_catalog.jsonb_build_object('prewarmed', v_prewarm -> 'prewarmed', 'prewarm_indexes', v_prewarm -> 'indexes');
  END IF;

  IF (v_r ->> 'alert')::boolean THEN
    v_status := rag_ops.cache_hit_deliver(pg_catalog.format(
      '[myRAG] %s: index cache hit ratio %s%% (tables %s%%) below %s%% for %s samples in a row',
      v_label,
      pg_catalog.round((v_r ->> 'index_ratio')::numeric * 100, 2),
      COALESCE(pg_catalog.round((v_r ->> 'table_ratio')::numeric * 100, 2)::text, 'n/a'),
      pg_catalog.round((v_r ->> 'threshold')::numeric * 100, 2),
      v_r ->> 'consecutive_low'));
    INSERT INTO rag_ops.cache_hit_events (at, kind, detail)
    VALUES (p_now, 'delivery', pg_catalog.jsonb_build_object('for', 'alert', 'status', v_status));
    v_r := v_r || pg_catalog.jsonb_build_object('alert_delivery', v_status);
  END IF;

  IF (v_r ->> 'restart_notice')::boolean THEN
    v_status := rag_ops.cache_hit_deliver(pg_catalog.format(
      '[myRAG] %s: database restarted at %s UTC; prewarmed %s of %s indexes',
      v_label,
      pg_catalog.to_char(v_s.started_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI'),
      COALESCE(v_prewarm ->> 'prewarmed', '0'),
      COALESCE(v_prewarm ->> 'indexes', '0')));
    INSERT INTO rag_ops.cache_hit_events (at, kind, detail)
    VALUES (p_now, 'delivery', pg_catalog.jsonb_build_object('for', 'restart', 'status', v_status));
    v_r := v_r || pg_catalog.jsonb_build_object('restart_delivery', v_status);
  END IF;

  IF pg_catalog.to_regclass('cron.job_run_details') IS NOT NULL AND pg_catalog.to_regclass('cron.job') IS NOT NULL THEN
    DELETE FROM cron.job_run_details d
     USING cron.job j
     WHERE d.jobid = j.jobid AND j.jobname = 'myrag-cache-hit-sample' AND d.end_time < p_now - interval '2 days';
  END IF;

  RETURN v_r;
END
$fn$;

-- Privileges: owner only. Nothing in rag_ops is reachable by PUBLIC, anon, authenticated or service_role.
REVOKE ALL ON SCHEMA rag_ops FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA rag_ops FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA rag_ops FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA rag_ops FROM PUBLIC;
DO $grants$
DECLARE
  v_role text;
BEGIN
  FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles r WHERE r.rolname = v_role) THEN
      EXECUTE pg_catalog.format('REVOKE ALL ON SCHEMA rag_ops FROM %I', v_role);
      EXECUTE pg_catalog.format('REVOKE ALL ON ALL TABLES IN SCHEMA rag_ops FROM %I', v_role);
      EXECUTE pg_catalog.format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA rag_ops FROM %I', v_role);
      EXECUTE pg_catalog.format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA rag_ops FROM %I', v_role);
    END IF;
  END LOOP;
END
$grants$;

-- Schedule: skipped with a notice when pg_cron is missing; re-running replaces the job.
DO $cache_hit_schedule$
BEGIN
  IF pg_catalog.to_regprocedure('cron.schedule(text,text,text)') IS NULL OR pg_catalog.to_regclass('cron.job') IS NULL THEN
    RAISE NOTICE 'cache-hit-alert: pg_cron is not installed; nothing scheduled';
    RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'myrag-cache-hit-sample') THEN
    PERFORM cron.unschedule('myrag-cache-hit-sample');
  END IF;
  PERFORM cron.schedule('myrag-cache-hit-sample', '*/15 * * * *', 'SELECT rag_ops.cache_hit_tick();');
END
$cache_hit_schedule$;

-- Uninstall (rollback): run these lines without the leading "-- ".
-- >>> uninstall
-- DO $cache_hit_uninstall$
-- BEGIN
--   IF pg_catalog.to_regclass('cron.job') IS NOT NULL AND EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'myrag-cache-hit-sample') THEN
--     PERFORM cron.unschedule('myrag-cache-hit-sample');
--   END IF;
-- END
-- $cache_hit_uninstall$;
-- DROP SCHEMA IF EXISTS rag_ops CASCADE;
-- <<< uninstall
-- Optional, also removes the two secrets: DELETE FROM vault.secrets WHERE name IN ('telegram_alert_bot_token', 'telegram_alert_chat_id');
