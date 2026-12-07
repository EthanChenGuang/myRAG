# Phase 10 (Legal domain site): site ladder (plan 10-12)

Live record of plan 10-12 (SITE-09, DOM-02, DOM-14; rules G8-1 to G8-14, G5-10, V-7, V-11 to V-14). Counts, hashes, metrics, spend and readings only; no corpus, question, answer, quote or chunk text, no tenant id and no key. Item files, run directories, traces and reports stay under `eval/golden/private/legal/runs/` (git-ignored) and the private `eval-artifacts` bucket of the legal project.

gate commit: 36ecae57 (`10-GATES.md`, Amendment 2, last change before this plan)
configs commit: d6a7102d (`configs/`, last change before this plan)
noise file commit: c5308abc (`eval/config/noise.json`, unchanged)
plan hash (RegressionPlan canonical SHA-256 of `configs/dev-arms-plan.json`): 2ba1e16ee41075c0f1440c11ec89a9fc670c38499911537f2d250cad1a8f4ea8
file hashes: `dev-arms-plan.json`, `dev-site-arms.json`, `l0-default.json`, `l2-v2-dense.json`, `l3-lexical.json`, `l4-bm25.json`, `l5l-local-rerank.json`, `l5l-local-rerank-ts.json`, `l5v-voyage-rerank.json`, `l5v-voyage-rerank-ts.json`: SHA-256 equal to `configs/README.md` (checked 2026-12-06T09:17Z)
registered before run

## Task 1: registration and the 20-item tracer (OS-12-1)

Target check: the legal project's reference hashes to the prefix `aa0159ea` of plan 10-01 and is neither off-limits reference: passed 2026-12-06T09:17Z.
`stop-answers --plan 10-12`: ok.
decision 25 (site-arms): approved (README, owner 2026-11-30 10:31Z)
decision 48: (b) (no lawyer reviewer; nothing in this plan waits for one)
DEV half file: `legal-golden/v1/dev/golden-v1.dev.jsonl` read from the private bucket; `phase10_checks.py items`: hash, split and count equal to the freeze record (293 items).

egress E-01: allowed
egress E-02: allowed
egress E-04: allowed
(Register rows E-01, E-02 and E-04 of `egress.md` do not read `not verified`; README lines `decision 32 (i) E-01: yes`, `E-02: yes`, `E-04: yes`.)

Organisations: R, L and E identified by the SHA-256 of their tenant keys in `site.md` (`7ff7555a…`, `c64e3ce0…`, `532a63a2…`); ids held in a scratch file only.
R before: 62797 chunks, lexical version 2 (registered query `index-state`, Management API read query, 2026-12-06T09:17Z; request and response saved under `runs/r-state/`)

