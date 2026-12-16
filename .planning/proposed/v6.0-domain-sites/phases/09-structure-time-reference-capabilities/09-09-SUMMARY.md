---
phase: 09-structure-time-reference-capabilities
plan: 09
status: complete
requirements: [CAP-06]
branch: exec/09-09
base: 942065c7 (exec/09-02) + merges of exec/09-03 (e668b32f), exec/09-06 (70f1a5c9), exec/09-08 (b1b6959c)
---

# 09-09 SUMMARY: reference admin service, loader, routes and live alias map (CAP-06)

Executed on Opus (Fable at limit), per the owner's model rule. No migration, SQL, hosted project, paid call, deploy or PR.

## Commits (RED before GREEN per task)

| Task | RED | GREEN |
|------|-----|-------|
| 1 reference-rules route | 00cd89f4 (14 fail: route module missing) | 5af02b97 |
| 2 test route, aliases route | 08a1b267 (22 fail: route modules missing) | 01746162 |
| 3 loader, alias map, tenant-data delete | b1e5d576 (both files fail: modules missing) | b262deaf |

## Exported (barrel `src/lib/rag/index.ts`, exports only)

- `src/lib/rag/references/service.ts`: `referenceKeysEnabled`, `getReferenceRules`, `saveReferenceRules`, `deleteReferenceRules`,
  `listReferenceAliases`, `importReferenceAliases`, `deleteReferenceAlias`, `testReferenceRules`, `referenceFailureAnswer`,
  `deleteTenantReferenceData`; types `ReferenceAdminInput`, `ReferenceFailure`, `ReferenceLimitName`, `StoredReferenceRules`,
  `ReferenceAliasItem`, `ReferenceAliasCursor`, `ReferenceAliasImportCounts`, `ReferenceTestResult`, `TenantReferenceDataDeleteResult`.
  Not in the barrel (module exports for 09-11/09-12): `storedRulesOf`, `ruleSetInputOf`, `REFERENCE_ALIAS_BATCH`, `REFERENCE_TEST_MAX_ENTRIES`.
- `src/lib/rag/references/load.ts`: `loadReferenceRules`, `invalidateReferenceRules`; types `LoadedReferenceRules`, `LoadReferenceRulesOptions`
  (test hook `resetReferenceRulesCacheForTests`, not in the barrel).
- `src/lib/rag/terminology/aliases.ts`: `getTerminologyAliasMap`; type `TerminologyAliasMap`.

## Routes

- `GET | PUT | DELETE /api/rag/admin/reference-rules`
- `POST /api/rag/admin/reference-rules/test`
- `GET | POST | DELETE /api/rag/admin/reference-aliases`

Each method in the S-6 order: `notFoundUnless(referenceKeysEnabled())`, `admit`, body, strict schema, service, `referenceFailureAnswer`
(wrapped with `jsonNoStore`). `_tenant-data/lib.ts` is not edited. Log lines `[RAG Admin] reference rules read|saved|deleted|tested`,
`[RAG Admin] reference aliases listed|imported|deleted` carry counts and booleans only.

## Switch reader and contract names

- Switch: `loadRagConfig(getRagDeps().ragEnv()).v2.referenceKeys` (field confirmed in the 09-02 SUMMARY; true only with
  `RAG_REFERENCE_KEYS=true` and `RAG_PIPELINE=v2`). No `process.env` read.
- Bodies: `ReferenceRuleSetSchema` (PUT `{ rule_set }`, test route `{ sample, rule_set? }`), `ReferenceAliasSchema` (`alias`,
  `document_key`) from `@/lib/rag-eval/contracts.generated`. `ruleSetInputOf` is the one place that maps the contract onto
  `ReferenceRuleSetInput` (same keys; `flags` defaults to `u`); `document_key` maps to the SQL row key `doc_key`.

## Failure words and answers

`not_admin` 403 `Forbidden`; `not_found` 404; `limit_reached` 409 with `limit` (`reference_patterns`, `unit_patterns`, `aliases`, and
also `rules` for the 64 KiB SQL limit — decision under standing authority, owner may overturn); `invalid_argument` 400
`Invalid request` with `details` (SQL DETAIL field as path, prefixed `rule_set.` or `aliases.`); `invalid_reference_rules` 400 with
`[{ path, message: code }]` (paths prefixed `rule_set.`); `unknown_attribute` 409; anything else 503
`Reference administration is unavailable`. An aborted request signal rethrows instead of answering 503.

## Decision 4 (stated limit)

