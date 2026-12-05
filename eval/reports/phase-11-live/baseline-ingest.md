# Phase 11 (Finance domain site): baseline ingest into organisation R (plan 11-05, SITE-07)

The record of the baseline ingest: the corpus of plan 11-02 ingested into organisation R by the repository as it is at the schema commit, with no finance-specific help, and the checks G2-1 to G2-9. Numbers, ids and hashes only: no corpus, question or answer text, no key value, no plain project reference; tenant keys are written as hashes.

## Task 1 (prepared 2026-12-05T11:18Z)

decision 4 (baseline-ingest): approved
decision 12: (a)
decision 3: en
egress E-01: allowed
egress E-02: allowed
doc type: financial_report

Organisations: the saved `site-tenants` answer of plan 11-04 passes `sql-expect --expect organisations=3`; R, L and E are taken from its request in that order. Tenant key hashes (sha256 prefix of `o:<id>`): R a8d5726d4d78, L fcdaffe5f742, E 00753ea20ac3.

Corpus: restored in this container from `eval-artifacts/finance-corpus/2026-12-05/` (`SHA256SUMS` sha256 7a2e6085…, `carry/corpus-carry.tar.gz` checked against it); `md-tables` and `sha` on `manifest.csv` pass against `corpus.md`. The originals (`src/`) were not downloaded: this plan ingests the Markdown files only.

stack commit: 036062be6bbbf8c6f58f8753f9850c65e8b3e78c

Install in the detached worktree of the stack commit, from the repository's own lockfiles only: `npm ci --ignore-scripts` with `ONNXRUNTIME_NODE_INSTALL_CUDA=skip` (exit 0) and `uv sync --locked` in `rag-sidecar/` (exit 0). The worktree holds no `.env*` file.

### Switches of the local process (arm file `configs/f2-v2-dense.json`)

| Name | Value | Source |
|---|---|---|
| RAG_BEHAVIOR_MODE | strict | arm |
| RAG_CITATIONS | false | arm |
| RAG_CONTEXT_COMPRESSION | false | arm |
| RAG_CONTEXT_EDGE_ORDER | false | arm |
| RAG_CONTEXT_TAGGING | false | arm |
| RAG_GROUNDEDNESS | false | arm |
| RAG_HNSW_ITERATIVE_SCAN | off | arm |
| RAG_INGEST_PIPELINE | unified | arm |
| RAG_INJECTION_CHECK | off | arm |
| RAG_LEXICAL_SEARCH | false | arm |
| RAG_LEXICAL_TRANSLATION | false | arm |
| RAG_PARENT_CHILD | false | arm |
| RAG_PIPELINE | v2 | arm |
| RAG_QUERY_FRAMEWORK | llamaindex | arm |
| RAG_QUERY_HYDE | false | arm |
| RAG_QUERY_LAYER | false | arm |
| RAG_REFUSAL_FLOOR | similarity | arm |
| RAG_REFUSAL_THRESHOLD | false | arm |
| RAG_RERANKER | none | arm |
| RAG_SEMANTIC_CACHE | off | arm, site constant |
| RAG_SUPPORTED_LANGUAGES | zh,en,it | arm, site constant |
| NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE | multi-tenant | site constant (V-13) |
| RAG_INGEST_ASYNC | on | site constant (V-13) |
| RAG_PARSER_ALLOW_CLOUD | false | site constant (V-13) |
| RAG_OPENAI_EMBEDDINGS_VIA | openrouter | site constant (V-13) |
| RAG_PRIMARY_LANGUAGE | en | decision 3 |
| OPENAI_BASE_URL | https://openrouter.ai/api/v1 | site-variables.json |
| OPENAI_EMBEDDING_MODEL | text-embedding-3-small | site-variables.json |
| RAG_APP_INTERNAL_URL | http://127.0.0.1:3105 | local stack |
| RAG_SIDECAR_URL | http://127.0.0.1:8105 | local stack |
| RAG_INGEST_WORKER | on | local stack |
| NODE_USE_ENV_PROXY | 1 | Node uses the session proxy |
| NODE_OPTIONS | --require=global-agent/bootstrap | the openai SDK (node-fetch) uses the session proxy |
| NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY | read through the Management API when sourced | not written |
| RAG_SIDECAR_SECRET | derived (labelled SHA-256 of the service role key) when sourced | not written |
| OPENROUTER_API_KEY, OPENAI_API_KEY | the placeholder `proxy-injected`, by command; the session proxy replaces it on openrouter.ai | not a key |
| RAG_EVAL_ENDPOINT_ENABLED, RAG_EVAL_SECRET (derived), RAG_EVAL_ALLOWED_SCOPES (org R, org E) | set only with `P11_STEP=OS-05-2` | rule V-13 |

