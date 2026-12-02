# 阶段 1 报告：Python 检索核心（只用测试数据）

日期：2026-12-02。证据文件：`eval/reports/phase-08/stage-1/comparison.json`、`comparison.md`、`latency.json`（由 `rag_eval.phase_compare` 和 `jq` 写出，未手改）。

## (1) 结论

阶段 1 的关卡**通过**：`python -m rag_eval.phase_compare --spec eval/config/phase8-stage1-comparison.json` 退出码 0，Python 服务的一组（`python-dense`）和 TS v2 全关的一组（`v2-all-off`）逐题完全相同，延迟的 `against` 规则也守住了。

## (2) 逐题差异

| 检查 | 比较的题数 | 不同的题数 |
|---|---|---|
| `equal_runs:v2-all-off`（每题的结果） | 571 | 0 |
| `equal_retrieval:v2-all-off`（整条 trace：检索到的 id、顺序、分数、结论，分数精确比较，没有容差） | 571 | 0 |

`equal_retrieval` 另外报告：缺 trace 的题 0，Python 一组缺 `python_runtime` 阶段的题 0，参照组带 `python_runtime` 的题 0。两组的 Recall@5 0.8406、Recall@10 0.8580、MRR 0.7959、正确拒答 1.0000、误拒答 0.0492 完全一样。

## (3) 各阶段延迟

单位 ms。chat 预算列取自 `eval/config/latency-budgets.json` 的 chat 配置（按 p95 比较；`retrieval_total` 对应 `total_p95_ms`）；"—" 表示该阶段没有预算。Python 一组的小数保留两位。

| 阶段 | v2-all-off p50 | p95 | n | python-dense p50 | p95 | n | chat 预算 (p95) |
|---|---|---|---|---|---|---|---|
| analyze | 0 | 1 | 571 | 0 | 1 | 571 | — |
| embed | 2 | 6 | 571 | 2 | 6 | 571 | 200 |
| terminology | 0 | 0 | 571 | 0 | 0 | 571 | 5 |
| translate | 0 | 0 | 571 | 0 | 0 | 571 | 600 |
| attribute_resolve | 0 | 0 | 571 | 0 | 0 | 571 | — |
| search | 17 | 31 | 571 | 18.97 | 27.21 | 571 | 400 |
| fuse | 0 | 0 | 571 | 0.08 | 0.14 | 571 | 5 |
| dedupe | 0 | 0 | 571 | 0.02 | 0.04 | 571 | 5 |
| **python_runtime**（TS 与 Python 之间的往返，扣除 Python 各阶段自身时间） | — | — | — | 3.82 | 5.76 | 571 | — |
| rerank | 0 | 0 | 571 | 0 | 0 | 571 | 600 |
| diversify | 0 | 0 | 571 | 0 | 0 | 571 | 10 |
| refusal | 0 | 1 | 571 | 0 | 1 | 571 | 1 |
| expand_parents | 0 | 0 | 571 | 0 | 0 | 571 | 100 |
| compress | 0 | 0 | 571 | 0 | 0 | 571 | 50 |
| assemble | 1 | 2 | 571 | 1 | 2 | 571 | 100 |
| generation | 1 | 1 | 462 | 1 | 1 | 462 | — |
| **retrieval_total** | 20 | 37 | 571 | 26 | 37 | 571 | 2000 |

- 没有任何阶段超过 chat 预算。`against` 规则（Python 一组每个阶段的 p95 不超过参照组 p95 × 1.5 + 5 ms，`phase_compare.py` 的默认值）通过；`python_runtime` 只在 Python 一组出现，按规格列为允许的额外阶段。
- Python 一组的 `retrieval_total` p50 从 20 变为 26，多出的部分主要是 `python_runtime` 这一跳（p50 3.82）；p95 两组都是 37。
- TS 记录的阶段时间是整毫秒，Python 返回的阶段时间带小数，所以 fuse、dedupe 在 TS 一组显示为 0。
- 这些是测试数据上的数字：数据库是单线程的 PGlite，假服务在本机 127.0.0.1。绝对延迟只报告、不拦截，不代表线上表现。

## (4) "输出 RagTrace" 的含义（D-31）

