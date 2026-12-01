# 微调学习笔记（medical 站点，计划 08.1-15）

规则（D-38，2026-11-29）：计划 15 每一步都不自动执行，免费的也一样；先教再做，一次一步。

## 学习路线图（2026-11-30）

1. 什么是 embedding 微调：把通用向量模型用本领域的"问题—答案段落"对再训练一次，让相关的问题和段落在向量空间里靠得更近。
2. 为什么可能对医疗检索有帮助：药品说明书（RCP/说明书）术语密集、同一成分的仿制药文本几乎相同；通用模型可能分不清。但现代多语言模型已经很强，研究笔记预期只有 0–5 分（NDCG@10）的提升，也可能变差。
3. 需要哪些数据：训练对（LLM 生成的问题 + 来源段落）、难负例（长得像但不对的段落）、held-out 测试集（训练时完全看不到的文档）。只用 TRAIN 角色的文档（D-16）。
4. 训练在哪里跑：项目没有 GPU，按次租云 GPU（决定 N3 / D-29，在任务 1 问 owner）。
5. 怎么证明有效：先测三个基础模型的 zero-shot 分数，选最好的去训练；训练后在 bundle 的 held-out 部分比 Recall@10，差距超过 0.02 才算"更好"。上线还要另一波：endpoint、slot 绑定、重新 embed、profile comparison 和 EMB-05 门槛。
6. 大概花多少钱：FT-DATA 上限建议 10 美元（生成、过滤、query 向量、挖掘审计）；FT-TRAIN 上限建议 15 美元（租 GPU）。

## 前置条件（G15-1，按顺序）
headroom（计划 08 的内存检查）→ 训练用语料许可（C1 行，D-35 已同意）→ owner 选主机 → 三个 egress 行（E7、E6、E3）→ 上限（cap）。

## 基本 workflow（2026-11-30）

阶段 0 前置检查（任务 1，不花钱）→ 阶段 1 造数据 FT-DATA（任务 2，上限 10 美元）→ 阶段 2 训练 FT-TRAIN（任务 3，上限 15 美元）→ 阶段 3 上线（不在计划 15 内，后面一波）。

- 阶段 1 顺序：工具配置（填 token 价格）→ 训练组织 + 只导入 TRAIN 文档 → consent → step1 export（检查数=0）→ 生成预算 → step2 generate → 过滤预算 → step3 filter → step4 export-vectors → step5 embed-queries → step6 mine（假负例审计）。
- 阶段 2 在租的 GPU 上一次租用：zero-shot 评测三个 base → 选最高的 → kit → train → evaluate（tuned 对 base，±0.02 误差带）→ card；关机。
- 阶段 3（以后）：endpoint、ft-consent / ft-models register / ft-bind、reembed、profile comparison、EMB-05 证据、activate。
- 数据去向：Supabase → 本地私有 bundle → Anthropic（E6）/ OpenAI（E3）→ GPU 主机（E7）→ 私有 bucket。bundle 文字 30 天后 prune。

## 用自己的 Anthropic API credit（2026-11-30）
- 计划 15 里只有 FT-DATA 的生成（step 2）、过滤（step 3）、挖掘审计（step 6）调用 Anthropic（egress 行 E6，模型 claude-sonnet-5-5），工具读环境变量 `ANTHROPIC_API_KEY`。训练（GPU）和问题向量（OpenAI，E3）不用它。
- 订阅额度和 API credit 是两回事：API 调用只扣 Claude Console（platform.claude.com）里那个组织的 credit。key 要在同一个组织里建。
- 云会话里 Anthropic 的 key 不能放 Network secrets，只能放环境变量（环境菜单 → Edit），用这个环境的所有会话和命令都能读到。建议专门建一个 key，用完删除。
- credit 多不改变规则：FT-DATA 上限仍是登记的 10 美元，每一步仍由 owner 启动（D-38）。

## 课程大纲（沿用上一位老师的 8 步，2026-11-30）
上课方式：先讲概念 → 结合项目文件讲 → 小测验 → 答疑（可用假数据代码演示）→ 真执行时一步一命令、owner 说"开始"才跑、一起看结果。