Not set, so the code defaults stand: RAG_PRE_CONTEXT, RAG_POST_CONTEXT, RAG_SYSTEM_PROMPT, RAG_QUERY_TRANSLATE, RAG_DOC_TRANSLATION, RAG_EMBEDDING_PROFILES, RAG_REGISTRY_TEXTS, RAG_DOMAIN_EXPERT_REVIEW, the table and quantity switches.

env.sh sha256: 11240e46c602b8fc1875f23e6833beae76abd15838436d718df7313c273b1c36

### Backfill manifests

One manifest per version rank (D-31): a rank-1 row's backfill `source_key` is its own `md_path`; a higher-rank row carries the key of the one rank-1 row with the same `group_id`, `language` and `source_key` (rule G5-11). Every line carries `doc_type: financial_report` (decision 12 (a)); no line carries attributes.

rank-1.jsonl lines: 211
rank-2.jsonl lines: 1
corpus bytes: 60217059
corpus files: 212
rank manifests: 2

Scripts on `ops/orchestrator-briefs` under `eval-finance/`: `backfill_manifests.py`, `stack.sh`, `probe_g25.py` (commit 1f71e1ba). `env.sh` is not published.

stack ready

## Task 2: step OS-05-1 (sample dry run)

earlier attempt (2026-12-05T11:39): step OS-05-1 started by the session: 2026-12-05T11:21
Preflight: `preflight-OS-05-1.txt` ends `ok preflight` (head e77cc69c, 11:19Z). Estimate: 81293030 tokens, $1.63 (price file).

Stack start 1 (11:21Z): the application answered 500 on every request: `src/lib/env.ts` requires `OPENAI_API_KEY` on the server in development; `env.sh` now sets it to the proxy placeholder by command, as for `OPENROUTER_API_KEY` (env.sh sha256 above is the corrected copy). No job ran. Stack start 2 (11:29Z): application and sidecar ready (`stack-start.jsonl`, env_files 0).

Dry run 1 (batch sha256 prefix fd42bca477d1): exit 2; inventory 211 files, 59069572 bytes; sample round 1: 3 jobs, all `failed` with error class `worker_error` (saved query `g2-queries/dryrun-failures`: 3 jobs); report: `projected cost ... total 0.000000 USD`, `fits: no (projection unknown: no usable sample job)`.
Dry run 2 (batch sha256 prefix 39402500e517), same command, with the sidecar started under a local wrapper that only logs the exception type of `classify_ingest_error` (no product file changed): the same report; exception class `ModuleNotFoundError` (module `docling_core`), raised in `rag_sidecar/ingest/process_job.py` when a job's routing is `tiered` (`from rag_sidecar.ingest.tiered import run_tiered`; `tiered.py` imports `docling_core`). `docling-core` is only in the sidecar extras `chunking` and `docling`; the plan installs the sidecar with `uv sync --locked` (no extra), and the default runtime image of `rag-sidecar/Dockerfile` installs `--extra hidden-text` only, so the sample jobs of the dry run cannot run on the default sidecar. Nothing was embedded (no job reached the embed stage; reserved 0.000000 USD).

earlier attempt (2026-12-05T11:39): G2-1: FAIL (dry run did not give a projection: sample jobs worker_error, ModuleNotFoundError docling_core)
plan 11-05 resumed after: G2-1 (owner decision 16 (a))
earlier attempt (2026-12-05T11:39): actual OS-05-1: $0.00
Stack stopped 11:39Z (`stack-stop.jsonl`: running 0, env_files 0).
earlier attempt (2026-12-05T11:39): local processes after the end: none running
Usage OS-05-1: registered query `embed-bytes` for R (saved request and answer): chunks 0, embedding_bytes_bound 0, jobs_not_ready 0; usage line `computed`, basis `sql_bytes`, quantity 0.
earlier attempt (2026-12-05T11:39): embedding spend: $0.00
Private outputs of this attempt (baseline/, preflight/, rank manifests): eval-artifacts `backup/11-05/priv-11-05-20261205T114008Z.tar.gz`, 1 part, sha256 b67301dd7ccf0b2101d211ece8358c66250dc01bc69d19f853fd5f0981bf5951 (not the G2-8 backup; that one is built in task 3).


