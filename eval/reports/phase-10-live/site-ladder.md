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
waiting for the owner: after outcome (rule G16-12: `real-set.md` needs the owner's line `after outcome: run ... 10-12 ... <UTC time>`, or `after outcome: none <UTC time>`)
