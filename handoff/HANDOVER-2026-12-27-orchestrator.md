# myRAG 调度员交接（2026-12-27，换账号）

旧调度员会话：session_01X342shLsAZx6PYph2vA7hc（旧账号，环境 "myRAG" env_01MCUJJReK5Q4usa1kuUfeUS）。
旧账号可能随时变成免费用户。新账号**看不到、也发不了消息**给旧账号的会话，只能看到 GitHub。
所有完成的工作都已推送到 GitHub。没有在跑的子会话，也没有定时任务。

- main：`cd5dda36382f4f9b556246548e97003ba4d98284`（train 107，PR #285，2026-12-25 15:33Z 合并）
- 本分支：`ops/orchestrator-briefs`（ledger、交接文件）
- 调度员技能：私有仓库 `EthanChenGuang/orchestrator-kit`，main `22b0d838317bb2e08d00fbab10713b256e55624e`；myRAG 专属补充在 main 的 `docs/orchestrator/myrag-overlay.md`

给新账号的第一条消息：同目录 `NEW-ACCOUNT-PROMPT-2026-12-27.md`。

---

## 1. 项目现状（一句话版）

路线图上的开发阶段都已完成并合入 main；Phase 8（Python 检索运行时）12-25 验证通过（6/6，PYR-01..05）。
剩下的不是写代码的问题，而是**没有真实用户**：

| 站 | 最近 30 天用户 | 聊天数 |
|---|---|---|
| general（myrag.laoxiang.app） | 1 | 3 |
| medical（rag-med） | 2 | 7 |
| legal（rag-leg） | 1 | 1 |
| finance（rag-fin） | 1 | 6 |

（只读计数，12-25 查；90 天相同。实际上只有 owner 在用。）

门禁 population 是 `mode: real`，要求每站 ≥ 100 条真人审核的题。没有真实用户，所有 `ship_check` 都会以 `not_real_population` 失败，所以所有"把开关默认打开"的决定（04-52、06-60 A-15、08-31、05.3-50/58/59 等）都卡在这里。

**调度员的推荐（owner 还没回答）**：选一个站，邀请 5–10 个真实试用用户；从第一天起开 `RAG_RETRIEVAL_LOG=masked_query`（生产部署，需 owner 同意）和专家审核（`RAG_DOMAIN_EXPERT_REVIEW=true`）；不降低 100 条门槛；暂停新的优化阶段。
owner 说过"金融站现在没有别人在用，还没有正式上线"，还没说能在哪个站找到试用用户。**新调度员要先问这一个问题。**

所有可选开关在生产上都保持关（Phase 8：`RAG_RETRIEVAL_RUNTIME=ts`，owner 12-25 "按你的建议，选先关着"）。

---

## 2. 硬性规则（原文在 `handoff/standing-rules.md`，全部有效）

owner 原话：
"生产部署每个站都要我在你的会话里同意；数据库写只在 owner desk、我说"执行"后做；花费 ≥ $3 问我，< $3 有估算可以自动跑；永不使用 SUPABASE_SERVICE_ROLE_KEY（只指这个变量和值，代理注入的项目权限可以用，写库仍要我同意）；Anthropic 只用 MYRAG_EVAL_ANTHROPIC_KEY；medical 永远不叫 "EVAL"；不 fork、不 force-push；GitHub 只用 gh api REST；只有全绿才合并；nightly 和 release gate 只有我亲口说才重开。"

自主授权："按照你的推荐，全速执行。花费超过 $3 的，再问我；别的都按照你的建议执行。" / "按你的建议继续，自主进行"。

- 每条 shell 命令前缀：`env -u SUPABASE_SERVICE_ROLE_KEY -u NEXT_PUBLIC_SUPABASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY`
- 调度员只开子会话、跑 merge train、记 ledger、用简短简体中文汇报；自己不写产品代码。需要 owner 做的事：给可点链接、一步一步的说明和推荐。
- 子会话提示词：不以 "/" 开头；写 40 位 sha；一次 fetch 一个分支；禁用 sleep，用 send_later；子会话用 send_message 回报调度员（新会话 id）。
- 子会话的权限层常拒绝转述的批准：转述格式 `owner approval relayed by orchestrator [owner <UTC 时间>, words "...", session <调度员会话>]`；被拒时 owner 必须在子会话里亲自打字。
- 只在子会话 idle 且 unpushed_work=false 时归档。sha 一律用 gh api 核对。
- 模型：写代码、修复、审查、验证用 opus；规划、研究用 fable；杂务用 sonnet。
- 隐私：owner 邮箱不进 git 和外部请求；语料、客户数据不提交；对 owner 用 they/them；永不在聊天或工具参数里要、处理密钥值。
- 提交身份：`git -c user.name="EthanChenGuang" -c user.email="EthanChenGuang@users.noreply.github.com"`。提交和 PR 里不写模型名。