0. 值不值得做（计划 08 的 headroom：default 池 recall@50 < 0.97，且 M10/M2/M1 至少一个显著更好）
1. 开工前三件准备：headroom 结论、选 GPU 主机（E7 记条款原文和日期）、consent
2. 导出训练数据：只导出 TRAIN 文档，train-role 检查必须为 0（FT-2 训练租户 vs FT-1 guard 文件）
3. 合成问题：generate + filter（先 dry run 估价，在 FT-DATA 上限内）
4. 挖难负例：export-vectors、embed-queries、mine（假负例审计）
5. 基座 zero-shot 打分（Qwen3-0.6B / bge-m3 / multilingual-e5），按规则选最高的
6. 训练（kit → train，1 轮，FT-TRAIN 上限内）
7. 评估：tuned 对 base，留出部分 Recall@10，±0.02 误差带；计划 15 到此为止
8. 上线（以后另做）：endpoint、ft-a-1024 槽位、reembed、对比证据、激活

进度：第 0、1 步已讲过；三道小测未答。

## owner 决定（2026-11-30）
- 选 A：从第 0 步完整重讲。
- 原话："你后面的所有部分能用到 Claude Code 的就使用这个账号里的费用，能替换别的的话，就用 Anthropic 的 API。"
  - 能用 Anthropic 的：生成问题、过滤评委、挖掘审计（本来就是 claude-sonnet-5-5）。
  - 不能替换的：问题向量（Anthropic 没有 embedding API，且必须和库里向量同一个模型）、GPU 训练。
  - key 只放环境变量，不发聊天；改动外发或配置要走规划会话。

## 时间提醒（调度员转达，2026-11-30）
- ANTHROPIC_API_KEY 在 2026-12-03 过期。用 Claude 的 FT-DATA 步骤（generate、filter、mining audit，E6）要在 12-03 前做完，才能用上这笔 credit。
- 前提：计划 08 先给出 headroom: shown；任务 1、consent 等也要先完成。每一步仍需 owner 说"开始这一步"（D-38）。

## 进度（2026-11-30）
- 第 0 步：小测完成（易错点：差值区间"跨过 0" = 没显示出差别，按"没有"处理）。
- 第 1 步：小测完成（要点：E7 记主机条款原文 + 日期；C1 训练行缺失 → not run (no licensed training corpus)，不问主机）。
- 第 2 步：小测完成（易错点：第 7 步只用 bundle 的 test 10%，dev 用于训练中挑检查点；train-role 检查只数"train 里的非 TRAIN 文档"）。
- 计划 08 也改为先讲后做（已转告调度员）。

## 暂停记录（2026-11-30，调度员通知额度将用完）
讲到：第 2 步讲完、小测已批改；下一课是第 3 步「合成问题」（generate + filter，先 dry run 估价；第一次用到 owner 的 Claude credit）。

owner 的小测回答与批改：
- 第 0 步：Q1 起初理解为"跨过 0 = 正值" ✗，讲解后已明白（区间一头负一头正 = 不确定，按没有处理 → headroom not shown → 计划 15 不继续）；Q2 ✓（笔误"前 15"应为前 50；问题也可能在切块、上下文组装、生成、评测题本身）；Q3 ✓。
- 第 1 步：Q1 ✓；Q2 ✓（准确说是服务正式站点租户，不是训练租户）；Q3 △（要记主机条款原文 + 阅读日期 + owner 的 allowed/refused）；Q4 未答，已讲（缺 C1 训练行 → not run (no licensed training corpus)，不导出、不问主机）。
- 第 2 步：Q1 ✓；Q2 ✓（检查只抓"非 TRAIN 文档进了 train"）；Q3 △（第 7 步只用 test 10%，dev 用于挑检查点；SELECT/VERDICT 不用于微调 ✓）；Q4 ✓。

答疑过的问题：default 池 = 关键词 + text-embedding-3-small（以计划 02 盘点为准）；计划 08 的 H1–H4 和 8 个 MEMORY 步骤（约 $2，租主机另算，不用 Claude）；dev 的作用（防过拟合、挑检查点）；SELECT 上比较的方案（重排、结构/属性头、切块、术语词典、组合、提示词、微调、换向量模型）；属性头 vs metadata；术语词典在查询侧、改写之后；提示词只测"加不加"一个批准版本（G14-6）。

