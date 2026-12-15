# myRAG 调度员交接（2026-12-15，换账号）

旧调度员会话：session_01X342shLsAZx6PYph2vA7hc（旧账号）。新账号**无法**给旧账号的会话发消息，只能看到 GitHub。所有工作都已推送；在新账号里从下面列出的分支开新会话接着做。

---

## A. 给新账号的第一条消息（owner 原样粘贴）

> 你是 EthanChenGuang/myRAG 的调度员（调度员 / orchestrator），从旧 Claude 账号接手。用 gsd-orchestrator 技能。你只开子会话、跑 merge train、记 ledger、用简短的简体中文向我汇报；你自己不写产品代码。需要我做的事，给我可点的链接和详细步骤。
>
> 先读分支 `ops/orchestrator-briefs` 上的：
> 1. `handoff/HANDOVER-2026-12-15-orchestrator.md`（本文件：规则、现状、每个计划的分支和下一步、我的待办）；
> 2. `handoff/standing-rules.md`（我的规则原文，约束你）；
> 3. `handoff/ledger/cloud-sessions.md` 的最后约 120 行。
>
> 然后：
> 1. 用 get_environment 核对环境里需要的变量和网络凭据**名字**（本文件 §9），不读值，不在聊天里要密钥。缺什么告诉我名字和加在哪里。
> 2. 按本文件 §5 的顺序，先开 merge train 102b，再按 §5 恢复被我放行的工作。
> 3. 把 §6 我的待办整理成一张带链接的清单给我。
>
> 规则要点（全文在 §1）：生产部署每个站都要我在你的会话里同意；数据库写只在 owner desk、我说"执行"后做；花费 ≥ $3 问我，< $3 有估算可以自动跑；永不使用 SUPABASE_SERVICE_ROLE_KEY；Anthropic 只用 MYRAG_EVAL_ANTHROPIC_KEY；medical 永远不叫 "EVAL"；不 fork、不 force-push；GitHub 只用 `gh api` REST；只有全绿才合并。

---

## 1. 硬性规则（全部有效，owner 原话见 standing-rules.md）

**自主**
- "Fatte i compiti in autonomia, non me lo chiedo se riesce a fare da solo." / "能自己执行的，你要先自己执行，实在不行再问我。" / "上面的这些问题，你都按照你的建议来执行，别一个一个问我了。" / "需要我做的，请给我链接，我直接点进去操作。"
- 设计、技术、UX 缺陷：调度员决定并派发，ledger 记 "orchestrator decision under standing authority, owner may overturn"，一句话告诉 owner。
- 只问 owner：生产部署（每站单独）、数据库写、≥ $3 花费、密钥、签字、Supabase 工单、产品方向、门禁修订、cap 线、放宽保护。

**批准与转述（2026-12-14 owner 修订）**
- 原规则：只有 owner 在正在执行的那个会话里亲口说的话才算批准。
- owner 原话修订："想以后少点这些手动步骤，可以改那条“只算执行会话里亲口说的话”的规则，允许你转述。我明确说这一句，我照新规则做"。→ 调度员可以把 owner 在调度员会话里说的原话（带 UTC 时间）转述给子会话。
- 子会话仍可以拒绝转述（06-59、11-11 都拒过涉及外部写入的转述），这时请 owner 在那个子会话里亲口说。不要争。

**密钥**
- 不在聊天里要，不弹输入框；缺什么只告诉 owner 名字。只看名字，不读值。
- 永不使用 SUPABASE_SERVICE_ROLE_KEY；不打印 VERIFY_* 的值。
- Anthropic 调用只用 MYRAG_EVAL_ANTHROPIC_KEY；ANTHROPIC_API_KEY、ANTHROPIC_AUTH_TOKEN、FT_ANTHROPIC_API_KEY 都不能设置。每条命令前缀：
  `env -u SUPABASE_SERVICE_ROLE_KEY -u NEXT_PUBLIC_SUPABASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY`
- owner 邮箱不进 git，不进外部请求。签名 URL 由 owner 在自己电脑上用 `handoff/owner-scripts/sign-*.sh` 生成（脚本用 `read -rsp` 读 key，不落盘）。

