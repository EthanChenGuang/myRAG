---
gsd_state_version: "1.0"
milestone: v5.0
status: executing
stopped_at: 2026-12-01 state sync on ci/merge-train-61 (main after train 60 + exec/06.2-gap); 865/934 plans have a SUMMARY on the train, 69 none (37 are the new Phase 05.4 plans, 10 the 05.3 carry-forward plans); see Current Position
last_updated: "2026-12-22T14:20:47.221Z"
state_head: ba94f0899407a7ad3ad72d0047e758ec56c30e2f
progress:
  total_phases: 28
  completed_phases: 14
  total_plans: 965
  completed_plans: 865
package_legitimacy_03_1_04:
  approved_at: 2026-11-24
  lock_commit: 3e83978e482f67da5ce6d463f39251f3e21e8bf4
  pdfplumber: 0.11.11
  pdfminer_six: 20260107
  ray_data: 2.60.1
last_activity: 2026-12-02
current_phase: "06.2"
current_phase_name: Query Layer Additions (4.3, 5.2.1, 6.2, 6.3, 7 still open; see Current Position)
last_activity_desc: Phase 06 gap closure 06-47..06-58 and the 06-50 live re-measurement on exec/06-gap-46
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-11-22)

**Core value:** Questions the knowledge base can answer get correct answers with accurate citations; questions it cannot answer get an explicit "I don't know". Both are proven by eval scores.
**Current focus:** Phase 08 — Python Retrieval Service

## Current Position

- **Phase 05.4 (2026-12-03):** all 37 plans executed with SUMMARYs on branch `exec/05.4` (not yet on a merge train); verification `05.4-VERIFICATION.md` 5/5 success criteria, SEC-14..SEC-18 satisfied; owner accepted AM-1 under spec_version 1 ("接受", 2026-12-03). L2 and L2S gates of record passed (2 ledger lines); decision record `eval/decisions/05.4-injection-layer2.json` (gate_passed, named configuration sec-layer2, shipped defaults unchanged). Live spend ~10.2 USD.

State sync 2026-12-01 (train 60). Source of truth: `*-SUMMARY.md` existence on `ci/merge-train-60` (train 59b plus the 11 train-60 branches) against the PLAN.md files there (925). Train 59 sync: 847/878 on main 3330cc6d (train 58). Phase counts are in ROADMAP.md Progress.

