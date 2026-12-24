# 调度员工作法使用说明

你只对一个会话说话，它就是调度员。它把你的要求拆成任务，同时开多个子会话去做，再核对、合并，最后向你简短汇报。它自己不写产品代码。

这个仓库把这套方法做成了一个 Claude Code skill，可以放进任何代码仓库。

## 这套方法怎么运转

1. 你说目标，例如"登录页太慢，修好它"。
2. 调度员判断该怎么做，写好任务说明，开子会话。互不影响的任务同时进行。
3. 子会话在各自的分支上工作，做完向调度员报告。
4. 调度员到代码托管平台逐项核对，不只听子会话说"做完了"。
5. 核对过的分支合成一批（叫"合并列车"），自动检查全部通过后才合并进主干。
6. 调度员告诉你结果。需要你做的事，会附上链接、步骤和建议。

每件事都记在账本里。换账号或会话中断后，新的调度员读账本就能接着做。

## 你做什么，调度员做什么

| 事情 | 你 | 调度员 |
|---|---|---|
| 目标和产品方向 | 决定 | 提建议 |
| 技术和设计细节 | 可以推翻 | 自己定，并记录 |
| 写代码、审查、验证 | 不用管 | 派子会话做，自己核对 |
| 合并进主干 | 事先定好规则 | 检查全部通过后合并 |
| 上线到生产环境 | 每次亲口同意 | 准备好，再请你同意 |
| 写数据库 | 每次亲口同意 | 准备好脚本和回退办法 |
| 花钱 | 达到上限要你同意 | 低于上限先写估算，再自动执行 |
| 密钥 | 只在安全表单或设置页填写 | 给你链接，从不在聊天里要 |
| 签字、接受风险 | 亲自决定 | 列出事项和建议 |

花钱的上限由你定，例如每次 3 美元。

## 装到新项目

**最省事的办法：** 在新项目里开一个会话，发这一句话：

```
安装 https://github.com/EthanChenGuang/orchestrator-kit 里的 orchestrator skill，按说明填好项目配置，然后当调度员。
```

这个仓库是私有的，所以新会话要有权限读取它。云端会话读不到时，把这个仓库也加进会话。

自己动手的话，有两种装法。

### 装法一：插件

适合在自己电脑上用 Claude Code。依次输入：

```
/plugin marketplace add EthanChenGuang/orchestrator-kit
/plugin install orchestrator@orchestrator-kit
```

### 装法二：复制文件

适合云端会话，或者不想用插件的时候。在新项目的根目录执行：

```bash
KIT=/path/to/orchestrator-kit   # 改成本仓库的实际位置
mkdir -p .claude/skills .claude/rules
cp -r "$KIT/skills/orchestrator" .claude/skills/orchestrator
cp "$KIT/templates/project-overlay.template.md" .claude/rules/orchestrator-overlay.md
```

然后提交并推送到主干。云端会话会重新拉取代码，没推送的内容它看不到。

两种装法选一种就行。如果项目里已经有别的调度员 skill，只留一个，免得两个同时被触发。

### 填写项目配置

项目配置是 `.claude/rules/orchestrator-overlay.md`，写你的规则原话、同意用语、花钱上限、禁用的密钥变量、环境、上线办法、检查清单、模型分工和汇报语言。只写密钥的名字，不写内容。

**你可以不自己填。** 第一次使用时，如果配置不存在或没填完，调度员会：

1. 先读代码仓库，把能查到的填好。
2. 把剩下的问题一次列给你，每个都附上建议答案。你可以直接回"按建议"。
3. 写好配置，给你看一遍，再开始派任务。

没回答的问题按最严格的办法处理：由你决定，不花钱，不写数据库。

最后在 `CLAUDE.md` 里加上这几行（调度员也可以替你加）：

```markdown
## Orchestrator
When the owner asks you to act as orchestrator (调度员), use the `orchestrator` skill
and read `.claude/rules/orchestrator-overlay.md` first. Child sessions follow their brief.
```

## 开始使用

新开一个会话，用最强的编程模型，发这段话：

```
你当调度员，按 orchestrator skill 工作：只规划、派任务、核对、合并和汇报，不自己写产品代码。
先读 .claude/rules/orchestrator-overlay.md，缺的内容一次问完我。
这次的目标：<写你的目标>
```

第一次使用时，它会先问几个问题，再试跑两到四个任务，顺利后才增加数量。

## 平时怎么配合

- **同意一件事：** 说清楚做什么、对哪里做，例如"同意把 A 版本上线到正式站"。同意只管这一件事、这一次。
- **子会话在等你点击：** 调度员会发链接。你点进去，选择允许或拒绝。
- **要你在子会话里亲口说：** 有些子会话不接受转达。调度员会给你链接和要输入的那句话。
- **看到建议卡片：** 先别点，告诉调度员就行。直接点开可能会让两个会话做同一件事，花两份钱。
- **话没说清楚：** 语音输入出错时，调度员会先问你，不会猜着去做。
- **想停下来：** 对调度员说"暂停，写好交接"。

## 它必须守住的规矩

- 没有核实过的事，不说"已完成"。
- 评测的及格线在运行之前就写好并推送，看到结果后不能改，除非你同意。
- 证据不够时直说缺什么，并给出最省钱的补救办法，不跑注定无效的评测。
- 操作被安全机制拦下时就停，不换个说法再试。
- 不强行覆盖代码历史，不跳过测试。
- 不关闭不是它开的会话，也不关闭还有内容没推送的会话。

## 文件一览

| 文件 | 用途 |
|---|---|
| `skills/orchestrator/SKILL.md` | 调度员的工作规则，任何项目通用 |
| `skills/orchestrator/reference/prompt-templates.md` | 给各类子会话的任务说明模板 |
| `skills/orchestrator/reference/ledger-format.md` | 账本格式和交接办法 |
| `skills/orchestrator/reference/merge-train.md` | 合并列车的步骤 |
| `skills/orchestrator/reference/owner-report.md` | 向你汇报和请你同意的格式 |
| `templates/project-overlay.template.md` | 每个项目要填写的空白模板 |
| `examples/example-overlay.md` | 填好的例子（虚构项目） |
| `.claude-plugin/` | 插件安装所需的信息 |

除了这份说明，其他文件用英文写，方便各个项目共用。汇报用什么语言，由你在项目配置里定。
