---
quick: 261208-t100e-train-fixes
status: complete
train: ci/merge-train-100e
---

# Train 100e fixes

First batch (nine branches): no textual conflicts, one semantic conflict:

1. `src/translations/it.ts`: the Italian locale (on 100d) had no `chatSingular` key, which exec/quick-batch-verify-2 adds to every
   other language. `tests/translations/it-locale.test.ts` and `tests/ui/verify-batch-2.test.ts` failed. Added
   `chatSingular: "chat"` (Italian "chat" is invariable; matches `chats: "chat"`).

Gates run locally after the fix: next typegen + tsc, typecheck:new, check-rag-boundary, check-language-literals,
check-settings-classification, check-zod-isolation, check-migration-numbers, gen:schemas (no diff), vitest on the affected
suites (348 files), tests/rag-db new files + grants/search-path files (257 tests, 0 fail), defaults-equal-phase8/phase9 (19 pass).

## Second batch (100d 786f49e3 and 588f67c5, 11-10, 09-23, 09-15, 08.1-stopwords, g9c4, zh-followup, halfvec, search-rpc-timeout, batch-verify-3, 08-27)

2. `AGENTS.md` (search-rpc-timeout): the 1044 and 1046 lines were added at the same place; both kept, 1044 first. No rule change:
   1044 rebuilds bodies from pg_get_functiondef, which keeps 1046's SET clause.
3. `src/components/providers/language-provider.tsx` (batch-verify-3 vs the Italian-locale change on 100d): 100d validated the
   stored and deployment languages through `resolveInitialLanguage`; batch-verify-3 added the browser language step. Combined
   order: stored choice (validated, localStorage in try/catch) > browser language > `resolveInitialLanguage(stored, NEXT_PUBLIC_DEFAULT_LANGUAGE)`
   (validated default, else en). Both `tests/i18n/browser-language.test.ts` and `tests/translations/it-locale.test.ts` hold.
4. `tests/eval-python-arm.test.ts` (08-27 vs 100d): 100d widened the source window to 800 chars, 08-27 bounds it by the closing
   `});`; kept 08-27's bound (it supersedes the window size). 100d's 300 s per-test timeout is untouched.
5. `.planning/handoff/train100e-live.sql`: added 1046 and its check; 1044's proconfig expectation now covers the 1046 timeout.
6. `src/translations/it.ts` (batch-verify-3 vs the Italian locale): batch-verify-3 added `attachmentUploadFailed` and
   `tempDocPlainTextHint` to 18 languages, not to `it`; three tests failed (it-locale, process-document-capabilities,
   attachment-upload-toast). Added both in the formal register used by the neighbouring Italian strings.
7. 1044 vs the migration re-run chains in rag-db tests (1044 and 1046 were built in parallel on main): the tests that re-run
   1043 compare the catalog or function source with the full apply, but did not re-run 1044 after 1043, so 1044's fallback patch was
   missing (10 failures: ingestion-schema, lexical-cluster-df-search, phase32-columns-checks, phase32-migrations-apply, both modes;
   identifier-document-filter had the same gap). Added 1044 after 1043 (and 1046 where the chain lacked it), following both
   files' re-run rules. `lexical-gather-default` now expects `statement_timeout=15s` next to the empty search_path (1046 applied).
