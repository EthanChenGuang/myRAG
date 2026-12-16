# Quick 261208-chalrt: cache hit-ratio Telegram alert and pg_prewarm after restart

status: done

## What
- `supabase/optional/cache-hit-alert.sql` (operator-run, no migration number): schema `rag_ops` (RLS on, no policy, revoked from PUBLIC, anon, authenticated, service_role), settings/snapshots/state/events tables, job `myrag-cache-hit-sample` every 15 minutes.
- Core rule `rag_ops.cache_hit_observe` (pure SQL): delta ratios, skips idle, counter reset and restart samples; alert after `consecutive_required` (2) index samples below `index_threshold` (0.99); `cooldown` (6 h) per alert; restart notice with its own marker; retention cleanup.
- Thin layers: `cache_hit_sample` (pg_statio), `cache_hit_prewarm` / `cache_hit_prewarm_index` (pg_prewarm in its extension schema; missing index or extension skipped), `cache_hit_deliver` (Vault secrets `telegram_alert_bot_token`, `telegram_alert_chat_id`, pg_net; returns a code, never raises), `cache_hit_tick` (entry point).
- No SECURITY DEFINER; every function `SET search_path = ''`. Purge hook / inventory: not applicable (no tenant data, ops counters only).
- Owner guide: `OWNER-APPLY.md` (Chinese).

## Decisions (standing authority)
- Owner-only access (pg_cron runs as postgres); nothing granted to service_role since no app path calls it.
- Cooldown marks at decision time, also when delivery is not possible (no repeated rows every 15 minutes).

## Gates
- `node --import tsx --test tests/rag-db/cache-hit-alert.test.mts`: 14/14 (both tenant modes for install, grants, search_path). Mutation check: alerting on one low sample fails 2 tests.
- `tests/rag-db/*grants*.test.mts`: 65 pass, 0 fail (1 skipped); `*search-path*`: 32/32.
- `npx next typegen && npx tsc --noEmit`: 0 errors; `npm run typecheck:new`: ok; check-rag-boundary, check-config, check-language-literals, check-settings-classification: ok.
- No real database touched.