owner 决定（已转告调度员）：用自己的 Anthropic credit（12-03 过期，赠送额度）；ANTHROPIC_API_KEY 已加到云环境变量；能用 Anthropic 的都用；执行由调度员派子会话；计划 08 也先讲后做。

## Resume here（换账号后续课，2026-11-30）
停在哪：第 0、1、2 步已讲完，三道小测都已批改。没有执行过任何训练、评测或付费步骤。下一课是第 3 步「合成问题」。

下一课（第 3 步，generate + filter）：
- 它是什么：让 Claude 读一段药品说明书，写出"医生或药师会问的问题"。每个"问题 + 来源段落"就是一条训练对。
- 为什么要做：微调需要大量"问题—答案段落"对，人工写不现实，所以用模型来生成。
- 为什么要过滤：生成的问题可能太简单、答非所问或抄原文。再让 Claude 当评委，把差的删掉，只留好的。
- 为什么先 dry run：先只估价、不真正调用，看看要花多少，必须在 FT-DATA 上限（建议 10 美元）之内。
- 数据去向：段落文字会发给 Anthropic（egress 行 E6，模型 claude-sonnet-5-5），用 owner 自己的 ANTHROPIC_API_KEY。它 12-03 过期，所以这一步要赶在那之前做完。

owner 自己要启动的下一步：
- 现在先上第 3 课，只讲不做，不花钱。
- 之后第一个真正执行的命令是 generate 的 dry run（估价，不真正调用 Claude，预计 0 美元）。执行前要先满足：计划 08 给出 headroom: shown、consent 完成、E6 egress 行已批准、FT-DATA 上限已登记。
- 真正的 generate 和 filter 要等 dry run 的估价出来才能给费用；估价不确定的，或不低于 3 美元的，要先问 owner。现在没有可靠数字，不要自己猜。
- 每一步都由 owner 说"开始这一步"，调度员派子会话去执行（D-38）。

---

## 第 3 课：合成问题（generate + filter）

**编排者**：bc-a06a04c1 · **规则**：D-38 / D-39，本轮只教不跑（2026-11-30 续课）

### 3.1 在计划 15 里排在哪

| 顺序 | 标签 | 你已经学过的 | 本课讲的 | 还没上的 |
| --- | --- | --- | --- | --- |
| FT-DATA | step 1 | 导出 bundle、`train-role check = 0`（第 2 课） | — | — |
| FT-DATA | step 2–3 | — | **generate → filter** | — |
| FT-DATA | step 4–7 | — | — | 向量导出、query 向量、mine、usage-read（第 4 课） |

本课只管 **FT-DATA step 2（generate）** 和 **FT-DATA step 3（filter）**。在这之前，记录里应有：`consent recorded`、`train-role check: … = 0`、`FT-DATA step 1` 已完成。在这之前还有一个**不是 step 编号**的环节：会话写好 `configs/finetune.medical.json`（填 generator/judge 的 token 单价），否则付费步会 `prices_unknown` 或 `fine-tune arm: not run (cap)`。

### 3.2 generate 在做什么（概念）

- **输入**：bundle 里 **train 划分**上的 chunk 正文（药品说明书片段）。
- **输出**：每个合格 chunk 上若干条**合成查询**（模拟医生/药师/患者会怎么问），并记下它们来自哪个 chunk。
- **模型**：`eval/config/finetune.json` 里 `generator_model` 为 `claude-sonnet-5-5`（egress **E6**，Anthropic API）。
- **规模参数**（同一文件 `generation` 段）：每 chunk 默认 **3** 条；风格 **keyword / question / colloquial** 三种；过短 chunk（默认 < 40 token）跳过。
- **训练意义**：微调要学的是「问法 ↔ 应被召回的段落」在向量空间里靠近；问题必须像真人会问的，不能只抄原文标题。

### 3.3 filter 在做什么（概念）

filter 是**两道筛子**，不是一次 API：

