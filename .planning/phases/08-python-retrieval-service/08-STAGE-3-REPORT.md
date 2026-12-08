# 阶段 3 报告：查询改写搬到 Python（只用测试数据和假的查询模型）

日期：2026-12-03。证据文件：`eval/reports/phase-08/stage-3/comparison.json`、`comparison.md`（由 `rag_eval.phase_compare` 写出，未手改）。

## (1) 结论

阶段 3 的关卡**通过**：所有检查组退出码都是 0。在 571 道测试题上，查询改写由 Python 完成的一组（`python-transforms`）和 TS 原生查询层的一组（`query-layer-llamaindex`）逐题完全相同，包括查询计划（`query_plan`）和之后的整条检索 trace；202 道被改写的题全部证明由 Python 完成，没有一道由 TS 原生改写器代劳。阶段 1 的比较和默认冒烟关卡重新跑过，仍然通过。花费 0 美元。

## (2) 做了什么

- **五个改写步骤，同一个合同（计划 08-13、08-14）**：`condense`（把多轮对话的追问改写成独立问题）、`expand`（扩展出几种问法）、`hyde`（先写一段假设答案再拿去检索）、`decompose`（把复合问题拆成子问题）、`translate`（翻译成知识库的主要语言）都在侧车的 `rag_sidecar/retrieval/transform/` 里用 Python 实现，接口和 TS 的 `QueryTransformer` 合同一一对应。提示词是 TS 原文件的逐字节副本，有测试保证两边一致。JavaScript 的字符串语义（空白字符集、按码点计长度、UTF-16 下标、`JSON.stringify` 转义、`giu` 正则的大小写折叠和边界、汉字集合）都按 Node 的行为在 Python 里复现。
  - 共享测试向量：`condense` 27 条，另外四个改写步骤 68 条（expand 17、hyde 15、decompose 23、translate 13，每个都有中文和意大利文输入），全部由 TS 侧录制，Python 逐条给出相同的提示词、调用次数、结果和跳过原因。审查后又补了 `max_sub_questions = 0` 的向量。
  - D-04 的子问题完整性修补（`RAG_QUERY_DECOMPOSE_COMPLETENESS`，查询层打开时默认开）也一并移植。
- **并发改写组（计划 08-14）**：`group.py` 的 `run_transform_group` 先等 `condense`，再用 `asyncio.gather(..., return_exceptions=True)` 同时跑 expand、HyDE、decompose、translate；每个任务有自己的 `asyncio.timeout_at`（按各自的阶段预算，再被整组截止时间截断），一个失败或超时不会取消其他任务，输出顺序固定。它和 TS `runQueryLayer` 录制的 10 条整组向量结果相同。
- **接入评估（计划 08-15）**：本地 eval worker 新增两个路由（`/v1/eval/query/condense`、`/v1/eval/query/group`），只用假的查询模型（`FakeQueryLlm`，读同一份 `eval/fixtures/query-llm/transforms.json`）。TS 一侧加了一个只在测试里能设置的接缝 `RagDeps.queryTransformerOverride`：默认不存在，没有环境变量，只对 `eval` 配置文件的请求生效，聊天、嵌入式聊天和语音都不会读到它，也没有退回 TS 原生改写器的路径。评估工具新增 `--python-transforms` 参数，运行结束后写 `python-transforms.json` 计数，任何一次改写没有 Python 标记、worker 调用失败或输入不受支持，这次运行就失败。
- **留在 TS 的部分及原因（计划 08-12 您的决定 `ts-computes`，D-34）**：
  - `query_gate`（判断要不要改写）和受保护词扫描留在 TS：它们依赖的 JavaScript 正则字符类搬到 Python 不能保证逐字符一致。TS 把判断结果和受保护词列表发给 Python，Python 只检查每个受保护词在每个输出里都还在。
  - 术语表由 TS 读取，渲染好的文字传给 Python。
  - 语义缓存留在 TS。
  - 预算、查询计划的拼装、向量化、检索和上下文组装也都仍在 TS。
- **框架决定（计划 08-12 您的决定 `plain-httpx`）**：不引入 LlamaIndex 或其他框架软件包；将来真实的查询模型调用用已经锁定版本的 httpx，加 JSON Schema 输出格式和 Pydantic 校验。本阶段没有新增任何软件包、环境变量、路由（生产）或 SQL。
- **没有移植的两项**：子问题过滤（`RAG_QUERY_SUBQ_FILTERS`）和翻译术语表（`RAG_TRANSLATION_GLOSSARY`），两个开关默认都是关。输入里带有它们时，Python 明确报 `unsupported`，评估运行随之失败，不会被悄悄忽略。

