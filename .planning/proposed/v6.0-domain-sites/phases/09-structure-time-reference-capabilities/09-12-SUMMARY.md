---
phase: 09-structure-time-reference-capabilities
plan: 12
status: complete
requirements: [CAP-07]
branch: exec/09-12
base: e783dca8 (exec/09-09, holds 09-02, 09-03, 09-06, 09-08, 09-09) + merge of exec/09-07 (c4c95f88) = cbfdb0bf (`<start>`)
---

# 09-12 SUMMARY: reference keys at ingestion (CAP-07)

Executed on Opus (Fable at limit), per the owner's model rule. No migration, no SQL against a hosted project, no paid call, no deploy, no PR.

## Commits (RED before GREEN per task)

| Task | RED | GREEN |
|------|-----|-------|
| 1 held keys through the ingest write stage | ab8d5c6a (unit: 12 of 12 failed on assertions; e2e: both modes failed on the empty key table) | b1c070f2 |
| 2 cited keys, resolver, off and no-rules | acca2a58 (10 cited/resolver unit cases and the e2e cited case failed on assertions) | 3f97e278 |
| lint | | 7d64d857 (test only: no unused binding in the child spawn) |

Task 2's RED: the off, no-rules and failing-writer end-to-end cases already passed, because Task 1's indexer part had the switch, the `none` answer and the `try` in place; only the cited cases failed.

## Names consumed (as used)

- 09-02: `loadRagConfig(getRagDeps().ragEnv()).v2.referenceKeys` (effective only with `RAG_PIPELINE=v2`).
- 09-07: `rag_write_reference_keys(p_tenant_key, p_document_id, p_stamp, p_rows, p_first, p_last, p_truncated)` returning `keys_written, keys_removed, state_written`; rows `{ chunk_id, role, ordinal, doc_key, unit_path }`; tables `rag_reference_keys`, `rag_reference_key_state`.
- 09-08: `matchUnitPatterns`, `matchReferences` (lane `ingest`, `{ kind: 'timeout' }`, result `dropped`), `normalizeDocumentKey`, `unitPathElement`, `referenceKeysParams()` (`maxHeldKeysPerChunk`, `maxCitedKeysPerChunk`, `buildDeadlineMs`), `referenceKeysParamsVersion()`; `setPatternWorkerFactoryForTests` (test only, counts worker starts).
- 09-09: `loadReferenceRules(scope, { withAliases: true, signal, client })` (`none | failed | rules`), `getTerminologyAliasMap(scope, { signal, client })` (`{ version, map }`), `resetReferenceRulesCacheForTests` (test only).
- 09-06 (test seeding): `rag_reference_rule_set_upsert`, `rag_reference_rule_set_delete`; `rag_attribute_definition_upsert` for the document-key attribute.

## What was built

- `src/lib/rag/references/build.ts`: `REFERENCE_BUILDER_VERSION = 1`, `assembleReferenceKeys` (pure), `buildReferenceKeys` (worker-driven: distinct path elements in batches of 20,000, chunk texts in batches of 1,000, lane `ingest`, deadline `build_deadline_ms`; `no_rules` without a worker call when both pattern lists are empty; any timeout gives `timeout`; an error answer throws `ReferenceBuildError` with the matcher code), `createDocumentNameResolver`, `tenantReferenceStamp`, `documentReferenceStamp`; types `ReferenceBuildChunk`, `ReferenceKeyRow`, `ReferenceBuildCounts`, `ReferenceBuildOutcome`, `LoadedReferenceRuleSet`, `DocumentNameResolver`, `ReferenceMatchers`, `ElementUnit`.
- `src/lib/rag/ingest/writer.ts`: `ReferenceKeyWrite` and `IngestWriter.writeReferenceKeys(documentId, { stamp, rows, first, last, truncated })` over `rag_write_reference_keys` (tenant from the bound identity, rows through `stripNulDeep`).
- `src/lib/rag/ingest/write-indexers.ts`: `IndexDocumentInput.references?` (absent reads false), seams `loadReferenceRules?`, `loadTerminologyAliases?`, `loadDocumentKey?`; `readReferenceDocumentKeys(db, tenantKey, documentIds, attributeName, signal)`; `REFERENCE_KEYS_PAGE_SIZE` (1,000); `IndexDocumentReport.references` (`outcome`, `counts`, `keysWritten`, `keysRemoved`, `stateWritten`); warning codes `index_references_failed`, `reference_patterns_timeout`; `LookupIndexWriter` gains `writeReferenceKeys`. The reference part runs after the identifier part in its own `try`, on the chunks already read; every module of the part is imported lazily, so the off path loads nothing new.
- `src/lib/rag/ingest/stages/embed-write.ts`: `lookupIndexSwitches` returns `references: v2.referenceKeys`; `indexForLookup` returns early only when all three are off.

