# myRAG 调度员交接（2026-12-17，换账号）

旧调度员会话：session_01Jf64a4whAqBZZohmEdvkMm（旧账号，环境 "myRAG" env_01J6ThwyT323qDu6fHz5pety）。
新账号**不能**给旧账号的会话发消息，也看不到它们，只能看到 GitHub。所有完成的工作都已推送到下面列出的分支；在新账号里从这些分支开新会话接着做。
main 当前：`ddf4e7c6d37b9b82a823312655d1ea1654a76461`（train 104c，PR #259，2026-12-17 14:56Z 合并）。

---

## A. 给新账号的第一条消息（owner 原样粘贴）

见同目录 `NEW-ACCOUNT-PROMPT-2026-12-17.md`。

---

## 1. 硬性规则（原文在 `handoff/standing-rules.md`，全部有效）

- owner 原话："生产部署每个站都要我在你的会话里同意；数据库写只在 owner desk、我说"执行"后做；花费 ≥ $3 问我，< $3 有估算可以自动跑；永不使用 SUPABASE_SERVICE_ROLE_KEY；Anthropic 只用 MYRAG_EVAL_ANTHROPIC_KEY；medical 永远不叫 "EVAL"；不 fork、不 force-push；GitHub 只用 gh api REST；只有全绿才合并。"
- 2026-12-17 13:34Z 澄清（standing-rules 提交 bfb0d40f4）："永不使用 SUPABASE_SERVICE_ROLE_KEY" 只指这个变量和它的值。会话里把它设成 unset 或 placeholder，可以通过代理注入的项目权限写库；写库仍要 owner 的 go / 执行。
- 自主："你要自主地进行，按照你的推荐来继续工作，不要问我了。" "继续工作，全力加速。" 只在：生产部署、数据库写、≥ $3、密钥、签字、门禁修订时找 owner。
- 通知子会话："改一下规则，以后你通知他们就行了。" 调度员把 owner 的决定原文 + UTC 时间转给子会话。但子会话的权限层常拒绝转述的批准（写库、签字、花费、改密码）——这时 owner 必须在子会话里亲自打字；调度员给链接和原句。
- 要密钥时：说清是哪个 key（服务、项目、环境、变量名）并给拿 key 的链接。永不在聊天里要密钥值，只读变量名。
- nightly 和 release gate 搁置；只有 owner 亲口说才重开。遇到 standing-rules 里列的 5 种情况要提醒 owner 并让其决定。
- 每条 shell 命令前缀：`env -u SUPABASE_SERVICE_ROLE_KEY -u NEXT_PUBLIC_SUPABASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY`。
- 子会话提示词不以 "/" 开头；写明 40 位 base sha；一次 fetch 一个分支；不给子会话 force-push 指令；禁用 `sleep`，用 send_later。
- 只在子会话 idle 且 unpushed_work=false 时归档。
- owner 邮箱不进 git 和外部请求；法律语料、客户数据不提交；测试只用测试账号，每站约 $1。
- 对 owner 用 they/them。

**模型**：代码、修复、审查、验证用 opus；规划、研究用 fable（旧账号 Fable 额度到 2026-12-20 09:00 UTC 才恢复，新账号可先确认 Fable 是否可用，不可用就用 opus）；杂务用 sonnet。

**Anthropic key**：`MYRAG_EVAL_ANTHROPIC_KEY` 已换成新 key（组织尾号 346499，余额 $200，月上限 $200）。2026-12-09 的旧批次属组织 f56e72，新 key 读不到。XEXP-A 的花费现在记在 346499；G24-5 需要重新做 credential check。

---

## 2. 基础设施

- Vercel 团队 team_tHRDIP8AtALXIH4nKvMjUBwg：myrag prj_3cwM4FgAY5E2iqf7EBicZ9vXTecQ；rag-med prj_IT8cHCr5fWy1BpxF0eHUlaUFAxL1；rag-leg prj_AZnsLF0LGy83cIqWAv7lqfLVvsgw；rag-fin prj_RGcXefUT6cybdAjoeWvzSAsJZys2。
- Supabase（都是多租户）：medical fsgaeysipkukqoocgzbx；finance muqcvcufvtfwhmrhqdjc；legal qxtrsysycjypvnamozzt；通用生产 ppvywaxrycaxrtrrditl（owner 亲自应用）。
- 代理 CLI 路线（子会话用）：`SUPABASE_SERVICE_ROLE_KEY=placeholder`、`NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co`、`NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant`、`NODE_USE_ENV_PROXY=1`、`NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt`。
- 新账号的环境需要和旧环境一样的变量名和网络凭据（用 get_environment 在旧环境核对名字；新账号里缺的告诉 owner 名字和加在哪）。

## 3. 迁移状态

