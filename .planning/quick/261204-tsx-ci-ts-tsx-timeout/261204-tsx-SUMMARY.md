---
quick_id: 261204-tsx
slug: ci-ts-tsx-timeout
status: complete
date: 2026-12-04
---

# Quick 261204-tsx: ts-tsx timeout headroom

## Problem
`pr-smoke` job `ts-tsx` (3 shards) had `timeout-minutes: 15`. Successful shards ran 12-14.6 min, so under concurrent PR load shards
were cancelled at the limit: PR #179 (ffa3641, shard 1/3, 15.8 min), PR #186 (02e6a01, shard 3/3, 15.9 min), PR #185 (0d82168,
shard 3/3, 19.6 min). Capacity, not code.

## Change
- `.github/workflows/pr-smoke.yml`: `ts-tsx` `timeout-minutes` 15 → 30 (about 2x the slowest successful shard, 14.6 min), with a one-line
  comment giving the measured durations and the reason.
- `scripts/ci/check-workflows.py`: the checker capped every ts job at 25 (`TS_TIMEOUT_MAX`); `TS_TIMEOUT_MAX_BY_JOB` gains `"ts-tsx": 30`,
  the same mechanism ts-db uses for its 40.
- `scripts/tests/test_check_workflows.py`: `test_ts_tsx_may_take_up_to_its_own_cap_but_not_more` (30 accepted, 31 reported). It fails on the old checker.

## Shard balance (step 2)
`ts-tsx` already shards with the duration-balanced planner (`scripts/ci/test-shards.mjs` + `scripts/ci/test-durations.json`, refreshed
2026-12-03). The plan is balanced on paper (1087 s per shard, 3 shards). On CI, shard 2/3 is consistently shorter: PR #182 (ba21393)
test step ran 11.8 / 5.5 / 10.7 min for shards 1/2/3; other commits show the same pattern (2/3 at 6.7-9.6 min, 1/3 and 3/3 at 11-14.6).
The recorded per-file seconds were measured solo and do not reflect the CI runner under node:test concurrency.

Decision: keep 3 shards and only raise the timeout. A 4th shard adds one more runner per PR, which adds to the very concurrent load that
causes the cancellations, and the longest single file (security-gaps-rls, ~5.5 min) sets a floor anyway. Re-measuring durations here
would not reproduce the CI runner, so rebalancing is deferred (below).

## Other pr-smoke jobs under ~1.5x headroom (step 3; not changed: none was cancelled by timeout)
Slowest successful run over 9 recent PR head commits (#177-#186):

| Job | Timeout | Slowest | Headroom |
| --- | --- | --- | --- |
| ts-vitest | 25 | 19.8 min | 1.26x |
| ts-db | 40 | 28.6 min | 1.40x |
| ts-checks | 20 | 14.2 min | 1.41x |

All other jobs are at 1.5x or more (eval-smoke 25 / 16.4 = 1.52x). No non-success other than the three ts-tsx cancellations.

## Gates run
- `uv run --all-extras --frozen --directory eval python ../scripts/ci/check-workflows.py`: OK
- `pytest -q scripts/tests/test_check_workflows.py` (eval venv): 271 passed; the new test fails on the old checker (1 failed).
- Shard planner and its tests not touched, so not run. No TS, SQL or app code changed: tsc, vitest and RAG checks not applicable.

## Deferred
- Rebalance ts-tsx: re-run `node scripts/ci/test-shards.mjs --measure=scripts/ci/test-durations.json --jobs=3 tests/*.test.mts tests/rag-e2e/*.test.mts`
  on a CI-equivalent runner (or derive per-file seconds from CI logs) so shard 2/3 picks up work from 1/3 and 3/3.
- ts-vitest (1.26x), ts-db (1.40x), ts-checks (1.41x) headroom: watch for timeout cancellations.
