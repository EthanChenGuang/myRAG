# 缓存命中率告警 + 重启自动预热：owner 应用说明

文件：`supabase/optional/cache-hit-alert.sql`（可选脚本，不是迁移，不占迁移号）。每个站点的 Supabase 项目各自在 SQL 编辑器里整份运行一次；重复运行安全（已有的表和设置保留，函数被替换，定时任务被重排）。

## 它装了什么
- schema `rag_ops`（PostgREST 不暴露）：4 张表全部开启 RLS、没有 policy；对 PUBLIC、anon、authenticated、service_role 撤销全部权限。只有 owner（postgres）通过 pg_cron 使用。
- `rag_ops.cache_hit_settings`（一行，可用 UPDATE 修改）：索引命中率阈值 0.99、连续次数 2、冷却 6 小时、保留 14 天、预热索引列表（`idx_document_chunks_embedding`、`idx_document_chunks_lexical_tsv`）、`database_label`（为空时用 current_database()，建议设成站点名或项目 ref，例如 `UPDATE rag_ops.cache_hit_settings SET database_label = 'rag-med';`）。
- `rag_ops.cache_hit_snapshots`：每 15 分钟记录 pg_statio_user_indexes / pg_statio_user_tables 的累计 hit/read 和 `pg_postmaster_start_time()`，只有数字。
- `rag_ops.cache_hit_events`：告警、重启、预热、发送结果（数字和状态码）。
- pg_cron 任务 `myrag-cache-hit-sample`，`*/15 * * * *`，执行 `SELECT rag_ops.cache_hit_tick();`。
- 规则：按与上一次快照的差值算命中率；差值为 0、计数器变小（被重置）、数据库重启的那一次都跳过、不告警。索引命中率连续 2 次低于 99% 时发一条 Telegram，之后 6 小时内不再发。检测到启动时间变化时，对两个索引做 pg_prewarm（索引不存在就跳过），并发一条"已重启并预热 N/M 个索引"的通知（单独的冷却标记）。消息只含站点标识、百分比、计数和时间。
- 没有 SECURITY DEFINER；所有函数 `SET search_path = ''`。

## 只读预检查（应用前）
```sql
SELECT extname, extversion FROM pg_extension WHERE extname IN ('pg_cron', 'pg_net', 'pg_prewarm', 'supabase_vault');
SELECT to_regclass('public.idx_document_chunks_embedding') AS embedding, to_regclass('public.idx_document_chunks_lexical_tsv') AS lexical;
SELECT name FROM vault.secrets WHERE name IN ('telegram_alert_bot_token', 'telegram_alert_chat_id');
SELECT sum(idx_blks_hit)::numeric / nullif(sum(idx_blks_hit) + sum(idx_blks_read), 0) AS index_ratio_since_reset FROM pg_statio_user_indexes;
SELECT pg_postmaster_start_time();
SELECT jobname FROM cron.job WHERE jobname = 'myrag-cache-hit-sample';
```
缺哪个扩展就先在 Database > Extensions 打开（pg_cron、pg_net、pg_prewarm、supabase_vault）。缺 pg_cron 时脚本照样装表和函数，只是不排任务；缺 pg_net 或 Vault 时只记录、不发送；缺 pg_prewarm 时只记录重启、不预热。都不会报错。

## Vault 填写（只写名字，值不要放进仓库或聊天）
在 Project Settings > Vault 新建两个 secret，名字必须完全一致：
1. `telegram_alert_bot_token` —— BotFather 给的 bot token
2. `telegram_alert_chat_id` —— 机器人要发到的 chat id

任何一个缺失或为空：不发送，事件记录为 `delivery / missing_secret`。

## 应用后检查
```sql
SELECT * FROM rag_ops.cache_hit_snapshots ORDER BY taken_at DESC LIMIT 5;
SELECT * FROM rag_ops.cache_hit_events ORDER BY at DESC LIMIT 20;
```
想立刻试发一条：`SELECT rag_ops.cache_hit_deliver('[myRAG] test');`（返回 `queued` 表示已交给 pg_net；结果在 `net._http_response`）。

## 回退
运行文件末尾 uninstall 段（去掉行首 `-- `）：
```sql
DO $$ BEGIN
  IF to_regclass('cron.job') IS NOT NULL AND EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'myrag-cache-hit-sample') THEN
    PERFORM cron.unschedule('myrag-cache-hit-sample');
  END IF;
END $$;
DROP SCHEMA IF EXISTS rag_ops CASCADE;
```
可选：`DELETE FROM vault.secrets WHERE name IN ('telegram_alert_bot_token', 'telegram_alert_chat_id');`

## 已知限制
- 预热在重启后最多晚 15 分钟（下一次采样时）。
- 冷却在"决定告警"时就计时：若当时 Vault 还没填，下一条告警要等冷却结束。
- pg_net 在请求发出前，请求 URL（含 bot token）短暂存在 `net.http_request_queue` 中。
