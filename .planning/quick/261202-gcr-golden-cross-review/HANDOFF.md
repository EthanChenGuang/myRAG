# Handoff: quick 261202-gcr (plans 08.1-25 and 08.1-26, golden cross-review tool)

Branch `quick/golden-cross-review`, cut from origin/main `7417cc15`. Plans copied from `plan/medical-golden-review` @ 7577ed9 (read-only copies; P37 draft for reference). $0: fake transports only, no key read, no DB write, no network call.

## Done
- Branch created; plan copies committed.
- Plan 08.1-25 task 1 (tracer): contracts `rag-sidecar/src/rag_sidecar/contracts/golden_review.py` (GoldenReviewConfig, ReviewJudge, ReviewPacket, JudgeVerdict, JudgeRecord, ConsensusRecord, ReviewQueue, OwnerDecisionFile, ReviewLedgerEntry, ReviewReport, PrepareReport), registered in `export_schemas.py` with samples; schemas, Zod and samples regenerated; vitest `tests/rag/golden-review-contracts.test.ts`. Package `eval/src/rag_eval/golden_review/` (config, store, packets, judges with FakeJudge, consensus, ledger, queue_page minimal, pipeline, fixture, errors, cli) and prompts; `eval/config/golden-review.json` (null prices, zero budgets); fixture `eval/tests/fixtures/golden_review/`; `eval/tests/test_golden_review_e2e.py` (7 tests).

- Plan 08.1-25 task 2: `eval/tests/test_golden_review_consensus.py` and `eval/tests/test_golden_review_ledger.py` (rule U and rule M, the 27-triple independence checks incl. the fix rule per proposer, hand-checked kappas and the correlated flag, seeded stratified audit draw, queue order, audit and drop-audit outcomes with Wilson interval, decisions import refusals, mechanical fixes, settle statuses, only_split scope, second sample). Every queue version is kept under `queues/<sha>.json` so decisions made on the first queue still count after `queue --second-sample`.

- Plan 08.1-25 task 3: `eval/tests/test_golden_review_packets.py` (27 tests: quote resolution and quote_not_found, only_split scope, candidate union order/exclusion/repeats/cap, items absent from a run file and `pools_served`, packet hash stable and sensitive, `--near-dup-against` keeping the first at the configured threshold, `estimate` from config and from measured records with and without prices, non-private path exit 6 for every command, `judge`/`translate` exit 2, the output grep over every command). `packets.prepare` now drops near duplicates (only with `--near-dup-against`; compared with the earlier files and with this file's items that already got a packet); new `estimate.py` and `estimate` command; `judge` and `translate` parse their plan 08.1-26 options, check the run directory, then exit 2 `not available in this build`. `queue` stays working (tasks 1 and 2 use it; plan 08.1-26 completes its page). Plan 08.1-25 is complete; its SUMMARY is written with plan 08.1-26 (one summary for the tool).

## In flight
- Nothing.

## Exact next step
- Plan 08.1-26 task 1: `openrouter_client.py` (`OpenRouterJudge` on `httpx.MockTransport` tests), the real `judge` command in `cli.py` replacing the `_not_available("judge", _judge_parser())` stub (its parser already carries `--run --config --judge --budget-usd --limit --order-seed --fixes --no-wait`), extra `review` in `eval/pyproject.toml` with the two existing pins.
- Branch head: see `git log -1` (this file is committed with task 3).
