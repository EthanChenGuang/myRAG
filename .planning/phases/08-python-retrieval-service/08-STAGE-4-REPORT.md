# 阶段 4 报告：检索核心在 Python 里跑生产合同（只用测试数据、假的边缘函数和假的重排接口）

日期：2026-12-08。证据文件：`eval/reports/phase-08/stage-4/comparison.json`、`comparison.md`（由 `rag_eval.phase_compare` 写出，未手改）和 `latency.json`（各运行 `report.json` 的 `latency` 块和 Python 计数文件，只有数字）。

## 结论

阶段 4 的关卡**通过**：常设对比规格 `eval/config/phase8-stage4-comparison.json` 退出码 0。11 组"Python 对 TS"配对和 1 组故障回退配对，每组都比较了 571 道题，不同的题都是 0。比较的是检索结果和整条 trace，分数精确相等，没有容差。默认设置（`ts`）下，两种测试数据模式的冒烟关卡成对差异全为 0。花费 0 美元。没有部署，任何地方都没有打开开关。

## 一、做了什么

- **生产接口 `POST /v1/retrieve`（计划 08-20 到 08-22c）**：侧车用 Python 完成检索核心，包括 search、fuse、dedupe，以及 Python 支持的排序阶段（托管重排、拒答阈值、翻译后的拒答下限）。请求带签名的检索令牌，租户在服务端解析。
- **开关 `RAG_RETRIEVAL_RUNTIME`（计划 08-23）**：取值 `ts | python`，默认 `ts`。默认值下行为和今天逐字节相同。令牌密钥是 `RAG_RETRIEVE_TOKEN_SECRET`，默认空。
- **只用于聊天和嵌入式聊天（计划 08-25，D-35）**：只有 `chat` 和 `embed` 配置会交给 Python。语音、媒体和评估由 TS v2 服务。评估只能通过评估接缝到达 Python，走不到生产路径。
- **回退和标记（D-35 `stage-record-only`）**：
  - Python 出错、超时或返回 409 时，TS v2 接着把这次检索做完。trace 上的 `python_runtime` 阶段记为 `skipped`，并写明原因，例如 `http_500`。
  - 遇到 Python 不支持的配置时，直接由 TS 服务，记为 `disabled`，原因写 `runtime_unsupported:<code>`。
  - `python_runtime` 不参与结果状态的判定。所以 Python 失败不会把正确的"信息不可用"变成"知识库暂时不可用"。
- **上下文阶段留在 TS（D-24 `context-in-ts`）**；只做检索、不做改写接口（D-34 `retrieve-only`）。
- **Python 支持的功能**（`config/rag/python-runtime-capabilities.json` 第 1 版，共 8 项）：
  - `dense_search`、`lexical_search`（`ts_rank_cd`）、`lexical_bm25`、`lexical_df_cluster`；
  - `query_variants`（最多 16 个变体）、`variant_filters`；
  - `rerank_hosted`（Cohere、Voyage）、`refusal_floor_translated`。
- **仍由 TS 服务的功能**（同一文件的 `unsupported`，共 31 项），主要有：
  - 语音、媒体和评估三种配置；
  - 读取已被取代版本的版本范围；
  - 领域向量绑定、翻译检索腿、术语表、软属性；
  - 推测检索、灰度发布中的租户；
  - 外部向量库（Weaviate、Qdrant）、标识符索引、表格查找、精确 id 查找、来源复查；
  - 本地 BM25 重排、`legacy_rule` 拒答下限、校准过的拒答下限，以及有截止时间的托管重排。

  请求里只要出现其中任何一项，整个请求就由 TS v2 服务。
- **常设对比任务（计划 08-26）**：
  - `.github/workflows/pr-smoke.yml` 新增 `python-parity` 任务，每个 PR 都跑一遍这份规格。
  - `tests/rag/v2/python-capabilities-coverage.test.ts` 保证：能力文件里每一项"支持"都有一组配对；没有配对就失败。