阶段 1 是混合方式：Python 负责检索核心（组装 RPC 参数、调用 `hybrid_search_chunks`、拆分检索腿、RRF 融合、去重和截断），TS 继续负责向量化、拒答判断和上下文组装，并填写只有它能产生的 trace 字段（`kept`、`used_documents`、`context`、`query_context`、`effective_config`、`config_hash`）。每题的 `RagTrace` 校验了两次：路由的 `RagTraceSchema` 和 `rag_eval` 的 Pydantic `RagTrace`。

您已于 2026-12-02 确认这一读法：「同意阶段 1 按混合方式做」。如果以后要由 Python 单独写出整条 trace，就要把上下文阶段（约 2,500 行 TS）移植过去，这与 D-24 的默认（上下文阶段留在 TS）相反；您可以随时提出。

## (5) 证明 Python 真的在服务

- `python-retrieval.json`（已并入 `latency.json`）：Python worker 实际处理 571 次调用，带 `python_runtime ok` 的 trace 571 条，搜索了但没经过 Python 的 trace 0 条。三者不一致时运行会直接失败。
- `equal_retrieval` 要求 Python 一组每条 trace 都有 `python_runtime` 阶段（缺的 0 条），参照组一条都不能有（有的 0 条）。`latency.json` 中 `python_runtime` 的 n 也是 571。
- 运行结束后检查，没有残留的 `eval_app` worker 进程。

## (6) 没有碰生产，花费 0 美元（D-13、D-29）

只用了仓库里的测试数据和本机假服务：没有连接任何线上 Supabase 项目，没有调用已部署的服务或付费 API，没有读取或使用任何密钥，没有部署，没有改 Vercel，没有运行发布关卡或 nightly。花费 0 美元。

## (7) ship_check 的事实（D-36）

`rag_eval.ship_check` 只有同时满足两个前提才会通过：两份报告的 gate population 都是 `real`（否则原因 `not_real_population`）；目标指标逐题差的配对 95% 区间严格落在改进一侧（否则原因 `target_not_improved`）。Python 运行时的目标是"和 TS 一样"，不是"更好"，所以在阶段 5 我们会运行并记录它，预计会报 `not_real_population` 或 `target_not_improved`。阶段 5 的上线决定依据的是对等性和延迟证据，不是 ship_check。

## (8) 遇到的问题

- **版本范围（计划 08-04 之后的修正，提交 `0ba11f97`）**：修正前，Python 一组的完整测试在 `en-general-007` 停下，因为题目带了版本范围，而默认 `RAG_VERSION_SCOPE` 关闭时 TS 会忽略它，Python 一侧却拒绝了。修正后，Python 一侧和 TS 一样按当前版本检索，并在 search 阶段记下 `versions_ignored`；真正生效的版本范围仍然拒绝。本次关卡就是在这个修正之后跑的。
- **代码审查（`08-REVIEW.md`）**：0 个 BLOCKER。WR-01（Python 路径补上访问过滤复核，`9f073d3c`）、WR-02（测试中断时不再留下 Python worker，`5bc53aa5`）、WR-04（补上个人、组织租户和访问组开启的测试，`5b75b5b4`）已修。**WR-03 仍未解决**：Python 一侧的失败、超时和中止路径没有复现 TS 的阶段语义，本次相等性证据只覆盖成功路径；这部分会在阶段 4 处理（D-35 的 `python_runtime` 失败标记）。IN-01 到 IN-09 也未处理，留给阶段 2 的接口合同和阶段 4。
- **本次运行**：比较一次通过，没有失败，没有为了通过做任何修改，没有改基线、噪声文件或容差。每次运行的原始输出在 `eval/reports/phase-08/stage-1/harness/`，`.gitignore` 的规则只覆盖一级目录、匹配不到这里，所以这个目录没有提交，只留在本地。
- 其他检查：两套 Python 测试、`npm test`、类型检查、边界检查、schema 生成后无差异、默认冒烟关卡（`paired.all_zero == true`）全部通过。

## (9) 下一步

阶段 2：接口合同、租户令牌和边界规则。第一步（计划 08-07）需要您先决定签名租户令牌和请求合同的内容。阶段 2 只在您确认本报告之后开始。
