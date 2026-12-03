# Handoff: quick 261202-gcr (plans 08.1-25 and 08.1-26, golden cross-review tool)

Branch `quick/golden-cross-review`, cut from origin/main `7417cc15`. Plans copied from `plan/medical-golden-review` @ 7577ed9 (read-only copies; P37 draft for reference). $0: fake transports only, no key read, no DB write, no network call.

## Done
- Branch created; plan copies committed.
- Plan 08.1-25 task 1 (tracer): contracts `rag-sidecar/src/rag_sidecar/contracts/golden_review.py` (GoldenReviewConfig, ReviewJudge, ReviewPacket, JudgeVerdict, JudgeRecord, ConsensusRecord, ReviewQueue, OwnerDecisionFile, ReviewLedgerEntry, ReviewReport, PrepareReport), registered in `export_schemas.py` with samples; schemas, Zod and samples regenerated; vitest `tests/rag/golden-review-contracts.test.ts`. Package `eval/src/rag_eval/golden_review/` (config, store, packets, judges with FakeJudge, consensus, ledger, queue_page minimal, pipeline, fixture, errors, cli) and prompts; `eval/config/golden-review.json` (null prices, zero budgets); fixture `eval/tests/fixtures/golden_review/`; `eval/tests/test_golden_review_e2e.py` (7 tests).

- Plan 08.1-25 task 2: `eval/tests/test_golden_review_consensus.py` and `eval/tests/test_golden_review_ledger.py` (rule U and rule M, the 27-triple independence checks incl. the fix rule per proposer, hand-checked kappas and the correlated flag, seeded stratified audit draw, queue order, audit and drop-audit outcomes with Wilson interval, decisions import refusals, mechanical fixes, settle statuses, only_split scope, second sample). Every queue version is kept under `queues/<sha>.json` so decisions made on the first queue still count after `queue --second-sample`.

## In flight
- Plan 08.1-25 task 3: prepare CLI options (near-dup against earlier files), `estimate`, guards, output-grep test.

## Exact next step
- Write `eval/tests/test_golden_review_packets.py` from task 3's behaviour list, add near-dup to `packets.prepare`, add `estimate.py` and its command, then run task 3's verify chain; then 08.1-26.
- Branch head: see `git log -1` (this file is committed with task 2).
