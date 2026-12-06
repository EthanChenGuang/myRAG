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

tracer subset sha256: 05b4bb2dbb68eecfa45078a2e1fa97687887b5dc4042c5b4b22236fe0bd441ee (seed 20261128; 15 answerable, 5 no-answer, DEV file order)
