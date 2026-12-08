---
phase: 09-structure-time-reference-capabilities
plan: 24
requirements: [CAP-05]
status: complete-with-deviations
branch: exec/09-24
base: origin/exec/09-35 @ e0791ee99f78a2d1fe85446e08de639e5e7c009c (holds 09-22 and 09-35; 09-04 is in main)
---

# 09-24 SUMMARY: the query layer proposes an as-of date from one explicit date

With `RAG_AS_OF_PROPOSE` effective and the query layer running, a chat, embed or eval question that holds exactly one full calendar date D, and no relative-time expression, is retrieved as an as-of request for D. The rule is pure and makes no model call. The layer computes the proposal once, before the semantic cache. The cache stage then bypasses with `version_scope`. The proposal travels on `QueryLayerOutcome.asOfProposal` and one pipeline line to `runSearchStages`, which runs every leg under plan 09-22's as-of state for D and runs the as-of check. The detail carries `as_of` and `as_of_proposed`. If no list that applies the date in SQL finds anything, the legs run once more without the proposal (`as_of_proposal_fallback`). The caller's own filter always wins. With the switch off nothing changes.

Executed on Opus.

## Names read from earlier plans

- 09-02: `config.v2.asOfPropose`. It is effective only with an effective `asOfFilter`, `RAG_QUERY_LAYER=true` and `RAG_QUERY_DATE_NORMALIZE=true`.
- 09-19: `RetrievalFilterInput.asOf`, `effectiveAsOf`, `effectiveOnFor`, and `RunRetrievalInput.callerVersionsCurrent`.
- 09-22 ("For plan 09-24"): `LegVersionState`, `versionStateFor(asOf | null)`, `runLegs(identifiers, legCodes, state)`, `asOfUnfilteredHit` / `isAsOfUnfilteredList`, and `AS_OF_APPLIED` / `AS_OF_IGNORED`.

## Commits

| Step | Commit |
|---|---|
| RED: `tests/rag/query/as-of-proposal.test.ts`, covering both tasks (31 of 39 fail on the base) | 0d38157f |
| GREEN: plan.ts, run-layer.ts, pipeline.ts (one line), search.ts, python-core.ts | cf9044fe |
| Seam test: `asOfProposal` classified, refusal case added | 8f22e0fd |
| SUMMARY | tip |

## What was built

- **`plan.ts`**
  - `explicitAsOfDate(text)`: the distinct ISO values of `findDateSpans`; exactly one gives D.
  - `asOfProposalEnabled(config, profile, stageOverrides)`: `config.v2.asOfPropose`, plus `normalize_dates` enabled by `stageSpec`, plus the transform switch after the eval layer override.
  - `asOfProposal(input)`, applied in this order: the switch; profile chat/embed/eval; no `asOf`, `versionScope` or `dateRange` from the caller, and no `callerVersionsCurrent`; one date, from the standalone question, else from the original when the two differ; `effectiveVersionScope` honouring `{D, D}` for the profile and channel; no `matchRelativeTime` hit on either text.
  - No new literal. The generated contract is unchanged.
- **`run-layer.ts`**
  - The proposal is computed once, after the parallel group and before `runSemanticCacheStage`.
  - The cache stage sets `facts.versionScope = {D, D}` only when nothing else set it.
  - `QueryLayerOutcome.asOfProposal` is a conditional spread on the one return after the cache stage.
- **`pipeline.ts`**: one added line beside `trackStandalone`. `git diff --numstat` reads `1 0`. `query.ts` is unchanged; it spreads the outcome through.
- **`search.ts`**
  - New input `asOfProposal?`. It applies only when `input.retrievalFilters.asOf` is undefined. `versionStateFor(asOfDecision.asOf ?? proposed)`.
  - Under the proposal, the shared filters and the attribute fallback filters get `effectiveOn = D` whenever `effectiveOn` was set, so today's date is never sent beside D.
  - Codes `AS_OF_PROPOSED` and `AS_OF_PROPOSAL_FALLBACK` are exported.
  - The retry comes after the identifier fallback. `datedHits` counts the hits of every list except `dense_tr:*`, `lexical_tr:*` and `ref:0`. When that count is zero, the stage reruns once with `versionStateFor(null)` and the identifier argument of the last run, then continues on today's state: source recheck as today, no as-of check, output version scope `current`.
  - The fail-safe predicate under a proposal also counts `ref:0` as undated.

## Deviations

