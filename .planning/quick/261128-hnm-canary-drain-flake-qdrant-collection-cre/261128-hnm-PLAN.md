---
quick_id: 261128-hnm
mode: quick
---
# Quick 261128-hnm: backend-canary "1 outbox rows failed to drain"

Planned inline by the orchestrator after the investigation (single file fix, one test file); no planner or executor subagent.

## Task 1: reproduce
- files: tests/rag/sync/qdrant-ensure-race.test.ts
- action: two Qdrant stores over one fake client ensure the same collection at once; two fake outboxes (two canary files) drain into one fresh fake Qdrant at once.
- verify: `npx vitest run tests/rag/sync/qdrant-ensure-race.test.ts` fails on base (1 failed row) before the fix.

## Task 2: fix
- files: src/lib/rag/backend/qdrant/collection.ts
- action: on a failed createCollection, look the collection up again; if it exists, take the existing-collection path (dims check, missing indexes, lexical record); otherwise rethrow.
- verify: race tests, tests/rag/sync, tests/rag/backend, tests/rag/canary; tsc; typecheck:new; check scripts.
