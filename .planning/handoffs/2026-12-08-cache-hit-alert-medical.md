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

## Private eval files on medical storage (read-only lookup, 2026-12-08 ~11:15Z)

Only private bucket with eval data: `eval-artifacts` (public = false), 858 objects, 4,455,135,308 bytes, all under `medical/` (2026-11-26 .. 2026-12-06). Names and sizes from `storage.objects` only; nothing downloaded, no write, bucket unchanged.

### A) 08.1-09 ref-a / ref-b baseline files: MISSING
- 0 objects whose name matches ref-a, ref-b, refa, refb or reference in any bucket. They were never uploaded (consistent with "only on the 08.1-07 session disk"). The 08.1-07 session must re-create or upload them.

### B) 08.1-28 design effect inputs
- Golden v1r: FOUND. `medical/phase-08.1/review/golden-v1r/golden-v1r-655d8142.jsonl` (232,788 B), with `ledger-2b064ff0.jsonl` (105,472 B) and `report-3584645d.json` (2,310 B), 2026-12-05.
- Current export: FOUND (likely). `medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part00..05` (6 parts, 236,219,352 B) + `SHA256SUMS` + `README.txt`, 2026-12-03. Also `fine-tune/logs/export.v1.txt` (194 B). Whether formal-export is the one "currently in force" must be checked against its README/SHA256SUMS by the executor.
- Step 11 per-item results for M10 and the default model: NOT FOUND as separate objects. Closest: `review/inputs/lists/rebuild-rerank-M10.jsonl` (683,768 B) and `rebuild-rerank-default.jsonl` (683,714 B), and the run archives `review/run-v1/run-v1-20261203.tar.gz` (1,399,133 B), `run-v1-20261205.tar.gz` (1,491,445 B); the per-item results may be inside the archives, which cannot be listed without a download. Treat as missing until the executor confirms.
- Other context: `review-machine/frozen/{set,verdict,reserve}.jsonl`, `split-manifest.json` (2026-12-06); `golden/golden-v1.jsonl` (569,714 B).

### Safe hand-off to the executor session
- The executor must not get the service role key. The owner creates short-lived signed URLs (Dashboard > Storage > eval-artifacts > object > Get URL, expiry e.g. 1 hour) and passes them to the executor directly, or downloads and attaches the files.
- The executor saves only under gitignored paths: `eval/golden/private/` or `eval/out/` (both in .gitignore, verified) or its scratchpad; verifies SHA256SUMS where present; reports ids, counts and hashes only; deletes local copies after use.

## Telegram test and keep-warm (2026-12-08 ~11:40-11:55Z)

- Vault telegram_alert_bot_token, telegram_alert_chat_id: present, non-empty (existence check only). Owner said "esegui": `rag_ops.cache_hit_deliver(...)` returned queued; net._http_response id 1: 200, no timeout. Owner received it.
- rag-med production dpl_8457Z2TNRsXJXBdsoMPA9myW3Hzp READY with RAG_KEEP_WARM and RAG_KEEP_WARM_SECRET (sensitive: not readable via API).
- Owner ran supabase/optional/keep-warm-schedule.sql (APP_URL https://rag-med.laoxiang.app) in the SQL editor with the secret.
- Verified: cron jobs 1 myrag-cache-hit-sample */15, 2 rag-keep-warm-chat */4, 3 rag-keep-warm-cleanup 23 4 * * *, all active; Vault rag_keep_warm_url, rag_keep_warm_secret present; first ping net._http_response id 2: 204, no timeout.
- Rollback: cron.unschedule('rag-keep-warm-chat'), cron.unschedule('rag-keep-warm-cleanup'), delete the two rag_keep_warm_* Vault secrets.