1. **规则筛（本地、免费）**：长度、是否几乎照抄 chunk（n-gram / LCS）、是否与 golden 评测题撞车过密等（阈值在 `finetune.json` 的 `filters` 段）。
2. **评委筛（E6，Anthropic）**：对规则放行的每条候选，让同一个 Sonnet 判断「仅凭该 chunk 能否诚实回答这个问题」；置信度低于 `judge_min_confidence`（默认 0.7）的丢掉。

**输出**：`kept pairs: <保留> of <生成总数>`，写入 bundle；后面 embed-queries 只嵌入**保留**的问题。

### 3.4 两次 projection（会话做、不是 step；教完你会在记录里看到什么）

计划 15 **不允许会话替你点运行**；下面两条是执行阶段会话在**你启动 export 之后**、在你启动 generate/filter **之前**本地算的（`--dry-run`，**不调 API，$0**）：

| 时机 | 命令（名） | 写入记录的行 | 停臂条件 |
| --- | --- | --- | --- |
| generate 前 | `rag_eval.finetune generate --bundle <dir> --dry-run` | `generation projection: $x.xx` | 若 **大于** `FT-DATA cap approved` → `fine-tune arm: not run (cap)` |
| filter 前 | `rag_eval.finetune filter --bundle <dir> --dry-run` | `filter projection: $x.xx` 和 `mining audit budget: $x.xx` | 若 **generation + filter + audit budget 三者之和** 大于 cap → 同样 cap 停臂 |

dry-run 终端里你会看到类似：`chunks=… eligible=… batches=… input_tokens=… output_tokens=… cost_usd=…`。**没有** `cost_usd` 时说明 medical 配置里还没填价，不能启动真 generate。

**mining audit budget** 虽在第 6 步才花钱，但 filter 之后就要用「生成条数 × 审计样本比例」估出来，避免 generate+filter 花完 cap 后 mine 没预算。

### 3.5 owner 执行时将遇到的命令（仅列名，本轮不运行）

配置路径固定为计划目录下的 `configs/finetune.medical.json`（不是改 `eval/config/finetune.json`）。真执行时形态如下（占位符由 sheet 填好）：

```bash
# step 2 — 真跑（需你先口头「开始 FT-DATA step 2」；预算 = generation projection）
uv run --directory eval --extra finetune-data python -m rag_eval.finetune generate \
  --bundle <bundle 目录> --budget-usd <projection> \
  --config <绝对路径>/configs/finetune.medical.json
# 环境：RAG_FINETUNE=on；API：进程内读 ANTHROPIC_API_KEY（E6）

# step 3 — 真跑（「开始 step 3」；预算 = filter projection）
uv run --directory eval --extra finetune-data python -m rag_eval.finetune filter \
  --bundle <bundle 目录> --budget-usd <projection> \
  --config <绝对路径>/configs/finetune.medical.json
```

**先看懂、后动手的第一条真命令**其实是 generate 的 **dry run**（仍属「无 step 编号」的 projection，但需要你满足前置并说开始）：

```bash
uv run --directory eval --extra finetune-data python -m rag_eval.finetune generate \
  --bundle <bundle 目录> --dry-run \
  --config <绝对路径>/configs/finetune.medical.json
```

成功后记录里才会出现 `generation projection:`，然后才值得讨论是否启动 step 2。

**成功时你会核对**：`generated queries: <n>`（step 2）、`kept pairs: <k> of <n>`（step 3，一般 k ≤ n 且 n 应与生成数一致）。**失败形态**：`budget` 停住、`prices_unknown`、或 filter 后保留数为 0（要回头查语料/规则，不能硬训）。

### 3.6 与 Claude credit / 密钥

- 只有 step 2、3（以及后面的 mine 审计）走 **E6**；本课两步都会把 **chunk + 合成问题文本** 发到 Anthropic。
- Key 在环境变量 `ANTHROPIC_API_KEY`；**禁止**写进记录、聊天或 sheet。
- Credit 多不抬高 cap；**12-03 前**若要做真 generate/filter，需先走完 plan 08 headroom、consent、E6 allowed、cap 登记。

