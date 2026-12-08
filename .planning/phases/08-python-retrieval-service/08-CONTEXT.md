# Phase 8: Python Retrieval Service - Context

**Gathered:** 2026-12-02
**Status:** Ready for planning
**Mode:** owner brief. The owner's brief of 2026-12-02 is the spec; it is stored verbatim next to this file as `08-OWNER-BRIEF.md` (source: `handoff/briefs/python-retrieval-migration.md` on `ops/orchestrator-briefs`). Decisions marked **(owner)** come from the brief and are locked. Decisions marked **(planning)** fill a gap with the recommended option and can be revised at the named checkpoint.

<domain>
## Phase Boundary

Move the core of retrieval v2 to Python, step by step, inside `rag-sidecar` as an **optional** retrieval service (`POST /v1/retrieve`). Next.js keeps tenant resolution, streaming chat, generation and citations. The purpose is learning and being closer to the eval and ML ecosystem, **not** answer quality: every step proves "same results as TS v2, latency within budget" and does not chase higher scores.

Requirements: PYR-01..PYR-05 (one per stage).

Not migrated (owner): tenant resolution, `src/app/api/chat/route.ts`, citations and output guard, answer rules, the legacy pipeline, the 13 ingestion stages, SQL migrations, the voice path (the 800 ms voice budget cannot take one more hop; voice stays on TS).

Out of scope: any SQL change (the SQL functions are called as they are, not one line edited), any default flip, any new retrieval feature, external backends (Weaviate/Qdrant) in the Python runtime, LangGraph.
</domain>

<facts>
## Confirmed facts (owner's read-only survey, main @ 44b7fdcc; re-read by symbol at execution, never by line number)

- All retrieval goes through `runRetrieval` in `src/lib/rag/pipeline.ts`; `dispatchRetrieval` picks v2 or legacy. Chat, embedded chat, voice and eval call it inside the Next.js process.
- Retrieval itself is SQL: `hybrid_search_chunks`, `rag_bm25_search_chunks`, `hybrid_search_translations`. TS only builds arguments (`src/lib/rag/backend/pgvector.ts`); the first argument is `p_tenant_key`.
- Tenant isolation rests on the TS brand `TenantScope`, minted only by `mintScope` (`src/lib/rag/tenant/scope.ts`). Python cannot hold that type.
- The "llamaindex" query rewriting is a hand-written native implementation (`NATIVE_TRANSFORMER` in `src/lib/rag/query/transformer.ts`); no file under `src/` imports the `llamaindex` package. LangChain uses only `ChatOpenAI` and `EnsembleRetriever`. A framework replaces only the LLM call; gate, protected tokens, budgets and trace are shared project code.
- Eval imports the Next route in process (`eval/harness/run-eval.mts`) and validates `RagRunRequestSchema` / `RagTraceSchema`. The fixture database is PGlite in the harness process (`eval/harness/pglite-supabase.mts`), reached through the `RpcClient` seam (`src/lib/rag/backend/supabase-rpc`).
- Latency budgets (`eval/config/latency-budgets.json`, report-only): pre-retrieval p95 chat 2000 ms, voice 800 ms; embed 200, search 400, rerank 600, fuse 5, refusal 1 (ms).
- The sidecar is not deployed anywhere: PROD (Vercel project myrag) and medical (rag-med) have no `RAG_SIDECAR_URL` / `RAG_SIDECAR_SECRET`; no Railway project; `rag-sidecar/` has no platform config; "choose the sidecar host" is still human_needed in `.planning/audits/2026-12-01-uat-audit-appendix.md`.
- Vercel functions run in dub1; the PROD Supabase is eu-west-1; the medical Supabase region is not known.
- The sidecar already has FastAPI 0.165, httpx 0.28.1, Pydantic >= 2.14.4, a shared-secret middleware (`rag_sidecar/auth.py`), contracts under `rag_sidecar/contracts/` and exported JSON Schemas under `rag-sidecar/schemas/`.
</facts>

<decisions>
## Implementation Decisions