**数据库**
- Supabase 写只在 owner desk 会话：先给只读检查结果和 SQL，等 owner 在那里说"执行"/"esegui"。
- `ops/admin-grant-verify` 永不合并进 main。管理 API 约 2 分钟超时（57014），VACUUM 跑不了。
- owner 用 psql 走 session pooler 时，连接串在 owner 自己电脑上；medical pooler：`postgres.fsgaeysipkukqoocgzbx@aws-0-eu-west-1.pooler.supabase.com:5432`。

**Git**
- 不 fork，不 force-push；执行分支不推 *-site-release；owner 同意部署后调度员才 fast-forward 发布分支（推发布分支会自动构建生产）。
- GitHub 只用 `gh api` REST（GraphQL、gh pr、gh issue 被拒；branch protection 和 Actions secrets 是 403，交给 owner）。
- 全绿才合并；只为 merge train 和热修复开 PR。
- 提交结尾：`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` 加本会话链接；PR 正文结尾 "🤖 Generated with [Claude Code](https://claude.com/claude-code)" 加会话链接。

**数据 / 测试**
- medical 永远不叫 "EVAL"；legal 语料永不提交；不提交客户数据。
- 测试只用测试账号，每站约 $1、约 25 题，私有上传测完清理，证据只写 id、数量、通过/失败。

**会话**
- 提示词不以 "/" 开头；写明 40 位基础 sha；一次 fetch 一个分支。
- 只归档空闲且 unpushed_work=false 的子会话（true 时核对 origin 分支）。
- 不报未核实的"完成"。`sleep` 被禁，用 send_later。
- 模型：代码、修复、审查、验证用 opus；规划研究用 fable；杂务用 sonnet（`.claude/rules/gsd-model-roles.md`）。

---

## 2. 站点和部署（2026-12-15）

Vercel team `team_tHRDIP8AtALXIH4nKvMjUBwg`（slug chenguangregis-gmailcoms-projects）。

| 站 | 项目 id | 发布分支 | 分支头 | 域名 |
|---|---|---|---|---|
| 通用 myrag | prj_3cwM4FgAY5E2iqf7EBicZ9vXTecQ | prod-site-release | 6e9b5058 | myrag.laoxiang.app |
| 医疗 rag-med | prj_IT8cHCr5fWy1BpxF0eHUlaUFAxL1 | medical-site-release | c5650a2e | rag-med.laoxiang.app |
| 法务 rag-leg | prj_AZnsLF0LGy83cIqWAv7lqfLVvsgw | legal-site-release | 451566a7 | rag-leg.laoxiang.app |
| 财务 rag-fin | prj_RGcXefUT6cybdAjoeWvzSAsJZys2 | finance-site-release | c6ca5041 | rag-fin.laoxiang.app |

- main = `beba5a292b95db5969d251d7e25f9a06dd107fee`（train 102，PR #253，34/34 绿）。
- 法务 12-15 部署：legal-site-release a613f911 → 451566a7（= main beba5a29 合并）；dpl_CbTeX2qK（git）和 dpl_CwyMJM79（显式）READY，域名指向 dpl_CwyMJM7919ipLWk2cJvWB5KT3nkf。**回退**：promote `dpl_C2pRze6Zyi9sUK1o93CNfvvnCGGT`。
- 法务 RAG_DENSE_STORAGE=halfvec（Production，env id LWCMY3CcV6NcYGl7）现在才真正生效；冷启动日志 "tenants with a ready halfvec copy: 1"。是否真正走 halfvec 还没验证（§5 第 2 项）。
- 其他三站本次没有部署，还在 main beba5a29 之前的版本。

Supabase：medical fsgaeysipkukqoocgzbx、finance muqcvcufvtfwhmrhqdjc、legal qxtrsysycjypvnamozzt、通用 ppvywaxrycaxrtrrditl。每个站私有桶 `eval-artifacts`。

---

## 3. 本账号最后两天完成的事