## (3) 评估结果

| 检查组 | 命令 | 退出码 | 结果 |
|---|---|---|---|
| 1 Python 测试 | 侧车 `pytest`（含 chunking、preflight、hidden-text）；`eval` 的 `pytest` | 0 / 0 | 3626 通过、13 跳过；3309 通过 |
| 2 TS 测试 | `npm test` | 0 | 1045 个文件通过、4 个跳过；19979 个测试通过、177 个跳过 |
| 3 类型检查 | `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 | 0 个错误 |
| 4 边界检查 | 边界检查器自测、真实代码树检查、zod 隔离检查 | 0 / 0 / 0 | 自测 99/99；扫描 3195 个文件，0 违规 |
| 5 合同生成 | `npm run gen:schemas` 后 `git diff --exit-code`（schema、生成的 Zod、文案、样例） | 0 / 0 | 无差异 |
| 6 默认冒烟关卡 | `npm run test-rag` 加 `jq '.paired.all_zero == true'` | 0 / 0 | 关卡通过（9 项跳过），绝对关卡通过，`all_zero` 为 true |
| 7 阶段 1 重新比较 | 阶段 1 规格写到 `eval/out/p8-stage1-recheck` | 0 | 通过 |
| 8 阶段 3 比较 | `phase_compare --spec eval/config/phase8-stage3-comparison.json`，写到 `eval/reports/phase-08/stage-3` | 0 | 通过 |

阶段 3 比较的逐题差异：

| 检查 | 比较的题数 | 不同的题数 |
|---|---|---|
| `equal_runs:query-layer-llamaindex` | 571 | 0 |
| `equal_retrieval:query-layer-llamaindex`（整条 trace，含 `query_plan`，分数精确比较，没有容差） | 571 | 0 |

- 缺 trace 的题 0。查询被改写、因而必须带 `python_transform` 标记的题 202，没有标记的 0；参照组带标记的题 0。其余 369 道题按 `query_gate` 的判断不改写，两组都不调用改写器。
- Python 一组的计数文件（`python-transforms.json`）：worker 调用 212 次、失败 0 次、不受支持的输入 0、改写错误 0；带 Python 标记的 trace 202 条，改写过的 trace 202 条，改写了却没有 Python 标记的 0 条。调用次数比 trace 多，是因为审查修复 WR-03 之后，同一道题里并行的每个改写各自发一次调用。
- 两组的 Recall@5 0.8444、Recall@10 0.8580、MRR 0.7983、正确拒答 1.0000、误拒答 0.0492，完全一样。
- 延迟只报告、不拦截（本机测试数据）：`retrieval_total` p95 Python 一组 63 ms，参照组 56 ms；`python_transform` 这一跳 p95 4 ms（202 条）。

阶段 1 重新比较（`python-dense` 对 `v2-all-off`）：`equal_runs` 和 `equal_retrieval` 都是 571 题比较、0 题不同；缺 trace 0，Python 一组缺 `python_runtime` 的 0，参照组带它的 0；worker 调用 571 次，没有 Python 标记的检索 0。Recall@5 0.8406、Recall@10 0.8580、MRR 0.7959，和阶段 1、阶段 2 相同。延迟 `against` 规则通过（`retrieval_total` p95 41 ms 对 32 ms，`python_runtime` p95 7.16 ms）。

并发证据：计划 08-14 的整组测试 `rag-sidecar/tests/test_transform_group.py` 30 个全部通过（单独跑过一次，也包含在上面的完整侧车测试里），其中包括：四个各延迟 200 ms 的改写同时运行（总耗时低于 500 ms，串行则要 800 ms；四段执行时间互相重叠）、延迟顺序颠倒时输出顺序不变、一个改写超时被记为 `timeout` 而其他照常完成、一个改写抛错被记为 `error` 且不取消兄弟任务、取消整组会取消正在运行的改写、超过整组截止时间的三个慢改写被截断，以及源码里确实用了 `gather(return_exceptions=True)`。

默认行为没有变：冒烟关卡的成对差异全为 0；`eval/baselines`、`eval/config/noise.json`、`supabase/` 没有任何改动。花费 0 美元：只用测试数据和假的查询模型，没有调用真实模型、线上数据库或付费 API，没有部署，没有读取任何密钥。运行结束后没有残留的 `eval_app` 进程。

## (4) 遇到的问题

- **代码审查（`08-STAGE-3-REVIEW.md`）**：0 个 BLOCKER，3 个 WARNING 已修，本次关卡在修复之后运行：
  - WR-01：Python 一组自身的失败会被当成普通的改写跳过，计数看不出来。已修（`1c7b35ee`）：计数文件新增 `worker_failures`、`unsupported`、`transform_errors`，前两项大于 0 时运行失败。
  - WR-02：Python 拒绝 `max_sub_questions = 0`，而合同允许 0。已修（`6036cffd`），并补了向量和端到端测试。
  - WR-03：并行改写共用一次调用，一个慢的会拖超时它的兄弟。已修（`9fdd78c1`）：每个并行改写各发一次调用，各自用自己的超时。
  - INFO IN-01 到 IN-05 未处理，其中两项请您知道：
    - IN-01：侧车的 Python 是 Unicode 15，Node 是 Unicode 17。汉字集合已经按 Node 固定，但大小写转换和字母、数字、符号类别对 Unicode 16、17 新增的字符仍可能不同（例如 Node 会把 U+A7CB 转小写，Python 不会）。测试题里没有这类字符，所以本次比较不受影响，但目前没有测试在 Python 的 Unicode 版本变化时提醒。
    - IN-02：`group.py` 里的整组运行器（截止时间、跳过映射、查询计划拼装、历史回退，约 450 行）目前不在任何运行路径上，只由 10 条录制向量检验。评估一组的编排仍在 TS，所以这次 571 题的比较证明的是每个改写步骤本身，不是 `group.py` 的编排。它是阶段 4 的候选代码。
    - 其余三项：复用的评估会话可能带着 Python 改写器服务没要求它的运行（IN-03）；改写接口的输入没有长度上限，单独的代理字符在 Python 假模型里表现不同（IN-04）；计数证明的是"每个改写都有标记"，还不是"TS 假模型调用为 0"（IN-05）。
- **您 2026-12-03 的决定（选项 c）**：真实的查询模型客户端 `HttpQueryLlm` 推迟到阶段 4，和是否建生产用的 `/v1/query/transform` 一起决定（D-34）。边界规则不变：`retrieval/` 下只有 `rpc_client.py` 可以导入 HTTP 客户端。所以阶段 3 全程只用假的查询模型。
- **08-15 执行时容器重启**：第一个执行者在提交任何内容之前被容器重启中断。未提交的改动留在工作区（另存了一份 `.git/wip-08-15.patch`，未动）。第二个执行者审查并跑测试后保留了可用部分，重写了其余部分，计划正常完成。
- **阶段 1 的 WR-03 仍未解决**（`08-REVIEW.md`）：Python 一侧的失败、超时和中止路径还没有复现 TS 的阶段语义，相等性证据仍只覆盖成功路径。计划在阶段 4 处理。
- **如果阶段 4 要让 Python 在生产环境做查询改写**，需要先补三件事：`HttpQueryLlm`（真实模型客户端）、子问题过滤的移植、翻译术语表的移植。
- **本次运行**：所有检查一次通过，没有为了通过修改任何文件，没有改基线、噪声文件或容差。每次运行的原始输出在 `eval/reports/phase-08/stage-3/harness/` 和 `eval/out/`，已被 `.gitignore` 忽略，没有提交。

## (5) 下一步

阶段 4 开始前需要您决定：

1. **侧车的托管平台和区域**（D-22、D-30）：只考虑在爱尔兰（都柏林）或同一都市区有区域的平台，先读出医疗项目 Supabase 所在的区域，再对候选平台做延迟探测（侧车到 Vercel dub1、侧车到 Supabase 的往返 p50/p95），然后选择。
2. **上下文阶段放在哪里**（D-24）：父块展开、注入检查、按 token 预算组装上下文，留在 TS（默认，也是您之前的倾向）还是搬到 Python。
3. **Python 出错时怎么标记**（D-35）：建议把 Python 的失败或超时记为 trace 上的 `python_runtime` 阶段，不参与结果状态的判定，避免把正确的"信息不可用"变成"知识库暂时不可用"；配置里用到 Python 没实现的功能时由 TS v2 处理，记为 `runtime_unsupported`。
4. **要不要生产用的改写接口 `/v1/query/transform`**（D-34）：要的话会多一跳网络延迟，并且需要先完成上面第 (4) 部分列出的三件事。

阶段 4 的托管探测可能产生费用：先用免费选项，需要付费时先问您（D-29）。到目前为止，阶段 1 到 3 合计花费 0 美元。

本报告和关卡结果会在计划 08-17 的任务 1 和计划 08-19 的任务 1（同一波，您先到哪个就在哪个）开头先给您看，然后才问问题；阶段 3 的结束由您在那里确认。
