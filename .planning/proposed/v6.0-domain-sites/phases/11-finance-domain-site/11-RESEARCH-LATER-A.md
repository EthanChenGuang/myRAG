# Phase 11 (Finance): research addendum A for the later waves

**Researched:** 2026-12-06, branch `plan/11-later-waves` at `c76aaba4` (it holds merge train 92). Desk research only: no call to the finance project, Vercel, a vendor or a paid API; nothing installed or committed.
**Scope:** item 1 (site route tracer, query-side ladder on R), item 2 (embedding on the site, the `voyage-finance-2` binding, a reranker on the site, `RAG_REGISTRY_TEXTS`), stub facts for organisation L, the real set and scorecard, and the last wave. Terminology, translation, tables and section rules are in `11-RESEARCH-LATER-B.md`.
**Marks:** VERIFIED (read in code or a committed record on this branch), INFERRED (follows from what was read, not observed), OPEN (reading cannot settle it). No corpus, question or answer text is here (D-03).
**Short names:** `P11`, `P10` the phase directories; `K` = `P11/checks/phase11_checks.py`; `REC` = `eval/reports/phase-11-live`; `PRIV` = `eval/golden/private/finance`.

## Summary: what the planner must decide

1. **Reading design.** Through the application a strict request is cut by the refusal floor before it is scored, and the kept list holds 8 chunks. Register a retrieval twin per arm (`RAG_DISABLED_STAGES=refusal`, override `final_top_k` 10) for the paired readings; read refusal separately, report only (Q1, Q2 d).
2. **The D-33 question (Q4 e).** A candidate profile is served only from stored vectors of the measured tenant. Recommended: side-by-side vectors for R's chunks under a registered amendment of the definition of R, with an identity proof before and after. The owner decides. If no, the embedding arms wait for organisation L.
3. **Binding.** A binding is scoped by doc type and tenant, never by language, and all 211 current documents are `financial_report`. "English documents only" is not expressible by configuration (Q4 d).
4. **`Qwen/Qwen3-Embedding-4B`** read `worth a database profile` but is in no catalog entry and no profile row: a hand-off note, not an arm (Q4 a).
5. **Reranker latency.** The chat rerank stage times out at 600 ms; the baseline measured p95 2.36 s per call at 50 passages and the product sends up to 75. Add a `rerank-3-lite` arm and read latency before a reranker becomes a site setting (Q5).
6. **Helper first.** `K` lacks every command Legal uses for site runs and the `query_bytes` spend basis. One helper plan, tests first, before the ladder (Q7).
7. **Seed and metric.** The repository's paired tool uses seed 20261123 and a span-based `recall_at_10`; Common definitions register seed 20261128 and a binary Recall@10. Register which the site arms use (Q2).
8. **Stack commit.** Eight migrations are newer than the schema commit `036062be`; the state of 1026, 1027, 1032, 1033 on the finance database is in no record (Q9).
9. **Steps.** Tracer and ladder steps can be automatic under rule V-7. Every re-embed, deployment and the L ingest writes to the database or the site and needs the owner.
10. **Activation** waits for the real set and the scorecard. A machine cannot write the real set (Legal closed plan 10-13 on this). Items 1 and 2 are "measure on DEV as a candidate".

## Q1. The run route

**Entry.** `npm run test-rag` is `tsx eval/harness/run-smoke.mts` (`package.json:45`). It calls `runEval` (`eval/harness/run-eval.mts`), then `python -m rag_eval.runner score` (`run-smoke.mts:365-425`). VERIFIED.

**Flags of a live run** (`run-smoke.mts:50-84`, VERIFIED):

| Flag | Fact |
|---|---|
| `--base-url` | https, or http on a loopback host (`run-eval.mts:1046`). Posts to `/api/internal/rag/run` with header `x-rag-eval-secret` from the variable `RAG_EVAL_SECRET` (`run-eval.mts:335, 1368-1396`) |
| `--org`, `--user` | become `options.organization_id`, `options.user_id`; a multi-tenant server refuses a run without one (`run-eval.mts:1642`) |
| `--golden <file>` | any path, so a private file outside git works; validated as `GoldenItem` first; no set manifest is checked (`run-smoke.mts:345-361`) |
| `--run-config` | with `--base-url` its `env` must be empty (`run-smoke.mts:243-244`); `overrides` travel as `options.retrieval_overrides`, honoured for the eval profile only. Legal passes a scratch copy with `"env": {}` and proves the switches from the trace |
| `--no-gate` | needed: a `--base-url` run without `--baseline` refuses to gate |
| `--embedding-profile`, `--answers`, `--fixture-mode ingest` | each refused with `--base-url` (`run-smoke.mts:186, 213, 234`); see Q4 c |

**Retrieval only.** `answers = !no-answers && (answers || !base-url)` (`run-smoke.mts:190`): a `--base-url` run sends no `include_answer` unless `--citations` or `--groundedness` is passed. No generation call; `generator_model` is null. VERIFIED. Rule V-16 line per step: `no generation call (<step id>): the harness sends no include_answer in a --base-url run`. An answered run would use the eval route's OpenRouter model path (`src/lib/rag-eval/answer.ts:52-58`), the registered exception of OS-05-2.

**The route.** `src/app/api/internal/rag/run/route.ts`. 404 when `NODE_ENV=production` and `RAG_EVAL_ENDPOINT_ENABLED` is not `true`; 503 when the secret is under 32 characters; 401 on a wrong header (`src/lib/rag-eval/auth.ts:18-38`). In multi-tenant mode the scope key `org:<uuid>` or `user:<uuid>` must be in `RAG_EVAL_ALLOWED_SCOPES`, else 403 (`auth.ts:62-73`). The three variables are on the `absent` list of `configs/site-variables.json`: the deployed site answers 404, so every arm runs in a local process against the finance database, as plan 11-05 did. VERIFIED.

**Pointing at R.** `--org <id of R>`; no `--user` needed. The ids are in `PRIV/site/organisations.json` (bucket `site/11-04/`), never in git. The stack is plan 11-05's: `eval-finance/stack.sh` on `ops/orchestrator-briefs`, `env.sh` in scratch (checked by `K env-sh --arm <file> --allow <names>`), `npx next dev` in a detached worktree without `.env*`. Retrieval arms need no sidecar and no worker. `stack.sh` hard-codes plan 11-05's scratch path and preflight names; use a wrapper like Legal's `arm.sh` (one process per arm, environment built with `env -i`). VERIFIED for the script, INFERRED for the wrapper.

**What a run writes:** `traces.jsonl`, `run.json` (`item_count`, `golden_sha256`, `request_options`, `run_config`, hashes), `report.json`, `report.md`, a log. A trace carries (`rag-sidecar/.../contracts/eval_run.py:163-420`): `candidates` (ids, `document_name`, content, `similarity`, `rerank_score`, `legs`, `language`), `kept`, `refused`, `refusal`, `retrieval_versions.lexical`, `retrieval_config_hash`, `stage_counts`, `stage_latency_ms`, `stage_status`, `effective_config` (`rag_env`, prompt digests, `deployment_mode`), `config_hash`. VERIFIED.

**Cost from files.** The route reports no embedding usage. Legal's registered bound is `query_bytes`: UTF-8 bytes of each trace's question, at least 256, counted as tokens. A hosted reranker's tokens are on the trace as `stage_counts.rerank.usage_total_tokens` (`src/lib/rag/v2/stages/rank.ts:567-568`; `rerank/voyage.ts:86-90`). The actual cost is recomputable from the run's traces. VERIFIED; `K spend` has neither basis yet (Q7).