## Rules as built

- Held key: per chunk, the path elements the unit patterns match (first pattern in list order wins per element, 09-08); a level met twice gives no held key (`path_conflicts`); unit path in template order; ordinal 0; no held row without a document key (`document_key_missing` is 1 for such a document, 0 otherwise). Section granularity (D-12): at most one held key a chunk today; the cap (`held_capped`) is applied generically.
- Cited key: matcher order (chunk, offset); `docName` set goes through the resolver (ambiguous: not stored, `cited_ambiguous`); no `docName` takes the citing document's key, else `cited_no_document`; deduplicated per chunk on (doc key, unit path); a key equal to the chunk's held key is `cited_self`; above `max_cited_keys_per_chunk` the excess is `cited_capped`; the matcher's `dropped` spans are `doc_only`. `truncated` passed to the writer is `held_capped + cited_capped`.
- Resolver order: imported alias with one key; else a terminology variant with one canonical, which goes through the alias step or stands as the key (two or more canonicals: ambiguous); else the normalized name. Keys and canonicals are re-normalized with `normalizeDocumentKey`. One hop: the builder never reads another document.
- Stamps: `tenantReferenceStamp` = SHA-256 of `canonicalJson({ builder, rule_set_version, rules_digest, aliases_digest, terminology_version, params_version })`; `documentReferenceStamp` = SHA-256 of `canonicalJson({ tenant, doc_key })` (empty string for none). 64 hexadecimal characters, digests only.
- Write: pages of 1,000 rows; first page `first: true`, last page `last: true`; a build with no rows makes one call with both flags. `none` writes nothing; `failed` (rule set), a terminology or attribute read failure, or any writer error warns `index_references_failed`; a worker timeout writes nothing and warns `reference_patterns_timeout` (the document keeps its old state, stale for the rebuild). Never throws unless aborted.
- Logs: the existing `[Ingest] lookup indexing failed` line with the code, the document id and the error class (plus `rpc`/`sqlState` for a writer error). No pattern, alias, key, marker, path, text or stamp in a log line or warning (asserted in the e2e failure case).

## Decisions (stated)