decision 16 (11-05): (a) 2026-12-05T12:00 [owner, typed in the orchestrator session session_01Jf64a4whAqBZZohmEdvkMm, words 「11-05 决定 16 选 (a)」, relayed by the orchestrator]

## Task 2 again (after decision 16 (a))

Fix chosen with the answer: the sidecar is installed with `uv sync --locked --extra chunking` (repository lockfile; pins docling-core[chunking-openai]==2.107.1, huggingface_hub, tiktoken; no torch). Deviation from the install line of task 1, recorded here.
Preflight again: `preflight-OS-05-1.txt` ends `ok preflight` (head 0cdf2150, 12:02Z).
step OS-05-1 started by the session: 2026-12-05T12:03
Dry run 3 (batch b8f319725c1b), sidecar with `--extra chunking` only: 3 sample jobs `worker_error` (`g2-queries/dryrun3-failures`). Dry run 4 (batch daf67b1c31a4), same, under the logging wrapper: `ModuleNotFoundError` (module `pypdfium2`, imported by `rag_sidecar/preflight/l1.py` on the tiered chain). `pypdfium2` is in the extra `hidden-text`, which the default runtime image installs. Deviation: the sidecar is installed with `uv sync --locked --extra chunking --extra hidden-text`, the default runtime image's extra plus the extra of decision 16 (a); lockfile pins only.
Dry run 5 (batch 41093f01fef5): exit 2; 11 sample jobs ready; report `projected cost: premium parse 0.000000 USD, L3 0.000000 USD, embeddings 0.295349 USD, total 0.295349 USD`; R holds 0 chunks after it (`g2-queries/embed-bytes-after-dryrun`).
dry-run projection: $0.30 [unscaled $0.295349 for rank-1 (59069572 bytes), factor 1.0194 to all rank files (60217059 bytes)]
G2-1: PASS ($0.30)
Rank-1 run 1 (12:23Z, batch sha256 prefix e3ccef75a28b): after 11 sample jobs and 4 ingest jobs every job failed at the embed stage (`embed_failed`, `provider_failed`; saved `g2-queries/rank1-status`: ready 11, failed 4 embed_failed, queued 206). Cause: the `openai` SDK of the app sends through node-fetch, which does not use `NODE_USE_ENV_PROXY`, so its call reached OpenRouter without the proxy's key (401; curl through the proxy: 200). The session interrupted the run (12:31Z) and stopped the stack; `env.sh` now also sets `NODE_OPTIONS=--require=global-agent/bootstrap` (the package is in the lockfile; the session sets `GLOBAL_AGENT_HTTPS_PROXY` and `GLOBAL_AGENT_NO_PROXY`), checked with one embedding of a 4-character test word (200). No product file changed. The run continues with `--resume`.
Resume 1 (12:3xZ) did not start work: the application refused the short form `-r` in `NODE_OPTIONS` as rewritten by npx; interrupted, the long form `--require=` is used.
Publish timeout (dispatch note, fix 1031 not live): one rank-1 document (`md/it/C-02/37aa7a09f684d387.md`, an ESEF report) hit `57014` (statement timeout) in the publish step (`publish_failed`) at about 14:07Z; saved `g2-queries/publish-timeout-job`: job still `embedding`, 1940 chunks written. Recorded; that document is stopped; no database setting was changed.
Migrations 1028 to 1031 applied to the finance database by the owner desk at 14:11 to 14:12Z (relayed by the orchestrator; the 14 writers carry statement_timeout=60s); not by this session. The publish-timeout document is retried with the failed jobs after the rank-1 run.
Rank-1 resume 2 (12:35Z to 15:48Z): exit 0; backfill summary `ingest jobs 211: ready 183, failed 28` (21 `callback_transient` from the resume attempted while the application was down, 7 `embed_failed`). No new failure after the sidecar restart of 12:46Z (the logging wrapper logged none) except the two below.
Retry (deviation, owner-approved course relayed by the orchestrator 14:09Z and 14:12Z): the 28 failed jobs were retried at 15:48Z with the product function `rag_retry_ingestion_job` (service role, actor the operator account; 28 calls, all 200; no row deleted). After the retries (16:45Z, PostgREST reads because the Management API answered 502 and 504 for a while): every job of the batch `ready` except two:
- `md/zh/C-17/68c824927d067701.md`: `embed_failed`, writer refusal `rag_write_chunks` SQLSTATE `22P05` (untranslatable character in the text; the content of the file is not changed by this plan). Defect class: corpus content vs. writer, recorded.
- `md/en/C-02/c659fa14ca74bee9.md`: `callback_transient`; its `parse-external` callback answers 409 (writer refusal) on the retried version. Recorded, not retried again.
The publish-timeout document `md/it/C-02/37aa7a09f684d387.md` was published after the retry (migrations 1028 to 1031 live).
Rank-2 (16:47Z, batch 0ad912110d0e): `--budget 2.70` (3.00 less the rank-1 projection 0.295350, rounded down); projection 0.005737 USD, fits yes; exit 0, `ingest jobs 1: ready 1`.
Batch ids (sha256 prefix): rank-1 e3ccef75a28b, rank-2 0ad912110d0e.
backfill command: npm run rag:backfill (manifest source, sample dry run first, --budget)
Stack stopped 16:49Z (`stack-stop.jsonl`: running 0, env_files 0).
env files in the checkout: 0
Usage OS-05-1: registered query `embed-bytes` for R (saved request and answer, 16:49Z): chunks 42992, stored_bytes 66431414, embedding_bytes_bound 100735393, jobs_not_ready 2; second line `file_bytes` for the two files not ready: 4 x 2310469 bytes = 9241876.
ingest duration minutes: 266
Retry on newer code (orchestrator request 18:37Z, relayed; deviation from the stack commit rule for these two documents): the stack worktree was moved to main e1c31e7f (merge train 85: NUL stripping, writer guards, parse-external settle; no SQL; lockfiles unchanged) and the two failed jobs were retried with `rag_retry_ingestion_job` at 18:38Z (2 calls, 200). Both ended `ready` (18:40Z). The other 210 documents were ingested by the stack commit 036062be.
Usage OS-05-1 again (registered query `embed-bytes`, 18:41Z): chunks 42994, stored_bytes 66433561, embedding_bytes_bound 90536992, jobs_not_ready 0; the file_bytes line is no longer needed and the usage file holds the one `sql_bytes` line.
Stack stopped 18:41Z (`stack-stop.jsonl`: running 0, env_files 0).
actual OS-05-1: $1.81
embedding spend: $1.81
backfill complete