**Cells.** `report.json` holds per-item rows (`item_id`, `language`, `category`, `evidence_language`, `refused`, `spans_hit_at_5`, `spans_hit_at_10`, `first_hit_rank`; `contracts/report.py:64-75`). The tools slice by `overall`, `language:<question language>`, `category:<name>` and `pair:<a>-><b>` for cross-lingual items (`eval/src/rag_eval/paired.py:115-123`). So `q:*`, `cross` and the six directed pairs exist; `same` and the three same-language cells do not and are computed from the per-item rows. The item id carries type and cell (`fn1-<type>-<cell>-...`, rule G3-7), so an id pattern gives every set. VERIFIED.

**Three facts that shape the reading** (VERIFIED in code; effect on this corpus INFERRED):

- A refused item scores zero whatever the rank source: `ranks = [] if trace.refused else ...` (`eval/src/rag_eval/metrics.py:297`).
- The kept list holds 8: `eval/config/retrieval-params.json` has `candidate_pool_size` 75, `rerank_input_cap` 75, `final_top_k` 8, and the app reads it (`src/lib/rag/v2/retrieval-params.ts:1, 89-108`). The scorer's default rank source is `kept` (`runner.py:194-198`), so `recall_at_10` as served is recall at 8.
- A candidate's `document_name` comes only from used and kept documents (`route.ts:958-960, 1350`), and a gold match needs the name (`eval/src/rag_eval/matching.py:11-17`). `--rank-source candidates` therefore loses gold chunks of documents that were not kept.

Consequence: a **retrieval twin** of each arm for the paired readings: the arm's pairs plus `RAG_DISABLED_STAGES=refusal` (an optional stage, `src/lib/rag/config.ts:8-40, 1503`) and `"overrides": {"final_top_k": 10}` (`contracts/retrieval.py:203-206`). The as-served arm is run once for the product view. INFERRED that the twin gives a threshold-free kept list of 10; the tracer proves it.

**What the 20-item tracer must prove** (Legal G8-6, extended):

1. Counts from the run's own files: lines of the hashed subset = `run.json.item_count` = trace lines = per-item rows = 20, and per category. The subset is stratified: each of the five categories, each question language, each refusal kind.
2. Tenant: every candidate `document_id` is a document of R in the saved `tenant-documents` answer; `deployment_mode` reads `multi-tenant`.
3. Configuration (Legal G8-2): every pair of the arm file in `rag_env`; no other `RAG_*` name besides site constants and eval variables; the three prompt digests equal the SHA-256 of the empty string; one `config_hash` per run.
4. Stage served: the lexical arm shows a `lexical:0` rank in `legs`; the twin shows no refusal and at most 10 kept; the as-served run at most 8.
5. **The gold join.** The scorer compares the stored document name with the gold span's `document`. Plan 11-07 joined by file hash and never used this join. Check: per answerable tracer item the twin's hit at 10 agrees with arm 0 of `PRIV/exp2/ranks.jsonl` on at least N of 15 (N registered first), and at least one hits. A naming mismatch would read as recall 0 on every arm. OPEN until run.
6. Refusal as shipped: the as-served run refuses exactly the items whose best candidate similarity is at or below 0.65.
7. Usage recomputable; no `answer` on any trace.

**The defect that stopped Legal, and Finance.** Legal's tracer scored 17 of 20: `selectRunnableGoldenItems` dropped items of the categories `scoped_compound`, `glossary`, `version_compare` in `--base-url` runs, because those names route fixture items to isolated tenants (`origin/exec/10-12:eval/reports/phase-10-live/site-ladder.md`). Main carries the fix (`e4667d0b5`, `4bd8bd1cc`, merge train 92, ancestors of this branch): only an item whose `provenance` is absent or `synthetic_fixture` is isolated (`eval/harness/fixture-provenance.mts`; `q62-fixtures.mts:127-148`; `table-split.mts:45`; `templated-fixtures.mts:111`). Finance's golden v1 uses categories `general`, `table`, `multi_step_calc`, `cross_lingual`, `no_answer` and tags `fact_lookup`, `table_value`, `computed_value`, `refusal_kind_1..4`; none is a fixture name, and its provenance is `claude_draft` (`golden.md`). Finance loses no item before or after the fix. The type codes `tv`, `cv`, `xt` are id parts and tags; no code path keys on them. VERIFIED by reading; rule 1 proves it at run time.

## Q2. The ladder arms for three languages

Arm files are `f2-v2-dense.json` plus pairs. Every switch below is query-side in `config/rag/settings-classification.json` (VERIFIED), so no arm changes the ingestion fingerprint.

| Rung | Pairs on top of f2 | Prerequisite | Writes for tenant R |
|---|---|---|---|
| f3 lexical | `RAG_LEXICAL_SEARCH=true`, `RAG_LEXICAL_SCORING=ts_rank_cd` | none | none |
| f4 BM25 | f3 with `RAG_LEXICAL_SCORING=bm25`, `RAG_LEXICAL_BM25_K1=1.2`, `RAG_LEXICAL_BM25_B=0.75` | `npm run rag:lexstats -- enable --tenant <R>`, then `check` | rows in `rag_lexical_stats_state`, `rag_lexical_df`, `rag_lexical_corpus`; no chunk, document or vector row |
| f5l local rerank | base plus `RAG_RERANKER=local_bm25`, `RAG_RERANK_LOCAL_STATS=pool` | none | none |
| f5v hosted rerank | base plus `RAG_RERANKER=voyage`, `RAG_RERANK_TIER_CHAT=quality`; override `rerank_model: rerank-3` | `VOYAGE_API_KEY`; row E-04 allowed | none |
| f5vf fast tier | f5v with `RAG_RERANK_TIER_CHAT=fast` | same | none |

**(a) Lexical tokenisation.** Lexical text is written at ingest for every chunk (`src/lib/rag/ingest/stages/enrich.ts:112`), also with `RAG_LEXICAL_SEARCH` off. Chinese: `Intl.Segmenter` words plus character bigrams of Han runs; English and Italian: whitespace words, accent folding, the English `'s` suffix, eleven Italian elision prefixes; no stemmer in any pack (`11-RESEARCH.md` R2). Base lexical version 2; the dictionary adds 1, Italian stemming 2, quantity tokens 4 (`config.ts:1255-1257`). `RAG_LANGUAGE_AWARE_INGEST` is `off` in the baseline; chunks carry a detected language (`und` share 0.0000). `RAG_LEXICAL_SEARCH` and `RAG_LEXICAL_SCORING` need **no** `rag:relex`: they read the stored text. A relex is needed only for the ingestion-side lexical switches, which belong to L. VERIFIED. R's lexical version is in no Finance record: read it once (expected 2). OPEN until read.

**(b) BM25 statistics and D-33.** Statistics are per tenant, chunking profile and chunk language (`0900_lexical_stats_schema.sql`); a tenant without ready statistics silently falls back to `ts_rank_cd`. Legal's rule G8-5: R receives no relex, rechunk, re-parse or tenant data; lexical statistics are allowed; chunk count and lexical version are read before and after. The reasoning carries over: the statistics are derived counts in their own tables, nothing a dense or `ts_rank_cd` reference run reads changes, and `rag:lexstats -- disable` removes them. But Finance's Common definitions do not name statistics: register the sentence first (rule G6-5). Because the fallback is silent and the trace has no detail code, Legal proves BM25 with a three-part check: `rag:lexstats check` before and after, the process log line `tenants with ready lexical statistics: <n>`, and a ranking control against the `ts_rank_cd` twin on at least 30 items. Finance needs the same. The baseline already shows BM25 better on `same` and worse on `all`, `cross`, `q:zh`, `q:en` (G4-2): register the lexical rungs as arms that can lose.