1. **`src/lib/rag/v2/python-core.ts` and `tests/rag/v2/python-core-seam.test.ts`, outside the file list.**
   - `SearchStagesInput` gained a member. The seam's disposition table is `satisfies Record<keyof SearchStagesInput, …>`, so tsc required a classification.
   - `asOfProposal` is classified as refused with `version_scope`, and `stage1UnsupportedCode` refuses it. Without that, the Python runtime would serve a proposed turn without the date while the cache had already bypassed it.
   - Same pattern as 09-22's deviation 3. The seam test adds one refusal case, and its member count goes from 27 to 28.
2. **One RED commit for both tasks.** The two tasks share one test file and one search-stage change, so there is one RED commit and one GREEN commit. RED failures came partly from missing exports (TypeError), not only assertions.
3. **The pipeline case uses `runRetrieval`** with a capable fake pgvector backend and a fake cache. It asserts that the cache record is `bypass=version_scope`, that every backend request carries `{D, D}`, and that the check RPC's `p_as_of` is D. That is the date the layer computed, carried by the one line.

## Stated limits, and the case that pins each

- **The retrieval-config hash does not carry the proposed date.** It is computed before the search stage. A proposed turn bypasses the semantic cache, so the hash is never a cache key for it, and the date is in the trace. Pinned by "with the switch effective a dated question bypasses the cache as version_scope…": no cache check happens.
- **Under a proposal, `ref:0` holds units looked up for the request's own (current) scope.** The as-of check removes a unit that is not valid on D. On a failed check, the fail-safe also drops candidates that only `ref:0` found. Pinned by "on a failed check the fail-safe drops candidates only the undated lists found" (the translation-only case; the `ref:0` branch shares the predicate).
- **Reference expansion (plan 09-16) is not on this base.** No code reads `referenceExpansion` beyond config, hash and tuning. See "For the orchestrator".

## Boundary check

`check-rag-boundary` passes. `src/lib/rag/query/plan.ts` imports `findDateSpans` from `src/lib/rag/ingest/extractors/dates.ts` and `stageSpec` from `src/lib/rag/pipeline.ts`, and neither import is flagged (part B assumption A4 holds). `check-language-literals` passes with no finding in `plan.ts`.

## R9-P (context only, gates nothing)

From `eval/reports/phase-09-live/measurements.md`:

- proposal agreement: 4 of 26
- false proposals: 32 of 267

The false-proposal share is why the switch stays off and why the G9-B-5 retry exists.

## Gates run

All commands were prefixed with the `env -u …` list from the dispatch.

- `npm ci`: ok.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- `npm run typecheck:new`: no errors.
- `npx vitest run` on 53 files: the new test, run-layer, cache/stage, parity-off, subq-filters-versions, history-fallback, search-as-of, search-version-scope, and every test importing `v2/pipeline`, `v2/stages/search`, `query/plan`, `query/run-layer` or `v2/python-core`. Result: 1337 passed, 17 skipped, 0 failed. The python-core-seam file passes 262/262 after `uv sync` in `rag-sidecar/` with `SSL_CERT_FILE=/root/.ccr/ca-bundle.crt`.
- `npm run test-rag -- --out eval/out/09-24`: gate PASS, `paired.all_zero == true`.
- `npm run test-rag -- --fixture-mode ingest --out eval/out/09-24-ingest`: gate PASS, `paired.all_zero == true`.
- `node --import tsx --test tests/rag-db/as-of-legs.test.mts tests/rag-e2e/defaults-equal-phase9.test.mts`: tests 43, pass 42, fail 0, skipped 1.
- `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification`, `check-zod-isolation` and `check-migration-numbers` all pass. No migration was added.
- Frontend gate: SKIP (no UI file changed).

## For the orchestrator

- **09-16's reference expansion and the search output's version scope.** 09-16 is not on this base (no SUMMARY, no code reads `referenceExpansion` beyond config). Whoever executes 09-16 should read the version scope from `SearchStagesOutput.versionScope`, which is `{D, D}` under a proposal and `current` after the fallback, not from `input.retrievalFilters`. Otherwise expansion under a proposal reads current units.
- **Shared files with 09-34.** The `search.ts` change is local:
  - `filters` became `requestFilters` / `proposedFilters`, with a per-run `filters` const inside `runLegs`.
  - The outer `fallbackFilters` became `proposedFallbackFilters`.
  - `appliedState` replaces `versionState` after the legs.
  - `pipeline.ts` has one line.
- **Owner items:** none. The switch stays off by default, and no migration, contract, environment variable, route or Config UI file changed.
