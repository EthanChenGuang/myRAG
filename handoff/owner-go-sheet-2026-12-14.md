# 老板放行单 2026-12-14（只读规划，基线 main f39932c5）

数字来自各 PLAN 的 depends_on 链（传递闭包）。"今天"指 finance S12-3 在 rag-fin 跑到约 15:00Z、之后 legal S12-3 上 rag-leg。
注意：plan 里的开工口令（START …、go W-…）要老板在**执行会话里亲手打**才算；转发或贴在别的会话里不算。下面是各会话该贴的原话。

## 一次性放行清单（可直接贴）

立刻可放（与 rag-fin / rag-leg 无冲突）：
1. 决策会话 07-32：`Vercel：pro；调度：pg-cron；外部库：defer-external；只读密钥：不适用；backend-canary：管理员已设置`（先在 GitHub 把 backend-canary 勾成 main 必过检查；Pro 约 $20/月，解决 12-12 撞到的每天 100 次部署上限）
2. 05.3-49 执行会话：`H-1 done`（main 已要求 pr-smoke，无需动）；老板跑 `GH_TOKEN=… bash .planning/phases/05.3-evaluation-gates-and-online-monitoring/05.3-49-verify.sh` 后贴输出；H-2 加 7 个仓库密钥（名字见下）后回 `H-2 done；决定：监控任务不给 CI 放服务密钥；私有评估数据由我本机跑后用 local_prerelease 提交；rag-release-gate 保持仅手动`；H-3 回 `H-3 done`（方案 B）；H-4 回 `H-4 done：四库对象已在，备份时间 <填>`
3. 05.3-55 执行会话：`as recorded`（附六个答案，不知道就写 unknown）；`H-12 done；payment_method=yes`；`accept-recommended`
4. 06-52 执行会话（先做完 plan 里 3 步：OpenRouter 限额 $1 的 key、Vercel 一次性项目 myrag-dub1-probe、关该项目 Vercel Authentication）：`START 06-52 DEPLOY PROBE`，探针部署好后再打 `START 06-52 DUB1 CALLS`（856 次调用，估 $0.043，key 上限 $1）
5. 08.1-09 执行会话（medical，只动 rag-med 预览）：`08.1-09 QUERY 三个臂按 2026-12-06 常设授权执行：「自己跑，以后同类测试都一样」，上限 $1.00，允许该会话读写 rag-med 的 Vercel 配置并在完成后恢复`；并让 owner desk 先恢复私有 ref-a.json / ref-b.json（sha256 f6a0a7e5… / d380c338…）和 golden-v1（a6548201…，476 行）

先答、不花钱、之后再跑（等 15:00Z 或 legal S12-3 结束，不碰 fin/leg 现网）：
6. 11-11 执行会话（15:00Z 之后才启动）：`go W-11-1`（只写 finance 的 R 组织 lexstats 行，`rag:lexstats disable` 可撤）与 `start finance rerank arms`（hosted rerank 估 ≤$3.90，上限 $5.00，数据去 Voyage）
7. 10-14 执行会话：回答 README 里的 `decision 25 (index-l)`：批准，上限 $3.00；`decision 39`：`accept`。legal S12-3 结束后再回 `go W-14-1`

## 按解锁价值排序