**(c) Rerankers.** Model ids (`src/lib/rag/rerank/select.ts:70-93`, VERIFIED): Voyage `rerank-3` (quality, or the id of `RAG_RERANK_VOYAGE_MODEL_BY_LANG`) and `rerank-3-lite` (fast); Cohere `rerank-v5.0-pro` and `rerank-v5.0-fast`; local `bm25-v2`. `auto` takes Cohere when `COHERE_API_KEY` is set, else `local_bm25`; never Voyage. So the baseline's `rerank-3` is what the product calls under `RAG_RERANKER=voyage` at the default tier. All three languages pass the validator (`rerank/languages.ts:12-18`).

- Prices: `config/rag/price-table.json` has `rerank:voyage` and `rerank:cohere` with `usd: null`. Read on the vendor page into the price file: `rerank-3` $0.05, `rerank-3-lite` $0.02 per million tokens (`prices-11-07.md`, row M-08). Cohere has no per-model price line: `not run (no price line)`, as in plan 11-07.
- Candidate count: up to `rerank_input_cap` 75 of a pool of 75 (the baseline reranked 50). The eval override `rerank_input_cap` (25 to 100) registers other caps; on a deployment the knob is `RAG_RETRIEVAL_PARAMS_OVERRIDE` (`config.ts:429, 858-882`).
- Timeout: 600 ms for chat and embed, 250 ms voice, 60,000 ms for the eval profile (`config.ts:71-106`). An eval run never shows the chat timeout: read `stage_latency_ms.rerank` and report the share at or under 600 ms.
- `RAG_RERANK_LOCAL_STATS=tenant` needs the statistics; `RAG_RERANK_LOCAL_IDF=lucene` changes the idf form. Optional variants of f5l.
- A registered arm that reranks the dense-only pool tells whether the lexical leg is needed for cross-lingual questions (the baseline's fused pool had `cross` recall 0.411).

**(d) Refusal.** With `RAG_REFUSAL_THRESHOLD=false` the similarity floor decides: refuse when the best dense similarity among the fused hits is at or below the floor (`src/lib/rag/refusal/floor.ts:54-90`). The floor is the profile's `score_calibration.context_threshold`: 0.65 for the legacy profile and for any profile whose calibration is `{}` (`floor.ts:33-41`; seeds `multi-tenant-setup.sql:2911-2924`). With the switch `true` a cell applies only when one exists for the reranker in use; `eval/config/refusal-thresholds.json` holds fixture cells only, which never apply outside eval, so the same floor decides. VERIFIED.

- The floor reads the dense leg, which every rung shares: **the refusal decisions are the same on f2 to f5** while no cell applies. INFERRED; the tracer checks it.
- The baseline: 36% of answerable DEV items have a top-1 cosine below 0.65 (54% of `cross`, 59% of `q:zh`); cosine AUROC 0.812 against 0.980 for the `rerank-3@50` score (G4-6). As served, about a third of answerable questions are refused on every rung.
- A site arm can: run as served and report the two refusal rates; run `RAG_REFUSAL_FLOOR=legacy_rule` as one more as-served arm; compute offline from the twin's traces the AUROC of the rerank score and the false-refusal rate at a false-answer rate of at most 5% (report only, DEV-fitted). It cannot: write a cell (`eval/config/` is closed by D-04; D-32 forbids calibrating) or run `rag_eval.calibrate refusal --base-url` (no organisation is sent, so 403; `P10/MILESTONE-DELTA.md` capabilities 1 and 8).
- Legal reads the two refusal rates per arm (G8-9) and registers no threshold; it does not separate the floor from retrieval. For Finance that separation decides the design. Hand-off note: a per-deployment refusal calibration, and the floor's scale for a non-legacy profile.

**Reading design.**

- Reference: the retrieval twin of f2 on R, 357 DEV items (280 answerable, 77 no-answer). Each arm's twin against it, and against the previous rung (Legal G8-9): paired difference, 95% interval, the three readings.
- Sets: `all`, `same`, `cross`, `q:zh`, `q:en`, `q:it` and the nine cells. Below 30 and report only: `zh->zh` 15, `zh->en` 29, `zh->it` 26, `en->zh` 18, `it->zh` 17, `multi_step_calc` 24, type `cv` 24. No-answer per language (24, 27, 26) is above 15.
- Metric and seed. The repository's tools: `recall_at_5`, `recall_at_10` (gold spans hit over gold spans, `paired.py:43-58`), `mrr`, two refusal rates; seed 20261123, 10,000 resamples. Common definitions: binary Recall@10, seed 20261128. Two sound ways: (i) as Legal, `rag_eval.phase_compare --spec <schema 3> --runs <map>` with `item_groups` by id pattern, recording the tool's seed; (ii) a scoring script on `ops/orchestrator-briefs` that reads the per-item rows and writes the results shape `K readings` already checks, with seed 20261128. Recommended: (ii), one definition and one checker for the phase.
- Noise (Legal G8-10): the leader's twin twice; mean differences recorded; no band changes.
- Leader (Legal G8-11): keep arms shown better than the reference on `recall_at_10` on `all` and not shown worse on any read set; take the highest mean; arms that read `no difference shown` against it are tied; among tied arms no third party wins, then fewer switches; none kept means f2. Finance addition: an arm better on `same` and worse on `cross` is recorded and is not the leader; the per-pair table goes to the owner (DOM-05).
- Base of the rerank arms (Legal G8-8): f4, unless f4 is shown worse than f3, the statistics are not ready, or the BM25 check fails twice; then f3. Finance addition: if f3 is shown worse than f2 on `all`, f2.
- Reference A probe (Legal G8-7): 5 seeded DEV questions under `f0-default` on R, `served` or `not servable on R`; R is not changed to make it pass.

## Q3. Cost of site runs

Actuals: OS-05-2, 13 requests, $0.05 as a bound (935 question bytes). OS-07-1: 19,110 question-embedding tokens for 357 items ($0.0004); `rerank-3` 8,144,236 tokens for 357 calls on 50 passages ($0.41): 22,813 tokens a call, 456 a passage. Legal's tracer: 4,660 tokens, $0.0001.

| Run | Arithmetic | Estimate | Cost source |
|---|---|---|---|
| Tracer, 20 items | 20 × 256 tokens at $0.02 per million | under $0.001 | `computed`, `query_bytes` |
| A rung without a hosted reranker | 357 × 256 = 91,392 tokens at $0.02 | $0.002 | same |
| `rerank-3` rung, cap 75 | 357 × 75 × 456 = 12.2 M expected; × 1.25 margin = 15.26 M at $0.05 | $0.61 expected, **$0.76 bound** | `response`: rerank tokens on the traces; plus `query_bytes` |
| `rerank-3-lite` rung | same tokens at $0.02 | $0.31 bound | same |
| Leader second run | one run of the leader | $0.002 or $0.76 | same |

Voyage's free allowance is not counted, so the record keeps upper bounds. The 1.25 margin is INFERRED; a 20-item tracer of the rerank arm (about $0.04) measures tokens per call first. Above 570 tokens a passage the estimate is recomputed and, at $3.00 or more, waits for the owner. Proposed caps: `site-arms` $6.00; `site-embed` $6.00 (Q4 b). Legal: $10.00 for three plans.

## Q4. Embedding on the site

**(a) Profiles on trunk** (VERIFIED: `supabase/multi-tenant-setup.sql:2908-2924, 17803-17806, 22189-22192`; migrations 0307, 0308, 0440, 0652, 0811; `src/lib/rag/embeddings/catalog.ts:61-67`; `config/rag/embedding-model-languages.json`):

| Profile id | Model | Dims, storage | Host, key | Status, seed | Scope, languages |
|---|---|---|---|---|---|
| `openai-3-small-1536` | `text-embedding-3-small` | 1536, `legacy_column` | OpenAI or OpenRouter | `active`, 0307 | global; zh, en, it |
| `voyage-4-large-1024`, `-2048` | `voyage-4-large` | `halfvec` | `api.voyageai.com`, `VOYAGE_API_KEY` | `available`, 0307 | global; zh, en, it |
| `qwen3-8b-1024`, `-2048` | `Qwen/Qwen3-Embedding-8B` | `halfvec` | DeepInfra, `DEEPINFRA_API_KEY`; OpenRouter fallback (`qwen.ts:52-72`) | `available`, 0307 | global; zh, en, it |
| `bge-m3-1024` | `BAAI/bge-m3` | 1024, `halfvec` | DeepInfra, OpenRouter or sidecar | `available`, 0811 | global; zh, en, it |
| `voyage-finance-2-1024` | `voyage-finance-2` | 1024, `halfvec` | Voyage | `available`, 0440 | `financial_report`, `invoice_receipt`; **en** |
| `voyage-law-2-1024` | `voyage-law-2` | 1024, `halfvec` | Voyage | `available`, 0440 | `contract_legal`; en, zh |
| `ft-a-1024`, `ft-b-1024` | `unbound` | 1024, `halfvec` | operator endpoint | `available`, 0652 | slots, off |

No SQL is needed for `voyage-4-large` or `Qwen/Qwen3-Embedding-8B`: rows and one partial HNSW index per profile (`m=64`, `ef_construction=200`) exist since the schema was applied. `Qwen/Qwen3-Embedding-4B` is in no catalog entry or row; a model outside the catalog cannot be served by configuration. A Qwen arm can send text to OpenRouter (row E-01) when DeepInfra fails: say so in the egress lines.

**(b) Mechanics.**

- `RAG_EMBEDDING_PROFILES=on` makes the registry the source of the active profile; off, the legacy profile is used with no registry read (`active-profile.ts:96-100, 228-241`). It is classified `side: both, mechanism: reembed`: on, it changes the fingerprint of later ingests, and ingestion dual-writes every `backfilling` profile.
- `npm run rag:reembed -- --profile <id> [--dry-run] [--batch-size 128] [--tenant <key>] [--derive-from <id>]`; `--resume <runId>`; `--rollback <runId>` (`reembed/cli.ts:25-31`). **No `--budget` flag.** The dry run prints chunks, `cl100k_base` token estimates and dollars per tenant. A run prints `tokens reported by the provider` and stores them in `embedding_backfill_runs.tokens`.
- A run writes (`0442_reembed_scope.sql`): for an unscoped profile `embedding_profiles.status = 'backfilling'` (a deployment-wide row); a run row; one row per chunk and profile in `chunk_embeddings` (tenant key copied from the chunk); gaps. It reads current, `ready` chunks and updates no row of `document_chunks`.
- Counts: 42,167 current, ready chunks in R. On the 29,880-chunk DEV index `voyage-4-large` reported 12,742,149 tokens (426 a chunk), Qwen 12,811,325, `voyage-finance-2` 7,617,724 on 15,909 English chunks (479). Scaled to 42,167 chunks with the product's text (section path plus content) taken 5% longer: about 18.9 M tokens.

| Re-embed for R | Tokens | Price | Estimate | × 1.10 margin |
|---|---|---|---|---|
| `voyage-4-large-1024` | 18.9 M | $0.12 | $2.27 | $2.50 |
| `qwen3-8b-1024` | 19.0 M | $0.01 | $0.19 | $0.21 |
| `voyage-finance-2-1024`, every `financial_report` chunk | 19 to 20 M | $0.12 | $2.3 to $2.4 | $2.65 |

  The binding figure a step commits is the dry run's tokens times 1.10. INFERRED.
- Time: plan 11-07 embedded 29,880 chunks at about 14 minutes a model; expect 20 to 30 minutes a profile plus HNSW inserts. INFERRED.
- Disk (extends R6). Measured 1,007 MB for 42,994 chunks. R6's method gives 934 MB for these counts, 8% under, inside its ±25%.

| State | Size | Basis |
|---|---|---|
| Today | 1.0 GB | measured |
| One 1024-dimension profile on R | + 0.25 to 0.35 GB | ASSUMED 6 to 8 KB a row |
| One 2048-dimension profile | + 0.45 to 0.6 GB | ASSUMED |
| R with both global candidates and the binding | 1.8 to 2.1 GB | sum |
| Organisation L | + 0.96 GB (1.15 with 20% bloat) | measured less the fixed part |
| R and L, each with three profiles | 3.6 to 4.2 GB, about 5 with bloat | sum; disk 8 GB |

  Micro cannot hold these indexes in memory; local latency is recorded, never read against a budget. Save `pg_database_size` before and after each re-embed.

**(c) Serving a candidate.** The active profile is one pointer for the whole database (unique partial index, 0307): activation covers R, L and E at once. Its gate counts every current, ready chunk without a vector for the target (`0706_activation_gate_external.sql:45-56`), so it is refused while R's chunks lack them. Three ways to serve a non-active profile (VERIFIED):

1. **The eval route, per request:** `options.embedding_profile` (`route.ts:930`; `search.ts:242-266`). Needs `RAG_EMBEDDING_PROFILES=on` in the process and the tenant's vectors; `hybrid_search_chunks` asks for no status (`0936:247`). The CLI refuses the flag with `--base-url`, but `runEval` accepts `requestOptions.embedding_profile` with a `baseUrl`; `eval/harness/binding-compare-live.mts:181-196` calls it so. A short driver on `ops/orchestrator-briefs` that imports `runEval` and calls `runner score` runs an embedding arm without touching the harness. INFERRED to work end to end.
2. **A rollout, per tenant:** `RAG_ROLLOUTS=true`, `npm run rag:rollout -- start --kind embedding_profile --candidate <id> --tenants <keys>` serves the candidate on chat and embed too (`rollout/cli.ts:34-40`). `promote` needs the gate of `config/rag/rollout-policy.json` (7 days, 30 samples). The route to serve L or a pilot tenant without a database-wide activation; not needed on DEV.
3. **Activation** (Q6).

The trace names no embedding profile: `effective_config.embedding_model` is the variable `OPENAI_EMBEDDING_MODEL` or its default whatever served (`src/lib/rag-eval/trace.ts:75`). Proof that a candidate served: `run.json.request_options.embedding_profile`, a `retrieval_config_hash` that differs from the reference's (`v2/result.ts:386-390`), and a ranking control (ranks differ on at least half of 30 items). A profile field on the trace is a hand-off note (Legal capability 28 is the same gap for chunking profiles).

`eval/harness/run-profile-compare.mts` is an in-process fixture harness with no `--base-url`; its output is `wiring_proof`, refused as `fixture_evidence` (`embeddings/cli.ts:745-748`). The EMB-05 path needs a real comparison with `gate_passed`, a `pre_migration` slice, the backfill run id and a date after the last vector (`0706:66-106`). The harness has no live mode for the global comparison; the binding comparison has one.

**(d) Bindings.** `RAG_DOMAIN_EMBEDDINGS=on` (needs the profiles switch). A binding is (doc type, tenant key or deployment-wide, profile, status) (`0440`; `bindings.ts:245-266`); an active one adds a dense leg over that doc type for chat, embed and eval (`binding-legs.ts:56, 98-120`). **No language scope exists**: not in the row, the leg or the scoped re-embed (`rag_reembed_pick` filters by tenant and doc type). So a `voyage-finance-2-1024` binding on `financial_report`:

- needs a binding row in `backfilling` for the tenant before the re-embed (`rag_reembed_require_binding`): a registry write, not an activation;
- embeds all 42,167 chunks, Italian and Chinese included, with a model that declares English only;
- adds a leg whose out-of-declaration candidates enter the fusion.

Choices: (1) measure it by the eval override `options.embedding_bindings` (`binding-legs.ts:112-114`), read `en->en` as A-11 says, and show `all` and `cross` so harm to other pairs is seen; (2) hand-off note "a binding scoped by document language", no run; (3) another doc type for English documents on L, which changes the processing profile: not recommended. Recommended: (1) plus the note. `run-binding-compare.mts --base-url` does bind, re-embed and three arms in one command, but binds **deployment-wide**, re-embeds every tenant and needs both switches on the server (`binding-compare-live.mts:25, 154-166`): use its steps by hand with `--tenant`.

**(e) The D-33 question.** No request-time path embeds chunks, so **a candidate cannot be measured through the application without writing vectors for the measured tenant.** The in-memory route (plan 11-07) is the only one that writes nothing, and it is done.

| Option | Writes | Cost, time | Risk |
|---|---|---|---|
| **1. Wait for L:** ingest L, prove it equal to R, re-embed L only, measure on L | L (212 documents, about 43,000 chunks), then L's vectors; the profile turns `backfilling` | ingest bound $1.81, about $0.35 billed, 266 minutes, + 0.96 GB; then Q4 b | slowest; readings carry re-ingest noise; R still needs vectors at activation |
| **2. Side-by-side vectors on R** under an amended definition | `chunk_embeddings` rows for R's chunks; registry status; run rows. No row of `documents` or `document_chunks` | Q4 b only: about $2.7 bound, about an hour, + 0.5 to 0.7 GB | `reembed` is a rebuild mechanism by name; HNSW inserts load Micro; a later ingest with the switch on dual-writes the profile |
| **3. A small organisation D** with the 50 DEV documents (7,514 chunks) | a fourth organisation, its ingest and vectors | ingest bound about $0.33; re-embeds about $0.45 | the pool is 18% of R: recall inflated, readings do not transfer |

Why option 2 leaves the reference unchanged, and the proof:

- With `RAG_EMBEDDING_PROFILES` unset the application reads neither the registry nor `chunk_embeddings`; with it on and the pointer unchanged the active profile is still the legacy column.
- From saved answers: (i) `index-state` for R before and after (chunks, legacy-vector count, lexical version) equal; (ii) `profile-vectors` for R: 0 before, 42,167 after, per profile; (iii) the f2 twin run again on the 357 items: candidates and ranks equal to the reference run on N of N, or within the ladder's measured noise; (iv) database size before and after; (v) `rag:reembed -- --rollback <runId>` is the registered way back.
- Amendment text: "R's documents, chunks, chunk text, lexical text and legacy vectors are never rebuilt and R receives no tenant data. Additive rows keyed to R's chunks in `chunk_embeddings` and R's lexical statistics rows are allowed; each is read before and after and has a registered removal."

**Recommendation:** option 2: the activation gate forces the same write on R later, the paired design against the existing reference is cleaner than a re-ingested index, and the write is additive, proven and reversible. It amends a registered definition and the orchestrator's hard rule, so **the owner decides** (decision 19). Plan both branches; no session picks.

## Q5. A reranker and `RAG_REGISTRY_TEXTS` as site settings

**Variables.** `site-variables.json` is an exact set: `K env-names` fails on an unlisted name, and `RAG_REGISTRY_TEXTS`, `RAG_EMBEDDING_PROFILES`, `RAG_QUERY_LAYER` are on its `absent` list. A site change starts with a new commit of that file (a new stage; names leave `absent`) and a helper that knows the stage. For Voyage: `RAG_RERANKER=voyage`, the tier, the leader's lexical pairs if any, `RAG_RETRIEVAL_PARAMS_OVERRIDE` for a smaller cap, `RAG_STAGE_TIMEOUTS` for another budget, and `VOYAGE_API_KEY` as a Sensitive value from a new key named `rag-fin` that the owner creates and pastes (D-10).

**Egress.** Row E-04 is admitted for `eval`; `serve` is admitted "after the opt-out" (`resources.md` M-07, M-08), which needs a payment method and an organisation admin on Voyage's dashboard (`egress.md`). Decision 11 covered evaluation text; a serve decision per row is new.

**Latency.** Report-only budgets: chat `rerank` 600 ms, total p95 2,000 ms (`eval/config/latency-budgets.json`); the stage timeout is also 600 ms. A rerank that times out degrades the stage and the request goes on without it (INFERRED; read `stage_status.rerank`). The baseline's p50 0.24 s and p95 2.36 s at 50 passages came from a cloud session through its proxy; the site sends up to 75 from Vercel `dub1`. Neither is the site's number. The ladder records p50, p95 and the share at or under 600 ms for both Voyage models, labelled local; after a redeploy the owner asks a few signed-in questions.

**Redeploy.** Plan 11-04 released by the word `release finance`: a fast-forward push of the deploy commit to `finance-site-release`, the pair rule GS-6 (schema commit equals deploy commit), GS-7, and the deployment list read before and after (GS-8). Two routes for a settings change: (i) a new deployment of the same commit after the variables change (run-time variables need a new deployment; the pair rule holds); (ii) a push of a newer commit, which the pair rule stops while eight migration files differ. Recommended: (i). From Legal's plan 10-21: record the state to restore once before the first deploy (`state to restore: <NAME> <SHA-256 of its value>`); a variable whose value Vercel does not show is recorded as `unreadable` with the hash of its identity (`id`, `updatedAt`), is never removed, re-added or edited by the scripts, and the restore is read against that identity. Every deployment is owner-started.

**`RAG_REGISTRY_TEXTS=true`.** The answer turn reads fixed texts from the registry in the answer language (`answer-turn.ts:210`). On this site the chat's strict refusal and outage message are already in the question's language (A-19). The switch adds the other registry texts (citation and notice texts, labels, the answer-language line) and the embed route's unavailable message; English texts are byte-identical (`tests/rag/lang/texts-equality.test.ts`). It enters the answer configuration hash (`v2/config-hash.ts:106-156`) and touches no retrieval stage. A registered check reads: (1) a twin run with the switch on gives the same candidates (identity, under $0.01); (2) after a redeploy the owner asks one answered and one refused question per language, with a registered value per record line as in rule GS-10. Which texts are visible while citations and the Phase 5.2 rules are off is OPEN: the plan lists the keys the chat route reads with only this switch on, or the check has nothing to see.

## Q6. Activation and D-32

Allowed now ("measure on DEV as a candidate"): every arm of Q2; a candidate's vectors for one organisation (after decision 19); a binding row in `backfilling` for the scoped re-embed, set back to `available`; the eval overrides. None changes what a chat request is served.

| Act | Needs | Waits for |
|---|---|---|
| Activate a global profile (`rag:embedding -- activate`) | vectors for every current chunk of the database; `record-evidence` from a real comparison, `gate_passed`, `pre_migration`, the run id, fresh evidence (`0706`) | the real set, the verdict `better`, the owner's settings decision (D-39 to D-41); and a live global comparison the harness lacks (hand-off note) |
| Activate a binding (`activate-binding`) | `record-binding-evidence` from a live comparison whose doc-type slice counts real items (`binding-ops.ts:95-104`) | the real set (v1 is `claude_draft`). Legal G14-10: `historical` items count for the scorecard, never as binding or activation evidence. Whether Finance's reviewer items count is OPEN |
| A default or profile once the gate population is `real` | `rag_eval.ship_check --baseline --candidate --target recall_at_10 --gate-population <file>`: 100 or more approved real items, no slice beyond 0.02 | the real set; `eval/config/gate-population.json` stays `legacy` (D-04); the site passes `configs/gate-population.finance.json` |
| Lexical search, a reranker or registry texts on the deployed site | a new commit of `site-variables.json`, the serve decision, the owner's word | by D-41 the production configuration is the one the scorecard names. A change on the pre-launch site earlier is the owner's call (decision 21); recommended: measure only |
| Calibrate a refusal threshold | a cell in `eval/config/` | a milestone capability (Q2 d) |

## Q7. Helper and registration

**Unchanged:** `pushed`, `decisions`, `line`, `count`, `stop-answers`, `sha`, `jsonl`, `items`, `nofn`, `on-branch`, `target`, `egress`, `owner-go`, `ops-rows`, `sql-expect` (eight registered queries), `env-sh --arm <file> --allow <names>` (an `absent` name passes when the arm file carries it), `isolation`, `ingest-check`, `doc-type`, `md-tables`, `register`, `review-note`.

**New table entries only:** `CAP_USD`, `STEP_CAPS`, `STEP_WORDS`, `GATE_AMENDMENTS` (the gates commit that registers the later waves, with its steps), the two step lists of `11-OWNER-STEPS.md`, the exits. `preflight`, `auto-step`, `owner-started` then work as they do.

**Missing:**

| Need | Legal's command and what it reads | Interface needed in `K` |
|---|---|---|
| Accept a run | `run --run --items --count-record --items-sha-record --registered <arm> --config-differs-from --bm25-check --trace-lexical-version`: traces and `run.json` against arm file, item file, freeze record | the same, plus `--tenant-documents <saved answer>`, `--kept-max`, `--refused none\|as-floor`, `--profile`, per-category counts |
| Usage of a run | `run-usage --run --step --embedding --rerank --arm`: prints `computed` `query_bytes` and `response` `rerank:usage_total_tokens` lines | the same; in `spend` the basis `query_bytes` and run lines (`run`, `component`). `K spend` has `sql_bytes`, `file_bytes`, `jsonl_bytes` only |
| BM25 served | `bm25 --run --log --control --lexstats` | the same |
| R unchanged | `index-state` and its query (chunks, lexical version) | plus legacy-vector and per-profile vector counts; queries `reembed-runs` (run, profile, tenant, status, tokens: the cost source of a re-embed) and `db-size` |
| Reference A probe | `probe-a --run --record --min` | the same |
| A saved command output | `logged --file --need --absent --exit` | the same (re-embed, `rag:lexstats check`, `rag:embedding status`) |
| Readings | Legal reads `phase_compare` output by rule | `readings --rules <new>` over the scoring script's results file: kinds against the reference twin and against the previous rung, leader recomputed |
| Arm files | hashes against `configs/README.md`, a plan hash | `arm-files`: every listed hash; a twin differs from its arm by exactly the two additions |
| Gold-join parity | none | `tracer-parity --run --ranks --min` |
| Later site stage | `first-state` (restore check) | `env-names --stage <new>`; a `first-state` equivalent |
| Profile served | `profile-served` (chunking profiles) | `--kind embedding`: every candidate chunk has a vector of the profile, plus hash and ranking control |

Precedent: plan 11-09, tests first in `checks/test_phase11_checks.py` (53 tests), no project call.

## Q8. Stub facts for three later plans

**(a) Organisation L.** Goal: a second full index for every rebuild and all tenant data. Depends on: the ladder's leader (equivalence is the leader on L against the leader on R, Legal G9-3); decision 19. Owner checkpoints: accept the storage projection (L adds about 0.96 GB, 1.15 with bloat; with profiles see Q4 b); the cap; the ingest word (it writes 43,000 chunks). Cost basis: plan 11-05, $1.81 as the `sql_bytes` bound, dry-run projection $0.30, 266 minutes; cap `index-l` $3.00. Legal analogue: plan 10-14, group G9. Notes: sidecar with `--extra chunking --extra hidden-text`; a stack commit with merge train 85, or two documents fail again; with a BM25 leader, enable L's statistics first. Open: whether L is ingested with `RAG_EMBEDDING_PROFILES=on` (dual-write; a fingerprint that differs from R's).

**(b) Real set, scorecard, go-live.** Goal: verdict `better` or `no_gain` against Reference A and B on a real population from TEST groups, then the settings decision and the production build. Depends on: a human reviewer with financial training who reads two of the three languages; a computer (the review panel is in the Config UI, which the site does not serve: a local station with `RAG_DOMAIN_EXPERT_REVIEW=true`); the candidate; Reference B from the owner's values. Owner checkpoints: the reviewer; the station; write runs for the grant and the promotion; the scorecard go; the settings decision. Cost basis: Legal registers $0.50 for evidence search; the reviewer's hours are the cost. Legal analogue: plans 10-13 (G14), 10-20 (G15), 10-21 and 10-23 (G16). State: the owner found no reviewer (A-20). Legal closed plan 10-13 with `G14: not met: no real set` and `legal scorecard: not built (no real set, G14)`: the population `real` counts only items a person wrote or labelled. Plan the Finance stub with that branch from the start. Open: the slice design of D-40 (51 or more gated items per pair slice at the 0.02 band; fewer pairs, a wider registered band or a minimum slice size are the ways through); the provenance of the reviewer's items.

**(c) Chinese issuers, Docling host, `myrag-staging`.** Goal: more Chinese evidence (the five short cells exist because DEV and TEST hold no Chinese tables; Chinese is 359,152 of 16.2 M tokens), a parse host for PDF-only sources, a staging project. Depends on: rule G5-8 (`Chinese issuer pages: 12 rows read`; each row admitted only by G5-1) or a permission; new documents are new groups; items for them are a new version of the set, which reopens the review question. Owner checkpoints: admit rows or ask permissions; a host; the project. Cost basis: none measured. Legal analogue: none. Nothing here blocks items 1 and 2.

## Q9. Pitfalls from the executed records

| # | What went wrong | Where | Design it out |
|---|---|---|---|
| 1 | The harness dropped items by category; the tracer caught 17 of 20 | Legal 10-12 | keep the tracer and counts per category from the run's own files |
| 2 | The app's embedding call bypassed the proxy (401): the `openai` SDK ignores `NODE_USE_ENV_PROXY` | 11-05, Legal 10-12 | preload in the wrapper (`NODE_OPTIONS=--require=global-agent/bootstrap`, long form); one tiny request per host first |
| 3 | `src/lib/env.ts` requires `OPENAI_API_KEY` in development: 500 on every request | 11-05 | set each required key by command to the proxy placeholder |
| 4 | The default sidecar could not run the sample dry run (`docling_core`, `pypdfium2`) | 11-05, decision 16 | for L install both extras; retrieval arms start no sidecar |
| 5 | A publish hit the 8 s timeout; 1028 to 1031 were applied mid-run by the owner desk | 11-05 | read the applied migrations first; state which of 1026, 1027, 1032, 1033 are present |
| 6 | The stack commit drifted from the schema commit | 11-05 | one `stack commit` line per plan with the `supabase/` paths that differ |
| 7 | The eval route gave no answer `usage`; the usage file held bounds | 11-05 | ladder runs are retrieval only |
| 8 | A script read a wrong field name of the route's answer | 11-05 | the helper reads the trace by its contract; the tracer runs every check |
| 9 | Two read queries went out empty (shell quoting) | 11-07 | send registered queries from a file |
| 10 | A permission classifier refused an operator sign-in | Legal 10-10 | arms need no operator session; a plan that needs one says so up front |
| 11 | A plan closed `not run (cap not approved)` | Legal 10-11 | ask the new caps before the helper plan |
| 12 | The human review could not be staffed; an amendment after results | 11-06, Legal 10-06 | the real-set stub carries its `not met` branch from the start |
| 13 | A batch outlived its session | 11-06 | a re-embed resumes with `--resume <runId>`; register `re-embed in progress (<step>): run <id>` |
| 14 | The owner was away at a checkpoint | 11-07 | mark which steps are automatic; a write to R, a re-embed and a deployment are not |
| 15 | The Management API answered 502 and 504 | 11-05 | a registered retry; a failed read is a logged row |

## Proposed gate rules

Draft ids: **G6** (site arms and the ladder on R), **G7** (embedding and reranker on the site). The planner assigns final ids against researcher B's groups.

| Rule | What is measured | Reading | Not-run readings |
|---|---|---|---|
| G6-1 route | every arm through `run-smoke.mts` (or the registered `runEval` driver) with `--base-url` of a local process, `--org`, the DEV half file by hash, an arm copy with empty `env`, `--no-gate`. Not used: `regression run`, `calibrate refusal --base-url`, `lexical_compare --base-url`, sweeps | `K run`; line `stack commit` | none |
| G6-2 configuration | Legal G8-2 on the first trace; `deployment_mode` `multi-tenant` | `K run --registered` | a second failure stops the plan |
| G6-3 stage served | lexical rank in `legs`; `stage_status.rerank` `ok` with a `rerank_score`; the BM25 check; twin: no refusal, at most 10 kept | `K run`, `K bm25` | `<arm>: not proven (BM25 serving)` |
| G6-4 counts, tenant | items scored = item file lines = `dev items`, per category; every candidate document is R's | `K run` | none: a difference stops |
| G6-5 organisation R | no relex, rechunk, re-parse, re-ingest or tenant data; lexical statistics allowed; state read before and after | `K index-state` | none |
| G6-6 tracer | 20 stratified items; f2 twin, f2 as served, f3 twin; parity with arm 0 | `K run`, `K tracer-parity` | none: a failure stops |
| G6-7 Reference A probe | 5 seeded DEV questions under `f0-default` on R | `K probe-a` | `not servable on R` is a reading |
| G6-8 rerank base | f4, else f3, else f2 (Q2); the dense-only rerank arm always runs | `K readings` | `f4: not run (statistics not ready)` |
| G6-9 reading | from the twin: `recall_at_10`, `recall_at_5`, `mrr` against the f2 twin and the previous rung, six pooled sets, nine cells. As served: the two refusal rates per question language, report only. Latency labelled local | `K readings --rules g6` | `not read (cell below 30): <set>` |
| G6-10 noise | the leader's twin twice | record lines | `leader second run: not run (cap)` |
| G6-11 leader | the rule of Q2 | `K readings` | `leader: f2-v2-dense (no arm kept)` |
| G6-12 third party | an allowed egress row and a price line | `K egress`, preflight | `not run (owner decision 11)`, `not run (no price line)` |
| G6-13 refusal | AUROC of the top dense similarity and the top rerank score; false-refusal rate at a false-answer rate of at most 5%; per language | line `G6-13: reported only; no threshold proposed (D-32)` | none |
| G6-14 no activation | no profile, binding or chunking profile activated; the site unchanged | `K logged` on `rag:embedding -- status` | none |
| G7-1 definition of R | decision 19 (a): the amended definition is committed before the first re-embed; (b): the group runs on L | `K decisions` | `waiting for the owner: organisation L` |
| G7-2 re-embed | dry run first; estimate = its tokens × 1.10; one tenant-scoped run per profile; its token count is the cost; status before and after | `K logged`, `K sql-expect --name reembed-runs`, `K spend` | `<profile>: not embedded (estimate above the cap)` |
| G7-3 identity | after a re-embed on R: `index-state` equal; the f2 twin again, equal on N of N or within noise | `K index-state`, `K run` | `G7-3: FAIL`: rollback by `--rollback <runId>`, stop |
| G7-4 embedding arms | per candidate: the f2 twin with the profile, and the leader's switches with it | `K readings --rules g7` | `not run (not in the catalog)` for the 4B model |
| G7-5 profile served | Q4 c proof | `K profile-served --kind embedding` | `not proven (profile serving)` |
| G7-6 binding arm | eval override against the f2 twin and the control leg; read on `en->en`; other cells shown, labelled outside the declared language | `K readings`, `applicable: ["en->en"]` | `binding arm: not run (language scope not expressible)` |
| G7-7 size | database size before and after each re-embed | saved query | none |
| G7-8 site settings | new commit of `site-variables.json`, serve decision, state to restore, the owner's word, a smoke | `K env-names`, `K owner-started` | `site settings: not changed (owner decision <n>)` |

## Proposed steps and caps

| Step | Plan | Kind | Estimate | Cap | Cost source |
|---|---|---|---|---|---|
| OS-11-1 tracer | 11-11 | automatic | 3 runs and a repeat: 4 × 20 × 256 tokens at $0.02: under $0.01 | `site-arms` | `computed` `query_bytes` |
| OS-11-2 ladder, no hosted reranker | 11-11 | automatic | probe, f2 as served, twins of f2, f3, f4, f5l, a control twin, `legacy_rule`: 8 runs counted twice × 91,392 tokens: $0.03 | `site-arms` | same |
| OS-11-3 hosted rerank arms | 11-11 | automatic under $3.00 | arm tracer $0.04; `rerank-3` on the kept base and the dense pool 2 × $0.76; lite $0.31; one repeat $0.76: **$2.63** | `site-arms` | `response` rerank tokens; `query_bytes` |
| OS-11-4 leader second run | 11-11 | automatic | $0.002 or $0.76 | `site-arms` | same |
| OS-12-1 re-embed, global candidates | 11-12 | owner-started, word `start finance re-embed`; write run `W-12-1` | dry-run tokens × 1.10: about $2.50 + $0.21 = **$2.71** | `site-embed` | the run's reported tokens (saved output, `reembed-runs`) |
| OS-12-2 embedding arms | 11-12 | automatic | per candidate a twin, the leader's switches, a repeat; $0.011 a run on Voyage; a rerank combination adds $0.76: under $1.00 | `site-arms` | `computed`, `response` |
| OS-13-1 scoped re-embed | 11-13 | owner-started, word `start finance binding re-embed`; write run | about **$2.65** | `site-embed` | as OS-12-1 |
| OS-13-2 binding arms | 11-13 | automatic | control, candidate, a repeat: under $0.05 | `site-arms` | `computed` |
| OS-14-1 settings deployment | 11-14 | owner-started, word `redeploy finance` | no metered spend | none | none |
| OS-14-2 smoke | 11-14 | the owner's act, reply `smoke done` | under $0.01 | none | none |

Caps to ask: `site-arms` $6.00, `site-embed` $6.00, later `index-l` $3.00. The automatic steps add up to at most $4.48. OS-11-2 and OS-11-3 differ by vendor row and cost source, not by size: no step is split to get under $3.00.

## Proposed owner decisions

Numbers continue after 16.

| # | Question | Options | Recommendation | Other answers lead to |
|---|---|---|---|---|
| 17 | Approve the plans of items 1 and 2 | approve / change / reject | approve | change: `waiting for the owner: plan revision (decision 17)`; reject: nothing runs |
| 4 | Caps `site-arms` $6.00, `site-embed` $6.00 | approved / not approved | approved | `site ladder: not run (cap not approved)`; `embedding arms: not run (cap not approved)` |
| 18 | Evaluation text to rows E-03, E-04 for site arms | yes / no | yes (decision 11 reads `yes`; re-read by value) | arms on the row: `not run (owner decision 11)` |
| 19 | Where candidate vectors are written | (a) on R under the amended definition / (b) only on L / (c) none before the scorecard | (a) | (b): `embedding arms: waiting for organisation L`; (c): `embedding arms: not run (owner decision 19 (c))` |
| 20 | The binding that cannot be limited to English | (a) measure, read `en->en`, show the rest / (b) note only | (a) | (b): `binding arm: not run (language scope not expressible)` |
| 21 | Change the deployed site before the scorecard | (a) no / (b) the leader's query-side switches / (c) also the hosted reranker | (a) | (b), (c): plan 11-14 runs; (c) needs 22 |
| 22 | Customer text to Voyage (serve) | yes after the opt-out / no | asked only under 21 (c) | no: the reranker stays an eval arm |

## Proposed plan split for items 1 and 2

| Plan | Objective | Tasks | Depends on | On its own |
|---|---|---|---|---|
| 11-10 | Registration and helper | (1) gates revision: G6, G7, steps, caps, decisions, exits; arm files, twins, `configs/README.md`. (2) helper commands of Q7, tests first. (3) scoring script and driver on `ops/orchestrator-briefs`, dry run on fixture traces | decision 17 | yes: no project call |
| 11-11 | Tracer, Reference A probe, ladder on R, noise, leader | (1) wrapper, stack commit, `index-state`, egress, prices, OS-11-1. (2) OS-11-2, OS-11-3 with the BM25 check. (3) readings, OS-11-4, leader, refusal report, hand-off notes, owner checkpoint | 11-10; caps | yes for its automatic steps |
| 11-12 | Global embedding candidates | (1) decision 19, dry runs, size, write run, OS-12-1. (2) identity proof, OS-12-2. (3) readings, size, status, notes (4B model, profile on the trace, live comparison) | 11-11; decision 19 (a), or L under (b) | no |
| 11-13 | The `voyage-finance-2` binding as a candidate | (1) decision 20, binding to `backfilling`, dry run, OS-13-1. (2) control and candidate by the eval override; binding back to `available`. (3) readings; the language-scope note | 11-12 | no |
| 11-14 | Site settings: reranker, registry texts | (1) decisions 21, 22; new stage; state to restore. (2) variables, OS-14-1. (3) OS-14-2, the identity run, restore branch | 11-11 | no |

11-12 and 11-13 can be one plan within three tasks; they are split because their re-embeds are separate owner words. The registry-texts identity run can also sit in 11-11.

## Open questions

1. **Document-name join.** Does the stored document name equal the gold span's `document`? The tracer's parity rule settles it; if it fails, the repository's scorer cannot score a site arm without a registered mapping step.
2. **Disabling the refusal stage** was read in the configuration, not followed through `rank.ts` to the kept list. Fallback: read as served and report the ceiling refusals put on recall.
3. **Migrations 1026, 1027, 1032, 1033** on the finance database: no record. 1026 can change lexical latency; 1032 pages rollout and rebuild actions; 1033 changes how a publish flips.
4. **Lexical version of R:** expected 2, not recorded.
5. **Profile status after a re-embed:** the start sets `backfilling`; the finish was not read.
6. **Voyage's similarity scale against the 0.65 floor** decides whether a candidate profile as served refuses almost everything.
7. **Tokens per reranked passage in the product:** the 1.25 margin is a guess.
8. **Visible effect of `RAG_REGISTRY_TEXTS`** with every answer rule off.
9. **Whether binding evidence counts reviewer items.**
10. **Proxy behaviour of the Voyage rerank call** (global `fetch`) is INFERRED from plan 11-05.

## Sources

Read on this branch unless a ref is named.

- Phase 11: `11-CONTEXT.md`, `11-07-SUMMARY.md`, `handoffs/11-07-capability-gaps.md`, `11-PLAN-INDEX.md`, `11-GATES.md` (header, definitions, V rules, tables, GS, G2, G3, G4, G5-8), `checks/` (README, constants, `env-sh`, `readings`), `configs/`, the two checkpoints, `11-RESEARCH.md` R2, R4, R5, R6; `REC/` `baseline-eval.md`, `baseline-ingest.md`, `site.md`, `corpus.md`, `golden.md`, `egress.md`, `resources.md`, two price files, `README.md`.
- Phase 10: `10-12-PLAN.md`, `10-GATES.md` G8, G9, G14, `10-PLAN-INDEX.md`, `configs/`, `MILESTONE-DELTA.md`, checkpoints 10-09 to 10-11, `10-21-PLAN.md`, helper help texts; `origin/exec/10-12`: `site-ladder.md`, `prices-10-12.md`; `git log origin/main -30`.
- Harness: `run-smoke.mts`, `run-eval.mts`, `run-config.mts`, `ingest-mode.mts`, `q62-fixtures.mts`, `fixture-provenance.mts`, `table-split.mts`, `templated-fixtures.mts`, `run-profile-compare.mts`, `binding-compare-live.mts`; `eval/src/rag_eval/` `paired.py`, `runner.py`, `metrics.py`, `matching.py`, `ship_check.py`, `phase_compare.py`; `eval/config/` noise, gate population, retrieval params, refusal thresholds, latency budgets.
- Product: the eval route; `src/lib/rag-eval/`; `src/lib/rag/` `v2/stages/`, `v2/result.ts`, `v2/retrieval-params.ts`, `v2/config-hash.ts`, `config.ts`, `refusal/`, `rerank/`, `embeddings/`, `ingest/reembed/`, `rollout/`, `lexical/stats-cli.ts`, `generation/`; sidecar contracts `eval_run.py`, `retrieval.py`, `report.py`, `golden.py`.
- Configuration and SQL: `config/rag/` model languages, price table, settings classification, rollout policy; `multi-tenant-setup.sql` profile seeds; migrations 0308, 0440, 0442, 0706, 0900 to 0905, 0936; the migration list at `036062be` against this branch. `ops/orchestrator-briefs`: `eval-finance/stack.sh`.
