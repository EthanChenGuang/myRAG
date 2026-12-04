-- Optional: keep the chat function warm from Supabase (works on every Vercel plan). OPERATOR-RUN, NOT A MIGRATION.
--
-- No setup script, migration runner or test applies this file; the migrations loader reads supabase/migrations/ only. An operator
-- runs it once in the Supabase SQL editor of the site's own project after replacing the two placeholders below. It is safe to run
-- again: the secrets are updated in place and cron.schedule replaces a job of the same name.
--
-- What it installs:
--   * two Vault secrets: the site's base URL (rag_keep_warm_url) and the keep-warm secret (rag_keep_warm_secret);
--   * rag-keep-warm-chat: every 4 minutes, GET /api/chat with the header x-keep-warm-secret. The route answers 204 after loading the
--     chat modules and opening a connection to Supabase; it reads and writes no row and runs no retrieval or model;
--   * rag-keep-warm-cleanup: daily, deletes this job's cron.job_run_details rows older than 2 days (not cleaned automatically).
--
-- Requirements:
--   * the pg_cron, pg_net and supabase_vault extensions (Supabase: Database > Extensions);
--   * the app deployed with RAG_KEEP_WARM=true and RAG_KEEP_WARM_SECRET set (32 characters or more) to the value stored here.
--     With RAG_KEEP_WARM unset or false the route answers 405 to every ping and nothing else happens.
--
-- The secret lives only in Vault: it is never written into the job's command text, so cron.job does not show it. pg_net is
-- asynchronous; its responses land in net._http_response, which pg_net clears on its own.
--
-- Vercel Cron instead (Pro plans; Hobby allows only daily runs, which do not keep a function warm): Vercel sends GET with
-- `Authorization: Bearer $CRON_SECRET`; set CRON_SECRET to the value of RAG_KEEP_WARM_SECRET and add a crons entry
-- {"path": "/api/chat", "schedule": "*/4 * * * *"} in that site's Vercel project, not in the committed vercel.json.

DO $setup$
DECLARE
  v_url text := '<APP_URL>';
  v_secret text := '<RAG_KEEP_WARM_SECRET>';
  v_id uuid;
BEGIN
  IF v_url LIKE '<%' OR v_url !~ '^https://[^/]+' THEN
    RAISE EXCEPTION 'keep-warm-schedule: replace <APP_URL> with the site base URL, for example https://app.example.com';
  END IF;
  IF v_secret LIKE '<%' OR length(v_secret) < 32 THEN
    RAISE EXCEPTION 'keep-warm-schedule: replace <RAG_KEEP_WARM_SECRET> with the deployed secret (32 characters or more)';
  END IF;
  v_url := rtrim(v_url, '/');

  SELECT s.id INTO v_id FROM vault.secrets s WHERE s.name = 'rag_keep_warm_url';
  IF v_id IS NULL THEN
    PERFORM vault.create_secret(v_url, 'rag_keep_warm_url', 'myRAG site base URL for the keep-warm ping');
  ELSE
    PERFORM vault.update_secret(v_id, v_url);
  END IF;

  SELECT s.id INTO v_id FROM vault.secrets s WHERE s.name = 'rag_keep_warm_secret';
  IF v_id IS NULL THEN
    PERFORM vault.create_secret(v_secret, 'rag_keep_warm_secret', 'x-keep-warm-secret of GET /api/chat');
  ELSE
    PERFORM vault.update_secret(v_id, v_secret);
  END IF;
END
$setup$;

SELECT cron.schedule(
  'rag-keep-warm-chat',
  '*/4 * * * *',
  $job$
  SELECT net.http_get(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'rag_keep_warm_url') || '/api/chat',
    headers := jsonb_build_object(
      'x-keep-warm-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'rag_keep_warm_secret')
    ),
    timeout_milliseconds := 10000
  ) AS request_id;
  $job$
);

SELECT cron.schedule(
  'rag-keep-warm-cleanup',
  '23 4 * * *',
  $job$
  DELETE FROM cron.job_run_details d
   USING cron.job j
   WHERE d.jobid = j.jobid
     AND j.jobname LIKE 'rag-keep-warm-%'
     AND d.end_time < now() - interval '2 days';
  $job$
);

-- To check it: SELECT status_code, created FROM net._http_response ORDER BY created DESC LIMIT 5;  (204 = warm, 405 = switch off or
-- wrong secret). The app logs one line per ping: [Keep Warm] ping {"coldStart":false,"ms":..,"supabase":"ok"}.
--
-- To remove the schedule:
--
-- SELECT cron.unschedule('rag-keep-warm-chat');
-- SELECT cron.unschedule('rag-keep-warm-cleanup');
-- DELETE FROM vault.secrets WHERE name IN ('rag_keep_warm_url', 'rag_keep_warm_secret');
