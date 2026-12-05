# Plan 11-05 summary: baseline ingest into organisation R (SITE-07)

Branch `exec/11-05` (main 8b4f26f3 + merge of exec/11-02 6b4a30d3). Record: `eval/reports/phase-11-live/baseline-ingest.md`; prices: `eval/reports/phase-11-live/prices-11-05.md`; operations rows with purpose prefix `11-05` in `eval/reports/phase-11-live/operations.md`. Scripts on `ops/orchestrator-briefs` under `eval-finance/` (`backfill_manifests.py`, `stack.sh`, `probe_g25.py`; latest 5491ac23).

Outcome: closed. The record ends with `baseline ingest recorded`; G2-1 to G2-6 read PASS. One stop on the way (G2-1, 11:39Z), resumed after owner decision 16 (a) (12:00Z, relayed).

## Gates run

- Task 1 verify: PASS. Task 2 verify (auto-step, dry-run projection, G2-1, env files, spend, `backfill complete`): PASS. Task 3 verify (full automated block, incl. no tracked private file and no product-path change): PASS.
- G2-1: PASS ($0.30 dry-run projection; rank-1 $0.295349 scaled by bytes ×1.0194).
- G2-2: PASS ($1.86 cap total: OS-05-1 $1.81, OS-05-2 $0.05).
- G2-3: PASS (manifest files 212, files ready 212, stored outside the manifest 0, stored twice as current 0).
- G2-4: PASS (version lineages 1, with two current versions 0; `backfill_manifests.py lineages` agrees).
- G2-5: PASS (probes on R 5/5 ok with a source; on E 5/5 `empty`; org-counts: R 212 documents / 42994 chunks, nothing elsewhere; E and L 0/0).
- G2-6: PASS (doc type `financial_report`, decision 12 (a), on every backfill line and every stored ready document).
- G2-7 (record only), per document language, current ready documents:

| | documents | chunks | chunk bytes | p10/p50/p90/max chars | table share | `und` share |
|---|---|---|---|---|---|---|
| all | 211 | 42167 | 63356916 | 503/1517/2436/5535 | 0.1926 | 0 |
| en | 68 | 22122 | 35514559 | 508/1591/2621/5535 | 0.2801 | 0 |
| it | 59 | 19136 | 26848822 | 735/1514/1796/4563 | 0.1005 | 0 |
| zh | 84 | 909 | 993535 | 250/402/468/619 | 0.0033 | 0 |

  No language at or below 20% of the stored documents. Database size 1007 MB (Micro, 8 GB disk). Ingest duration 266 minutes (with interruptions).
- G2-8: backup `backup/11-05/backup-11-05.tar.gz` in eval-artifacts, 1 part, 23352826 bytes, sha256 d6a92313424d502ea6e4a06056994eb8179f6a09d3f2169476fcb900a3b58861. Earlier private state of the stopped attempt: `backup/11-05/priv-11-05-20261205T114008Z.tar.gz` (sha256 b67301dd7ccf0b2101d211ece8358c66250dc01bc69d19f853fd5f0981bf5951).
- G2-9 answer check (record only): zh answered, 2 sources, first 995e0493-3a32-41a3-af9d-02ca1ed034e0; en answered, 1 source, first 50e408c6-fe64-4583-89ca-f358722ad138; it answered, 2 sources, first 738ec9f7-d0db-449b-9c6c-184efa5a7fd0. Answered questions with a source in R: 3.
- Spend: OS-05-1 estimate $1.63, actual (registered bound) $1.81; OS-05-2 estimate $0.11, actual $0.05 (answer part as per-request upper bound, see Deviations). Cap `baseline-ingest` total $1.86 of $3.00. No provider 402.
- `tsc` / `typecheck:new`: not applicable (no TypeScript touched).

## Not run

- Backup of the plan 11-03 inputs: not held by this container (plan 11-03 runs in its own container).
- Chunk token counts: the schema stores none per chunk; sizes are recorded in characters and bytes.
- The corpus originals (`src/`) were not restored: this plan ingests the Markdown files only, so the ESEF parts were not joined.

## Scratch packages

- Stack worktree (removed at the end): `npm ci --ignore-scripts` with `ONNXRUNTIME_NODE_INSTALL_CUDA=skip`; sidecar `uv sync --locked --extra chunking --extra hidden-text`; `eval/` `uv sync --locked`. Lockfile pins only; nothing added to the repository.

## Deviations

1. Sidecar extras: the plan installs the sidecar without extras ("the default sidecar is enough"). The dry run's sample jobs use `tiered` routing, which imports `docling_core` (extras `chunking`/`docling`) and `pypdfium2` (extra `hidden-text`, which the default runtime image installs). Stop G2-1 at 11:39Z; after decision 16 (a) the sidecar ran with `--extra chunking --extra hidden-text`. The default runtime image (`rag-sidecar/Dockerfile`, `--extra hidden-text` only) cannot run a backfill sample dry run; a trunk fix (fix/sidecar-dryrun-docling-core) makes it fail with `no_parser_available`.
2. `env.sh` additions beyond the plan: `OPENAI_API_KEY` set to the proxy placeholder by command (`src/lib/env.ts` requires it in development), and `NODE_OPTIONS=--require=global-agent/bootstrap` (the `openai` SDK sends through node-fetch, which ignores `NODE_USE_ENV_PROXY`; its calls reached OpenRouter without the proxy key and got 401). Both are commands or placeholders, no key value.
3. Failed jobs retried with the product function `rag_retry_ingestion_job` (28 at 15:48Z, 2 at 18:38Z; service role, actor the operator account; no row deleted). Causes of the failures: the proxy bypass (embed_failed, 4), a resume started while the application was down (callback_transient), the publish statement timeout 57014 on one ESEF report (fixed by migrations 1028 to 1031, applied by the owner desk at 14:11 to 14:12Z), a NUL character (`22P05` in `rag_write_chunks`) and a parse-external 409.
4. Two documents ingested by main e1c31e7f instead of the stack commit 036062be (orchestrator request, merge train 85: NUL stripping, writer guards, parse-external settle): `md/zh/C-17/68c824927d067701.md` and `md/en/C-02/c659fa14ca74bee9.md`. The other 210 were ingested at 036062be. Task 3 (probes, answer check) ran on e1c31e7f by orchestrator decision under standing authority; the owner may overturn it.
5. Answer usage: the eval route returns `usage` only with `RAG_PROMPT_BUDGET` on, which the baseline does not set. The usage file carries the estimate's per-request upper bound (12000 input, 8192 output tokens) for each of the three answered requests as `response` lines marked `"bound": true` with a note; the true cost is at or below it.
6. Local diagnosis only: the sidecar ran twice under a wrapper that logged exception types (`PRIV/baseline/diag/`); no product file changed.
7. The schema of the finance database changed during the plan: migrations 1028 to 1031 (owner desk, not this session).

## Open owner items

- Confirm or overturn: task 3 on e1c31e7f; the two documents ingested at e1c31e7f; the `hidden-text` extra beyond the `chunking` extra named in decision 16 (a).
- Answer-model cost of OS-05-2 is a bound, not a provider count (Deviation 5).
- Backup of the plan 11-03 inputs is held by plan 11-03's container, not here.
- The rank-1 dry-run batches (5, cancelled) remain in the ingestion ledger by rule (no row deleted).
