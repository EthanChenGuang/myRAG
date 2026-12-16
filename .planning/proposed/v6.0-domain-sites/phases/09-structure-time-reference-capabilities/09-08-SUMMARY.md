---
phase: 09-structure-time-reference-capabilities
plan: 08
requirements: [CAP-06]
status: complete
branch: exec/09-08
base: 8609f6dc (plan/phase-09)
---

# 09-08 SUMMARY: tenant reference rules core (CAP-06)

Executed on Opus (Fable at limit), per the owner's model rule. No paid step, no migration, no environment variable, no Config UI file.

## What was built

- `src/lib/rag/references/rules.ts`: `ReferencePatternEntry`, `ReferenceRuleSetInput` (keys of 09-06's stored rules object), `parseKeyTemplate`, `groupNamesOf`, `normalizeMarker`, `normalizeDocumentKey`, `unitPathElement` (returns null for an invalid element), `UNIT_PATH_ELEMENT_RE`, `renderReferenceKey`, `LEVEL_NAME_RE`, constants `REFERENCE_DOC_GROUP`, `MAX_TEMPLATE_LEVELS` (8), `MAX_PATTERNS_PER_LIST` (20), `MAX_PATTERN_NAME_CHARS` (80), `MAX_TEMPLATE_CHARS` (200), `MAX_MARKER_CHARS` (40), `MAX_DOCUMENT_KEY_CHARS` (200).
- `src/lib/rag/references/validate.ts`: `validateReferenceRuleSet` (static), `checkReferenceRuleSet` (static, then `checkTenantLinePattern` for every pattern: kind `heading` for unit patterns, `boilerplate_line` for reference patterns), `REFERENCE_RULE_FINDING_CODES`, plus helpers `groupFindingsOf` and `patternKindOf` used by `match.ts` for the run-time re-check. Findings are `{ path, code }` only, ordered by path (field order) then by the code list.
- `src/lib/rag/references/match.ts`: `matchReferences`, `matchUnitPatterns`, `cutText`; lanes `ingest` (worker default lane) and `query` (worker query lane). Every pattern is re-checked statically before every worker call; no `new RegExp` in the module.
- `src/lib/rag/references/params.ts`: `referenceKeysParams`, `referenceKeysParamsVersion`, `parseReferenceKeysParams`, `setReferenceKeysParamsForTests`, `ReferenceKeysConfigError`.
- `src/lib/rag/identifiers/probe-worker.ts` (additive): `RunPatternRequest.captureGroups`, `WorkerSpan.groups`, `RunPatternOptions.lane`, `PatternWorkerLane`, `PatternWorkerHandle`, `PatternWorkerFactory`, `MAX_QUERY_LANE_WORKERS` (2), test hooks `setPatternWorkerFactoryForTests`, `patternWorkerQueueState`.
- `scripts/ci/identifier-domain-words.json`: five scan paths appended (`src/lib/rag/references`, `src/lib/rag/terminology/aliases.ts`, `src/app/api/rag/admin/reference-rules`, `src/app/api/rag/admin/reference-aliases`, `tests/rag/references`); no word, phrase or allow entry changed.

### Finding codes (as written, in list order)

`invalid_shape`, `template_too_long`, `template_must_start_with_doc`, `template_bad_placeholder`, `template_duplicate_level`, `template_level_count`, `template_stray_brace`, `invalid_attribute_name`, `no_patterns`, `too_many_patterns`, `name_empty`, `name_too_long`, `duplicate_name`, `duplicate_pattern`, `invalid_flags`, `unknown_group`, `duplicate_group`, `missing_level_group`, `doc_group_not_allowed`, `unit_group_count`, then the tenant-line codes not already listed: `too_long`, `invalid_regex`, `backreference`, `lookbehind`, `nested_unbounded_quantifier`, `matches_empty`, `heading_not_anchored`, `probe_too_slow`. Each is produced by a test case.

Paths: `''` (input not an object), `key_template`, `document_key_attribute` (form `^[a-z][a-z0-9_]{0,39}$`, as 09-06 decision 3), `reference_patterns` / `unit_patterns` (list-level: `invalid_shape`, `no_patterns` for an empty list, `too_many_patterns` above 20), `<list>.<i>` (entry not an object or with an unknown key), `<list>.<i>.name|pattern|flags`. Unknown top-level keys give `invalid_shape` at that key. Both lists need 1 to 20 entries (09-06 decision 4).

### Numbers file as committed (`config/rag/reference-keys.json`)

`schema_version` 1, `ref_list_weight` 2.0, `ref_reserve_slots` 2, `expansion_top_results` 3, `expansion_max_units` 3, `expansion_token_budget` 800, `max_held_keys_per_chunk` 64, `max_cited_keys_per_chunk` 32, `max_doc_key_chars` 200, `max_marker_chars` 40, `max_unit_path_elements` 8, `max_references_per_question` 8, `max_question_chars` 4000, `max_chunk_text_chars` 32768, `lookup_rows_per_reference` 10, `max_aliases_per_tenant` 5000, `import_file_max_bytes` 8388608, `resolve_deadline_ms` 1000, `build_deadline_ms` 3000. N9-1 to N9-5 pinned by `tests/rag/references/rules.test.ts` and the plan's one-liner.

## Worker change existing callers can observe

- A call whose signal aborts while it waits for a slot now returns `{ kind: 'error', error: 'aborted' }` at once and starts no worker, in the default lane too (before, it waited for a slot, then started a worker that the already-aborted signal never terminated until the deadline). A slot granted to a caller whose signal aborted in the same tick is released without a worker.
- Otherwise unchanged: without `captureGroups` the worker data is exactly `{ patterns, inputs, maxSpans }` and spans keep exactly `patternId`, `inputIndex`, `start`, `end` (asserted by recording the real `Worker` constructor). Existing callers pass no lane and use the default lane of four workers. Release now hands the slot directly to the next waiter of the same lane instead of decrement-then-increment (same count, no race window).

## Decisions and deviations

1. **Tracer fixture changed (Rule 1).** The plan's marker shape `[0-9]+(?:\.[0-9]+)*` is refused by the existing 04.2-14 static rule `nested_unbounded_quantifier` (so are the `{0,4}` bounded forms). The validator was not loosened; the fixtures use `[0-9][0-9.]*`, which passes, and outer dots are removed by `normalizeMarker`. Plan 09-09/09-11 docs and examples should use a non-nested marker shape.
2. **TDD order.** Task 1's GREEN commit already carried the complete grammar, normalization, finding list and the params loader, so Task 2's tests (commit 3e6ddc2c) went green on first run; there is no separate Task 2 RED commit. Task 1 and Task 3 had real RED commits (8bb3fb33, 07082ddc).
3. **Queue tests in their own file.** The lane, queue, unit-pattern, re-check, caps and deadline cases are in `tests/rag/references/worker-queue.test.ts` (not appended to `worker-captures.test.ts`), because `worker-captures.test.ts` mocks `node:worker_threads` to record the real constructor while the queue file mocks `probe-worker` and uses a fake factory.
4. **Factory hook shape.** `setPatternWorkerFactoryForTests` takes a factory function `(source, options) => PatternWorkerHandle`; null restores `(s, o) => new Worker(s, o)`.
5. **matchReferences result** carries `dropped` (spans whose unit path was empty after normalization) next to `references` and `skipped`. Error codes: `too_many_inputs` (above 1,000 inputs), `too_many_elements` (above 20,000 elements), `invalid_regex`, `worker_failed`. Spans kept per pattern and input: 64 (`MAX_SPANS_PER_INPUT`); callers apply the per-question and per-chunk caps.
6. **matchUnitPatterns** resolves the level from the captured groups; when the level group did not participate in the match the unit is reported with `marker: null` (the builder counts it).
7. `normalizeMarker` folds a run of dashes between two digits into one `-`; lengths are counted in code points (as `char_length` in SQL and the `u`-flag `{1,40}` of `UNIT_PATH_ELEMENT_RE`).

## Gates run

| Gate | Result |
|------|--------|
| `npx vitest run tests/rag/references tests/rag/patterns/tenant-line-pattern.test.ts tests/rag/identifiers tests/rag/security/layer2-domain-neutral.test.ts` | 10 files, 182 tests passed |
| Importers of probe-worker / tenant-line-pattern / identifier patterns (`tests/rag/retrieval/identifier-query`, `query/glossary-lexical-merge`, `ingest/prepare-chunk-input`, `ingest/tenant-rules-service`, `lexical/resolve-options*`, `api/identifier-patterns`) | 7 files, 157 tests passed |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no type errors |
| N9 one-liner | ok N9-1..N9-5 |
| `check-identifier-domain-words.mjs` + node test | ok (12 files scanned); 4/4 pass |
| `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification` | all ok |
| `npm run lint` | repo-wide 17,011 pre-existing errors (unrelated); touched files: 0 errors, 9 warnings (unused parameter names in type signatures and stubs) |
| Acceptance greps | `captureGroups` in probe-worker 5; `runPatternInWorker` in match.ts ≥1; `new RegExp` in match.ts 0; `MAX_QUERY_LANE_WORKERS` ≥1; `src/lib/rag/references` in scan list 1; `export async function matchUnitPatterns` 1; `"ref_list_weight": 2` 1 |

No DB tests (no table touched). Off equals today: nothing on trunk imports `src/lib/rag/references/`.

## Deferred

- Repo-wide `npm run lint` error count (17k) is pre-existing and out of scope.
- Plans that document example reference/unit patterns (09-09 routes, 09-11 import) should avoid nested quantifier marker shapes such as `[0-9]+(?:\.[0-9]+)*`, which the 04.2-14 rules refuse.

## Owner items

None.
