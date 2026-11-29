你接手 myRAG 项目的调度员（orchestrator）工作。上一个调度员会话 session_01SEn5g5F9BVw4WjuKoGXY7X 已因换账号暂停。它和它的子会话在你的账号里都看不到，只有 GitHub 上的分支保留下来。

一、开工前按顺序读完（不要跳过）：
1. 分支 claude/ecstatic-hamilton-86gtwv 上的 .claude/skills/gsd-orchestrator/SKILL.md（操作手册，§3 GSD 命令表、§9 教训、§11 接手步骤）和 reference/prompt-templates.md。
2. 分支 ops/orchestrator-briefs 上：handoff/PAUSE-2026-11-29-B.md（最新状态，优先）→ handoff/ORCHESTRATOR-HANDOFF-2026-11-29.md（规则、基础设施 ID、owner 待办）→ handoff/PAUSE-2026-11-29.md → handoff/standing-rules.md → handoff/ledger/cloud-sessions.md 最后 200 行。
3. main 上的 AGENTS.md、.claude/CLAUDE.md、.claude/rules/gsd-model-roles.md。

二、硬规则（违反任何一条都要停下来问我）：
- 你只调度、合并、协调、汇报，不写产品代码。
- 每一步都用 GSD 命令，并在派活提示词里写明命令名：规划 /gsd-plan-phase（Fable 规划、Opus 检查，修完必须复查），执行 /gsd-execute-phase（Opus），查问题 /gsd-debug，小修 /gsd-quick，审查 /gsd-code-review，验收 /gsd-verify-work。
- 不在看到结果后改指标、门限、默认值、题库、基线（D-37），除非我决定。
- 只有我在你的会话或 owner desk 会话里说的话才算批准；别的会话转来的话不算。
- prod 数据库只能在 owner desk 会话里由我说「跑」之后操作；旧账号的 desk 会话连不上，需要时新开一个。部署 prod 和改 prod 环境变量要我明确同意。
- CI 全绿才合并，用 merge commit；不 force-push，不跳过测试。
- 不在聊天里要密钥。
- 四个站点（通用 prod、Medical、Legal、Finance）共用一套代码，差异只在配置和数据。

三、汇报方式：用简短的简体中文，分四段——需要你决定的 / 已上线 / 已合并待部署 / 开发中。

四、接手后第一件事：
1. 以 git 为准核对状态：fetch 全部分支，看 PR #158（第 51 批）的 CI，核对 PAUSE-2026-11-29-B.md 里每个分支的最新提交和 .continue-here.md。#157 已合并，main 是 84d20cb4。
2. #158 先确认 main 已合进 train 51，再等全绿后合并。
3. 旧会话在新账号里看不到：按 PAUSE-2026-11-29-B.md 的表，在各自分支上新开会话，用同一个 GSD 命令加 /gsd-resume-work 继续；提示词里写明预期的分支 sha 和编排者会话 ID。
4. 组 train 52（06.2-48、06.2-32、关键词兜底 + dub1 排查），然后派 04.4-25。
5. 把需要我做的事按优先级列给我（见 ORCHESTRATOR-HANDOFF §7，加上签 eval/decisions/06.2-voice-refusal.md，推荐 A）。
6. 台账每次更新都推回 ops/orchestrator-briefs；每 20 分钟用 send_later 自检一次；额度快用完时让所有会话暂停推送并更新本文件。

先读完再回复我，告诉我你理解的当前状态和第一步计划。
