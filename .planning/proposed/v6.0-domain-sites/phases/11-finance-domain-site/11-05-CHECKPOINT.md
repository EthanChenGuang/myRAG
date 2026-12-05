# Plan 11-05 checkpoint: stopped at G2-1, waiting for owner decision 16 (2026-12-05T11:41Z)

Branch `exec/11-05`. Record: `eval/reports/phase-11-live/baseline-ingest.md`. Spend so far: $0.00 (nothing embedded; `embed-bytes` for R: 0 chunks).

## What happened

Task 1 closed (`stack ready`, task 1 verify passes). In task 2 the backfill's sample dry run ran twice on organisation R and gave no projection: its 3 sample jobs failed `worker_error`. The cause is `ModuleNotFoundError: docling_core`. The sidecar worker sends the dry run's sample jobs through `tiered` routing (`rag_sidecar/ingest/process_job.py` → `ingest/tiered.py`), which imports `docling_core`. That package is only in the sidecar extras `chunking` and `docling`. The plan installs the sidecar with `uv sync --locked` (no extra), and the default runtime image in `rag-sidecar/Dockerfile` installs only `--extra hidden-text`. The plan's premise "the default sidecar without Docling is enough" therefore does not hold for the sample dry run. Per the plan this is `G2-1: FAIL` and `plan 11-05 stopped: G2-1 FAIL`. No product file was changed. The local stack is stopped (`local processes after the end: none running`).

## Owner steps (decision 16 for plan 11-05)

Answer in the orchestrator session with one of:

- **(a) resume**, with the fix you approve. Recommended: the continuation run installs the sidecar with `uv sync --locked --extra chunking`. That extra is in the repository's own lockfile and pins `docling-core[chunking-openai]==2.107.1`, `huggingface_hub`, `tiktoken`, with no torch and no Docling models. The run records the change as a deviation of the install line, then repeats task 2 from its first step (new preflight, dry run, backfill under `--budget 3`). Alternative: `--extra docling` (the image the Docling target ships, with torch; large install). The fix may also go to trunk as a separate change: the default runtime image cannot run a backfill sample dry run.
- **(b) end the plan**: `finance scorecard: not built (plan 11-05 stopped: G2-1 FAIL; owner decision 16)`, followed by the `after outcome:` question.

No session answers decision 16 on its own. Relayed words are recorded as relayed.

## Resume notes

- Private state: eval-artifacts `backup/11-05/priv-11-05-20261205T114008Z.tar.gz` (env.sh, stack.sh, rank manifests, preflight, calls log, saved queries). Corpus: `finance-corpus/2026-12-05/` (carry archive only is needed).
- The two cancelled dry-run batches remain in the ledger (sha256 prefixes in the record). Delete no rows.
- Re-push the corrected `env.sh` (it sets `OPENAI_API_KEY` to the proxy placeholder; `src/lib/env.ts` requires it in development).

## Resolved (2026-12-05)

Decision 16 (11-05): (a), 12:00Z (owner, orchestrator session, relayed). The plan resumed and closed with `baseline ingest recorded`; see `11-05-SUMMARY.md`.