### 3.7 本地演示脚本（可选，你自己跑才算数）

仓库 `eval/scripts/demo_finetune_local.py` 用 **fixture 假 LLM** 走通 export→generate→filter→…，**无网络、无付费**。适合理解输出文件长什么样；**不能**代替 medical 真 bundle 上的 projection 数字。

```bash
cd eval && uv sync --all-extras
export RAG_FINETUNE=on
uv run python scripts/demo_finetune_local.py --skip-run   # 只打印步骤说明
# 真要跑 fixture 流水线：去掉 --skip-run（仍无 Anthropic 账单）
```

### 3.8 小测（请 owner 回复；批改后再进入「dry run」执行课）

1. generate 默认每个 eligible chunk 产出几条查询？三种 `styles` 叫什么？
2. `--dry-run` 的 generate/filter 会不会消耗 Anthropic credit？会不会调用外网 API？
3. filter 的「规则筛」和「评委筛」各解决哪类坏题？评委用的模型 id 在哪份配置里？
4. 记录里 `mining audit budget` 为什么在 filter 的 projection 阶段就出现？它和第 6 步 mine 的关系是什么？
5. 若 `generation projection` alone 已超过 `FT-DATA cap approved`，会不会启动 step 2？记录里会出现哪条停臂行？

**小测答案要点（教师用，owner 未答前勿泄）**：① 3 条；keyword / question / colloquial。② 不消耗、不调用（只读 bundle 本地估 token）。③ 规则：长度/抄袭/撞 golden；评委：可回答性；`generator_model` 与 `judge_model` 均在 finetune 配置。④ 提早核算三项总费用 ≤ cap。⑤ 不启动；`fine-tune arm: not run (cap)`。

### 第 3 课进度（2026-11-30，bc-a06a04c1）

- **讲到**：3.1–3.8 讲义已全部写出；小测 **未答**。
- **停在哪**：停在 **3.8 小测**；尚未进入任何 dry run / generate / filter 执行。
- **owner 下一步**：（1）在聊天里回答 3.8 五道题；（2）确认前置：plan 08 `headroom: shown`、consent、E6 allowed、FT-DATA cap、step 1 export 与 `train-role check = 0`；（3）口头 **「开始 generate dry run」** 后，由调度员派执行子会话跑上节命令（projection，$0），带回 `generation projection` 数字再教 filter dry run 与是否启动 step 2。

## 第 3 课小测（本会话，2026-11-30）
- Q1 ✓（跨语言是 15%）；Q2 ✓；Q3 △（规则筛四类：长度/语言、照抄、重复、撞评测题；评委是 Claude API 的 claude-sonnet-5-5，看"只凭这段能否回答"，把握 ≥0.7）；Q4 未答，已讲（三笔钱共用一个上限，先算齐免得 mine 时没钱；审计预算 = 过滤估价 ÷ 生成条数 × 50）；Q5 ✓（补：记录写 fine-tune arm: not run (cap)）。
- 调度员：owner 记得的"加的一步"= 14:49Z 批准的计划 08 临时 headroom 读数（机器起草的评测题），不是费用估算。粗算（约 $60 vs $10）已交规划会话；FT-DATA 改为固定种子子集、控制在 $10 内；总上限仍 $54。
- 下一课：第 4 课 挖难负例（export-vectors、embed-queries、mine + 假负例审计）。

## 第 4、5 课小测（2026-11-30）
- 第 4 课：Q1 ✓（负例是片段）；Q2 ✓；Q3 ✓（B 厂 4.2 其实也能回答 = 假负例）；Q4、Q5 已讲：95% 上限（苹果抽查：50 抽 3 → 上限 16.5% > 15% 不通过；500 抽 30 → 8.5% 通过；上限 = 让"碰到这么少坏果"的机会刚好 2.5% 的那个比例，用概率乘法 + 组合数算，再一个个试）；不能看了结果改门槛。
- 澄清：headroom 用 golden v1 的选择用题（476 道机器起草，证据也是机器标的，只用来挑方案；计划 16 由评审人抽查其可靠性）；最终结论用评审人亲手写的真实题集（D-21）。第 3 步生成的是 TRAIN 片段上的单片段练习题；第 5、7 课用的是其中 test 10%。
- 第 5 课：Q1 ✓；Q2 ✓；Q3 ✓（并列取靠前的 base-2）；Q4 △（要写 not run (owner decision)，并立刻关机、按账单记实际花费）；Q5 △（启动的是 owner；按小时计费所以 uncertain，uncertain 视同 ≥$3 → owner 启动；D-38 本来也要求）。
- 下一课：第 6 课 训练。