### Architecture (owner)
- **D-01 (owner): Framework.** Pure Python + Pydantic v2 is the base. Query rewriting may use LlamaIndex primitives (`BaseRetriever`, `QueryBundle`, node postprocessors). No framework owns the pipeline: stage scheduling, timeouts, degraded/skip semantics and the trace stay the project's own definitions. LangGraph is considered only later, if an explicit stage graph is really needed.
- **D-02 (owner): Shape.** `POST /v1/retrieve` in the sidecar behind a new switch, default `ts`. A Python failure or timeout falls back to TS v2 automatically and marks the trace `degraded`.
- **D-03 (planning): Switch name** `RAG_RETRIEVAL_RUNTIME=ts|python`, default `ts`; an invalid value falls back to `ts` with one `[RAG Config]` warning; `python` is effective only under `RAG_PIPELINE=v2` with `RAG_SIDECAR_URL` and `RAG_SIDECAR_SECRET` set and only for the chat and embed profiles (otherwise one warning and `ts`). It is query-side in `config/rag/settings-classification.json`. It is introduced in stage 4, not earlier.
- **D-04 (owner): Async only.** The Python side is asyncio end to end (httpx or equivalent). The rewrite transform group runs concurrently (`asyncio.gather`/TaskGroup with per-transform timeouts), never serially.
- **D-05 (owner): TS v2 stays.** After the migration both implementations exist; a retrieval change is made on both sides and eval keeps them equal. A standing parity run is part of the phase's deliverable (stage 4).
- **D-06 (owner): SQL unchanged.** Python calls the same SQL functions with the same arguments in the same order of calls. No migration in this phase.
- **D-07 (owner): Defaults unchanged.** No default value changes. Any flip goes through `rag_eval.ship_check` and the owner's signature.
- **D-08 (owner): Rules.** AGENTS.md applies in full: a new env variable is synchronised in the five config locations (`.env.local` via `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js`, Config UI, plus `scripts/rag/env-manifest.json`, the eval env pin and the settings classification where the repository requires them); with the switch off behaviour equals today's byte for byte; tenant isolation is not weakened; no secret is committed; every structured output on the Python side is Pydantic v2; Zod is generated from the Pydantic JSON Schema and CI checks both sides.
- **D-09 (owner): Model roles.** `.claude/rules/gsd-model-roles.md`: research and planning on Fable, execution, review and verification on Opus.

### Tenant isolation
- **D-10 (owner): Signed tenant token.** Python never receives a bare tenant key. Next.js mints a short-lived signed token from a `TenantScope`, modelled on `src/lib/rag/tenant/voice-token.ts` (payload base64url + HMAC, version, audience, `iat`/`exp`, clock-skew rule).
- **D-11 (planning): Token details.** Own audience (`rag-retrieve`), own secret `RAG_RETRIEVE_TOKEN_SECRET` (32+ characters; missing or short means the Python runtime is not effective), TTL 60 s by default, payload carries the scope key, user id, organization id and the caller's access keys as resolved by `scopeAccessFilter(scope)`; the request body can only narrow. Python verifies signature, version, audience and expiry before anything else and uses the token's tenant key as `p_tenant_key`. The token is never logged. Stage 1 runs before the token exists and is confined to the fixture tenant on the fixture database (D-13). Final field list is settled in stage 2 research.
- **D-12 (planning): Database credentials.** `/v1/retrieve` needs the service-role key on the sidecar to call the service-role-only RPCs (the ingest worker already takes `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`). Python reaches the functions over PostgREST (`POST /rest/v1/rpc/<fn>`) with httpx, the same wire the TS client uses, so argument building can be compared one to one. A direct Postgres connection (asyncpg) is not used unless stage 4 research shows PostgREST cannot meet the search budget; that would be an owner decision.

### Stage 1 (non-production; PYR-01)
- **D-13 (owner): No production contact.** Stage 1 touches no live Supabase project, no deployed service, no paid API and no key. If a live database seems needed, that becomes an owner checkpoint instead.
- **D-14 (planning): Where the code lives.** The retriever is a package inside `rag-sidecar` (`rag_sidecar/retrieval/`), importable without starting the server, so stages 2 to 4 grow the same code. Stage 1 adds no route to `main.py` and no env variable.
- **D-15 (planning): Fixture access.** The fixture database is PGlite inside the Node harness, so Python cannot open it. The harness exposes it for the comparison run through a loopback-only, eval-only PostgREST-shaped RPC shim (`POST /rest/v1/rpc/hybrid_search_chunks`, bound to 127.0.0.1 on an ephemeral port, under `eval/harness/`, same pattern as `fake-edge.mts`), and serves fixture query embeddings from the existing `fixture-embedder.mts` so Python embeds nothing itself. The research confirms or replaces this (alternatives: the harness spawns the Python retriever as a subprocess and answers its RPC calls over stdio; `pglite-socket`). No new npm or Python package without an owner package-approval checkpoint.
- **D-16 (planning): Comparison.** A run configuration for the Python arm (eval-only run option, not an app env switch) makes the harness take the retrieval result and `RagTrace` from the Python retriever for the same items; `rag_eval.phase_compare` with a new spec `eval/config/phase8-stage1-comparison.json` compares it with `eval/config/runs/v2-all-off.json` using the existing `equal_runs` check (target: zero per-item differences in retrieved ids, order, scores and outcome), in prechunked mode at least, and reports per-stage latency of both arms against the chat profile. Scores are compared exactly; if float formatting differs between the two wires, the plan must explain and fix the cause, not add a tolerance without the owner's approval.
- **D-17 (owner): Stop after stage 1.** Stage 1 ends with a blocking owner checkpoint: per-item differences and per-stage latency are reported and the owner confirms before stage 2.

