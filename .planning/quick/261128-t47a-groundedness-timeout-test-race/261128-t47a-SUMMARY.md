---
quick_id: 261128-t47a
status: complete
commits: [a39ac100]
date: 2026-11-28
---
# Quick 261128-t47a: groundedness timeout test waits for the request before the timer fires

- Train/PR: Train 47 (PR #147), from ts-vitest 2/3 red at 3f7f2fee.
- Files: tests/rag/generation/answer-finish-groundedness.test.ts (test only).

## Evidence
- Red before the change, same tree: idle 3/3 pass; under CPU load (8 busy loops on 4 cores) 2 of 6 fail with `expected +0 to be 1` on `sidecar.requests()`, the CI failure.
- Green after: under the same load 12/12 pass; the whole file 23/23.
- Not red on the train's account: train 47 has a 0-line diff to main 3f26dcaf under `src/lib/rag/generation` and `tests/rag/generation`; the earlier train heads' CI runs were cancelled by later pushes, so they give no signal.
- `npx vitest run --shard=2/3` on the fixed tree (the CI shard that went red): exit 0, 328 files passed and 1 skipped; 6113 tests passed and 28 skipped. The skips are not part of this change: the change adds no skip.