## 3. 合并 train 流程

从 main 开 `ci/merge-train-N`（或直接用 exec/verify 分支开 PR），`--no-ff` 合并各分支，用 `gh api` REST 开 PR。
只有 34 个 check-run 全部 `completed/success`（pr-smoke 最后出来，python-parity 约 20–30 分钟）才合：
`gh api "repos/EthanChenGuang/myRAG/commits/<head>/check-runs?per_page=100&page=N"` 分页核对，然后
`gh api -X PUT repos/EthanChenGuang/myRAG/pulls/<n>/merge -f merge_method=merge -f sha=<head>`。永不 squash。
上一个 train：107（PR #285）。下一个：108。

## 4. 基础设施

| 站 | Vercel 项目 | Supabase | 访问方式 |
|---|---|---|---|
| general | myrag prj_3cwM4FgAY5E2iqf7EBicZ9vXTecQ | ppvywaxrycaxrtrrditl（org biyibndjlhbghshpmwua） | Supabase 连接器 `execute_sql` |
| medical | rag-med prj_IT8cHCr5fWy1BpxF0eHUlaUFAxL1 | fsgaeysipkukqoocgzbx | Management API token |
| legal | rag-leg prj_AZnsLF0LGy83cIqWAv7lqfLVvsgw | qxtrsysycjypvnamozzt | Management API token |
| finance | rag-fin prj_RGcXefUT6cybdAjoeWvzSAsJZys2 | muqcvcufvtfwhmrhqdjc | Management API token |

- Vercel 团队 team_tHRDIP8AtALXIH4nKvMjUBwg。Vercel MCP 不能删环境变量（只能改值），删除要 owner 在 dashboard 做。
- Management API：`POST https://api.supabase.com/v1/projects/<ref>/database/query`，bearer 填任意占位值（代理注入），只读加 `"read_only": true`。写库要 owner 在 owner desk 会话里说"执行"。
- 迁移现状：1047–1064 已在 legal/finance/medical；general 有 1054–1058 + 0410。细节见 ledger 12-18 至 12-20。

### 新账号必须自己重建的东西（不会随账号转移）

1. 连接器：GitHub（myRAG 和 orchestrator-kit 两个仓库）、Vercel、Supabase（general 所在账号）。
2. 云环境（建议也叫 "myRAG"，网络可设 unrestricted 或列出下面的主机）。环境变量**名字**：
   `FINANCE_XLING_ARCHIVE_SIGNED_URL, FT081_ARCHIVE_SIGNED_URL, FT081_UPLOAD_URLS, FT081_VECTORS_SIGNED_URL, MYRAG_EVAL_ANTHROPIC_KEY, NEXT_PUBLIC_SUPABASE_URL, SEC_EDGAR_USER_AGENT, VERIFY_EMAIL, VERIFY_PASSWORD`
   （签名链接多半已过期，用到时再要新的；`NEXT_PUBLIC_SUPABASE_URL` 每条命令都 unset，可不建。）
3. 网络凭据（host → 用途），由 owner 在环境设置页面或 request_credential 表单里填，**不在聊天里贴**：
   - api.supabase.com — Supabase access token（medical/legal/finance 所在账号）
   - api.cohere.com — Cohere
   - api.deepinfra.com — DeepInfra
   - api.voyageai.com — Voyage
   - openrouter.ai — OpenRouter
   - fsgaeysipkukqoocgzbx.supabase.co / qxtrsysycjypvnamozzt.supabase.co / muqcvcufvtfwhmrhqdjc.supabase.co — 各站 storage apikey
   - myrag-medical-eval.vercel.app、rag-fin.laoxiang.app、rag-leg.laoxiang.app — 各站 eval route secret（x-rag-eval-secret）
   - rag-fin-eval.laoxiang.app — 已不再需要（域名已从 rag-fin 移除），不用重建
   只在真正要跑相应任务时再请 owner 加，不要一次全要。

---

## 5. 子会话（旧账号，新账号不可达）

截至 2026-12-27，全部 unpushed_work=false：