### Stage 2 (contracts; PYR-02)
- **D-18:** Pydantic models `RetrieveRequest`, `RetrieveResult` and `RetrieveTenantToken` in `rag_sidecar/contracts/`, exported by `export_schemas.py`, Zod generated into the existing generated-contracts location, CI parity through the existing contract check. `scripts/ci/check-rag-boundary.mjs` gains explicit rules: only `@/lib/rag` may call `/v1/retrieve`; only one module mints the retrieve token; the Python package may reach the database only through its one RPC client module.

### Stage 3 (query rewriting; PYR-03) — open decisions are checkpoints
- **D-19 (owner):** Python implements condense, expand, decompose, translate and HyDE behind the same `QueryTransformer` contract and proves equality on fixtures (fake query LLM, as `eval/harness/fake-query-llm.mts`).
- **D-20 (decision checkpoint, before stage 3 execution):** whether `query_gate`, protected tokens, the terminology/translation glossary and the semantic cache move to Python too. Planning recommendation: gate and protected tokens are pure rules and must exist on the side that runs the transforms, so port them with shared rule data and a cross-language fixture test; glossary reads stay behind the existing service-role functions and are ported read-only only if translate needs them; the semantic cache stays in TS (it is tied to generation, `after()` and the stream). The owner decides.
- **D-21 (checkpoint):** adding `llama-index-core` (or any new package) to the sidecar needs the owner's package approval with the exact version, per the project's package-legitimacy rule. Without approval the rewrite step uses plain httpx calls and no framework.

