---
quick_id: 261203-rem
slug: review-export-marker
status: complete
date: 2026-12-03
---

# Quick 261203-rem: collision-proof restricted marker

## Problem
`tests/rag/access/review-export-access.test.ts` used the numeric marker `'5521'` to assert that restricted text is absent from exported traces. Trace `startedAt`/`endedAt` are millisecond timestamps; on PR #179 CI (job 144681435562, ts-vitest 1/3) the value `1796341135521` contained `5521`, so `not.toContain('5521')` failed. Not a flake: a numeric marker can collide with timestamps, hex trace ids or uuids.

## Fix (test only, no product code)
- One constant `MARKER = 'zorvelquint'` (neutral synthetic word with non-hex letters) embedded in `HIDDEN`; every `toContain` / `not.toContain` uses it.
- New test `restricted marker > cannot occur in a millisecond timestamp, a hex trace id or a uuid` asserts the marker has a letter outside `[0-9a-f-]`. With the old `'5521'` it fails (verified locally).

## Sweep of other numeric not.toContain markers
Checked every `not.toContain('<digits>')` / `includes('<digits>')` under `tests/`: `terminology/miss-log` ('7946', RPC args with fixed ids and hash), `calc/tool` ('120', `[Calc]` log objects), `ui/access-edit-dialog` ('987', static markup), `rag-db/monitor-cli` ('123456789', CLI stderr), `answer-config`, `exact-id`, `lexical-identifiers`, `terminology/mine`, `detect-doc-type`. None of the checked payloads holds a timestamp, random id or uuid, so none shares the risk; left unchanged.

## Commits
- 8ed1ab42 test: collision-proof restricted marker in review export access test

## Gates run
- `npm ci --ignore-scripts`: ok
- `npx vitest run tests/rag/access/review-export-access.test.ts`: 18 passed
- `npx tsc --noEmit -p tsconfig.json`: 0 errors
- `npm run typecheck:new`: no errors

## Deferred
None.
