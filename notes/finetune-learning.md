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