1. Ingest-side switch = effective `V2Config.referenceKeys` (as planned). Documents ingested before the switch, or while it was off, get keys only from `rag:reference-keys rebuild` (09-14). Stated limit.
2. Document key = the rule set's `document_key_attribute`, read with `readDocumentAttributes` and normalized with `normalizeDocumentKey`; a non-string value (an array) reads as no key. Decision under standing authority, owner may overturn.
3. A doubled level gives no held key (`path_conflicts`), as planned.
4. Only the unified pipeline's write stage calls the indexer; legacy writers get keys from the rebuild only. Stated limit.
5. `readReferenceDocumentKeys` takes up to 1,000 ids (the plan's number) and pages them by 500 internally, because `rag_document_attributes_read` (1005) refuses more than 500 ids a call. Decision under standing authority.
6. A terminology map load failure fails the reference part (`index_references_failed`) rather than building without it, because the terminology version is part of the stamp. Decision under standing authority.
7. The xmin proof: publish flips `is_current`/`status` on every chunk (migration 1033), so the xmin right after the chunk write cannot be compared with the row after publish. The e2e test instead re-runs `indexDocumentForLookup({ references: true })` on the published version and asserts every chunk row (id, section path, xmin) unchanged and the same keys written. Deviation from the plan's wording, same property.
8. The e2e test seeds the rule set with an operator admin: tenant A's own user in multi-tenant mode (an operator admin administers its personal tenant, `rag_admin_tenant_keys`), an `admin_users` row in single-tenant mode. The single-tenant run is a child process of the same file (`REFERENCE_KEYS_INGEST_MODE=single-tenant`, `NODE_TEST_CONTEXT` removed so the child is a test run of its own).

## Gates

| Gate | Result |
|------|--------|
| `npx vitest run tests/rag/references/build.test.ts tests/rag/ingest/attribute-identifier-feed.test.ts` | 2 files, 38 passed |
| `node --import tsx --test tests/rag-e2e/reference-keys-ingest.test.mts` (multi-tenant in process, single-tenant in the child) | pass 7, fail 0 (child: pass 6, fail 0) |
| `tests/rag-e2e/phase32-all-off.test.mts` (after `fill-tiktoken-cache.py` and `uv sync --frozen` in rag-sidecar) | pass 14, fail 0 |
| `tests/rag-db/identifier-index.test.mts` | pass 15, fail 0 |
| vitest, importers of writer / write-indexers / embed-write / lookup-backfill, plus `tests/rag/references` and terminology aliases | 39 files, 798 passed, 1 skipped |
| node DB/e2e importers: table-rows 29, attributes-import 27, ingest-tracer 11, ingest-resume 6, reference-keys-writer 14 (both modes), identifier-filter 24, stage-idempotency 10, queued-callbacks-two-tenant 14, phase9-purge 8 | all pass, 0 fail |
| `tests/rag-db/reembed.test.mts` | pass 44, fail 0 |
| smoke tier prechunked (`npm run test-rag -- --out eval/out/09-12 --gates-report-only false_refusal_rate`) | gate PASS, `paired.all_zero == true` |
| smoke tier ingest (`--fixture-mode ingest --out eval/out/09-12-ingest`) | gate PASS, `paired.all_zero == true` |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 `error TS` |
| `npm run typecheck:new` | no type errors |
| check-rag-boundary, check-config, check-language-literals, check-settings-classification, check-identifier-domain-words, check-zod-isolation | all exit 0 |
| eslint on the touched files | 0 errors; warnings are unused parameter names in type signatures and pre-existing ones |
| acceptance greps | buildReferenceKeys 1, documentReferenceStamp 1, `rag_write_reference_keys` in writer.ts 2, `reference_patterns_timeout` 4, `referenceKeys` in embed-write 1, `normalizeIdentifier` in build.ts 0, createDocumentNameResolver 1, `cited_capped` 4, `index_references_failed` 5 |
| `git diff --quiet cbfdb0bf..HEAD -- src/lib/rag/ingest/lookup-backfill.ts src/lib/rag/tables src/lib/rag/identifiers/backfill.ts src/lib/rag/identifiers/cli.ts supabase/migrations` | exit 0 |

`<start>` is cbfdb0bf, the merge of exec/09-07 into exec/09-09 that the branch was set up on (e783dca8 itself does not hold migration 1038).

Not run: the full vitest suite and the full DB suite (executor brief: targeted gates only); they run on the merge train.

## Names plan 09-14 calls

- `indexDocumentForLookup({ writer, scope, documentId, tables: false, identifiers: false, references: true, signal })` (report `references`)
- `tenantReferenceStamp`, `documentReferenceStamp`, `REFERENCE_BUILDER_VERSION`, `buildReferenceKeys`, `createDocumentNameResolver` (`src/lib/rag/references/build.ts`)
- `IngestWriter.writeReferenceKeys`, `ReferenceKeyWrite` (`src/lib/rag/ingest/writer.ts`)
- `readReferenceDocumentKeys(db, tenantKey, documentIds, attributeName, signal)`, `REFERENCE_KEYS_PAGE_SIZE` (`src/lib/rag/ingest/write-indexers.ts`)

## Deferred

- None in scope. Keys for documents ingested before the switch, and for legacy-pipeline documents, come from plan 09-14's rebuild.

## Owner items

None.
