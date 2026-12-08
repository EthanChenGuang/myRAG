# 2026-12-08 owner desk: medical (fsgaeysipkukqoocgzbx)

## Task C: cache hit-ratio Telegram alert, APPLIED (owner said "esegui" in the owner desk session)

Source: `supabase/optional/cache-hit-alert.sql` at 410add2b (exec/quick-cache-hit-alert), run whole via the Management API as postgres.

Pre-checks (read-only, before):
- Extensions: pg_prewarm 1.2, supabase_vault 0.3.2 present; pg_cron, pg_net missing.
- idx_document_chunks_embedding, idx_document_chunks_lexical_tsv: present.
- Vault secrets telegram_alert_bot_token, telegram_alert_chat_id: absent (names only checked).
- Index hit ratio since reset: 0.99747. Postmaster start: 2026-12-07 14:22:07Z.
- rag_ops: absent; cron.job: absent.

Executed:
1. `CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;` (1.6.4), `CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;` (0.20.4).
2. The whole cache-hit-alert.sql.
3. `UPDATE rag_ops.cache_hit_settings SET database_label = 'rag-med';`

Verified after:
- rag_ops tables cache_hit_events, cache_hit_settings, cache_hit_snapshots, cache_hit_state: RLS on, 0 policies.
- cron.job myrag-cache-hit-sample, `*/15 * * * *`, `SELECT rag_ops.cache_hit_tick();`, active.
- anon, authenticated, service_role: no USAGE on rag_ops, no table privilege.
- 6 rag_ops functions, none SECURITY DEFINER.
- Not sending yet: the two Vault secrets are absent (events read delivery/missing_secret). Test message not sent.

Rollback: unschedule myrag-cache-hit-sample, then `DROP SCHEMA IF EXISTS rag_ops CASCADE;` (uninstall section of the file). Optional: drop extensions pg_net, pg_cron.

## Task B: rag.lexical_gather_limit, BLOCKED (nothing changed)

- has_parameter_privilege('postgres','rag.lexical_gather_limit','SET') = false; postgres not superuser; pg_parameter_acl has no rag.* row.
- authenticator rolconfig: no rag.* setting. service_role rolconfig: statement_timeout=300s only.
- hybrid_search_chunks and rag_bm25_search_chunks (1 overload each) read rag.lexical_gather_limit: yes.
- Supabase still needs to run as superuser: `GRANT SET ON PARAMETER rag.lexical_gather_limit TO postgres;`.
- Dispatcher note: the app retrieves through service_role; the setting likely belongs on service_role (check PostgREST impersonated-role settings support first).