- Train 101（PR #252，main 92d3745d）：exec/11-r7-helper。
- Train 102（PR #253，main beba5a29）：exec/quick-halfvec-ready-log 38a1504d（halfvec 就绪原因日志）、exec/07-32 a4359bac、exec/05.3-55 53b58965。
- 法务生产部署（owner 同意），见 §2。
- BM25 延迟 A 方案（1044 gather default + 1046 search RPC statement timeout）已由 owner 在 medical 执行（`handoff/owner-scripts/bm25lat-A/`，含回退 SQL）。
- 07-32 完成：main 必过检查 pr-smoke + backend-canary（owner 已设）。
- 05.3-55 完成：H-12 payment_method=yes；05.3-57 已解锁未开始。

---

## 4. 每个计划的分支、状态、下一步

旧账号会话只作参考；新账号要从分支开新会话。所有分支都已推送。

| 计划 | 分支 @ sha | 状态 | 下一步 | 交接说明 |
|---|---|---|---|---|
| 08.1-40 医疗 BM25 延迟验证 | exec/08.1-40 @ 81e49f7b | 任务 1–2 完成，任务 3 已开始；BM25LAT 锁已拿（85093bf8）；花费 $0 / cap $1.00（估 $0.82） | 等 owner：rag-med Preview 分支 owner-test/08.1-09-rebase 设新 RAG_EVAL_SECRET（≥32 字符），同值填进 af8de3 别名主机的凭据表单（header x-rag-eval-secret），再给 4 个签名链接（`handoff/owner-scripts/sign-0801-40-downloads.sh`）。然后 BM25ISO arm，任务 4 | `.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/handoffs/08.1-40-owner-desk.md`（含不跑时如何释放锁） |
| 12-13 halfvec 上线 | exec/12-13 @ 8704b33d | 法务 halfvec copy 已载入，等一次法务搜索 | owner 登录 rag-leg 问一句（例：`Qual è il termine ordinario di prescrizione dei diritti secondo il Codice civile?`），然后按 SUMMARY 里的只读 SQL 判 SERVED / NOT SERVED（基线 copy HNSW 298、float4 2,460、copy seq 625）。SERVED 后才提 S12-5（删 float4 HNSW） | `.planning/proposed/v6.0-domain-sites/phases/12-halfvec-vector-storage/12-13-SUMMARY.md` |
| 11-11 财务 rerank 阶梯 | exec/11-11-r6 @ e15ea392 | 任务 0 完成；12-15 21:01Z owner 在会话里说"开始任务 1"，步骤 1–4 完成，finance 已应用迁移 1026–1033；**rag-fin 部署锁已拿（21:01Z），仍持有**；$0 | 等 owner 三件事：(1) rag-fin Preview 设 RAG_EVAL_SECRET（Sensitive、仅 Preview、不限分支、≥32 字符），回 `secret set`；(2) R6-4 保护：给 rag-fin 加一个非生产的自定义域名（调度员提议 rag-fin-eval.laoxiang.app，Preview，分支 owner-test/11-11；laoxiang.app 在 Vercel DNS，会自动验证；这是放宽 SSO，要 owner 同意），回 `domain added`；(3) site-ladder/11-11/ 下的签名上传地址：子会话在每个停点（stop1、stop2、end）要时，owner 跑 `handoff/owner-scripts/sign-1111-upload.sh <stop1|stop2|end>`（链接 2 小时有效，不能提前签）。域名不得设 Production 目标或 redirect，恢复时子会话会删掉。新账号的会话从 e15ea392 继续，或按 SUMMARY 释放锁。决定已有：17 approve、18 (b)、site-rerank cap $5.00。付费 arms 要 owner 的 `start finance rerank arms`。旧签名链接 12-15 22:02Z 过期，要用 `handoff/owner-scripts/sign-1111-downloads.sh` 重签 | `.planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/11-11-SUMMARY.md`（5 个 owner 事项原文） |
| 06-59 查询改写 A/B | exec/06-59 @ ecb71abb | 完成，结果 owner_decides：Recall@10 O vs K 全 0 差；答案正确率 −0.010（CI −0.024~+0.003）；无切片变差；O p95 2525 ms（预算 3200）；花费约 $1.80 / $3.50；锁已释放，生产未变 | owner 已选 keep_2000（12-15 ~12:10Z，在调度员会话，已转述给 skbnBbiy 记录）；owner 删 rag-med 里 4 个限定分支 exec/06-59 的 Preview 变量。建议：keep_2000（无收益） | `.planning/phases/06-query-layer-llamaindex-langchain/06-59-SUMMARY.md` |
| 08-29 检索侧车上 AWS | exec/08-29 @ 4ecb6f47 | 任务 1 准备好；$1/月上限已批准；未部署 | owner 按 `rag-sidecar/deploy/retrieval-service.md` 在 AWS 构建部署、设 4 个 Lambda 变量、设 $1 预算，回复 done。任务 3 的 Vercel 变量要单独批准 | `.planning/phases/08-python-retrieval-service/08-29-HANDOFF.md` |
| 09-33 法务有效期导入 | exec/09-33 @ f2c8bf88 | 只等 10-14 W-14-1（L 组织全新导入，RAG_IMPORT_VALIDITY=true，checkout ≥ e48361dd） | 10-14 在 exec/10-14 3950fb63 的 owner checkpoint；owner 给一句开始 | ledger 2026-12-14T11:01Z |
| 10-14 / 10-15 | exec/10-14 @ 3950fb63、exec/10-15 @ c17f6f13 | owner checkpoint | owner 给开始语 | 计划文件 |
| quick halfvec 隔离 | exec/quick-halfvec-isolation @ da73139e | 完成（75 过、1 单租户设计跳过） | 进下一班 train（若尚未进 main，按文件内容核对） | `.planning/quick/261214-hv1-halfvec-profile-isolation/261214-hv1-SUMMARY.md` |
| 08.1-09 医疗查询 arms | exec/08.1-09 @ edc6573d | V1b 完成（BM25 带来全部额外延迟，recall@10 +0.034，$0.81） | 合并前核对：曾显示 "behind 1562"，只取自己的提交 | 分支 SUMMARY |
| 08.1-wave-1208 | (旧会话 siBAJMhh，12-09 起阻塞) | 等签名链接（golden-v1r 下载 + 冻结文件上传） | 新账号确认是否仍需要；需要就重签 | ledger |
| 未开始（"不开新任务"规则时冻结） | — | 07-33、05.3-57（已解锁）、财务 11-12/13/14/16/18/21（11-21 要 owner desk，11-16/11-18 要 admin 账号） | 新账号按优先级排 | 计划目录 |

