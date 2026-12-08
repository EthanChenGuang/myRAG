# OWNER-APPLY：迁移 1045 窄词法 GIN 索引（medical 性能清单第 4 项）

本文件给 owner 在 medical（`myrag-medical`，`fsgaeysipkukqoocgzbx`）上手动执行。执行会话没有连接任何真实数据库，下面的数字都要 owner 自己量。
其他站点（general / legal / finance）步骤相同，换项目即可。

## 这次改了什么

- 新索引 `idx_document_chunks_lexical_tenant_profile`：`USING gin (tenant_key, chunking_profile_id, lexical_tsv) WHERE lexical_tsv IS NOT NULL`，需要扩展 `btree_gin`（Supabase 自带，装在 `extensions` schema）。
- 两个函数（`hybrid_search_chunks`、`rag_bm25_search_chunks`）**一行没改**；结果逐字节不变，只是规划器多了一条更便宜的路径：位图索引扫描同时用上 `tenant_key = …`、`chunking_profile_id = ANY(…)` 和 `lexical_tsv @@ …`，别的租户的行不再回表。
- 旧索引 `idx_document_chunks_lexical_tsv`（0401）**不删**；确认新索引被用上之后可以选做删除（第 5 步）。
- 新索引不含 `is_current`、`status`（1033 规则），发布切换仍是 HOT 更新。
- 代价：多一个 GIN 索引的空间（预计比旧索引略大，因为每行多两个键）和写入时多一次 GIN 维护。

## 1. 只读预检查（SQL 编辑器或管理 API，`read_only: true`）

```sql
-- 1a. btree_gin 可用、是否已装
SELECT name, default_version, installed_version FROM pg_available_extensions WHERE name = 'btree_gin';

-- 1b. 现有词法索引及大小
SELECT c.relname, pg_size_pretty(pg_relation_size(c.oid)) AS size, i.indisvalid
FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
WHERE i.indrelid = 'public.document_chunks'::regclass
  AND c.relname IN ('idx_document_chunks_lexical_tsv', 'idx_document_chunks_lexical_tenant_profile', 'idx_document_chunks_live_profile');

-- 1c. 每个租户、每个方案的行数（看分布，挑一个租户做下面的对比）
SELECT tenant_key, chunking_profile_id, count(*) AS n, count(*) FILTER (WHERE lexical_tsv IS NOT NULL) AS with_lex
FROM public.document_chunks GROUP BY 1, 2 ORDER BY 3 DESC;

-- 1d. 一个常见词的命中行数（全部租户 vs 一个租户）。<词> 用该语言的常见词，按 rag_lexical_tsquery 规范化
SELECT count(*) AS all_tenants,
       count(*) FILTER (WHERE tenant_key = '<租户键>') AS one_tenant
FROM public.document_chunks
WHERE lexical_tsv @@ public.rag_lexical_tsquery(ARRAY['<词>']);
```

### 改前计划（静态等价语句；函数内部是动态 SQL，直接 EXPLAIN 函数调用看不到内部计划）

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT c.id FROM public.document_chunks c
WHERE c.tenant_key = '<租户键>' AND c.is_current AND c.status IN ('ready', 'variant')
  AND c.chunking_profile_id = ANY ('{legacy}'::text[])
  AND c.lexical_tsv @@ public.rag_lexical_tsquery(ARRAY['<词>']);
```

记录：用到的索引名、`Heap Blocks`、`Rows Removed by Filter` / `Rows Removed by Index Recheck`、`Buffers: shared hit/read`、`Execution Time`。
注意：EXPLAIN ANALYZE 会真的执行查询（只读，无写入）。

可选：看函数内部真实计划（会话能 `LOAD 'auto_explain'` 时）：

```sql
LOAD 'auto_explain';
SET auto_explain.log_min_duration = 0;
SET auto_explain.log_nested_statements = on;
SET auto_explain.log_analyze = on;
SET auto_explain.log_buffers = on;
SET auto_explain.log_level = notice;
SELECT count(*) FROM public.hybrid_search_chunks(p_tenant_key => '<租户键>', p_profile_id => '<当前 embedding profile>',
  p_query_embedding => NULL, p_lexical_tokens => ARRAY['<词1>', '<词2>'], p_dense_limit => 0, p_lexical_limit => 75)
