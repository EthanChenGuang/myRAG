# 10-05 checkpoint: stopped again (product defect), waiting for owner decision 46

plan 10-05 stopped: G2-3 FAIL (publish statement timeout, product defect)
waiting for the owner: decision 46 for plan 10-05

Branch `exec/10-05-resume` (main `20cafc39` + `exec/10-05` `b13d25e4`). Record: `eval/reports/phase-10-live/baseline-ingest.md` ("Task 2 again"); operations in `eval/reports/phase-10-live/operations.md`.

## What happened (2026-12-05)

- The trunk fixes 1028–1030 work: the 21 re-queued jobs resumed, 15 published.
- Rank 1 now: 677 jobs, 671 `ready`, 6 `failed`. Ready share 671/699 = 96.0% < 99% (G2-3 FAIL). Ranks 2 and 3 (22 files) not started.
- 4 of 6: `rag_publish_document_version` SQLSTATE 57014 (statement timeout) for versions of 2,376–3,247 chunks. The service role inherits `statement_timeout=8s` from `authenticator`; the largest ready document has 1,744 chunks. 1 `embed_failed`, 1 `callback_transient` (advance from `enrich` aborted at 118 s, then 409; dead letter).
- Spend: embeddings of the 21 files (≤ $0.19 by V-11); total plan bound $1.23 stays under the $3 cap.
- Stack stopped, no process running, no env file in the checkout. The scratch (`$S` = `/tmp/claude-0/s/587152956257/scratchpad/s1005`, env.sh, stack.sh, preload; corpus and manifests under `eval/golden/private/legal/`) is in this container only.

## Defect

Publish (and `rag_set_document_effective_dates`, `rag_mark_document_failed`) of a large version cannot finish within the 8 s PostgREST statement timeout. Repair options: make the publish batched or cheaper for large versions, or give the writer RPCs a longer timeout (`SET statement_timeout` on the function or a role setting for `service_role`). Choosing the setting change on the live database is an owner decision.

## Owner decision 46 (again)

- (a) Repair, then re-queue the 5 non-dead-letter failed jobs and the dead-lettered one with `rag_retry_ingestion_job`, run the worker, check G2-3, then rank-2-probe, rank-2 and rank-3, then task 3.
- (b) End of the phase: `legal scorecard: not built (plan 10-05 stopped: G2-3 FAIL; owner decision 46)`.
