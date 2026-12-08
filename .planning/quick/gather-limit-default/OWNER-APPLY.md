# 迁移 1044：medical 开启词法 gather 上限（50000）的 owner 操作单

背景：1043 的上限 `rag.lexical_gather_limit` 只能用会话/角色参数设置，而 Supabase 上 postgres 不是超级用户，`ALTER ROLE ... SET rag.*` 和 `ALTER FUNCTION ... SET rag.*` 都报 42501。1044 新增配置表 `public.rag_runtime_settings`，两个检索函数在会话参数为空时读表里的 `lexical_gather_limit`。优先级：会话/角色参数（任何非空值，包括 `'0'`）> 配置表 > 无上限。没有行时行为与 1043 未设置时完全一致。

目标项目：`myrag-medical`（`fsgaeysipkukqoocgzbx`），通过 Management API：`POST https://api.supabase.com/v1/projects/fsgaeysipkukqoocgzbx/database/query`，body `{"query": "...", "read_only": true}`（写入时去掉 `read_only`）。每次写入都需要 owner 在执行会话里批准。

## 1. 只读预检查

```sql
-- 1043 已应用、1044 尚未应用（期望：两行 has_1043 = true，has_1044 = false）
SELECT p.proname,
       strpos(p.prosrc, 'lexical-gather-bounded') > 0 AS has_1043,
       strpos(p.prosrc, 'runtime-settings-fallback') > 0 AS has_1044,
       p.prosecdef AS definer, p.proconfig
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks');

-- 1043 的赋值语句在每个函数里恰好出现一次（期望：两行 n = 1）
SELECT p.proname,
       (length(p.prosrc) - length(replace(p.prosrc, 'v_gather_setting := pg_catalog.current_setting(''rag.lexical_gather_limit'', true);', '')))
         / length('v_gather_setting := pg_catalog.current_setting(''rag.lexical_gather_limit'', true);') AS n
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks');

-- 表还不存在（期望：NULL）；角色上没有残留设置（期望：0 行）
SELECT to_regclass('public.rag_runtime_settings');
SELECT r.rolname, s.setconfig FROM pg_db_role_setting s JOIN pg_roles r ON r.oid = s.setrole
WHERE EXISTS (SELECT 1 FROM unnest(s.setconfig) c WHERE c LIKE 'rag.%');

-- 规模参考（tenant 的当前可检索 chunk 数）
SELECT tenant_key, count(*) FROM public.document_chunks WHERE is_current AND status IN ('ready', 'variant') GROUP BY 1 ORDER BY 2 DESC LIMIT 5;
```

若第一条显示 `has_1043 = false`，先按 AGENTS.md 的顺序应用 1035、1036、1043，再继续。

## 2. 应用迁移 1044 并设值 50000（写入）

1. 把 `supabase/migrations/1044_lexical_gather_default.sql` 全文作为 `query` 发送（不带 `read_only`）。文件自带 `BEGIN/COMMIT`，可重复执行。
2. 设值：

```sql
INSERT INTO public.rag_runtime_settings (key, value, updated_at)
VALUES ('lexical_gather_limit', '50000', now())
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at;
```

3. 应用后核对（只读）：

```sql
SELECT p.proname, strpos(p.prosrc, 'runtime-settings-fallback') > 0 AS has_1044, p.prosecdef, p.proconfig,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks');
-- 期望：has_1044 = true，prosecdef = false，proconfig = {search_path=""}，anon_exec = auth_exec = false

SELECT c.relrowsecurity, (SELECT count(*) FROM pg_policy p WHERE p.polrelid = c.oid) AS policies,
       has_table_privilege('anon', c.oid, 'SELECT') AS anon_sel, has_table_privilege('authenticated', c.oid, 'SELECT') AS auth_sel,
       has_table_privilege('service_role', c.oid, 'SELECT') AS sr_sel, has_table_privilege('service_role', c.oid, 'INSERT') AS sr_ins
FROM pg_class c WHERE c.oid = 'public.rag_runtime_settings'::regclass;
-- 期望：true, 0, false, false, true, false

SELECT * FROM public.rag_runtime_settings;
```

函数是 VOLATILE，每次调用读当前快照，不需要重连 PostgREST 或重新部署应用。

注意：BM25 腿（`RAG_LEXICAL_SCORING=bm25`）的 gather 上限还要求 `rag.bm25_first_pass_limit` 已设置，而它同样只能用会话参数设置，1044 没有为它提供表默认值。所以在 medical 上这一行只限制 ts_rank_cd 词法腿（`hybrid_search_chunks`）；若 medical 走 BM25，需要另开任务给 `bm25_first_pass_limit` 加同样的表默认值。

## 3. 回退

```sql
-- 立即回退（推荐）：删掉行，函数回到无上限（与 1043 未设置一致）
DELETE FROM public.rag_runtime_settings WHERE key = 'lexical_gather_limit';
```

完全撤销函数改动：重新执行 `supabase/migrations/1043_lexical_gather_bounded.sql`（函数体回到 1043，不再读表）。表可以保留；如要删除：`DROP TABLE IF EXISTS public.rag_runtime_settings;`（只能在函数已回到 1043 之后执行，否则检索调用会报表不存在）。

## 4. 计时对比方法

同一会话内用事务和 `SET LOCAL` 对比，不影响其他连接，最后 `ROLLBACK`。用 owner 之前实测过的 13 词和 5 词查询（各跑一次冷、两次热，取中位数），tokens 用应用分词结果。

```sql
-- A：强制关闭上限（会话参数 '0' 优先于表）
BEGIN;
SET LOCAL ROLE service_role;
SET LOCAL rag.lexical_gather_limit = '0';
EXPLAIN (ANALYZE, BUFFERS, TIMING)
SELECT * FROM public.hybrid_search_chunks(p_tenant_key => '<tenant>', p_profile_id => '<profile>', p_query_embedding => NULL,
  p_lexical_tokens => ARRAY['<tok1>', '<tok2>', '...']::text[], p_dense_limit => 0, p_lexical_limit => 20);
ROLLBACK;

-- B：不设会话参数，读表里的 50000
BEGIN;
SET LOCAL ROLE service_role;
EXPLAIN (ANALYZE, BUFFERS, TIMING)
SELECT * FROM public.hybrid_search_chunks(p_tenant_key => '<tenant>', p_profile_id => '<profile>', p_query_embedding => NULL,
  p_lexical_tokens => ARRAY['<tok1>', '<tok2>', '...']::text[], p_dense_limit => 0, p_lexical_limit => 20);
ROLLBACK;
```

记录每次的 `Execution Time` 和 shared hit/read。预期与 owner 的 SET LOCAL 实测一致（13 词冷启动约 2730→1037 ms，5 词约 1712→324 ms）。再在 medical 站点上问同样两个问题，看 `[Document Search]` 日志里的检索耗时是否同样下降，以确认 PostgREST 路径确实读到了表值（B 不依赖任何会话或角色参数）。