## 二、评估结果

### 逐组配对（`comparison.json`；延迟只报告、不拦截）

| Python 一组 | TS 参照组 | 比较的题数 | 不同的题数 | `retrieval_total` p95（Python / TS） | `python_runtime` 这一跳 p95（条数） |
|---|---|---|---|---|---|
| `python-dense` | `v2-all-off` | 571 | 0 | 42 ms / 31 ms | 11.16 ms（571） |
| `python-fallback`（强制失败） | `v2-all-off` | 571 | 0 | 32 ms / 31 ms | 1 ms（571 条，全部 `skipped`） |
| `python-lexical` | `v2-lexical` | 571 | 0 | 78 ms / 67 ms | 11.75 ms（571） |
| `python-lexical-bm25` | `v2-lexical-bm25-on` | 571 | 0 | 64 ms / 47 ms | 10.20 ms（571） |
| `python-lexical-bm25-cluster-df` | `v2-lexical-bm25-cluster-df-on` | 571 | 0 | 58 ms / 50 ms | 9.20 ms（571） |
| `python-rerank-hosted`（假的 Cohere） | `v2-default-hosted-fake` | 571 | 0 | 235 ms / 206 ms | 11.45 ms（571） |
| `python-refusal-threshold` | `v2-refusal-threshold` | 571 | 0 | 38 ms / 25 ms | 9.39 ms（571） |
| `python-query-variants` | `query-layer-llamaindex` | 571 | 0 | 59 ms / 66 ms | 12.07 ms（565） |
| `python-variant-filters` | `q62-subq-filters` | 571 | 0 | 51 ms / 48 ms | 9.07 ms（565） |
| `python-floor-translated` | `q62-floor-translated` | 571 | 0 | 48 ms / 36 ms | 10.74 ms（565） |
| `python-access-groups` | `v2-access-groups-on` | 571 | 0 | 50 ms / 43 ms | 8.83 ms（571） |

- 每组都有两项检查：`equal_runs`（结果相同）和 `equal_retrieval`（整条 trace 和分数精确相同），都是 571 题比较、0 题不同。缺 trace 的题 0；Python 一组缺 `python_runtime` 的题 0；参照组带这个标记的题 0。
- **证明 Python 真的在服务**（`latency.json` 里的 `python_retrieval`）：
  - 每个 Python 组的 worker 调用次数都等于带 Python 标记的 trace 数：571，三个查询层组是 565（6 道题按 `query_gate` 判断不检索）。检索了却没有 Python 标记的题都是 0。
  - 回退组：worker 调用 0 次，强制失败 571 次，`skipped` 571 条。
- **精度**（PYR-04 的边界情况）：带融合分、BM25 分和重排分的组（`python-lexical-bm25`、`python-lexical-bm25-cluster-df`、`python-rerank-hosted`）分数差异都是 0。共享的 `to_fixed` 和边界向量（`tests/fixtures/python-parity/rank.json`）在两边都通过：侧车的 `test_retrieval_rank.py` 和 TS 的 `python-parity-rank.test.ts`。关卡里没有任何一项要求两边延迟相等。
- 每组两边的 Recall@5、Recall@10、MRR、正确拒答和误拒答完全相同，例如 `python-dense` 和 `v2-all-off` 都是 0.8406、0.8580、0.7959、1.0000、0.0492。
- 延迟是本机测试数据（PGlite，单线程）的结果，只报告。Python 一组多出的时间主要是 `python_runtime` 这一跳本身（p95 约 9 到 12 ms）。
- 延迟 `against` 规则：每组都通过。

### 默认路径和其他关卡

结果写在 `08-27-SUMMARY.md` 的"Gates"表里，概括如下：