| 会话 | 状态 | 说明 |
|---|---|---|
| 07-33 session_01X342skbLQWGnhH2WAKRtbV | idle，等 owner | 07-33 Task 2 未完：Config UI 的 provider Test-connection、约 20 轮语音延迟检查（owner 亲自做）；之后 07-50。代码和记录都已在 main。新账号若要继续，从 main 开新会话读 `07-33-SUMMARY.md` |
| 其余所有 myRAG 子会话 | 已归档 | 包括 owner desk、08-29、Phase 8 verifier、各 train builder |

旧账号没有 myRAG 的定时任务。（PaperPro 的两个提醒属于别的项目，不要动。）

---

## 6. owner 待办

| # | 事项 | 怎么做 |
|---|---|---|
| 1 | **选软上线的站** | 回答：哪个站能找到 5–10 个试用用户。之后新调度员准备开日志 + 专家审核的部署卡片（需 owner 同意部署） |
| 2 | 07-33 Task 2 | Config UI → 各 provider Test-connection；语音模式约 20 轮，记延迟；然后 07-50 |
| 3 | Vercel 清理 rag-fin | Settings → Deployment Protection 撤销测试用的 bypass；Environment Variables 删除 development 里标 "delete in dashboard" 的条目。https://vercel.com/dashboard → rag-fin → Settings |
| 4 | Vercel 清理 rag-med | 删除停在 development 的测试开关条目；以及 Preview 上 branch `exec/06-59`、`owner-test/08.1-09-rebase` 的 RAG_EVAL_SECRET 等条目 |
| 5 | medical 数据库密码轮换 | 12-13 起挂着。https://supabase.com/dashboard/project/fsgaeysipkukqoocgzbx/settings/database |
| 6 | 审查未合并的旧分支 | 见 §7，推荐不合并，确认后可删除 |

---

## 7. 未合并进 main 的分支（2026-12-27 扫描约 1,800 个分支）

都是已被取代、记录性质或只用于部署的分支。**推荐都不合并。** 新调度员不要盲目合并；若 owner 要清理，先逐个确认内容已在 main 再删。

值得一看的（最近的）：

| 分支 | 领先 main | 最后提交 | 说明 |
|---|---|---|---|
| claude/eager-shannon-29hwdk | 3 | 12-22 | 05.2.1 calc 重测的重复运行，被 exec/05.2.1-calc-rerun（已合并）取代 |
| prod-site-release / legal-site-release / medical-site-release / finance-site-release | 6 / 5 / 22 / 4 | 12-08 ~ 12-19 | 各站生产部署分支（merge 提交，tree 与当时 main 相同）。**不要删**，Vercel 从它们部署 |
| exec/06-60 | 13 | 12-17 | A-15 flip test，等真实数据（每站 ≥100 条） |
| plan/a15-flip-test | 11 | 12-16 | 同上的计划 |
| ci/merge-train-104b | 5 | 12-17 | 被 104b-2（PR #258）取代 |
| exec/06-56, exec/06-53 | 10 / 6 | 12-16 | 已以 `-k2000` 变体合入 |
| exec/11-12 | 1 | 12-17 | finance re-embed 候选，搁置（需 owner 决定 19/20/4） |
| review/04-59 | 1 | 12-17 | 审查记录，04-59 本体已合并 |
| exec/09-33, exec/09-32-held | 2 / 5 | 12-12 ~ 12-14 | legal live 记录，已被后续计划取代 |

其余约 110 个是 11-24 至 12-08 的 verify/、fix/verify-*、release/*-1208、ops/desk-*、base/07-*、exec/quick-*（`exec/quick-mrev-toplimit` 领先 1254、`ops/train60-live-apply` 领先 659，都是旧历史）。完整列表：在新会话里对每个分支跑 `gh api repos/EthanChenGuang/myRAG/compare/main...<branch> --jq .ahead_by`。
`ops/orchestrator-briefs`（本分支）和 `ops/owner-actions`（无共同祖先）是运维分支，保留。

---

## 8. 搁置项（都卡在真实数据或 owner 决定上）

- 04-52 相似度下限、06-60 A-15、08-31 Python 默认、05.3-50/58/59/69 门禁、04.4-15 BM25 翻转：等 ≥100 条真人题。
- 11-12 finance re-embed：owner 决定 19（推荐 R）、20（推荐 a，约 $5.37）、4 和 OS-12-2。
- 11-13：搁置。
- nightly 和 release gate：只有 owner 亲口说才重开。
- calc 工具（RAG_CALC_TOOL/CHECK）：12-22 重测结论"不推荐"，保持关。

## 9. ledger

`handoff/ledger/cloud-sessions.md`（本分支）。每次派发、合并、owner 决定都追加一行并推送。最后几行是 2026-12-25 train 107 和本次交接。