- **Phase 06 gap closure after 06-46 (2026-12-02, branch `exec/06-gap-46` @ head of this commit; not merged, no PR):** 06-47, 06-48, 06-49, 06-51, 06-54, 06-57, 06-58 and 06-50 have SUMMARYs. 06-50 ran (owner start words in the executing session): two valid live runs, 226 calls, ~102k tokens; G1, G3, G4 pass, G2 fails (compound split_share 0.258/0.226 < 0.80) → decompose stays_out; expand no_verdict (8 calls). Registrations: 06-51 timeout rule `6f6e0e64` (+ Amendments 2, 3; stats sha 7f5af7bf…, rule sha 8d959daa…); 06-50 `454e4c4bb`. Owner decisions A-12..A-21, orchestrator decisions A-22, A-23 in 06-CONTEXT.md. Open: 06-52 (owner setup + `START 06-52 DEPLOY PROBE` / `START 06-52 DUB1 CALLS`), 06-55, 06-53, 06-56; planner follow-up for the 06-54 over-correction (G2). Handoff: `.planning/phases/06-query-layer-llamaindex-langchain/.continue-here.md`.
- **SUMMARY on train 60 (856/925; main 847/878):** Phases 1, 2, 3.1, 3.2, 3.2.1, 4, 4.1, 4.1.1, 4.2, 5, 5.1, 5.1.1, 5.5 and 6.1 have a SUMMARY for every plan; the rest are partly done. A SUMMARY does not mean live checks passed (03.1-53 partial, 03.1-54 blocked, 05-26 partial, 05.1.1-23 halted, 05.1-18 and 05.1-25 skipped by owner, 04.1-09 closed-not-flipped, 04-43 live calibration open, 05.5 owner live checks open).
- **Done, pending merge (not shipped):** none. No plan without a SUMMARY on main has one on an `exec/*`, `verify/*` or `quick/*` branch.
- **No SUMMARY on train 60 (69):** 03.1.1-15, 03.3-26, 04.3-54, 04.4-15, 05.2-40, 05.2.1-25, 05.3-49, 50, 53..69 (60..69 are the checked carry-forward plans), 06-46, 06.2-33, 06.3-25, 26, 07-32, 33, 50. Train 60 closed 03-48 follow-ups, 06.2-13, 07-22, 23, 26, 29 and 07-56.
- **Prod state (from `origin/ops/owner-actions` handoff, not verified here):** migrations applied through train 36 (and train 37 on 2026-11-27 ~20:10 UTC per the owner queue); `rag_access_group_settings.enforced = false`. Anything later: unknown.
- **Phase 3.2 owner approvals (2026-11-25, given in advance):** 03.2-36 approved: python-docx 1.2.0, lxml 6.1.3 and defusedxml 0.7.1 as direct dependencies of the `hidden-text` extra, at the versions already in rag-sidecar/uv.lock. Any other version or package stops and asks again. 03.2-65 approved: the orchestrator applies migrations 0801–0810 to the live project itself through the Supabase tools when the plan is reached. 03.2-53: approved to proceed, but its items need real-world inputs (a LlamaCloud key, real scanned zh/it pages, a real terminal, and native-speaker reviewers). No script or model may mark golden items reviewed, so those items are recorded as not done until the owner supplies them.
- **Owner rules (2026-11-25):** free options first, ask before paying; give a direct link whenever a key or dashboard setting is needed; merge trains go to main through PRs and merge automatically when the 8 checks pass; phases 3.1.1, 3.2, 4.1, 4.1.1, 4.2, 4.3, 5.1.1, 5.2, 5.3, 6.1 and 6.2 are held until the planning session releases them.
- **Phase 05.5 Source links (2026-11-30):** 12/12 plans have a SUMMARY on `exec/05.5-12` @ `a819c077`. Gates G-01..G-09 pass on fixtures (`05.5-GATES.md`). Phase review: `05.5-REVIEW.md` 0 critical / 2 warning (host on refuse Location; 5-tenant batch cap), `05.5-SECURITY.md` SECURED, `05.5-UAT.md` partial (7/13 fixture pass, 6 owner-live blocked). Not merged/deployed. Next: train-builder merges to main; deploy with `NEXT_PUBLIC_RAG_SOURCE_LINKS=false`; owner live checks in `05.5-GATES.md`. Legacy PROD docs: no link until re-import (D-09).
- **Live DB order for operators:** migrations through 0425 (pgvector must be in `public`; run 0425's header dry-run query first), then 0501–0502, 0601–0603 (re-run 0410 after 0603), 0701–0703.

## Performance Metrics

**Velocity:**
- Total plans completed: 0
- Average duration: -
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

**Recent Trend:**
- Last 5 plans: -
- Trend: -

*Updated after each plan completion*
**Per-Plan Metrics:**

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|
| Phase 01 P01 | 7min | 2 tasks | 16 files |
| Phase 01 P02 | 15min | 2 tasks | 9 files |
| Phase 01 P03 | 6min | 2 tasks | 8 files |
| Phase 01 P04 | 20min | 2 tasks | 9 files |
| Phase 01 P05 | 5min | 2 tasks | 18 files |
| Phase 01 P06 | 12min | 2 tasks | 9 files |
| Phase 01 P07 | 12min | 2 tasks | 6 files |
| Phase 01 P08 | 10min | 2 tasks | 8 files |
| Phase 01 P09 | 8min | 2 tasks | 6 files |
| Phase 01 P10 | 15min | 2 tasks | 5 files |
| Phase 01 P11 | 15min | 2 tasks | 6 files |
| Phase 01 P12 | 8min | 2 tasks | 9 files |
| Phase 01 P13 | 14min | 2 tasks | 7 files |
| Phase 01 P14 | 20 min | 2 tasks | 11 files |
| Phase 01 P15 | 25min | 3 tasks | 7 files |
| Phase 01 P16 | 10min | 2 tasks | 3 files |
| Phase 01 P17 | 5min | 3 tasks | 8 files |
| Phase 01 P18 | 35min | 2 tasks | 10 files |
| Phase 01 P19 | 25min | 2 tasks | 13 files |
| Phase 01 P20 | 20min | 2 tasks | 9 files |
| Phase 01 P21 | 6min | 2 tasks | 6 files |
| Phase 01 P22 | 12min | 2 tasks | 7 files |
| Phase 02 P01 | 25 min | 3 tasks | 9 files |
| Phase 02 P03 | 9 min | 2 tasks | 9 files |
| Phase 02 P05 | 5 min | 2 tasks | 6 files |
| Phase 02 P02 | 12 min | 2 tasks | 13 files |
| Phase 02 P04 | 8 min | 2 tasks | 14 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:
- [02-11] Eval refusal is `refusalCandidate` with reason `no_relevant_context`; a route that passes `trace` owns `finishTrace`; `stage_status` is part of RagTrace; pipeline error or incomplete assembly in eval is HTTP 500.
- [02-12] Chat route resolves scope before the stream (403/503 JSON); retrieval error or degraded-without-documents streams a localized "knowledge base temporarily unavailable" error part; org owner without a member row is backfilled by `repairOwnerMembership` only when `organizations.owner_id` matches.
- [02-14] Embed tenant comes only from `RAG_EMBED_TENANT`; a body naming another workspace gets 403; unconfigured/unknown/unavailable tenant or retrieval error streams the localized unavailable part (language from Accept-Language); embed context now uses the chat assembly format (snapshot regenerated, differences listed in 02-14-SUMMARY).
- [02-16] Voice payload travels in `RetrievalResult.voice`; voice-rag maps error/degraded-without-results to 503, empty to `{results: []}`; scope doc lookup capped at 500, chunk queries batched by 100. Gap fix: single-tenant tokens carry a signed `act` claim and voice-chat saves under it; body user ids are ignored.
- [02-17] Voice agent sends `x-rag-scope-token`; one active user per agent (guard covers connect/disconnect handlers); a failed KB turn is spoken but not stored.
- [02-18] Media profile = embed, search (k=10, threshold 0.3, admin client), assemble, scoped by `resolveTenantScope`; `rag_status` added to media responses.
- [02-13] `refs` is an optional stage (5000 ms, skip on failure = degraded); out-of-scope and nonexistent document ids are both ignored and logged under `[RAG Tenant]`; the no-query overview fallback searches only the caller's scope; retired legacy imports are gone from the chat route.
- [02-19] Eleven retired retrieval modules and `searchSimilarChunks` deleted; ingestion embeds through `@/lib/rag` until Phase 3; old-vs-new proofs run against frozen JSON fixtures; tsc baseline total 216.
- [02-23] Review candidates sampled by `LANGFUSE_REVIEW_SAMPLE_RATE` (default 0, 'review' prefix) carry masked query/answer on the root observation and masked context/model in metadata, tagged `review_candidate`; chat messages carry `ragTraceId` metadata through DB round trip; embed finishes its trace in `onFinish`.
- [02-20] `scripts/ci/check-rag-boundary.mjs` runs in pr-smoke; rules are an appendable `RULES` array (03-04 adds the single-writer rule); mint-scope rule restricts only the `mintScope` binding outside `src/lib/rag/tenant/`.
- [02-29] Chat route has 0 tsc errors; reads AI SDK v6 tool fields (`input`/`output`/`providerMetadata`); custom chunks go through `writeCustomChunk`; tool-argument logs carry key names and sizes only.
- [security] `/api/ai-to-rag` and `/api/documents/[id]` derive the user from the session and verify the tenant scope; another tenant's document id returns 404; anonymous single-tenant delete now gets 401 (deliberate).
- [02-21] `degrade` is honoured only for the eval profile and excluded from the gate's options-identity check; written to the manifest only when set; CI runs a degrade negative control with an MRR margin assertion.
- [safety] The Gmail draft→send redirect is removed from the chat and approve routes: the tool that runs is the tool the user approved. The approve-route redirect was live in the shipped app (deliberate behaviour change).
- [02-24] Latency budgets (D-21) live in `eval/config/latency-budgets.json` and are report-only; `generation` is reported but excluded from `retrieval_total`; nearest-rank p50/p95 per stage in report.md.
- [02-25] Reports slice by provenance; when approved production items of the gated split exist, `overall`/`by_language`/`by_category` use them (`gate_population`); a gate_population mismatch with the baseline is exit 2.
- [02-26] Golden set is 90 items (70 dev / 20 test) with 18 synthetic colloquial/ambiguous/typo items; baseline re-recorded (3 runs, zero variance); paired check on the 72 old items is all zero; both it/typo items fall in the test split by the frozen rule.
- [02-27] Review queue pulls `review_candidate` observations with content; a promoted item is a production `no_answer` draft (`prod-<lang>-<10 hex>`) the reviewer must complete; exit codes 0/2/4/6; Python twin of the fake Langfuse at `eval/tests/fake_langfuse.py`.
- [security] All seven audit batches S1–S6 merged except S7 (config/mcp servers); see 02-API-AUTH-AUDIT.md. Migrations to apply: `tool_execution_states.user_id`, `nango_connections` UNIQUE(connection_id). Admins must log in again (signed cookie).
- [02-22] Langfuse via OTel replay after response; tenantKey on every span; sampling hashes request id with a per-purpose prefix; masking order e-mail, IBAN, CN ID, IT CF, Luhn card, phones.

- [Roadmap]: Research's 9 phases compressed to 7 for standard granularity: ingestion + embeddings merged (Phase 3); external backends + closeout merged (Phase 7)
- [Roadmap]: Query layer ships two switchable frameworks (`RAG_QUERY_FRAMEWORK=llamaindex|langchain`, default `llamaindex`); LangChain is confined to one adapter that wraps `src/lib/rag/` as a retriever, with zod 4 isolated from the app's zod 3 (user scope change, QRY-08)
- [Roadmap]: RET-01..03 are mapped to Phase 4 (adapter contract, pgvector, shared tokenizer, backend-agnostic conformance tests); their "every backend" clauses are re-verified in Phase 7 criterion 3
- [Roadmap]: The lexical approach is fixed by RET-03 (one shared application tokenizer writing `lexical_text`); Node.js 22 is fixed by PIPE-10 and enforced in Phase 2
- [Roadmap]: Phases 5 and 6 can run in parallel after Phase 4
- [Phase 01]: 01-01: contract tests for gen-zod use node:test in scripts/tests/*.node-test.mjs (outside vitest globs)
- [Phase 01]: 01-01: npm ci needs --ignore-scripts in sandbox (onnxruntime-node CUDA postinstall 404)
- [Phase 01]: 01-02: chunk embeddings use raw chunk text (as process-document does); PGRST116 406 is not counted as a fake-edge error
- [Phase 01]: 01-02: fake edge supports limit param on table reads (chat route uses it); all other params rejected and recorded
- [Phase 01]: 01-03: Golden cross-field rules (answerability, spans, multi_turn conversation) are enforced only in Pydantic; generated Zod enforces structure, enums, id pattern, quote min length and rejects chunk_id keys
- [Phase 01]: 01-04: trace kept = chunks entering the context (inherits document's kept_by when the chunk itself failed Filter 1)
- [Phase 01]: 01-04: eval route does one chunk-metadata lookup per candidate feeding both image-url merge and URL collection
- [Phase 01]: 01-05: NoiseConfig.metrics defaults to the five report metrics (false_refusal_rate lower); JudgeConfig.temperature required and bounded ge=0 le=0 so Zod enforces the pin
- [Phase 01]: 01-06: freeze_splits overrides split of new ids with the rule-assigned split and raises only when an existing manifest id disagrees; manifest written only when new ids are added
- [Phase 01]: 01-07: English fixture corpus kept plain and untuned; image document loads as warehouse-floorplan.png (filename from fixture-meta)
- [Phase 01]: 01-09: vitest only collects tests/**/*.test.ts; node:test .mts files stay outside npm test
- [Phase 01]: 01-10: request_options normalized with nulls before hashing; run_config_hash excludes golden_path, run_id, created_at, git_sha
- [Phase 01]: 01-11: check-config manifest seeded by measurement (64 vars, 4 managed, 44 legacy with gaps); knownGaps limited to the four tracked locations
- [Phase 01]: 01-12: secret under 32 chars is treated as unset (503); probe exemption is exact-match /health and /ready only
- [Phase 01]: 01-13: aggregate returns a dict keyed by EvalReport field names and only supports k_values (5, 10); a refused trace scores zero hits; score_items raises on missing or duplicate traces
- [Phase 01]: 01-14: stub generator records generator_model stub/extractive-v1 so stub and live traces never share a config hash
- [Phase 01]: 01-14: eval answer prompt replicates the chat route's env-configured branch and is tied to it by a source-reading sentinel test
- [Phase 01]: 01-15: fixture golden set is 72 items (24 per language) with per-language no_answer items 001-002 near-miss and 003-004 out-of-domain; every gold quote matches exactly one chunk
- [Phase 01]: 01-16: categories-report-only statement is a fixed line in report.md; notes carry only the zh Filter 1 quirk
- [Phase 01]: 01-18: Judge provider rejections (credentials, temperature 0, structured output) raise JudgeFatalError and exit 4 instead of being recorded as per-item judge_error
- [Phase 01]: 01-18: build_ragas_live verifies Ragas sends temperature 0 because Ragas rewrites it to 1.0 for recognized reasoning-model ids
- [Phase 01]: 01-19: Claude drafting sends no temperature and no forced tool_choice (claude-sonnet-5-5 rejects both); tool input validated with DraftedItemBatch
- [Phase 01]: 01-19: Ragas style/length/persona recorded in a gitignored <out>.notes.json sidecar instead of a new GoldenItem field
- [Phase 01]: 01-20: allow-spread relaxes only metric-value check; run_config_hash must always match across baseline runs
- [Phase 01]: 01-20: gate data mismatch (exit 2) covers golden, corpus and embedder identity only; live baselines must live under eval/golden/private
- [Phase 01]: 01-21: null and default cases live as named variants in samples.json so Pydantic and Zod validate the same Python-built values
- [Phase 01]: 01-22: gh could not resolve action releases; pinned checkout@v4, setup-node@v4, setup-uv@v5, upload-artifact@v4 (confirm on first GitHub run)
- [Phase 01]: 01-22: every CI job running eval pytest or the harness syncs eval with --locked --all-extras, enforced by scripts/ci/check-workflows.py
- [Phase 02]: Root tsconfig excludes voice-agent and baileys-whatsapp and allows .mts import extensions; a per-file tsc ratchet (baseline 231 with route types) is the interim gate until plan 02-36
- [Phase 02]: voice-agent and baileys-whatsapp both install cleanly and type-check at 0 errors; both are ratcheted in the sibling-types CI job (baileys via Corepack Yarn 4 --immutable --mode=skip-build)
- [Phase 02]: RAG_VOICE_TOKEN_ prefix and RAG_EMBED_TENANT excluded from eval pins; RAG_PIPELINE, RAG_DISABLED_STAGES, RAG_STAGE_TIMEOUTS pinned at legacy/empty for parity runs
- [Phase 02]: check-config NAME_PATTERN covers LANGFUSE_*; new Phase 2 env vars land in all five places in plan 02-03 so later plans only read env.X
- [Phase 02]: 02-05: Fake edge operators are opt-in per table and column; tenant filters on documents only, or/image_url on document_chunks only
- [Phase 02]: 02-05: match_documents_by_workspace does not check membership, so (O, B) returns O chunks; the application layer must enforce the organization_members gate
- [Phase 02]: 02-06: characterization snapshots (embed/voice/chat) change only via UPDATE_CHARACTERIZATION=1; switch plans list every snapshot diff as intended; frozen chat assembly oracle verbatim from 172c2ad
- [Phase 02]: 02-30: RoutedTool is the exported type for routed MCP tools; transport headers go through requestInit; discovery/health/approve runtime bugs fixed
- [Phase 02]: 02-31: WhatsApp webhook uses validateWebhookSignature (401 on bad signature); signature compare must become constant-time in code review
- [Phase 02]: 02-32: embed window body built by toEmbedRequestBody on the v6 useChat
- [Phase 02]: 02-35: dynamic route handlers await Promise params; PATCH /api/user/preferences returns 401 with no user; Stripe version pinned by typed cast
- [Phase 02]: 02-07: runRetrieval equals enhancedRetrieveChunks on all 72 golden questions; scopeKey s:default|u:<id>|o:<id>; RPC errors raise RetrievalBackendError in the re-homed search; 02-20 must forbid importing mintScope outside src/lib/rag/tenant/ and tests
- [Phase 02]: 02-33: Folder imported from @/types/folder; SidebarState.searchQuery added for UPDATE_SEARCH_QUERY
- [Phase 02]: 02-34: semantic chunker maxTokens ReferenceError fixed (Phase 3 must re-measure chunking on oversized branches); v6 tool-part envelopes unwrapped with legacy fallback; Chat.folder_id is string | null
- [Phase 02]: 02-08: config-disabled stages are `disabled`, never degrade the result; RPC errors keep reason `backend_error`; whoever creates the trace collector calls finishTrace; RagDeps.ragEnv() is the injectable config source
- [Phase 02]: 02-09: post_filter and assemble run for chat, embed and eval (not voice or media); status `empty` with candidates present uses reason `no_relevant_context`; strict refusal needs refusalCandidate AND status empty; PostgREST URL length for 100 ids still a live check
- [Phase 02]: 02-10: resolvers lowercase ids after the UUID check (mintScope unchanged); embed scope from server config, raw body compared before schema strip; voice org tokens must carry uid; org owners without an organization_members row get 403 — 02-12 must backfill or repair first
- [Phase 02]: 02-15: LiveKit identity and room (myrag-voice) are server-assigned; any other `user-` participant means 409 voice_busy; deploy voice agent (02-17) before the app
- [Phase 02]: Node engines pinned to ^22.12.0 (not >=) so Vercel stays on Node 22
- [Phase 02]: Paired statistics take slice membership from gate-split report items and one fixed-seed RNG per (slice, metric) cell; all_zero needs at least one cell with data

### Pending Todos

None yet.

### Blockers/Concerns

- [Env]: No live vendor keys or Supabase project. The Docker CLI is present but its daemon is not running, and only the `psql` client is installed. DB-backed tests need CI service containers or an in-process Postgres with pgvector; real-key steps are each phase's **Live verification** items.
- [Docs]: PROJECT.md (Active query-layer item, Key Decisions row) and REQUIREMENTS.md Out of Scope ("LangChain (any layer)") still say no LangChain. The QRY-06 rewording and the QRY-08 text are pending from the coordinator.
- [Phase 1]: Golden-set curation effort; Ragas zh/it adaptation; DeepEval/Ragas telemetry variable names unverified; the Pydantic-to-Zod generator must target the app's Zod 3.
- [Phase 3]: Docling OCR on scanned zh/it; Qwen3 host details (dimension parameter, `input_type` vs manual prefix); `halfvec` HNSW build cost.
- [Phase 4]: Voyage `rerank-3` ID and zh/it quality vs `rerank-2.5`; real thresholds need the real golden set.
- [Phase 5]: Deepest uncertainty: whether AI SDK v6 Anthropic Citations survive streaming with tools/MCP/webSearch (spike first); Vectara host, limits and retention.
- [Phase 6]: `@langchain/core` zod 4 isolation from the app's zod 3; LangChain HyDE has no stock retriever and is a port.
- [Phase 7]: Weaviate hybrid inside a tenant and Chinese tokenizer availability on Cloud; Qdrant per-prefetch filters; drain worker under the 60 s cap.

**Sync 2026-11-27 blockers (sources in 261127-sync-SUMMARY.md):**

- **Needs the owner (auto=false or HOLD):**
  - No SUMMARY yet, `autonomous: false` (17; 06.3-24, 04.3-53 and 05.2-39 closed by evidence 2026-11-28 on exec/close-done-live; 06.2-19 closed 2026-11-28 on exec/06.2-19-t1, Task 1 test plus Task 2 PROD log 0eb347227): 03.1.1-15, 03.3-26, 04.3-54, 04.4-15, 05.2-40, 05.2.1-25, 05.3-49, 05.3-50, 06-46, 06.2-13, 06.2-33, 06.3-04, 06.3-15, 06.3-25, 07-32, 07-33, 07-50. Owner queue marks 06-46 and 06.3-04 as unblocked owner checkpoints. 04.2-33 (`autonomous: false`) is done on train 40 only, live traffic blocked (`handoffs/04.2-33-live-blocked.md` on exec/04.2-33).
  - `autonomous: false` with a SUMMARY on main (27, live steps may remain; status of each unknown unless listed above): 03-05, 03-48, 03.1-04, 03.1-53, 03.1-54, 03.2-36, 03.2-53, 03.2-65, 03.2.1-02, 03.2.1-05, 04-43, 04.1.1-13, 04.1.1-15, 04.2-23, 04.2-25, 04.2-26, 05-05, 05-10, 05-26, 05.1-18, 05.1-23, 05.1.1-23, 05.2-15, 06-22, 06.1-01, 06.1-19, 07-01.
  - HOLD (owner handoff, 2026-11-27): release gate step H-3 and the first promote-production run held until the release gate passes without OpenAI and OpenRouter has credit. No plan carries a HOLD marker in its PLAN.md; unknown beyond the handoff text.
- **Eval database behind main:** the eval Supabase project stopped at train 34 (owner queue item 28: catch-up paused after train 34, trains 35-37 remain). Whether trains 35-39 have since been applied there: unknown. Config UI walkthroughs (04.1.1-13, 04.2-23, 04.2-26) wait for it.
- **Before access groups are switched on (security, all three must land first):**
  - `0984_review_items_access_sets.sql` (review-queue enqueue and mining carry access_sets): on ci/merge-train-38/39/40, not on main; prod: unknown (handoff records through train 36/37 only).
  - `1010_attribute_resolver_access.sql` (attribute resolver takes the access filter; `rag_access_readiness()` ready after it): on train 39/40, not on main.
  - `0986` (review writers `rag_review_items_enqueue` and `rag_review_items_enqueue_re_review` carry access_sets): only on `exec/quick-review-writers-access` (261127-rwa), and the number collides with `0986_tenant_doc_types_access.sql` on `exec/quick-doc-types-access`. The review-writers migration must be renumbered before merge; the new number is not chosen yet (unknown). Apply 0986 after 0967, 0974 and 0984, then re-run 0410.
  - Until these land, review items from restricted documents can be read by every expert of the tenant when access is enforced. Enforcement is off on prod today.
- **06.2 switches not read in `src/lib/rag/deps.ts`:** none of the twelve 06.2 switches reach `readRagEnvInput` (06.2-18 SUMMARY: "RAG_SCOPE_GATE is not yet passed from process.env into readRagEnvInput"; checked at train 39: no RAG_SCOPE_GATE or RAG_MODEL_ROUTING reference). Owned by 06.2-32 per the owner; note 06.2-32-PLAN.md lists no deps.ts in `files_modified`, so the plan needs that file added before it runs. Until then every 06.2 switch is off in production whatever the env says.

### Quick Tasks Completed

| # | Description | Date | Commit | Directory |
|---|-------------|------|--------|-----------|
| 261126-w4x | Add RAG_HISTORY_NOT_EVIDENCE switch for RAG turns | 2026-11-26 | b9418d11 | [261126-w4x-add-rag-history-not-evidence-switch-for-](./quick/261126-w4x-add-rag-history-not-evidence-switch-for-/) |
| 261127-acc | Attribute resolver takes the access filter (1010); done, pending merge (train 39 only) | 2026-11-27 | unknown | [261127-acc-attribute-resolver-access](./quick/261127-acc-attribute-resolver-access/) |
| 261127-ras | Review items carry access_sets (0984); done, pending merge (train 38 on) | 2026-11-27 | unknown | [261127-ras-review-items-access-sets](./quick/261127-ras-review-items-access-sets/) |
| 261127-sbd | Sidebar button default; done, pending merge (train 39 only) | 2026-11-27 | unknown | [261127-sbd-sidebar-button-default](./quick/261127-sbd-sidebar-button-default/) |
| 261127-sbh | Sidebar button hide; done, pending merge (train 39 only) | 2026-11-27 | unknown | [261127-sbh-sidebar-button-hide](./quick/261127-sbh-sidebar-button-hide/) |
| 261127-tfs | RAG panel toast; done, pending merge (train 39 only) | 2026-11-27 | unknown | [261127-tfs-rag-panel-toast](./quick/261127-tfs-rag-panel-toast/) |
| 261127-sync | Sync STATE.md and ROADMAP.md to SUMMARY locations (docs only) | 2026-11-27 | see `git log` on exec/quick-state-sync | [261127-sync-state-roadmap](./quick/261127-sync-state-roadmap/) |
| 261128-hnm | Canary drain flake: Qdrant collection create race | 2026-11-28 | 68f34afd | [261128-hnm-canary-drain-flake-qdrant-collection-cre](./quick/261128-hnm-canary-drain-flake-qdrant-collection-cre/) |
| 261128-r43 | Access sentinel: rag_language_add_candidates EXEMPT; retroactive (Train 43 (PR #144)) | 2026-11-28 | 22e72740 | [261128-r43-access-sentinel-language-add-candidates](./quick/261128-r43-access-sentinel-language-add-candidates/) |
| 261128-r44a | Access sentinel: rag_lexical_rerank_stats EXEMPT; retroactive (Train 44 (PR #145)) | 2026-11-28 | e05203fa | [261128-r44a-access-sentinel-lexical-rerank-stats](./quick/261128-r44a-access-sentinel-lexical-rerank-stats/) |
| 261128-r44b | Access sentinel: rag_purge_image_url_hashes EXEMPT; retroactive (Train 44 (PR #145)) | 2026-11-28 | 8aa0cdbb | [261128-r44b-access-sentinel-purge-image-url-hashes](./quick/261128-r44b-access-sentinel-purge-image-url-hashes/) |
| 261128-r44c | TS2698 in lexical-stats-compact-guard test; retroactive (Train 44 (PR #145)) | 2026-11-28 | af42c250 | [261128-r44c-typecheck-lexical-stats-compact-guard](./quick/261128-r44c-typecheck-lexical-stats-compact-guard/) |
| 261128-r44d | phase53-migrations harness leaves 1013 out; retroactive (Train 44 (PR #145)) | 2026-11-28 | 5035e896 | [261128-r44d-phase53-migrations-harness-1013](./quick/261128-r44d-phase53-migrations-harness-1013/) |
| 261128-r44e | backend-canary drain failure names leftover outbox rows; retroactive (Train 44 (PR #145)) | 2026-11-28 | a081fff4 | [261128-r44e-canary-drain-failure-report](./quick/261128-r44e-canary-drain-failure-report/) |
| 261128-r44f | D-57: Phase 5.3 reference and q62 report re-recorded; retroactive (Train 44 (PR #145)) | 2026-11-28 | 35ce5dcc, 19262a11 | [261128-r44f-d57-phase53-reference-q62-report](./quick/261128-r44f-d57-phase53-reference-q62-report/) |
| 261128-r44g | D-32: XLG-01 pins its eval similarity floor to 0.1411; retroactive (Train 44 (PR #145)) | 2026-11-28 | 7af219b8 | [261128-r44g-d32-xlg01-pins-eval-floor](./quick/261128-r44g-d32-xlg01-pins-eval-floor/) |
| 261128-t47a | Groundedness timeout test waits for the request before the fake timer fires (Train 47 (PR #147)) | 2026-11-28 | a39ac100 | [261128-t47a-groundedness-timeout-test-race](./quick/261128-t47a-groundedness-timeout-test-race/) |
| 261128-t48a | Merge train 48 conflict resolutions (STATE, agents-guide test, 06.2 planning tails) | 2026-11-28 | train 48 | [261128-t48a-train48-merge-resolutions](./quick/261128-t48a-train48-merge-resolutions/) |
| 261128-t48b | Re-record the Phase 5.3 defaults reference and the q62 scope separation report after the 06.2-46 golden additions (train 48, PR #150) | 2026-11-28 | train 48 | [261128-t48b-phase53-reference-rerecord](./quick/261128-t48b-phase53-reference-rerecord/) |
| 261128-qph | Scope Next build file tracing (static config reads, no whole-project trace) | 2026-11-28 | 45d1fccd | [261128-qph-scope-next-build-file-tracing-static-con](./quick/261128-qph-scope-next-build-file-tracing-static-con/) |
| 261128-t49a | Merge train 49 conflict resolutions (STATE, config-ui Reranker label i18n beside the local idf switch, 06.2 CONTEXT) | 2026-11-28 | train 49 | [261128-t49a-train49-merge-resolutions](./quick/261128-t49a-train49-merge-resolutions/) |
| 261128-qka | zh and it copy for the Phase 4 retrieval switch box (Config UI), with the 04.4-24 IDF keys | 2026-11-28 | 9f21003e | [261128-qka-phase4-switch-i18n](./quick/261128-qka-phase4-switch-i18n/) |
| 261128-sex | Release gate judge speed: DeepEval and Ragas concurrently, judge max_concurrency 4 -> 12 | 2026-11-28 | e09a1bfc | [261128-sex-release-gate-judge-speed](./quick/261128-sex-release-gate-judge-speed/) |
| 261128-uxy | Release gate nightly_absolute in report mode (owner decision); judge_floors, pr_smoke stay enforced | 2026-11-28 | f22510a1 | [261128-uxy-nightly-absolute-release-gate-sub-gate-i](./quick/261128-uxy-nightly-absolute-release-gate-sub-gate-i/) |
| 261128-wj6 | rag-release-gate runs only by manual dispatch (push trigger removed) | 2026-11-28 | f2de7b42 | [261128-wj6-release-gate-manual-only](./quick/261128-wj6-release-gate-manual-only/) |
| 261128-wzt | nightly.yml manual-only (tier input, no schedule) | 2026-11-28 | 3222bb08 | [261128-wzt-nightly-yml-manual-only](./quick/261128-wzt-nightly-yml-manual-only/) |
| 261129-h2b | judge-calibration workflow manual-only | 2026-11-29 | 8d3e2559 | [261129-h2b-judge-calibration-workflow-manual-only](./quick/261129-h2b-judge-calibration-workflow-manual-only/) |
| 261128-ues | PROD add Italian: it baseline (fixture), plan/dry-run, owner-desk steps | 2026-11-28 | 679e30d1 | [261128-ues-prod-add-italian-language-baseline-plan-](./quick/261128-ues-prod-add-italian-language-baseline-plan-/) |
| 261128-w5v | General-site test corpus research (public documents and questions) | 2026-11-28 | 01dc1466 | [261128-w5v-general-test-corpus-research-public-gene](./quick/261128-w5v-general-test-corpus-research-public-gene/) |
| 261128-woi | Voice keyword fallback speed: one RPC (migration 1016, trigram indexes, access-filter fix), candidates_in/out in stage_counts | 2026-11-29 | 568c49d6 | [261128-woi-voice-keyword-fallback-speed](./quick/261128-woi-voice-keyword-fallback-speed/) |
| 261129-lgr | Eval-only voice_rank_candidates on voice-entry traces (unblocks 04.4-25); voice payload and logs unchanged | 2026-11-29 | deb66237 | [261129-lgr-voice-trace-candidates](./quick/261129-lgr-voice-trace-candidates/) |
| 261201-g6x | Phase 5.2.1 review fixes: CR-01, WR-01..WR-07 (T-54/T-55/T-SC deferred to owner) | 2026-12-01 | 0f209706 | [261201-g6x-05-2-1-review-fixes-cr-01-wr-01-07](./quick/261201-g6x-05-2-1-review-fixes-cr-01-wr-01-07/) |
| 261201-prc | Plan reconcile (docs only): SUMMARYs for 03-48 follow-ups (superseded-by-evidence), 07-22/23/26/29 (retired), 07-56 (both live projects ready) | 2026-12-01 | see `git log` on quick/plan-reconcile | [quick/plan-reconcile](./phases/) |
| 261201-hns | 04.4 verification gap closure: gates re-run on 533/681 (b FAIL, D-53a item only), record + AGENTS.md + security 20-26 + verification | 2026-12-01 | 0b2e8536 | [261201-hns-04-4-verification-gap-closure](./quick/261201-hns-04-4-verification-gap-closure/) |
| 261201-q9k | embed-queries reads RawSyntheticQuery kept rows (08.1-15 FT-DATA step 5 blocker) | 2026-12-01 | a3575323 | [261201-q9k-finetune-kept-queries-raw-rows](./quick/261201-q9k-finetune-kept-queries-raw-rows/) |
| 261201-rmo | finetune denoise command (08.1-15 P27 section 3) | 2026-12-01 | d7cdaacd | [261201-rmo-finetune-denoise-command-08-1-15-p27-sec](./quick/261201-rmo-finetune-denoise-command-08-1-15-p27-sec/) |
| 261201-kq7 | Pin the eval clock so date-relative items reproduce the committed baselines (2026-11-28) | 2026-12-01 | 1144bcfc | [261201-kq7-eval-pin-clock](./quick/261201-kq7-eval-pin-clock/) |
| 261201-uid | finetune mine --pairs-only (08.1-15 P28 section 2) | 2026-12-01 | 60fbc76d | [261201-uid-finetune-mine-pairs-only](./quick/261201-uid-finetune-mine-pairs-only/) |
| 261202-0mz | rag:backfill: retry transient rag_batch_progress reads; keep the Ray runner alive on a monitoring failure | 2026-12-02 | fa123420 | [261202-0mz-backfill-cli-retry-transient-rag-batch-p](./quick/261202-0mz-backfill-cli-retry-transient-rag-batch-p/) |
| 261203-uk9 | Citation chips inline on touch devices (global coarse-pointer button min-height) | 2026-12-03 | cdc3f232 | [261203-uk9-citation-chip-layout](./quick/261203-uk9-citation-chip-layout/) |
| 261205-24a | train76 HR-01: rag_mark_document_failed status guard (1029) | 2026-12-05 | e9c22953 | [261205-24a-train76-hr-01-mark-failed-status-guard](./quick/261205-24a-train76-hr-01-mark-failed-status-guard/) |
| 261205-4i0 | Fix HR-01: failed/advanced ingestion jobs and admin retry leave a source-deleted version deleted (migration 1030, train 77) | 2026-12-05 | 05265d256 | [261205-4i0-fix-fail-job-on-deleted-version-hr-01-tr](./quick/261205-4i0-fix-fail-job-on-deleted-version-hr-01-tr/) |
| 261207-eyf | Italian UI locale (it.ts), picker and Italian sign-in page; NEXT_PUBLIC_DEFAULT_LANGUAGE=it usable | 2026-12-07 | a5e8e645 | [261207-eyf-ui-italian-translation](./quick/261207-eyf-ui-italian-translation/) |
| 261208-gh9 | G9-C-4: ref:0-only candidates do not decide identifier_match or the rerank threshold gate | 2026-12-08 | 51d32fdfa | [261208-gh9-g9-c-4-leg-only-candidates-do-not-decide](./quick/261208-gh9-g9-c-4-leg-only-candidates-do-not-decide/) |
| 261213-oy6 | Profile-scoped dense search: partial HNSW per chunking profile behind dense_profile_scope (migration 1051), offline benchmark | 2026-12-13 | 379c6cb0 | [261213-oy6-hnsw-profile-isolation](./quick/261213-oy6-hnsw-profile-isolation/) |
| 261218-0pb | 04-56 L-1: AGENTS.md re-run rules that stopped at 1048 name 1051, 1052 and 1059 | 2026-12-18 | dae4d171a | [261218-0pb-agents-rerun-rules-1051-1052-1059](./quick/261218-0pb-agents-rerun-rules-1051-1052-1059/) |
| 261218-5ec | Correct q4 cost attribution in D-37, 04-56-SUMMARY and bench record (docs only) | 2026-12-18 | see `git log` on fix/04-56-to5-q4 | [261218-5ec-q4-cost-attribution-correction-docs-only](./quick/261218-5ec-q4-cost-attribution-correction-docs-only/) |
| 261222-ge7 | 05.2.1 gap: stated-number reader skips trailing source lines; calc-live re-measured, D-78 not recommended | 2026-12-22 | ba94f089 | [261222-ge7-calc-stated-number-reader-ignores-source](./quick/261222-ge7-calc-stated-number-reader-ignores-source/) |

### Roadmap Evolution

- Phase 3.1.1 inserted after Phase 3.1: Domain embedding model candidates (voyage-law-2/finance-2 etc.) compared on our test set; per-doc-type model selection
- Phase 4.1 inserted after Phase 4: Hybrid retrieval + rerank default on, only after calibrated refusal and a no-regression eval (Guang 2026-11-24)
- Phase 4.1.1 inserted after Phase 4.1: Domain terminology dictionary in DB, expert-maintained; query expansion, index-time synonyms, zero-result log mining
- Phase 5.1.1 inserted after Phase 5.1: Feedback loop + real domain test set (pulls EVAL-16/EVAL-17 forward): thumbs, failed-query mining into dictionary, training data and golden set
- Phase 6.1 inserted after Phase 6: Embedding fine-tuning: synthetic queries, filtering, hard negatives, MNRL, document-level split, re-embed + profile switch
- Phase 05.4 inserted after Phase 5: Prompt Injection Defense Layer 2: red-team gate registered per technique, existing switches as arms, carrier-aware rules, optional semantic detector (owner decision 2026-11-28) (URGENT)
- Phase 8 added: Python Retrieval Service: optional POST /v1/retrieve in rag-sidecar behind a runtime switch (default ts), parity with TS v2 and latency in budget at each of 5 stages (owner brief 2026-12-02)

## Deferred Items

Items acknowledged and deferred at milestone close, most recent first:

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| *(none)* | | | | |

## Session Continuity

Last session: 2026-11-24
Stopped at: Claude Code resume — 04-18, 04-20, 03-48-setup-idempotent, 03.1-25 and 03-48-sec-rpc-2 merged on trunk (see .planning/paused/exec-ledger.md). Next: 04-21+, 03.1-26+ per plan indices; live promotion of 0409/0410 is Guang/box only.
Resume file: .planning/phases/03-unified-ingestion-embedding-profiles/.continue-here.md

## Pending Human Actions (session 2026-11-23b)

- Apply on existing multi-tenant databases (or re-run `supabase/multi-tenant-setup.sql`): REVOKE EXECUTE on `match_documents_by_workspace`, `match_document_chunks_by_org`, `get_documents_by_type_slug`, `get_documents_by_type_slug_workspace` FROM PUBLIC, anon, authenticated; GRANT TO service_role. Deploy code first; every server running chat/embed retrieval needs `SUPABASE_SERVICE_ROLE_KEY`.
- Voice rollout: deploy voice-agent (Fly.io) first, then the app; roll back app first. Voice is briefly unavailable between the two.
- Production must set `WHATSAPP_WEBHOOK_SECRET`; Baileys and app clocks within 5 minutes.
- `POLAR_WEBHOOK_SECRET` must be set before the Polar webhook is used (503 until then).
- Anonymous single-tenant users lose AI titles, name extraction, TTS/STT, temporary document processing, image/video/3D generation (now require login).
- Config UI on port 3333: operator must be signed in as admin on the main app in the same browser (same host).
- Package legitimacy approval: Phase 3 (03-05: nine packages plus huggingface_hub) and Phase 3.1 (pdfplumber 0.11.11, ray[data] 2.60.1).
- Phase 3.1 sidecar worker hosting decision (default assumption: always-on, >=4 GB RAM, 2 vCPU).

- `VOICE_MAX_ACTIVE_ROOMS` (app) must equal `VOICE_AGENT_MAX_SESSIONS` (voice agent); deploy app and voice agent together (G4).
- Multi-tenant DB: apply `supabase/patches/2026-11-search-rpc-revoke-multi-tenant.sql` after the Phase 2 app deploy (G4).
- Phase 3.1 plan 04: pdfplumber 0.11.11 (+ pdfminer.six) and ray[data] 2.60.1 APPROVED by the user 2026-11-24 (fallback ray 2.60.0 only if 2.60.1 fails to resolve); plans 53/54 are live checkpoints (worker host, migrations 0351-0359, Batch API job).
- Phase 2 live checks (02-VERIFICATION.md, 11 items), new: multi-tenant upgrade dry run on a DB copy applying the patches in order; UI check that strict mode shows the "unavailable" bubble in chat and embed.
- Phase 3 plan 03-05: the user approved the ten Python packages on 2026-11-24 ("3.5 批准", the recommended option): docling 2.150.1 and docling-core 2.107.1 (each at least a week old, replacing 2.152.0 / 2.108.0), rapidocr 3.10.0, onnxruntime 1.32.0, tiktoken 0.14.0, python-multipart 0.0.34, pypdfium2 5.15.2, python-stdnum 2.2, reportlab 5.1.0, huggingface_hub 2.4.0. docling 2.150.1 pulls docling-slim 2.150.1 (same release).

## Current position 2026-12-16

Note added 2026-12-16; the sections above are unchanged history and stop at 2026-12-01.

- Trunk: `main` at `2a31f3ac`; merge trains 102b and 103 are merged.
- In flight: plans 08.1-40, 10-14, 11-11, 06-53/06-56 and the lexical-scale-gate work.
