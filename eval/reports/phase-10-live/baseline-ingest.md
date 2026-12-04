# Phase 10 (Legal): baseline ingest record (plan 10-05, SITE-07)

Legal project: `myrag-legal`, reference sha256 prefix `aa0159ea`. Target check before every Management API call (the reference equals the legal reference of plan 10-01 and is neither the production nor the medical reference): passed 2026-12-04T13:23.

`stop-answers --plan 10-05` before the first call: ok.

Branch `exec/10-05` from `main` @ `989a134ecba2b681591fd2dba48135da09b6eec8` (the commit of the live site `legal-site-release`), with `exec/10-04` merged (its SUMMARY present). The ingest runs the repository at this commit unmodified: no edit under `src/`, `rag-sidecar/`, `scripts/`, `config/`, `supabase/`.

Organisation R (the eval organisation, reference index) is the ingest tenant; organisation E is the empty organisation of rule G2-5; organisation L stays empty (plan 10-14). Tenant keys are read by a query when `env.sh` is sourced and checked against the hashes of `site.md`; no plain key is written here.

## Task 1: manifests, price file, commands

Decision 12 (cap $3.00): `phase10_checks.py decisions 12=approved`: ok.

egress E-01: allowed
egress E-02: allowed

(Register lines E-01 and E-02 of `egress.md` do not read `not verified`; README lines `decision 32 (i) E-01: yes` and `decision 32 (i) E-02: yes`.)

