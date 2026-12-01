---
quick_id: 261201-fcc
slug: finetune-concurrency
status: complete
base: ed1a6d7d
completed: 2026-12-01
---

# Quick 261201-fcc: optional request concurrency for the fine-tune LLM calls

`generate`, `filter` (judge) and the `mine` false-negative audit can now keep several LLM requests in flight. The new optional key `max_concurrency` in eval/config/finetune.json sets how many. The default is 1, which is today's sequential behaviour. eval/config/finetune.json itself is unchanged: the key is absent, so Phase 8.1 plan 15 and its registered config are not affected.

Branch `quick/finetune-concurrency`, from origin/main `ed1a6d7d`. Commits:
- `7a32f99e`: the contract field, regenerated schemas, and the kit hash exclusion.
- `ae65cecf`: the runner, the Budget reservation, the 429/529 backoff, the wiring, and the tests.
- The tip holds this summary.

## Change

- **Contract** (`rag-sidecar/src/rag_sidecar/contracts/finetune.py`): `FinetuneConfig.max_concurrency: int`, default 1, from 1 to 32.
  - `npm run gen:schemas` regenerated `rag-sidecar/schemas/FinetuneConfig.schema.json`, `src/lib/rag-eval/contracts.generated.ts` (Zod) and `tests/fixtures/contracts/samples.json`.
  - `kit.config_sha256` leaves the key out, because it is an execution setting. Kit manifests and the hashes of registered configs stay the same, whatever the value.
- **`eval/src/rag_eval/finetune/concurrency.py`** (new): `BudgetedCalls` runs the calls on a `ThreadPoolExecutor` of `max_concurrency` workers, in one process.
  - **Reservation before each start.** A call's estimated cost is reserved on the Budget, under its lock, before the call starts. If the next item's estimate does not fit next to the money spent plus the money still reserved, nothing else starts (`budget_stopped`).
  - **Results in batch order.** Results come back in batch order. Each reservation is released and the actual usage charged in that same order, so `spent_usd`, counters, cache writes, output files and stdout match a sequential run.
  - **Concurrency 1.** At 1, every call runs inline on the caller's thread and no pool is created.
  - **Early stop.** If the consumer stops early (an `LLMCallFailed`, a raised audit error, or a budget stop), the calls already in flight still finish, and their usage is charged.
- **`budget.py`:** `Budget` has an RLock and `reserved_usd`, plus `try_reserve`, `release` and `settle`. `would_exceed` counts what is reserved, which is 0 in sequential use, so the result is unchanged.
- **`llm.py`:** `AnthropicQueryLLM._call` retries 429 and 529 errors, at most `MAX_RATE_RETRIES` (6) times.
  - **Wait time.** It waits `retry-after-ms`, else `retry-after`, else 2·2^n seconds, capped at 120 s.
  - **Shared backoff.** The wait is a shared "not before" time, so every thread backs off together.
  - **Other errors** fail at once, as before.
  - **Testing hooks.** `sleep` and `clock` can be injected for tests. Client creation is locked.
- **Wiring.** `run_generate`, `run_filter` and `miner.run_fn_audit` (new `max_concurrency` parameter, passed from `config.max_concurrency` by `run_mine`) go through `BudgetedCalls`. Messages, exit codes and stop reasons are unchanged.

## Behaviour changes

- **None at concurrency 1.** On the same fixture bundles, origin/main and this branch produce identical bytes for every file under the run directory: raw and kept queries, reports, manifest, cache entries. Their stdout and the config hash are also identical. I checked this with a scratch script against a worktree of origin/main.
- **Rate limits.** A 429 or 529 that the SDK's own retries did not absorb is now retried with backoff instead of ending the run as `llm_error`. Successful outputs do not change.
- **Concurrency above 1, with actual usage at or below the estimates.** The same batches start as in a sequential run. When actual usage is below the estimates, the stop is more conservative: it can come earlier.
- **A failed call at concurrency above 1.** After an `LLMCallFailed`, calls already in flight are charged but their results are dropped, as in a sequential run. The report's `spent_usd` includes their cost.

## Tests

`eval/tests/test_finetune_concurrency.py` (16 tests):
- **Config:** the default is 1 and out-of-range values are refused; the config hash ignores the key.
- **Runner:**
  - concurrency 1 runs inline, on the caller thread, in order;
  - results come back in item order with random completion times;
  - at 4 workers no call ever starts past the budget: spent plus reserved never exceeds the limit, the peak is at most 4, and exactly the calls that fit start;
  - a budget stop starts the same calls at 1 and at 5;
  - after a failed call nothing more starts, and in-flight usage is still charged;
  - invalid concurrency values are refused.
- **Generate:**
  - concurrency 4 writes the same bytes as concurrency 1, on a fake LLM that is thread-safe and has random latency (peak above 1);
  - the default config writes the same bytes as an explicit 1;
  - a budget stop gives the same tree at 1 and at 4.
- **Filter:** one batch per candidate; concurrency 4 writes the same bytes as 1.
- **Mining audit:** the `FnAudit` result is the same at 1 and at 4.
- **Backoff:**
  - 429 `retry-after: 3`, then 529 `retry-after-ms: 1500`, then a 529 with no header wait [3, 1.5, 8] seconds and then succeed;
  - a 400 fails without waiting;
  - retries run out after 6;
  - the delay is capped and is None for other statuses.

## Gates run

- `uv run pytest -q tests/test_finetune_*.py` (eval): 281 passed.
- `uv run ruff check src/rag_eval/finetune tests/test_finetune_concurrency.py` (eval): clean.
- rag-sidecar `ruff check src/rag_sidecar/contracts/finetune.py`: one RUF007 at line 225. It is pre-existing: it reproduces on the origin/main file, and the line is not touched here.
- rag-sidecar `uv run pytest -q tests -k "schema or contract or finetune"`: 1534 passed.
- `npm run gen:schemas`: no diff after the commit.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- `npx vitest run` on tests/rag/finetune, tests/rag/embeddings/bindings.test.ts, tests/rag/query-additions-contracts.test.ts, tests/rag/v2/leg-weights-domain.test.ts and tests/ui/monitor-rule-labels.test.ts (the readers of the regenerated contracts and samples): 151 passed.
- `node scripts/ci/check-rag-boundary.mjs`, `scripts/check-config.mjs`, `scripts/ci/check-language-literals.mjs`, `scripts/ci/check-settings-classification.mjs` and `scripts/ci/check-zod-isolation.mjs`: all ok.

## Operator notes

- **Turning it on.** To use concurrency on a later run, add `"max_concurrency": N` to eval/config/finetune.json, for example 4 to 8 for the 248-batch generation. The kit hash does not change.
- **Rate limits.** Provider rate limits still apply; the 429/529 backoff absorbs them.
- **`batch_chars`.** It stays at 60000; it was not in scope.

## Deferred

- No `.env.local` variable, no migration, and no change under `.planning/proposed/`.