## Task 3 (checks G2, step OS-05-2, measurements, backup)

Stack for task 3: main e1c31e7f (orchestrator decision 18:40Z under standing authority, relayed; the owner may overturn it). The ingest of 210 documents ran at the stack commit 036062be, the two retried ones at e1c31e7f.

Reads (18:4xZ, saved requests and unedited answers under `PRIV/baseline/`): `tenant-documents` for R; `org-counts` for R, E and L.
manifest files: 212
files ready: 212
stored documents outside the manifest: 0
files stored twice as current: 0
version lineages: 1
version lineages with two current versions: 0
G2-3: PASS
G2-4: PASS
failures by reason kind: none (every job of both batches ended `ready`; the earlier failures are listed under task 2)
Second mode of `backfill_manifests.py` on the saved `tenant-documents` answer: 212 stored documents matched by hash; version lineages 1, with two current versions 0 (the same two numbers).
G2-6: PASS
chunks: 42994
documents stored: 212
Organisations E and L: 0 documents, 0 chunks each (their answers see the 212 documents and 42994 chunks of R as elsewhere).
Questions: 5 probe questions (en 2, zh 1, it 2) and 3 answer questions (zh, en, it), each written from one Markdown file of R; texts kept in `PRIV/baseline/g2-5-questions.jsonl` (not committed).
Preflight OS-05-2: `preflight-OS-05-2.txt` ends `ok preflight` (head f5f4e699, 18:42Z).
step OS-05-2 started by the session: 2026-12-05T18:42
probe route: local eval route, retrieval only
G2-5 probes on R: 5 of 5 ok with a source
G2-5 probes on E: 5 of 5 empty
G2-5: PASS
not on Anthropic (OS-05-2): the eval route of the product builds its answer model with the OpenRouter provider; the direct Claude path is the Phase 5 switch RAG_CLAUDE_CITATIONS, which the baseline does not set
answer check (zh): answered, sources 2, first source document 995e0493-3a32-41a3-af9d-02ca1ed034e0
answer check (en): answered, sources 1, first source document 50e408c6-fe64-4583-89ca-f358722ad138
answer check (it): answered, sources 2, first source document 738ec9f7-d0db-449b-9c6c-184efa5a7fd0
answered questions with a source: 3
Answer usage: the eval route at e1c31e7f returns `usage` only with `RAG_PROMPT_BUDGET` on, which the baseline does not set, so no answer carried token counts. The usage file holds, per answered request, the estimate's per-request upper bound (12000 input and 8192 output tokens) as `response` lines marked `"bound": true` with a note; the actual cost of the answers is at or below it. `source_in_r` of `g2-answers.jsonl` was recomputed from the saved document ids after the run (the script first read the field `id`; the answer names it `document_id`).
Usage OS-05-2: one `computed` line, basis `jsonl_bytes` over the field `query` of `g2-5-requests.jsonl` (13 requests, 935 bytes), and six `response` bound lines (above).
Stack stopped 18:43Z (`stack-stop.jsonl`: running 0, env_files 0).
actual OS-05-2: $0.05
embedding spend: $1.86
G2-2: PASS ($1.86)