### Switches (`env.sh`; values only, no key value)

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE` | `multi-tenant` |
| `RAG_INGEST_PIPELINE` | `unified` |
| `RAG_INGEST_ASYNC` | `on` |
| `RAG_PIPELINE` | `v2` |
| `RAG_SUPPORTED_LANGUAGES` | `it` |
| `RAG_PRIMARY_LANGUAGE` | `it` |
| `RAG_PARSER_ALLOW_CLOUD` | `false` |
| `RAG_QUERY_TRANSLATE` | `false` |
| `RAG_LEXICAL_TRANSLATION` | `false` |
| `RAG_DOC_TRANSLATION` | `off` |
| `RAG_SEMANTIC_CACHE` | `off` |
| `RAG_BEHAVIOR_MODE` | `strict` |
| `RAG_OPENAI_EMBEDDINGS_VIA` | `openrouter` (the embedding host of the site, row E-01; model `text-embedding-3-small`, row E-02) |
| `RAG_APP_INTERNAL_URL` | `http://127.0.0.1:3000` |
| `RAG_SIDECAR_URL` | `http://127.0.0.1:8000` |
| `RAG_SIDECAR_SECRET` | generated locally on first use (64 hex characters), private file of the scratch directory, never committed |
| `OPENAI_API_KEY` | `placeholder-not-used` (the application refuses to start without a value; no request goes to api.openai.com) |
| `NODE_USE_ENV_PROXY` | `1` (Node's fetch goes through the session's agent proxy) |
| `NODE_OPTIONS` | `--require <scratch>/proxy-agent-preload.cjs` (environment preload, sha256 `5304fb5c912f6ccd70d12930bf6ba0dd5a717ffc7c7ea8094bef6d084c7d3555`, copy in `eval/golden/private/legal/baseline/`: requests that carry their own `https.Agent`, as the openai SDK's keep-alive agent does, are sent through the agent proxy too; added after the first rank-1 attempt, see task 2) |
| unset | `RAG_PRE_CONTEXT`, `RAG_POST_CONTEXT`, `RAG_SYSTEM_PROMPT`, `RAG_EMBEDDING_PROFILES` (default `off`: the active default profile `openai-3-small-1536`), `RAG_PARSER`, `OPENAI_BASE_URL` |

Ingest as the plan's first must-have: `npm run rag:backfill` from a manifest, `doc_type` `contract_legal` on every row, no rule set, no attributes, no cleaning switch.

Keys (deviation from the task text, recorded): the session's permission policy refused the Management API read of the project's API keys. `env.sh` therefore reads only the project URL (`GET /v1/projects/<ref>`, compared with the reference) and the tenant keys through the Management API, and sets `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `OPENROUTER_API_KEY` to the placeholder `proxy-injected`: the session's agent proxy injects the legal project's secret key on every request to the project host and the OpenRouter key on every request to `openrouter.ai`. No key value is on disk or in a process environment. The session's own environment held `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` of the medical project; `env.sh` overrides both and its target check refuses any other reference.

export NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant (the line of `env.sh`)
env.sh sha256: 096cf977f11abd904c42cb9821da5a15ea9351399367f7d35221291dfdd194db

The copy is `eval/golden/private/legal/baseline/env.sh` (private, not committed). `stack.sh start` refuses a checkout with a `.env*` file and a missing passed preflight of OS-05-1 or OS-05-2, starts the sidecar (`RAG_INGEST_WORKER=on`, uvicorn on 127.0.0.1:8000) and the application (`npx next dev`, never `npm run dev`) detached with `setsid`, one pid file each under `eval/golden/private/legal/baseline/stack/`; `stop` ends both by pid file. Both print `env files in the checkout: <n>`.

### Manifests

One manifest per `version_rank` under `eval/golden/private/legal/corpus/backfill/` (private): `rank-1.jsonl` 677 rows (every act's oldest version), `rank-2-probe.jsonl` 1 row, `rank-2.jsonl` 10 rows (without the probe row), `rank-3.jsonl` 11 rows. Each row: `source_key` (one per act, the same for each version), `path` relative to `--root eval/golden/private/legal/corpus/md`, `doc_type: contract_legal`; no `attributes`. Schema dry check (`BackfillManifestEntrySchema`, scratch script): 699 ok, 0 bad. Markdown hashes against the manifest column `sha256_md`: 0 mismatches. Rank order equals version-date order in all 11 multi-version acts. Largest file 2,553,489 bytes (under the 20 MB cap).

corpus bytes: 53314736
corpus files: 699
lineages: 677

Price file: `eval/reports/phase-10-live/prices-10-05.md`.

stack ready

## Task 2: ingest (OS-05-1)

step OS-05-1 started by the session: 2026-12-04T13:24
dry-run projection: $0.27
G2-1: PASS

Rank 1 (batch sha256 prefix `0c0c1fb8`, concurrency 1, budget $3): 677 ingest jobs; after the first attempt (all embeds refused by the proxy, fixed by the preload, 14 jobs retried with `rag_retry_ingestion_job`) and the resume, the batch ended at 2026-12-04T18:52Z with 656 `ready` and 21 `failed` (20 `callback_transient`, 1 `embed_failed` that later turned `callback_transient`), all dead letters after 4 attempts each. Ranks 2 and 3 were not started.

Failure, read from the application log (ids only): in each of the 21 jobs the sidecar's `advance` callback leaving the `images` stage (into embed and write) answered HTTP 500 after 12 to 16 s with `[RAG Ingest] callback failed { action: 'advance', error: 'IngestWriterError' }`, the same on all 4 attempts. The log line carries no RPC name or SQLSTATE: it is written by the generic branch of `src/lib/rag/ingest/callbacks/common.ts` (line 46), not by the `IngestWriterError` branch (line 35) that logs `rpc` and `code`. 5 of the 21 documents had written chunks before the failure (embed in progress), 16 had none. File sizes of the failed files run from 1,218 to 2,553,489 bytes (median 38,744), against 292 to 1,651,557 (median 21,422) for the ready ones: not a size cut.

Retry (2026-12-04T18:53Z, logged in `operations.md`): `rag_retry_ingestion_job` re-queued the 21 jobs; within 7 minutes all 21 were `failed` again. Every re-run was refused at once by `POST /api/internal/rag/ingest/jobs/<id>/parse-external` with HTTP 409 (146 refusals), and each job's document row is `failed`, so the retried jobs cannot resume (the refusal reason is not logged; `document_not_processing` in `src/lib/rag/ingest/callbacks/advance.ts` line 558 matches a document in `failed`). No row was deleted. The private list of the 21 jobs (job id, source key, stage, reason, document state, chunk count) is `eval/golden/private/legal/baseline/rank-1-failed-jobs.json`.

ready: 656 of 699 manifest files (93.8%), below the 99% of G2-3; the 22 later versions (ranks 2 and 3) wait on rank 1.

Stack stopped at 2026-12-04T19:0xZ: processes running: 0
env files in the checkout: 0

plan 10-05 stopped: product defect
waiting for the owner: decision 46 for plan 10-05 (a: a repair on trunk, then task 2 runs again with `--resume`; b: the end of the phase)
