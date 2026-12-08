# 迁移 1044：medical 开启词法 gather 上限（50000）和 BM25 首轮上限（1）的 owner 操作单

背景：1043 的 `rag.lexical_gather_limit` 和 1036 的 `rag.bm25_first_pass_limit` 只能用会话/角色参数设置，而 Supabase 上 postgres 不是超级用户，`ALTER ROLE ... SET rag.*` 和 `ALTER FUNCTION ... SET rag.*` 都报 42501。1044 新增配置表 `public.rag_runtime_settings`，检索函数在会话参数为空时读表：

| 表 key | 对应会话参数 | 读它的函数 | 推荐值 | 依据 |
| --- | --- | --- | --- | --- |
| `lexical_gather_limit` | `rag.lexical_gather_limit`（1043） | `hybrid_search_chunks`、`rag_bm25_search_chunks` | `50000` | owner 批准；SET LOCAL 实测 13 词冷启动 2730→1037 ms，5 词 1712→324 ms；04-53 bench 的值 |
| `bm25_first_pass_limit` | `rag.bm25_first_pass_limit`（1036） | `rag_bm25_search_chunks` | `1` | `1` 被钳到候选上限（`p_candidate_limit`，应用默认 min(2000, max(500, 5×limit))），即"首轮最多送候选上限那么多行"；04-53 bench 的变体 e/g 和 04-53-SUMMARY、AGENTS.md 的运维说明都用 `'1'`（`.planning/debug/lexical-gather-bound-bench.md`）。BM25 腿只有首轮有上限时 gather 上限才生效，所以 medical 走 BM25 时两行都要设 |

优先级（每个 key 各自独立）：会话/角色参数（任何非空值，包括 `'0'`）> 配置表 > 无上限。没有行时行为与 1036/1043 未设置时完全一致。只有 medical 用 `RAG_LEXICAL_SCORING=bm25`（且统计已就绪）时 `bm25_first_pass_limit` 才有作用；只用 ts_rank_cd 腿时可以只设第一行。

注意：1036 首轮上限在匹配行数超过上限时可能改变 BM25 结果（与 gather 上限相同），fixture eval 只证明无回归，真实规模的影响以计时和抽查为准。

目标项目：`myrag-medical`（`fsgaeysipkukqoocgzbx`），通过 Management API：`POST https://api.supabase.com/v1/projects/fsgaeysipkukqoocgzbx/database/query`，body `{"query": "...", "read_only": true}`（写入时去掉 `read_only`）。每次写入都需要 owner 在执行会话里批准。

## 1. 只读预检查

```sql
-- 1043 已应用、1044 尚未应用（期望：两行 has_1043 = true，has_1044 = false）
SELECT p.proname,
       strpos(p.prosrc, 'lexical-gather-bounded') > 0 AS has_1043,
       strpos(p.prosrc, 'rs-fallback:gather') > 0 AS has_1044,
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

-- BM25 是否在用：部署环境变量 RAG_PIPELINE=v2、RAG_LEXICAL_SEARCH=true、RAG_LEXICAL_SCORING=bm25，且统计就绪（期望 status = 'ready'）
SELECT tenant_key, status FROM public.rag_lexical_stats_state ORDER BY 1 LIMIT 10;

-- 1036 的首轮读取存在、1044 两处都还没打补丁
SELECT p.proname, strpos(p.prosrc, 'rs-fallback:gather') > 0 AS gather_patched, strpos(p.prosrc, 'rs-fallback:first-pass') > 0 AS fp_patched,
       strpos(p.prosrc, 'v_pre_setting := pg_catalog.current_setting(''rag.bm25_first_pass_limit'', true);') > 0 AS has_1036_read
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks');
-- 期望：gather_patched = fp_patched = false；rag_bm25_search_chunks 的 has_1036_read = true
```

若第一条显示 `has_1043 = false`，先按 AGENTS.md 的顺序应用 1035、1036、1043，再继续。

## 2. 应用迁移 1044 并设值 50000（写入）

1. 把 `supabase/migrations/1044_lexical_gather_default.sql` 全文作为 `query` 发送（不带 `read_only`）。文件自带 `BEGIN/COMMIT`，可重复执行。
2. 设值：

```sql
INSERT INTO public.rag_runtime_settings (key, value, updated_at)
VALUES ('lexical_gather_limit', '50000', now()),
       ('bm25_first_pass_limit', '1', now())
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at;
-- 只开 ts_rank_cd 腿时可以只插第一行；两行互不依赖，可分别插入、分别删除。
```

3. 应用后核对（只读）：

```sql
SELECT p.proname, strpos(p.prosrc, 'rs-fallback:gather') > 0 AS gather_patched, strpos(p.prosrc, 'rs-fallback:first-pass') > 0 AS fp_patched,
       p.prosecdef, p.proconfig,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks');
-- 期望：两个函数 gather_patched = true；rag_bm25_search_chunks 的 fp_patched = true（hybrid 为 false）；prosecdef = false，proconfig = {search_path=""}，anon_exec = auth_exec = false

SELECT c.relrowsecurity, (SELECT count(*) FROM pg_policy p WHERE p.polrelid = c.oid) AS policies,
       has_table_privilege('anon', c.oid, 'SELECT') AS anon_sel, has_table_privilege('authenticated', c.oid, 'SELECT') AS auth_sel,
       has_table_privilege('service_role', c.oid, 'SELECT') AS sr_sel, has_table_privilege('service_role', c.oid, 'INSERT') AS sr_ins
FROM pg_class c WHERE c.oid = 'public.rag_runtime_settings'::regclass;
-- 期望：true, 0, false, false, true, false

SELECT * FROM public.rag_runtime_settings;
```

函数是 VOLATILE，每次调用读当前快照，不需要重连 PostgREST 或重新部署应用。

## 3. 回退

```sql
-- 立即回退（推荐）：删掉行，对应上限回到未设置（与 1036/1043 未设置一致）；两行可分别删
DELETE FROM public.rag_runtime_settings WHERE key IN ('lexical_gather_limit', 'bm25_first_pass_limit');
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

-- BM25 腿的 A：在同一事务里 SET LOCAL rag.bm25_first_pass_limit = '0' 和 rag.lexical_gather_limit = '0'，调用 rag_bm25_search_chunks
--   (p_tenant_key, p_profile_id, p_query_embedding => NULL, p_lexical_tokens, p_lexical_limit => 20, p_k1 => 1.2, p_b => 0.75,
--    p_candidate_limit => 500)；B 不设会话参数，直接读两行表值。

-- B：不设会话参数，读表里的 50000
BEGIN;
SET LOCAL ROLE service_role;
EXPLAIN (ANALYZE, BUFFERS, TIMING)
SELECT * FROM public.hybrid_search_chunks(p_tenant_key => '<tenant>', p_profile_id => '<profile>', p_query_embedding => NULL,
  p_lexical_tokens => ARRAY['<tok1>', '<tok2>', '...']::text[], p_dense_limit => 0, p_lexical_limit => 20);
ROLLBACK;
```

记录每次的 `Execution Time` 和 shared hit/read。预期与 owner 的 SET LOCAL 实测一致（13 词冷启动约 2730→1037 ms，5 词约 1712→324 ms）。再在 medical 站点上问同样两个问题，看 `[Document Search]` 日志里的检索耗时是否同样下降，以确认 PostgREST 路径确实读到了表值（B 不依赖任何会话或角色参数）。
