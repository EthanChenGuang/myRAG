# 阶段 2 报告：接口合同、签名令牌和边界规则（只用测试数据）

日期：2026-12-02。证据文件：`eval/reports/phase-08/stage-2/comparison.json`、`comparison.md`（由 `rag_eval.phase_compare` 写出，未手改）。

## (1) 结论

阶段 2 的关卡**通过**：七组检查全部退出码 0；用阶段 1 的同一份规格重新比较，Python 一组（`python-dense`）和 TS v2 全关的一组（`v2-all-off`）仍然逐题完全相同。

## (2) 做了什么

- **四份接口合同（计划 08-08）**：`RetrieveRequest`、`RetrieveSearchPayload`、`RetrieveResult`、`RetrieveTenantToken`，以 Pydantic v2 为唯一来源，生成 JSON Schema（`rag-sidecar/schemas/`）、Zod（`src/lib/rag-eval/contracts.generated.ts`）和样例（`tests/fixtures/contracts/samples.json`）。请求和载荷里没有任何租户、用户、组织、访问或配置文件字段，每一层都拒绝多余字段。CI 的 `schema-parity` 任务重新生成后要求无差异。阶段 1 的 eval worker 和 TS 接缝已改用这些定义，TS 用 `RetrieveResultSchema` 校验 Python 的每个回复。
- **签名租户令牌（计划 08-07 选定 `body-hash`，计划 08-09 实现）**：
  - 谁签发：只有 Next.js，只在 `src/lib/rag/tenant/retrieve-token.ts` 里，只从已验证的 `TenantScope` 取租户、用户、组织，从 `scopeAccessFilter` 取访问模式和访问键；调用方无法传入租户键。
  - 带什么：`v`、`aud`（`rag-retrieve`）、`iat`、`exp`、`jti`、`tk`、`uid`、`oid`、`pf`、`am`、`ak`、`ash`、`bh`。HMAC-SHA256 签名，独立密钥至少 32 个字符。
  - 有效期：60 秒，时钟偏差容许 30 秒；两侧验证器都拒绝 `exp - iat` 不在 0 到 60 秒之间的令牌（审查 WR-01 后补上）。
  - 如何绑定请求：`bh` 是整个请求载荷字符串的 SHA-256。Python 先对收到的字符串求哈希、比对，再解析，所以载荷改一个字节令牌就失效。
  - TS 和 Python 两个验证器在同一份 109 条向量（21 条有效、88 条无效，覆盖全部九种拒绝原因）上给出相同结论和相同原因码。
- **四条边界规则及其 Python 对应测试（计划 08-10）**：`retrieve-endpoint`（只有一个客户端模块可以调用检索接口）、`retrieve-token-mint`（只有令牌模块能签发，任何转出口、别名、命名空间导入都会被拦）、`retrieve-token-secret`（令牌密钥只能出现在列出的几个位置）、`python-retrieval-rpc`（Python 的 `retrieval/` 包只能经 `rpc_client.py` 访问数据库）。Python 一侧由 `rag-sidecar/tests/test_retrieval_boundary.py` 做同样的检查。

## (3) 评估结果

| 检查组 | 命令 | 结果 |
|---|---|---|
| 1 合同生成 | `npm run gen:schemas` 连跑两次、跑完 Python 测试后再跑一次，然后 `git diff --exit-code`（schema、生成的 Zod、文案、样例） | 通过（退出码 0，三次都无差异） |
| 2 Python 测试 | 侧车 `pytest`（含 chunking、preflight、hidden-text）；`eval` 的 `pytest` | 通过（3467 通过、13 跳过；3298 通过） |
| 3 TS 测试 | `npm test` | 通过（19840 通过、177 跳过） |
| 4 类型检查 | `npx next typegen && npx tsc --noEmit` | 通过 |
| 5 边界检查 | 边界检查器自测、真实代码树检查、zod 隔离检查 | 通过（自测 99/99；扫描 3177 个文件，0 违规） |
| 6 默认冒烟关卡 | `npm run test-rag` 加 `jq '.paired.all_zero == true'` | 通过（`all_zero` 为 true） |
| 7 重新比较 | 阶段 1 规格写到 `stage-2` 目录 | 通过（退出码 0） |

重新比较的逐题差异：

| 检查 | 比较的题数 | 不同的题数 |
|---|---|---|
| `equal_runs:v2-all-off` | 571 | 0 |
| `equal_retrieval:v2-all-off`（整条 trace，分数精确比较，没有容差） | 571 | 0 |

缺 trace 的题 0，Python 一组缺 `python_runtime` 阶段的题 0，参照组带 `python_runtime` 的题 0。两组的 Recall@5 0.8406、Recall@10 0.8580、MRR 0.7959、正确拒答 1.0000、误拒答 0.0492，和阶段 1 完全一样。延迟的 `against` 规则通过：本次 Python 一组 `retrieval_total` p95 为 45 ms（参照组 34 ms，`python_runtime` p95 8.08 ms），阶段 1 两组都是 37 ms；这是本机测试数据上的数字，只报告、不拦截。

默认行为没有变：阶段 2 没有新增环境变量、路由、软件包或 SQL 改动（对 `package.json`、锁文件、`supabase/`、`src/app/`、`src/lib/env.ts`、`scripts/init-env.js` 的差异为空）。花费 0 美元：没有连接线上数据库，没有调用付费 API，没有部署，没有读取任何密钥。运行结束后没有残留的 `eval_app` 进程。

## (4) 遇到的问题

- **代码审查（`08-STAGE-2-REVIEW.md`）**：0 个 BLOCKER，4 个 WARNING 已修：WR-01 令牌有效期（`4218425f`）、WR-02 令牌声明之间的一致性（`90d7a071`）、WR-03 单一签发者规则的绕过（`dfc81fa9`）、WR-04 Python 数据库访问规则只看字面量（`f677be37`）。本次关卡在这四个修复之后运行。
- **WR-02 需要人工确认**：新增的声明一致性规则（`s:default` 不带 `uid`/`oid`；`u:<x>` 要求 `uid == x` 且无 `oid`；`o:<x>` 要求 `oid == x`；`keys` 模式必须有 `ash`，`off`/`admin_all` 不能有；令牌里的 UUID 必须小写）是按审查建议写的，测试都通过，但这套规则是否完整、是否符合您的租户模型，请您确认。
- **阶段 1 的 WR-03 仍未解决**（`08-REVIEW.md`）：Python 一侧的失败、超时和中止路径还没有复现 TS 的阶段语义，相等性证据只覆盖成功路径；阶段 2 的合同也还没有错误回复的形状（审查 IN-05）。计划在阶段 4 处理。
- **INFO IN-01 到 IN-06 未处理**：验证和解析还不是一个入口（IN-01）、发出前不校验载荷且两侧字符串长度计法不同（IN-02）、禁止字段只查顶层（IN-03）、错误信息可能带元数据键名（IN-04）、缺错误回复合同（IN-05）、两条规则只看字面量（IN-06）。都留给阶段 4 的客户端和路由。
- **本次运行**：七组检查一次通过，没有为了通过修改任何文件，没有改基线、噪声文件或容差。每次运行的原始输出在 `eval/reports/phase-08/stage-2/harness/`，已被 `.gitignore` 忽略，没有提交。

## (5) 下一步

阶段 3 开始前需要您做两个决定：
1. `query_gate`、受保护词、术语表和语义缓存是否搬到 Python；
2. 是否新增一个框架软件包。

到目前为止，阶段 1 和阶段 2 合计花费 0 美元。阶段 3 只在您确认本报告之后开始。