- 两个默认冒烟关卡（prechunked 和 ingest）都通过，`paired.all_zero` 都是 true。
- `tests/rag-e2e/defaults-equal-phase8.test.mts` 2 个通过、0 个失败。
- 类型检查 0 个错误；合同生成后无差异；边界检查、zod 隔离、配置检查、设置分类检查都通过。
- 路由金丝雀测试 `tests/rag/canary/python-runtime-routes.test.ts`（用真实 Python worker，两个租户）包含在 `npm test` 里。
- 整个阶段 8 的提交（168 个）都没有改动以下文件和目录：`src/app/api/chat/route.ts`、`supabase/`、`voice-agent/`、`src/lib/rag/ingest/`、`src/lib/rag/generation/`、`src/lib/rag/security/output-guard.ts`。所有阶段 8 合并的第二父分支在这些路径上的差异也都是 0。

## 三、遇到的问题

- **没有 ingest 模式的配对**（08-26 决定 4）：ingest 模式会在检索时打开 `RAG_EXACT_ID_LOOKUP`，而 `exact_id_lookup` 是 Python 不支持的功能，所以 ingest 模式下没有一道题能由 Python 服务。规格只覆盖 prechunked。等 Python 支持精确 id 查找，或者评估工具允许两边都关掉它时，再补 ingest 配对。
- **回退是在进程里模拟的**：500 错误来自交给客户端的 fetch，不是 worker 本身；但回退代码、原因码和标记都是生产用的那一份（`runPythonCoreOrFallback`）。
- **Voyage 重排没有配对**：它需要一个规格的 env 设置不了的非 `RAG_*` 密钥。托管重排用的是假的 Cohere 接口。
- **本次运行**：一次通过。没有为了通过修改任何文件、基线、噪声文件或容差。每次运行的原始输出在 `eval/reports/phase-08/stage-4/harness/`，没有提交。

## 四、下一步（阶段 5，每一步都先停下来等您确认，D-25、D-29）

1. **部署侧车**：在您选定的 AWS Lambda（按需，Function URL，eu-west-1 爱尔兰）上部署。
   - 开发阶段按您的要求用免费额度，探测时实际花费 0 美元。
   - 生产可以改为 Lightsail container Nano（eu-west-1，常驻，每月 7 美元），只需重新部署。
   - 实际费用不超过您在计划 08-18 认可的上限。按需 Lambda 空闲后会冷启动，阶段 5 的延迟要分别报告冷请求和热请求。
2. **主机上的密钥**：由您从会话给的直接链接打开平台的密钥存储，自己填入，不要贴到聊天里。
   - `RAG_SIDECAR_SECRET` 和 `RAG_RETRIEVE_TOKEN_SECRET`：两个新的随机值，各 32 个字符以上。
   - 测量所用项目的 `NEXT_PUBLIC_SUPABASE_URL` 和 **`SUPABASE_SERVICE_ROLE_KEY`**（侧车要用它查数据库）。
   - 只有在要让 Python 做托管重排时，才需要填重排密钥。
3. **Vercel 变量**：`RAG_RETRIEVAL_RUNTIME`、`RAG_RETRIEVE_TOKEN_SECRET` 和侧车地址。回退方法：删掉这三个变量。
4. **测量窗口**：在一个部署上打开开关一段时间，测真实延迟，包括 Vercel dub1 到 Lambda 的一跳。探测时这一跳热请求 p50 13.80 ms、p95 17.66 ms；Lambda 到 Supabase 连接池约 2 ms。之后写延迟报告。
5. **`ship_check`（D-36）**：会在阶段 5 运行并记录。它需要 `real` 的评估题集，并要求成对改进严格大于 0。Python 运行时和 TS 结果完全相同，所以预计会报告 `not_real_population` 或 `target_not_improved`。这是预料之中的结果，不代表失败。

以上每一项都会先说明操作、费用和回退方法，等您确认后才执行。到目前为止，阶段 1 到 4 的评估都是 0 美元；只有 08-18 的托管探测有一笔 Railway 用量，估计不到 0.05 美元。