- 1057、1058 已应用到 legal、finance、medical（2026-12-17，记录 ops/owner-desk-1057-1058@76fa66cb，已合入 main）。0410 没有重跑。
- medical 缺 1047（halfvec）。1047 上 medical 时要重跑 1047、1050、1057、1058。
- 通用生产 ppvywaxrycaxrtrrditl：1054–1058 + 0410 待 owner 亲自应用。
- 新编号：1059（04-56，在 exec/04-56）、1062（04-59，在 exec/04-59）；1060/1061 预留给 04-57/04-58（有条件）。都还没合并，也没上任何站点。

## 4. 合并 train 流程

从 main 开 `ci/merge-train-N`，`--no-ff` 合并各分支，用 gh api REST 开 PR；全部 check 绿了才合：
`gh api -X PUT repos/EthanChenGuang/myRAG/pulls/<n>/merge -f merge_method=merge -f sha=<head>`。python-parity 通常 20–30 分钟。
上一个 train：104c（PR #259）。下一个：**104d**。

---

## 5. 每项工作的分支和下一步（按优先级）

| 工作 | 分支 @ 提交 | 状态 | 下一步 |
|---|---|---|---|
| 04-59 1045 索引建议（迁移 1062）+ 门禁修订 | exec/04-59 @ 7763609df0a00fc636fc5e96bdca422034aef30f；审查 review/04-59 @ 54d854f3d | 完成，审查 CLEAN（4 条 info，不用改） | 和 04-56 一起进 train 104d（两者都改 AGENTS.md） |
| 04-56 按租户排 gather 词序（迁移 1059） | exec/04-56 @ 26e782fedf1d70edb4c18b6c3de6b58fcca5e9c2（SUMMARY 已在分支上） | 代码、测试完成；bench 门禁 **FAIL (TO-5 成本)**，TO-1/2/3/6 通过；开关保持关；应用 1059 无害。完整 rag-db 套件没跑完（682 个结果后停）：其中 3 个重跑链测试已补 1059 并通过；另 2 个只因容器缺 tiktoken 缓存失败，与 1059 无关 | opus 审查（让审查跑一遍完整 tests/rag-db，先填 tiktoken 缓存）→ train 104d |
| 04-57（更小的 H，先测量） | 计划在 plan/lexical-scale-followups-check @ 5ed0d2aefe | 未开始；要在 04-56 合并后做 | 因 TO-5 失败，计划要调整：按推荐用 pg_stats 词序测量（不等租户词序成本修复）。先让 planner 改计划再执行 |
| 04-58 | 同上 | 取决于 04-57 结果（heap_bound 或 mixed 才做） | 等 04-57 |
| 08.1-10→13 medical 结构/词典/候选 | exec/08.1-10 @ 558597cd69 | 干跑 exit 2 正常；等 owner 起始句（§6 A） | 新会话从该分支继续；owner 在新会话里打 §6 A 的三句 |
| 08.1-14 | — | 搁置，需要 08.1-10..13 产出的 13-candidate.md | 等 08.1-13 |
| 08.1-28 medical golden 扩充 + judges（上限 $25） | exec/08.1-28 @ d025e35e（建在 exec/08.1-28-r @ 79b46c60 上） | owner 已在会话里打 "Use rule F2"（2026-12-17）；gates 第 58 段（c1273356，合并时要重新编号）登记 F2；保留 216 新题（184 可答），总体 431 可答（目标 500，差 69），最小可见差 0.0215；花费不变，今天 $0 | 剩下的都免费：从 packets 重建 kept 文件、核对合并决定文件对 f4242bc5、冻结。需要 owner 给两个签名下载链接（§6 C） |
| 10-14 legal org L | exec/10-14 @ d6d008cf | 11/11 属性定义已写入。owner 打了 "执行 W-14-5"：属性导入 677/677 文档、38,778 chunk 行（与干跑一致；676 次经 Management API 单文档调用，全部 201）。rag:attributes --reindex-identifiers：660/677 文档写入，17 个最大文档在 rag_write_chunk_identifiers 超时（57014，60s）。没跑：6 个 identifier pattern、rag:identifiers。产品限制（trunk 后续修，未改）：整文档属性/标识符写入函数在 60s 内处理不了约 3,000 chunk 以上的文档 | W-14-6 需 owner go + 执行：① createIdentifierPattern 写 6 个 pattern；② rag:identifiers 干跑+运行（会覆盖那 17 个）；③ 仍 57014 的文档，用只记录写入的直通客户端抓 rag_write_chunk_identifiers 载荷，经 Management API 发送；④ 事后读，然后 OS-14-3（估 $3.45） |
| 11-11 finance rerank ladder | exec/11-11-r6 @ 12da6bc412 | owner 已批准 Vercel 环境变量修改；Reference A probe 已服务，VOYAGE_API_KEY 已在 rag-fin Preview；OS-11-2 reference 跑了两次（与 arm 0 一致 278/280）、served reference、f2r-legacy-rule 已跑。旧会话交接时正在跑 f3-lexical-twin eval，卡在 "Vercel — Create Deployment" 权限提示；接下来是 f5l rerank pairs。仍持有 rag-fin Preview 锁 | 新会话从该分支继续（读分支上 11-11 的 ops 记录确定下一臂），owner 批准 rag-fin Preview 部署 |
| 11-12 finance re-embed 候选 | exec/11-12 @ 91f25f68a7 | 搁置到 11-11 结束、释放 rag-fin Preview 锁 | 之后需 owner 决定 19（推荐 R）、20（推荐 a，约 $5.37）、4 和 OS-12-2 原句 |
| 11-13 | — | 搁置 | — |
| 06-60 A-15 flip test | exec/06-60-k2000 @ 46dd419f3a | 等每站 ≥100 条真实/人工审核问题 | 有数据再做 |
| 06.3-26 SharePoint 权限映射 | 已合入 main（train 104c） | 完成 | owner 笔记：24 h 撤销窗口、连接器账号权限；AGENTS.md §9 一行更新需 owner 同意 |

