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
