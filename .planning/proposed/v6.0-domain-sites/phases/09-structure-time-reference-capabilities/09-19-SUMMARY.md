---
phase: 09-structure-time-reference-capabilities
plan: 19
requirements: [CAP-05]
status: complete
branch: exec/09-19
base: 942065c7 (09-02) + merges of exec/09-03 (e668b32f) and exec/09-04 (40ee4e1a)
---

# 09-19 SUMMARY: as-of date on retrieval requests (request side)

The as-of date becomes the version range that already exists. A chat or embed body `retrievalFilters.asOf`, or an eval run request `retrieval_filters.as_of`, parses to `versionScope: { from: D, to: D }` plus the marker `asOf: D`. This happens only while `RAG_AS_OF_FILTER` is effective. While it is not, the key keeps today's unrecognised-key 400. No search function, backend, cache, registry or SQL file changed.

Planned on Opus (Fable at limit); executed on Opus.

## Interfaces used

- Plan 09-02 config field: **`config.v2.asOfFilter`**, the same spelling as the planning name. It is true only with an effective `RAG_VERSION_SCOPE`, and the hash key `as_of_filter: true` is added only at that value.
- Plan 09-03: `as_of` on `RetrievalFiltersSchema` (`z.string().date().optional()`) and the mapping line in `toFilterBody`. The generated Zod schema does **not** carry the Python `model_validator` that refuses `as_of` together with `versions`. The body parser therefore refuses that combination itself (D-36), and every caller, eval run included, is covered there.

## Route edits

- Chat route: one condition, `!retrievalFilters?.asOf`, in the refine eligibility, next to `versionScope`.
- Embed route: **no edited line**. The cases pass through the shared parser, and `channel: 'embed'` reaches `effectiveAsOf`.
- Eval run route: **no edited line**. Plan 09-03's mapping line was enough.

## Commits

| Task | RED | GREEN |
|------|-----|-------|
| 1 eval route and parser | 2ad3ecd45 | f480527a2 |
| 2 dates, refusal, effectiveAsOf, effective-on date, chat and embed | f158b068a | 7f53d9eef |
| 3 cache bypass, routing, hash, off identity | (no RED, see deviation 3) | fc4e54f61 |

## What was built

- `backend/types.ts`: `RetrievalFilterInput.asOf?: string`, with a doc comment.
- `types.ts`: `AsOfTraceCode = 'as_of' | 'as_of_ignored'`, and a doc sentence on `RunRetrievalInput.retrievalFilters`.
- `query/filters.ts`:
  - `parseRetrievalFilters(body, { attributeFilter?, asOfFilter? })`. The key is added to the strict schema only when the body has it and the switch is effective.
  - Date rule: `z.string().date()` plus a year floor of 1000.
  - Refusal `asOf and versions exclude each other` (path `asOf`, also for `versions: 'current'`).
  - Contract mapping `as_of` ↔ `asOf`; `hasFilterFields` counts `asOf`.
  - `effectiveAsOf(config, profile, filters, channel)`, which defers to `effectiveVersionScope`.
  - `AS_OF_APPLIED` and `AS_OF_IGNORED`.
  - `effectiveOnFor(config, nowMs, asOf?)`.
- `v2/pipeline.ts` (hash input) and both builders of `v2/stages/query.ts`: they pass `effectiveAsOf(...).asOf` to `effectiveOnFor`. The stage order and the terminology slot are unchanged.

## Deviations

1. **The RPC argument is proven in a unit test, not on the eval route.** The route harness (`createChatRouteHarness`) records no `hybrid_search_chunks` RPC call under v2. The route test asserts the `runRetrieval` filters instead. The unit test asserts that the parsed scope goes through the unchanged `versionScopeArg` to `{ mode: 'range', from: D, to: D }`. The search-stage path of a range scope is already covered in `tests/rag/v2/search-version-scope.test.ts`.
2. **The asOf + versions refusal was implemented in Task 1, not Task 2.** The Task 1 route case needed it, because the generated contract does not refuse the pair.
3. **Task 3 had no RED state.** Every case passed on its first run, as the plan expects when the consumers are unchanged. No gap was found in `bypass.ts`, `run-layer.ts`, `registry.ts` or `search.ts`.
4. **The hash input and the speculative builder (`filtersFor`) are not tested end-to-end.** They use the same expression as the main builder, which is tested through `runRetrieval`. An honoured as-of request bypasses the semantic cache, so the hash input matters only for a request the cache never stores.
5. **The chat refine condition is checked by grep only.** A route-level test of refine eligibility needs the prompt-budget refine set-up. The existing `versionScope` condition already excluded these turns.

## Gates

| Gate | Result |
|------|--------|
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no errors |
| check-rag-boundary, check-config, check-language-literals, check-settings-classification, check-zod-isolation | all ok |
| plan verify vitest files (filters-as-of, eval-route-as-of, route-filters, search-version-scope, subq-filters-versions, filters, filters-attributes, cache/bypass, backend/request-fields, eval-route-attribute-filter, effective-dates-query) | all pass |
| vitest importers of changed modules (221 files) | 218 pass, 2 skipped. `python-core-seam` first failed on a wheel download (proxy TLS) and passed (259/259) with `SSL_CERT_FILE` and `UV_SYSTEM_CERTS` set |
| guard: `git diff --quiet origin/main -- search.ts run-layer.ts bypass.ts registry.ts index.ts` | exit 0 |
| smoke tier prechunked (`eval/out/09-19`) | PASS, `paired.all_zero == true` |
| smoke tier ingest (`eval/out/09-19-ingest`) | PASS, `paired.all_zero == true` |
| `node --import tsx --test tests/rag-e2e/defaults-equal-phase9.test.mts` | **4/17 fail; the same 4 fail on the merged base fe1a85fe0 without this plan's commits** (see below) |

## Deferred / for the orchestrator

- **defaults-equal-phase9 reference (09-03 × 09-04 interplay, existed before this plan):** on the merged base, `off_input eval_as_of` and `eval_as_of_versions` differ only in `body_sha256`, in all four legs. Status 400, error `Invalid request data` and `detail_names_key` all match the reference. Plan 09-04 recorded its reference where the run contract still refused `as_of`. Since 09-03 the body parser refuses it with path `asOf`, so the body text differs. The reference must be re-recorded on a base that holds 09-03. This plan did not do it, because the reference file belongs to 09-04.
- The `as_of` / `as_of_ignored` codes on the search stage, and the legs that get the scope only under an as-of date: plan 09-22.

## Owner items

None.
