# 阶段 5 报告：部署、线上延迟和 ship check（草稿）

日期：2026-12-21。状态：**草稿**。ship check 已跑完；线上延迟（计划 08-30）还没测，这一部分等测量窗口结束后补上；范围决定（08-31 任务 3）还没做。

## 一、做了什么

- **部署准备（计划 08-29）**：运行手册 `rag-sidecar/deploy/retrieval-service.md`、变量清单 `retrieval-service.env.example` 和 Lambda 镜像描述 `lambda.Dockerfile` 已在 main。主机是 AWS Lambda（eu-west-1，按需、Function URL），费用上限每月 1 美元（您 2026-12-14 批准）。本机冒烟检查：`/health` 200；没带密钥调用 `/v1/retrieve` 得 401（没配密钥时得 503）。**还没有部署**，没有创建任何 AWS 资源，也没有改任何 Vercel 变量。
- **线上测量（计划 08-30）**：建议放在 `rag-fin` 上，先跑 TS 窗口、再跑 Python 窗口，每个窗口至少 30 条聊天检索记录。其他三个站点不合适：
  - `rag-med` 的侧车地址已经指向 Railway 上的 Docling 侧车，改指向会切断医学站点的文档解析；
  - `rag-leg` 用半精度向量，Python 不支持，每个请求都会被 TS 接走，测不到 Python；
  - `myrag` 的拒答下限是 `legacy_rule`，只有检索那一步会交给 Python，排序仍在 TS。
  **还没有执行。**
- **ship check（计划 08-31）**：您选了“免费运行”（2026-12-21），用阶段 4 常设对比规格的现有报告（测试数据，571 题），对 9 组“TS 对 Python”配对运行了 `rag_eval.ship_check`，目标指标 `recall_at_10`。花费 0 美元。

## 二、评估结果

### 一致性（阶段 4 常设规格，已提交的证据）

11 组 Python 对 TS 配对加 1 组故障回退配对，每组 571 题，不同的题 0，分数完全相等（`eval/reports/phase-08/stage-4/comparison.md`，结果 PASS）。

### 线上延迟（计划 08-30）

**未测量。** 08-30 的测量窗口还没开始。测完后这里会放 `eval/reports/phase-08/stage-5/latency.md` 的表：按运行时分组的各阶段 p50、p95、条数，检索总时长，`python_runtime` 这一跳，各自对照 `eval/config/latency-budgets.json` 的预算，以及回退率和原因码。

### ship check（`eval/reports/phase-08/stage-5/ship-check.md`）

9 组配对，工具每组都输出 `[Ship Check] FAIL target=recall_at_10 ci95=n/a`，退出码 1，原因 `not_real_population`。gate population 是 `legacy`，报告人群是 `all`（测试数据）。

为什么（D-36）：ship check 要求两份报告都在真实人群上，并且目标指标有严格为正的配对提升（95% 区间在 0 之上）。Python 运行时按设计和 TS 结果完全相同，不可能显示提升；在测试数据上停在 `not_real_population`，在真实数据上会停在 `target_not_improved`。这是记录在案的“未通过”，不是通过。

## 三、遇到的问题

- 本机的阶段 4 对比在 25 分钟上限前没跑完最后两组（`python-floor-translated`、`python-access-groups`），所以 ship check 只跑了 9 组；这两组在已提交的阶段 4 对比里都和 TS 相同。
- 四个站点都用 `RAG_INGEST_PIPELINE=unified`，和旧交接里“测量项目用 legacy”的假设不同。在 `rag-fin` 上，窗口期间上传的文档会先发到您的 Lambda，Lambda 回答 503 `docling_unavailable`，再回退到下一个解析器。
- 四个站点的检索日志都关着；测量前要在 `rag-fin` 打开 `RAG_RETRIEVAL_LOG=ids`。

## 四、下一步

1. 08-29：您在 AWS 部署 Lambda、录入四个密钥、建 1 美元预算；之后我跑部署检查。
2. 08-29：在 Vercel `rag-fin` 加三个变量（`RAG_RETRIEVAL_RUNTIME` 仍为 `ts`）。
3. 08-30：定测量方案、跑两个窗口（约 80 次聊天，预计不到 1 美元，上限 2 美元），然后切回 `ts`。
4. 08-31 任务 3：决定范围。建议 `keep-optional-off`（保留为可选、全部关闭），并按运行手册拆掉 Lambda，费用回到 0。任何选项下默认值都不变。

当前生产状态：所有站点 `RAG_RETRIEVAL_RUNTIME` 都是 `ts`（未设置），没有运行中的检索侧车。
