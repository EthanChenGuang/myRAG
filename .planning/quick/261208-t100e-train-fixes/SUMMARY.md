---
quick: 261208-t100e-train-fixes
status: complete
train: ci/merge-train-100e
---

# Train 100e fixes

Merges of the nine branches had no textual conflicts. One semantic conflict:

1. `src/translations/it.ts`: the Italian locale (on 100d) had no `chatSingular` key, which exec/quick-batch-verify-2 adds to every
   other language. `tests/translations/it-locale.test.ts` and `tests/ui/verify-batch-2.test.ts` failed. Added
   `chatSingular: "chat"` (Italian "chat" is invariable; matches `chats: "chat"`).

Gates run locally after the fix: next typegen + tsc, typecheck:new, check-rag-boundary, check-language-literals,
check-settings-classification, check-zod-isolation, check-migration-numbers, gen:schemas (no diff), vitest on the affected
suites (348 files), tests/rag-db new files + grants/search-path files (257 tests, 0 fail), defaults-equal-phase8/phase9 (19 pass).
