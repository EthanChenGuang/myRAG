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

## Third batch (main b99a2755, 09-16, 09-22)

8. `tests/rag-e2e/reference-unresolved.test.mts:218` (09-13's assertion, red in both modes once 09-15 and 09-22 meet): it asserted
   that turning `RAG_REFERENCE_KEYS` on leaves the candidates unchanged ("no leg yet"). 09-15 added list `ref:0` (CAP-08, D-48),
   which feeds the resolved rows into RRF, so the named unit's chunk (`chunkIdsA[1]`) now gains the ref:0 share (fused and final
   0.0328 -> 0.0656 on this fixture). Updated to the post-09-15 behaviour, test only: same ids in the same order, same
   similarities, every other candidate unchanged, the unit chunk's fused score higher. No src change.
9. `.planning/handoff/train100e-live.sql`: added 1041 (rag_as_of_valid_chunks) first, with its prerequisite check and the order
   1041, 1044, 1045, 1046.
10. `tests/legacy-post-filter-sentinel.test.ts`: 09-16 re-pins the buildContext hash; no other branch in this train re-pins it
    and the merged tree passes the sentinel as pinned, so no re-pin was needed here.

## CI on PR #234

11. `.github/workflows/pr-smoke.yml` ts-vitest `timeout-minutes` 25 -> 40: shard 2/3 was cancelled at the 25-minute limit with no
    failing test (run 48101141461; `tests/eval-python-arm.test.ts` alone 958 s). On main the same shard already took 23.5 min
    (run 48059801195, the file 854 s), so the limit, sized for a 14-minute shard, no longer held. No test was skipped or changed.
    The workflow guard `scripts/ci/check-workflows.py` caps it: ts-vitest joins `TS_TIMEOUT_MAX_BY_JOB` at 40 (like ts-db 40,
    ts-tsx 30), with a test for the new cap; the "other jobs stay at 25" test now uses ts-checks.