---

## 5. 新账号的建议顺序

1. **Merge train 102b**（opus builder，基于 main beba5a29）：exec/06-59 ecb71abb、exec/12-13 8704b33d、exec/08.1-40 81e49f7b、exec/11-11-r6 e15ea392、exec/08-29 4ecb6f47、exec/quick-halfvec-isolation da73139e（若未进 main），exec/08.1-09（只取自己的提交）。全绿才合并。注意：12-13、08.1-40、11-11 还在进行，合并的只是记录和工具；合并后执行会话从新 main 继续即可。
2. **法务 halfvec 验证**：owner 问完一句后，开一个 opus 会话，按 12-13 SUMMARY 的只读 SQL 判定，报告 SERVED / NOT SERVED。
3. owner 给了 08.1-40 的密钥和链接 → 开 opus 会话从 exec/08.1-40 接任务 3（cap $1.00）。
4. owner 说开始 11-11 任务 1 → 开 opus 会话从 exec/11-11-r6 接。
5. 05.3-57、07-33 → 先确认前置，再开执行会话。
6. 其他三站部署（myrag、rag-med、rag-fin 到 main 最新）：每站单独问 owner。

---

## 6. Owner 待办（给链接）

1. ~~重置 medical 数据库密码~~：owner 12-15 ~12:15Z 说已完成。https://supabase.com/dashboard/project/fsgaeysipkukqoocgzbx/settings/database
2. **08.1-40**：rag-med Preview 分支 owner-test/08.1-09-rebase 设 RAG_EVAL_SECRET：https://vercel.com/chenguangregis-gmailcoms-projects/rag-med/settings/environment-variables ；跑 `sign-0801-40-downloads.sh` 给 4 个链接。
3. **12-13**：登录 https://rag-leg.laoxiang.app 问一句（见 §4）。
4. **11-11**：在执行会话里亲口说开始任务 1；重签财务链接（`sign-1111-downloads.sh`）。
5. ~~**06-59**~~：已选 keep_2000；4 个 Preview 变量已删（12-15 21:05Z 核实为 0）。原待办：删 rag-med 中限定分支 exec/06-59 的 4 个 Preview 变量（同上链接）。
6. **08-29**：AWS 部署 + 4 个 Lambda 变量 + $1 预算（`rag-sidecar/deploy/retrieval-service.md`）。
7. **Vercel 升级 Pro**（07-32 建议）：https://vercel.com/teams/chenguangregis-gmailcoms-projects/settings/billing
8. **Voyage 花费上限**：没有硬上限；建议用带月限额的虚拟卡，并看用量 https://dashboard.voyageai.com/organization/usage 。rerank-3 每账号 200M 免费 token，之后约 $0.05/1M token，医疗约 $0.0017/题。
9. **D-28 Voyage 客户数据退出（E1）**：在 Voyage 账号设置里关掉数据用于训练。
10. **GitHub Actions secrets VERCEL_TEAM_ID / VERCEL_TOKEN**：https://github.com/EthanChenGuang/myRAG/settings/secrets/actions
11. **通用站数据库没有备份**：考虑开 PITR 或定期导出。
12. owner desk B（medical rag.lexical_gather_limit，旧会话 skcpSfYk 12-10 起等 Supabase 回复）——如果 Supabase 已回复，在新账号 owner desk 里继续。

