---
quick_id: 261128-hnm
status: complete
date: 2026-11-28
base: baeef5475b30
---
# Quick 261128-hnm: backend-canary drain flake

## Root cause
The canary files run in parallel vitest workers, each with its own PGlite outbox, against one fresh Qdrant. In each
worker the first drained group calls `ensureQdrantCollection` (src/lib/rag/backend/qdrant/collection.ts) for the shared
per-profile collection `myrag_chunks_<profile>`. That function did `getCollection` → 404 → `createCollection` with no
handling for a concurrent creator. When two workers both see 404, the loser's `createCollection` fails (409 conflict).
The error is not a `BackendNotReadyError`, so the drain fails that group (`store_error`), puts the row back to pending
with a 2^attempts backoff, and `drainUntilEmpty` stops because nothing is claimable. The canary then throws
`[Canary] 1 outbox rows failed to drain`.

## Evidence
- Exactly one row fails: the loser's `ensured` map is not set, so the next group in the same slice looks the
  collection up again, finds it and succeeds. Only the first group fails, which matches "1 outbox rows".
- The failing file changes from run to run (access-groups, voice-scope): whichever worker loses the race fails. CI
  starts a fresh Qdrant service each run, so every run has this race. Whether it happens depends on PGlite start-up timing,
  which fits failures on 2 of 5 heads, with no related diff.
- The Weaviate version (`ensureWeaviateCollection`) already handles "already exists" and retries. Qdrant was the
  only store without that handling.
- Reproduced on base with the new unit test: two fake outboxes drain at once into one fresh fake Qdrant (the fake answers
  409 on a duplicate create), and one row fails (`expected 1 to be +0`). It passes after the fix.
- Ruled out: tenant or partition collisions (nonce-random tenants; reconcile and close are scoped to each file's own
  tenant keys) and backoff semantics (no change needed).

## Fix
`ensureQdrantCollection`: if `createCollection` fails, look the collection up again. If it exists now, take the
existing-collection path: dims check (still refuses other dims), create only the missing payload indexes, record the
lexical pair. Otherwise rethrow the original error. Drain retry and backoff semantics are unchanged. The canary
still runs its files in parallel, keeps its zero-failure rule and skips nothing.

## Files
- src/lib/rag/backend/qdrant/collection.ts
- tests/rag/sync/qdrant-ensure-race.test.ts (4 tests: concurrent ensure, non-race create error still throws, dims
  mismatch after race still refused, two-outbox drain with zero failed rows)

## Gates
- vitest tests/rag/sync tests/rag/backend tests/rag/canary: 47 files passed, 4 skipped (canary external legs need
  live services); 550 passed, 161 skipped.
- `npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: clean.
- check-rag-boundary, check-zod-isolation, check-language-literals, check-settings-classification, check-config: ok.
- eslint on the touched files: 0 errors. The 3 warnings were already there on main.

## Residual risk
The loser can call `createPayloadIndex` for a field the winner is still indexing. This is not exercised here, because
Docker is not available. Qdrant treats a create on an already-indexed field as idempotent, but the next live
backend-canary run is what confirms it. If it does fail, the a081fff4 diagnostic will name it.
