# 10-05 checkpoint: stopped (product defect), waiting for owner decision 46

plan 10-05 stopped: product defect
waiting for the owner: decision 46 for plan 10-05

Branch `exec/10-05` (from main `989a134`, with `exec/10-04` merged). Record: `eval/reports/phase-10-live/baseline-ingest.md` (section "Task 2"), database writes in `eval/reports/phase-10-live/operations.md`.

## What happened

- Task 1 done: environment, manifests (699 files, 677 lineages, 53,314,736 bytes), price file, stack ready.
- Task 2 (OS-05-1, ingest into organisation R, multi-tenant legal project `qxtrsysycjypvnamozzt`): dry run projected $0.27 for all ranks (G2-1 PASS). Rank 1 batch (677 jobs) ended with 656 `ready` and 21 `failed`. Ranks 2 and 3 were not started. Ready share 656/699 = 93.8%, below the 99% of G2-3.
- The 21 failures are deterministic: the `advance` callback from stage `images` into embed and write answers HTTP 500 `IngestWriterError` on all 4 attempts of each job. One application retry (`rag_retry_ingestion_job`, no row deleted) failed again for all 21: the re-run is refused with HTTP 409 at `parse-external` because the document row stays `failed`.
- Spend so far: embeddings through OpenRouter for the 656 ready documents and the partial ones; the batch ledger reads `actual 0.000000 USD` (the OpenRouter embedding route reports no cost to the ledger). The usage read (`phase10_checks.py sql --name embed-bytes`) is done when the ingest completes; the plan estimate is $1.23 at most for all ranks.
- Stack stopped, no process running, no env file in the checkout.

## Two product defects (not patched here, plan rule)

1. The writer error at the `images` to embed/write advance. Its RPC name and SQLSTATE are not logged: `src/lib/rag/ingest/callbacks/common.ts` logs it through the generic branch (line 46, error name only) although the error is named `IngestWriterError`; the branch at line 35 that logs `rpc` and `code` is not taken (an `instanceof` that fails under `next dev`, by the look of it). A repair starts by logging `rpc` and `code` for an error named `IngestWriterError`, then reproducing on one of the 21 jobs (list: `eval/golden/private/legal/baseline/rank-1-failed-jobs.json`, private).
2. A retried ingest job whose document version is `failed` can never resume: `rag_retry_ingestion_job` re-queues the job, but `parse-external` (and `advance`, `document_not_processing`, `src/lib/rag/ingest/callbacks/advance.ts` line 558) refuse it with 409. Either the retry function puts the document version back into processing, or the ingest restarts the version.

## Owner decision 46 (answered by the owner in person)

- (a) Repair on trunk, then this task runs again. After the fix is merged, from the prepared checkout (`$S` = the scratch directory with `env.sh` and `stack.sh`):
  ```
  source "$S/env.sh" && bash "$S/stack.sh" start
  # re-queue the 21 failed jobs with the application's retry function (Management API write, logged in operations.md), then:
  source "$S/env.sh" && npm run rag:backfill -- --tenant "$P10_TENANT_R" --resume 0dd25ee0-56ce-4e2c-ac8b-61ca7877c285 --source "manifest:$B/rank-1.jsonl" --root "$M"
  ```
  then rank-2-probe, rank-2 and rank-3 as in the plan, then task 3 and the OS-05-2 checkpoint (isolation probes).
- (b) End of the phase: the orchestrator's continuation run writes `legal scorecard: not built (plan 10-05 stopped: product defect; owner decision 46)`.

## Credentials

No new credential is needed for (a). The run uses `SUPABASE_ACCESS_TOKEN` (Management API) and the proxy-injected legal project key and `OPENROUTER_API_KEY`. OS-05-2 later needs either the owner's machine with `SUPABASE_ACCESS_TOKEN` and `OPENROUTER_API_KEY` (`P10_KEYS_FROM_API=1`), or, under the owner's rule for Anthropic models, `MYRAG_EVAL_ANTHROPIC_KEY`; that route is written up when task 3 is reached.