WHERE leg = 'lexical';
```

## 2. 应用（建议在 Supabase SQL 编辑器跑，不要走管理 API）

管理 API 单次请求约 2 分钟上限；大索引的 `CREATE INDEX CONCURRENTLY` 可能超时，留下一个 `INVALID` 索引。SQL 编辑器没有这个上限。
`CREATE INDEX CONCURRENTLY` 不能放在事务里，**每条语句单独执行**（SQL 编辑器里一次只选中一条运行）。

```sql
-- 2a. 扩展（瞬间完成）
CREATE EXTENSION IF NOT EXISTS btree_gin WITH SCHEMA extensions;

-- 2b. 并发建索引（不阻塞写入；5 万行预计几十秒，以实测为准）
SET statement_timeout = 0;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_document_chunks_lexical_tenant_profile
  ON public.document_chunks USING gin (tenant_key, chunking_profile_id, lexical_tsv) WHERE lexical_tsv IS NOT NULL;
```

### 2c. 检查是否 INVALID

```sql
SELECT c.relname, i.indisvalid, i.indisready, pg_size_pretty(pg_relation_size(c.oid)) AS size
FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
WHERE c.relname = 'idx_document_chunks_lexical_tenant_profile';
```

- `indisvalid = true`：继续 2d。
- `indisvalid = false`（超时或中断留下的）：先清理再重建：
  ```sql
  DROP INDEX CONCURRENTLY IF EXISTS public.idx_document_chunks_lexical_tenant_profile;
  ```
  然后重跑 2b。（迁移 1045 本身也会把同名的 INVALID 索引删掉重建，但那是普通 `CREATE INDEX`，会在建索引期间阻塞写入，所以生产上用上面的并发方式。）

### 2d. 跑迁移文件，登记

在 SQL 编辑器里执行 `supabase/migrations/1045_lexical_narrow_gin.sql` 全文。它发现扩展和有效索引已存在，什么都不做（只做前置检查），可重复执行。

```sql
ANALYZE public.document_chunks;
```

## 3. 改后对比

1. 重跑第 1 步的静态 `EXPLAIN (ANALYZE, BUFFERS)`，同一个租户、同一个词。期望：`Bitmap Index Scan on idx_document_chunks_lexical_tenant_profile`，Index Cond 里有 `tenant_key`、`chunking_profile_id`、`lexical_tsv` 三项；`Heap Blocks` 和 `Buffers` 明显少于改前（大约按该租户占比缩小）。
2. 计时：同一组 5–10 个常见词，各跑 5 次取中位数（先跑一轮热缓存）：
   ```sql
   EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, SUMMARY ON)
   SELECT count(*) FROM public.hybrid_search_chunks(p_tenant_key => '<租户键>', p_profile_id => '<profile>',
     p_query_embedding => NULL, p_lexical_tokens => ARRAY['<词>'], p_dense_limit => 0, p_lexical_limit => 75) WHERE leg = 'lexical';
   ```
   BM25 开着的话同样测 `rag_bm25_search_chunks(..., p_candidate_limit => 500)`。改前改后各记一张表（词、中位 Execution Time、shared read）。
3. 索引使用计数（跑过真实流量后）：
   ```sql
   SELECT indexrelname, idx_scan FROM pg_stat_user_indexes
   WHERE indexrelname IN ('idx_document_chunks_lexical_tsv', 'idx_document_chunks_lexical_tenant_profile');
   ```
   新索引 `idx_scan` 增长、旧索引基本不动，说明规划器选了新索引。
4. 检索结果：函数没改，结果应与改前一致；可以挑几个问题改前改后各跑一次函数，比较 `chunk_id, rank, lexical_score`。

## 4. 回退

```sql
DROP INDEX CONCURRENTLY IF EXISTS public.idx_document_chunks_lexical_tenant_profile;
```

扩展可以留着（无副作用）；若要去掉：`DROP EXTENSION IF EXISTS btree_gin;`（只有在没有任何索引用它时才会成功）。
回退后规划器自动回到旧索引，函数和结果都不受影响。

## 5. 可选：删除旧索引（确认新索引被使用至少几天后）

单租户部署（只有一个 `tenant_key`）或有查询只按 `lexical_tsv` 过滤时，规划器可能仍然选旧索引；先看第 3.3 步的 `idx_scan`。确认旧索引不再增长后：

```sql
DROP INDEX CONCURRENTLY IF EXISTS public.idx_document_chunks_lexical_tsv;
```

注意：`chunk_translations` 的词法索引不受影响；`supabase/*-setup.sql` 里仍会创建旧索引，新装项目重跑 setup 会把它建回来（本迁移不删旧索引，所以没有冲突）。
恢复旧索引：`CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_document_chunks_lexical_tsv ON public.document_chunks USING gin (lexical_tsv);`