GET carries the rule set, `version`, `rules_digest`, `aliases_digest`, `alias_count` and `updated_at`; no stale-key count (09-12 key
stamp, 09-14 rebuild report). `aliases_digest` and `alias_count` come from a second read, `rag_reference_rules_for(p_with_aliases=false)`,
made only after the actor-checked `rag_reference_rule_sets_list` returned a row.

## Decision 5 (organization delete path)

`deleteTenantRuleData` (`src/lib/rag/ingest/rules/tenant-delete.ts`) now calls, after a successful `rag_tenant_rule_data_delete` (the
42883/PGRST202 case included), `deleteTenantReferenceData(tenantKey, { signal, client: db })` on the same ingest client, which calls
`rag_reference_tenant_data_delete(p_tenant_key)`. Calls in order: `rag_tenant_rule_data_delete`, then `rag_reference_tenant_data_delete`.
A failed reference delete answers `{ ok: false, reason: 'unavailable' }` (route 503, organization kept); the `deleted` map stays the rule
data's. No reference call after a failed rule-data delete. 42883/PGRST202 on the reference delete read as nothing to delete. The tenant's
cached rule set is invalidated in every case. `src/app/api/organizations/[id]/route.ts`, `tests/rag-db/phase33-purge.test.mts` and
`tests/routes/organizations-delete-rule-data.test.ts` are unchanged and pass.

## Other choices (decisions under standing authority, owner may overturn)

- Loader cache: LRU by tenant (256 tenants), each tenant holding a plain and an aliases entry; 60 s, failure 5 s, generation counter.
- Loader re-check: `validateReferenceRuleSet` on the stored rules; findings on `<list>.<i>…` drop that entry (`droppedPatterns`); any
  other finding (template, attribute, list shape) makes the load `failed`. A list may become empty after drops.
- Test route: unit `line` is the zero-based line index of the sample split on `\r?\n`; a worker timeout or error answers 503
  (only counts logged). `key` is `renderReferenceKey(template, doc, unit_path)`, null without a document name.
- Alias import: rows normalized and de-duplicated before batching; `stored_after = stored_before (first batch) + inserted`; `ambiguous`
  is summed per batch. Alias GET default limit 500 (the SQL default); `after_alias` and `after_document_key` must come together.
- Alias map: the workspace-wins rule is re-implemented in `aliases.ts` (non-translation half of `effectiveEntries`, same
  `normalizedVariants`), because `lexicon.ts` exports neither and must not be edited; a test checks both agree on one fixture.

## Gates (2026-12-07, local)

| Gate | Result |
|------|--------|
| `npx vitest run tests/rag/references tests/rag/terminology tests/rag/admin/phase33-routes.test.ts tests/routes/organizations-delete-rule-data.test.ts` | 26 files, 459 passed, 8 skipped (pre-existing) |
| `npx vitest run tests/rag/references tests/rag/admin/phase33-routes.test.ts tests/api/identifier-patterns.test.ts` (Task 2) | 7 files, 178 passed |
| `node --import tsx --test tests/rag-db/phase33-purge.test.mts` (both modes) | 16 pass, 0 fail |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 `error TS` |
| `npm run typecheck:new` | no type errors |
| check-rag-boundary, check-config, check-language-literals, check-settings-classification, check-identifier-domain-words (21 files), check-zod-isolation | all exit 0 |
| eslint on every touched file | 0 errors, 5 warnings (unused names in test fakes' type signatures) |
| acceptance greps | notFoundUnless 3/3/1; no `@/lib/rag/references` import in routes; `saveReferenceRules`, `testReferenceRules`, `getTerminologyAliasMap` (==1) in the barrel; `rag_reference_rules_for` in load.ts; `loadEffectiveDictionary` in aliases.ts; `deleteTenantReferenceData` in tenant-delete.ts |
| `git diff --quiet <merge-base main> -- lexicon.ts _tenant-data/lib.ts organizations/[id]/route.ts phase33-purge.test.mts organizations-delete-rule-data.test.ts` | clean |
| frontend gate | SKIP: nothing under `scripts/config-ui/`, `src/components/` or non-API `src/app/` changed |

Not run: the full vitest suite and the smoke tiers (no retrieval, ingestion or golden file changed; nothing on trunk calls the new
modules except the organization delete path). Repo-wide `npm run lint` not run (pre-existing repo-wide error count, see 09-08).

## Deferred

- None in scope. Plans 09-11/09-12/09-13 consume `loadReferenceRules` (09-12 passes the ingest client via `client`) and
  `getTerminologyAliasMap`.

## Owner items

None.