## 第 6、7 课小测（2026-11-30）
- 第 6 课：Q1 ✓（同一批 256 题里其他题的正确片段 + 5 个难负例）；Q2 已讲（学习率 = 每次调整幅度；吉他调弦比喻；太大 → 灾难性遗忘）；Q3 ✗ → no_duplicates 防的是批内假负例（同一片段既是正例又是负例），不是泄露；Q4 ✓（整个 kit 拒绝；三道防泄露关卡：train-role → kit → train）；Q5 ✓。
- 第 7 课：澄清"零件测试 vs 整车测试"（计划 15 只测向量模型；hybrid/重排/属性头在计划 09–14 和以后的上线那一波用 golden 题测）。Q1 △（微调后 vs 它自己的基座，Recall@10）；Q2 ✓（within band）；Q3 ✓；Q4 ✓（防遗忘）；Q5 已讲（better beyond band 只表示值得进入上线那一波）。
- 课程第 0–7 步讲完。

## 总复习要点（2026-11-30）
- 三套题：golden v1 评测题（机器起草 476 道，挑方案/headroom）；真实题集（评审人写，定结论）；合成题（Claude 从 TRAIN 片段生成，训练用，test 10% 做第 5、7 课评估）。
- 两层切分：按成分组 TRAIN 64 / SELECT 16 / VERDICT 20（严格）；TRAIN 内按内容哈希 80/10/10（train/dev/test）。
- 三条"不确定性"规则：差值区间整体 >0 才算更好（H1）；±0.02 噪声带（第 7 课）；50 抽样审计看 95% 上限 ≤15%（假负例）。
- 三道防泄露关卡：train-role 检查=0 → kit 拒绝 test → train 前再查。
- 八个 not-run 原因：headroom not measured / no headroom / no licensed training corpus / owner decision / egress decision / cap / training guard / mining audit。
- 钱：FT-DATA 上限 $10（Claude 生成+过滤+审计，用 owner credit；全量约 $60 → 改抽样）；FT-TRAIN 上限 $15（租 GPU，按小时，uncertain）。每一步 owner 说"开始"（D-38）。
- 外发：E6 Anthropic、E3 OpenAI、E7 GPU 主机、E8 下载基座（不发文字）。

## 总复习测验结果（2026-11-30）
8 题基本全对。需要记住的细节：审计门槛是 15%（不是 16%）；no_duplicates 说的是"同一批"里的重复文本；第 7 课写 `fine-tune bundle reading: better beyond band`（+0.03 > 0.02）；train-role 读到 1 → 写 not run (training guard)、报告数字、不改 bundle、查清后从头重新导出（混进来的是 SELECT 或 VERDICT 文档）。
课程第 0–8 步和总复习完成；之后等计划 01（决定清单）和计划 08（headroom）的进展，真正执行时一步一步来。

## Resume here（暂停，2026-12-01 约 10:24Z，调度员额度将用完）
课程：第 0–8 步和总复习已全部讲完；复习手册见 `notes/finetune-course.md`。

调度员报告的执行状态（老师会话未核实）：
- 临时 headroom：shown；
- 训练租户已导入 372 / 386 篇 TRAIN 文档；
- bundle 已导出（9,639 个合格片段）；
- FT-DATA step 2（generate）已在运行，约 24 / 248 批，现正暂停；
- owner 须在 2026-12-02 前启动：step 2 续跑、step 3（filter）、step 6（mine + 审计），以赶在 credit 12-03 过期前用上。

下一位老师接手时：先向新调度员核实上述状态和 FT-DATA 上限/抽样规模；每一步仍先讲后做（D-38），owner 说"开始这一步"才执行。