### Stage 4 (retrieval core + service; PYR-04)
- **D-22 (owner, blocking before stage 4):** the owner chooses the sidecar host platform and region (owner leans Ireland, next to Vercel dub1 and Supabase eu-west-1). A read-only task first finds the medical project's Supabase region.
- **D-30 (owner, hard requirement, added 2026-12-02 via the orchestrator; verbatim: 「确保 sidebar 的位置要靠近 Vercel 和 Supabase，要最小的延迟。」, "sidebar" meaning the sidecar):** the sidecar host and region must minimise latency to Vercel (functions in dub1, Dublin) and to Supabase (PROD eu-west-1, Ireland; the medical project's region is read first). The owner checkpoint before stage 4 (D-22) presents only candidate platforms that offer an Ireland/Dublin or same-metro region and rejects candidates without one. Before the choice, a planned latency probe measures p50/p95 round trip sidecar to Vercel dub1 and sidecar to Supabase for each remaining candidate; the probe itself touches hosting accounts, so running it is part of the owner checkpoint (free options first, ask before paying).
- **D-23 (owner):** port lexical/BM25 with the `ts_rank_cd` fallback ladder, RRF, rerank and the refusal threshold; wire `/v1/retrieve` and the switch (default off) for chat and embedded chat only.
- **D-24 (decision checkpoint, before stage 4 execution):** context stage (parent expansion, injection check, token-budget assembly) stays in TS (owner's recommendation, the default) or moves to Python. The plans assume TS unless the owner says otherwise.
- **D-25:** every production-affecting action is a blocking owner checkpoint: deploying the sidecar, setting Vercel variables, turning the switch on.

### Stage 5 (live latency and ship check; PYR-05)
- **D-26 (owner):** measure with real traffic against `latency-budgets.json`, run `rag_eval.ship_check`, then the owner decides whether to widen the scope.

### Gating and reporting
- **D-27 (owner):** each stage must pass its parity evaluation before the next begins; later-stage plans depend on the earlier stage's gate plan.
- **D-28 (owner):** after stage 1, stop and show the comparison. After every later stage, report in Chinese: what was done, eval results, problems, next step.
- **D-29:** cost: stages 1 to 3 use fixtures and fakes only ($0). Stage 4 hosting and stage 5 live traffic have costs that the owner approves at their checkpoints (free options first, ask before paying).

### Decisions taken from research (2026-12-02; planning defaults, each open to the owner at the named checkpoint)
- **D-31 (planning; replaces the mechanics of D-15 and D-16, owner may overrule before stage 1 runs):** stage 1 is a **hybrid arm**. Python does the retrieval core: RPC argument building, the `hybrid_search_chunks` call, leg split, RRF and dedupe/cap. TS keeps embedding, tokenizing, the refusal stage and the context stage and writes the `RagTrace` fields only it can produce (`kept`, `used_documents`, `context`, `query_context`, `effective_config`, `config_hash`). Reason: a Python-only trace needs a port of about 2,500 lines of TS assembly, against the D-24 default. The arm is wired through one eval-only `RagDeps` seam in the v2 pipeline body that is absent (inert) by default, selected by a harness flag (`--python-retrieval`), never by an app env variable; a test proves the seam absent equals today (paired differences zero). No new shim file: `eval/harness/fake-edge.mts` already serves `POST /rest/v1/rpc/hybrid_search_chunks` on 127.0.0.1 and the sidecar already reaches it over httpx. The Python worker must never make the harness block its event loop.
- **D-32 (planning):** exact comparison. `equal_runs` does not compare candidate scores, so stage 1 adds to `rag_eval.phase_compare` a check that compares the retrieval candidates of two runs exactly (ids, order, scores), the harness flag in the `HarnessFlag` literal and an `allow_extra_stages` option on the stage-latency check. Latency on fixtures is reported; only the equality checks and the `against` rule gate stage 1.
- **D-33 (planning; settles D-12's inputs):** in every stage TS sends the query vector and the lexical tokens in the request. Python never embeds and never tokenizes (the tokenizer rests on ICU `Intl.Segmenter`; the fixture embedding wire is base64 float32). Shared JSON test vectors under `tests/fixtures/python-parity/` are run by both a pytest and a vitest runner, so the two implementations cannot drift silently.
- **D-34 (planning recommendation for the D-20 checkpoint; replaces the earlier recommendation in D-20):** `query_gate` and the protected-token scan stay in TS and their results are sent to Python (JS regex classes do not port cleanly); the glossary is read by TS and passed; the semantic cache stays in TS. `/v1/retrieve` is the retrieval core only; a separate `POST /v1/query/transform` for production is built only if the owner asks for it at the stage-4 decision checkpoint (it costs a second hop).
- **D-35 (planning recommendation; refines D-02, owner confirms at the D-24 checkpoint):** a Python failure or timeout is marked as a `python_runtime` stage record on the trace and is excluded from the result-status derivation, as `semantic_cache` and `scope_gate` are. Otherwise a correct strict "information not available" would turn into "knowledge base temporarily unavailable". A request whose effective configuration uses something Python does not implement is served by TS v2 and recorded as `runtime_unsupported`, never as an error.
- **D-36 (fact for the owner, stated in the stage-1 report and again before stage 5):** `rag_eval.ship_check` needs a `real` gate population and a strictly positive paired improvement, so for an equal runtime it will be run and recorded and is expected to report `not_real_population` or `target_not_improved`. The stage-5 decision rests on the parity and latency evidence.
- **D-37 (fact for the D-22 checkpoint):** under D-30 Fly.io (London), Koyeb (Frankfurt) and Railway (Amsterdam) do not qualify. Candidates to present: AWS eu-west-1 (App Runner, Fargate, Lambda), Azure Container Apps North Europe, a Python function on Vercel in dub1, Heroku Europe. Every region claim is re-checked on the vendor's own page at the checkpoint (research confidence is low).
- **D-38 (package rule):** stages 1 and 2 add no package. `llama-index-core`, `PyICU` and `regex` were flagged by the package audit; none is needed by the recommended design, and each needs the owner's approval with an exact version if chosen (D-21).

### Owner decision log (verbatim, dated; relayed by the orchestrator unless typed in the executor session)
- **2026-12-02, before stage 1:** 「同意阶段 1 按混合方式做」 confirms D-31 (hybrid arm).
- **2026-12-02, stage-1 stop (08-06 Task 3):** "approved". Stage 1 accepted; stage 2 may start. Typed in the executor session.
- **2026-12-02, 08-07:** 「令牌绑定整个请求体；修 gitignore」. Token option `body-hash`, no claim change; the `.gitignore` covers `eval/reports/**/harness/`.
- **2026-12-02, after the stage-2 report (08-12):** 「阶段 2 通过；确认令牌租户规则；阶段 3：TS 保留、纯 httpx」.
  - Stage 2 accepted.
  - The token claim-consistency rules of stage-2 review WR-02 are confirmed: the tenant key names its `uid`/`oid`, the access mode matches the set hash, UUIDs are lowercase.
  - 08-12 Task 1: `ts-computes` (D-34).
  - 08-12 Task 2: `plain-httpx`.
  - 08-12 Task 3: no package chosen, so it does not apply.
- **2026-12-03, 08-13 boundary conflict:** 「选 c：真实模型客户端推迟到阶段 4；同意删除那两处未提交的测试改动；继续 08-14」. Typed in the executor session.
  - `HttpQueryLlm` (the real query-LLM client) is deferred to stage 4, with the `/v1/query/transform` decision (D-34).
  - The boundary rule is unchanged.
  - The two uncommitted test edits are discarded.
- **2026-12-04, 08-17 Task 1 and 08-19 Tasks 1-3:** 「验收；approved: tools；context-in-ts、stage-record-only、retrieve-only」. Typed in the executor session.
  - Stage 3 accepted.
  - 08-17 go-ahead: the region read is done through the session's Supabase and Vercel tools (read-only, region strings only).
  - D-24: `context-in-ts` (parent expansion, injection check and token-budget assembly stay in TS).
  - D-35: `stage-record-only` (a Python failure or timeout is a `python_runtime` stage record excluded from the result-status derivation; TS decides the status).
  - D-34: `retrieve-only` (production gets `POST /v1/retrieve` only; no `/v1/query/transform`; `HttpQueryLlm` therefore not built in stage 4).
- **2026-12-04 to 2026-12-06, 08-18 (typed in the executor session):** 「探测：azure、aws、vercel」; 「现在开发阶段，尽量使用免费的方案」; 「同意。」; 「Azure跳过」; 「可不可以 Railway 测一次真实的延迟，在阿姆斯特丹的数据中心？」; 「选 lambda-eu-west-1」.
  - D-22: the sidecar host is AWS Lambda on demand with a Function URL in eu-west-1, chosen on the measurements in `08-HOST-PROBE.md`.
- **2026-12-06, model roles (typed in the executor session):** 「1」. This was the answer to "plan on Opus while Fable is rate-limited (until 2026-12-13 09:00Z), or wait". Phase 8 planning continues on Opus until Fable is available again; each plan detailed this way says so.
- **2026-12-06, 08-22b Task 3 (typed in the executor session):** 「1a；2 可以；3 接受」. This answers the three questions shown in this session: (1) a = `rerank-client-module`; (2) the sidecar may send query and candidate text to Cohere/Voyage; (3) the four accepted differences are accepted (no redirect following, usage entries over 64 or keys over 256 chars not carried, a non-finite score or usage fails the Python stage, a `resolveReranker` error declined before search). Decision: rerank-client-module (owner)
</decisions>

<canonical_refs>
- `08-OWNER-BRIEF.md` (verbatim brief)
- `src/lib/rag/pipeline.ts`, `src/lib/rag/v2/`, `src/lib/rag/backend/pgvector.ts`, `src/lib/rag/backend/supabase-rpc*`, `src/lib/rag/tenant/scope.ts`, `src/lib/rag/tenant/voice-token.ts`, `src/lib/rag/query/transformer.ts`
- `eval/harness/run-eval.mts`, `eval/harness/pglite-supabase.mts`, `eval/harness/fake-edge.mts`, `eval/harness/fixture-embedder.mts`, `eval/src/rag_eval/phase_compare.py`, `eval/config/phase6-comparison.json`, `eval/config/runs/v2-all-off.json`, `eval/config/latency-budgets.json`
- `rag-sidecar/src/rag_sidecar/` (`main.py`, `auth.py`, `contracts/`, `export_schemas.py`), `rag-sidecar/schemas/`, `src/lib/rag-eval/contracts.generated.ts`
- `scripts/ci/check-rag-boundary.mjs`, `AGENTS.md`, `.claude/rules/gsd-model-roles.md`
</canonical_refs>

<deferred>
- Voice on the Python runtime, external backends in Python, LangGraph, removing TS v2, any default flip.
</deferred>
