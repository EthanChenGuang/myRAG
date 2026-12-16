# Plan 09-03 summary: the contracts of the run, regenerated once

Closed 2026-12-07 on branch `exec/09-03`, cut from `plan/phase-09` at 8609f6dc. Requirements CAP-04, CAP-05, CAP-06, CAP-08 (contract side). Executed inline by one session, per the quota-save rule (no executor subagent); no paid call, no migration, no SQL, no hosted project, no Phase 10 file. `src/lib/rag/query/filters.ts`, `09-GATES.md` and `checks/` are unchanged.

## Hand-off lines

phase 9 contracts: delivered by plan 09-03 at b7967245 (code head, before this summary)
regeneration: `npm run gen:schemas` leaves no diff on `rag-sidecar/schemas`, `src/lib/rag-eval/contracts.generated.ts`, `tests/fixtures/contracts/samples.json`; later plans regenerate nothing
interim refusal 1 (G9-OFF-3): eval run request with `retrieval_filters.as_of` keeps the unrecognised-key 400; plan 09-19 makes `asOf` known
interim refusal 2 (G9-OFF-3): manifest row with any own key `effective_from`, `effective_to`, `version_label` is refused `manifest_schema`; plan 09-20 makes it conditional on RAG_IMPORT_VALIDITY
default bytes: `tests/rag/ingest/settings-snapshot.test.ts` passed unchanged (a default snapshot keeps its sixteen keys)

## Commits (RED before GREEN in every task)

| Task | RED | GREEN |
|------|-----|-------|
| 1 `as_of` | 655e0585 (model, regenerated files, Python and route tests; route test fails: the request ran with status 200) | 767643bd (one mapping line in `toFilterBody`) |
| 2 validity fields | a8235761 (models, regenerated files, tests; `listSource` test fails: rows yielded instead of refused) | 281246ec (the unconditional refusal in `parseManifestLine`) |
| 3 tenant file, trace block | 3598ded7 (classes declared without limits or validators, nothing exported, generated files unchanged; 45 cases fail on assertions) | b7967245 (limits, validators, exports, samples, regenerated files) |

Every commit that changed an exported model carries the regenerated files; a second `npm run gen:schemas` after each GREEN left no diff.

## Models and fields

- `RetrievalFilters.as_of: date | None` (`retrieval.py`): optional, left out when None, no default in the schema; a `model_validator` refuses it together with `versions` (`as_of and versions exclude each other`); a non-calendar date is refused. Regenerated into the schemas of `RetrievalFilters`, `RagRunRequest`, `GoldenItem`, `Baseline`, `EvalReport`, `RunManifest`; Zod key `as_of: z.string().date().optional()`.
- `ImportValidity` (new, exported, `parse_eval.py`): `effective_from`, `effective_to` (dates), `version_label` (1 to 40 characters, not blank after trimming, no control character: the `documents.version_label` limit of `effective-dates.ts`); each left out when None; at least one field; order rule `effective_from <= effective_to`. Shared helpers `_check_version_label`, `_check_validity_order`.
- `BackfillManifestEntry`: the same three optional fields, each left out when None, with a second `model_validator` for the order rule; a row without them dumps exactly as before.
- `JobSettingsSnapshot.import_validity: ImportValidity | None` (`queue.py`): declared `default=None, exclude_if, json_schema_extra=omit_none_schema` (planner decision 2): the schema has no `default` and the key outside `required`; the Zod key is `.optional()` with no `.default(null)`, so a parsed snapshot without it gains no key. Comment: written only by a run with RAG_IMPORT_VALIDITY effective (plan 09-20); an older sidecar rejects it, so the sidecar image goes first (step S33-4). Also regenerated into `IngestionJob.schema.json`.
- `references.py` (new module): `ReferencePattern` (name 1 to 80, pattern 1 to 200, flags `u` or `iu`, default `u`, no back-reference via `has_backreference`); `ReferenceRuleSet` (`key_template` 1 to 200: `{doc}` first, then one to eight distinct levels matching `^[a-z][a-z0-9_]{0,23}$`, never `doc`, balanced braces; `document_key_attribute` matches `ATTRIBUTE_KEY_PATTERN`; `reference_patterns` and `unit_patterns` 1 to 20 each with unique names; reference patterns name only `doc` and template levels and at least one level; unit patterns start with `^` and name exactly one group, a level); `ReferenceAlias` (`alias`, `document_key`: 1 to 200 characters, not blank, the `\S` pattern also lands in the Zod schema); `TenantReferenceFile` (`schema_version` 1, optional `rule_set` left out when None, `aliases` at most 5000, no exact duplicate pair; one alias with two keys is accepted). Named groups are read by `named_groups`, which recognises `(?<name>` and skips escapes, character classes, `(?<=` and `(?<!`. No field of the four models names a tenant (asserted).
- `TraceReference` (`eval_run.py`, nested): `resolve` (`matched`, `resolved`, `unresolved`, `ambiguous`, `doc_only`, `capped` counts; `timed_out` left out when false), optional `leg` (`chunk_ids` at most 50, ids 1 to 128 characters; `leg_only`, `reserved` counts; `stood_down` code word `^[a-z][a-z0-9_]{0,63}$`, left out when None), optional `expansion` (`appended_chunk_ids` at most 10, `appended_tokens`, `budget_tokens`); `extra="forbid"` everywhere. `RagTrace.reference` is optional and left out when None, next to `attribute_filter`.

