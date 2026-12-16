# Phase 12 deferred items

Items found while executing a plan that lie outside that plan's scope. Each names the plan that found it and what is needed.

## Found during 12-09

- **Type error in a plan 12-08 test (typecheck:new).** `npx tsc -p tsconfig.typecheck-new.json` (the `npm run typecheck:new` program, which covers `tests/**/*.mts`) reports one diagnostic on the whole tree: `tests/rag-e2e/halfvec-legacy-retrieval.test.mts(156,64): error TS2345: Argument of type '"media"' is not assignable to parameter of type '"chat" | "voice" | undefined'`. The `retrieve` helper's `profile` parameter type omits `'media'`, which the media case passes. The test runs and passes under `node --import tsx --test`, which does not check types. Fix: widen the helper's parameter type to include `'media'`. Not fixed in 12-09, which does not touch that file. `npx tsc --noEmit -p tsconfig.json` does not include `.mts` files and stays at 0 errors.
