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

earlier attempt (2026-12-04T18:5x): ready: 656 of 699 manifest files (93.8%), below the 99% of G2-3; the 22 later versions (ranks 2 and 3) wait on rank 1.

Stack stopped at 2026-12-04T19:0xZ: processes running: 0
env files in the checkout: 0

decision 46 (10-05): (a) 2026-12-05T08:10 (the owner's answer recorded in `10-05-CHECKPOINT.md`; trunk repair applied live at the owner desk, branch `ops/legal-desk-1028`, `.planning/debug/legal-ingest-advance-500/owner-desk-2026-12-05.md`)
plan 10-05 resumed after: product defect (owner decision 46 (a))

## Task 2 again (continuation run, 2026-12-05)

Branch `exec/10-05-resume` from `main` @ `20cafc39` (train 77, the trunk fixes 1028, 1029 and 1030) with `exec/10-05` @ `b13d25e4` merged. On the legal database the owner desk applied 1028, 1029 and 1030 at 08:10Z to 08:11Z and re-queued the 21 failed jobs with `rag_retry_ingestion_job` at 08:11Z to 08:12Z (logged in the desk record; not repeated here).

Read-back 2026-12-05T08:1xZ (read-only): batch sha256 prefix `0c0c1fb8` holds 677 ingest jobs, 656 `ready` and 21 `queued` (20 at stage `images`, 1 at stage `chunk`), none dead-lettered, retries 0; 20 sample jobs `ready`; no other non-ready job in the project. The batch row reads `completed` (budget $3, concurrency 1): `--resume` of a `completed` batch only prints its end report (`runBackfill`), so the 21 jobs are drained by the sidecar worker (`rag_batch_has_room` lets a non-running batch claim up to its concurrency), and the resume command then reports the end state.

Scratch rebuilt (the earlier container is gone): the corpus archive `legal-corpus/2026-12-04/legal-corpus-md-meta-2026-12-04.tar.gz` was read from the private bucket `eval-artifacts` of the legal project, archive sha256 equal to its `.sha256` file, every file equal to `SHA256SUMS` and `SHA256SUMS-contents.txt`. Manifests written again from `manifest.csv` with the same rule: `rank-1.jsonl` 677 rows (37,133,092 bytes, equal to the batch inventory), `rank-2-probe.jsonl` 1 row (first rank-2 row in manifest order), `rank-2.jsonl` 10 rows, `rank-3.jsonl` 11 rows; every Markdown hash equals `sha256_md`. `env.sh`, `stack.sh` and the proxy preload written again with the switch table above (same values); the preload is a new file, sha256 `d32bf9a6d5bfd2ae774f02ef710b6fdfae9a1687859caa29cd17fb7ae9209b40`.

corpus bytes (continuation): 53314736
remaining bytes: 24362679 (21 re-queued rank-1 files 8,181,035; ranks 2 and 3, 22 files, 16,181,644)
remaining projection (tool rate): $0.12 (the rank-1 dry run's own figure $0.185673 for 37,133,092 bytes, scaled by bytes; no new paid dry run: `--resume` takes no `--dry-run`, and a dry run of the rank-2 manifests would ingest sample files ahead of the version-route probe)
remaining upper bound (rule V-11): $0.56 (1.15 x 24,362,679 bytes at $0.00000002 per token); all ranks $1.23, the committed estimate of OS-05-1

owner started OS-05-1: 2026-12-05T09:55 (resume; the owner typed 「10-05 开始续跑」 in the executor session)

Resume run 2026-12-05T09:55Z to 10:21Z (stack started 09:55Z, `env files in the checkout: 0`; preflight OS-05-1 `ok preflight` at head `9d1dbf5c`). `npm run rag:backfill -- --tenant <R> --resume <batch> --source manifest:$B/rank-1.jsonl --root $M` printed the end report of the `completed` batch (ready 656, chunking 1, queued 20); the sidecar worker then drained the 21 jobs at concurrency 1.

Rank 1 after the resume: 677 ingest jobs, 671 `ready`, 6 `failed`; 0 left queued. Of the 21 re-queued jobs, 15 ended `ready` and 6 `failed`:

| Reason kind | Count | Detail (ids and numbers only) |
|---|---|---|
| `publish_failed` | 4 | `rag_publish_document_version` SQLSTATE 57014 (statement timeout) at stage `write`; documents of 2,376 to 3,247 chunks (file sizes 24,193 to 2,553,489 bytes); `rag_set_document_effective_dates` and `rag_mark_document_failed` also hit 57014 |
| `embed_failed` | 1 | embed stage error at stage `images` (46,702 bytes, no chunk written) |
| `callback_transient` | 1 | `advance` from `enrich` aborted after 118 s (`ResponseAborted`), the retry refused 409; dead letter after 4 attempts (480,234 bytes) |

Cause of the 4 `publish_failed`: the service role has no `statement_timeout` of its own and inherits the 8 s of the `authenticator` role (`pg_roles`: `authenticator` `statement_timeout=8s`), so the publish RPC of a large version runs out of time. The largest `ready` document has 1,744 chunks; every document at 2,376 chunks or more failed. The fixes 1028 to 1030 work (the jobs resumed and 15 published), so this is a second, different defect. Not patched here (plan rule).

earlier attempt (2026-12-05T10:2x): ready: 671 of 699 manifest files (96.0%), below the 99% of G2-3 with rank 1 done
earlier attempt (2026-12-05T10:2x): G2-3: FAIL (671 of 699 ready; publish statement timeout on large versions)

Ranks 2 and 3 not started: 5 of their 22 files are over 1 MB (largest 2,282,124 bytes) and are later versions of acts whose rank-1 version is among the timed-out ones, so the same timeout is expected; starting them would add spend and failed versions on top of failed lineages.

Spend of the resume: embeddings of the 21 files only (8,181,035 bytes; upper bound $0.19 by rule V-11); the batch ledger still reads `actual 0.000000 USD`. Usage lines and `actual OS-05-1` are written when the step ends (`embed-bytes` read query), as in the first attempt.

Stack stopped 2026-12-05T10:2xZ: processes running: 0 (the sidecar's pid file held its parent shell; the sidecar was ended by its own pid)
env files in the checkout: 0

earlier attempt (2026-12-05T10:2x): plan 10-05 stopped: G2-3 FAIL (publish statement timeout, product defect)
decision 46 (10-05): (a) 2026-12-05T11:03 (second stop; typed by the owner in the orchestrator session, relayed by the orchestrator; a choice of route, not a start)
plan 10-05 resumed after: G2-3 FAIL (publish statement timeout) (owner decision 46 (a))

## Task 2, second resume (after 1031)

Migration 1031 live on the legal database since 2026-12-05T12:51:15Z (owner desk, `ops/desk-1031-legal`); read-back by this session: 14 functions with `statement_timeout=60s`, among them `rag_publish_document_version`, `rag_set_document_effective_dates` and `rag_mark_document_failed`.
owner started OS-05-1: 2026-12-05T12:52 (second resume; the owner typed 「10-05 开始续跑」 in the executor session after 1031 was live)

Stack started 2026-12-05T12:53Z (preflight OS-05-1 `ok preflight` at head `c66755cd`, `env files in the checkout: 0`). Re-queue 12:54:03Z to 12:54:08Z: `rag_retry_ingestion_job` on the 6 failed jobs (operator admin actor), all `queued`, retries 0 (`operations.md`).

Results of the 6 after 1031:

| Job | Lineage | Outcome |
|---|---|---|
| `b92e5d86`, `1d425239`, `0e805404` | B-tier and A02 rank 1 (2,376 to 3,247 chunks) | `ready`; publish took 44 to 55 s, inside the new 60 s function timeout |
| `87c04256` | B117 rank 1 (2,866 chunks; no later version) | document `ready` and current, job `failed` `callback_transient` (dead letter): the publish committed after the sidecar's 55 s callback read timeout had aborted the request (`ResponseAborted`); its retries were refused 409 because the version was no longer processing. Job and document state differ; counted as ready by the document row. |
| `96f41d1b` | B161 rank 1 (46,702 bytes; no later version) | `embed_failed` again (`embedding target failed`, `provider_failed`, no status code in the log); re-queued once more at 13:05:43Z, not reached before the stop |
| `7379ebcf` | A09 rank 1 (480,234 bytes; ranks 2 and 3 exist) | the earlier abort was the same 55 s read timeout (an `advance` slice runs about 2 min); with `RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS=300` (see below) re-queued at 13:05:42Z: the slices now complete, but the embed target is 33,488 chunks for this file and each 2-minute slice writes about 30 (174 written by 13:25Z), so it cannot finish in this run and it holds the worker (concurrency 1) |

Deviation (switch, recorded): `env.sh` now also exports `RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS=300`, the sidecar's documented override of its 55 s callback read timeout for an app whose routes may run longer (the local `next dev` has no 60 s route limit). It changes no ingestion setting. `env.sh sha256` after the change: `d23f70445052cae05d0418666b4e4de5d8f77fdbbb0e49361b42e0d94fa7d0dd` (private copy updated).

Stack stopped 2026-12-05T13:2xZ to stop the A09 job (no row deleted, no job cancelled): processes running: 0, env files in the checkout: 0.

Interim (rank 1 only): 675 of 699 current documents `ready` (96.6%); jobs 674 `ready`, 2 `queued` (A09, B161), 1 `failed` (B117, document ready). Ranks 2 and 3 not started.

owner decision (A09, 2026-12-05T13:5x, asked in the executor session): exclude A09, go on with the rest. A09's rank-1 job (`7379ebcf`) was claimed and failed with the application's own functions (`rag_claim_ingestion_job`, then `rag_fail_ingestion_job`, error class `operator_excluded`, not retryable) at 13:56:54Z; no row deleted, its 174 written chunks stay with the failed version. Its rank-2 and rank-3 rows were taken out of `rank-2.jsonl` (now 9 rows) and `rank-3.jsonl` (now 10 rows); the full files are kept as `rank-2.full.jsonl` and `rank-3.full.jsonl` (private). Deviation from the manifest rule, recorded: 3 manifest files of A09 are not ingested and count as not ready under G2-3. The chunk explosion (33,488 chunks from 480,234 bytes) is a product defect for the trunk.

B161 rank 1 (`96f41d1b`) ran again at 13:58Z after the A09 exclusion: `embed_failed` a third time (`provider_failed`; the OpenRouter key read at 13:59Z showed credit left, so not a 402). Left failed.

Rank-2 probe. Two probe batches (sha256 prefixes `406e00c4`, `d85a3392`) were refused by the backfill's own gate and closed (cancelled) with nothing ingested: their one sample job failed with `worker_error`. A scratch wrapper around the sidecar (`sidecar_trace.py`, scratch only, it logs the traceback of worker exceptions and changes nothing else) showed `ModuleNotFoundError: docling_core`: the rebuilt sidecar environment had only the base dependencies, while the dry-run route imports `docling_core`. Environment fix, recorded: `uv sync --frozen --extra chunking --extra hidden-text` in `rag-sidecar` (locked versions; no product file changed). The third probe batch (`33f0903f`): sample ready, 1 ingest job ready.
version route: PASS (the probed lineage has versions 1 and 2, version 2 current, version 1 superseded and ready, one lineage; not skipped as a duplicate)

Rank 2 (batch `48117cd6`, 9 rows without A09, projection $0.028521, budget $1.60): 9 `ready`.
Rank 3 (batch `bcccdfc3`, 10 rows without A09, projection $0.040704, budget $1.50): 9 `ready`, 1 `failed`: A02 version 3, `publish_failed`, `rag_publish_document_version` SQLSTATE 57014 again: the publish of a third version also supersedes the two before it (A02, about 3,000 chunks each) and does not finish within the 60 s of 1031. A02's current version stays version 2. A product defect for the trunk; not patched here.
Deviation (scratch, recorded): `env.sh` retries the Management API reads of the project URL and the tenant keys up to 6 times (intermittent HTTP 502 at 14:1xZ); the target check and its refusal are unchanged. `env.sh sha256` now `37cdfec092f940066553b2bc1eb047af018644d4f15ebfcbbf58d7633efab3da`.
The console capture of the rank-3 start was lost to the slice timeout; its report is on the batch row. `dry-run.txt` and `rank-1.txt` of 2026-12-04 were lost with the earlier container and were rebuilt from the batch row's stored dry-run report and the resume's end report (private).

Read-back 2026-12-05T15:4xZ (organisation R): 694 document versions `ready` (675 current, 19 superseded), 3 `failed` (A09 version 1, B161 version 1, A02 version 3), 677 lineages, 675 with a current version; A09 versions 2 and 3 not ingested (owner's exclusion).
earlier attempt (2026-12-05T15:4x): ready: 694 of 699 manifest files (99.3%)
earlier attempt (2026-12-05T15:4x): G2-3: PASS (694 of 699 ready; not ready: A09 x3 excluded by the owner, B161 `embed_failed`, A02 version 3 `publish_failed`)
Failures by reason kind: `operator_excluded` 1 job (plus 2 files not submitted), `embed_failed` 1, `publish_failed` 1. B117's job reads `failed` (`callback_transient`) while its document is `ready` and current (publish committed after the callback timeout); counted ready.

Usage (rule V-11): registered query `embed-bytes` saved as `embed-bytes.request.json` and its unedited answer `embed-bytes.response.json` (sha256 `92053dad0583d0d176edae610aa9821e11799c8ad82a0c80c2eca240ef1688a8`): 61,634 chunks, `embedding_bytes_bound` 96,575,524, `jobs_not_ready` 4. `usage.jsonl`: `sql_bytes` 96,575,524 tokens and `file_bytes` 18,692,840 tokens (4 x 4,673,210 bytes of the 4 files whose jobs did not end ready).
earlier attempt (2026-12-05T15:4x): actual OS-05-1: $2.31
(Upper bound of rule V-11 at $0.00000002 per token, not the billed amount; under the $3.00 cap. The OpenRouter key's own usage counter read 2.23 at 13:59Z for everything on that key.)
Duration: 2026-12-04T13:24Z to 2026-12-05T15:43Z with stops; worker time 12-04 13:29Z to 18:52Z, 12-05 09:56Z to 10:21Z, 12:54Z to 13:25Z, 13:58Z to 15:42Z.
Concurrency: the owner asked for more parallelism during rank 3 (15:0xZ); the batch concurrency is fixed when a batch is created (`--resume` refuses a change, no application function changes it), so rank 3 stayed at 1. Later ingests start their batches with `--concurrency 4` (owner rule of 2026-12-01).

Stack stopped 2026-12-05T15:43Z: processes running: 0
env files in the checkout: 0

earlier attempt (2026-12-05T15:4x): backfill complete

## Task 3: checks G2, measurements, backup (2026-12-05)

Read queries written by the session (not registered queries; rule V-12 as carried; run again at 2026-12-05T17:3xZ after A09, the numbers below are that run): each query text and its unedited answer are saved as a pair under `eval/golden/private/legal/baseline/g2-queries/` (private): `q1-docs-by-status`, `q2-jobs-not-ready`, `q3-doc-hashes`, `q4-tenant-keys`, `q5-lineages`, `q6-db-size`, `q7-article-headings`, `q8-chunk-text-p000` to `p019`. The numbers below are computed from those answers and the private manifest and side files by `g2calc.py` (scratch).

| Rule | Reading | Source | Verdict |
|---|---|---|---|
| G2-1 sample first | dry-run projection $0.27 (2026-12-04), at most $3.00 | task 2 | PASS |
| G2-2 spend | OS-05-1 bound: registered reading $1.67 (21:1xZ), earlier readings $1.83 and $2.28 (the highest, $2.28, is the safer bound); OS-05-2 not yet run | `usage.jsonl` | PASS so far (OS-05-2 adds about $0.13) |
| G2-3 completeness | 699 of 699 manifest files `ready` (100%, after the A02 version 3 retry at 21:12Z); no failure left | q1, q2 (17:3xZ run) and the 21:13Z count | PASS |
| G2-4 identity | 699 of 699 stored versions: `file_sha256` equals the manifest `sha256_md` of the same `source_key` and rank; 0 differ | q3 | PASS |
| G2-5 rows | `documents` 699, `document_chunks` 62,761 and `ingestion_jobs` 748 rows of the project carry one tenant key, sha256 `7ff7555a…6228` (organisation R) | q4 | PASS (rows); probes wait for OS-05-2 |
| G2-6 record only | see below | q7, q8 | recorded |

Versions per lineage against ranks ingested for the `source_key`: 677 of 677 equal. Current versions per lineage: one for 676 lineages, none for B161 (its only version failed); A02 keeps version 2 current (version 3 failed).

Documents 699 (697 `ready`, 2 `failed`), lineages 677, chunks 62,761 stored (59,477 of `ready` versions).
Chunk tokens (`cl100k_base`, the tokenizer of `text-embedding-3-small`, over the 59,477 chunks of `ready` versions): min 1, p10 12, p25 44, median 163, p75 465, p90 653, p99 733, max 754, mean 256.0, total 15,228,130.
Share of chunks above 700 tokens: 4.07%
Article headings (G2-6): for 315 current documents whose side file lists articles, the count of distinct article numbers among the chunks' section headings equals the side file's count for 273: 86.7%.
Database size: 1.29 GB (`pg_database_size`, 1,294,972,595 bytes; q6)

Backup (private bucket `eval-artifacts` of the legal project): `legal-corpus/2026-12-04/legal-corpus-md-meta-2026-12-04.tar.gz` (present, sha256 `b47b9b046764ab754c7d62a2d2ff691513e6e62d5b56e346318e8d16f795523e`, with `.sha256` and `SHA256SUMS-contents.txt`), and `legal-corpus/2026-12-04/manifest.csv` uploaded 2026-12-05T15:5xZ (full manifest with `split`, sha256 `b6a07e21b1a569115da3dacf3c956eeb780efb911f733a769091f8c8b259ab44`, read back equal).

owner decision (A09 and B117, 2026-12-05T17:14, typed in the executor session): 「打开 RAG_SECTION_PATH_FIT，补跑 A09，收尾 B117」.

## Task 2, A09 and B117 after the chunk-explosion fix

Trunk fix in `main` `80fec8dc` (train 82, debug record `.planning/debug/legal-chunk-explosion.md`): `legal_clauses` clause paths go through `fitSectionPath` under `RAG_SECTION_PATH_FIT=true`; a retried slice refused with `document_not_processing` closes the job from its version's status; the sidecar's callback read timeout default is 110 s. The stack runs from a separate worktree of `main` at `cbe81ee7` (contains `80fec8dc`; lockfiles equal to this branch's), so this branch takes no further merge; the record, manifests and scratch stay on this branch's checkout.
Switch change (ingestion-side, owner decision): `env.sh` exports `RAG_SECTION_PATH_FIT=true` (default `false`; mechanism `rechunk`): documents ingested from now on carry another `ingest_fingerprint` than the 694 before. `RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS=300` removed (110 s default). `env.sh sha256` now `c0ebaf3b5185b1116d48684da6af234359b7bc51721e4e8281155555dfed4f4c`.
A09 manifests: `rank-2-a09.jsonl` and `rank-3-a09.jsonl` (1 row each, from the full rank files).
step OS-05-1 A09 resume started by the session: 2026-12-05T17:14

## Task 2 close (A09 and B117, 2026-12-05T17:15Z to 17:24Z)

Stack from the `main` worktree with `RAG_SECTION_PATH_FIT=true` (preflight OS-05-1 `ok preflight` at head `a65c6564`). `rag_retry_ingestion_job` on B117 (`87c04256`) and A09 rank 1 (`7379ebcf`) at 17:15:26Z and 17:15:28Z (operator admin actor).
- A09 rank 1: `ready` at 17:17Z; the embed plan was rebuilt (33,488 to 548 chunks), 548 chunks stored. A09 rank 2 (batch prefix `6bc62d99`, concurrency 4) and rank 3 (batch prefix `42a1a699`, concurrency 4): 1 `ready` each (372 and 381 chunks). The three A09 versions carry ingest fingerprint prefix `56d8c313`, the others the earlier one (the owner's switch).
- B117: the job failed again (`callback_transient`, dead letter): the retried job calls `parse-external` first, which still answers 409 for a version that is no longer processing; the fix of `80fec8dc` covers `advance` only. The document stays `ready` and current. A residual defect for the trunk; not retried again.

earlier attempt (2026-12-05T17:3x): ready: 697 of 699 manifest files (99.6%)
earlier attempt (2026-12-05T17:3x): G2-3: PASS (697 of 699 ready; not ready: B161 `embed_failed`, A02 version 3 `publish_failed`)
Usage, run again (rule V-11): `embed-bytes` answer sha256 `a8a3b13de6cb5dcf589bb9c2bc4e0df135e2429d70b09fe20467fcc76cbc118c`: 62,761 chunks, bound 97,357,139, `jobs_not_ready` 3 (B117's job, B161, A02 version 3); `file_bytes` 4 x 4,192,976.
earlier attempt (2026-12-05T17:3x): actual OS-05-1: $2.28
Stack stopped 2026-12-05T17:24Z: processes running: 0
env files in the checkout: 0

earlier attempt (2026-12-05T17:3x): backfill complete


## B117 close-out on main e1c31e7f

Train 85 (`main` `e1c31e7f`, no SQL) makes `parse-external` settle a retried job from its published version. Stack worktree moved to `e1c31e7f` (lockfiles equal), `RAG_SECTION_PATH_FIT=true` kept. Covered by the owner's 「收尾 B117」.
step OS-05-1 B117 close-out started by the session: 2026-12-05T18:37
Retry 2026-12-05T18:38:38Z (`rag_retry_ingestion_job`, operator admin actor): B117's job closed `ready` at 18:38:59Z from its published version; the document is unchanged (`ready`, current); no chunk written. Jobs not ready now: B161 (`embed_failed`) and A02 version 3 (`publish_failed`, waits for migrations 1032 and 1033 on the legal database). B161 not retried: waits for the owner's word.
earlier attempt (2026-12-05T18:39): ready: 697 of 699 manifest files (99.6%), unchanged (B117's document was already counted)
Stack stopped 2026-12-05T18:39Z: processes running: 0


owner decision (B161, 2026-12-05T19:02, typed in the executor session): 「补跑 B161」.
step OS-05-1 B161 retry started by the session: 2026-12-05T19:02
B161 (`96f41d1b`): retried 19:03:07Z (operator admin actor) on `main` `e1c31e7f` with `RAG_SECTION_PATH_FIT=true`: `ready` at 19:03:49Z, 36 chunks. Its earlier `embed_failed` came with the unfitted section path (no status code was logged); with the fit it embeds.

earlier attempt (2026-12-05T19:0x): ready: 698 of 699 manifest files (99.9%)
earlier attempt (2026-12-05T19:0x): G2-3: PASS (698 of 699 ready; not ready: A02 version 3 `publish_failed`, waits for migrations 1032 and 1033 on the legal database)
Usage, run again (rule V-11): `embed-bytes` answer sha256 `3eead295f9201155d8a205a7707e7e48bf74e2ed037526f9a32a563401b363e1`: 62,797 chunks, bound 85,284,906, `jobs_not_ready` 1; `file_bytes` 4 x 1,592,785 (A02 version 3).
earlier attempt (2026-12-05T19:0x): actual OS-05-1: $1.83
(The registered query multiplies each document's bytes by 1 plus its job's retry counter, and `rag_retry_ingestion_job` resets that counter to 0, so this reading is lower than the 17:3xZ reading of $2.28 although more was embedded since. The higher reading, $2.28, is the safer upper bound of the step; both are under the $3.00 cap.)
Stack stopped 2026-12-05T19:04Z: processes running: 0
env files in the checkout: 0

earlier attempt (2026-12-05T19:0x): backfill complete


## A02 version 3 after 1032 and 1033

Migrations 1032 and 1033 applied on the legal database by the owner desk (1033 at 19:17Z, relayed); read-back by this session: no index on `document_chunks` names `is_current` or `status`, writer functions keep `statement_timeout=60s`.
owner decision (A02 version 3, 2026-12-05T21:10, asked in the executor session): retry job `28775901` now.
step OS-05-1 A02 version 3 retry started by the session: 2026-12-05T21:10
Retry 2026-12-05T21:11:48Z (`rag_retry_ingestion_job`, operator admin actor) on `main` `e1c31e7f`, `RAG_SECTION_PATH_FIT=true`: A02 version 3 published at 21:12Z (about 40 s from queue to `ready`); the lineage now reads version 1 and 2 `ready` superseded, version 3 `ready` current.

ready: 699 of 699 manifest files (100%)
G2-3: PASS (699 of 699 ready; no failure left; 677 lineages, one current version each)
Usage, run again (rule V-11): `embed-bytes` answer sha256 `7e91d20deabec836e273b921b6375d986bbf8fdc19b55abb08baadb3771e938c`: 62,797 chunks, bound 83,407,047, `jobs_not_ready` 0 (no `file_bytes` line).
actual OS-05-1: $1.67
(Lower than the earlier readings for the reason stated at the 19:0xZ reading: the query multiplies by retry counters that each retry resets. The highest reading, $2.28, stays the safer upper bound; all under the $3.00 cap.)
Stack stopped 2026-12-05T21:13Z: processes running: 0
env files in the checkout: 0

backfill complete


## OS-05-2 isolation probes (owner-started)

The owner typed 「OS-05-2 我来跑」 in the executor session before the run, and ran the step on the owner's own machine (WSL Ubuntu) with `10-05-OS-05-2-RUNBOOK.md`: preflight `ok preflight` at head `902688d7`, then app start, `probe_g25.py`, app stop.
owner started OS-05-2: 2026-12-05T21:27
Window: 2026-12-05T21:27:14Z (start of the app) to 2026-12-05T21:28:23Z (end of the stop: processes running: 0, env files in the checkout: 0).
Probe file (relayed, saved as `eval/golden/private/legal/baseline/g2-5-probes.jsonl`): R 5 of 5 `answered`, E 5 of 5 `information_not_available` with 0 sources. Members (`g2-5-members.log`): one member each in R and E, both resolved to their own organisation (hash check ok), both membership rows and both auth users removed at 21:28:21Z; read-back by this session: 0 probe users and 0 orphan membership rows.
Deviation (owner decision, executor session): the probe file's `sources` column reads 0 for R because `probe_g25.py` counted sources only from the stream's `documentSources` metadata, which the chat route writes only for Claude Sonnet 4 models (`src/app/api/chat/route.ts`, the `isClaudeSonnet4` condition); the answer model here was `openai/gpt-4.1-mini`. A defect of the probe script, not of retrieval. The source counts are taken from the local app's `[Document Search] Retrieval finished` lines, relayed by the owner's session and saved as `g2-5-app-log-counts.txt`: R1 to R5 status `ok` with 1, 6, 3, 2 and 7 documents; E1 to E5 status `empty` with 0 documents.
G2-5 probes on R: 5 of 5 answered with sources (sources from the app log: 1, 6, 3, 2, 7)
G2-5 probes on E: 5 of 5 information not available
G2-5: PASS (rows: one tenant key; probes: R answered with sources, E strict refusal with no source, no `kb_unavailable`; source counts from the app log, deviation recorded)

Provider report (owner, relayed as a screenshot of the OpenRouter keys list, saved as `eval/golden/private/legal/corpus/backfill/provider-usage/openrouter-key-d63-2026-12-05.webp`, sha256 `989537c8364eb36d561fffec8dd5670e3d1d3a751cb7b26ddba6701f5555f659`): key label `rag-legal-new-20261205 (d63)`, last used "9 minutes ago" when the owner read it, usage $0.013 (columns $0.013 / $0.000 / $0.013). The key was made on 2026-12-05 for the local step and the owner's other work used other keys, so its whole usage is read as the step's.
actual OS-05-2: $0.013 (provider report, the key's total; estimate was $0.13)
Deviation (recorded): the report is a key total in USD, not quantities per model and unit, so `usage.jsonl` carries no `provider_report` line for OS-05-2 (a usage line needs a quantity in a unit that has a price line, rule V-11); the amount stands here with the report file and its hash.
embedding spend: $2.29 (OS-05-1 upper bound $2.28, the highest of its registered readings, plus OS-05-2 $0.013)
G2-2: PASS ($2.29 against the $3.00 cap)
G2-1: PASS (dry-run projection $0.27, at most $3.00)
G2-4: PASS (699 of 699 stored hashes equal the manifest `sha256_md`)
G2-6: recorded (chunk tokens median 163, 4.07% above 700, article headings 86.7%)

Verify of task 3, read honestly: the checks that need the probe file's `sources` above 0 for R (`isolation`) and a `provider_report` line per model for OS-05-2 (`spend --need OS-05-2:provider_report`, `owner-started`) do not pass on the saved files, for the two deviations above, both decided or accepted by the owner; `owner-started` also finds no `preflight-OS-05-2.txt` here, because the owner's preflight (`ok preflight` at head `902688d7`, relayed) was saved on the owner's machine. Every other G2 reading passes.

baseline ingest recorded
