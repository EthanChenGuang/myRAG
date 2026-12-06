# Phase 8: Python Retrieval Service - Research

**Researched:** 2026-12-02
**Domain:** Cross-runtime parity (TypeScript retrieval v2 to Python/asyncio in `rag-sidecar`), eval harness, signed tenant tokens, PostgREST RPC
**Confidence:** HIGH for the code facts of stages 1 and 2 (read this session); MEDIUM for the stage 3 to 5 design; LOW for hosting prices (third-party summaries, re-check at the owner checkpoint)

Code is cited by symbol and file. Line numbers are given only where a discrete value is quoted, and they drift: re-read by symbol at execution.

## Summary

The repository already contains almost everything stage 1 needs. The eval harness's fake edge (`eval/harness/fake-edge.mts`) is a loopback HTTP server over the fixture PGlite database that already answers `POST /rest/v1/rpc/hybrid_search_chunks` in PostgREST shape and `POST /v1/embeddings` with the fixture embedder. The sidecar already has an httpx PostgREST RPC client that works against that edge (`rag_sidecar/ingest/ledger_client.py`), `RagTrace` already exists as a Pydantic model (`rag_sidecar/contracts/eval_run.py`), `rag_eval` already depends on `rag_sidecar` (editable path), and `eval/config/phase6-comparison.json` has the exact run pair shape needed (`v2-all-off` reference, a second run with `equal_runs`). No new npm or Python package is needed for stages 1 and 2.

Six findings change what the plans must say. (1) D-15's "new RPC shim" is not needed: the fake edge is that shim. (2) A `RagTrace` has required fields that only the TS context stage can fill (`kept`, `used_documents`, `context`, `query_context`, `effective_config`, `config_hash`), and `equal_runs` compares `kept` and the scored item result, so a Python-only trace would force a port of about 2,500 lines of context assembly that D-24 says stays in TS. The Python arm therefore runs through the same in-process route with only the retrieval core delegated to Python. (3) `equal_runs` does not compare candidate scores; D-16's "scores compared exactly" needs one small new check in `phase_compare`. (4) The lexical tokenizer uses `Intl.Segmenter` (ICU) and query embedding goes through provider SDKs with float32 decoding; both are far cheaper to keep in TS and pass to Python as arguments than to port. (5) `rag_eval.ship_check` cannot pass for a runtime that is equal by design (it requires a strictly positive improvement and a `real` gate population). (6) Marking the *result* `degraded` on a Python fallback would turn a correct strict refusal into the "knowledge base temporarily unavailable" message; the mark belongs on the trace's stage record only. A seventh point follows from D-30, added to CONTEXT.md during this research: the platforms the project already uses (Fly.io, Koyeb) and Railway have no Irish region, so the stage-4 host shortlist starts elsewhere (section F1).

**Primary recommendation:** Plan stage 1 as a thin Python core (`rag_sidecar/retrieval/`: RPC argument building, the RPC call, leg split, RRF, dedupe and cap, stage timing) driven by a loopback worker, wired into the existing eval route through one eval-only dependency seam in `runV2PipelineBody`, and compared with `v2-all-off` by `rag_eval.phase_compare` with `equal_runs`, a new exact-score check and the stage-latency check. TS keeps configuration resolution, embedding, tokenizing and the context stage in every stage; Python receives the effective configuration in the request and never reads retrieval switches itself.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

Copied verbatim from `08-CONTEXT.md` `<decisions>`. Decisions marked **(owner)** are locked. Decisions marked **(planning)** are listed again under Claude's Discretion.

#### Architecture (owner)
- **D-01 (owner): Framework.** Pure Python + Pydantic v2 is the base. Query rewriting may use LlamaIndex primitives (`BaseRetriever`, `QueryBundle`, node postprocessors). No framework owns the pipeline: stage scheduling, timeouts, degraded/skip semantics and the trace stay the project's own definitions. LangGraph is considered only later, if an explicit stage graph is really needed.
- **D-02 (owner): Shape.** `POST /v1/retrieve` in the sidecar behind a new switch, default `ts`. A Python failure or timeout falls back to TS v2 automatically and marks the trace `degraded`.
- **D-03 (planning): Switch name** `RAG_RETRIEVAL_RUNTIME=ts|python`, default `ts`; an invalid value falls back to `ts` with one `[RAG Config]` warning; `python` is effective only under `RAG_PIPELINE=v2` with `RAG_SIDECAR_URL` and `RAG_SIDECAR_SECRET` set and only for the chat and embed profiles (otherwise one warning and `ts`). It is query-side in `config/rag/settings-classification.json`. It is introduced in stage 4, not earlier.
- **D-04 (owner): Async only.** The Python side is asyncio end to end (httpx or equivalent). The rewrite transform group runs concurrently (`asyncio.gather`/TaskGroup with per-transform timeouts), never serially.
- **D-05 (owner): TS v2 stays.** After the migration both implementations exist; a retrieval change is made on both sides and eval keeps them equal. A standing parity run is part of the phase's deliverable (stage 4).
- **D-06 (owner): SQL unchanged.** Python calls the same SQL functions with the same arguments in the same order of calls. No migration in this phase.
- **D-07 (owner): Defaults unchanged.** No default value changes. Any flip goes through `rag_eval.ship_check` and the owner's signature.
- **D-08 (owner): Rules.** AGENTS.md applies in full: a new env variable is synchronised in the five config locations (`.env.local` via `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js`, Config UI, plus `scripts/rag/env-manifest.json`, the eval env pin and the settings classification where the repository requires them); with the switch off behaviour equals today's byte for byte; tenant isolation is not weakened; no secret is committed; every structured output on the Python side is Pydantic v2; Zod is generated from the Pydantic JSON Schema and CI checks both sides.
- **D-09 (owner): Model roles.** `.claude/rules/gsd-model-roles.md`: research and planning on Fable, execution, review and verification on Opus.

#### Tenant isolation
- **D-10 (owner): Signed tenant token.** Python never receives a bare tenant key. Next.js mints a short-lived signed token from a `TenantScope`, modelled on `src/lib/rag/tenant/voice-token.ts` (payload base64url + HMAC, version, audience, `iat`/`exp`, clock-skew rule).
- **D-11 (planning): Token details.** Own audience (`rag-retrieve`), own secret `RAG_RETRIEVE_TOKEN_SECRET` (32+ characters; missing or short means the Python runtime is not effective), TTL 60 s by default, payload carries the scope key, user id, organization id and the caller's access keys as resolved by `scopeAccessFilter(scope)`; the request body can only narrow. Python verifies signature, version, audience and expiry before anything else and uses the token's tenant key as `p_tenant_key`. The token is never logged. Stage 1 runs before the token exists and is confined to the fixture tenant on the fixture database (D-13). Final field list is settled in stage 2 research.
- **D-12 (planning): Database credentials.** `/v1/retrieve` needs the service-role key on the sidecar to call the service-role-only RPCs (the ingest worker already takes `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`). Python reaches the functions over PostgREST (`POST /rest/v1/rpc/<fn>`) with httpx, the same wire the TS client uses, so argument building can be compared one to one. A direct Postgres connection (asyncpg) is not used unless stage 4 research shows PostgREST cannot meet the search budget; that would be an owner decision.

#### Stage 1 (non-production; PYR-01)
- **D-13 (owner): No production contact.** Stage 1 touches no live Supabase project, no deployed service, no paid API and no key. If a live database seems needed, that becomes an owner checkpoint instead.
- **D-14 (planning): Where the code lives.** The retriever is a package inside `rag-sidecar` (`rag_sidecar/retrieval/`), importable without starting the server, so stages 2 to 4 grow the same code. Stage 1 adds no route to `main.py` and no env variable.
- **D-15 (planning): Fixture access.** The fixture database is PGlite inside the Node harness, so Python cannot open it. The harness exposes it for the comparison run through a loopback-only, eval-only PostgREST-shaped RPC shim (`POST /rest/v1/rpc/hybrid_search_chunks`, bound to 127.0.0.1 on an ephemeral port, under `eval/harness/`, same pattern as `fake-edge.mts`), and serves fixture query embeddings from the existing `fixture-embedder.mts` so Python embeds nothing itself. The research confirms or replaces this (alternatives: the harness spawns the Python retriever as a subprocess and answers its RPC calls over stdio; `pglite-socket`). No new npm or Python package without an owner package-approval checkpoint.
- **D-16 (planning): Comparison.** A run configuration for the Python arm (eval-only run option, not an app env switch) makes the harness take the retrieval result and `RagTrace` from the Python retriever for the same items; `rag_eval.phase_compare` with a new spec `eval/config/phase8-stage1-comparison.json` compares it with `eval/config/runs/v2-all-off.json` using the existing `equal_runs` check (target: zero per-item differences in retrieved ids, order, scores and outcome), in prechunked mode at least, and reports per-stage latency of both arms against the chat profile. Scores are compared exactly; if float formatting differs between the two wires, the plan must explain and fix the cause, not add a tolerance without the owner's approval.
- **D-17 (owner): Stop after stage 1.** Stage 1 ends with a blocking owner checkpoint: per-item differences and per-stage latency are reported and the owner confirms before stage 2.

#### Stage 2 (contracts; PYR-02)
- **D-18:** Pydantic models `RetrieveRequest`, `RetrieveResult` and `RetrieveTenantToken` in `rag_sidecar/contracts/`, exported by `export_schemas.py`, Zod generated into the existing generated-contracts location, CI parity through the existing contract check. `scripts/ci/check-rag-boundary.mjs` gains explicit rules: only `@/lib/rag` may call `/v1/retrieve`; only one module mints the retrieve token; the Python package may reach the database only through its one RPC client module.

#### Stage 3 (query rewriting; PYR-03) — open decisions are checkpoints
- **D-19 (owner):** Python implements condense, expand, decompose, translate and HyDE behind the same `QueryTransformer` contract and proves equality on fixtures (fake query LLM, as `eval/harness/fake-query-llm.mts`).
- **D-20 (decision checkpoint, before stage 3 execution):** whether `query_gate`, protected tokens, the terminology/translation glossary and the semantic cache move to Python too. Planning recommendation: gate and protected tokens are pure rules and must exist on the side that runs the transforms, so port them with shared rule data and a cross-language fixture test; glossary reads stay behind the existing service-role functions and are ported read-only only if translate needs them; the semantic cache stays in TS (it is tied to generation, `after()` and the stream). The owner decides.
- **D-21 (checkpoint):** adding `llama-index-core` (or any new package) to the sidecar needs the owner's package approval with the exact version, per the project's package-legitimacy rule. Without approval the rewrite step uses plain httpx calls and no framework.

