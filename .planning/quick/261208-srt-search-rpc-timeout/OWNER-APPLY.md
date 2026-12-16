# OWNER-APPLY：检索 RPC 单次请求超时（迁移 1046），medical 站

目标库：medical，`myrag-medical`（ref `fsgaeysipkukqoocgzbx`），用 Management API token 账户执行（见 `.claude/rules/supabase-access.md`）。本文件只给 SQL，执行会话没有连接任何真实数据库。写操作（第 2 步）需要你本人批准后再跑。

## 这次改了什么

- 迁移 `supabase/migrations/1046_search_rpc_statement_timeout.sql`：给 6 个检索函数的**每一个重载**加 `statement_timeout = '15s'`：`hybrid_search_chunks`、`rag_bm25_search_chunks`、`hybrid_search_translations`、`match_chunks_by_profile`、`match_document_chunks`、`match_documents_by_workspace`。
- 只改函数配置（`proconfig`），函数体、权限、`search_path`、SECURITY 模式都不变。
- PostgREST（12.2 及以上）会把函数上的 `statement_timeout` 提到请求事务里，盖过角色的值。medical 的 `service_role` 是 300 s，以后单次检索最多跑 15 s，超时后数据库以 57014 取消查询。应用的检索阶段本来就在 15 s 放弃，所以被取消的只会是应用已经不要的查询。
- 应用侧没有改代码：检索 RPC 报错（包括 57014）一直映射为 `status=error, reason=backend_error`，strict 模式回答"知识库暂时不可用"，不会变成"信息不可用"（测试 `tests/rag/backend/search-rpc-timeout.test.ts` 固定了这一点）。
- 编号说明：原定 1041，但 1043 会用 CREATE OR REPLACE 重写其中两个函数，按编号顺序应用时 1041 的设置会被 1043 清掉；另外 Phase 9 计划 09-22 也写了 1041。1044 和 1045 已被另外两个 quick 任务占用，所以由调度员定为 1046。

## medical 的应用顺序

1. 1044 `1044_lexical_gather_default.sql`（gather 默认值，分支 exec/quick-gather-limit-default）
2. 1045 `1045_lexical_narrow_gin.sql`（窄 GIN 索引，CONCURRENTLY，分支 exec/quick-lexical-partial-gin）
3. 1046 本文件（检索 RPC 超时）

1044 会用 `pg_get_functiondef` 重写 `hybrid_search_chunks` 和 `rag_bm25_search_chunks`，这个函数定义里包含 SET 子句，所以即使顺序颠倒也不会丢掉 1046 的超时。照上面的顺序执行最稳妥。以后的 halfvec 迁移（1047 起）重建检索函数时，必须在定义里保留 `SET statement_timeout = '15s'`，或者重建之后再跑一次 1046。

## 第 1 步：只读预检查（先跑，把结果贴回来）

```sql
-- 1a. 6 个函数各有哪些重载、现在的配置（期望：每行都有 search_path=""；如果之前按 P1 手动加过 14s，这里会看到 statement_timeout=14s）
SET statement_timeout = '5s';
SELECT p.oid::regprocedure::text AS fn, p.prosecdef AS definer, p.proconfig
FROM pg_proc p
WHERE p.pronamespace = 'public'::regnamespace
  AND p.proname IN ('hybrid_search_chunks','rag_bm25_search_chunks','hybrid_search_translations',
                    'match_chunks_by_profile','match_document_chunks','match_documents_by_workspace')
ORDER BY 1;

-- 1b. 角色超时（2026-12-07 记录：anon 3s，authenticated 8s，authenticator 8s，service_role 300s）
SET statement_timeout = '5s';
SELECT rolname, rolconfig FROM pg_roles
WHERE rolname IN ('anon','authenticated','authenticator','service_role') ORDER BY 1;

-- 1c. 现在有没有超过 15 s 还在跑的检索（应用早已放弃的孤儿查询）
SET statement_timeout = '5s';
SELECT pid, now() - query_start AS running_for, wait_event_type, wait_event, left(query, 80) AS query_head
FROM pg_stat_activity
WHERE state = 'active'
  AND query ~ '(hybrid_search_chunks|rag_bm25_search_chunks|hybrid_search_translations|match_chunks_by_profile|match_document_chunks|match_documents_by_workspace)'
  AND now() - query_start > interval '15 seconds'
ORDER BY running_for DESC;
```

