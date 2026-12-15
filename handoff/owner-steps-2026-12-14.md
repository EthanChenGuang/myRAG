# 需要你亲手做的事（2026-12-14 晚）

下面每件事我都试过了，只有你能做。按顺序做，越前面越急。每件事做完回我一句，或者回到它对应的会话。

---

## 1. 重置医疗库数据库密码（2 分钟，先做这个）

上次你把密码贴进了聊天，所以要换一个新密码。

1. 打开 https://supabase.com/dashboard/project/fsgaeysipkukqoocgzbx/database/settings
2. 找到 **Database password**，点 **Reset database password**。
3. 点 **Generate a password**，把新密码存进你的密码管理器，再点 **Reset password**。
4. 不要把新密码发给我，也不要发给任何会话。

---

## 2. BM25 提速：跑 SQL，然后批准（10 分钟）

我之前发给你 4 个文件，在 `bm25lat-A/` 文件夹里：`1044_lexical_gather_default.sql`、`1046_search_rpc_statement_timeout.sql`、`apply-bm25lat-A.sql`、`rollback-bm25lat-A.sql`。把它们放进你电脑上的同一个文件夹。

1. 在终端进入那个文件夹：`cd 路径/bm25lat-A`
2. 运行下面这条命令。它走 Session pooler，端口是 5432，不是 6543：
   ```
   psql "postgresql://postgres.fsgaeysipkukqoocgzbx@aws-0-eu-west-1.pooler.supabase.com:5432/postgres" -f apply-bm25lat-A.sql
   ```
3. 提示 `Password:` 时，输入第 1 步的新密码。输入时屏幕上不显示。
4. 看输出的最后几行，要有 `bm25_first_pass_limit | 1`。中途如果出现 `ERROR`，脚本会自己停下，什么都不会写进去。这时把错误那一行发给我，别带密码。
5. 打开 https://claude.ai/code/session_01X342sjU1M4NYQUUxkaTCHk ，粘贴这一行：
   ```
   批准 08.1-40 BM25LAT，候选 A，上限 $1.00，2026-12-14 开始；接受 1046 的 15 秒超时；1044、1046 已执行，bm25_first_pass_limit=1 的行已写入
   ```
6. 之后那个会话会在 Preview 上跑一次对比，大约 $0.82，不碰生产。

要撤销的话，用同样的方式跑 `rollback-bm25lat-A.sql`。

---

## 3. 07-32：把 backend-canary 设为 main 的必过检查（2 分钟）

我连 GitHub 用的权限改不了分支保护（返回 403）。

1. 打开 https://github.com/EthanChenGuang/myRAG/settings/branches
2. 在 **Branch protection rules** 里找到 `main`，点 **Edit**。
3. 确认 **Require status checks to pass before merging** 已勾上。
4. 在搜索框输入 `backend-canary`，选中它。`pr-smoke` 保留，不要删。
5. 拉到页面底部，点 **Save changes**。
6. 到 https://claude.ai/code/session_01X342si7KrpBYUue5DnKJU5 说一句：`backend-canary 已设为 main 必过检查`

---

## 4. 05.3-55：加 GitHub 密钥 VOYAGE_API_KEY（3 分钟）

我连 GitHub 的通道不允许访问 Actions 密钥（返回 403）。

1. 打开 https://dashboard.voyageai.com/organization/api-keys ，新建一个 API key 并复制。顺便确认账户里已经绑了付款方式。
2. 打开 https://github.com/EthanChenGuang/myRAG/settings/secrets/actions/new
3. **Name** 填 `VOYAGE_API_KEY`，**Secret** 粘贴刚才复制的 key，点 **Add secret**。
4. 到 https://claude.ai/code/session_01X342skyE39EcButDa6tNdZ 回复：`H-12 done;payment_method=yes`。如果 Voyage 没有绑卡，就把末尾的 `yes` 换成 `no`。

---

## 5. 08-29：在 AWS 部署检索服务（30–45 分钟，不急）

上限是每月 $1，预计不到 $0.05。我这里没有 AWS 登录，而且 AWS 的请求必须用你的密钥签名，所以只能在你电脑上做。完整步骤在 runbook：
https://github.com/EthanChenGuang/myRAG/blob/exec/08-29/rag-sidecar/deploy/retrieval-service.md

1. **准备**：装好 AWS CLI 2.43 或更高版本，以及 Docker。在仓库根目录先运行 `git fetch origin exec/08-29 && git checkout exec/08-29`，再运行 `aws sso login`（或 `aws configure`）。
2. **Build**：把 runbook 里 “Build” 那一段命令整段复制，粘到终端运行。
3. **Deploy**：把 “Deploy” 那一段整段复制运行。最后会打出 `FUNCTION_URL=...`，把它记下来。
4. **填变量**：打开 https://eu-west-1.console.aws.amazon.com/lambda/home?region=eu-west-1#/functions/myrag-retrieval/edit/environment-variables ，按 runbook 的 “Variables” 表填 4 个变量。两个 secret 各生成一个 32 位以上的随机值。用哪个 Supabase 项目，先问执行会话。
5. **预算提醒**：打开 https://us-east-1.console.aws.amazon.com/billing/home#/budgets/create ，建一个 Cost budget，金额 $1/月。设两条提醒：实际花费到 50% 提醒一次，预测到 100% 再提醒一次。
6. **回复**：到 https://claude.ai/code/session_01X342skeZsZATFzqNhMW8SY 回复 `done`，把 FUNCTION_URL 也贴进去。URL 不是密钥，可以贴。

---

## 6. 财务后面会用到的（等它们来问你再做）

- 11-21 入库：要你在 owner desk 会话里说“执行”。
- 11-16、11-18：要一个管理员测试账号用来登录。
