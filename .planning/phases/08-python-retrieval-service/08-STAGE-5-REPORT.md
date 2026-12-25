# 阶段 5 报告：部署、线上延迟和 ship check

日期：2026-12-21。状态：ship check 和线上延迟都已完成（2026-12-25 更新）；范围决定（2026-12-25）：`keep-optional-off`，保留代码、保持关闭、拆掉 Lambda。

## 一、做了什么

- **部署准备（计划 08-29）**：运行手册 `rag-sidecar/deploy/retrieval-service.md`、变量清单 `retrieval-service.env.example` 和 Lambda 镜像描述 `lambda.Dockerfile` 已在 main。主机是 AWS Lambda（eu-west-1，按需、Function URL），费用上限每月 1 美元（您 2026-12-14 批准）。本机冒烟检查：`/health` 200；没带密钥调用 `/v1/retrieve` 得 401（没配密钥时得 503）。2026-12-24 您在自己的电脑上完成部署并录入密钥；检查结果：`/health` 200、`/ready` 就绪、不带密钥 401。
- **线上测量（计划 08-30）**：在 `rag-fin` 上先跑 TS 窗口（2026-12-24）、再跑 Python 窗口（2026-12-25），同样的 36 个问题各问一遍。其他三个站点不合适：
  - `rag-med` 的侧车地址已经指向 Railway 上的 Docling 侧车，改指向会切断医学站点的文档解析；
  - `rag-leg` 用半精度向量，Python 不支持，每个请求都会被 TS 接走，测不到 Python；
  - `myrag` 的拒答下限是 `legacy_rule`，只有检索那一步会交给 Python，排序仍在 TS。
- **ship check（计划 08-31）**：您选了“免费运行”（2026-12-21），用阶段 4 常设对比规格的现有报告（测试数据，571 题），对 9 组“TS 对 Python”配对运行了 `rag_eval.ship_check`，目标指标 `recall_at_10`。花费 0 美元。

## 二、评估结果

### 一致性（阶段 4 常设规格，已提交的证据）

11 组 Python 对 TS 配对加 1 组故障回退配对，每组 571 题，不同的题 0，分数完全相等（`eval/reports/phase-08/stage-4/comparison.md`，结果 PASS）。

### 线上延迟（计划 08-30，`eval/reports/phase-08/stage-5/latency.md`）

| 聊天，每组 36 条 | TS p50 / p95 | Python p50 / p95 | 预算 p50 / p95 |
| --- | --- | --- | --- |
| 检索总时长（Python 含网络这一跳） | 782 / 3663 ms | 717 / 2800 ms | 1000 / 2000 ms |
| 其中检索（search） | 429 / 2645 ms | 273 / 1267 ms | p95 400 ms |
| 其中 `python_runtime` 这一跳 | 无 | 98 / 176 ms | 无预算 |

- **Python 服务了 36 条中的 36 条，回退率 0%。** 闲置一夜后的第一个请求，这一跳用了 3.75 秒，但仍由 Python 完成。
- 两边的 p50 都在预算内，p95 都超预算。向量计算（embed）和检索在两边都超过各自的 p95 预算，这是 finance 站点本身的情况，和用哪种运行时无关。
- **这些数字不能证明 Python 更快。** 同样的问题先用 TS、后用 Python 问，两轮相隔约 13 小时，每边只有 36 条、只有一个人在用；数据库缓存和负载都不同。能确认的是：Python 能稳定服务真实聊天，没有明显变慢。
- 嵌入式聊天没有流量，没有测到。

### ship check（`eval/reports/phase-08/stage-5/ship-check.md`）

9 组配对，工具每组都输出 `[Ship Check] FAIL target=recall_at_10 ci95=n/a`，退出码 1，原因 `not_real_population`。gate population 是 `legacy`，报告人群是 `all`（测试数据）。

为什么（D-36）：ship check 要求两份报告都在真实人群上，并且目标指标有严格为正的配对提升（95% 区间在 0 之上）。Python 运行时按设计和 TS 结果完全相同，不可能显示提升；在测试数据上停在 `not_real_population`，在真实数据上会停在 `target_not_improved`。这是记录在案的“未通过”，不是通过。

## 三、遇到的问题

- 本机的阶段 4 对比在 25 分钟上限前没跑完最后两组（`python-floor-translated`、`python-access-groups`），所以 ship check 只跑了 9 组；这两组在已提交的阶段 4 对比里都和 TS 相同。
- 四个站点都用 `RAG_INGEST_PIPELINE=unified`，和旧交接里“测量项目用 legacy”的假设不同。在 `rag-fin` 上，窗口期间上传的文档会先发到您的 Lambda，Lambda 回答 503 `docling_unavailable`，再回退到下一个解析器。
- 账号的并发额度太低，没能给 Lambda 预留 5 个并发；测量没有受影响。

## 四、下一步：范围决定（08-31 任务 3）

**已决定：`keep-optional-off`（2026-12-25）。** 当天已删除 `rag-fin` 上的五个变量并重新部署，Lambda、镜像仓库和角色也已删除，每月费用为 0。下表是当时的选项。

默认值在任何选项下都保持 `ts`。

| 选项 | 对用户 | 每月费用 |
| --- | --- | --- |
| `keep-optional-off`（建议） | 没有变化；代码和 CI 对比任务保留，删除 Lambda | 0 |
| `keep-on-one-deployment` | 您点名的一个站点继续用 Python，出错时回退到 TS | 预计在免费额度内，上限 1 美元；多一个线上依赖 |
| `widen-scope` | 暂无变化；另开一个阶段扩大 Python 支持的功能 | 另行估算 |

建议第一项：结果和 TS 相同，速度没有证明更好，保留运行只会多一个要维护的线上服务和一份存有 service-role key 的地方。

生产状态以 `08-31-SUMMARY.md` 为准。
