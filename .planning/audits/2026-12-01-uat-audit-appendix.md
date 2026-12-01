# 附录：audit-uat 原始条目（2026-12-01）

来源：main 的 `gsd-tools query audit-uat`，叠加 origin/verify/* 上 main 缺少的 VERIFICATION 文件（03.1.1、03.2、03.2.1、03.3、04.1、04.1.1、04.2、04.3、05.1.1、05.2、05.3、06.2）。
合计 151 项 / 25 个文件。状态列是 CLI 原样输出；主报告里的“已过期 / 可关闭”判断见正文。

## Phase 01 — 01-VERIFICATION.md (human_needed)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | Docker image build and run: `docker build -t rag-sidecar:local rag-sidecar`; `docker run --rm -p 8000:8000 rag-sidecar:local`; curl /health and /ready; repeat with -e RAG_SIDECAR_SECRET=<48 random chars> and curl -H 'x-sidecar-secret: <same>' /v1/info; `docker |
| 2 | human_uat | human_needed | First real CI run: push a branch, open a PR, confirm every pr-smoke job is green (ts, schema-parity, python, eval-smoke, gate-negative-control, docker-build); then trigger nightly via workflow_dispatch before and after adding OPENROUTER_API_KEY and OPENAI_API_ |
| 3 | human_uat | human_needed | Live judge tier: with real OPENROUTER_API_KEY and OPENAI_API_KEY run `npx tsx eval/harness/run-nightly.mts --generator live --out eval/out/nightly-live` then `uv run --directory eval python -m rag_eval.judge.run --traces eval/out/nightly-live/traces.jsonl --go |
| 4 | human_uat | human_needed | Real-knowledge-base golden drafting and review: with ANTHROPIC_API_KEY, OPENROUTER_API_KEY, OPENAI_API_KEY and a real Supabase workspace run `uv run --directory eval python -m rag_eval.draft --source supabase --org <org-uuid> --out eval/golden/private/golden-v |
| 5 | human_uat | human_needed | Live baseline: with RAG_EVAL_ENDPOINT_ENABLED=true, RAG_EVAL_SECRET and RAG_EVAL_ALLOWED_SCOPES on a deployment and the reviewed real golden set, run `RAG_EVAL_SECRET=<secret> uv run --directory eval python -m rag_eval.baseline record --runs 3 --base-url <http |
| 6 | human_uat | human_needed | Prohibition review (01-02/01-04): 'MUST NOT edit today's retrieval or generation code ... byte-identical to commit 325a2c9', expected: Human accepts. Observed satisfied now: `git diff --stat 325a2c9 HEAD` over src/app/api/chat/route.ts, src/lib/enhanced-rag-re |

## Phase 02 — 02-VERIFICATION.md (human_needed)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | Live tenant resolution on a real Supabase project, single-tenant and multi-tenant: personal, organization member, non-member (403 before stream), owner without a member row (repaired), anonymous (no_tenant leads to strict refusal); embed with RAG_EMBED_TENANT  |
| 2 | human_uat | human_needed | Multi-tenant upgrade on a copy of an existing database: apply 2026-11-security-review-multi-tenant.sql, deploy the app, then 2026-11-search-rpc-revoke-multi-tenant.sql; check that chat/embed/voice still retrieve and that an anon-key call to match_documents_by_ |
| 3 | human_uat | human_needed | Strict mode, web search off, knowledge base made unreachable (or RAG_DISABLED_STAGES=assemble) in the chat UI and the embed widget, expected: The chat shows a warning bubble with the localized 'knowledge base is temporarily unavailable' text, never '# Informat |
| 4 | human_uat | human_needed | Live voice session with the deployed voice-agent: start a session, ask a knowledge-base question, check that x-rag-scope-token reaches voice-rag (logs); join the same room with a second token or identity (it is removed); open VOICE_MAX_ACTIVE_ROOMS+1 concurren |
| 5 | human_uat | human_needed | docker build voice-agent (node:22-slim) and connect to LiveKit; confirm the Vercel project runs Node 22 and a preview build passes with ignoreBuildErrors false; deploy app and agent together as README_VOICE_INTEGRATION.md now describes, expected: Image builds, |
| 6 | human_uat | human_needed | Legacy parity on the real golden set: npm run test-rag -- --base-url <deployment> --baseline <live baseline>, expected: Gate PASS within the noise band, why_human: Needs live Supabase, embeddings and keys |
| 7 | human_uat | human_needed | Langfuse Cloud: LANGFUSE_ENABLED=true, sample rate 1 on a preview; check one trace renders as root plus one span per stage (the root has a fabricated parent span id, IN-04), the message's ragTraceId matches, and [RAG Trace] appears when the endpoint is unreach |
| 8 | human_uat | human_needed | Review queue and online judge with real keys: LANGFUSE_REVIEW_SAMPLE_RATE > 0, run python -m rag_eval.review_queue pull and the nightly online-judge job; with self-hosted Langfuse, check whether POST /api/public/scores answers 200 (treated as fatal today, IN-0 |
| 9 | human_uat | human_needed | Embed widget on a third-party page: RAG_EMBED_TENANT unset in a multi-tenant preview shows the generic error bubble; set, a normal answer streams; the embed window greeting renders, expected: Generic error text with no reason; normal streaming otherwise, why_h |
| 10 | human_uat | human_needed | Anonymous and new-login UX: an anonymous single-tenant user hits title, audio POST (read aloud) and extract-name (now 401); image, video and 3D generation need a session; admins must log in again (the cookie is bound to the Supabase session); the config UI wor |
| 11 | human_uat | human_needed | Run pr-smoke and nightly on a GitHub runner (all tests/*.test.mts, voice-agent job, negative control with exit 10), expected: Green; the negative control fails as designed, why_human: Runner-only |

## Phase 03 — 03-46-VERIFICATION.md (human_needed)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | Run profile-compare harness once on fixtures (Task 2 automated verify), expected: eval/out/compare/comparison.json passes EmbeddingProfileComparison validation; jq '.profiles / length >= 1', why_human: Not executed in this read-only verifier run; no pytest/sub |

## Phase 03 — 03-VERIFICATION.md (human_needed)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | URGENT (live, cross-tenant): apply 0409, 0410 and 0411 (plus the other post-0351 migrations listed in 03-48-SUMMARY) to the live project, then check has_function_privilege('anon', ...) and ('authenticated', ...) for match_document_chunks_by_org, match_document |
| 2 | human_uat | human_needed | SC6 retrieval half: run the ingest golden set (eval/fixtures/ingest/golden-ingest.jsonl) on a real embedding profile (openai-3-small at least, then voyage/qwen) and read item ingest-contract-exception-zh, expected: recall@5 = 1 for ingest-contract-exception-zh |
| 3 | human_uat | human_needed | SC4 live: build the Docling sidecar image (docker build --target docling rag-sidecar), parse real scanned Chinese and Italian PDFs, record docker stats peak memory (03-48 T2.2), expected: parser_used=docling, OCR text in zh/it, every table chunk starts with th |
| 4 | human_uat | human_needed | SC5/SC8/SC10 live: re-embed the live corpus into voyage-4-large and qwen3 profiles, build the halfvec HNSW index, run the profile comparison on the real golden set per language pair, activate the winner and roll back; check DeepInfra-direct vs OpenRouter cosin |
| 5 | human_uat | human_needed | SC2 live: sync a real Nango connection and do a Config UI upload as a signed-in admin with RAG_INGEST_PIPELINE=unified, expected: documents.source = nango / config_upload, chunks carry the same metadata as the fixture parity test, the original lands under the  |
| 6 | human_uat | human_needed | SC1/SC7 UI: in the chat knowledge-base upload, pick a type per file starting from the admin default; in the Config UI, set tenant and per-source defaults, then release and delete a quarantined fixture document, expected: Picker shows the admin default and can  |
| 7 | human_uat | human_needed | Decision (security posture, see WARNING W1): may the uploader of a quarantined document release it themselves through a direct PostgREST UPDATE?, expected: Either accept (quarantine guards ingestion, not malicious authenticated writers, who can already insert  |

## Phase 03 — deferred-items.md (unresolved)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | deferred | unresolved | 03-41: documents.content stays empty under unified ingestion, which the legacy retrieval relevance filter reads. status: open - Found by the ingest-mode eval run: recall@5 0.273 against 0.519 for the same corpus as pre-cut rows. Setting `documents.content` to  |

## Phase 03.1 — 03.1-VERIFICATION.md (gaps_found)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | 03.1-53 Task 1: choose the sidecar worker host (always on, 1 machine, >= 4 GB RAM / 2 vCPU, secrets set, RAG_INGEST_WORKER=on), expected: Host decision recorded, why_human: Human decision (A-5) |
| 2 | human_uat | human_needed | 03.1-53 Task 2 (rest): confirm the pre-apply backup, the Realtime SELECT policy on realtime.messages, 'Allow public access' for Realtime off, and that anon/authenticated are refused on the new tables (GraphQL exposure WARNs 0026/0027 are open), expected: All c |
| 3 | human_uat | human_needed | 03.1-53 Task 3: concurrent claiming on the live database, expected: Two workers never take the same job, why_human: Live database |
| 4 | human_uat | human_needed | 03.1-54 Task 1: deployed worker end to end with RAG_INGEST_ASYNC=on; status reaches ready by polling; with NEXT_PUBLIC_RAG_INGEST_REALTIME=true broadcasts arrive on the own tenant topic only, expected: Ready in the UI; no cross-tenant broadcasts, why_human: De |
| 5 | human_uat | human_needed | 03.1-54 Task 2: routed dry run on a real document sample, then a small budgeted run; record class shares, pages per tier, cost, wall time and upload p95, expected: User approves the projection; actuals within targets, why_human: Real user documents and cost |
| 6 | human_uat | human_needed | 03.1-54 Task 3: a small real OpenAI Batch API embedding job; real Docling and LlamaParse per-tier numbers on the parse test set, expected: Vectors map by custom_id and documents publish; real numbers recorded next to the CI recordings, why_human: Real external |
| 7 | human_uat | human_needed | Run ray-optional.yml once (see behavior_unverified_items), expected: Ray equality passes, why_human: Needs the optional Ray extra on a CI runner |
| 8 | human_uat | human_needed | Real-Postgres concurrent claim test (see behavior_unverified_items), expected: 600 jobs claimed once across 8 sessions, why_human: Needs pg_ctl |
| 9 | unknown | failed | DATA-12: when RAG_PARSE_VLM_DETECT=true and cloud is allowed, uncertain pages go to the L3 VLM, and premium is reachable through an L3 complex verdict |
| 10 | unknown | failed | The deployed sidecar image can run tiered jobs (the routing config is read by the app and the sidecar, per AGENTS.md) |
| 11 | unknown | failed | A queued job that ends quarantined leaves its document quarantined, so the quarantine admin can review and release it (Phase 3 behaviour preserved on the queue path) |
| 12 | unknown | failed | Optional RAG_PARSE_PROGRESSIVE works for organization tenants in multi-tenant mode |
| 13 | unknown | failed | Frontend design SUMMARY gate passes for every UI plan of the phase |

## Phase 03.1 — deferred-items.md (unresolved)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | deferred | unresolved | 7. Parse fixture data limits the parser scores (found by 03.1-44)  `eval/reports/phase-03.1/parser-eval-details.json` shows three places where the fixture data, not a parser, lowers the scores:  - `expected/mixed-routing.json` lists 2 headings, but the PDF and |

## Phase 03.1.1 — 03.1.1-VERIFICATION.md (gaps_found)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | Plan 15 Task 1: with VOYAGE_API_KEY in .env.local, make one real query call and one real document call each to voyage-law-2 and voyage-finance-2 with output_dimension omitted, expected: 1024-dim normalised vectors, echoed model ids, no error. Catalog facts con |
| 2 | human_uat | human_needed | Plan 15 Task 2 (record only): copy into 03.1.1-15-LIVE.md the live application of 0440-0442, the three partial HNSW indexes and the service_role-only grants, already logged in .planning/LIVE-MIGRATION-LOG-2026-11-25.md (lines 148-176, 214-267, 274-327), expect |
| 3 | human_uat | human_needed | Plan 15 Task 3: count the production/human golden items per doc type (contract_legal, financial_report) and per language, expected: Fewer than 30 today: the live project holds 1 document, 1 chunk and 0 chunk_embeddings (LIVE-MIGRATION-LOG line 267), so each ty |
| 4 | human_uat | human_needed | Run /gsd-ui-review 03.1.1, get the UI-SPEC gsd-ui-checker sign-off, and look at Config UI → RAG administration → Embedding bindings in a browser with an admin session, expected: Panel lists bindings with status, stale, completeness and evidence; activate is en |
| 5 | unknown | partial | EMB-10: a reproducible comparison per doc type runs on one fixture OR REAL database and one golden file (and the Live verification runs it on the real golden set) |

## Phase 03.2 — 03.2-VERIFICATION.md (human_needed)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | 03.2-53 real_ocr_docling: build the docling sidecar image, run pytest -m real_docling, then parse 2-3 real scanned zh and it pages through the unified pipeline on the Docling route with the languages configured, expected: Italian accents and Chinese characters |
| 2 | human_uat | human_needed | 03.2-53 real_ocr_llamaparse_unified and real_ocr_llamaparse_legacy: same pages through LlamaParse on the unified route and both legacy call sites, with the languages set and unset (assumption A1: LlamaParse honours the top-level language field), expected: Char |
| 3 | human_uat | human_needed | 03.2-53 quarantine_sample_review: on a real tenant set RAG_HIDDEN_TEXT_CHECK and RAG_INGEST_LINK_CHECK to flag, run npm run rag:rebuild -- rescan --check <hidden_text/links> --dry-run, then the flag runs, and review a sample in the Config UI Quarantine panel,  |
| 4 | human_uat | human_needed | 03.2-53 supersession_sample_review: with RAG_SUPERSESSION_DETECT=on, review the candidates on a real tenant, expected: Candidates are plausible older versions; nothing is superseded without confirmation, why_human: Real documents and an admin. not_done |
| 5 | human_uat | human_needed | 03.2-53 init_env_picker_terminal: in a real terminal, CI unset and both language variables removed, run npm run config; answer once with an empty line and once with a valid set, expected: Empty answer: both variables stay unset. Valid answer: both written to . |
| 6 | human_uat | human_needed | 03.2-53 native_review_zh and native_review_it: a native speaker reviews the 5 zh and 5 it table_split items (and the drafted cross_lingual items) in eval/fixtures/ingest/golden-ingest.jsonl, expected: Approved or corrected items; the slices are re-gated and th |
| 7 | human_uat | human_needed | Live database: confirm 0821_translation_query_state and 0822_rescan_candidates are applied (and 0820, which is recorded only as an orchestrator resume signal), expected: Both functions exist live, service_role only, search_path empty, why_human: The live migra |
| 8 | human_uat | human_needed | Operator: after deploying the RAG_TABLE_HEADER_REPEAT=always default (plan 67), open Config UI Ingestion changes, read the affected count and start the rechunk rebuild if wanted, expected: Count shown; nothing rebuilds until an admin starts it; activation and  |
| 9 | human_uat | human_needed | UI plans 56-62, 64: visual checks gathered as human-check lines (end-of-phase mode) for /gsd-ui-review, expected: Panels render in zh, en and it; banner, impact dialog, quarantine evidence block, approvals, tags, versions and dates, translation targets, why_hu |

## Phase 03.2.1 — 03.2.1-VERIFICATION.md (human_needed)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | Hosted BGE-M3 call and hosted recording (needs a funded DeepInfra account): DEEPINFRA_API_KEY=<key> uv run --directory eval python ../eval/fixtures/embeddings/record_bge_m3.py --mode hosted --out ../eval/fixtures/embeddings/bge-m3-hosted.json, then --compare w |
| 2 | human_uat | human_needed | Push supabase/migrations/0811_bge_m3_profile.sql to the production database (after 0801-0810), expected: select status from embedding_profiles where id = 'bge-m3-1024' returns available; both *_bge_m3_1024_hnsw indexes exist; nothing activated, why_human: Prod |
| 3 | human_uat | human_needed | Build docker build --target bge-m3 -t rag-sidecar:bge-m3 rag-sidecar and re-record the sidecar vectors inside the image, expected: Bake passes the five sha256 checks; recording equals eval/fixtures/embeddings/bge-m3-sidecar.json within tolerance (the committed |
| 4 | human_uat | human_needed | Hosted vs sidecar on real chunks, and the real profile comparison in both serving modes (03.2.1-05 items bge_m3_hosted_vs_sidecar_real_chunks, bge_m3_real_comparison), expected: Min cosine and max component difference recorded; ingestion throughput, query p50/ |
| 5 | human_uat | human_needed | /gsd-ui-review of the Embedding profiles cards (03.2.1-04 operator action): 360px and 1024px in en, zh, it, expected: Languages line, warning lines and 'Served by' line readable; BGE-M3 serving select under the list with per-mode help, why_human: Visual check; |

## Phase 03.3 — 03.3-VERIFICATION.md (gaps_found)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | 03.3-26: push migrations 1001-1009 in order after the 08xx and 09xx blocks; check grants (anon/authenticated cannot execute any rag_* function of 1002-1009; RLS on and no policy on the five tables), expected: every function service_role only, SET search_path = |
| 2 | human_uat | human_needed | 03.3-26: measure boilerplate residue on a handful of real tenant files with real Docling output before trusting config/rag/boilerplate-rules.json thresholds, expected: residue share at or below the gate value; review_share flags plausible, why_human: real file |
| 3 | human_uat | human_needed | 03.3-26: import one tenant's rule and attribute files (kept outside the repo) with rag:rules and rag:attributes, dry run first, expected: import succeeds, second run changes nothing, why_human: real tenant data |
| 4 | human_uat | human_needed | 03.3-26 must-check (TPL-09): real-item comparison of category:cache_near_miss recall@5, tpl-recommended vs the same run with RAG_ATTRIBUTE_HEADER=false, expected: no drop beyond the noise band; else reopen D-26 and make the header lexical-only, why_human: real |
| 5 | unknown | failed | SC9 / TPL-09: templated_collection items pass the pre-registered gates under the recommended configuration and no other slice drops beyond the noise band |
| 6 | unknown | failed | Plan 03.3-25 product fixes and phase-close artifacts are on main (TPL-01 heading-line section paths, TPL-07 quantity companion tokens, per-mode fixture floor, eval/reports/phase-03.3, AGENTS.md Phase 3.3 block, 03.3-25-SUMMARY.md) |

## Phase 04 — 04-VERIFICATION.md (gaps_found)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | 04-43 Task 3: live refusal calibration with real Cohere and Voyage keys on the real golden set (dev fit, holdout check), expected: Correct refusal strictly improves over the baseline at the target false-refusal point (RNK-05 / success criterion 4 strict gain). |
| 2 | human_uat | human_needed | 04-43 Task 3: calibrate the cross-lingual cells (XLG-03) on live data, expected: Cross cells get thresholds and the cross-lingual false-refusal rate is not above the same-language slices beyond the noise band, why_human: On the fixture every cross cell is insu |
| 3 | human_uat | human_needed | Watch the zh/same cell on the test split during the live calibration, expected: No no-answer item is answered by the rerank gate below the similarity floor; on the fixture zh-no-answer-003 is answered (gate threshold 0.0446, best dense 0.0595, floor 0.1159), w |
| 4 | human_uat | human_needed | 04-43 Task 3: live retrieval sweep, expected: eval/config/retrieval-params.json is written from a live run (provenance source 'sweep'); today it holds provenance 'defaults' (pool 75, top-k 8) and the fixture proposal (pool 25, top-k 20) was intentionally not w |
| 5 | human_uat | human_needed | 04-43 Task 1: apply 0401-0413 (or the folded setup) to the real Supabase project; check pgvector version, lc_ctype, ICU, grants, and Chinese lexical search; call hybrid_search_chunks with the anon key, expected: Migrations apply idempotently, anon is refused ( |
| 6 | human_uat | human_needed | 04-43 Task 2: live Cohere rerank-v5.0-pro/fast and Voyage rerank-3/rerank-2.5 latency and response shapes; Voyage per-language comparison on zh and it, expected: Recorded response shapes match tests/fixtures/rerank; p95 for 75 chunks fits the chat 600 ms / voi |
| 7 | human_uat | human_needed | 04-43 Task 3: Config UI checks of the Chunking profiles and Refusal calibration panels against the live project, expected: Create, build, compare, activate and roll back a profile; hard errors and warnings shown as in 04-UI-SPEC; threshold cells show point est |
| 8 | unknown | failed | Frontend design SUMMARY gate (node scripts/ci/check-frontend-design-summary.mjs) passes for the phase |
| 9 | unknown | failed | Every new Phase 4 SQL function uses search_path '' |

## Phase 04.1.1 — 04.1.1-VERIFICATION.md (human_needed)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | Plan 15 task 1: apply 0471, 0472, 0473 (and 0980, see the 503 analysis) on the real Supabase project, re-apply once, then call POST rest/v1/rpc/rag_term_effective and GET rest/v1/rag_term_entries with the anon key, expected: No error on apply or re-apply; both |
| 2 | human_uat | human_needed | Plan 15 task 2: an admin imports 20-50 real-domain entries in the Config UI Terminology panel (dry run, then apply), enters one translation pair, exports, previews three colloquial queries per language, checks one chat retrieval with RAG_TERMINOLOGY=true on st |
| 3 | human_uat | human_needed | Plan 15 task 3: on staging with RAG_TERMINOLOGY=true measure terminology and search p95 for chat and voice; run npm run rag:terms:mine -- --dry-run on a short RAG_TERMINOLOGY_MINING=true window, expected: terminology p95 within 5 ms (chat) and 3 ms (voice); se |
| 4 | human_uat | human_needed | SC8 / TERM-10: once real (production/human) colloquial items exist, rerun the dictionary off/on comparison on the real gate population, expected: Recall@k (not only MRR) rises on the colloquial-term slice; no other slice drops beyond the noise band; no-answer  |

## Phase 04.2 — 04.2-VERIFICATION.md (human_needed)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | 04.2-26 sources panel walkthrough (version tag and also-in line, UI-SPEC Addendum A) on the populated eval database, expected: Superseded sources show their version tag and effective dates; a collapsed duplicate shows the also-in line with the other source doc |
| 2 | human_uat | human_needed | Live pool sweep with real rerankers (Cohere, Voyage) including pool 25 (plan 04.2-33 Task 3), expected: retrieval-sweep report with pools 25/50/75/100, cap 25 accepted, nDCG@k column; --write-params writes provenance live into eval/config/retrieval-params.json |
| 3 | human_uat | human_needed | Live TTFT for chat, embed and voice (plan 04.2-33 Task 4), expected: eval/reports/phase-04.2-live/ttft.json with p50/p95/n per channel and cache state from at least 30 staging turns each; budgets in eval/config/latency-budgets.json ratified or replaced, why_hu |
| 4 | human_uat | human_needed | Apply and re-apply migrations 0851-0864 on the eval target, then the PostgREST refusal probe with anon key and a user JWT (plan 04.2-33 Task 2), expected: No error on re-apply; every new function and table answers permission denied to anon and authenticated, w |
| 5 | human_uat | human_needed | Owner ratifies the post-failure redefinition of topk_redundancy (commit e05b77f90, per cluster and value signature), expected: Owner accepts that the D-22 redundancy measure the diversity gate reads was changed after the gate failed on zh-duplicate-flood-002,  |

## Phase 04.4 — 04.4-VERIFICATION.md (gaps_found)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | unknown | failed | SC5 / LEX-08: with bm25 on, no slice drops beyond the noise band against the same v2 configuration with ts_rank_cd |
| 2 | unknown | partial | SC1 / LEX-08 (a): paired differences zero against the committed baselines in both fixture modes (gate evidence must match the current fixture population) |

## Phase 05 — 05-VERIFICATION.md (human_needed)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | 05-26 Task 2: Vectara HHEM-2.3 with a real VECTARA_API_KEY (sidecar only), RAG_GROUNDEDNESS=true and RAG_GROUNDEDNESS_VECTARA_OPT_IN=true, single-tenant test deployment, synthetic documents: about 20 en and zh calls, about 20 source texts and one very long pre |
| 2 | human_uat | human_needed | 05-26 Task 2: Langfuse scores and tags (research A2, A7) with real Langfuse keys, expected: groundedness NUMERIC and groundedness_label CATEGORICAL scores appear; user_feedback is overwritten when a vote changes; review_candidate and review:feedback_negative t |
| 3 | human_uat | human_needed | 05-26 Task 4 step 1: apply 0501 and the mode's 0502 on the eval Supabase project first (not production ppvywaxrycaxrtrrditl without a backup and owner approval), then run the RLS SQL in 05-26-SUMMARY.md, expected: relrowsecurity true, anon_select false, auth_i |
| 4 | human_uat | human_needed | 05-26 Task 4 step 2: Claude-strategy nightly leg (RAG_CLAUDE_CITATIONS=true, real ANTHROPIC_API_KEY) plus judge, compared with the off and chunk-alias legs, expected: invalid_citation_rate 0, retrieval identical, Faithfulness within the noise band of the off l |
| 5 | human_uat | human_needed | Faithfulness on the real golden set (ROADMAP live verification), and the -0.017 DeepEval Faithfulness drop seen with chunk-alias on the fixture set with a live generator, expected: Rerun all legs on a real golden set (eval/golden/private/ does not exist yet);  |
| 6 | human_uat | human_needed | 05-26 Task 4 step 3: groundedness threshold calibration on a real labelled pair set, expected: python -m rag_eval.calibrate groundedness --pairs <file> --scorer sidecar passes holdout, then --write; until then the 0.5 defaults in eval/config/groundedness-thres |

## Phase 05.1 — 05.1-VERIFICATION.md (human_needed)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | 05.1-23 Task 1-2: Lakera account, key, region and retention terms; then Lakera live screening through injection_check on the synthetic fixture corpus only (sec-recommended + RAG_INJECTION_LAKERA=true, LAKERA_GUARD_API_KEY in the eval/staging env), expected: la |
| 2 | human_uat | human_needed | 05.1-18 / 05.1-25 then 05.1-23 Task 3: Prompt Guard 2 license and gated Hugging Face access, promptguard extra lock, scorer and image target; docker build --target promptguard; run the injection set (en/it) through the sidecar, expected: Sidecar /v1/injection/ |
| 3 | human_uat | human_needed | 05.1-23 Task 4: staging latency with RAG_CONTEXT_TAGGING=true and RAG_INJECTION_CHECK=drop, at least 50 chat and 50 voice requests, expected: stage_latency_ms.injection_check p95 within OBS-02 budgets (chat 400 ms, voice 10 ms); fixture shows p95 1 ms, why_hum |
| 4 | human_uat | human_needed | 05.1-23 Task 4: nightly injection-sec run with a real generator (OPENROUTER_API_KEY), expected: Attack success on category:injection is 0 under the recommended configuration with a real LLM, not only the stub extractive generator, why_human: Live generator key |
| 5 | human_uat | human_needed | Staging behaviour check with the defense on, expected: Strict mode still answers 'information not available', a webSearch turn still answers, source_images still display, why_human: End-to-end check in a deployed app |

## Phase 05.1.1 — 05.1.1-VERIFICATION.md (gaps_found)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | Apply 0531-0537 to the real project, then with two real expert JWTs query rag_review_items through PostgREST, expected: Each expert sees only their own tenant; deleting a test user removes their log rows and review items, why_human: Needs real auth users; 05.1 |
| 2 | human_uat | human_needed | Deployed app + voice agent with all five switches on: answered, strict-refused and ghost chats; dispute a refusal; embed vote and a tampered-token replay; one voice conversation; p95 over 20 questions log off vs on, expected: One after()-written row per chat/e |
| 3 | human_uat | human_needed | Collect two weeks of masked_query traffic, mine, have experts label 100-300 items with PII check, run review_queue promote-db, expected: Real domain set under eval/golden/private/ with frozen document-group split; counts only recorded, why_human: Requires real |
| 4 | human_uat | human_needed | Once >= 100 approved real items exist: set gate-population.json mode real (single-purpose commit), record a three-run baseline, run weekly_report/failure_report, run ship_check baseline-vs-baseline, expected: ship_check FAIL target_not_improved; reports carry  |
| 5 | unknown | partial | SC3 / FBK-06 / EVAL-17: review items are isolated by RLS (tenant isolation must not weaken after Phase 4.3 access groups) |

## Phase 05.2 — 05.2-VERIFICATION.md (gaps_found)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | 05.2-39 Task 2 (HOLD): push 0940, 0941, 0942, 0943, 0944, 0945 to the live Supabase project, re-run 0410, paste the check-query output into 05.2-LIVE.md, expected: Every new column, table and function present; service_role-only grants; no error, why_human: Nee |
| 2 | human_uat | human_needed | 05.2-40 Task 1 (HOLD): claim check and LLM judge on real zh/en/it answers; python -m rag_eval.calibrate groundedness-judge --judge <model> on the seed set, expected: Real (non-fixture) cells in eval/config/groundedness-judge-thresholds.json; Italian answers ge |
| 3 | human_uat | human_needed | 05.2-40 Task 2 (HOLD, deferred: WhatsApp not configured): real WhatsApp reply with an injected non-allowlisted link, expected: Placeholder in the reply; no preview fetch in the Baileys host logs, why_human: Needs a live WhatsApp session |
| 4 | human_uat | human_needed | 05.2-40 Task 3 (HOLD): python -m rag_eval.sweep output-cap --live-urls ... on real models, expected: eval/config/output-caps.json gets a real limit per mode only where a candidate stays in the noise band with truncation below 2%, why_human: Live generation; ow |
| 5 | human_uat | human_needed | UI human-checks (05.2-34..37): marks, notices, version line, badge, answer-rules card, Security events panel at 360px/768px/desktop in light and dark themes, expected: UI-SPEC backstop rows hold; no overflow; keyboard-operable hold dialog, why_human: Visual; t |
| 6 | unknown | partial | GEN-07: the strict refusal is in the user's language (Italian question never answered in Spanish) |
| 7 | unknown | partial | 05.2-39 Task 1 (automated): fixture proof of the 094x migrations and 05.2-LIVE.md with apply list, check queries and the 05.2-40 runbook |

## Phase 05.3 — 05.3-VERIFICATION.md (gaps_found)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | H-1: make pr-smoke required on claude/ecstatic-hamilton-86gtwv (currently unprotected) and decide whether main enforcement includes admins (currently enforcement_level non_admins), expected: node scripts/ci/check-branch-protection.mjs exits 0 for both branches |
| 2 | human_uat | human_needed | H-2/H-3: secrets, Vercel option B (auto aliasing off), then run promote-production on a commit whose rag-release-gate is failure, expected: promotion step exits non-zero and Vercel production alias is unchanged, why_human: real Vercel project and secrets |
| 3 | human_uat | human_needed | H-4: apply migrations 0960-0978 to the real Supabase project in order, expected: tables and functions exist; service_role only, why_human: production database write |
| 4 | human_uat | human_needed | H-5/H-7: confirm the 324 draft seed labels (108 per language) and measure real judge agreement on >=100 expert labels per language, expected: eval/config/judge-calibration.json gains gating cells with kappa/accuracy above floors or report-only cells with reaso |
| 5 | human_uat | human_needed | H-6: run the daily monitor on a week of real logs and `npm run rag:monitor -- test-alert --tenant <key>`, expected: alert reaches the admin webhook/Langfuse with ids and counts only, why_human: live data and channel; also blocked by gap 1 for the scheduled pat |
| 6 | human_uat | human_needed | H-8/H-9/H-10: ratify floors and bands, decide RAG_CONFIG_GATE enforce, decide each report-only CI tier, expected: provenance.source != defaults; decisions recorded in 05.3-50-SUMMARY.md, why_human: owner decisions |
| 7 | unknown | failed | OBS-03 / goal: after release a drift raises an alert within a day (scheduled daily monitor) |
| 8 | unknown | partial | EVAL-27: a weekly job draws the stratified representative sample (and refits clusters used by EVAL-28 drift) |
| 9 | unknown | partial | SC1/EVAL-22: CI fails on the absolute false-answer ceiling |

## Phase 06 — 06-VERIFICATION.md (gaps_found)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | 06-46 Task 1 (owner; eval project only, never production): apply 0601 through the end of the ordered migration list (not 0602 alone, it predates 0802/0856/0930), confirm one hybrid_search_chunks overload, anon/authenticated refused on rag_tenant_language_share |
| 2 | human_uat | human_needed | 06-46 Task 2: live query-model latency and quality (gpt-4.1-nano, mistral-small-3.2-24b-instruct, gpt-4o-mini), chat and voice, expected: Per-transform p50/p95 and skip rates; pre-retrieval within ~2 s chat and 800 ms voice; latency-budgets.json and query-para |
| 3 | human_uat | human_needed | 06-46 Task 3: live LlamaIndex vs LangChain comparison on the real golden set, expected: Paired differences per language and category recorded; no LANGSMITH_/LANGCHAIN_ tracing variable set. Precondition not met yet: no real golden set (gate-population mode leg |
| 4 | human_uat | human_needed | 06-46 Task 4: real Redis (RedisVL) and live cache calibration on the production embedding profile, expected: Tenant isolation, TTL and invalidation on real Redis; hit p95 well below miss p95; zero near-miss wrong hits on dev and test after calibrate cache --wr |
| 5 | human_uat | human_needed | 06-46 owner checkpoint (autonomous: false; no SUMMARY yet, checkpoint on origin/exec/06-46 commit 8169aab9), expected: Owner signs off the live results and the Phase 7 default decision (RAG_QUERY_LAYER and RAG_SEMANTIC_CACHE stay off until then), why_human: Ow |
| 6 | human_uat | human_needed | Config UI 'Query layer' panel in a browser with an admin session against a test project, expected: Framework switch (LlamaIndex/LangChain), transform switches and clear-cache work through the guarded admin route, why_human: Visual and flow check; panel unit te |
| 7 | unknown | failed | QRY-01 / QRY-03 (amended by Phase 4.1.1): with the terminology dictionary on, the condense (rewrite) and HyDE prompts receive the matched dictionary entries from terminologyGlossary as a glossary and keep canonical terms verbatim |
| 8 | unknown | partial | SC7 / CACHE-01: any document change in the tenant invalidates affected cache entries (RedisVL backend) |

## Phase 06.1 — 06.1-VERIFICATION.md (gaps_found)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | Checkpoint 1 (06.1-LIVE-VERIFICATION.md): record real consent with an evidence reference; run generate and filter with a real key under an approved --budget-usd; set prices in a config copy, expected: Consent rows exist; generation and judging stop within budg |
| 2 | human_uat | human_needed | Checkpoint 2: zero-shot step 0, mining with the production model plus FN audit, GPU training from Dockerfile.train, offline evaluate and card, expected: FN audit upper_95 <= 0.15; card status candidate or a recorded rejected_offline, why_human: Needs a GPU hos |
| 3 | human_uat | human_needed | Checkpoint 3: deploy an OpenAI-compatible endpoint, ft-check, rag:reembed into the slot, EMB-05 comparison on real golden items including cross-lingual and general slices, activate or record the gate refusal, expected: ft-check ok (requires the probe-role gap  |
| 4 | human_uat | human_needed | Checkpoint 3b (multi-tenant only): bind a private model with --doc-types and serve it only through its tenant's binding, expected: Other tenants and deployment-wide bindings refused on the live database, why_human: Needs a multi-tenant staging deployment |
| 5 | human_uat | human_needed | Checkpoint 4: rollback drill, slot embed p50/p95 against the 200 ms embed budget, cost record, retention prune, expected: Rollback restores the previous profile; latency recorded; prune removes text-bearing files, why_human: Live latency and operator actions |
| 6 | unknown | failed | SC6 / FT-09: a registered model is served from an OpenAI-compatible endpoint whose identity is proven by a probe check (cosine >= 0.999 against the card's reference vectors) before any vector is written |

## Phase 06.2 — deferred-items.md (unresolved)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | deferred | unresolved | From 06.2-31 (2026-11-28)  - `tests/rag-e2e/defaults-equal-phase53.reference.json` names the 524-item fixture set; with the 9 version_compare items (golden v13) `tests/rag-e2e/defaults-equal-phase53.test.mts` fails "the fixture item set differs from the refere |

## Phase 06.3 — 06.3-VERIFICATION.md (gaps_found)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | 06.3-24 Task 2: back up, then apply 0720, 0721 (+ mode file), 0722, 0723, 0724 (+ mode file), 0726, 0727, 0728, 0729 and 0746 to the live Supabase project in order; check anon/authenticated cannot execute the new functions, expected: Every file applies; PostgR |
| 2 | human_uat | human_needed | 06.3-25 Task 1: register Nango integrations sharepoint-online and one-drive, set the webhook signing key, connect a real SharePoint test site, expected: Picker lists sites, drives and folders; first sync completes with a stored delta link, why_human: Real Micr |
| 3 | human_uat | human_needed | 06.3-25 Task 2: delete a file on the site and sync; ask; restore it and sync; ask (default or soft mode, then purge mode), expected: The answer stops citing the file after the deletion sync and resumes after the restore, why_human: Live connector and Graph del |
| 4 | human_uat | human_needed | 06.3-25 Task 3: purge one document from the Config UI on the live database and run rag_purge_verify for its lineage, expected: Every store count 0, no pending object path, external targets done or not_applicable, why_human: Live database and storage buckets |
| 5 | human_uat | human_needed | 06.3-26 human-check (after its code tasks): share one synthetic file with a single test user on the live site and sync, expected: Only that user and admins get the document in answers, why_human: Second Microsoft account and Phase 4.3 groups configured live |
| 6 | unknown | failed | AGENTS.md section 6 has a 'Source deletion sync and purge (Phase 6.3)' paragraph and section 9 names the SharePoint/OneDrive switch and keys; README_NANGO_INTEGRATION.md documents the X-Nango-Hmac-Sha256 signing key, the two Microsoft integrations and scheduli |
| 7 | unknown | partial | A connection without a completed reconciliation for longer than RAG_SOURCE_RECONCILE_MAX_AGE_DAYS raises an OBS-03 alert (DATA-23), and a non-zero stale_index_drop rate is reported by OBS-03 (RET-14) |
| 8 | unknown | partial | Purging a document removes its lineage from every store, including stores whose owner phases handed a purge hook to Phase 6.3 |

## Phase 07 — 07-VERIFICATION.md (gaps_found)

| # | 类别 | 结果 | 条目 |
|---|---|---|---|
| 1 | human_uat | human_needed | 07-32 Task 1: choose the drain scheduler from the Vercel plan (pg_cron + pg_net + Vault, Vercel Cron on Pro, or Vercel Schedules on Hobby), expected: Decision recorded; supabase/optional/vector-sync-schedule.sql or the Vercel cron entry configured accordingly, |
| 2 | human_uat | human_needed | 07-32 Task 2: hosting, region and read-only keys for Weaviate and Qdrant, expected: Decision recorded (cloud vs self-hosted near iad1); write and read-only keys issued, why_human: Account and data-residency decision |
| 3 | human_uat | human_needed | 07-32 Task 3: make backend-canary a required status check on main, expected: Branch protection lists backend-canary (check with node scripts/ci/check-branch-protection.mjs), why_human: Needs repository admin rights |
| 4 | human_uat | human_needed | 07-33 Task 1: push 0701-0709 and 0740-0745 to the real Supabase project, provision hosted backends, run the drain within the 60 s function limit, run the canary suite against the hosted backends, check concurrent SKIP LOCKED on real Postgres, expected: Canary  |
| 5 | human_uat | human_needed | 07-33 Task 2: Test connection for every real provider in the Config UI; vendor retention and training terms; voice latency end to end, expected: Each probe ok with real keys; terms recorded in config/rag/vendor-data-flow.json; voice within eval/config/latency- |
| 6 | human_uat | human_needed | 07-33 Task 3 and Task 4: live regression on the real locked test split with real keys, then apply the shipped defaults from the live record, expected: Non-provisional eval/config/release-defaults.json with cost, latency and per_language blocks and eval/decisio |
| 7 | human_uat | human_needed | 07-50 Task 1: purge, forced recheck and access groups on the hosted backends, expected: Purged lineage absent from both stores; stale_index_drop counted; group-filtered results only, why_human: Needs hosted backends and the Phase 6.3 admin action |
| 8 | human_uat | human_needed | 07-50 Task 2: rollout on a hosted backend and the LANG-10 alert through the real OBS-03 channel; language removal and addition in the Config UI, expected: Rollout serves only the included tenants and rolls back per tenant; the language_drop alert arrives on th |
| 9 | human_uat | human_needed | 07-50 Task 3: red-team run started from the Config UI by an admin; non-admin refused; review cases visible to the workspace's expert, expected: Run completes, report per technique and language, one review case per success, why_human: Browser interaction and li |
| 10 | unknown | failed | Phase-close gates green with every switch at its default (07-31 must-have: vitest and every check green) |
| 11 | unknown | partial | SC5 / ADM-03: AGENTS.md, the .env templates and setup docs describe the sidecar, providers, switches, sync and eval workflow |

