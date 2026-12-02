# Owner brief (verbatim, typed in the orchestrator session 2026-12-02): Python retrieval migration

请用 GSD 流程推进下面这件事，先用 /gsd-phase 建阶段，再按 plan → execute → review → verify 的顺序走。

# 目标
把 myRAG 检索 v2 的核心部分逐步迁到 Python，放进 rag-sidecar 作为一个可选的检索服务。
Next.js 继续负责租户解析、流式聊天、生成和引用。
这次迁移是为了学习、也为了离评估和 ML 生态更近，不是为了提升回答质量。
所以每一步都要证明"和 TS 版结果一致、延迟在预算内"，不追求分数更高。

# 已确认的事实（2026-12-02 只读调查，main @ 44b7fdcc）
- 所有检索都走 runRetrieval（src/lib/rag/pipeline.ts:883），由 dispatchRetrieval（:1070-1103）选择 v2 或 legacy。
  聊天、嵌入式聊天、语音、评测都在 Next.js 进程内调用它。
- 检索本身是 SQL 函数：hybrid_search_chunks、rag_bm25_search_chunks、hybrid_search_translations。
  TS 只负责拼参数（src/lib/rag/backend/pgvector.ts:189、:232、:339），第一个参数就是 p_tenant_key。
  Python 必须调用同一批函数，SQL 一行都不改。
- 租户隔离靠 TS 的类型标记 TenantScope，只能由 mintScope 生成（src/lib/rag/tenant/scope.ts:3、:38）。
  Python 端拿不到这个类型，需要 Next.js 签发短期签名令牌，参照 src/lib/rag/tenant/voice-token.ts。
- 现有的 "llamaindex" 查询改写其实是手写的原生实现，src/ 里没有任何文件 import llamaindex 包
  （src/lib/rag/query/transformer.ts:68 的 NATIVE_TRANSFORMER）。
  LangChain 只用了 ChatOpenAI 和 EnsembleRetriever。
  框架只替换"调 LLM 的那一步"，gate、保护词、预算和 trace 都是共享的自研代码（transformer.ts:56-58）。
- 评测直接在进程内 import Next 路由（eval/harness/run-eval.mts:735），
  并按 RagRunRequestSchema / RagTraceSchema 校验。
- 延迟预算（eval/config/latency-budgets.json）：检索前 p95 chat 2000 ms、语音 800 ms；
  embed 200、search 400、rerank 600、fuse 5、refusal 1（单位 ms，目前只报告不拦截）。
- 侧车目前没有部署：PROD（Vercel 项目 myrag）和 medical（rag-med）都没设 RAG_SIDECAR_URL / RAG_SIDECAR_SECRET；
  Railway 账号里没有项目；rag-sidecar/ 没有平台配置文件；
  .planning/audits/2026-12-01-uat-audit-appendix.md:61 里"选定侧车部署主机"仍是 human_needed。
- Vercel 函数在 dub1，PROD 的 Supabase 在 eu-west-1；medical 的 Supabase 区域未查。

# 架构决定（Fable 的建议，请据此规划）
- 框架：以纯 Python + Pydantic v2 为主。查询改写可以用 LlamaIndex 的基础组件（BaseRetriever、QueryBundle、node postprocessor）。
  不要让框架接管整条流水线：阶段调度、超时、degraded/skip 语义和 trace 保持项目自己的定义。
  以后真需要显式的阶段图，再考虑 LangGraph。
- 形态：在侧车加一个 POST /v1/retrieve，用新开关选择（名字由规划定，比如 RAG_RETRIEVAL_RUNTIME=ts|python），默认 ts。
  Python 失败或超时时，自动回退到 TS v2，并在 trace 里标记 degraded。
- 不迁移：租户解析、src/app/api/chat/route.ts、引用和输出守卫、回答规则、legacy 管线、入库 13 步、SQL 迁移、语音路径。
  语音的 800 ms 预算经不起多一跳，继续用 TS。
- 迁移完成后 TS v2 保留，两套实现并存。以后改检索逻辑要改两边，用评估保证两边一致。

# 阶段（每个阶段都必须先过评估一致性，才能进下一个）
1. 【不碰生产】在 eval/ 或侧车里写一个 Python 检索器：用固定测试租户调用 hybrid_search_chunks（只走向量一路），
   输出 RagTrace；再用 rag_eval.phase_compare 和 TS v2（所有子开关关闭）对比，目标是逐题差异为零。
2. 用 Pydantic 定义检索请求、结果和签名租户令牌的结构，生成对应的 Zod schema，在 CI 里检查两边一致；
   更新 scripts/ci/check-rag-boundary.mjs，让 Python 检索路径有明确的边界规则。
3. 用 Python 实现查询改写（condense / expand / decompose / translate / HyDE），套用同一个 QueryTransformer 接口，
   用 fixture 证明结果一致。
   规划时要决定：query_gate、保护词、术语表、语义缓存要不要一起迁。
4. 移植词法 / BM25（含 ts_rank_cd 回退梯子）、RRF、重排、拒答门槛；
   接上 /v1/retrieve 和新开关（默认关），只接聊天和嵌入式聊天。
   规划时要决定：上下文这一段（父块扩展、注入检查、按 token 预算组装）留在 TS 还是迁到 Python。我的建议是留在 TS。
5. 用真实流量测延迟，对照 latency-budgets.json，然后跑 rag_eval.ship_check，再决定要不要继续扩大范围。

# 必须遵守
- AGENTS.md 的所有规则：新环境变量要同步到五处配置；开关关闭时行为必须逐字等于现状；
  不能削弱租户隔离；不提交任何密钥；Python 端的结构化输出全部用 Pydantic v2。
- Python 端必须全程异步（asyncio + httpx 或同等方案）。查询改写组要并发执行，不能写成串行，否则会超出预算。
- 开关默认值不改。任何默认值翻转都要走 ship check，并由我签字。
- 模型分工按 .claude/rules/gsd-model-roles.md 执行。

# 需要我做决定、到时请停下来问我
- 侧车部署在哪个平台、哪个区域。我倾向爱尔兰附近，和 dub1、eu-west-1 放在一起。
  这一步在阶段 4 之前必须完成；阶段 1–3 不需要侧车上线。
- 任何会影响生产的动作：部署侧车、在 Vercel 设变量、打开新开关。

# 汇报节奏
阶段 1 完成后先停下来，给我看对比结果（逐题差异、各阶段延迟），我确认后再继续。
之后每个阶段结束时，用中文汇报：做了什么、评估结果、遇到的问题、下一步。

# Addendum (owner, verbatim, 2026-12-02)
「确保 sidebar 的位置要靠近 Vercel 和 Supabase，要最小的延迟。」 (sidebar = sidecar)
