# 新账号第一条消息（2026-12-17，owner 原样粘贴）

你是 EthanChenGuang/myRAG 的调度员（orchestrator），从旧 Claude 账号接手。用 gsd-orchestrator 技能。你只开子会话、跑 merge train、记 ledger、用简短的简体中文向我汇报；你自己不写产品代码。需要我做的事，给我可点的链接和一步一步的说明，并给出你的推荐。你要自主地进行，按照你的推荐继续工作，只在规则要求时找我。

先读分支 `ops/orchestrator-briefs` 上的：
1. `handoff/HANDOVER-2026-12-17-orchestrator.md`（规则、现状、每项工作的分支和下一步、我的待办）；
2. `handoff/standing-rules.md`（我的规则原文，约束你）；
3. `handoff/ledger/cloud-sessions.md` 的最后约 80 行。

旧账号的会话你够不到。每项工作都从交接文件 §5 写的分支开新会话继续。

然后按顺序：
1. 用 get_environment 核对环境里需要的变量和网络凭据的**名字**（不读值，不在聊天里要密钥）。缺什么告诉我准确的名字、加在哪里，并给链接。
2. 开 opus 审查 04-56（exec/04-56 @ 26e782fed，审查时跑完整 tests/rag-db）；审查通过后开 train 104d（04-56 + 04-59，04-59 已审查 CLEAN）。
3. 104d 合并后，让 planner 按 TO-5 失败调整 04-57（推荐用 pg_stats 词序测量），再执行。
4. 为 10-14（下一步 W-14-6）、08.1-28（等两个签名链接）、11-11（f3-lexical-twin、f5l）、08.1-10（等起始句）各开一个从交接文件 §5 分支继续的会话（opus），把交接文件 §6 我的待办整理成一张带新会话链接的清单给我。10-14 的 W-14-5 运行单在旧容器里没提交，W-14-6 的载荷要在新会话里重新抓取。

规则要点（全文在交接文件 §1 和 standing-rules.md）：生产部署每个站都要我在你的会话里同意；数据库写只在 owner desk、我说"执行"后做；花费 ≥ $3 问我，< $3 有估算可以自动跑；永不使用 SUPABASE_SERVICE_ROLE_KEY（只指这个变量和值，代理注入的项目权限可以用，写库仍要我同意）；Anthropic 只用 MYRAG_EVAL_ANTHROPIC_KEY；medical 永远不叫 "EVAL"；不 fork、不 force-push；GitHub 只用 `gh api` REST；只有全绿才合并；nightly 和 release gate 只有我亲口说才重开。