Exported (schema file, Zod const, minimal sample and a variant each): `ImportValidity`, `ReferenceRuleSet`, `ReferenceAlias`, `TenantReferenceFile`. Nested only: `ReferencePattern`, `TraceReference`. New variants: `RetrievalFilters:as_of`, `ImportValidity:full`, `ImportValidity:label_only`, `JobSettingsSnapshot:import_validity`, `BackfillManifestEntry:validity`, `ReferenceRuleSet:full`, `ReferenceAlias:second`, `TenantReferenceFile:full`, `RagTrace:reference`. Sample values are neutral (levels `part` and `item`, document key `alpha-ledger`, label `edition two`; D-25). No `rag-sidecar/tests/test_contract*.py` lists models by name, so none was edited.

## The two interim refusals

- `src/app/api/internal/rag/run/route.ts` `toFilterBody`: `if (input.as_of != null) body.asOf = input.as_of;`. `parseRetrievalFilters` does not know `asOf`, so the request answers 400 `Invalid request data` with a detail naming the key and `runRetrieval` is never called (legacy and v2, and with `versions` too). Plan 09-19 owns the body key.
- `src/lib/rag/ingest/backfill/sources.ts`: module constant `IMPORT_VALIDITY_KEYS`; `parseManifestLine` returns `manifest_schema` for a plain object with any of the three own keys, whatever the values (a null value too), before the schema parse. Nothing about the row is logged. Plan 09-20 makes it conditional on RAG_IMPORT_VALIDITY.

## Gates (2026-12-07, local only)

| Gate | Result |
|------|--------|
| `npm run gen:schemas` then `git diff --exit-code` on the three generated paths | clean after every task |
| sidecar `pytest -q tests/test_phase9_contracts.py` | 81 passed |
| sidecar task lists (contract export, retrieval, golden, ingest contracts, ingest clients, cache keys) | 165 and 239 passed |
| sidecar full `pytest -q tests/` | 4879 passed, 17 skipped (rerun; see Deferred) |
| vitest: the three new files, `eval-route-attribute-filter`, `v2-contract-types`, `eval-trace-config`, `trace/eval-trace-languages`, `backfill-manifest-attributes`, `ingest/settings-snapshot` (unchanged), `ingest/backfill-inventory`, and the contract-parity files `contracts`, `ingest-contracts`, `ingest-queue-contracts`, `phase32-ingest-contracts`, `phase33-contracts`, `eval-harness`, `query-additions-contracts`, `golden-review-contracts`, `release-carry-contract` | 18 files, 926 passed |
| vitest importers of the touched route, `sources.ts` and the changed Zod schemas (31 files: every `eval-route-*`, `eval-answer-sentinel`, `entrypoints-call-pipeline`, `degrade`, ingest ledger and job-status tests, `trace-languages`, `v2/search-backend` and others) | 31 files, 368 passed |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | exit 0, 0 `error TS` lines |
| `npm run typecheck:new` | no type errors |
| check-zod-isolation, check-rag-boundary, check-config, check-language-literals, check-settings-classification | all exit 0 |
| eslint on the four touched TypeScript files | 1 error, pre-existing (see Deferred), 9 warnings |

Not run: the smoke tiers (the plan names them as the gate of 09-19 and 09-20, not this plan) and DB tests (no table touched). `tests/rag-e2e/backfill-run.test.mts` and `tests/rag-db/backfill-inventory.test.mts` import `sources.ts` but write no validity key, so the refusal cannot change them; they were not run (sidecar-spawning e2e and DB tiers).

## Deferred

- Pre-existing eslint error at `src/app/api/internal/rag/run/route.ts` line 1402 (line 1399 on the base): `'_alsoIn' is defined but never used` (`@typescript-eslint/no-unused-vars`). Not introduced by this plan.
- The first full sidecar pytest run had 38 failures, among them `tests/test_ingest_escalation.py`; that file passed alone (43 passed) and the full rerun passed (4879 passed). Looks order- or timing-dependent; not traced further.

## Owner items

None. The plan is autonomous; no paid step, no live step.