Wrapper `arm.sh` (scratch, no key value): refuses without the step's passed preflight and with a `.env*` file in the checkout; builds the process environment from nothing (`env -i`): the arm file's `env` pairs, the site constants of rule V-7, `RAG_OPENAI_EMBEDDINGS_VIA=openrouter` (the site's embedding host, a recorded variable), `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant`, the project URL after a Management API target check, a fresh 64-hex `RAG_EVAL_SECRET` and `RAG_EVAL_ALLOWED_SCOPES` for R, L and E; never `RAG_SYSTEM_PROMPT`, `RAG_PRE_CONTEXT`, `RAG_POST_CONTEXT` or `RAG_DOMAIN_EXPERT_REVIEW`; lexical statistics check before and after a BM25 arm; one `npx next dev` per arm on a free port; `run-smoke.mts --base-url --org --golden --run-config <copy with empty env> --no-gate --out`.
Deviation (keys, recorded; as plan 10-05): the legal project's keys are not read from the Management API. The session's orchestrator brief forbids reading or using the service-role key; the process gets the placeholder `proxy-injected` for `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `OPENROUTER_API_KEY` and `VOYAGE_API_KEY`, and the session's agent proxy injects the real credentials on requests to the project host, `openrouter.ai` and `api.voyageai.com`. No key value is in a file, a log or a process environment.

tracer subset sha256: 05b4bb2dbb68eecfa45078a2e1fa97687887b5dc4042c5b4b22236fe0bd441ee
Tracer subset: seed 20261128, 15 answerable and 5 no-answer items of the DEV file, kept in DEV file order (`runs/tracer/subset-20.jsonl`).

Estimate OS-12-1 committed and pushed at `5e8e56eda` (price file); preflight OS-12-1 at head `5e8e56eda`: `ok preflight` (`preflight/preflight-OS-12-1.txt`).
step OS-12-1 started by the session: 2026-12-06T09:18:20Z

Runs of step OS-12-1 (arm `l2-v2-dense`, organisation R, `subset-20.jsonl`):
- `l2-v2-dense.noscore-1` (09:18Z) and `l2-v2-dense.noscore-2` (09:2xZ): wrapper attempts, harness aborted on the first item with `route returned 500 (retrieval failed)`, `embed_failed`, HTTP 401 from the embedding host: the openai SDK's keep-alive agent (not an `https.Agent` subclass) bypassed the agent proxy, so no key was injected. 0 traces each, nothing scored, nothing billed (a 401 is not charged). Repaired in the wrapper by a scratch preload (`NODE_OPTIONS=--require <scratch>/proxy-agent-preload.cjs`) that sends every https request with its own agent through the proxy, checked on the free key-information endpoint (`GET /api/v1/key`: 401 before, 200 after). These two are not counted as G8-2 attempts: they produced no trace and no run file.
- `l2-v2-dense.attempt-1` (09:3xZ): harness wrote 17 traces, then exited 2 at its golden/trace match (`rag_eval.runner`: "golden items and traces do not match", 3 items without a trace); no `report.json`. Check helper `run` on it: G8-2 clean (every registered pair, no stray `RAG_*` variable, deployment mode `multi-tenant`, prompt and context digests of the empty string), 17 of 17 traces with candidates; `FAIL run: l2-v2-dense: 17 items scored, 20 expected (G8-4)`.
- `l3-lexical`: not started.

Cause (product defect in the eval harness, recorded and not patched; the plan forbids edits under `eval/` product paths): `eval/harness/ingest-mode.mts` `selectRunnableGoldenItems` drops every item that `isIsolatedQ62Item` accepts whenever the run is not in-process (`isolatedRunnable = !baseUrl && !ingestRouting`). `Q62_CATEGORIES` in `eval/harness/q62-fixtures.mts` is `scoped_compound`, `glossary`, `version_compare`: fixture categories of the Phase 6.2 isolated tenants, which the legal golden set uses for its own items. A `--base-url` run therefore never scores the legal items of categories `glossary` and `version_compare`: 56 of the 293 DEV items (30 and 26). The three dropped tracer items are of those categories. G8-4 (items scored equal the DEV count of the freeze record) cannot pass for any arm through the direct harness, and a repeat of the same run gives the same 17 of 20, so it was not repeated.

earlier attempt (2026-12-06T09:3x): G8-4: FAIL (tracer `l2-v2-dense`: 17 of 20; harness drops `glossary` and `version_compare` items in `--base-url` runs, 56 of 293 DEV items)
earlier attempt (2026-12-06T09:3x): actual OS-12-1: $0.00 (usage file: 4660 tokens of `openai/text-embedding-3-small`, basis `query_bytes` of `l2-v2-dense.attempt-1`, $0.0001)

plan 10-12 resumed after: G8-4 (l2-v2-dense: harness drops glossary and version_compare items in --base-url runs, product defect) (owner decision 46 (a))

earlier attempt (2026-12-06T09:3x): Recommendation for decision 46: (a). The route itself works (G8-2 proof clean on 17 traces). The repair is one product change outside this plan: in a `--base-url` run (and any run that does not load the isolated fixture tenants) keep items by category, routing only items that carry the fixture tags (`q62_compare`, `dominant_language`, `off_domain` of the fixture set) to the isolated tenants, plus a test that a live golden file with `glossary` and `version_compare` items scores every item. After it lands, the continuation run starts task 1 again from its first step (new tracer, same subset file and hash). Organisation R was not changed (R before line above; no relex, rechunk, statistics or tenant write was made).
Private files for the continuation run: `eval-artifacts/legal-site-arms/10-12/legal-10-12-private-2026-12-06.tar.gz` (sha256 prefix `01872cbf25056d7d`, with its `.sha256` file): `runs/` (tracer subset and runs, R state, usage file, wrapper `arm.sh` and the proxy preload, no key value) and `preflight/`.

## Continuation run (decision 46 (a))

decision 46 (10-12): (a) 2026-12-06T11:43 (the owner, away, told the orchestrator session at 11:43Z to proceed on its recommendations; the orchestrator relayed (a) under that standing authority, the owner may overturn it)
Repair: the harness fix `fix(eval): route only fixture items to the isolated Phase 6.2 tenants` (`e4667d0b5`) and `fix(eval): isolate only fixture table_split and templated_collection items` (`4bd8bd1cc`) are on `main` (`3fa5ed013`, merge train 92), merged into this branch at `678bc12b4`. Only items of provenance `synthetic_fixture` (or none) are routed to isolated fixture tenants; the legal items (provenance `claude_draft` 263, `paraphrased` 30) stay. Local check of the harness selection with `--base-url` flags, no call: subset 20 of 20 kept, DEV file 293 of 293 kept.
Task 1 again from its first step (2026-12-06T11:45Z): `stop-answers` ok after this section; registration proof `pushed` ok; plan hash 2ba1e16ee41075c0f1440c11ec89a9fc670c38499911537f2d250cad1a8f4ea8 (RegressionPlan canonical); the 10 registered file hashes equal `configs/README.md`; `items` ok (293); decision 25 (site-arms) approved; egress lines above unchanged. R state re-read by the registered query at 11:45:34Z: 62797 chunks, lexical version 2, equal to the `R before` line (the saved before files are kept). Tracer subset file and hash unchanged. The kept failed run `l2-v2-dense.attempt-1` is the one repeat rule G8-2 allows for that run: a second failure of the tracer `l2-v2-dense` stops the plan.
Start check of the continuation (11:47Z): `stop-answers --plan 10-12` FAIL: `real-set.md` (plan 10-22, merged with `main`) carries the phase outcome `legal scorecard: not built (no real set, G14)` with `after outcome: asked 2026-12-06T09:13` and no owner line `after outcome: run <plan ids> <UTC time>` naming plan 10-12 (rule G16-12). No step was started; the tracer was not re-run.
earlier attempt (2026-12-06T11:47): waiting for the owner: after outcome (answered: `after outcome: run 10-12 2026-12-06T12:00` in `real-set.md`)

## Continuation run after the owner's after-outcome answer (12:00Z)

Owner's answer typed in this session: `after outcome: run 10-12 2026-12-06T12:00`, written under the question line of `real-set.md`. `stop-answers --plan 10-12`: ok. Preflight OS-12-1 again at head `c53b9e749`: `ok preflight` (estimate unchanged, the price file of `5e8e56eda`).

Tracer runs (organisation R, `subset-20.jsonl`):
- `l2-v2-dense` (the repeat that rule G8-2 allows after `l2-v2-dense.attempt-1`): 20 traces, `report.json` written, harness exit 0; check helper `run`: ok (registered pairs, no stray variable, deployment mode `multi-tenant`, prompt and context digests of the empty string, 20 of 20 items). configuration verified: aee1d3ebbc6b (l2-v2-dense)
- `l3-lexical.attempt-1`: the harness aborted on the first item (`route returned 500 (retrieval failed)`); the process log shows `hybrid_search_chunks failed { code: '57014' }` (statement timeout), `backend_error`. 0 traces, no `run.json`.

Cause (product and database performance defect, recorded, not patched): on organisation R (62,797 current chunks of the legacy profile) the lexical leg of `hybrid_search_chunks` reads every chunk whose `lexical_tsv` matches the OR tsquery of a question and ranks it with `ts_rank_cd` before its LIMIT. A read-only `EXPLAIN ANALYZE` of that core query for the first tracer question (Management API, 12:1xZ) used a sequential scan: 27,526 of 62,797 rows matched, 10.47 s, above the `authenticator` role's `statement_timeout=8s` that every PostgREST call of the application runs under. Migration 1026 (`medical_lexical_latency`, live-profile partial index) is not applied on the legal project (its migrations end at 1022), and would not remove this cost here: every row of R is a live row of the one profile. Every arm with `RAG_LEXICAL_SEARCH=true` (l3, l4 through the candidate pass, l5l, l5v and their `-ts` twins) sends this leg, so a repeat of `l3-lexical` would time out the same way; it was not repeated, so the one repeat of rule G8-2 is not spent.

earlier attempt (2026-12-06T12:05): G8-4: FAIL (tracer `l3-lexical`: 0 of 20; lexical leg statement timeout 57014 on R)
step OS-12-1 continued by the session: 2026-12-06T12:05Z
actual OS-12-1: $0.00 (usage file: `l2-v2-dense.attempt-1` 4660 tokens and `l2-v2-dense` 5428 tokens of `openai/text-embedding-3-small`, basis `query_bytes`; `l3-lexical.attempt-1` holds no trace, one question embedding below $0.0001 not on a trace)

plan 10-12 resumed after: G8-4 (l3-lexical: lexical leg of hybrid_search_chunks exceeds the 8 s statement timeout on R, product defect) (owner decision 46 (a))
earlier attempt (2026-12-06T12:05): waiting for the owner: decision 46 (plan 10-12 stopped: G8-4, lexical leg timeout on R; (a) go on after a repair, or (b) end the plan)

earlier attempt (2026-12-06T12:05): Recommendation for decision 46: (a), with a repair that leaves R's index unchanged: a product change that bounds the lexical leg's cost (for example ranking only a capped candidate set taken from the GIN match, as `rag_bm25_search_chunks` does with its candidate pass, or dropping registry stopwords from the tsquery), applied as a migration on the legal project, or the owner's choice to raise the statement timeout of the roles the application uses on the legal project. Either changes the deployed site's database, which this plan may not do; it is the owner's call. `l2-v2-dense` needs no change.

## Decision 46 (a) for the lexical-leg stop

decision 46 (10-12): (a) 2026-12-06T13:05 (the owner's answer "a", typed in this session)
State at 13:05Z: the repair is not in place. Branch `fix/lexical-leg-bounded-rank` holds only the reservation of migration 1035 (`42c83cfea`); the legal project's migrations end at 1022 and the `authenticator` role keeps `statement_timeout=8s`. Running task 1 again now would send `l3-lexical` into the same timeout and spend the one repeat of rule G8-2, so the tracer is not re-run yet.
earlier attempt (2026-12-06T13:05): waiting for the owner: repair of the lexical leg on the legal project (migration 1035 from `fix/lexical-leg-bounded-rank` applied by an owner step, or a raised statement timeout) before task 1 runs again

Repair in place (read-only check by this session, 2026-12-06T17:1xZ): the owner desk session applied, after the owner's phrase in that session, `idx_document_chunks_live_profile` (built concurrently), migration 1026, migration 1035 (`fix/lexical-leg-bounded-rank` at `50e7e08e6`) and re-ran 1033 (desk record `handoff/legal-1035-desk.md` on `ops/orchestrator-briefs`, `c5b59109`; not recorded in `schema_migrations`). Catalog read: `hybrid_search_chunks` holds the 1035 capped lexical query and the 1026 live-profile test; `rag_bm25_search_chunks` holds the 1026 test; `idx_document_chunks_live_profile` exists; `document_chunks` has `fillfactor=50`. These change no chunk, document, vector or lexical version of R: R re-read 17:1xZ by the registered query, 62797 chunks, lexical version 2, equal to `R before`. With 1035 the lexical leg of `ts_rank_cd` arms ranks at most min(2000, max(500, 5 x limit)) matching rows, those covering the rarest terms first; every ladder run of this plan runs on this database state.
Task 1 again: the tracer `l2-v2-dense` of 12:0xZ stands (its dense query is unchanged by 1026, 1033 and 1035); `l3-lexical` is run into its original directory as the one repeat rule G8-2 allows after `l3-lexical.attempt-1`.
Tracer `l3-lexical` (17:1xZ, the repeat after `l3-lexical.attempt-1`): 20 traces, `report.json` written, harness exit 0; check helper `run` on both tracer runs: ok.
configuration verified: 12f2366ce625 (l3-lexical)
Arm comparison (`rag_eval.phase_compare`, spec `configs/dev-site-arms.json`, runs file naming the two tracer reports under arm `lexical`; local computation): comparison written for arm `lexical` (`runs/tracer/compare/`, private). Its reading on 20 items is wiring only and enters no decision (overall, 15 answerable: recall_at_10 0.767 to 0.733, mrr 0.672 to 0.557, intervals spanning zero).
tracer items scored: 20 of 20
general prompt sha256: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
actual OS-12-1: $0.00 (usage file: three `query_bytes` lines of `openai/text-embedding-3-small`: `l2-v2-dense.attempt-1`, `l2-v2-dense`, `l3-lexical`)
tracer complete

## Task 2: Reference A probe, BM25 statistics and the ladder (OS-12-2)

Registration proof (`pushed`): ok. Probe items: 5 answerable DEV items, seed 20261128 (`runs/probe-a/items-5.jsonl`).
probe items sha256: dfab9e08f569f5ad523394279fb7ef6496171b4ad2680bd206a5a6ea7fc178cd
Lexical statistics of R (17:19Z, each command one call, environment built from nothing, keys injected by the proxy): `npm run rag:lexstats -- enable --tenant <R>` exit 1, `[Lexical Stats] 7ff7555a9792 rag_lexstats_rebuild failed (57014)`; `RAG_PIPELINE=v2 RAG_LEXICAL_SEARCH=true RAG_LEXICAL_SCORING=bm25 npm run rag:lexstats -- check --tenant <R>` exit 1, `rag_lexstats_check failed (57014)`. The rebuild of 62,797 chunks in one call runs past the 8 s statement timeout of the application's role (product and database limit, recorded, not patched). State left: one `rag_lexical_stats_state` row of R, status `building`, no `rag_lexical_df`, `rag_lexical_corpus` or pending row; it is read only while BM25 scoring is effective, where a tenant that is not ready is served by `ts_rank_cd`.
lexstats check (R): not ready
l4-bm25: not run (statistics not ready)
Rule G8-8: the rerank arms run on the `-ts` base: `l5l-local-rerank-ts` and `l5v-voyage-rerank-ts` (the latter is also the production-like run, so command 6 does not run again); `l5l-local-rerank` and `l5v-voyage-rerank` are not run.
l5l-local-rerank: not run (statistics not ready, rule G8-8: -ts base)
l5v-voyage-rerank: not run (statistics not ready, rule G8-8: -ts base)
Reference A probe: served (5 of 5 traces of `l0-default` on R hold candidates; harness exit 0)
Preflight OS-12-2 at head `43c3db685`: `ok preflight` (`preflight/preflight-OS-12-2.txt`; the price file with the OS-12-2 estimate was committed and pushed before it).
step OS-12-2 started by the session: 2026-12-06T17:20:13Z

Runs of step OS-12-2 (organisation R; each run checked by the helper `run` for rules G8-2, G8-3 and G8-4 before the next started, and its usage lines appended):
- `probe-a/l0-default` (5 items, legacy pipeline): 5 traces, harness exit 0. configuration verified: 7cb31360d7aa (l0-default)
- `ladder/l2-v2-dense` (17:20Z to 17:27Z): configuration verified: aee1d3ebbc6b (l2-v2-dense); stage: dense leg only (no lexical rank, reranker `none`); items scored: 293 of 293
- `ladder/l3-lexical` (17:27Z to 17:40Z): configuration verified: 12f2366ce625 (l3-lexical); stage: lexical rank `lexical:0` in `legs` (1035 bounded leg, no 57014); items scored: 293 of 293
- `l4-bm25`: not run (statistics not ready), see above
- `ladder/l5l-local-rerank-ts` (17:41Z to 17:54Z): configuration verified: 6d68887008ad (l5l-local-rerank-ts); stage: lexical rank present, reranker status `ok` with rerank scores (`local_bm25`, pool statistics); items scored: 293 of 293
- `ladder/l5v-voyage-rerank-ts` (17:55Z to 18:09Z; also the production-like run): configuration verified: 4d88e69799a4 (l5v-voyage-rerank-ts); stage: lexical rank present, reranker status `ok` with rerank scores (`voyage`, `rerank-3`, rerank input 75); items scored: 293 of 293; reranker tokens on its traces: 25,793,076
No run was repeated; no run failed its checks.
actual OS-12-2: $1.30 (usage file: `query_bytes` lines of `openai/text-embedding-3-small`, 1280 + 4 x 81757 tokens, $0.007; `rerank:usage_total_tokens` of `rerank-3`, 25,793,076 tokens, $1.290)
R after: 62797 chunks, lexical version 2 (registered query `index-state`, 18:10:20Z; request and response saved under `runs/r-state/`)

## Task 3: readings, leader and measured noise

Readings (rule G8-9), from the four DEV reports of task 2. `rag_eval.phase_compare` ran over the private runs file of the arms `lexical` (l3 against l2), `rerank_local` (l5l-ts against its base rung l3), `rerank_voyage` (l5v-ts against l3) and `production_like` (l5v-ts against l2), and a second time with the rerank arms against l2. Arm `bm25` is not run (statistics not ready). Its overall rows, and the judged slices it computes, are those of the tables below. Tool results: `lexical` FAIL (overall and `language:it` recall_at_5, recall_at_10 and mrr dropped beyond the band 0.02); `rerank_local` FAIL (against l3 and against l2: overall, `language:it` and `category:version_compare` dropped); `rerank_voyage` PASS; `production_like` PASS. The per-category slices with at least 30 items and the item groups of the spec come from a scratch step over the same reports' per-item values, using the repository's paired bootstrap (`rag_eval.paired`). Its overall intervals equal those of `phase_compare`. The group `reviewed` has no item: golden v1 has no human review (Amendment 1). `category:version_compare` (26 items) and `category:exact_term` (27 items) are below 30 and appear only through their item groups and the tool's judged rows. Items paired: 293; answerable 233, no-answer 60.

Seed and resamples of the tool: seed 20261123, 10000 resamples (`rag_eval.paired`; the comparison file does not print them). The reading is "shown better" when the interval's lower bound is above 0, "shown worse" when the upper bound is below 0, otherwise "no difference shown".
Bootstrap: rag_eval.paired, seed 20261123, 10000 resamples, percentile 95% interval of the mean paired difference (on minus off).

#### l3-lexical against l2-v2-dense

| Slice | Metric | n | l2-v2-dense | l3-lexical | Paired diff | 95% CI | Reading |
|---|---|---:|---:|---:|---:|---|---|
| overall | recall_at_5 | 233 | 0.7682 | 0.6845 | -0.0837 | [-0.1288, -0.0408] | shown worse |
| overall | recall_at_10 | 233 | 0.8155 | 0.7554 | -0.0601 | [-0.0987, -0.0215] | shown worse |
| overall | mrr | 233 | 0.6717 | 0.5474 | -0.1243 | [-0.1720, -0.0765] | shown worse |
| overall | correct_refusal_rate | 60 | 0.5167 | 0.5167 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| overall | false_refusal_rate | 233 | 0.0386 | 0.0386 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:colloquial | recall_at_5 | 30 | 0.6333 | 0.3333 | -0.3000 | [-0.4667, -0.1333] | shown worse |
| category:colloquial | recall_at_10 | 30 | 0.7333 | 0.5333 | -0.2000 | [-0.3667, -0.0667] | shown worse |
| category:colloquial | mrr | 30 | 0.4906 | 0.2165 | -0.2741 | [-0.4055, -0.1497] | shown worse |
| category:colloquial | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:colloquial | false_refusal_rate | 30 | 0.1333 | 0.1333 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:compound | recall_at_5 | 30 | 0.7333 | 0.6833 | -0.0500 | [-0.2000, +0.1000] | no difference shown |
| category:compound | recall_at_10 | 30 | 0.8833 | 0.7333 | -0.1500 | [-0.2500, -0.0500] | shown worse |
| category:compound | mrr | 30 | 0.7423 | 0.7194 | -0.0228 | [-0.1875, +0.1375] | no difference shown |
| category:compound | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:compound | false_refusal_rate | 30 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:general | recall_at_5 | 90 | 0.8889 | 0.7889 | -0.1000 | [-0.1778, -0.0333] | shown worse |
| category:general | recall_at_10 | 90 | 0.8889 | 0.8556 | -0.0333 | [-0.0889, +0.0222] | no difference shown |
| category:general | mrr | 90 | 0.7098 | 0.5458 | -0.1640 | [-0.2383, -0.0916] | shown worse |
| category:general | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:general | false_refusal_rate | 90 | 0.0111 | 0.0111 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:glossary | recall_at_5 | 30 | 0.8000 | 0.8000 | +0.0000 | [-0.1000, +0.1000] | no difference shown |
| category:glossary | recall_at_10 | 30 | 0.8667 | 0.8333 | -0.0333 | [-0.1333, +0.0667] | no difference shown |
| category:glossary | mrr | 30 | 0.6742 | 0.6087 | -0.0656 | [-0.1906, +0.0556] | no difference shown |
| category:glossary | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:glossary | false_refusal_rate | 30 | 0.0667 | 0.0667 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:no_answer | recall_at_5 | 0 | - | - | - | - | n/a (no item) |
| category:no_answer | recall_at_10 | 0 | - | - | - | - | n/a (no item) |
| category:no_answer | mrr | 0 | - | - | - | - | n/a (no item) |
| category:no_answer | correct_refusal_rate | 60 | 0.5167 | 0.5167 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:no_answer | false_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:rule_lookup | recall_at_5 | 60 | 0.9500 | 0.8667 | -0.0833 | [-0.1500, -0.0167] | shown worse |
| group:rule_lookup | recall_at_10 | 60 | 0.9500 | 0.9000 | -0.0500 | [-0.1167, +0.0000] | no difference shown |
| group:rule_lookup | mrr | 60 | 0.8081 | 0.6387 | -0.1694 | [-0.2556, -0.0839] | shown worse |
| group:rule_lookup | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:rule_lookup | false_refusal_rate | 60 | 0.0167 | 0.0167 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:norm_reference | recall_at_5 | 27 | 0.8519 | 0.8148 | -0.0370 | [-0.1111, +0.0000] | no difference shown |
| group:norm_reference | recall_at_10 | 27 | 0.8889 | 0.8889 | +0.0000 | [-0.1111, +0.1111] | no difference shown |
| group:norm_reference | mrr | 27 | 0.7559 | 0.5648 | -0.1910 | [-0.3179, -0.0617] | shown worse |
| group:norm_reference | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:norm_reference | false_refusal_rate | 27 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:multi_unit | recall_at_5 | 30 | 0.7333 | 0.6833 | -0.0500 | [-0.2000, +0.1000] | no difference shown |
| group:multi_unit | recall_at_10 | 30 | 0.8833 | 0.7333 | -0.1500 | [-0.2500, -0.0500] | shown worse |
| group:multi_unit | mrr | 30 | 0.7423 | 0.7194 | -0.0228 | [-0.1875, +0.1375] | no difference shown |
| group:multi_unit | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:multi_unit | false_refusal_rate | 30 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:point_in_time | recall_at_5 | 26 | 0.4231 | 0.4615 | +0.0385 | [+0.0000, +0.0962] | no difference shown |
| group:point_in_time | recall_at_10 | 26 | 0.4423 | 0.4615 | +0.0192 | [-0.0385, +0.0769] | no difference shown |
| group:point_in_time | mrr | 26 | 0.5769 | 0.6474 | +0.0705 | [-0.0256, +0.1859] | no difference shown |
| group:point_in_time | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:point_in_time | false_refusal_rate | 26 | 0.0769 | 0.0769 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:definition | recall_at_5 | 30 | 0.8000 | 0.8000 | +0.0000 | [-0.1000, +0.1000] | no difference shown |
| group:definition | recall_at_10 | 30 | 0.8667 | 0.8333 | -0.0333 | [-0.1333, +0.0667] | no difference shown |
| group:definition | mrr | 30 | 0.6742 | 0.6087 | -0.0656 | [-0.1906, +0.0556] | no difference shown |
| group:definition | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:definition | false_refusal_rate | 30 | 0.0667 | 0.0667 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:decision | recall_at_5 | 30 | 0.7667 | 0.6333 | -0.1333 | [-0.3000, +0.0000] | no difference shown |
| group:decision | recall_at_10 | 30 | 0.7667 | 0.7667 | +0.0000 | [-0.1333, +0.1333] | no difference shown |
| group:decision | mrr | 30 | 0.5133 | 0.3600 | -0.1533 | [-0.2867, -0.0206] | shown worse |
| group:decision | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:decision | false_refusal_rate | 30 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:paraphrase | recall_at_5 | 30 | 0.6333 | 0.3333 | -0.3000 | [-0.4667, -0.1333] | shown worse |
| group:paraphrase | recall_at_10 | 30 | 0.7333 | 0.5333 | -0.2000 | [-0.3667, -0.0667] | shown worse |
| group:paraphrase | mrr | 30 | 0.4906 | 0.2165 | -0.2741 | [-0.4055, -0.1497] | shown worse |
| group:paraphrase | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:paraphrase | false_refusal_rate | 30 | 0.1333 | 0.1333 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:refusal_near | recall_at_5 | 0 | - | - | - | - | n/a (no item) |
| group:refusal_near | recall_at_10 | 0 | - | - | - | - | n/a (no item) |
| group:refusal_near | mrr | 0 | - | - | - | - | n/a (no item) |
| group:refusal_near | correct_refusal_rate | 30 | 0.0667 | 0.0667 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:refusal_near | false_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | recall_at_5 | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | recall_at_10 | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | mrr | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | false_refusal_rate | 0 | - | - | - | - | n/a (no item) |

#### l5l-local-rerank-ts against l3-lexical

| Slice | Metric | n | l3-lexical | l5l-local-rerank-ts | Paired diff | 95% CI | Reading |
|---|---|---:|---:|---:|---:|---|---|
| overall | recall_at_5 | 233 | 0.6845 | 0.5408 | -0.1438 | [-0.1953, -0.0944] | shown worse |
| overall | recall_at_10 | 233 | 0.7554 | 0.6202 | -0.1352 | [-0.1824, -0.0901] | shown worse |
| overall | mrr | 233 | 0.5474 | 0.4276 | -0.1198 | [-0.1677, -0.0733] | shown worse |
| overall | correct_refusal_rate | 60 | 0.5167 | 0.5167 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| overall | false_refusal_rate | 233 | 0.0386 | 0.0386 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:colloquial | recall_at_5 | 30 | 0.3333 | 0.2000 | -0.1333 | [-0.3333, +0.0667] | no difference shown |
| category:colloquial | recall_at_10 | 30 | 0.5333 | 0.2000 | -0.3333 | [-0.5333, -0.1333] | shown worse |
| category:colloquial | mrr | 30 | 0.2165 | 0.0872 | -0.1292 | [-0.2609, +0.0052] | no difference shown |
| category:colloquial | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:colloquial | false_refusal_rate | 30 | 0.1333 | 0.1333 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:compound | recall_at_5 | 30 | 0.6833 | 0.5833 | -0.1000 | [-0.2000, +0.0000] | no difference shown |
| category:compound | recall_at_10 | 30 | 0.7333 | 0.6000 | -0.1333 | [-0.2167, -0.0500] | shown worse |
| category:compound | mrr | 30 | 0.7194 | 0.5917 | -0.1278 | [-0.2583, -0.0000] | shown worse |
| category:compound | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:compound | false_refusal_rate | 30 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:general | recall_at_5 | 90 | 0.7889 | 0.6667 | -0.1222 | [-0.2000, -0.0556] | shown worse |
| category:general | recall_at_10 | 90 | 0.8556 | 0.7778 | -0.0778 | [-0.1333, -0.0222] | shown worse |
| category:general | mrr | 90 | 0.5458 | 0.4242 | -0.1216 | [-0.1806, -0.0638] | shown worse |
| category:general | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:general | false_refusal_rate | 90 | 0.0111 | 0.0111 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:glossary | recall_at_5 | 30 | 0.8000 | 0.4667 | -0.3333 | [-0.5333, -0.1333] | shown worse |
| category:glossary | recall_at_10 | 30 | 0.8333 | 0.6000 | -0.2333 | [-0.4000, -0.0667] | shown worse |
| category:glossary | mrr | 30 | 0.6087 | 0.3997 | -0.2089 | [-0.3822, -0.0414] | shown worse |
| category:glossary | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:glossary | false_refusal_rate | 30 | 0.0667 | 0.0667 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:no_answer | recall_at_5 | 0 | - | - | - | - | n/a (no item) |
| category:no_answer | recall_at_10 | 0 | - | - | - | - | n/a (no item) |
| category:no_answer | mrr | 0 | - | - | - | - | n/a (no item) |
| category:no_answer | correct_refusal_rate | 60 | 0.5167 | 0.5167 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:no_answer | false_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:rule_lookup | recall_at_5 | 60 | 0.8667 | 0.7333 | -0.1333 | [-0.2167, -0.0500] | shown worse |
| group:rule_lookup | recall_at_10 | 60 | 0.9000 | 0.8000 | -0.1000 | [-0.1833, -0.0333] | shown worse |
| group:rule_lookup | mrr | 60 | 0.6387 | 0.4859 | -0.1528 | [-0.2375, -0.0709] | shown worse |
| group:rule_lookup | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:rule_lookup | false_refusal_rate | 60 | 0.0167 | 0.0167 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:norm_reference | recall_at_5 | 27 | 0.8148 | 0.6667 | -0.1481 | [-0.2963, -0.0370] | shown worse |
| group:norm_reference | recall_at_10 | 27 | 0.8889 | 0.8148 | -0.0741 | [-0.2222, +0.0741] | no difference shown |
| group:norm_reference | mrr | 27 | 0.5648 | 0.5617 | -0.0031 | [-0.1157, +0.1065] | no difference shown |
| group:norm_reference | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:norm_reference | false_refusal_rate | 27 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:multi_unit | recall_at_5 | 30 | 0.6833 | 0.5833 | -0.1000 | [-0.2000, +0.0000] | no difference shown |
| group:multi_unit | recall_at_10 | 30 | 0.7333 | 0.6000 | -0.1333 | [-0.2167, -0.0500] | shown worse |
| group:multi_unit | mrr | 30 | 0.7194 | 0.5917 | -0.1278 | [-0.2583, -0.0000] | shown worse |
| group:multi_unit | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:multi_unit | false_refusal_rate | 30 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:point_in_time | recall_at_5 | 26 | 0.4615 | 0.4038 | -0.0577 | [-0.1346, +0.0192] | no difference shown |
| group:point_in_time | recall_at_10 | 26 | 0.4615 | 0.4038 | -0.0577 | [-0.1346, +0.0192] | no difference shown |
| group:point_in_time | mrr | 26 | 0.6474 | 0.5353 | -0.1122 | [-0.2949, +0.0673] | no difference shown |
| group:point_in_time | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:point_in_time | false_refusal_rate | 26 | 0.0769 | 0.0769 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:definition | recall_at_5 | 30 | 0.8000 | 0.4667 | -0.3333 | [-0.5333, -0.1333] | shown worse |
| group:definition | recall_at_10 | 30 | 0.8333 | 0.6000 | -0.2333 | [-0.4000, -0.0667] | shown worse |
| group:definition | mrr | 30 | 0.6087 | 0.3997 | -0.2089 | [-0.3822, -0.0414] | shown worse |
| group:definition | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:definition | false_refusal_rate | 30 | 0.0667 | 0.0667 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:decision | recall_at_5 | 30 | 0.6333 | 0.5333 | -0.1000 | [-0.2000, +0.0000] | no difference shown |
| group:decision | recall_at_10 | 30 | 0.7667 | 0.7333 | -0.0333 | [-0.1000, +0.0000] | no difference shown |
| group:decision | mrr | 30 | 0.3600 | 0.3009 | -0.0591 | [-0.1167, -0.0139] | shown worse |
| group:decision | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:decision | false_refusal_rate | 30 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:paraphrase | recall_at_5 | 30 | 0.3333 | 0.2000 | -0.1333 | [-0.3333, +0.0667] | no difference shown |
| group:paraphrase | recall_at_10 | 30 | 0.5333 | 0.2000 | -0.3333 | [-0.5333, -0.1333] | shown worse |
| group:paraphrase | mrr | 30 | 0.2165 | 0.0872 | -0.1292 | [-0.2609, +0.0052] | no difference shown |
| group:paraphrase | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:paraphrase | false_refusal_rate | 30 | 0.1333 | 0.1333 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:refusal_near | recall_at_5 | 0 | - | - | - | - | n/a (no item) |
| group:refusal_near | recall_at_10 | 0 | - | - | - | - | n/a (no item) |
| group:refusal_near | mrr | 0 | - | - | - | - | n/a (no item) |
| group:refusal_near | correct_refusal_rate | 30 | 0.0667 | 0.0667 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:refusal_near | false_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | recall_at_5 | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | recall_at_10 | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | mrr | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | false_refusal_rate | 0 | - | - | - | - | n/a (no item) |

#### l5l-local-rerank-ts against l2-v2-dense

| Slice | Metric | n | l2-v2-dense | l5l-local-rerank-ts | Paired diff | 95% CI | Reading |
|---|---|---:|---:|---:|---:|---|---|
| overall | recall_at_5 | 233 | 0.7682 | 0.5408 | -0.2275 | [-0.2876, -0.1695] | shown worse |
| overall | recall_at_10 | 233 | 0.8155 | 0.6202 | -0.1953 | [-0.2532, -0.1395] | shown worse |
| overall | mrr | 233 | 0.6717 | 0.4276 | -0.2441 | [-0.3045, -0.1855] | shown worse |
| overall | correct_refusal_rate | 60 | 0.5167 | 0.5167 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| overall | false_refusal_rate | 233 | 0.0386 | 0.0386 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:colloquial | recall_at_5 | 30 | 0.6333 | 0.2000 | -0.4333 | [-0.6333, -0.2333] | shown worse |
| category:colloquial | recall_at_10 | 30 | 0.7333 | 0.2000 | -0.5333 | [-0.7000, -0.3667] | shown worse |
| category:colloquial | mrr | 30 | 0.4906 | 0.0872 | -0.4034 | [-0.5622, -0.2495] | shown worse |
| category:colloquial | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:colloquial | false_refusal_rate | 30 | 0.1333 | 0.1333 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:compound | recall_at_5 | 30 | 0.7333 | 0.5833 | -0.1500 | [-0.3000, +0.0000] | no difference shown |
| category:compound | recall_at_10 | 30 | 0.8833 | 0.6000 | -0.2833 | [-0.4167, -0.1500] | shown worse |
| category:compound | mrr | 30 | 0.7423 | 0.5917 | -0.1506 | [-0.3081, +0.0036] | no difference shown |
| category:compound | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:compound | false_refusal_rate | 30 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:general | recall_at_5 | 90 | 0.8889 | 0.6667 | -0.2222 | [-0.3222, -0.1333] | shown worse |
| category:general | recall_at_10 | 90 | 0.8889 | 0.7778 | -0.1111 | [-0.1889, -0.0333] | shown worse |
| category:general | mrr | 90 | 0.7098 | 0.4242 | -0.2856 | [-0.3647, -0.2040] | shown worse |
| category:general | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:general | false_refusal_rate | 90 | 0.0111 | 0.0111 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:glossary | recall_at_5 | 30 | 0.8000 | 0.4667 | -0.3333 | [-0.5333, -0.1333] | shown worse |
| category:glossary | recall_at_10 | 30 | 0.8667 | 0.6000 | -0.2667 | [-0.4667, -0.0667] | shown worse |
| category:glossary | mrr | 30 | 0.6742 | 0.3997 | -0.2745 | [-0.4725, -0.0750] | shown worse |
| category:glossary | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:glossary | false_refusal_rate | 30 | 0.0667 | 0.0667 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:no_answer | recall_at_5 | 0 | - | - | - | - | n/a (no item) |
| category:no_answer | recall_at_10 | 0 | - | - | - | - | n/a (no item) |
| category:no_answer | mrr | 0 | - | - | - | - | n/a (no item) |
| category:no_answer | correct_refusal_rate | 60 | 0.5167 | 0.5167 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:no_answer | false_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:rule_lookup | recall_at_5 | 60 | 0.9500 | 0.7333 | -0.2167 | [-0.3333, -0.1167] | shown worse |
| group:rule_lookup | recall_at_10 | 60 | 0.9500 | 0.8000 | -0.1500 | [-0.2500, -0.0667] | shown worse |
| group:rule_lookup | mrr | 60 | 0.8081 | 0.4859 | -0.3222 | [-0.4216, -0.2233] | shown worse |
| group:rule_lookup | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:rule_lookup | false_refusal_rate | 60 | 0.0167 | 0.0167 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:norm_reference | recall_at_5 | 27 | 0.8519 | 0.6667 | -0.1852 | [-0.3333, -0.0370] | shown worse |
| group:norm_reference | recall_at_10 | 27 | 0.8889 | 0.8148 | -0.0741 | [-0.2593, +0.1111] | no difference shown |
| group:norm_reference | mrr | 27 | 0.7559 | 0.5617 | -0.1941 | [-0.3623, -0.0222] | shown worse |
| group:norm_reference | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:norm_reference | false_refusal_rate | 27 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:multi_unit | recall_at_5 | 30 | 0.7333 | 0.5833 | -0.1500 | [-0.3000, +0.0000] | no difference shown |
| group:multi_unit | recall_at_10 | 30 | 0.8833 | 0.6000 | -0.2833 | [-0.4167, -0.1500] | shown worse |
| group:multi_unit | mrr | 30 | 0.7423 | 0.5917 | -0.1506 | [-0.3081, +0.0036] | no difference shown |
| group:multi_unit | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:multi_unit | false_refusal_rate | 30 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:point_in_time | recall_at_5 | 26 | 0.4231 | 0.4038 | -0.0192 | [-0.1154, +0.0769] | no difference shown |
| group:point_in_time | recall_at_10 | 26 | 0.4423 | 0.4038 | -0.0385 | [-0.1346, +0.0577] | no difference shown |
| group:point_in_time | mrr | 26 | 0.5769 | 0.5353 | -0.0417 | [-0.2596, +0.1731] | no difference shown |
| group:point_in_time | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:point_in_time | false_refusal_rate | 26 | 0.0769 | 0.0769 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:definition | recall_at_5 | 30 | 0.8000 | 0.4667 | -0.3333 | [-0.5333, -0.1333] | shown worse |
| group:definition | recall_at_10 | 30 | 0.8667 | 0.6000 | -0.2667 | [-0.4667, -0.0667] | shown worse |
| group:definition | mrr | 30 | 0.6742 | 0.3997 | -0.2745 | [-0.4725, -0.0750] | shown worse |
| group:definition | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:definition | false_refusal_rate | 30 | 0.0667 | 0.0667 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:decision | recall_at_5 | 30 | 0.7667 | 0.5333 | -0.2333 | [-0.4000, -0.0667] | shown worse |
| group:decision | recall_at_10 | 30 | 0.7667 | 0.7333 | -0.0333 | [-0.1667, +0.1000] | no difference shown |
| group:decision | mrr | 30 | 0.5133 | 0.3009 | -0.2124 | [-0.3433, -0.0775] | shown worse |
| group:decision | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:decision | false_refusal_rate | 30 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:paraphrase | recall_at_5 | 30 | 0.6333 | 0.2000 | -0.4333 | [-0.6333, -0.2333] | shown worse |
| group:paraphrase | recall_at_10 | 30 | 0.7333 | 0.2000 | -0.5333 | [-0.7000, -0.3667] | shown worse |
| group:paraphrase | mrr | 30 | 0.4906 | 0.0872 | -0.4034 | [-0.5622, -0.2495] | shown worse |
| group:paraphrase | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:paraphrase | false_refusal_rate | 30 | 0.1333 | 0.1333 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:refusal_near | recall_at_5 | 0 | - | - | - | - | n/a (no item) |
| group:refusal_near | recall_at_10 | 0 | - | - | - | - | n/a (no item) |
| group:refusal_near | mrr | 0 | - | - | - | - | n/a (no item) |
| group:refusal_near | correct_refusal_rate | 30 | 0.0667 | 0.0667 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:refusal_near | false_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | recall_at_5 | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | recall_at_10 | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | mrr | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | false_refusal_rate | 0 | - | - | - | - | n/a (no item) |

#### l5v-voyage-rerank-ts against l3-lexical

| Slice | Metric | n | l3-lexical | l5v-voyage-rerank-ts | Paired diff | 95% CI | Reading |
|---|---|---:|---:|---:|---:|---|---|
| overall | recall_at_5 | 233 | 0.6845 | 0.8884 | +0.2039 | [+0.1545, +0.2532] | shown better |
| overall | recall_at_10 | 233 | 0.7554 | 0.8927 | +0.1373 | [+0.0966, +0.1803] | shown better |
| overall | mrr | 233 | 0.5474 | 0.8873 | +0.3399 | [+0.2900, +0.3899] | shown better |
| overall | correct_refusal_rate | 60 | 0.5167 | 0.5167 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| overall | false_refusal_rate | 233 | 0.0386 | 0.0386 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:colloquial | recall_at_5 | 30 | 0.3333 | 0.8667 | +0.5333 | [+0.3667, +0.7000] | shown better |
| category:colloquial | recall_at_10 | 30 | 0.5333 | 0.8667 | +0.3333 | [+0.1667, +0.5000] | shown better |
| category:colloquial | mrr | 30 | 0.2165 | 0.8167 | +0.6002 | [+0.4579, +0.7335] | shown better |
| category:colloquial | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:colloquial | false_refusal_rate | 30 | 0.1333 | 0.1333 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:compound | recall_at_5 | 30 | 0.6833 | 0.9333 | +0.2500 | [+0.1333, +0.3667] | shown better |
| category:compound | recall_at_10 | 30 | 0.7333 | 0.9333 | +0.2000 | [+0.1000, +0.3167] | shown better |
| category:compound | mrr | 30 | 0.7194 | 0.9500 | +0.2306 | [+0.1167, +0.3583] | shown better |
| category:compound | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:compound | false_refusal_rate | 30 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:general | recall_at_5 | 90 | 0.7889 | 0.9444 | +0.1556 | [+0.0889, +0.2333] | shown better |
| category:general | recall_at_10 | 90 | 0.8556 | 0.9556 | +0.1000 | [+0.0444, +0.1667] | shown better |
| category:general | mrr | 90 | 0.5458 | 0.8879 | +0.3421 | [+0.2710, +0.4150] | shown better |
| category:general | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:general | false_refusal_rate | 90 | 0.0111 | 0.0111 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:glossary | recall_at_5 | 30 | 0.8000 | 0.9333 | +0.1333 | [+0.0333, +0.2667] | shown better |
| category:glossary | recall_at_10 | 30 | 0.8333 | 0.9333 | +0.1000 | [+0.0000, +0.2000] | no difference shown |
| category:glossary | mrr | 30 | 0.6087 | 0.8944 | +0.2858 | [+0.1441, +0.4317] | shown better |
| category:glossary | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:glossary | false_refusal_rate | 30 | 0.0667 | 0.0667 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:no_answer | recall_at_5 | 0 | - | - | - | - | n/a (no item) |
| category:no_answer | recall_at_10 | 0 | - | - | - | - | n/a (no item) |
| category:no_answer | mrr | 0 | - | - | - | - | n/a (no item) |
| category:no_answer | correct_refusal_rate | 60 | 0.5167 | 0.5167 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:no_answer | false_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:rule_lookup | recall_at_5 | 60 | 0.8667 | 0.9667 | +0.1000 | [+0.0333, +0.1833] | shown better |
| group:rule_lookup | recall_at_10 | 60 | 0.9000 | 0.9667 | +0.0667 | [+0.0167, +0.1333] | shown better |
| group:rule_lookup | mrr | 60 | 0.6387 | 0.9389 | +0.3002 | [+0.2160, +0.3850] | shown better |
| group:rule_lookup | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:rule_lookup | false_refusal_rate | 60 | 0.0167 | 0.0167 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:norm_reference | recall_at_5 | 27 | 0.8148 | 1.0000 | +0.1852 | [+0.0370, +0.3333] | shown better |
| group:norm_reference | recall_at_10 | 27 | 0.8889 | 1.0000 | +0.1111 | [+0.0000, +0.2593] | no difference shown |
| group:norm_reference | mrr | 27 | 0.5648 | 1.0000 | +0.4352 | [+0.2963, +0.5710] | shown better |
| group:norm_reference | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:norm_reference | false_refusal_rate | 27 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:multi_unit | recall_at_5 | 30 | 0.6833 | 0.9333 | +0.2500 | [+0.1333, +0.3667] | shown better |
| group:multi_unit | recall_at_10 | 30 | 0.7333 | 0.9333 | +0.2000 | [+0.1000, +0.3167] | shown better |
| group:multi_unit | mrr | 30 | 0.7194 | 0.9500 | +0.2306 | [+0.1167, +0.3583] | shown better |
| group:multi_unit | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:multi_unit | false_refusal_rate | 30 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:point_in_time | recall_at_5 | 26 | 0.4615 | 0.5000 | +0.0385 | [+0.0000, +0.0962] | no difference shown |
| group:point_in_time | recall_at_10 | 26 | 0.4615 | 0.5000 | +0.0385 | [+0.0000, +0.0962] | no difference shown |
| group:point_in_time | mrr | 26 | 0.6474 | 0.7692 | +0.1218 | [-0.0192, +0.2692] | no difference shown |
| group:point_in_time | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:point_in_time | false_refusal_rate | 26 | 0.0769 | 0.0769 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:definition | recall_at_5 | 30 | 0.8000 | 0.9333 | +0.1333 | [+0.0333, +0.2667] | shown better |
| group:definition | recall_at_10 | 30 | 0.8333 | 0.9333 | +0.1000 | [+0.0000, +0.2000] | no difference shown |
| group:definition | mrr | 30 | 0.6087 | 0.8944 | +0.2858 | [+0.1441, +0.4317] | shown better |
| group:definition | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:definition | false_refusal_rate | 30 | 0.0667 | 0.0667 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:decision | recall_at_5 | 30 | 0.6333 | 0.9000 | +0.2667 | [+0.1333, +0.4333] | shown better |
| group:decision | recall_at_10 | 30 | 0.7667 | 0.9333 | +0.1667 | [+0.0333, +0.3000] | shown better |
| group:decision | mrr | 30 | 0.3600 | 0.7859 | +0.4258 | [+0.3003, +0.5536] | shown better |
| group:decision | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:decision | false_refusal_rate | 30 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:paraphrase | recall_at_5 | 30 | 0.3333 | 0.8667 | +0.5333 | [+0.3667, +0.7000] | shown better |
| group:paraphrase | recall_at_10 | 30 | 0.5333 | 0.8667 | +0.3333 | [+0.1667, +0.5000] | shown better |
| group:paraphrase | mrr | 30 | 0.2165 | 0.8167 | +0.6002 | [+0.4579, +0.7335] | shown better |
| group:paraphrase | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:paraphrase | false_refusal_rate | 30 | 0.1333 | 0.1333 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:refusal_near | recall_at_5 | 0 | - | - | - | - | n/a (no item) |
| group:refusal_near | recall_at_10 | 0 | - | - | - | - | n/a (no item) |
| group:refusal_near | mrr | 0 | - | - | - | - | n/a (no item) |
| group:refusal_near | correct_refusal_rate | 30 | 0.0667 | 0.0667 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:refusal_near | false_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | recall_at_5 | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | recall_at_10 | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | mrr | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | false_refusal_rate | 0 | - | - | - | - | n/a (no item) |

#### l5v-voyage-rerank-ts against l2-v2-dense

| Slice | Metric | n | l2-v2-dense | l5v-voyage-rerank-ts | Paired diff | 95% CI | Reading |
|---|---|---:|---:|---:|---:|---|---|
| overall | recall_at_5 | 233 | 0.7682 | 0.8884 | +0.1202 | [+0.0815, +0.1631] | shown better |
| overall | recall_at_10 | 233 | 0.8155 | 0.8927 | +0.0773 | [+0.0451, +0.1116] | shown better |
| overall | mrr | 233 | 0.6717 | 0.8873 | +0.2156 | [+0.1702, +0.2617] | shown better |
| overall | correct_refusal_rate | 60 | 0.5167 | 0.5167 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| overall | false_refusal_rate | 233 | 0.0386 | 0.0386 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:colloquial | recall_at_5 | 30 | 0.6333 | 0.8667 | +0.2333 | [+0.1000, +0.4000] | shown better |
| category:colloquial | recall_at_10 | 30 | 0.7333 | 0.8667 | +0.1333 | [+0.0333, +0.2667] | shown better |
| category:colloquial | mrr | 30 | 0.4906 | 0.8167 | +0.3261 | [+0.1941, +0.4630] | shown better |
| category:colloquial | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:colloquial | false_refusal_rate | 30 | 0.1333 | 0.1333 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:compound | recall_at_5 | 30 | 0.7333 | 0.9333 | +0.2000 | [+0.0833, +0.3333] | shown better |
| category:compound | recall_at_10 | 30 | 0.8833 | 0.9333 | +0.0500 | [-0.0167, +0.1167] | no difference shown |
| category:compound | mrr | 30 | 0.7423 | 0.9500 | +0.2077 | [+0.1063, +0.3181] | shown better |
| category:compound | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:compound | false_refusal_rate | 30 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:general | recall_at_5 | 90 | 0.8889 | 0.9444 | +0.0556 | [+0.0111, +0.1111] | shown better |
| category:general | recall_at_10 | 90 | 0.8889 | 0.9556 | +0.0667 | [+0.0222, +0.1222] | shown better |
| category:general | mrr | 90 | 0.7098 | 0.8879 | +0.1781 | [+0.1141, +0.2448] | shown better |
| category:general | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:general | false_refusal_rate | 90 | 0.0111 | 0.0111 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:glossary | recall_at_5 | 30 | 0.8000 | 0.9333 | +0.1333 | [+0.0333, +0.2667] | shown better |
| category:glossary | recall_at_10 | 30 | 0.8667 | 0.9333 | +0.0667 | [+0.0000, +0.1667] | no difference shown |
| category:glossary | mrr | 30 | 0.6742 | 0.8944 | +0.2202 | [+0.1008, +0.3524] | shown better |
| category:glossary | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| category:glossary | false_refusal_rate | 30 | 0.0667 | 0.0667 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:no_answer | recall_at_5 | 0 | - | - | - | - | n/a (no item) |
| category:no_answer | recall_at_10 | 0 | - | - | - | - | n/a (no item) |
| category:no_answer | mrr | 0 | - | - | - | - | n/a (no item) |
| category:no_answer | correct_refusal_rate | 60 | 0.5167 | 0.5167 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| category:no_answer | false_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:rule_lookup | recall_at_5 | 60 | 0.9500 | 0.9667 | +0.0167 | [+0.0000, +0.0500] | no difference shown |
| group:rule_lookup | recall_at_10 | 60 | 0.9500 | 0.9667 | +0.0167 | [+0.0000, +0.0500] | no difference shown |
| group:rule_lookup | mrr | 60 | 0.8081 | 0.9389 | +0.1308 | [+0.0667, +0.1997] | shown better |
| group:rule_lookup | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:rule_lookup | false_refusal_rate | 60 | 0.0167 | 0.0167 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:norm_reference | recall_at_5 | 27 | 0.8519 | 1.0000 | +0.1481 | [+0.0370, +0.2963] | shown better |
| group:norm_reference | recall_at_10 | 27 | 0.8889 | 1.0000 | +0.1111 | [+0.0000, +0.2222] | no difference shown |
| group:norm_reference | mrr | 27 | 0.7559 | 1.0000 | +0.2441 | [+0.1037, +0.3957] | shown better |
| group:norm_reference | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:norm_reference | false_refusal_rate | 27 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:multi_unit | recall_at_5 | 30 | 0.7333 | 0.9333 | +0.2000 | [+0.0833, +0.3333] | shown better |
| group:multi_unit | recall_at_10 | 30 | 0.8833 | 0.9333 | +0.0500 | [-0.0167, +0.1167] | no difference shown |
| group:multi_unit | mrr | 30 | 0.7423 | 0.9500 | +0.2077 | [+0.1063, +0.3181] | shown better |
| group:multi_unit | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:multi_unit | false_refusal_rate | 30 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:point_in_time | recall_at_5 | 26 | 0.4231 | 0.5000 | +0.0769 | [+0.0192, +0.1538] | shown better |
| group:point_in_time | recall_at_10 | 26 | 0.4423 | 0.5000 | +0.0577 | [+0.0000, +0.1154] | no difference shown |
| group:point_in_time | mrr | 26 | 0.5769 | 0.7692 | +0.1923 | [+0.0321, +0.3654] | shown better |
| group:point_in_time | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:point_in_time | false_refusal_rate | 26 | 0.0769 | 0.0769 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:definition | recall_at_5 | 30 | 0.8000 | 0.9333 | +0.1333 | [+0.0333, +0.2667] | shown better |
| group:definition | recall_at_10 | 30 | 0.8667 | 0.9333 | +0.0667 | [+0.0000, +0.1667] | no difference shown |
| group:definition | mrr | 30 | 0.6742 | 0.8944 | +0.2202 | [+0.1008, +0.3524] | shown better |
| group:definition | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:definition | false_refusal_rate | 30 | 0.0667 | 0.0667 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:decision | recall_at_5 | 30 | 0.7667 | 0.9000 | +0.1333 | [+0.0333, +0.2667] | shown better |
| group:decision | recall_at_10 | 30 | 0.7667 | 0.9333 | +0.1667 | [+0.0333, +0.3000] | shown better |
| group:decision | mrr | 30 | 0.5133 | 0.7859 | +0.2725 | [+0.1333, +0.4120] | shown better |
| group:decision | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:decision | false_refusal_rate | 30 | 0.0000 | 0.0000 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:paraphrase | recall_at_5 | 30 | 0.6333 | 0.8667 | +0.2333 | [+0.1000, +0.4000] | shown better |
| group:paraphrase | recall_at_10 | 30 | 0.7333 | 0.8667 | +0.1333 | [+0.0333, +0.2667] | shown better |
| group:paraphrase | mrr | 30 | 0.4906 | 0.8167 | +0.3261 | [+0.1941, +0.4630] | shown better |
| group:paraphrase | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:paraphrase | false_refusal_rate | 30 | 0.1333 | 0.1333 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:refusal_near | recall_at_5 | 0 | - | - | - | - | n/a (no item) |
| group:refusal_near | recall_at_10 | 0 | - | - | - | - | n/a (no item) |
| group:refusal_near | mrr | 0 | - | - | - | - | n/a (no item) |
| group:refusal_near | correct_refusal_rate | 30 | 0.0667 | 0.0667 | +0.0000 | [+0.0000, +0.0000] | no difference shown |
| group:refusal_near | false_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | recall_at_5 | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | recall_at_10 | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | mrr | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | correct_refusal_rate | 0 | - | - | - | - | n/a (no item) |
| group:reviewed | false_refusal_rate | 0 | - | - | - | - | n/a (no item) |

Stage latency (local process on this container against the legal project in eu-west-1, report only; never against a budget rule). Text-chat budgets of `eval/config/latency-budgets.json`, profile `chat`: total p50 1000 ms, p95 2000 ms; stages embed 200, search 400, rerank 600 (ms).

| Run | retrieval total p50 / p95 | embed p95 | search p50 / p95 | rerank p95 |
|---|---|---|---|---|
| l2-v2-dense | 1139 / 1990 ms | 424 ms | 816 / 1546 ms | 0 ms |
| l3-lexical | 2601 / 3707 ms | 485 ms | 2242 / 3346 ms | 0 ms |
| l5l-local-rerank-ts | 2650 / 3832 ms | 450 ms | 2247 / 3417 ms | 74 ms |
| l5v-voyage-rerank-ts | 2977 / 4413 ms | 948 ms | 2256 / 3361 ms | 779 ms |
(local process, report only)

Leader (rule G8-11). (a) Kept: the arms shown better than `l2-v2-dense` on `recall_at_10` and not worse beyond the noise band on any metric of any gated slice. `l3-lexical` is shown worse on `recall_at_10` (-0.0601, [-0.1009, -0.0215]). `l5l-local-rerank-ts` is shown worse (-0.1953, [-0.2532, -0.1352]). `l5v-voyage-rerank-ts` is shown better (+0.0773, [+0.0451, +0.1116]), and `phase_compare` lists no gated slice beyond the band against l2. It is the one arm kept. (b) The highest mean `recall_at_10` of the kept arms: `l5v-voyage-rerank-ts`, 0.8927. (c) No other arm is kept, so no tie.
leader: l5v-voyage-rerank-ts (rule G8-11 step b)
The leader sends question and chunk text to Voyage (row E-04, allowed). It is the production-like DEV preview of rule G8-8, not Reference B.

Second run of the leader (rule G8-10, step OS-12-3). The estimate was committed and pushed before the run (price file at `a974fdcb0`), and the preflight returned `ok preflight` at head `a974fdcb0` (`preflight/preflight-OS-12-3.txt`).
step OS-12-3 started by the session: 2026-12-06T18:12:36Z
`ladder-repeat/l5v-voyage-rerank-ts` (18:12Z to 18:28Z): configuration verified: 4d88e69799a4 (l5v-voyage-rerank-ts); stage: lexical rank present, reranker status `ok` with rerank scores; items scored: 293 of 293; reranker tokens on its traces: 26,712,015. The check helper `run` gave ok. The leader does not set `RAG_LEXICAL_SCORING=bm25`, so the BM25 check does not apply.
actual OS-12-3: $1.34 (usage file: `query_bytes` 81757 tokens of `openai/text-embedding-3-small`, $0.002; `rerank:usage_total_tokens` 26,712,015 tokens of `rerank-3`, $1.336)
Measured noise. Mean per-item difference, second run minus first, over the 233 answerable items; no item differed:
run-to-run difference (recall_at_10): 0.0000
run-to-run difference (mrr): 0.0000
The reranker's token count differs between the two runs (25,793,076 and 26,712,015) while every item's metrics are equal. This measured noise changes no band (rule G8-10).

site arms spend so far: $2.63 (sum of the usage file `usage-10-12.jsonl` at the prices of the committed price file: OS-12-1 $0.00, OS-12-2 $1.30, OS-12-3 $1.34; share of plan 10-12: $6.00 of the $10.00 site-arm cap)
No embedding profile, binding or chunking profile was activated (rule G8-14). The deployed site's environment was not changed: every arm ran in a local `npx next dev` process. Organisation R received no relex, rechunk, re-parse or tenant data. Its lexical statistics state row stayed `building` after the failed `enable` (see task 2). R before and after: 62797 chunks, lexical version 2.
Run directories uploaded to the private bucket: `eval-artifacts/legal-site-arms/10-12/legal-10-12-runs-2026-12-06-final.tar.gz` (sha256 prefix `33089475f41a288d`, `.sha256` beside it; download hash equal). It holds the tracer, probe, ladder, ladder-repeat and readings directories, the usage file, the R state reads, the preflight outputs and the scratch wrapper, preload, statistics and readings scripts (no key value). Plans 10-14, 10-16 and 10-20 read the leader line and the readings in this record.
site ladder recorded