---

## 7. 注意事项

- 子会话 unpushed_work=true 常是本地无关文件：以 origin 分支为准（本次 5 个都确认"无需保留"）。
- 子会话说"完成"要核对 SUMMARY、分支头和 CI。
- create_deployment 可能被 worker 重启打断：重试前先查部署列表（12-15 法务出现过 git 自动构建 + 显式部署两个）。
- 旧发布分支可能没有新代码：开关设了也可能是空操作（法务 halfvec 就是这样，直到 12-15 部署）。先核对代码再报"已生效"。
- 签名 URL 有过期时间，交接前看清。
- 7 天额度约在 12-15 07:00Z 重置（旧账号）；新账号额度另计。

---

## 8. 关键文件（ops/orchestrator-briefs）

- `handoff/standing-rules.md`：规则原文。
- `handoff/ledger/cloud-sessions.md`、`handoff/ledger/destructive-actions.md`：事件账本。写法：fetch ops/orchestrator-briefs → detached checkout → 追加 → 提交 → `git push origin HEAD:ops/orchestrator-briefs`。
- `handoff/owner-steps-2026-12-14.md`：owner 分步指南。
- `handoff/owner-scripts/`：签名脚本、BM25 A 方案 SQL（apply + rollback）、08.1-40 owner desk 只读 SQL。
- `handoff/owner-go-sheet-2026-12-14.md`：所有 owner 门控计划。
- 上一版交接：`handoff/HANDOVER-2026-12-08-orchestrator.md`（§10 环境、§11 文件仍有效）。

---

## 9. 环境（新账号重建；只写名字）

- 环境 "myRAG"：变量 MYRAG_EVAL_ANTHROPIC_KEY、NEXT_PUBLIC_SUPABASE_URL、SEC_EDGAR_USER_AGENT（通用字符串，不含邮箱）、VERIFY_EMAIL、VERIFY_PASSWORD。不要建 ANTHROPIC_API_KEY、SUPABASE_SERVICE_ROLE_KEY。
- 网络凭据（Authorization 头）：api.supabase.com、api.vercel.com、api.openai.com、openrouter.ai、api.deepinfra.com、api.voyageai.com、backboard.railway.com；apikey 头：三个站的 `<ref>.supabase.co`；x-rag-eval-secret：rag-med.laoxiang.app（以及需要时的 Preview 别名主机）。
- 环境 "myRAG site verify"：限制网络，只允许四个站域名和四个 Supabase 主机，只有 VERIFY_*。
- 连接器：GitHub（EthanChenGuang/myRAG + Claude GitHub App）、Vercel、Supabase。
