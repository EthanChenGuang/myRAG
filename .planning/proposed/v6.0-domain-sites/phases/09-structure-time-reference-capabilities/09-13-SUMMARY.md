---
phase: 09-structure-time-reference-capabilities
plan: 13
status: complete
requirements: [CAP-08]
branch: exec/09-13
base: e783dca8 (exec/09-09, holds 09-02, 09-03, 09-06, 09-08) + merge of exec/09-10 (a4b7d729, holds 09-06, 09-07)
---

# 09-13 SUMMARY: reference_resolve before the semantic cache (CAP-08)

Executed on Opus (Fable at limit, per the owner's model rule). No migration, hosted project, paid call, deploy or PR.
Plan 09-19 was **not** on the base; the version scope is read with today's `effectiveVersionScope` (the same call the search stage makes).

## Commits

| Commit | What |
|--------|------|
| 25db69f4 | RED: unit and hash tests against stub exports (16 failing on assertions) |
| cd58d221 | GREEN: lookup client, stage, hash block, query/pipeline/result wiring |
| fdcece98 | End-to-end PGlite test, both modes (fails 5/6 against the RED stub of `resolve.ts`, checked before commit) |
| 4a89c021 | Lint: no unused destructured names in the new tests |

## Names consumed (as used)

- 09-02: `V2Config.referenceKeys`; stage `reference_resolve` with its registered timeouts (chat/embed/media 1000 ms, eval 60000 ms); no static hash key.
- 09-08: `matchReferences(rules, inputs, { lane: 'query', signal, deadlineMs })` → `{ kind: 'ok', references, skipped, dropped } | { kind: 'timeout' } | { kind: 'error' }`; `referenceKeysParams()`, `referenceKeysParamsVersion()`.
- 09-09: `loadReferenceRules(scope, { withAliases: true, signal })` (`none` / `failed` / `rules` with `aliases`), `getTerminologyAliasMap(scope, { signal })`.
- 09-10: `rag_reference_lookup(p_tenant_key, p_refs, p_limit, p_version_scope, p_effective_on, p_document_ids, p_chunking_override, p_identifiers_norm, p_access_keys, p_access_all)` and its row columns.

## What 09-15 consumes

- `QueryStagesOutput.references?: ReferenceResolveOutcome` (`src/lib/rag/references/resolve.ts`):
  `{ kind: 'none' | 'matched' | 'timeout'; rows: ReferenceLookupRow[]; lookup: ReferenceLookupRequest | null; resolvedRefs: boolean[]; counts; stateDigest: string | null }`.
  `lookup` is `{ refs, limit, versionScope?, effectiveOn?, documentIds?, chunkingOverride? }`, so 09-15 can repeat the call once with `identifiersNorm`.
  `references` is absent while the switch is off, the stage is disabled, skipped (deadline/error), or ended in a worker timeout.
- The pipeline does not hold the outcome in its own variable yet: `query.references` is in scope where `runSearchStages` is called, and 09-15 passes it on there (an unread variable would only have been a lint finding).
- Record counts (`reference_resolve`): `matched`, `resolved`, `unresolved`, `ambiguous`, `doc_only`, `doc_missing`, `capped`, `rows`, `timeouts`; details `reference_rules_none`, `reference_resolve_timeout`; `candidates_out` = rows.

## Hash block

- Payload key **`reference_state`**: `{ state, params_version }`, built only by `referenceHashBlock` (`config-hash.ts`). Absent for a disabled stage and for `reference:none`; present for `reference:sha256:<64 hex>` and `reference:skipped`. `RetrievalConfigHashInput.reference`, `RequestConfigHashInput.reference`, `BuildV2ResultInput.reference`; the cache seam and the result builder both pass `referenceStage`.
- Digest: SHA-256 of the JSON of the sorted, unique `[doc_key, unit_path]` pairs of the returned rows.
- `PINNED_REQUEST_OFF_HASH` unchanged and asserted for keys on with no stage, disabled, and none.

## Decisions (plan decisions 1–4 as written, plus these under standing authority, owner may overturn)

1. **Terminology map failure** fails the stage (recorded `skipped`, state `reference:skipped`, result degraded), the same as a failed rule-set load. The map is read only when at least one matched reference has a document name.
2. **Matcher deadline** = `min(resolve_deadline_ms, stage timeout − 100 ms)`, at least 100 ms, so a slow pattern ends as a recorded worker timeout (`degraded`) before the stage deadline (`skipped`).
3. **Counting:** `doc_only` = the matcher's `dropped` count; `doc_missing` = distinct unit paths of spans without a document name; `matched` = references sent (after de-duplication and cap); `capped` = distinct references above `max_references_per_question`. Names per reference: the document name first, then its terminology canonicals, at most 8 (the 1040 limit). De-duplication across the standalone and original key on the sorted names plus the path.
4. **Filters to the lookup:** document ids come from a shared `baseFilters` helper in `query.ts` that `filtersWith` now also uses (referenced, explicit and attribute ids; the layer's date range only touches `dateRange`); effective-on as `filtersWith`; version scope by `effectiveVersionScope` (`current` sends nothing); chunking override by `requestChunkingOverride(profile, overrides, rolloutChunking)` (`QueryStagesInput.rolloutChunkingOverride` added).
5. The attribute stage's early return was replaced by `if/else`; its records and `onAttributeFilter` calls are unchanged (pinned by a test for switch off and on).

## Deviations

- **TDD order:** one RED/GREEN pair covers the unit and hash cases of all three tasks; the end-to-end file was written after GREEN and checked to fail against the RED stub before its commit.
- **Terminology alias in the E2E test** is seeded with the harness `seedTerminology` (direct rows in `rag_term_entries`), not the terminology admin writer. The rule set and imported alias go through `rag_reference_rule_set_upsert` and `rag_reference_alias_upsert` as the plan says. The rule set needs a `rag_attribute_definitions` row for its document-key attribute (1037's `unknown_attribute` check); the alias is passed already normalized (`fh`), as the app does.
- **"The query stage output carries the rows"** is shown end to end by the stage counts (`resolved: 1`, `rows: 1`), not by reading `QueryStagesOutput` (internal); the unit tests assert the rows directly.
- One item-3.1 chunk text repeats the question so the fixture embedder clears the 0.65 floor; otherwise every run is refused and the candidate comparison would be empty. The test asserts the list is non-empty.

## Gates

| Gate | Result |
|------|--------|
| `npx vitest run tests/rag/references/resolve.test.ts tests/rag/v2/params-hash.test.ts tests/rag/v2/attribute-resolve-stage.test.ts tests/rag/v2/search-stages.test.ts tests/rag/v2/config-hash-attribute-filter.test.ts tests/rag/v2/config-hash-terminology.test.ts` | 6 files, 232 passed |
| `npx vitest run tests/rag/v2` (every runRetrieval importer) | 66 files: 65 pass at first; `python-core-seam` failed only on a uv download, passes 259/259 after `uv sync --frozen` with the CA bundle |
| Other direct importers of the touched modules + `tests/rag/references` | 28 files, 408 passed |
| `node --import tsx --test tests/rag-e2e/reference-unresolved.test.mts` | both modes pass (single 6/6, multi 7/7) |
| `defaults-equal-phase54` + `defaults-equal-phase53` | 30/30 after `git fetch --unshallow` (the first run failed 2 history checks only: shallow clone, commit `7417cc15` missing) |
| Smoke tier prechunked (`eval/out/09-13`) | gate PASS, `paired.all_zero == true` |
| Smoke tier ingest (`eval/out/09-13-ingest`) | gate PASS, `paired.all_zero == true` |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no Phase 1 type errors |
| check-rag-boundary, check-config, check-language-literals, check-settings-classification, check-identifier-domain-words, check-zod-isolation | all ok |
| eslint, new files | 0 errors; existing errors in touched files (`_`-destructure in config-hash, unused import in pipeline) are on the base |
| Acceptance greps | all pass (`runReferenceResolveStage`, `rag_reference_lookup`, `reference_resolve`, `onReference`, no SQL statement words in lookup.ts, `REFERENCE_STATE_NONE`, `referenceHashBlock` in both files, the pinned off hash, `reference_resolve_timeout`, `multi-tenant only`) |

No DB table was touched (no migration); the PGlite test runs in both tenancy modes. No full suite run (targeted gates per the brief).

## Deferred

- 09-15: pass `query.references` to the search group, build `ref:0`, repeat the lookup once with the identifier document filter, and build the trace `resolve` block from the counts.

## Owner items

None.