#### Stage 4 (retrieval core + service; PYR-04)
- **D-22 (owner, blocking before stage 4):** the owner chooses the sidecar host platform and region (owner leans Ireland, next to Vercel dub1 and Supabase eu-west-1). A read-only task first finds the medical project's Supabase region.
- **D-30 (owner, hard requirement, added 2026-12-02 via the orchestrator; verbatim: 「确保 sidebar 的位置要靠近 Vercel 和 Supabase，要最小的延迟。」, "sidebar" meaning the sidecar):** the sidecar host and region must minimise latency to Vercel (functions in dub1, Dublin) and to Supabase (PROD eu-west-1, Ireland; the medical project's region is read first). The owner checkpoint before stage 4 (D-22) presents only candidate platforms that offer an Ireland/Dublin or same-metro region and rejects candidates without one. Before the choice, a planned latency probe measures p50/p95 round trip sidecar to Vercel dub1 and sidecar to Supabase for each remaining candidate; the probe itself touches hosting accounts, so running it is part of the owner checkpoint (free options first, ask before paying).
- **D-23 (owner):** port lexical/BM25 with the `ts_rank_cd` fallback ladder, RRF, rerank and the refusal threshold; wire `/v1/retrieve` and the switch (default off) for chat and embedded chat only.
- **D-24 (decision checkpoint, before stage 4 execution):** context stage (parent expansion, injection check, token-budget assembly) stays in TS (owner's recommendation, the default) or moves to Python. The plans assume TS unless the owner says otherwise.
- **D-25:** every production-affecting action is a blocking owner checkpoint: deploying the sidecar, setting Vercel variables, turning the switch on.

#### Stage 5 (live latency and ship check; PYR-05)
- **D-26 (owner):** measure with real traffic against `latency-budgets.json`, run `rag_eval.ship_check`, then the owner decides whether to widen the scope.

#### Gating and reporting
- **D-27 (owner):** each stage must pass its parity evaluation before the next begins; later-stage plans depend on the earlier stage's gate plan.
- **D-28 (owner):** after stage 1, stop and show the comparison. After every later stage, report in Chinese: what was done, eval results, problems, next step.
- **D-29:** cost: stages 1 to 3 use fixtures and fakes only ($0). Stage 4 hosting and stage 5 live traffic have costs that the owner approves at their checkpoints (free options first, ask before paying).

### Claude's Discretion

CONTEXT.md has no section of this name. The decisions marked **(planning)** are the areas the research may confirm or replace: D-03, D-11, D-12, D-14, D-15, D-16, and the planning recommendation inside D-20. This research confirms D-03, D-12 and D-14, replaces the mechanism of D-15 (the fake edge already is the shim), refines D-16 (hybrid arm, one new check, a harness flag) and D-11 (field list below), and gives a different recommendation for D-20 (gate and protected tokens stay in TS and are passed to Python).

### Deferred Ideas (OUT OF SCOPE)

- Voice on the Python runtime, external backends in Python, LangGraph, removing TS v2, any default flip.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description (REQUIREMENTS.md) | Research Support |
|----|-------------------------------|------------------|
| PYR-01 | Non-production Python retriever (async, Pydantic v2) calls `hybrid_search_chunks` dense-only for the fixture tenant, emits a `RagTrace` that validates, `phase_compare` against TS v2 all-off shows zero per-item differences with per-stage latency; no live project, key or paid call | Sections A1 to A6: exact TS path, the fake edge as the RPC wire, the eval seam, the comparison spec, number parity rules, commands |
| PYR-02 | Retrieve request, result and signed tenant token as Pydantic v2 models with generated Zod and a CI parity check; token minted only by Next.js from a `TenantScope`; boundary rules for the Python path | Section B: token wire format, field list, `gen:schemas` flow, `RULES` shape, the Python boundary test that must change, env sync list |
| PYR-03 | Python condense, expand, decompose, translate, HyDE behind the same `QueryTransformer` contract, concurrent on asyncio, same query plans on fixtures; LlamaIndex only for the rewrite step | Section C: contract, prompts and fake LLM as shared data, regex pitfalls, D-20 options, `llama-index-core` weight |
| PYR-04 | Lexical and BM25 legs with the `ts_rank_cd` ladder, RRF, rerank, refusal; `/v1/retrieve` behind `RAG_RETRIEVAL_RUNTIME`, chat and embed only; fallback to TS v2 with the trace marked degraded; defaults unchanged | Section D: per-feature SQL-side or TS-side table, capability declaration, hand-off point, fallback marking, latency of the extra hop |
| PYR-05 | Live per-stage latency against `latency-budgets.json`, `ship_check` run, owner decision | Section E: `rag_retrieval_log.stage_latency`, what to add, why `ship_check` cannot pass for an equal runtime |
</phase_requirements>

## Findings That Correct or Refine CONTEXT.md

These are the points a planner would otherwise get wrong. Each is backed by code read this session.

| # | Finding | Evidence | Consequence |
|---|---------|----------|-------------|
| F-1 | The loopback PostgREST-shaped shim of D-15 already exists: the fake edge serves `/rest/v1/rpc/<fn>` for `hybrid_search_chunks` and `/v1/embeddings` | `[VERIFIED: eval/harness/fake-edge.mts:75]` `const GENERIC_RPC_NAME = /^(?:rag_[a-z0-9_]+|match_chunks_by_profile|hybrid_search_chunks|hybrid_search_translations)$/;` and `[VERIFIED: eval/harness/fake-edge.mts:988-993]` `server.listen(0, '127.0.0.1', ...)`, `url: \`http://127.0.0.1:${port}\`` | No new shim file. Python posts to `session.edge.url`. The edge records every call in `edge.calls`, which a test can use to prove D-06 (same calls, same order) |
| F-2 | A Python process already talks to that edge over httpx in the ingest eval mode | `LedgerClient._rpc` posts to `f"{self._base_url}/rest/v1/rpc/{fn}"` (`rag-sidecar/src/rag_sidecar/ingest/ledger_client.py`); spawned by `spawnSidecarModule` in `eval/harness/sidecar-worker.mts` | The wire and the spawn pattern are proven; reuse `supabase_headers` and `assert_supabase_api_url` (it accepts `http` only for `localhost` and `127.0.0.1`) |
| F-3 | `RagTrace` needs fields only the TS context stage and eval route produce | `RagTrace` in `rag-sidecar/src/rag_sidecar/contracts/eval_run.py`: `kept`, `used_documents`, `context`, `query_context`, `effective_config`, `config_hash` have no default | A Python-only trace means porting assembly (about 2,500 TS lines: `context/assemble.ts` 718, `v2/stages/context.ts` 832, budget, merge, tiktoken counting, `legacyAnalyze`). Recommended instead: hybrid arm (section A4) |
| F-4 | `equal_runs` compares the scored `ItemResult`, `kept` (rank, chunk id, document id, kept_by), `refused`, `refusal_reason`, `refusal` and `answer`. It does not compare candidate scores | `_item_signature` in `eval/src/rag_eval/phase_compare.py` | D-16's exact-score target needs a new check kind (section A3) |
| F-5 | `ship_check` passes only on a strict improvement on a `real` population | `[VERIFIED: eval/src/rag_eval/ship_check.py:115]` `if baseline.gate_population != REAL or candidate.gate_population != REAL:`; `improved = low > 0 if noise.metrics[target] == "higher" else high < 0`; `eval/config/gate-population.json` has `"mode": "legacy"` | For an equal runtime every paired difference is 0, so the result is `not_real_population` today and `target_not_improved` on a real set. PYR-05 can run and record it; it cannot pass. Tell the owner before stage 5 |
| F-6 | A skipped stage record makes the result `degraded`, and `degraded` with no documents is reported to users as a knowledge-base outage | `deriveStatus` in `src/lib/rag/pipeline.ts` (`record.status === 'skipped'` gives `'degraded'`); AGENTS.md section 14 | The Python-fallback mark must not enter the status derivation, or a correct strict "information not available" becomes "knowledge base temporarily unavailable". Exclude it the way `statusRecords` in `src/lib/rag/v2/result.ts` excludes `semantic_cache` and `scope_gate` |
| F-7 | The query-side lexical tokenizer depends on ICU word segmentation | `[VERIFIED: src/lib/rag/lexical/tokenize.ts:13]` `const zhSegmenter = new Intl.Segmenter('zh', { granularity: 'word' });`; local Node reports ICU 78.3 | Python has no built-in equivalent. PyICU 2.17 ships as source only and binds to the image's libicu, whose version differs from Node's. Keep tokenizing in TS and send `lexical_tokens` per variant in the request |
| F-8 | The legacy query embedder uses the OpenAI SDK default wire format, which the fake edge serves as base64 float32 | `embedText` in `src/lib/rag/embeddings/openai.ts` passes no `encoding_format`; `[VERIFIED: eval/harness/fake-edge.mts:625]` `embedding: encodingFormat === 'base64' ? Buffer.from(new Float32Array(vec).buffer).toString('base64') : vec` | A Python embed call with `encoding_format: float` would get different (float64) numbers. Send the query vector from TS in the request, in every stage |
| F-9 | An existing sidecar test forbids `/rest/v1/rpc/` outside the ledger client | `[VERIFIED: rag-sidecar/tests/test_ingest_boundary.py:35-36]` `if RPC_PATH in text and rel != LEDGER_RPC_CLIENT:` | The new RPC client fails this test until the test's allow-list names the retrieval client. That is also where the "one RPC client module" rule for Python belongs |
| F-10 | The eval env pin excludes `RAG_VOICE_TOKEN_` but would pin a `RAG_RETRIEVE_TOKEN_*` name | `[VERIFIED: eval/harness/eval-env.mts:9]` `const EXCLUDED_PREFIXES = ['RAG_EVAL_', 'RAG_SIDECAR_', 'RAG_VOICE_TOKEN_'];` | Stage 4 adds `RAG_RETRIEVE_TOKEN_` to that list with the pin test |
| F-11 | A new switch that is not added to `readRagEnvInput` is silently off | `readRagEnvInput` in `src/lib/rag/deps.ts`; STATE.md records this exact failure for the twelve 06.2 switches | Stage 4 plan lists `deps.ts` and `RagEnvInput` in `files_modified` |
| F-13 | Under D-30 the platforms this project already uses or has an account on do not qualify: Fly.io's nearest region is London, Koyeb's is Frankfurt, Railway's is Amsterdam | section F1 (search summaries of the vendors' region pages; LOW to MEDIUM confidence) | The stage-4 host checkpoint starts from platforms with an Irish region (AWS eu-west-1, Azure North Europe, a Python function on Vercel in dub1, Heroku Europe); none of them has existing tooling in this repository |
| F-12 | `pglite-socket` is not a dependency | `package.json` lists only `"@electric-sql/pglite": "0.5.17"` and `"@electric-sql/pglite-pgvector": "0.0.18"`; `package-lock.json` has no other `@electric-sql` entry | Alternative (c) of the brief would be a new package; not needed |

## Architectural Responsibility Map

The tiers here are processes. "Next.js server" is `src/lib/rag` inside the app (or inside the harness for eval).

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Tenant resolution, access scope, token minting | Next.js server | — | `TenantScope` is a TS brand; D-10 |
| Effective configuration (params, floors, scan args, timeouts, capability check) | Next.js server | — | One config loader (`loadRagConfig`, 1,654 lines). Python gets values, not switches |
| Query embedding | Next.js server | — | F-8; profile registry, MRL, provider assertions stay single-sourced |
| Lexical tokenizing of each variant | Next.js server | — | F-7 |
| query_gate, protected-token scan, terminology, semantic cache | Next.js server | — | Pure rules with JS regex semantics; cache tied to `after()` and the stream |
| Rewrite LLM calls (condense, expand, decompose, translate, HyDE) and their post-checks | Python sidecar (stage 3) | Next.js server (TS implementation stays) | D-19 |
| RPC argument building, RPC calls, leg split, BM25 ladder | Python sidecar | Next.js server (TS implementation stays) | D-06, D-23 |
| RRF, dedupe and cap | Python sidecar | Next.js server | D-23 |
| Hosted rerank (Cohere, Voyage), refusal gate and floors | Python sidecar (stage 4) | Next.js server | D-23 |
| Local BM25 rerank | Next.js server | — | Needs the tokenizer; declared unsupported by Python |
| Context stage (parents, injection check, assembly, compression), citations, generation | Next.js server | — | D-24 default |
| Search, statistics, filters, tenant and access predicates | Database (Supabase SQL functions) | — | D-06, unchanged |
| Trace assembly, status derivation, retrieval log, Langfuse | Next.js server | — | One trace vocabulary; Python returns stage records |

## Standard Stack

### Core (already in the repository; no install in stages 1 and 2)

| Library | Version | Purpose | Provenance |
|---------|---------|---------|------------|
| Python | `>=3.12,<3.13` | Sidecar runtime | `[VERIFIED: rag-sidecar/pyproject.toml:5]` `requires-python = ">=3.12,<3.13"` |
| httpx | 0.28.1 | Async HTTP to PostgREST and, later, rerank and LLM hosts | `[VERIFIED: rag-sidecar/pyproject.toml:9]` `"httpx==0.28.1",` |
| pydantic | >=2.14.4 | Every structured input and output | `[VERIFIED: rag-sidecar/pyproject.toml:10]` `"pydantic>=2.14.4",` |
| fastapi / uvicorn | 0.165.0 / 0.54.0 | The eval worker app (stage 1) and `/v1/retrieve` (stage 4) | `[VERIFIED: rag-sidecar/pyproject.toml:7-8]` `"fastapi==0.165.0",` `"uvicorn==0.54.0",` |
| pytest | 9.2.0 | Python tests; async tests use `asyncio.run(...)` inside sync tests (pattern in `rag-sidecar/tests/test_auth.py`) | `[VERIFIED: rag-sidecar/pyproject.toml:35]` `"pytest==9.2.0",` |
| Python stdlib | — | `asyncio.timeout`, `hmac`, `hashlib`, `base64`, `decimal`, `time.perf_counter`, `json` | — |
| uv | 0.11.32 | Lockfile and runs; CI pins the same version | local `uv --version`; `.github/workflows/pr-smoke.yml` |
| @electric-sql/pglite | 0.5.17 | Fixture database (unchanged) | `package.json` |

`httpx.MockTransport` (built in) stubs the RPC wire in unit tests; no test plugin is added.

### Supporting (only with an owner package approval; none is required by this research's recommended design)

| Library | Version | Purpose | When |
|---------|---------|---------|------|
| `regex` [WARNING: flagged as suspicious — verify before using.] | 2026.11.19 (the version already locked in `eval/uv.lock`; the registry's newest, 2026.11.30, is after the sidecar's `exclude-newer = "2026-11-25T00:00:00Z"`) | `\p{L}`, `\p{Script=Han}` in Python | Only if the owner chooses to port query_gate or protected tokens to Python (D-20 option B) `[ASSUMED]` |
| `llama-index-core` [WARNING: flagged as suspicious — verify before using.] | 0.14.26 (uploaded 2026-11-13, `requires_python >=3.11,<4.0`, 29 direct dependencies) | `QueryBundle`, `BaseRetriever`, node postprocessor types | Only if the owner approves under D-21; not recommended (section C) `[ASSUMED]` |
| `PyICU` [WARNING: flagged as suspicious — verify before using.] | 2.17 (source distribution only) | ICU word segmentation | Only if the owner chooses to port the tokenizer; not recommended (F-7) `[ASSUMED]` |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| PostgREST over httpx (D-12) | asyncpg direct connection | One hop less per call, but a second wire to keep equal, a database password on the new host, and connection pooling; D-12 keeps it out unless stage 4 measurements demand it |
| Loopback HTTP worker (uvicorn) | stdio JSON lines | stdio needs no port but has framing and back-pressure risks with 75 hits of content per reply; HTTP is the transport stage 4 uses anyway |
| Fake edge | `@electric-sql/pglite-socket` | New npm package, owner approval, and a second wire (Postgres protocol) that production will not use |

**Installation:** none for stages 1 and 2. The executor prepares the checkout with the commands CI uses: `npm ci --ignore-scripts`, `uv sync --directory rag-sidecar --locked`, `uv sync --directory eval --locked --all-extras`, `python3 scripts/ci/fill-tiktoken-cache.py`.

## Package Legitimacy Audit

Seam run this session: `gsd-tools query package-legitimacy check --ecosystem pypi llama-index-core PyICU regex`. Versions read from the PyPI JSON API.

| Package | Registry | Latest / upload | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----------------|-----------|-------------|---------|-------------|
| llama-index-core | PyPI | 0.14.26 / 2026-11-13 | unknown to the seam | llamaindex.ai | [SUS] (too-new, unknown-downloads) | Not recommended. If the owner wants it: `checkpoint:human-verify` plus the D-21 approval with the exact version |
| PyICU | PyPI | 2.17 / 2026-10-23, sdist only | unknown to the seam | gitlab.pyicu.org/main/pyicu | [SUS] (unknown-downloads) | Not recommended (F-7) |
| regex | PyPI | 2026.11.30 / 2026-11-30 | unknown to the seam | github.com/mrabarnett/mrab-regex | [SUS] (too-new, unknown-downloads) | Only under D-20 option B; pin 2026.11.19 as `eval` already does |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** llama-index-core, PyICU, regex. The seam's "too-new" reads the date of the newest release, and it had no download data for PyPI; the verdict still stands as the gate. The planner inserts `checkpoint:human-verify` before any install of these.

*No package is installed by the recommended plans for stages 1 and 2. The three names above come from CONTEXT.md, training knowledge and the registry, so they are `[ASSUMED]` and gated.*

## Architecture Patterns

### System Architecture Diagram

Stage 1 (eval only, nothing deployed):

```
rag_eval.phase_compare (Python, eval/)
   │ spawns `npx tsx eval/harness/run-smoke.mts --run-config ... --no-gate [--python-retrieval]`
   ▼
Node harness process ───────────────────────────────────────────────────────────────┐
  prepareInProcessEval: PGlite fixture DB ── fake edge (127.0.0.1:<port>)            │
        │                                     ├─ POST /rest/v1/rpc/hybrid_search_chunks
        │                                     └─ POST /v1/embeddings (fixture embedder)
  eval route POST /api/internal/rag/run (in process)                                 │
    runRetrieval → dispatchRetrieval → runV2PipelineBody                             │
      refs, analyze, translate(disabled), terminology(disabled), attribute_resolve(disabled)
      embed  (TS, via edge /v1/embeddings)                                           │
      ┌─ arm v2-all-off:  runSearchStages (TS) ──► edge RPC                          │
      └─ arm python:      deps.retrievalCore(request) ─► HTTP 127.0.0.1 ─► Python worker
                                                          run_core: build args ─► edge RPC
                                                          split legs, RRF, dedupe/cap
                                                          ◄─ hits + stage records
      runRankStages (TS: rerank disabled, refusal floor, diversify disabled)         │
      runContextStages (TS) → buildV2Result → RagTrace (Zod-validated)               │
  traces.jsonl, report.json ◄────────────────────────────────────────────────────────┘
   ▼
phase_compare checks: equal_runs, equal_retrieval (new), latency_budget → comparison.json / .md
```

Stage 4 (production shape, recommended):

```
chat / embed route → runRetrieval → runV2PipelineBody
   query stages (TS; rewrite LLM calls optionally via POST /v1/query/transform)
   embed (TS) → tokens per variant (TS) → capability check (TS)
      ├─ supported and runtime=python → mint retrieve token → POST {RAG_SIDECAR_URL}/v1/retrieve
      │        Python: verify secret header, verify token, RPC legs, BM25 ladder, RRF, dedupe,
      │        hosted rerank, refusal → RetrieveResult
      │        on error / timeout / invalid result → record python_runtime skipped → TS path
      └─ otherwise → runSearchStages + runRankStages (TS)
   runContextStages (TS) → result, trace, retrieval log
```

### Recommended Project Structure

```
rag-sidecar/src/rag_sidecar/retrieval/
├── __init__.py
├── models.py        # stage 1: internal Pydantic models (request, hit, fused hit, stage record, result)
├── rpc_client.py    # the only module that names /rest/v1/rpc/; stage 1 refuses non-loopback URLs
├── args.py          # build_hybrid_args: the mirror of buildRpcArgs
├── fusion.py        # rrf, lists_from_legs, dedupe_and_cap
├── stages.py        # run_stage: asyncio.timeout, status vocabulary, perf_counter timing
├── core.py          # run_core: search → fuse → dedupe
├── jsnum.py         # JS-compatible number formatting helpers (to_fixed)
└── eval_app.py      # eval-only ASGI app for the loopback worker (not imported by main.py)
rag-sidecar/tests/
├── test_retrieval_args.py       # golden argument bodies shared with a TS test
├── test_retrieval_fusion.py     # shared vectors with tests/rag (same JSON fixture)
├── test_retrieval_core.py       # httpx.MockTransport
└── test_retrieval_boundary.py   # the Python boundary rules (stage 2)
tests/fixtures/python-parity/    # JSON vectors read by both vitest and pytest
eval/harness/python-retrieval.mts          # spawn the worker, health wait, the delegate, call counter
eval/config/phase8-stage1-comparison.json  # schema-2 spec
eval/reports/phase-08/stage-1/             # comparison.json, comparison.md (committed evidence)
```

### Pattern 1: TS resolves, Python executes

**What:** The request to Python carries the effective values: `RetrievalParams`, filters, scan arguments, floors, timeouts, per-variant vector and tokens. Python has no `loadRagConfig`.
**When to use:** Every stage. It removes the largest drift source (a second configuration loader) and makes "same arguments" checkable by comparing request bodies.
**Example:** `effectiveRetrievalParams(profile, config, overrides)` in `src/lib/rag/v2/retrieval-params.ts` already yields the object; the committed defaults are `[VERIFIED: eval/config/retrieval-params.json:2-14]` `"candidate_pool_size": 75`, `"final_top_k": 8`, `"leg_weights": {"dense": 1.0, "exact_id": 1.0, "lexical": 1.0}`, `"rerank_input_cap": 75`, `"rrf_k": 60`.

### Pattern 2: One dependency seam, inert by default

**What:** An optional member on `RagDeps` (for example `retrievalCore?: RetrievalCoreDelegate`), absent in `defaults`, set only by the harness through `setRagDepsForTests`. `runV2PipelineBody` calls it instead of `runSearchStages` when it is present and the profile is `eval`.
**When to use:** Stage 1. Stage 4 turns the same call site into the production hand-off (profile chat or embed, switch effective, capability supported).
**Precedent:** `queryLlm`, `embedder`, `fetch` on `RagDeps` (`src/lib/rag/deps.ts`); `setEvalScoreCalibration` in `src/lib/rag/refusal/floor.ts` ("Eval harness only"); `searchDelegate` in `runSearchStages`.

### Pattern 3: Shared test vectors, two runners

**What:** A JSON file of inputs and expected outputs, read by a vitest test that runs the TS function and a pytest test that runs the Python function.
**When to use:** `buildRpcArgs`/`build_hybrid_args`, `rrf`, `dedupeAndCap`, token mint and verify, later post-checks and the BM25 ladder decisions.
**Precedent:** `rag-sidecar/src/rag_sidecar/contracts/samples.py` writes `tests/fixtures/contracts/samples.json`, validated on both sides (STATE.md 01-21).

### Pattern 4: Stage records travel, the collector stays in TS

**What:** Python returns `[{name, status, reason?, started_ms, ended_ms, candidates_in, candidates_out, counts, detail?}]` with offsets from its own start. The TS seam records them on the request's `TraceCollector` (mapped onto its clock) and adds the detail codes and span attributes TS already computes (`versions_ignored`, `backend: 'pgvector'`).
**Why:** `stage_latency_ms`, `stage_status`, `stage_counts`, `deriveStatus`, the retrieval log and Langfuse all read the one collector. The vocabulary is `[VERIFIED: src/lib/rag/types.ts:59]` `export type StageRunStatus = 'ok' | 'skipped' | 'disabled' | 'degraded' | 'error' | 'timeout' | 'aborted';`.

### Anti-Patterns to Avoid

- **A Python configuration loader that reads `RAG_*` switches:** two loaders drift. Pass effective values.
- **Parsing and re-serialising values Python does not own:** `document_created_at` is a string on the wire; a `datetime` field would reformat it. Keep `str`. Keep `metadata` as an untouched dict.
- **A tolerance on score equality:** D-16 forbids it without the owner. Every difference so far has a nameable cause (section A1, number parity).
- **`spawnSync` for the worker or any blocking wait in the harness:** the fake edge runs on the harness event loop; a blocked loop cannot answer Python's RPC call and the run deadlocks.
- **A bare `asyncio.TaskGroup` for the transform group:** it cancels the siblings when one task fails. TS uses `Promise.allSettled` (`runQueryLayer`); use `asyncio.gather(..., return_exceptions=True)` with a timeout inside each task.
- **Falling back silently in the eval arm:** a Python arm that quietly ran TS shows zero differences and proves nothing. In stage 1 the delegate has no fallback: any failure fails the request.

## A. Stage 1 (PYR-01) in executable detail

### A1. The TS v2 path with every sub-switch off

Entry: `runRetrieval` → `dispatchRetrieval` → `runV2Pipeline` → `runV2PipelineBody` (`src/lib/rag/v2/pipeline.ts`). The run config is `eval/config/runs/v2-all-off.json` (`"env": {"RAG_PIPELINE": "v2"}`, `"overrides": null`) on top of the pinned eval env.

Stage records in order for the eval profile (access off, no explicit filters). Disabled stages come from `[VERIFIED: src/lib/rag/config.ts:1240-1253]` `if (v2.reranker === 'none') disabled.add('rerank');` `if (!v2.compression) disabled.add('compress');` `if (!v2.parentChild) disabled.add('expand_parents');` `if (!v2.lexicalTranslation) disabled.add('translate');` `if (v2.resultDiversity === 'off') disabled.add('diversify');` `if (!v2.terminology) disabled.add('terminology');` `if (v2.attributeFilter === 'off') disabled.add('attribute_resolve');`.

| # | Stage | Status all-off | Owner in the Python arm | Notes |
|---|-------|----------------|-------------------------|-------|
| 1 | `refs` | optional | TS | `runRefsStage` |
| 2 | `analyze` | ok | TS | `legacyAnalyze`; feeds `query_context` |
| 3 | `translate` | disabled | TS | |
| 4 | `terminology` | disabled | TS | |
| 5 | `attribute_resolve` | disabled | TS | recorded by `runStage({...enabled: false})` |
| 6 | `embed` | ok | TS | `embedVariantTexts` → `embedQuery` → `deps.embedder` (OpenAI SDK against the edge) |
| 7 | `search` | ok | **Python** | counts `{dense, lexical}`, `candidatesOut = dense + lexical`, attributes `backendAttributes(selection)` |
| 8 | `fuse` | ok | **Python** | `candidatesOut` |
| 9 | `dedupe` | ok | **Python** | counts `candidates_in, deduped, rerank_input, capped_from` |
| 10 | `rerank` | disabled | TS | `candidatesIn` |
| 11 | `refusal` | ok | TS (stage 4 moves it) | similarity floor |
| 12 | `diversify` | disabled | TS | |
| 13 | `expand_parents` | disabled | TS | |
| 14 | `assemble` | ok | TS | |
| 15 | `compress` | disabled | TS | |

`exact_id_lookup`, `table_lookup`, `identifier_resolve`, `source_recheck`, `scope_gate` and `injection_check` do not run with the pinned defaults; the stage-1 seam must refuse (throw) if the effective request needs any of them, so the comparison never measures a mixed path by accident.

**The dense search call.** `runSearchStages` builds one request per variant with `variantSearchRequest` (`src/lib/rag/v2/port.ts`) and calls `backend.search`, which is `createPgvectorBackend(...).search` → `buildRpcArgs` → `client.rpc('hybrid_search_chunks', args)` (`src/lib/rag/backend/pgvector.ts`). All-off there is one variant (`kind: 'original'`), `lexicalTokens: []`, `denseLimit = lexicalLimit = params.candidate_pool_size`, filters `{ currentOnly: true, ...explicit }`.

The argument object, in this key order (the conditional spreads add keys only when set):

```
p_tenant_key            scopeKey(scope)                      's:default' | 'u:<uuid>' | 'o:<uuid>'
p_profile_id            embedding.profile?.id ?? LEGACY_PROFILE.id
p_query_embedding       number[] (JSON array)
p_lexical_tokens        []                                   all-off
p_dense_limit           vector non-empty ? denseLimit : 0    75
p_lexical_limit         lexicalLimit                         75
p_date_from, p_date_to  filters.dateRange?.from/to ?? null
p_sources, p_document_ids, p_doc_types, p_languages          null when empty or absent
p_iterative_scan        scan.iterativeScan                   'off'
p_exact_scan_cutoff     scan.exactScanCutoff                 0
p_lexical_languages     null
p_supplier, p_amount_min, p_amount_max, p_currency           filters.invoice?.x ?? null
p_chunking_override     req.chunkingProfileOverride ?? null
+ p_include_undated: true        only when filters.dateRange?.includeUndated === true
+ p_scopes (+ p_scopes_include_untagged: true)   only for a non-empty scopes filter
+ p_effective_on                 only when set
+ p_version_scope, p_identifiers_norm            only when set
+ p_access_keys, p_access_all                    only when access mode is not off
```

Provenance: `buildRpcArgs`, `scopeArgs`, `versionAndIdentifierArgs` read in full; `[VERIFIED: src/lib/rag/tenant/scope.ts:89-91]` `if (scope.kind === 'single') return 's:default';` `if (scope.kind === 'org') return \`o:${scope.organizationId}\`;` `return \`u:${scope.userId}\`;`; `[VERIFIED: src/lib/rag/embeddings/active-profile.ts:49]` `id: 'openai-3-small-1536',`; `[VERIFIED: src/lib/rag/tenant/access-filter.ts:28-31]` `if (filter.mode === 'off') return {};` `if (filter.mode === 'admin_all') return { p_access_keys: ['all'], p_access_all: true };` `return { p_access_keys: [...filter.keys], p_access_all: false };`. The SQL signature the names must match: `[VERIFIED: supabase/migrations/0936_identifier_document_filter.sql:76-103]` `p_tenant_key text, p_profile_id text, p_query_embedding public.vector, p_lexical_tokens text[], p_dense_limit integer, p_lexical_limit integer, ... p_access_keys text[] DEFAULT NULL, p_access_all boolean DEFAULT false`, returning `similarity double precision, lexical_score real, ... document_created_at timestamptz`.

The scan arguments are not simply the configured ones: `denseScanArgs` raises the exact-scan cutoff to at least 1000 and may ask for `relaxed_order` for a `keys` access filter, using the pgvector version from the TS startup verdict. TS sends the resolved pair; Python does not recompute it.

The fake edge rejects argument names the function does not have and resolves overloads from the names sent (`chooseOverload`), so a wrong or missing key fails loudly with a PostgREST-shaped error.

**Row mapping.** `mapRow` and `splitLegs` (`pgvector.ts`): `leg === 'dense'` or `'lexical'`; `chunk_id` and `document_id` to strings; `parent_id` null when falsy; `metadata ?? {}`; `section_path ?? []`; `document_filename ?? ''`; `document_metadata ?? {}`; `document_content_preview ?? ''`; `dup_cluster_id`, `is_current`, `document_version` only when typed as expected; `denseMode` from `dense_mode`.

**RRF.** `[VERIFIED: src/lib/rag/fusion/rrf.ts:24-53]` `export function rrf(lists: RankedList[], k = 60): FusedHit[]`, lists sorted by id `(a.id < b.id ? -1 : a.id > b.id ? 1 : 0)`, lists with `list.weight <= 0 || list.hits.length === 0` skipped, `existing.score += list.weight / (k + hit.rank);`, first hit object kept, result sorted `if (b.score !== a.score) return b.score - a.score;` then `a.hit.chunkId < b.hit.chunkId ? -1 : ...`. List ids are `dense:<variantIndex>` and `lexical:<variantIndex>` with weights `leg_weights.dense * denseFactor` and `leg_weights.lexical` (`listsFromLegs`). With one dense list the score is `1.0 / (60 + rank)` and the order is the SQL rank order.

**Dedupe and cap.** `dedupeAndCap(fused, { byParent: config.v2.parentChild, cap: params.rerank_input_cap })` (`src/lib/rag/fusion/dedupe.ts`): drops repeated chunk ids, and repeated parents only when `byParent`; `capped_from` is the length before the slice.

**Refusal with `RAG_RERANKER=none`.** `runRankStages` → `applyRefusal` (`src/lib/rag/v2/stages/rank.ts`): `decideRefusal` returns `not_applied` (`switch_off` or `reranker_disabled`), then with the default `RAG_REFUSAL_FLOOR=similarity` the floors come from `evalFloorCalibration(profile, ...) ?? embedding.profile?.scoreCalibration ?? LEGACY_PROFILE.scoreCalibration` through `floorsFromCalibration`. In eval the calibration is installed by the harness (`setEvalScoreCalibration(loadFixtureScoreCalibration(mode, { goldenSha256 }))`) from `eval/config/fixture-score-calibration.json` (prechunked) or `.ingest.json`: `[VERIFIED: eval/config/fixture-score-calibration.json:12-14]` `"score_calibration": { "context_threshold": 0.16227339146238678 }`. The image floor falls back to the legacy value because the fixture entry has none (`inUnitOpen` check). The rule: `[VERIFIED: src/lib/rag/refusal/floor.ts:66-72]` `if (bestText === null || sim > bestText) bestText = sim;` `if (candidate.hasImage && sim > floors.image) imageRescue = true;` `const textPass = bestText !== null && bestText > floors.text;` (strictly greater). `RAG_EVAL_RETRIEVAL_MIN_SIMILARITY` is a different thing: it overrides the legacy search threshold in `src/lib/rag/legacy/enhanced-retrieval.ts` and matters only for the `legacy_rule` floor; the all-off v2 path does not read it. When the decision is `refuse`, survivors are empty, `kept` is empty, and for the eval profile the trace's candidates are the pre-refusal hits (`preRefusalCandidates` in `runV2PipelineBody`).

**Context and result.** `runContextStages` takes `fusedHits.slice(0, final_top_k)`, builds candidates with `fusedToCandidate`, selects within `RAG_CONTEXT_TOKEN_BUDGET` (tiktoken counts), merges adjacent chunks, renders, and `buildV2Result` adds `retrievalConfigHash`. The eval route turns the result into the trace. None of this moves in stage 1.

**Number parity: where Python could differ from TS, and the rule for each.**

| Place | TS behaviour | Risk | Rule |
|-------|--------------|------|------|
| `similarity` from the wire | JSON number parsed to a double; SQL type `double precision` | none: `JSON.parse` and Python `json.loads` both round correctly, so the same text gives the same double | Never round, never go through `float32`, never use `Decimal` for it |
| `lexical_score` | SQL `real`, printed in float4 shortest form, parsed to a double | same as above | same |
| Query vector | float32 values decoded from base64 by the OpenAI SDK, sent as a JSON array | a Python embed call with `encoding_format: float` yields other numbers (F-8) | TS sends the vector in the request. Python forwards the list as it parsed it |
| Vector JSON text | JS prints `1e-7`, Python prints `1e-07`; both parse to the same double | text differs, values do not; the edge re-formats with `value.join(',')`, real PostgREST parses the number | Compare parsed values in tests, not request text |
| `-0.0` | `JSON.stringify(-0)` gives `0` | Python prints `-0.0` | No effect on cosine distance; do not special-case |
| RRF score | `weight / (k + rank)`, summed in list-id order | summation order changes the last bit when a chunk is in several lists | Sort lists by id first, add in that order, plain `float` division |
| RRF tie-break | score, then `chunkId` by UTF-16 code unit | Python compares code points; identical for UUID strings | Sort with key `(-score, chunk_id)`; both sorts are stable |
| `match_reason` | `` `fused: ${row.score.toFixed(4)}` `` in `fusedToCandidate` | `toFixed` rounds an exact tie up; Python's `format(x, '.4f')` rounds half to even. `0.03125` (two lists at rank 4) gives `0.0313` in JS and `0.0312` in Python | In stage 1 TS builds the candidates, so Python formats nothing. Where Python must format (stage 4 and later), use `Decimal(x).quantize(Decimal('0.0001'), rounding=ROUND_HALF_UP)`; `Decimal(float)` is exact |
| Integer-valued floats | JS prints `1`, Pydantic prints `1.0` | equal as numbers on both sides | none |
| Timestamps | opaque strings (`2026-...Z` from the edge, `+00:00` from PostgREST) | re-formatting changes the string | Keep `str` |
| Sorting hits inside a leg | TS trusts the SQL row order; `rankedIds` sorts by `rank` only for the port | — | Keep row order; do not re-sort |
| Stage latency | `deps.now` is `[VERIFIED: src/lib/rag/deps.ts:217]` `now: () => Date.now(),`, so TS latencies are whole milliseconds | Python `perf_counter` gives fractions | Report as measured; never compare latencies for equality |

### A2. The eval harness

- **Fixture database.** `prepareInProcessEval` (`eval/harness/run-eval.mts`) calls `createFixtureDatabase({ deploymentMode, corpusDir, fixtureMode, ... })` (`pglite-supabase.mts`). `prechunked` loads the committed chunks; `ingest` ingests the corpus through the unified pipeline and hands over its own edge. The scope allowed for requests is `user:${FIXTURE_USER_ID}`; in multi-tenant mode the harness sets `options.user_id = inProcess.fixtureUserId`, in single-tenant mode every fixture database is `s:default`. Items routed to the isolated tenants (table_split, q62, dominant language, compare) switch the edge to another PGlite database with `edge.useDatabase(db)`; the edge URL does not change, so a Python worker that only knows the URL follows automatically.
- **Process env.** `applyFixtureProcessEnv` deletes every `RAG_*` and `NEXT_PUBLIC_RAG_*` variable, applies `eval/config/rag-eval-env.json` (derived from `scripts/init-env.js` by `eval/harness/eval-env.mts`), then the fake-edge endpoints (`NEXT_PUBLIC_SUPABASE_URL: edgeUrl`, `OPENAI_BASE_URL: \`${edgeUrl}/v1\``), then the run config env. Consequence: a `RAG_EVAL_*` process variable set by `phase_compare` `switches` is deleted before the route is imported. Carry the arm selection as a harness flag, not as an env variable.
- **Route.** `const route = await import('../../src/app/api/internal/rag/run/route.ts')`; requests are `new NextRequest('http://localhost/api/internal/rag/run', { headers: { 'x-rag-eval-secret': secret }, body })` validated by `RagRunRequestSchema`; the trace is checked with `RagTraceSchema.safeParse` before it is returned. A retrieval result with status `error` answers HTTP 500, which fails the run.
- **Contracts.** `RagRunRequest` and `RagTrace` are Pydantic models in `rag-sidecar/src/rag_sidecar/contracts/eval_run.py` (`extra="forbid"`, frozen). Python can instantiate `RagTrace` directly; `rag_eval.traces.load_traces` validates every line of `traces.jsonl` with it.
- **Stage latency.** The route writes `stage_latency_ms: { ...collector.toStageLatency(), ...answerCheckLatency }`; `toStageLatency` keeps the last record per stage name. `rag_eval.report.compute_latency` turns the traces into nearest-rank p50 and p95 per stage plus `retrieval_total` (every stage outside `NON_RETRIEVAL_STAGES`), written to `report.json` under `latency`.
- **Run configurations.** `eval/config/runs/*.json` hold `name`, `env` (checked against `RUN_CONFIG_ENV_ALLOWLIST` in `run-config.mts`) and `overrides`. `phase_compare.materialise_run_config` copies only `name`, `env`, `overrides`, `chunking_profiles` and `generator_model` from the base file, and `RunManifest.run_config` is `extra="forbid"`; a new run-config key would need changes in three places. A harness flag needs two (the `parseArgs` options of `run-smoke.mts`, which is `strict: true`, and the `HarnessFlag` literal in `phase_compare.py`).
- **Answers.** In-process smoke runs answer injection items with the stub generator; `answer` is part of the `equal_runs` signature. In the hybrid arm the answer is generated by TS from the same context, so it is equal when the context is.

### A3. `rag_eval.phase_compare`

- **Specs.** Schema 1 is `ComparisonSpec` (the Phase 4 rule set). Schema 2 is `SwitchComparisonSpec`: `schema_version: 2`, `phase` (`^\d{2}(\.\d+)*$`, so `"08"`), `noise`, `baselines` per fixture mode, `runs` (`SwitchRun`: `name`, `fixture_mode`, `base`, `env`, `switches`, `harness_flags`, `cache_pairs`, `checks`), `commands`, `verdicts`, `summary`. `switches` must match `^(NEXT_PUBLIC_)?RAG_[A-Z0-9_]+$` and must not look like a credential (`SECRET_PART`).
- **Checks.** Built in: `paired_all_zero`, `retrieval_unchanged`, `no_slice_drop`, `citation_validity`, `gate`, `negative_control`, `report_only` (must be the only check of its run). Spec objects: `equal_runs {reference}`, `slice_hold`, `refusals_unchanged`, `absolute_zero`, `below_limit`, `category_noise`, `latency_budget {profile, budgets, against, tolerance_ms=5.0, tolerance_ratio=0.5}`, `cache_latency`, `near_miss_zero`. Any other string is a command from `commands`, run with the run's switches as env; exit 0 passes.
- **`equal_runs`.** First `EQUAL_DATA_FIELDS` of the two reports must match (`golden_sha256`, `corpus_sha256`, embedder identity, `deployment_mode`, `tier`, `golden_filter`), then per item `_item_signature`: `ItemResult.model_dump()` (refused, spans hit at 5 and 10, first hit rank, rerank status, lexical hit, `context_k`, nDCG at context k, group count, and the optional per-category fields), `kept` as `(rank, chunk_id, document_id, kept_by)`, `refused`, `refusal_reason`, `refusal` (decision, basis, reason, `top_score`, `threshold`, `cell_key`), `answer`. It reports the first differing item and the count.
- **`latency_budget`.** Fails when `retrieval_total` is missing, when a stage p95 exceeds its budget in the profile, and with `against`, when a stage exists in only one of the two runs or its p95 exceeds `reference p95 × (1 + tolerance_ratio) + tolerance_ms`.
- **How a run is produced.** `default_runner` → `_spawn_harness`: `npx tsx eval/harness/run-smoke.mts --run-config <out>/inputs/run-config.json --fixture-mode <mode> --no-gate --out <dir> <harness_flags>` with `cwd` the repository root; `process_env` is the run's `switches` on top of `os.environ`. It then reads `report.json`, `traces.jsonl` and `run.json`. Exit codes of the CLI: 0 pass, 10 fail, 3 harness error, 2 usage.
- **Expressing the Python arm.** Recommended: a boolean harness flag `--python-retrieval`. Changes: `run-smoke.mts` option → `RunEvalOptions` → `prepareInProcessEval` starts the worker and installs the delegate; `HarnessFlag = Literal["--citations", "--groundedness", "--python-retrieval"]`. The flag is recorded in `comparison.json` (`SwitchRunResult.harness_flags`).
- **New check `equal_retrieval {reference}`** (name is the planner's): per item, compare the candidate tuples `(rank, chunk_id, document_id, similarity, fused_score, final_score, match_reason, legs, language, rerank_score)`, `context`, `used_documents`, `retrieval_config_hash`, `retrieval_strategy`, `query_language`, `stage_status` and `stage_counts` without the stages named in an `ignore_stages` list. Exact equality, no tolerance. This is what makes D-16's "ids, order, scores and outcome" literal.
- **`latency_budget` extension.** Add `allow_extra_stages: list[str] = []` so the Python arm may carry a `python_runtime` stage (the hop) without tripping the "measured in only one run" rule; the stage still counts in `retrieval_total`.
- **Closest analog:** `eval/config/phase6-comparison.json`: run `v2-all-off` (`base: eval/config/runs/v2-all-off.json`, checks `["report_only"]`) followed by `query-layer-off` with `{"kind": "equal_runs", "reference": "v2-all-off"}`. `eval/config/phase44-comparison.json` is the analog for a lexical arm (stage 4).
- **Tests:** `eval/tests/test_phase_compare.py` (fake runners), `eval/tests/test_latency_report.py`, `eval/tests/test_report_runner.py`; harness side `tests/eval-harness.test.ts`, `tests/eval-env-pin.test.ts`, `tests/fixture-edge.test.mts`.

Spec skeleton (values that are new are marked):

```json
{
  "schema_version": 2,
  "phase": "08",
  "noise": "eval/config/noise.json",
  "baselines": {
    "prechunked": "eval/baselines/fixture-baseline.json",
    "ingest": "eval/baselines/fixture-ingest-baseline.json"
  },
  "runs": [
    { "name": "v2-all-off", "fixture_mode": "prechunked", "base": "eval/config/runs/v2-all-off.json",
      "checks": [ { "kind": "latency_budget", "profile": "chat" } ] },
    { "name": "python-dense", "fixture_mode": "prechunked", "base": "eval/config/runs/v2-all-off.json",
      "harness_flags": ["--python-retrieval"],
      "checks": [
        { "kind": "equal_runs", "reference": "v2-all-off" },
        { "kind": "equal_retrieval", "reference": "v2-all-off", "ignore_stages": ["python_runtime"] },
        { "kind": "latency_budget", "profile": "chat", "against": "v2-all-off", "allow_extra_stages": ["python_runtime"] }
      ] }
  ]
}
```

`"--python-retrieval"`, `equal_retrieval`, `ignore_stages`, `allow_extra_stages` and the stage name `python_runtime` do not exist yet `[ASSUMED]` names; the rest is the existing schema. Giving the reference run a budget-only `latency_budget` check (instead of `report_only`) puts its p95 per stage into `comparison.md`; p50 and n for both arms are in each run's `harness/<run>/report.json`. Add the same pair for `ingest` if the owner wants both modes (D-16 says prechunked at least). A budget failure on fixtures is possible and is not a parity failure: fixture latency is PGlite on one thread; decide in the plan whether the budget-only check on fixtures is report-only (the budgets file itself is report-only by AGENTS.md).

### A4. How Python reaches the fixture database, and how the arm is wired

| Option | Exists today | Verdict |
|--------|--------------|---------|
| (a) Loopback PostgREST-shaped RPC over the fixture PGlite | Yes: the fake edge itself (F-1). `tests/helpers/pglite-rest-client.ts` is an in-process `RpcClient` for unit tests, not a network wire | **Use it.** Same wire as production (PostgREST over HTTP), no new file for the shim |
| (b) Harness spawns Python and answers its RPC calls | Spawn pattern exists (`spawnSidecarModule` in `eval/harness/sidecar-worker.mts`, async `spawn`, own env, `uv run --project rag-sidecar python -m <module>`); answering RPC over stdio does not exist and is not needed | Use the spawn, not the stdio RPC: Python calls the edge directly |
| (c) `@electric-sql/pglite-socket` | No (F-12) | Rejected: new package, different wire |
| (d) Others in the repo | `ingest-app-server.mts` exposes Next route handlers over loopback HTTP (the direction app ← Python) | Useful precedent if the worker ever needs to call back; not needed in stage 1 |

**Recommended wiring.**

1. `eval/harness/python-retrieval.mts` starts one long-lived worker per harness session: `uv run --project rag-sidecar python -m uvicorn rag_sidecar.retrieval.eval_app:app --host 127.0.0.1 --port <free port>`, with a random per-run secret for `SharedSecretMiddleware`, waits for `/health`, and kills the process tree on `close()`. The child env is built explicitly (as `buildChildEnv` does) and contains the edge URL and the fixture service key placeholder; nothing else.
2. It returns a delegate with the shape of the seam and a counter of worker calls. `prepareInProcessEval` installs it with `setRagDepsForTests({ retrievalCore })` and restores the previous value in `close()`.
3. `runV2PipelineBody` gains the call site described in Pattern 2. The TS side of the seam (a small module under `src/lib/rag/v2/`) checks the stage-1 capability set, builds the request from values the pipeline already has (tenant key, profile id, variant vectors, filters, params, scan args, stage timeouts), calls the delegate, validates the reply, records the stage records and returns a `SearchStagesOutput`.
4. The worker's RPC client refuses any base URL whose host is not `127.0.0.1` or `localhost` until the token exists (stage 2). This enforces D-13 mechanically: stage-1 code cannot reach a live project even if misconfigured.
5. After the item loop the harness asserts `worker calls == items sent` and writes the counts next to the traces; a mismatch is a non-zero exit.

The tenant key crosses the loopback as a plain field in stage 1 only. D-11 allows this ("Stage 1 runs before the token exists and is confined to the fixture tenant on the fixture database"). `eval/harness/` is allow-listed by the boundary checker ("the evaluation harness drives retrieval backends directly").

**Fixture query embedding.** `embedText` in `eval/harness/fixture-embedder.mts` is an n-gram hash embedder: NFKC, `toLowerCase`, `\p{Script=Han}` token regex, stop-word splitting, weighted features summed in `Map` insertion order, SHA-256 bucket and sign, L2 normalisation. A faithful Python copy needs Unicode script tables (`re` has none), the same lower-casing edge cases and the same summation order, plus its own source hash next to `embedderSourceSha256()`, which the manifests pin. Cost: about 100 lines and a cross-language vector test, for a function production never uses. Do not reimplement. The TS `embed` stage already produced the vector through the edge; the seam passes it on.

**What "emits a RagTrace" means under this design.** The Python arm's `traces.jsonl` holds one `RagTrace` per item whose retrieval core came from Python; it validates against the Zod schema in the route and against the Pydantic model in `rag_eval`. The TS-owned fields are filled by TS, as they will be in production (D-24). If the owner reads PYR-01 as "the Python process alone writes the whole trace", stage 1 grows by the context-stage port; see Open Question 1.

### A5. Python tooling facts

- **Sidecar project.** Python `>=3.12,<3.13`; `[tool.uv] exclude-newer = "2026-11-25T00:00:00Z"` with per-package overrides; extras `chunking`, `preflight`, `hidden-text`, `docling`, `ray`, `hhem`, `bge-m3`, `cache`, `langid`; build backend `uv_build`. The default Docker target (`runtime`) is the slim image.
- **Tests.** `rag-sidecar/tests/` (113 files, flat, `test_*.py`, `conftest.py`); CI job `python` runs `uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q` and `uv run --directory eval pytest -q` after `python3 scripts/ci/fill-tiktoken-cache.py`.
- **`rag_eval` and `rag_sidecar`.** `eval/pyproject.toml` depends on `rag-sidecar` through `[tool.uv.sources] rag-sidecar = { path = "../rag-sidecar", editable = true }`. `rag_eval` can import `rag_sidecar.retrieval` directly. `scripts/ci/check-workflows.py` requires every CI job that runs eval pytest or the harness to sync eval with `--locked --all-extras`.
- **Contracts.** Models live in `rag_sidecar/contracts/*.py`, are imported into `rag_sidecar/contracts/__init__.py`, listed in `rag_sidecar/export_schemas.py`, and written to `rag-sidecar/schemas/<Model>.schema.json`; samples come from `contracts/samples.py` into `tests/fixtures/contracts/samples.json`. `npm run gen:schemas` is `uv run --project rag-sidecar python -m rag_sidecar.export_schemas && node scripts/gen-zod.mjs`, which writes `src/lib/rag-eval/contracts.generated.ts`. CI job `schema-parity` runs it and then `git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts src/lib/rag/lang/texts.generated.ts tests/fixtures/contracts/samples.json`; `node --test scripts/tests/gen-zod.node-test.mjs` tests the generator.
- **Conventions in contracts:** `ConfigDict(extra="forbid", frozen=True)`; optional fields that must not appear when unset use `exclude_if=_omit_none` with `json_schema_extra=omit_none_schema`, so old traces and baselines keep their shape.

### A6. Verification commands for stage 1

| What | Command | Failure signal |
|------|---------|----------------|
| Python unit tests of the package | `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_args.py tests/test_retrieval_fusion.py tests/test_retrieval_core.py` | non-zero exit, failing test names |
| Whole sidecar suite still green (the boundary test, F-9) | `uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q` | `test_real_tree_passes_ingest_boundary_scan` fails if the allow-list was not updated |
| TS side of the shared vectors and the seam | `npx vitest run tests/rag/v2/<seam and parity tests>.test.ts` | non-zero exit |
| Seam is inert by default | `npm run test-rag -- --out eval/out/smoke --gates-report-only false_refusal_rate && jq -e '.paired.all_zero == true' eval/out/smoke/gate.json` (the CI step) | `jq` exits 1 when any paired difference is non-zero |
| `phase_compare` changes | `uv run --directory eval pytest -q tests/test_phase_compare.py tests/test_latency_report.py` | non-zero exit |
| The comparison | `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase8-stage1-comparison.json --out eval/reports/phase-08/stage-1` | exit 10 with the failing check and `first differing item <id>: <fields>` in `comparison.md`; exit 3 when the harness or the worker failed |
| Trace schema | covered twice inside the comparison: the route's `RagTraceSchema.safeParse` (HTTP 500 → harness exit) and `load_traces` (`HarnessError`) | exit 3 |
| No new contract drift | `npm run gen:schemas && git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts tests/fixtures/contracts/samples.json` | non-empty diff |
| Boundary and types | `node scripts/ci/check-rag-boundary.mjs`; `npx next typegen && npx tsc --noEmit -p tsconfig.json` | violations listed; type errors |
| Same calls, same order (D-06) | a harness test that runs one item on each arm and compares the `/rest/v1/rpc/...` entries of `edge.calls` and the parsed argument bodies | assertion diff |

## B. Stage 2 (PYR-02)

**Token wire format to mirror.** From `src/lib/rag/tenant/voice-token.ts`: `[VERIFIED: voice-token.ts:5-9]` `export const VOICE_TOKEN_AUDIENCE = 'voice-rag';` `export const MIN_VOICE_SECRET_LENGTH = 32;` `const CLOCK_SKEW_SECONDS = 30;` `const MAX_TOKEN_LENGTH = 4096;` `const DEFAULT_TTL_SECONDS = 3600;`. Mint: `[VERIFIED: voice-token.ts:79-80]` `const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');` `return { ok: true, token: \`${payloadB64}.${hmac(input.secret, payloadB64)}\`, payload };` with `[VERIFIED: voice-token.ts:55]` `return crypto.createHmac('sha256', secret).update(payloadB64, 'utf8').digest('base64url');`.

So: token = `base64url(JSON payload, no padding)` + `.` + `base64url(HMAC-SHA256(key = secret as UTF-8, message = the payloadB64 ASCII text), no padding)`. Verification never re-serialises JSON: it recomputes the HMAC over the received first part, compares in constant time, then decodes. Order of checks in TS: secret usable (else 503 `secret_not_configured`), string and length, exactly two non-empty parts, signature (`bad_signature`), JSON object with typed claims (`malformed`), `v === 1` (`bad_version`), audience (`bad_audience`), `exp <= now` (`expired`), `iat > now + 30` (`issued_in_future`).

Python equivalent: `expected = base64.urlsafe_b64encode(hmac.new(secret.encode(), part0.encode('ascii'), hashlib.sha256).digest()).rstrip(b'=')`, `hmac.compare_digest(part1.encode(), expected)`, then `base64.urlsafe_b64decode(part0 + '=' * (-len(part0) % 4))`. Compare signature text, never decoded bytes (Node's decoder is lenient; text comparison is not).

**Recommended claims for `RetrieveTenantToken`** (D-11 settled here; `[ASSUMED]` until the owner or planner confirms):

| Claim | Meaning |
|-------|---------|
| `v: 1`, `aud: 'rag-retrieve'`, `iat`, `exp` (TTL 60 s), `jti` (random, never logged in full) | as the voice token, own audience |
| `tk` | `scopeKey(scope)`; the only source of `p_tenant_key` |
| `uid`, `oid` | scope user and organization (nullable) |
| `pf` | profile, `chat` or `embed`; Python rejects anything else |
| `am`, `ak`, `ash` | access mode `off`, `admin_all` or `keys`; the keys and the set hash from `scopeAccessFilter(scope)`; the only source of `p_access_keys` and `p_access_all` |
| `qh` | SHA-256 of the request's query text, so a captured token cannot be reused for another query |

Carry the token in the request body, not a header: with many access keys it exceeds the voice token's 4,096-character cap and header limits. Give it its own maximum length. The shared-secret header stays as the transport check: `[VERIFIED: rag-sidecar/src/rag_sidecar/auth.py:9-10]` `PROBE_PATHS = frozenset({"/health", "/ready"})` `SECRET_HEADER = b"x-sidecar-secret"`; the middleware answers 503 when the secret is not configured and 401 on mismatch, and `SidecarSettings` treats a secret under 32 characters as unset.

How the voice token is used today: `/api/internal/voice-rag` requires `MYRAG_INTERNAL_API_KEY` and resolves the scope with `resolveVoiceScope({ headers, signal })` from the `x-rag-scope-token` header on every turn. The retrieve path mirrors the two layers (shared secret plus signed scope).

**"The request body can only narrow."** Filters (dates, sources, document ids, doc types, languages, scopes) narrow in SQL. Tenant key, access keys and profile come from the token only; a Pydantic model with `extra="forbid"` rejects a body that names them.

**Boundary checker.** `scripts/ci/check-rag-boundary.mjs` exports `RULES`, an array of `{ id, description, appliesTo(rel) => boolean, find(text, rel) => [{ index, message }] }` (optional `enforcedOnAllowlisted(rel)`), scanned over `SCAN_ROOTS = ['src', 'scripts', 'voice-agent/src', 'tests', 'eval/harness']` with JS and TS extensions only; `ALLOWLIST` exempts `tests/`, `scripts/tests/`, `eval/harness/`. Its test `scripts/tests/check-rag-boundary.node-test.mjs` builds temporary trees (`makeRoot`, `rulesFor`) and asserts rule ids. The `mint-scope` rule is the model for a single-minter rule (import-clause matching plus a `require` regex). Concrete rules to specify:

| Rule id (proposed) | Applies to | Finds |
|--------------------|-----------|-------|
| `retrieve-endpoint` | every scanned file except the one client module under `src/lib/rag/` | the literal `/v1/retrieve` |
| `retrieve-token-mint` | files outside `src/lib/rag/tenant/` | an import or require of the minting function |
| `retrieve-token-secret` | files outside the token module, `src/lib/env.ts` and the config scripts | the name `RAG_RETRIEVE_TOKEN_SECRET` |
| `python-retrieval-rpc` | `rag-sidecar/src/rag_sidecar/**/*.py` except the two RPC clients (needs a dedicated root and extension for this rule only; adding `.py` to `SCAN_EXTENSIONS` globally would run every JS rule over Python) | `/rest/v1/` |

Each rule needs a positive and a negative fixture test in the node test. The Python side gets the same rules as a pytest (`test_retrieval_boundary.py`, modelled on `test_ingest_boundary.py`), and `test_ingest_boundary.py`'s `LEDGER_RPC_CLIENT` check becomes an allow-list of two files (F-9).

**Five-place env sync (applies in stage 4 when the variables appear; listed here so stage 2 can fix the names).** For `RAG_RETRIEVAL_RUNTIME` (enum, query-side) and `RAG_RETRIEVE_TOKEN_SECRET` (secret):

| Place | Checker |
|-------|---------|
| `scripts/init-env.js` (under a `# RAG: <group>` banner) | `node scripts/check-config.mjs` |
| `src/lib/env.ts` | same |
| `scripts/config-server.js` (three template sites for a managed variable) | same |
| Config UI (`scripts/config-ui/`, generated section loader `rag-panels/rag-pipeline.js`) | same; UI work also triggers the frontend design pipeline of `.claude/CLAUDE.md` |
| `scripts/rag/env-manifest.json` (entry with `status`, `ragAffecting`, `group`, `label`, `type`, `options`, `requires`, `default`, `help`) | same |
| `src/lib/rag/config-gate/rag-affecting.generated.json` | `node scripts/check-config.mjs --write-rag-affecting`, then the check |
| `config/rag/settings-classification.json` (`"side": "query"`) | `node scripts/ci/check-settings-classification.mjs` and its node test |
| `eval/config/rag-eval-env.json` | `npx tsx eval/harness/eval-env.mts --write`; `npx vitest run tests/eval-env-pin.test.ts`; add `RAG_RETRIEVE_TOKEN_` to `EXCLUDED_PREFIXES` (F-10) |
| `RagEnvInput`, `loadRagConfig`, `readRagEnvInput` | no checker; F-11 |
| Sidecar `settings.py` (token secret, existing `supabase_url`, `service_role_key`) | sidecar tests |
| AGENTS.md, README_RAG_PIPELINE.md generated tables, `config/rag/vendor-data-flow.json` if a data flow changes | `tests/rag/agents-guide.test.ts`, `scripts/tests/gen-vendor-doc.node-test.mjs` |

## C. Stage 3 (PYR-03)

**The contract.** `QueryTransformer` in `src/lib/rag/query/transformer.ts`: `condense`, `expand`, `hyde`, `decompose`, `translate`. `NATIVE_TRANSFORMER` (framework id `llamaindex`) is hand-written under `src/lib/rag/query/llamaindex/` (`call.ts`, `condense.ts`, `decompose.ts`, `expand.ts`, `hyde.ts`, `translate.ts`, about 700 lines). Each transform is "render a versioned prompt, call the query LLM with an output schema, run the shared finisher". The finishers are exported as `QUERY_TRANSFORM_FINISHERS` and are the same for LangChain. The LLM seam is `QueryLlm` (`src/lib/rag/query/llm.ts`): AI SDK `generateText` with `Output.object({ schema })`, `temperature: 0`, `maxRetries: 0`, OpenRouter, default model `openai/gpt-4.1-nano`.

**Shared data that Python can read as files:** prompts in `src/lib/rag/query/prompts/*.json` (rendered by `prompts/render.ts`, 276 lines); output contracts already exist as Pydantic models in `rag_sidecar/contracts/query.py` (`CondensedQuery`, `HypotheticalDocument`, `QueryPlan`, ...); the fake LLM table `eval/fixtures/query-llm/transforms.json` (keyed `transform|normalized query` or `transform:target|normalized query`, with `delay_ms` and `fail` entries; `eval/harness/fake-query-llm.mts`); the gate lexicon `src/lib/rag/query/rewrite-gate.lexicon.json`. The sidecar image copies config from `rag-sidecar/config/rag/` with a test that fails when a copy differs from the original; prompts and lexicon would follow that pattern.

**Orchestration today.** `runQueryLayer` (`src/lib/rag/query/run-layer.ts`, 1,047 lines): `query_gate` (pure), `condense`, then the parallel group through `Promise.allSettled`, then terminology (through `afterTransforms`), `semantic_cache`, `embed`. Budgets per profile are in `PROFILE_STAGE_DEFAULTS` (`src/lib/rag/config.ts`): chat `query_gate 50`, `condense 600`, `normalize_dates 50`, `expand 700`, `hyde 900`, `decompose 800`, translate `600` under the layer; eval `60000`. A skipped transform (`timeout`, `error`, `aborted`, `protected_token_lost`) marks the result degraded and never removes the original variant.

**How framework parity is tested today.** `uv run --directory eval python -m rag_eval.compare frameworks --fixtures --out eval/out/frameworks` (CI step) runs both frameworks over the golden set and reports paired metric differences, per-transform output differences read from the traces' `query_plan` (ids and field names only), and candidate order differences split into tie-caused and real. `tests/rag/query/framework-parity.test.ts` is the vitest side. A Python arm fits the same tool as a third "framework", or `phase_compare` with `equal_runs` against `query-layer-llamaindex` plus an equal-plans check.

**D-20 inputs: move or stay.**

| Piece | What it depends on | Moving it to Python | Keeping it in TS | Recommendation |
|-------|--------------------|---------------------|------------------|----------------|
| `query_gate` (`rewrite-gate.ts`, 381 lines, lexicon JSON) | JS regexes with `u` and `i` flags, `\p{L}` and `\p{N}` (23 uses in the lexicon), `normalize`, `toLowerCase` | Needs the `regex` package or hand-translated patterns, and a translation layer for JS semantics: `\d` and `\w` are ASCII in JS but Unicode in Python; JS `\s` includes U+FEFF and excludes U+001C to U+001F, Python differs in both modes; `\b` follows `\w` | TS runs it (budget 50 ms, pure) and sends the gate decision in the transform request | **Stay in TS** |
| Protected tokens (`protected.ts`, 130 lines) | the same lexicon patterns | same regex port | TS scans and sends `protected_tokens`; Python only checks that each token is still a substring of each output, which is plain string code | **Scan in TS, verbatim check in Python** |
| Terminology and translation glossary | `rag_term_*` service-role functions through `src/lib/rag/terminology/`, a per-tenant cached matcher, `normalizeLexical` from the tokenizer | A second reader of tenant data on the new host and a tokenizer dependency | TS resolves the glossary lines and passes the rendered prompt additions as strings | **Stay in TS** |
| Semantic cache | `rag_semantic_cache` RPCs or the sidecar RedisVL endpoints, key built from the retrieval config hash, store in `after()`, hit streamed by the route | The key includes TS-only hash parts; the store is tied to generation | unchanged | **Stay in TS** (as CONTEXT recommends) |

This differs from CONTEXT's planning recommendation for the gate and protected tokens ("port them with shared rule data"): passing TS-computed results gives one implementation and no regex port. PYR-03's "shared gate, protected tokens, budgets and trace semantics" is met in the strongest sense: the same code decides for both runtimes. The owner decides at the D-20 checkpoint.

**Python shape that satisfies D-04 and D-19.** A `QueryTransformer` protocol class with the five async methods, each returning the same result shapes as TS; a `run_transform_group` that awaits `condense` and then `asyncio.gather(expand, hyde, decompose, translate, return_exceptions=True)` with `asyncio.timeout` inside each task and the TS skip reasons; a fake LLM that reads the same table; later `POST /v1/query/transform`. Because the semantic cache check sits between the transforms and the search and stays in TS, a production wiring of Python transforms is a separate call from `/v1/retrieve` (transform, then TS cache check, tokens and vectors, then retrieve). Whether stage 4 wires it for production or stage 3 stays a fixture proof is part of the stage-4 decision (Open Question 3).

**LlamaIndex in Python.** `llama-index-core` 0.14.26 pulls 29 direct dependencies, among them aiohttp, SQLAlchemy with asyncio, nltk, numpy, pillow, networkx, tiktoken and requests (PyPI metadata read this session). `QueryBundle` is a small data class for a query string and its embedding; `BaseRetriever` and node postprocessors are abstract bases for a retrieval pipeline that the project owns itself by D-01. The LlamaIndex transforms that would do real work (HyDE, sub-question, condense, fusion) bring their own prompts and need an LLM integration package on top; the project's prompts are versioned files with shared post-checks, so those transforms could not be used as they are `[ASSUMED: training knowledge of the library's module layout]`. Plain `httpx` to the OpenAI-compatible chat endpoint with a JSON-schema response format and Pydantic validation is about 50 lines, matches `call.ts`, and adds nothing to the image. **Recommendation: no framework package in stage 3.** If the owner wants LlamaIndex for learning value, it needs the D-21 approval for exactly `llama-index-core==0.14.26` and a `checkpoint:human-verify`, and it should wrap the project's own transformer in an adapter rather than replace it.

## D. Stage 4 (PYR-04)

**Every stage and switch: SQL-side or TS-side.** "SQL-side" means Python only has to send the same arguments. Sizes are TS lines of the logic that would need a Python twin.

| Feature (switch) | Where the logic is | Python work | Suggested capability |
|------------------|--------------------|-------------|----------------------|
| Dense leg | SQL | done in stage 1 | supported |
| Filters: dates, sources, document ids, doc types, languages, invoice, scope tags (`RAG_SCOPE_TAGS`), effective dates (`RAG_EFFECTIVE_DATES`), chunking override | SQL; TS resolves the values (`buildRetrievalFilters`, `resolveScopesFilter`) | pass-through arguments | supported |
| Access groups (`RAG_DOC_ACCESS_GROUPS`) | SQL; keys from the scope; `denseScanArgs` rule in TS | token claims to `p_access_*`; scan args from the request | supported after stage 2 |
| Lexical leg `ts_rank_cd` (`RAG_LEXICAL_SEARCH`) | SQL scoring; tokens from `queryLexicalTokens` (410 lines, ICU) | tokens arrive in the request (F-7) | supported with TS tokens |
| BM25 ladder (`RAG_LEXICAL_SCORING=bm25`, `RAG_LEXICAL_DF_MODE=cluster`) | `searchWithBm25`, `bm25Served`, `bm25Rows`, `bm25ArgsFrom`, `bm25CandidateLimit` in `pgvector.ts` (about 120 lines) plus `lexstatsReadiness` (a cached RPC) | port: readiness call, dense call with `p_lexical_limit: 0` in parallel with `rag_bm25_search_chunks`, one retry without `p_df_mode`, `ts_rank_cd` fallback; outcome codes | supported (stage 4 core) |
| Per-variant search, variant filters and retries (query layer) | `runRound`, `applyVariantFilters` (about 200 lines) | port | supported |
| Translations leg (`RAG_DOC_TRANSLATION`, `hybrid_search_translations`) | SQL plus `translation-legs.ts` (312 lines: planning, mapping to source chunks) | port or decline | unsupported first |
| Terminology `term:0` list (`RAG_TERMINOLOGY`) | SQL call with tokens; reservation logic in `terminology/reserve.ts` | small port | unsupported first |
| Domain embedding binding legs (`RAG_DOMAIN_EMBEDDINGS`) | `binding-legs.ts` (320 lines) plus extra embeds | port | unsupported first |
| Version scope (`RAG_VERSION_SCOPE`) | SQL argument; route choice and codes in TS | pass-through plus codes | supported if cheap, else unsupported |
| Table lookup, exact id lookup, identifier index and filter | their own RPCs plus TS tokenizing and guards (`retrieval/table-lookup.ts`, `exact-id.ts`, `identifiers.ts`) | several ports | unsupported first |
| Attribute filter (`RAG_ATTRIBUTE_FILTER`) | TS resolves document ids before search; soft list is one extra search | hard mode is a document-id filter (free); soft list needs a port | hard: supported; soft: unsupported first |
| Duplicate clusters and diversity (`RAG_DUP_CLUSTERS`, `RAG_RESULT_DIVERSITY`) | `v2/diversify.ts` (183 lines), after refusal | port or decline | unsupported first |
| RRF, dedupe and cap, standalone anchoring | `fusion/*.ts` (under 150 lines) | done in stage 1; anchoring is small | supported |
| Rerank `cohere`, `voyage` | HTTP adapters (92 and 93 lines) plus `rerankText` and selection (`select.ts`, 186 lines) | port the two HTTP calls and the text builder; TS resolves which reranker and model and sends them | supported |
| Rerank `local_bm25` (pool or tenant statistics, classic or lucene idf) | `local-bm25.ts`, `local-stats.ts` and the tokenizer | would need the tokenizer | **unsupported**: Python returns the deduped hits and TS runs `runRankStages` on them |
| Refusal threshold and floors | `refusal/gate.ts`, `floor.ts` (pure, about 300 lines); `legacy_rule` floor replays the legacy pool rule and may read whole documents | port gate and similarity floor; TS sends cells or the one applicable cell and the floors | supported for `similarity`; `legacy_rule` unsupported first |
| Source recheck (`RAG_SOURCE_RECHECK`) | one RPC after dedupe | small port | supported or unsupported first |
| External backends (Weaviate, Qdrant) | out of scope | — | unsupported (TS serves) |
| Rollouts (`RAG_ROLLOUTS`) | TS resolves the arm to a profile and chunking override | values arrive in the request | supported |
| Scope gate, speculative retrieval, semantic cache, small talk | TS, before the hand-off | none | not part of the call |
| Parent expansion, injection check, assembly, compression, token budget | TS (D-24) | none | not part of the call |

**Declaring what Python supports.** A committed data file read by TS, for example `config/rag/python-runtime-capabilities.json`, with a version and a list of supported features; and a pure TS function `pythonRuntimeSupports(effectiveRequest)` evaluated after the query stages, when variants, filters and the resolved reranker are known. The sidecar returns the same file's version and feature list from `/ready` (or a small `/v1/retrieve/capabilities`), and the client refuses to use a sidecar whose version differs from the app's copy. A request outside the list is served by TS v2 with a stage record `python_runtime` of status `disabled` and a `detail` code naming the first unsupported feature. `disabled` records never change the result status, so this is not degraded and not an error. A sidecar copy of the file follows the existing "sidecar config copy must equal" test pattern.

**Fallback marking that fits the existing vocabulary.**

| Case | Stage record | Result status |
|------|--------------|---------------|
| Python served | `python_runtime` `ok`, latency = hop overhead, counts (rpc calls) | from the usual derivation |
| Not supported or switch not effective | `python_runtime` `disabled`, detail `unsupported:<feature>`; or no record when the switch is `ts` | unchanged |
| Python error, timeout or invalid reply | `python_runtime` `skipped`, reason `failed` or `timeout`, a fixed detail code; Python's own stage records are discarded; TS runs `runSearchStages` and `runRankStages` with the query-stage outputs it already has | whatever TS v2 derives, with the `python_runtime` record excluded from `statusRecords` (F-6) |

With the switch at `ts` no record is written at all, which keeps traces and the retrieval log byte-identical to today (D-08). The existing `pipeline_fallback` record and `bufferedCollector` in `dispatchRetrieval` are the precedent for "discard the failed attempt's records, keep one marker". D-02 says the trace is marked degraded; the trace shows `stage_status.python_runtime = skipped`. Whether the owner also wants the result status `degraded` is Open Question 4; this research recommends against it.

**Where the switch is read and where the hand-off sits.** `RAG_RETRIEVAL_RUNTIME` enters through `RagEnvInput` and `readRagEnvInput`, is resolved in `loadRagConfig` with the one-warning rule into something like `config.retrievalRuntime = { requested, effective, reason }` (effective `python` only under v2 with the sidecar URL, the sidecar secret and a 32+ character token secret), and is applied per profile by a helper next to `scopeGateEnabledFor` and `terminologyDenseFor` (`chat` and `embed` only). The hand-off is the stage-1 call site in `runV2PipelineBody`, after `embed` and the scope gate and before `runSearchStages`. Because it is inside the v2 body, the legacy pipeline never reaches it; `voice` and `media` are excluded by the profile helper; `eval` reaches it only through the harness-injected dependency. The embed route calls `runRetrieval` with profile `embed`, so chat and embedded chat are covered by the one call site.

**Supabase from the sidecar.** PostgREST with the service-role key over one shared `httpx.AsyncClient` (keep-alive), as D-12 says and as `LedgerClient` does. `SidecarSettings` already has `supabase_url` and `service_role_key`. Latency today: Vercel dub1 to Supabase eu-west-1 is one same-region call per RPC. With Python: one extra round trip app to sidecar, and each RPC now starts from the sidecar's region. For a host in London that is roughly 10 ms per round trip, for Frankfurt or Amsterdam roughly 20 to 25 ms `[ASSUMED]`; a dense-only request has one RPC, a BM25 request has the readiness read (cached) plus two parallel RPCs, a multi-variant request one RPC per variant in parallel. Against the chat budgets (`search` 400 ms, total p95 2000 ms in `eval/config/latency-budgets.json`) the steady-state cost is small; the real risk is a cold start on a scale-to-zero host, which must end in the TS fallback through a hop timeout shorter than the `search` stage timeout. D-30 now requires an Irish region, which removes most of the added distance: with the sidecar in or next to eu-west-1 each RPC costs about what it costs from Vercel today, and the extra cost is the one app-to-sidecar round trip plus Python's own processing. The London, Frankfurt and Amsterdam figures above describe what D-30 rules out.

## E. Stage 5 (PYR-05)

**What exists.** Every chat, embed and voice retrieval can write one row to `rag_retrieval_log` after the response (`RAG_RETRIEVAL_LOG=ids|masked_query`, default `off`); the row has `stage_latency jsonb` (migration 0531) filled from `collector.toStageLatency()` in `src/lib/rag/trace/finish.ts`. Langfuse receives the stage spans with their attributes (`src/lib/rag/trace/langfuse.ts`), sampled. `rag_eval.report` computes nearest-rank p50 and p95 per stage and compares with the budgets for eval traces. `npm run rag:monitor -- daily` aggregates the log when `RAG_MONITOR=true`.

**What a plan must add.**
1. A way to tell the runtime per request without a schema change (D-06): the presence and status of the `python_runtime` key in `stage_latency` and the stage status in the span. Check during planning whether the log row stores stage status; if it stores latency only, an `ok` hop and a `skipped` hop both appear as a number, and the plan should also put a `python_runtime` attribute on the search span or a count the log already keeps.
2. A read-only report (a script under `rag_eval` or `src/lib/rag/monitor`) that reads exported rows for a time window, splits them by runtime, computes nearest-rank p50 and p95 per stage and for `retrieval_total`, and prints them against the `chat` and `embed` profiles of `eval/config/latency-budgets.json`. It reads production data, so running it is an owner checkpoint.
3. A measurement design: the switch is per deployment, not per request, so "both runtimes on live traffic" means alternating periods on one deployment or comparing the two deployments. The owner picks; alternating periods on the smaller deployment is the cheaper option.
4. The fallback rate (share of requests with `python_runtime` skipped) as a first-class number in the report.

**`ship_check`.** Inputs are two `EvalReport` files on the real population with the same frozen manifest and a target metric; preconditions and the pass rule are in F-5. For an equal runtime the honest outcome is a recorded failure with reason `not_real_population` (today) or `target_not_improved` (once the real set exists and both runs are equal). The plan should run it, keep the `ShipCheckResult` under `eval/golden/private/ship/`, and present it with the parity and latency evidence. A rule that could pass for a parity change (no slice regression, equal items, latency within budget) does not exist; defining one would be a new owner decision and is not needed while the default stays `ts` (D-07).

## F. Owner checkpoint inputs

### F1. Candidate hosts under D-30 (Ireland or Dublin region required)

All prices, limits and regions below come from search summaries of the vendors' pages on 2026-12-02 and are LOW to MEDIUM confidence. Re-read the official page at the checkpoint. Owner rule: free options first, ask before paying. D-30 admits only platforms with an Ireland/Dublin or same-metro region and asks for a latency probe (p50 and p95 round trip sidecar to Vercel dub1 and sidecar to Supabase) for each remaining candidate before the choice.

**Qualify (an Irish region exists):**

| Platform | Region | Always-on small container | Free option | Cold start | Notes |
|----------|--------|---------------------------|-------------|-----------|-------|
| AWS App Runner | eu-west-1 Ireland, the region of the PROD Supabase project and of Vercel dub1 | about $2.5/month idle for 0.5 GB provisioned (`$0.007/GB-hour`) plus `$0.064/vCPU-hour` while active `[CITED: aws.amazon.com/apprunner/pricing]` | none found | none with a provisioned instance | Needs an AWS account; availability for new customers not confirmed in the results |
| AWS Lambda (container image behind a function URL) or ECS Fargate | eu-west-1 | Lambda bills per request and duration; Fargate bills per vCPU-hour and GB-hour | Lambda has a monthly free tier `[ASSUMED]` | Lambda: yes unless provisioned concurrency is paid for; Fargate: none | Lambda needs an ASGI adapter; Fargate usually needs a load balancer or a public IP `[ASSUMED]` |
| Azure Container Apps | North Europe (Ireland) `[ASSUMED]` | billed per vCPU-second and GiB-second; minimum replicas billed at an idle rate | 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests free per subscription per month `[CITED: azure.microsoft.com/pricing/details/container-apps]` | yes when scaled to zero (the default) | The free grant covers a scale-to-zero service, not an always-on replica; a different cloud than Supabase and Vercel, so the probe decides |
| Vercel Python function (a separate Vercel project for the retrieval service) | dub1, the caller's own region `[ASSUMED: the search found no page confirming dub1 for Python functions]` | no always-on instance; billed as function usage on the existing Vercel plan | within the plan's included usage `[ASSUMED]` | yes; Vercel reports a median Python cold start of about 1.3 s after its bytecode change `[CITED: vercel.com/changelog/python-function-bundles-now-include-precompiled-bytecode]` | Bundle limit 500 MB uncompressed `[CITED: vercel.com/changelog/python-vercel-functions-bundle-size-limit-increased-to-500mb]`; the slim sidecar fits. No account or billing to create. Per-instance caches only; the service must be importable without the model and Docling routes |
| Heroku (Common Runtime, Europe) | Dublin `[CITED: getdeploying.com/heroku, third-party]` | Basic about $7/month, Eco about $5/month (sleeps) | none found | Eco sleeps; Basic does not | Prices from cached pages; confirm on the official page |

**Rejected by D-30 (no Irish region found):**

| Platform | Nearest region | Why listed |
|----------|----------------|------------|
| Fly.io | `lhr` London `[CITED: fly.io/docs/reference/regions]`; shared-cpu-1x 256 MB $2.19/month, shared-cpu-2x 512 MB $4.39/month `[CITED: fly.io/pricing-update]` | Already hosts the voice agent and the WhatsApp service (`voice-agent/fly.toml`, `baileys-whatsapp/fly.toml`); the owner should know it is out only because of D-30 |
| Railway | EU West, Amsterdam `[CITED: docs.railway.com/pricing/plans]`; Hobby $5/month including $5 of usage | An account exists with no project (owner brief) |
| Koyeb | Frankfurt; one free web service with 512 MB and 0.1 vCPU that always scales to zero `[CITED: koyeb.com/docs/faqs/pricing]` | The repository has Koyeb client code for WhatsApp |
| Google Cloud Run | Belgium or London `[ASSUMED]` | Common default choice |

Sizing for the retrieval service alone: the slim default image (FastAPI, httpx, Pydantic), about 256 to 512 MB and a shared vCPU `[ASSUMED]`. Do not co-host it with the Docling or model images (STATE.md assumes 4 GB and 2 vCPU for those). For stage 5 the measurement needs an always-on or kept-warm instance, or the cold starts dominate the numbers.

**The latency probe D-30 asks for.** A plan needs a tiny probe endpoint or script per candidate that, from inside the candidate's region, times N sequential HTTPS round trips to the Supabase REST root of each project (an unauthenticated request answers 401 quickly and reads no data) and is itself called N times from a Vercel function in dub1; it reports nearest-rank p50 and p95 for each direction with connection reuse on and off. It needs an account on each candidate, so each probe deployment is part of the owner checkpoint.

### F2. Finding the medical deployment's Supabase region (read-only; not run here)

- Supabase Management API: `GET https://api.supabase.com/v1/projects/{ref}` returns `region` `[ASSUMED]`; or the list endpoint `GET /v1/projects`.
- The Supabase MCP server attached to the orchestrator session: its project listing or project detail tool returns the region `[ASSUMED]`.
- Dashboard: Project Settings, General.
- The Vercel region of the `rag-med` project comes from the Vercel project settings or its `vercel.json` (`regions`).

A later task uses one of the first two with the owner's go-ahead and records only the region string.

### F3. Actions that affect production (each a blocking owner checkpoint)

| Stage | Action |
|-------|--------|
| 1 | None. The stage-1 RPC client refuses non-loopback URLs |
| 2 | None beyond the normal merge train. Merging to main does not deploy production by itself (`promote-production` is manual) |
| 3 | None on fixtures. A live check of the rewrite calls against OpenRouter would be a paid call and a checkpoint |
| 4 | Reading the medical project's region; deploying and running the D-30 latency probe on each candidate (hosting accounts, possibly billing); choosing platform and region (D-22, D-30); creating the hosting project and any billing; building and pushing the image; setting host secrets (`RAG_SIDECAR_SECRET`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RAG_RETRIEVE_TOKEN_SECRET`, rerank keys if rerank runs in Python); deploying the sidecar; setting Vercel variables per project (`RAG_SIDECAR_URL`, `RAG_SIDECAR_SECRET`, `RAG_RETRIEVE_TOKEN_SECRET`, `RAG_RETRIEVAL_RUNTIME`); redeploying or promoting the app; turning the switch on for a deployment. Note that setting `RAG_SIDECAR_URL` and `RAG_SIDECAR_SECRET` also makes the other sidecar clients "configured" (Prompt Guard, groundedness, RedisVL cache, BGE-M3 sidecar serving, language ID); each still needs its own switch, all default off |
| 5 | Turning `RAG_RETRIEVAL_LOG` on if it is off (it writes rows); exporting or reading production latency rows; alternating the switch on live traffic; running `ship_check` on the private real set; any widening of scope |

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| A PostgREST-shaped wire over the fixture database | a new shim server | `startFakeEdge` (already started by `prepareInProcessEval`) | F-1 |
| Supabase URL and header rules in Python | new helpers | `assert_supabase_api_url`, `supabase_headers` in `rag_sidecar/ingest/` | handles `sb_secret_` and JWT-shaped keys and refuses DSNs |
| Spawning a sidecar Python process from the harness | new spawn code from scratch | the pattern of `spawnSidecarModule` (async spawn, explicit env, tree kill) | proven in the ingest eval mode |
| Fixture query embeddings in Python | a port of `fixture-embedder.mts` | the vector TS already computed | section A4 |
| Chinese word segmentation in Python | PyICU or jieba | `lexical_tokens` from TS | F-7 |
| JS regex semantics in Python | a pattern translator | gate decision and protected tokens from TS | section C |
| A second configuration loader | Python reading `RAG_*` | effective values in the request | Pattern 1 |
| Trace assembly in Python | a second `RagTrace` builder | stage records returned to the TS collector | Pattern 4 |
| HMAC and constant-time comparison | custom crypto | `hmac`, `hashlib`, `hmac.compare_digest` | stdlib |
| JS `toFixed` in Python | `round()` or f-strings | `Decimal(x).quantize(..., ROUND_HALF_UP)` | number parity table |
| A comparison runner | a new script | `rag_eval.phase_compare` schema 2 with two small extensions | D-16 |
| Async test plugin | pytest-asyncio | `asyncio.run` inside sync tests; `httpx.MockTransport` | existing sidecar tests |

**Key insight:** every pure function that exists once and is passed across the wire cannot drift. The Python runtime should own I/O orchestration (RPC legs, fusion, hosted rerank, LLM calls) and receive everything else as data.

## Common Pitfalls

### Pitfall 1: A vacuous parity pass
**What goes wrong:** the "Python" run was served by TS (flag not parsed, delegate not installed, a fallback path) and shows zero differences.
**How to avoid:** no fallback in the eval delegate; assert `worker calls == items`; require the `python_runtime` stage in every trace of the arm (the new check can assert presence); a negative control that makes the worker return a wrong rank and expects `equal_runs` to fail.
**Warning signs:** the arm's `search` latency distribution equals the reference exactly; no `python_runtime` key in `stage_latency_ms`.

### Pitfall 2: Deadlock between the harness and the worker
**What goes wrong:** the harness blocks its event loop while waiting for Python; the fake edge, which runs on that loop and serialises requests in one queue, cannot answer Python's RPC call.
**How to avoid:** async spawn and `fetch` only; a request timeout on the delegate; the worker started once per session.
**Warning signs:** the first item hangs until `AbortSignal.timeout(120_000)` fires.

### Pitfall 3: Float and formatting differences that look like logic bugs
**What goes wrong:** vectors fetched as float64, scores rounded for display, timestamps re-serialised, `toFixed` ties.
**How to avoid:** the number parity table in A1; shared vector tests that include a two-list tie (`0.03125`) and a `1e-7` component.

### Pitfall 4: Argument drift between `buildRpcArgs` and its Python mirror
**What goes wrong:** a later phase adds a filter argument on the TS side only; Python silently searches wider. For tenant and access arguments that is a leak.
**How to avoid:** a shared-vector test of full argument bodies; a parity test in the style of `tests/rag-db/bm25-filter-parity.test.mts` that fails when the key sets differ; the standing parity run (D-05).
**Warning signs:** `equal_runs` fails only on items with filters.

### Pitfall 5: `equal_runs` passing while scores differ
**What goes wrong:** ids and order agree, similarity differs in the last digits; the check does not look.
**How to avoid:** the `equal_retrieval` check (A3).

### Pitfall 6: The fallback changing a strict refusal
**What goes wrong:** the fallback marker makes the result `degraded`; strict chat then says the knowledge base is unavailable instead of "information not available" (F-6).
**How to avoid:** exclude the marker from `statusRecords`; a route canary for strict, empty, Python-failed.

### Pitfall 7: A switch that is never read
**What goes wrong:** the variable is in all five config places and the checks pass, but `readRagEnvInput` does not pass it on (F-11).
**How to avoid:** a test that sets the env and asserts `loadRagConfig(getRagDeps().ragEnv()).retrievalRuntime`.

### Pitfall 8: asyncio timeouts and cancellation semantics
**What goes wrong:** `asyncio.TaskGroup` cancels the whole transform group when one transform fails; a timeout cancels the HTTP call but the SQL function keeps running; a client disconnect is not propagated.
**How to avoid:** `gather(return_exceptions=True)` with `asyncio.timeout` per task; map `TimeoutError` to status `timeout` and other exceptions to `failed`, as `runStage` does with `AbortSignal.any([parent, AbortSignal.timeout(ms)])`; treat any non-success as "Python failed" and let TS serve.
**Warning signs:** one slow transform removes all variants; stage statuses differ from TS under the fake LLM's `delay_ms` entries (`tests/rag/query/delays.test.ts` is the TS reference).

### Pitfall 9: The service-role key on a new host
**What goes wrong:** the key bypasses RLS; a leak from the new platform exposes every tenant.
**How to avoid:** the key only as a platform secret, never in the image or logs; the sidecar reaches the database through one module; `/v1/retrieve` accepts a tenant only from a verified token and sits behind the shared secret; HTTPS-only base URL (the existing URL guard); a small dedicated deployment for retrieval.

### Pitfall 10: Token replay and oversized tokens
**What goes wrong:** a captured token is reused within its lifetime; a token with many access keys exceeds header limits.
**How to avoid:** 60 s lifetime, own audience and secret, query hash claim, token in the body, never logged.

### Pitfall 11: CI time and rule checks
**What goes wrong:** the standing parity run doubles the eval-smoke time (25 minute timeout, already nine runs), or a new job breaks `scripts/ci/check-workflows.py` (eval sync must be `--locked --all-extras`).
**How to avoid:** a separate job for the parity comparison; prechunked only in pull requests, ingest on manual dispatch.

### Pitfall 12: The eval env pin and the secret
**What goes wrong:** `RAG_RETRIEVE_TOKEN_SECRET=` in `init-env.js` lands in `rag-eval-env.json` (F-10); `tests/eval-env-pin.test.ts` then fails or pins a secret name.
**How to avoid:** extend `EXCLUDED_PREFIXES` in the same change.

### Pitfall 13: Importing the ingest helpers pulls heavy modules
**What goes wrong:** `rag_sidecar.ingest` has lazy-import rules (`tests/test_ingest_package_lazy.py`); importing `ingest.supabase_url` from the retrieval package may load more than intended, or the dependency direction is unwanted.
**How to avoid:** check the import cost in the first task; move the two small helper modules to a neutral package only if needed.

## Code Examples

### RRF and dedupe, mirroring `fusion/rrf.ts` and `fusion/dedupe.ts`

```python
# Source: src/lib/rag/fusion/rrf.ts (rrf), src/lib/rag/fusion/dedupe.ts (dedupeAndCap)
def rrf(lists: list[RankedList], k: float = 60) -> list[FusedHit]:
    acc: dict[str, FusedHit] = {}
    for ranked in sorted(lists, key=lambda item: item.id):
        if ranked.weight <= 0 or not ranked.hits:
            continue
        for hit in ranked.hits:
            entry = acc.get(hit.chunk_id)
            if entry is None:
                acc[hit.chunk_id] = FusedHit(hit=hit, score=ranked.weight / (k + hit.rank), ranks={ranked.id: hit.rank})
            else:
                entry.score += ranked.weight / (k + hit.rank)
                entry.ranks[ranked.id] = hit.rank
    return sorted(acc.values(), key=lambda row: (-row.score, row.hit.chunk_id))
```

`FusedHit` here is a mutable working type; the Pydantic contract models stay frozen. `sorted` with the key `(-score, chunk_id)` reproduces the TS comparator for ASCII ids.

### JS-compatible fixed formatting

```python
# Source: ECMAScript Number.prototype.toFixed (ties away from zero on the exact value) vs Python's round-half-even
from decimal import Decimal, ROUND_HALF_UP

def to_fixed(value: float, digits: int) -> str:
    return str(Decimal(value).quantize(Decimal(1).scaleb(-digits), rounding=ROUND_HALF_UP))
# to_fixed(0.03125, 4) == "0.0313" (JS), while f"{0.03125:.4f}" == "0.0312"
```

### A stage with the TS status vocabulary

```python
# Source: runStage in src/lib/rag/pipeline.ts (statuses and reasons); timing with perf_counter
async def run_stage(name: str, timeout_ms: int, fn, records: list[StageRecord], *, on_fail: str = "throw"):
    started = time.perf_counter()
    try:
        async with asyncio.timeout(timeout_ms / 1000):
            value = await fn()
    except TimeoutError:
        records.append(StageRecord(name=name, status="timeout" if on_fail == "throw" else "skipped", reason="timeout", ...))
        raise StageFailed(name, "timeout")
    except Exception:
        records.append(StageRecord(name=name, status="error" if on_fail == "throw" else "skipped", reason="failed", ...))
        raise StageFailed(name, "failed")
    records.append(StageRecord(name=name, status="ok", started_ms=..., ended_ms=..., ...))
    return value
```

### Verifying a token in Python

```python
# Source: verifyVoiceToken in src/lib/rag/tenant/voice-token.ts
def verify(token: str, secret: str, now: int) -> dict:
    part0, sep, part1 = token.partition(".")
    if not sep or not part0 or not part1 or "." in part1:
        raise TokenError("malformed")
    expected = base64.urlsafe_b64encode(hmac.new(secret.encode(), part0.encode("ascii"), hashlib.sha256).digest()).rstrip(b"=")
    if not hmac.compare_digest(part1.encode(), expected):
        raise TokenError("bad_signature")
    claims = json.loads(base64.urlsafe_b64decode(part0 + "=" * (-len(part0) % 4)))
    # then: v == 1, aud == "rag-retrieve", exp > now, iat <= now + 30, typed claims (Pydantic)
    return claims
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| OpenAI SDK embeddings returned JSON floats by default | The Node SDK requests base64 and decodes float32 when no `encoding_format` is given | openai-node 4.x (reported from v4.96.2) `[CITED: community.openai.com/t/embedder-encoding-format-default-is-base64-not-float/932616]` | F-8: do not re-embed in Python |
| `asyncio.wait_for` for timeouts | `asyncio.timeout` context manager | Python 3.11 | available on the sidecar's 3.12 `[ASSUMED]` |
| LlamaIndex monolith | `llama-index-core` plus per-integration packages | 0.10 `[ASSUMED]` | the core alone still has 29 direct dependencies |

**Deprecated/outdated:** nothing in the repository's pinned stack blocks this phase.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The OpenAI Node SDK at the locked version (4.104.0) sends `encoding_format: base64` by default; `node_modules` is not installed here, so it was confirmed only by a search summary and by the fake edge supporting base64 | F-8, State of the Art | If it sends float, vectors are float64 in TS too; passing the vector from TS is still correct |
| A2 | The names `--python-retrieval`, `equal_retrieval`, `ignore_stages`, `allow_extra_stages`, `python_runtime`, `retrievalCore`, `rag_sidecar/retrieval/eval_app.py`, `config/rag/python-runtime-capabilities.json` are proposals | A3, A4, D | None; the planner may rename |
| A3 | Token claim list (`pf`, `am`, `ak`, `ash`, `qh`, `jti`) and "token in the body" | B | Security review may ask for changes; decide in the stage-2 plan |
| A4 | Round-trip times Dublin to London, Frankfurt, Amsterdam | D, F1 | Latency estimates off; stage 5 measures |
| A5 | Hosting prices, free tiers, regions and cold-start figures (summarised from search results, not read on the vendor pages) | F1 | Wrong cost at the checkpoint; re-read before the owner decides |
| A6 | Supabase Management API and MCP return the project region | F2 | The task uses the dashboard instead |
| A7 | LlamaIndex's transforms cannot use the project's prompt files without adapters; module layout from training knowledge | C | If wrong, the recommendation (no framework) still holds on dependency weight |
| A8 | Memory need of the slim sidecar image (256 to 512 MB) | F1 | Instance size |
| A9 | A smoke run takes minutes and two more fit a separate CI job | Pitfall 11 | CI time; measure in stage 1 |
| A10 | Azure North Europe is in Ireland; Cloud Run has no Irish region | F1 | Region table |
| A11 | PostgREST does not cancel a running function when the client disconnects | Pitfall 8 | Only affects wasted database work after a timeout |
| A12 | Whether `rag_retrieval_log` stores stage status next to stage latency was not checked | E | The stage-5 plan must check before designing the runtime discriminator |
| A14 | Which platforms have an Irish region (AWS eu-west-1 services, Azure North Europe, Vercel Python functions in dub1, Heroku Europe in Dublin) and that Fly.io, Railway, Koyeb and Cloud Run have none | F-13, F1 | The D-30 shortlist is wrong; the checkpoint task must confirm each region on the vendor's own page before presenting it |
| A15 | An unauthenticated request to a Supabase project's REST root answers quickly without reading data, so it can serve as a latency probe target | F1 | The probe needs another target, for example an authenticated `HEAD` with the anon key |
| A13 | How `phase_compare` `switches` reach the app in existing specs was not traced (the harness deletes `RAG_*` before applying pins) | A2, A3 | None for this phase: the recommended carrier is a harness flag |

## Open Questions

1. **Does PYR-01's "emits a RagTrace" allow TS to fill the context-stage fields?**
   - What we know: the trace needs fields only the TS context stage and route produce; D-24 keeps that stage in TS; the hybrid arm yields a valid `RagTrace` per item whose retrieval core is Python's.
   - What's unclear: whether the owner expects the Python process to write the whole trace by itself.
   - Recommendation: plan the hybrid arm and state this reading in the stage-1 plan's objective. If the owner wants a Python-only trace, stage 1 grows by a context-stage port (about 2,500 TS lines, tiktoken budget included) and contradicts the D-24 default. Worth one question to the owner before execution, because it shapes every stage-1 task.

2. **Does stage 1 include the similarity-floor refusal in Python?**
   - What we know: the brief's stage 1 says "call `hybrid_search_chunks` (dense only)"; stage 4 lists the refusal threshold.
   - Recommendation: no. Python does search, fuse, dedupe; TS runs `runRankStages`. The floor is about 40 lines and joins in stage 4.

3. **One endpoint or two in production?**
   - What we know: the semantic cache check sits between the rewrites and the search and stays in TS; TS must tokenize and embed the variants.
   - Recommendation: `/v1/retrieve` is the retrieval core only (PYR-04). Python rewrites are proven on fixtures in stage 3 and wired for production as a separate `POST /v1/query/transform` only if the owner asks for it at the stage-4 decision checkpoint; that costs a second hop per request with the query layer on.

4. **Result status on a Python fallback.**
   - What we know: F-6.
   - Recommendation: mark the stage record, leave the result status to TS. Confirm with the owner at the D-24 checkpoint, since D-02's wording is "marks the trace degraded".

5. **Stage-1 fixture modes.** D-16 says prechunked at least. Recommendation: prechunked in the gate; add ingest if the first run is clean and time allows, since ingest exercises other chunk shapes with the same code.

6. **Is a budget failure on fixtures a stage-1 failure?** Fixture latency is PGlite on one thread and the budgets are report-only by AGENTS.md. Recommendation: equality checks gate; latency is reported with the `against` rule as the only latency gate, and the owner sees the table at the D-17 checkpoint.

7. **`ship_check` in stage 5.** F-5. Recommendation: tell the owner in the stage-1 report that the check will be run and recorded and cannot pass for an equal runtime, so the stage-5 decision is made on parity and latency evidence.

## Environment Availability

Probed in this sandbox on 2026-12-02.

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | harness, vitest | yes | 22.23.5 (ICU 78.3) | — |
| npm | install | yes | 10.9.9 | — |
| `node_modules` | harness, vitest, tsc | no | — | `npm ci --ignore-scripts` (network) |
| uv | Python runs | yes | 0.11.32 | — |
| Python 3.12 | sidecar, eval | yes | `/usr/bin/python3.12` (default `python3` is 3.13.18, outside the project range) | uv selects 3.12 |
| `rag-sidecar/.venv`, `eval/.venv` | pytest, worker | no | — | `uv sync --directory rag-sidecar --locked`; `uv sync --directory eval --locked --all-extras` (network) |
| tiktoken cache (`.cache/tiktoken`) | harness (TS token counts), sidecar chunking tests | no | — | `python3 scripts/ci/fill-tiktoken-cache.py` (network) |
| Docker | image build (stage 4) | client only (`29.9.3`); STATE.md says the daemon does not run here | — | CI `docker-build` job |
| jq, psql, gh | CI-style checks | yes | — | — |
| Live Supabase, deployed sidecar, vendor keys | stages 4 and 5 | no by design | — | owner checkpoints |
| Graphify knowledge graph | optional research step | disabled (`graphify status`: not enabled) | — | none needed |

**Missing dependencies with no fallback:** none for stages 1 to 3.
**Missing dependencies with fallback:** the three install steps above need network access in the executor's session; they are the commands CI runs.

## Validation Architecture

`workflow.nyquist_validation` is `true` in `.planning/config.json`.

### Test Framework

| Property | Value |
|----------|-------|
| Python | pytest 9.2.0 in `rag-sidecar/tests` and `eval/tests` (`[tool.pytest.ini_options] testpaths = ["tests"]`) |
| TypeScript | vitest (`vitest.config.ts`, `tests/**/*.test.ts`); `node:test` for `scripts/tests/*.node-test.mjs` and `tests/*.test.mts` through tsx |
| Eval | `rag_eval.phase_compare` (exit 0, 10, 3, 2), the smoke gate (`npm run test-rag`) |
| Quick run command | `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_args.py tests/test_retrieval_fusion.py tests/test_retrieval_core.py` |
| Full suite command | `uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q && uv run --directory eval pytest -q && npm test` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| PYR-01 | Argument body equals `buildRpcArgs` for the shared vectors | unit, both runners | `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_args.py` and `npx vitest run tests/rag/v2/python-parity-args.test.ts` | no, Wave 0 |
| PYR-01 | RRF and dedupe equal the TS functions, ties and multi-list sums included | unit, both runners | `... pytest -q tests/test_retrieval_fusion.py`; `npx vitest run tests/rag/v2/python-parity-fusion.test.ts` | no, Wave 0 |
| PYR-01 | Core over a stubbed wire: stage records, timeout to status, loopback-only guard | unit | `... pytest -q tests/test_retrieval_core.py` | no, Wave 0 |
| PYR-01 | Seam absent: paired differences zero | eval smoke | `npm run test-rag -- --out eval/out/smoke --gates-report-only false_refusal_rate && jq -e '.paired.all_zero == true' eval/out/smoke/gate.json` | yes |
| PYR-01 | New flag and checks in `phase_compare` | unit | `uv run --directory eval pytest -q tests/test_phase_compare.py` | yes (extend) |
| PYR-01 | Zero per-item differences, exact scores, per-stage latency | eval comparison | `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase8-stage1-comparison.json --out eval/reports/phase-08/stage-1` | no, Wave 0 (spec) |
| PYR-01 | Same RPC calls in the same order | integration | a harness test comparing `edge.calls` of the two arms (`tests/eval-python-arm.test.ts`) | no, Wave 0 |
| PYR-02 | Schemas and Zod regenerate without diff | contract | `npm run gen:schemas && git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts tests/fixtures/contracts/samples.json` | yes |
| PYR-02 | Token minted in TS verifies in Python and the reverse cases are rejected (signature, audience, expiry, future `iat`, version, length) | unit, shared vectors | `... pytest -q tests/test_retrieve_token.py`; `npx vitest run tests/rag/tenant/retrieve-token.test.ts` | no, created in stage 2 |
| PYR-02 | Boundary rules | static | `node scripts/ci/check-rag-boundary.mjs && node --test scripts/tests/check-rag-boundary.node-test.mjs`; `... pytest -q tests/test_retrieval_boundary.py tests/test_ingest_boundary.py` | yes for the node checker and `test_ingest_boundary.py` (extend); `test_retrieval_boundary.py` is created in stage 2 |
| PYR-03 | Same query plans on fixtures; concurrency; skip reasons under delays | unit and eval | pytest for the transformer with the shared fake table; `uv run --directory eval python -m rag_eval.compare frameworks --fixtures --out eval/out/frameworks` extended or a `phase_compare` spec | no, created in stage 3 |
| PYR-04 | Default off: every paired difference zero | eval smoke | the two CI smoke steps (prechunked and ingest) with `jq -e '.paired.all_zero == true'` | yes |
| PYR-04 | Switch on: results equal TS v2 for the supported configurations; fallback path; unsupported path | eval comparison and route canaries | a `phase8-stage4-comparison.json` spec; vitest canaries for chat and embed routes with a stub sidecar | no, created in stage 4 |
| PYR-04 | Env sync | static | `node scripts/check-config.mjs`; `node scripts/ci/check-settings-classification.mjs`; `npx tsx eval/harness/eval-env.mts --check`; `npx vitest run tests/eval-env-pin.test.ts` | yes |
| PYR-05 | Latency report from exported rows | unit on a fixture export | pytest for the report script | no, created in stage 5 |
| PYR-05 | Live latency, ship check | manual, owner checkpoint | `uv run --directory eval python -m rag_eval.ship_check --baseline <report.json> --candidate <report.json> --target <metric>` | manual-only: needs production data and the private real set |

### Sampling Rate

- **Per task commit:** the quick run command (seconds), plus the vitest file the task touched.
- **Per wave merge:** both pytest suites, `npm test`, `npx next typegen && npx tsc --noEmit -p tsconfig.json`, `node scripts/ci/check-rag-boundary.mjs`.
- **Phase gate (per stage):** the stage's `phase_compare` spec exits 0 and its `comparison.md` is committed under `eval/reports/phase-08/`; the default smoke runs keep `paired.all_zero == true`.

### Wave 0 Gaps

- [ ] `tests/fixtures/python-parity/*.json`: shared vectors for arguments, fusion, dedupe (and later tokens)
- [ ] `rag-sidecar/tests/test_retrieval_args.py`, `test_retrieval_fusion.py`, `test_retrieval_core.py`
- [ ] `tests/rag/v2/python-parity-*.test.ts`: the TS runners of the shared vectors and the seam's default-inert test
- [ ] `eval/tests/test_phase_compare.py`: cases for the new flag, `equal_retrieval`, `allow_extra_stages`
- [ ] `eval/config/phase8-stage1-comparison.json`
- [ ] `rag-sidecar/tests/test_ingest_boundary.py`: allow-list of RPC client modules (F-9)
- [ ] Executor setup: `npm ci --ignore-scripts`, the two `uv sync` commands, `python3 scripts/ci/fill-tiktoken-cache.py`

## Security Domain

`security_enforcement` is `true`, ASVS level 1, block on high.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes (service to service) | `x-sidecar-secret` through `SharedSecretMiddleware`; the signed retrieve token; secrets under 32 characters treated as unset |
| V3 Session Management | no | stateless, 60 s tokens |
| V4 Access Control | yes | tenant key and access keys only from the verified token; SQL functions assert the tenant key and filter by access keys; service-role-only RPCs |
| V5 Input Validation | yes | Pydantic v2 with `extra="forbid"` on the request; generated Zod on the TS side for the reply |
| V6 Cryptography | yes | HMAC-SHA256 from the standard libraries; constant-time comparison; no custom scheme |
| V7 Logging | yes | counts, ids and codes only; never the token, query text, chunk text or keys (the repository's log rule) |
| V9 Communication | yes | HTTPS to the sidecar and to Supabase; loopback HTTP only in eval |
| V14 Configuration | yes | service-role key and secrets as platform secrets; nothing in the image; five-place env sync |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Caller names another tenant in the body | Elevation of privilege | no tenant field in `RetrieveRequest`; `p_tenant_key` from the token only; boundary rule and a two-tenant canary |
| Caller widens access groups | Elevation of privilege | access keys from the token only; body can only narrow |
| Token replay | Spoofing | short lifetime, audience, query hash, transport secret |
| Service-role key leak on the new host | Information disclosure | secret store only, one module reads it, dedicated small service, no logging of headers |
| Stage-1 code pointed at a live project by mistake | Tampering, information disclosure | loopback-only guard in the RPC client until the token exists |
| Sidecar reply forged or malformed | Tampering | HTTPS, shared secret, Zod validation of the reply, hits re-used only inside the same request's scope; TS context reads still filter by tenant and access |
| Fallback hides an outage | Repudiation | `python_runtime` stage record, fallback rate in the stage-5 report |
| Unbounded request (vectors, tokens, hits) | Denial of service | size limits in the Pydantic models; stage timeouts; hop timeout below the search budget |

## Project Constraints (from CLAUDE.md)

Directives from `CLAUDE.md`, `AGENTS.md` and `.claude/CLAUDE.md` that bind the plans:

- All knowledge-base retrieval goes through `@/lib/rag` (`resolveTenantScope` and friends, then `runRetrieval`); `scripts/ci/check-rag-boundary.mjs` fails on retrieval RPC use elsewhere. Tenant checks have no off switch.
- Every new component has a switch and off equals today byte for byte; defaults change only through the pre-registered regression or `ship_check` and the owner's signature.
- A new `.env.local` variable is mirrored in `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js` and the Config UI, plus the manifest, classification and eval pin (table in section B).
- Structured outputs on the Python side are Pydantic v2 (`pydantic>=2.14.4`); Zod is generated from the exported JSON Schema; CI checks parity. App code stays on `zod/v3`; `node scripts/ci/check-zod-isolation.mjs` must pass.
- Behaviour to preserve: strict "information not available", the "knowledge base temporarily unavailable" rule for `error` or `degraded` without documents, webSearch with Exa, `source_images`, the `{{context}}` placeholder, voice and embedded chat.
- No SQL change in this phase (D-06); `hybrid_search_chunks` and `rag_bm25_search_chunks` filter parity rules stay as they are.
- Logs carry a bracketed prefix and counts, ids and codes only; no secrets, phone numbers or customer text in tests and docs.
- Voice is latency sensitive and stays on TS (owner); deploy rules for app and voice agent are unchanged.
- Match existing patterns: strict TS, `@/` imports, structured JSON errors, minimal comments; documentation is touched only where the repository's own rule asks (AGENTS.md is kept current when workflows change).
- Quality gates before hand-off: lint, `npx next typegen && npx tsc --noEmit -p tsconfig.json` with zero errors, the relevant scripts.
- GSD workflow: file changes go through a GSD command; UI surface work (`scripts/config-ui/`) follows the frontend design pipeline. Model roles: execution, review and verification on Opus; research and planning on Fable.
- Owner rules in STATE.md: free options first, ask before paying; a direct link whenever a key or dashboard setting is needed; merge trains go to main through pull requests.
- Package rule: no new npm or Python package without the owner's approval of the exact version.

## Sources

### Primary (HIGH confidence): repository files read this session

- `src/lib/rag/pipeline.ts` (`runRetrieval`, `dispatchRetrieval`, `runStage`, `deriveStatus`, `bufferedCollector`), `src/lib/rag/v2/pipeline.ts`, `v2/stages/query.ts`, `search.ts`, `rank.ts`, `context.ts`, `v2/result.ts`, `v2/port.ts`, `v2/retrieval-params.ts`, `v2/profiles.ts`
- `src/lib/rag/backend/pgvector.ts`, `backend/supabase-rpc.ts`, `fusion/rrf.ts`, `fusion/dedupe.ts`, `refusal/floor.ts`, `refusal/gate.ts`, `config.ts` (stage lists, timeouts, disabled-stage rules), `deps.ts`, `trace/collector.ts`, `types.ts`
- `src/lib/rag/tenant/voice-token.ts`, `scope.ts`, `access-filter.ts`; `src/lib/rag/embeddings/query-embedding.ts`, `openai.ts`, `active-profile.ts`; `src/lib/rag/lexical/tokenize.ts`; `src/lib/rag/query/transformer.ts`, `protected.ts`, `llm.ts` (outline), `run-layer.ts` (outline)
- `src/app/api/internal/rag/run/route.ts`, `src/lib/rag-eval/trace.ts`
- `eval/harness/run-eval.mts`, `fake-edge.mts`, `fixture-embedder.mts`, `sidecar-worker.mts`, `ingest-app-server.mts`, `eval-env.mts`, `process-env.mts`, `run-config.mts` and `env-overlay.mts` (parts), `run-smoke.mts` (options)
- `eval/src/rag_eval/phase_compare.py`, `ship_check.py`, `report.py` (`compute_latency`), `compare/frameworks.py` (head), `harness_runner.py`
- `eval/config/phase6-comparison.json`, `runs/v2-all-off.json`, `latency-budgets.json`, `retrieval-params.json`, `fixture-score-calibration.json`, `gate-population.json`
- `rag-sidecar/pyproject.toml`, `eval/pyproject.toml`, `rag-sidecar/src/rag_sidecar/contracts/eval_run.py`, `contracts/report.py` (`ItemResult`), `contracts/latency.py`, `auth.py`, `settings.py`, `ingest/ledger_client.py`, `ingest/supabase_url.py`, `export_schemas.py` (head), `rag-sidecar/tests/test_ingest_boundary.py`, `Dockerfile` (head)
- `scripts/ci/check-rag-boundary.mjs`, `scripts/check-config.mjs` (head), `scripts/rag/env-manifest.json` (one entry), `config/rag/settings-classification.json` (one entry), `.github/workflows/pr-smoke.yml`
- `supabase/migrations/0936_identifier_document_filter.sql` (function signature)
- PyPI JSON API for `llama-index-core`, `PyICU`, `regex` (versions, upload dates, dependency lists); `gsd-tools query package-legitimacy check`

### Secondary (MEDIUM confidence)

- [OpenAI community: the embedder default is base64](https://community.openai.com/t/embedder-encoding-format-default-is-base64-not-float/932616) and [openai-node `embeddings.ts` at 4.96.2](https://unpkg.com/openai@4.96.2/src/resources/embeddings.ts) (search summaries)
- [AWS App Runner pricing](https://aws.amazon.com/apprunner/pricing/), [Azure Container Apps pricing](https://azure.microsoft.com/en-us/pricing/details/container-apps/), [Railway pricing plans](https://docs.railway.com/pricing/plans), [Koyeb pricing FAQ](https://www.koyeb.com/docs/faqs/pricing), [Fly.io regions](https://fly.io/docs/reference/regions), [Fly.io 2026 pricing update](https://fly.io/pricing-update/), [Cloud Run pricing](https://cloud.google.com/run/pricing), [Vercel Python bundle limit](https://vercel.com/changelog/python-vercel-functions-bundle-size-limit-increased-to-500mb), [Vercel Python bytecode cold starts](https://vercel.com/changelog/python-function-bundles-now-include-precompiled-bytecode), [Heroku regions, third-party listing](https://getdeploying.com/heroku) (search summaries, not opened directly)

### Tertiary (LOW confidence)

- Network round-trip estimates, cold-start figures, memory sizing, LlamaIndex module behaviour: training knowledge, listed in the Assumptions Log

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH. Everything needed for stages 1 and 2 is already pinned in the repository.
- Stage 1 path and harness: HIGH. Read from source; the two `phase_compare` extensions and the seam are small and have precedents.
- Stage 2 token and boundary: HIGH for the wire format; MEDIUM for the claim list (a proposal).
- Stage 3 and 4 design: MEDIUM. The feature table is from source; the split of responsibilities is a recommendation with two owner decisions attached.
- Stage 5: MEDIUM. The `ship_check` finding is certain; the live measurement design depends on what the log stores (A12).
- Hosting: LOW. Re-check at the checkpoint.
- Pitfalls: HIGH for those derived from code (1 to 7, 12); MEDIUM for the rest.

**Research date:** 2026-12-02
**Valid until:** 2027-01-01 for the code facts (re-read by symbol if `src/lib/rag/v2/` or `eval/harness/` changed); 7 days for hosting prices and package versions