判断：1a 必须至少有一行 `hybrid_search_chunks`（否则迁移会以 55000 停下，说明 Phase 4 迁移没装，先别动）。PostgREST 版本在 SQL 里查不到，Supabase 托管项目是 12.2 以上；如有怀疑，在 Dashboard → Settings → Infrastructure 看 PostgREST 版本。

## 第 2 步：应用（写操作，需要你批准）

直接执行迁移文件 `supabase/migrations/1046_search_rpc_statement_timeout.sql` 的全文（自带 BEGIN/COMMIT 和 `NOTIFY pgrst, 'reload schema'`）。等价的核心语句是：

```sql
BEGIN;
DO $search_rpc_timeout$
DECLARE v_fn record;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc p
                 WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'hybrid_search_chunks') THEN
    RAISE EXCEPTION '1046: public.hybrid_search_chunks is missing; apply the Phase 4 migrations first' USING ERRCODE = '55000';
  END IF;
  FOR v_fn IN
    SELECT p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_catalog.pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname IN ('hybrid_search_chunks','rag_bm25_search_chunks','hybrid_search_translations',
                        'match_chunks_by_profile','match_document_chunks','match_documents_by_workspace')
    ORDER BY p.proname, p.oid
  LOOP
    EXECUTE pg_catalog.format('ALTER FUNCTION public.%I(%s) SET statement_timeout = %L', v_fn.proname, v_fn.args, '15s');
  END LOOP;
END
$search_rpc_timeout$;
COMMIT;
NOTIFY pgrst, 'reload schema';
```

幂等：重复执行结果不变；之前手动设的 14s 会被改成 15s。

## 第 3 步：应用后只读核对

```sql
SET statement_timeout = '5s';
SELECT p.oid::regprocedure::text AS fn, p.proconfig
FROM pg_proc p
WHERE p.pronamespace = 'public'::regnamespace
  AND p.proname IN ('hybrid_search_chunks','rag_bm25_search_chunks','hybrid_search_translations',
                    'match_chunks_by_profile','match_document_chunks','match_documents_by_workspace')
ORDER BY 1;
-- 期望：每行 proconfig 都是 {search_path="",statement_timeout=15s}（顺序可能不同）；1b 的角色设置没有变化。
```

之后在 rag-med 问一个知识库问题：正常问题照常回答；如果检索仍超过 15 s，前端显示"知识库暂时不可用"（不是"信息不可用"），并且 1c 查询不应再看到运行超过 15 s 的检索。

## 回退 SQL

```sql
BEGIN;
DO $rollback_1046$
DECLARE v_fn record;
BEGIN
  FOR v_fn IN
    SELECT p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_catalog.pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname IN ('hybrid_search_chunks','rag_bm25_search_chunks','hybrid_search_translations',
                        'match_chunks_by_profile','match_document_chunks','match_documents_by_workspace')
  LOOP
    EXECUTE pg_catalog.format('ALTER FUNCTION public.%I(%s) RESET statement_timeout', v_fn.proname, v_fn.args);
  END LOOP;
END
$rollback_1046$;
COMMIT;
NOTIFY pgrst, 'reload schema';
```

回退后函数回到角色超时（medical 的 service_role 是 300 s）。

## 注意

- **重跑规则**：CREATE OR REPLACE 会清掉函数上的 SET。以后在 medical 上重跑任何定义这些函数的文件（0306、0308、0407、0413、0425、0602、0802、0810、0856、0904、0930、0932、0933、0936、0938、1026、1035、1036、1043 或 setup 文件），都要再跑一次 1046。
- **其他站点**（general、legal、finance）：那里 `service_role` 没有自己的值，用的是 authenticator 的 8 s。应用 1046 后，检索的上限从 8 s 变成 15 s，和应用的检索预算一致（8–15 s 之间完成的检索以前会 57014 失败，以后能用上）。这是放宽，不是收紧；是否在这些站点应用由你决定，本次只针对 medical。
- 语音的检索阶段预算是 5 s，被语音放弃的检索仍可能在库里跑到 15 s（比现在的 300 s 好得多，但不是 5 s）。
- `RAG_STAGE_TIMEOUTS` 如果把 `search` 调到 15 s 以上，数据库仍会在 15 s 结束检索。
