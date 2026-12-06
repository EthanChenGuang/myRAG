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