---

## 6. owner 待办（新账号里需要重新做，因为旧会话不可达）

旧会话里那些"在会话里打一句话"的待办，换账号后要在**新账号开的新会话**里做。新调度员开好会话后给 owner 链接。

- **A. 08.1-10**：依次打
  - "STRUCT-DATA 执行 task 2 (test org ingest of 6 files, budget $0.50)"
  - "STRUCT-DATA 执行 task 3 part A (rules apply, rag-med attribute switches and redeploy, schema and header)"
  - "STRUCT-DATA 执行 task 3 part B (attribute import twice, A2, restore and redeploy, probe)"
  （part A、B 含 rag-med 重新部署，打字即同意部署。）
- **B. 10-14**：属性值已全部导入（677/677）；标识符重建 660/677。在 10-14 会话里打 "go W-14-6 执行"（写 6 个 pattern、rag:identifiers、超时文档经 Management API 补写），之后自动跑 OS-14-3（估 $3.45）。
- **C. 08.1-28**（F2 已选，不用再打决定句）：从 medical 项目 fsgaeysipkukqoocgzbx 的存储桶 eval-artifacts（https://supabase.com/dashboard/project/fsgaeysipkukqoocgzbx/storage/buckets/eval-artifacts）给下面两个文件生成签名**下载**链接（有效期至少 2 小时，建议 1 天），贴进 08.1-28 的新会话：`medical/phase-08.1/review/v2/slot01.bin`（tar 应为 2fe9c937…）、`medical/phase-08.1/review/golden-v1r/golden-v1r-655d8142.jsonl`（应为 655d8142…）。之后还要：冻结输出的签名上传链接；以及是否移除 MYRAG_EVAL_ANTHROPIC_KEY 的问题（该 key 现属组织 346499，本计划从没用过）。
- **11-11**：批准新会话里的 "Vercel — Create Deployment"（rag-fin Preview）提示。
- **myrag 生产部署**：main ddf4e7c6d 还没部署到 myrag 生产；需要 owner 在调度员会话里说 "同意部署 myrag"。
- **04-56 / 04-59 合并后**：每站应用 1059（无害）、1062，跑 `npm run rag:lexstats -- index`，按建议建 1045（OWNER-APPLY.md of quick 261208-lpgin）。finance 要在 11-21 加载第二个租户前做。都要 owner desk + "执行"。
- **以后**：11-12 决定 19/20/4 和 OS-12-2；通用生产 1054–1058 + 0410；Phase 8 Part 2 myrag-staging 创建。
- **测试结束时清理**：rag-fin Preview 变量、域名 rag-fin-eval.laoxiang.app、锁；环境里 rag-fin-eval 的网络凭据；rag-med 上 4 个 exec/06-59 分支条目。

---

## 7. 旧账号里仍存在的会话（新账号不可达，仅供参考）

全部 idle 或卡住，2026-12-17 20:1xZ 核对 unpushed_work=false：
- 04-56 session_01Jf64a3PZ7Wgf7E8CEDTWb5
- 08.1-10 session_01Jf64a19tn7WpXbmCzXo4Zj
- 08.1-28 session_01Jf64a2GA6bD4dkzZm11VFP
- 10-14 session_01Jf64a1bvwpDmkGriYbP5q9
- 11-11 session_01Jf64a2rDDd6seVThBjnRA9（持有 rag-fin Preview 锁）
- 11-12 session_01Jf64a1QV7enKDN8eHTCm2o

旧账号额度若恢复，owner 也可以直接在这些旧会话里打 §6 的句子，效果相同；不要两边同时做同一项。
旧调度员的自检定时任务已删除。

## 8. ledger

`handoff/ledger/cloud-sessions.md`（本分支）。新调度员每次派发、合并、owner 决定都追加一行并推送。