### Measurements (rule G2-7, record only)

Queries saved with their unedited answers under `PRIV/baseline/g2-queries/`: `measure-languages` (current, ready documents of R by document language, rollup), `chunk-kinds`, `db-size`. Sizes are in characters and bytes: the schema stores no per-chunk token count (`token-columns`: none), so "chunk tokens" reads `not stored`.

| Language | Stored documents (current, ready) | Share of documents | Chunks | Chunk bytes | p10 / p50 / p90 / max chars | Table chunks | Chunks `und` |
|---|---|---|---|---|---|---|---|
| all | 211 | 1.00 | 42167 | 63356916 | 503 / 1517 / 2436 / 5535 | 0.1926 | 0.0000 |
| en | 68 | 0.32 | 22122 | 35514559 | 508 / 1591 / 2621 / 5535 | 0.2801 | 0.0000 |
| it | 59 | 0.28 | 19136 | 26848822 | 735 / 1514 / 1796 / 4563 | 0.1005 | 0.0000 |
| zh | 84 | 0.40 | 909 | 993535 | 250 / 402 / 468 / 619 | 0.0033 | 0.0000 |

(`measure-languages`; 211 current documents: the rank-1 version of the amended filing is superseded; 42994 chunks in all versions, 42167 current.)
languages at or below 20% of the stored documents: none
chunk tokens: not stored (sizes in characters above)
database size MB: 1007 (pg_database_size 1006769843 bytes; `db-size`; Micro disk 8 GB)
ingest duration minutes: 266 (task 2: rank-1 12:23Z to 16:45Z with interruptions, rank-2 16:47Z to 16:48Z; the two retries on e1c31e7f 18:38Z to 18:40Z not included)

### Backup (rule G2-8)

Archive `PRIV/baseline/backup-11-05.tar.gz`: corpus Markdown (`md/`), `meta/`, `work/` (plan 11-02 working and verify inputs this container holds), `manifest.csv`, `manifest-public.csv`, `licences.md`, the rank manifests and backfill outputs (`backfill/`), this plan's `PRIV/baseline/` without the archive, and `PRIV/preflight/preflight-OS-05-*.txt`.
backup sha256: d6a92313424d502ea6e4a06056994eb8179f6a09d3f2169476fcb900a3b58861
Uploaded to eval-artifacts `backup/11-05/backup-11-05.tar.gz`: 1 part, 23352826 bytes, status 200 (`upload.jsonl`). The earlier private-state archive of the stopped attempt stays at `backup/11-05/priv-11-05-20261205T114008Z.tar.gz`.
backup of the plan 11-03 inputs: not held by this container

### Close

Stack stopped (18:43Z); the stack worktree was removed.
local processes after the end: none running
baseline ingest recorded