| # | 计划 | 解锁 | 老板要做 | 执行器零 owner 可做（≤$3） | 与现网冲突 | 建议 |
|---|---|---|---|---|---|---|
| 1 | 11-11 finance 阶梯 | 10（11-12,13,14,16,18-23；直接 8 个） | 上面第 6 条；开 `start finance rerank arms` 需 Voyage 行 E-04 允许；上限 $5.00 | 注册、价格文件、估算行（不碰库）。Task 1 的状态查询和 20 题 tracer 要连 finance 库 | 本机起应用连 myrag-finance，与 rag-fin 同库。15:00Z 前会干扰 S12-3 延迟；`lexstats enable` 是写 | **现在放行，15:00Z 后开跑** |
| 2 | 08.1-09 medical 查询臂 V1/L0/L1 | 10（08.1-10..14,17-20,22…） | 第 5 条；恢复私有基线；`check_record` 需从 f694c327 切新分支，不能在 main 上做 | 切分支、写记录骨架、校验 SHA256SUMS（计划自己已做完）。所有跑臂都碰 rag-med | 只动 rag-med 预览，不碰 fin/leg；估 $0.84（上限 $1.00） | **现在放行**；基线文件若丢了计划自动停，要确认 |
| 3 | 10-14 legal 索引 L | 5（10-17,19,20,21,23；简报提到的 09-33 在 depends_on 里查不到） | 第 7 条；决定 25/39；`go W-14-1` | 注册证明、价格文件、tenant 数据报告（无库） | 在 myrag-legal 建组织 L，入库 $3 上限、站点臂 $10 上限；legal S12-3 之后 | 先答决定，**S12-3 后再跑** |
| 4 | 10-15 legal 微调数据 | 4（10-18,20,21,23；与 10-14 合计 6 个不重复） | 同意授权（不可撤的写）、试跑 $3、阶段 1 $20；决定 25/26/28；模型 key | 注册、检查脚本干跑 | 读 myrag-legal TRAIN 文档，要在 S12-3 之后 | **批量稍后**，花钱多且授权不可逆 |
| 5 | 07-32 决策单 | 2（07-33,07-50；备战单说 08-29/30 也受 Vercel 套餐影响） | 第 1 条（prep 分支 fed7276 已写好 5 项决定） | 无，prep 已完成 | 无；升 Pro 缓解部署上限 | **现在放行**，一行回复 |
| 6 | 06-52 dub1 延迟 | 3（06-53,55,56） | 第 4 条；一次性 key 限 $1，之后删项目/仓库/key | 探针构建和测试（计划里已做） | 只用一次性项目，不碰任何站点 | **现在放行** |
| 7 | 05.3-55 PROD 设置+Voyage 密钥 | 3（05.3-57,58,59） | 第 3 条；Voyage 账号需绑卡 | 无 | 只读 PROD 设置，不改 | **现在放行**（与 05.3-49 同一次操作） |
| 8 | 05.3-49 H-1..H-4 | 1（05.3-50）；但 H-2 的密钥是 release gate 实跑的前提 | 第 2 条；H-3 在 Vercel 项目 myrag 关 "Auto-assign Custom Production Domains"，再 dispatch promote-production 两次 | prep 分支 450f8582 已有手册和只读校验脚本；四库对象已确认存在 | H-3 只动 myrag（general）；不碰 fin/leg | **现在放行** |
| 9 | 08-29 部署 Python 检索服务 | 2（08-30,31） | AWS Lambda eu-west-1 登录、录入密钥，写 3 个 Vercel 变量并重部署（开关保持 ts）；月费上限见 08-18 | 写运行手册和 env 示例 | 重部署选定的测量项目，别选 rag-fin/rag-leg；吃部署次数 | **稍后**（先升 Pro，再选 general 做测量项目） |
| 10 | 06.3-25 SharePoint/Nango | 1（06.3-26） | Nango 里建 SharePoint/OneDrive 集成，连测试站点，删/恢复文件，purge 一份文档 | 无 | 在测试库，不碰 fin/leg | 稍后：全人工步骤，只解锁 1 个 |
| 11 | 08.1-28 medical 题库扩充 | 1（08.1-29） | 先决定从 f9bfe522 切分支；回 `扩充题库，目标 700，规则不变`（或 500、不扩充）并写三个上限（XEXP-A ≤$135） | 无，计划自己的停止规则已停 | 动 rag-med 私有桶 | 稍后：三个付费步全部 >$3 且 08.1-27 审计未完成 |
| 12 | 04-52 相似度阈值实测 | 0 | `START 04-52 FLOOR LIVE FIT`；先应用迁移 1034、存 floor-status、给 URL/golden/租户 | 只读，估 $0.0002–$0.03 | 云会话没有私有 golden；对部署读 eval 接口。别指向 rag-fin/rag-leg | 稍后：需老板本机，0 解锁 |
| 13 | 04.4-15 BM25 实测 | 0 | 在 eval 项目应用 0900–0904、四臂对比、30k/300k/1M 基准、决定 keep/flip | 无 | 1M 合成块基准压库，只能在 eval 库，绝不用 fin/leg | 稍后 |
| 14 | 05.2.1-25 | 0 | 迁移 0950 推到活库（先备份）；calc 错误率、预算校准各一次真模型运行 | 记录文件与干跑 | 0950 要先于打开 calc 开关；活库别选 fin/leg 的 S12-3 窗口 | 稍后 |
| 15 | 05.3-69 carry-forward 验证 | 0 | 需要先有一次通过的完整 gate（花模型费），再选一个纯文档提交，dispatch gate 和 promote 各一次 | 打 .base 标记提交 | 只动 GitHub/Vercel myrag | 稍后：依赖 05.3-49 H-2 和 H-20 |
| 16 | 05.2-40 | 0 | 真模型声明检查+校准（zh/en/it）、真 WhatsApp 回复、输出上限扫描 | 无 | 无 | 跳过：0 解锁，全要人手 |
| 17 | 06.2-33 | 0 | 真密钥跑 q62、母语审阅 zh/it 新题、WhatsApp 两轮、langid 延迟 | 无 | 无 | 跳过：需母语者和手机 |
| 18 | 04.3-54 | 0 | 两个模式各一个 Supabase 项目跑 canary；真 Drive 和 Dropbox 重新授权；需把 RAG_DOC_ACCESS_GROUPS 打开 | 无 | 会改部署开关，不能选 fin/leg | 跳过：0 解锁 |
| 19 | 03.3-26 | 0 | staging 应用 1001–1009、真 Docling 解析 ≥5 个租户文件、导入租户数据 | 无 | staging，不碰 fin/leg | 跳过：需真实租户文件 |
| 20 | 03.1.1-15 | 0 | 真 Voyage 调用、真库迁移 0440–0442、按文档类型（合同/财报）比对再决定激活 | 无 | 比较要在 legal/finance 活库重嵌入；每类需 ≥30 条真实题 | 跳过：现在没有 ≥30 真实题且会撞 S12-3 |

## 老板密钥/设置名（只写名字）
- 05.3-49 H-2 仓库密钥：OPENROUTER_API_KEY、OPENAI_API_KEY、LANGFUSE_PUBLIC_KEY、LANGFUSE_SECRET_KEY、VERCEL_TOKEN、VERCEL_PROJECT_ID、VERCEL_TEAM_ID；05.3-55 另加 VOYAGE_API_KEY。
- 06-52：OpenRouter key（限额 $1，名 dub1-probe）；链接 https://openrouter.ai/settings/keys 和 https://vercel.com/new 。

## 建议的放行顺序
1. 现在一次放：第 1–5 条（07-32、05.3-49、05.3-55、06-52、08.1-09），合计新增花费约 $1 加 Vercel Pro。
2. 15:00Z 后放第 6 条（11-11，上限 $5.00）；legal S12-3 完成后放第 7 条（10-14，$3 + $10 站点臂）。
3. 10-15 先只答决定 25/26/28，不授权同意，等 10-14 结果再定。
4. 其余 12 个（第 9–20 行）暂不放：解锁价值 ≤2 或 0，且几乎都要老板本人手动。
