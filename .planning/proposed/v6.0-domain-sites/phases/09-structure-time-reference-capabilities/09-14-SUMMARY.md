---
phase: 09-structure-time-reference-capabilities
plan: 14
status: complete
requirements: [CAP-07]
branch: exec/09-14
base: 90393042fe20ecf5de69801796ffc561280e68f9 (origin/ci/merge-train-100d as named by the dispatcher; holds the SUMMARYs of 09-06, 09-07, 09-08, 09-09, 09-11, 09-12)
---

# 09-14 SUMMARY: `rag:reference-keys -- rebuild`, report first (CAP-07)

Executed on Opus. No migration, no SQL against a hosted project, no `--apply` on a hosted database, no paid call, no deploy, no PR. The live run is write run W-33-2 of plan 09-33 (D-21, D-22), the owner's step after the dry-run report.

## Commits (RED before GREEN per task)

| Task | RED | GREEN |
|------|-----|-------|
| 1 report, parser, switch, exit 2 | c2a1d47f7 (20 of 24 cases failed on assertions against stub exports; the script line landed with the stub CLI file) | f4954ebb3 |
| 2 apply, resume, interrupt, timeout, no-rules clear, isolation | 024f672e2 (16 cases failed on assertions against the stub `runReferenceRebuild`) | 9f433579e |

## Names consumed (as used)

- 09-07: `rag_reference_key_state_for(p_tenant_key, p_after, p_limit)`, paged at 1,000 by document id; columns read: `document_id`, `is_current`, `stamp` (NULL without a state row). Writer contract: `rag_write_reference_keys` through `IngestWriter.writeReferenceKeys`; one call with `rows: []`, `first: true`, `last: true` records a document with no keys and removes every key it held.
- 09-08: `referenceKeysParams().buildDeadlineMs`, `referenceKeysParamsVersion()`.
- 09-09: `referenceKeysEnabled()`, `loadReferenceRules(scope, { withAliases: true, client })` (cache invalidated for the tenant first), `getTerminologyAliasMap(scope, { client })`.
- 09-12: `indexDocumentForLookup` with `references: true` (`tables` and `identifiers` false), its seams `loadReferenceRules`, `loadTerminologyAliases`, `loadDocumentKey`; `tenantReferenceStamp`, `documentReferenceStamp`, `REFERENCE_BUILDER_VERSION`, `readReferenceDocumentKeys` (rule set's `document_key_attribute`), `createIngestWriter`.
- 09-11: the `rag:references` script line is unchanged; `rag:reference-keys` sits beside it.

## What was built

- `src/lib/rag/references/rebuild.ts`: `planReferenceRebuild`, `referenceRebuildReportLines`, `runReferenceRebuild`, `NO_RULES_STAMP`, `DEFAULT_REFERENCE_REBUILD_BATCH_SIZE` (50), `MAX_REFERENCE_REBUILD_BATCH_SIZE` (500), `REFERENCE_REBUILD_LISTING_PAGE` (1,000), `EXIT_REFERENCE_REBUILD_INTERRUPTED` (130), `ReferenceRebuildError` (code and RPC code only), seams `ReferenceRebuildDeps` (`loadRules`, `loadTerminology`, `readDocumentKeys`, `indexDocument`).
- `src/lib/rag/references/rebuild-cli.ts`: `USAGE`, `parseReferenceRebuildArgs`, `SWITCH_OFF_LINE`, `main`, direct-run block (`.env.local`, SIGINT/SIGTERM to an abort controller). Database client: `getIngestDeps().db()`; tenant: `backfillScope`.
- `package.json`: `"rag:reference-keys": "tsx src/lib/rag/references/rebuild-cli.ts"`.
- `tests/rag-db/reference-rebuild.test.mts`: parser cases, then the command against PGlite in both deployment modes in one process.

## Rules as built

- The plan loads the rule data once, then pages the listing. With a usable rule set the expected stamp is `documentReferenceStamp(tenantReferenceStamp(rule set version, rules digest, aliases digest, terminology version, params version), document key)`. A document is stale when it has no state row or its stamp differs. Without `--all` only stale documents are targets; with `--all` every listed document is.
- No usable rule set (none stored, or every pattern dropped by the load re-check): a document with a state row whose stamp is not `NO_RULES_STAMP` is stale; a document without a state row is up to date and is never written, even with `--all`. `--apply` makes one writer call per target with no rows and `NO_RULES_STAMP`.
- The run passes the plan's rule data, terminology map and per-document key to the indexer, so the stamp written is the stamp the plan compared with. Per document: `reference_patterns_timeout` counts a timeout, `index_references_failed` counts a failure; either leaves the old state (stale) and makes the run exit 1 after the other documents.
- Interrupt: the operator signal is checked before each document. The indexer and writer get their own signal that is never aborted, so a document's writer calls are never cut. An interrupt prints the cursor of the last finished batch (or says run again when no batch finished) and exits 130.
- Only the listing, the attribute read, the indexer's chunk read and the key writer are called. No parser, embedding, chunk writer, `rag_set_document_fields` or `documents`/`document_chunks` update (test: chunk `xmin` and `documents` row digests unchanged, no write RPC in the recorded calls, ingest deps' embedder fakes throw).

## Report lines (prefix `[RAG Reference Keys]`, verbatim forms)

```
[RAG Reference Keys] tenant <12 hex> rebuild report[ (after <documentId>)]
[RAG Reference Keys] rule set present|absent
[RAG Reference Keys] documents <n> (current <n>, superseded <n>)
[RAG Reference Keys] stale <n>
[RAG Reference Keys] up to date <n>
[RAG Reference Keys] without document key <n>
[RAG Reference Keys] to rebuild <n> (stale documents|every listed document, --all)
[RAG Reference Keys] worker time bound <s> s (to rebuild <n> x 2 x build deadline <ms> ms)
[RAG Reference Keys] report only: nothing was written; run again with --apply to rebuild
[RAG Reference Keys] nothing to rebuild
[RAG Reference Keys] tenant <12 hex> batch <i>: documents <n>, held <n>, cited <n>, timeouts <n>, failed <n>, cursor <documentId>
[RAG Reference Keys] tenant <12 hex> done: documents rebuilt <n>, held <n>, cited <n>, cited capped <n>, without document key <n>, timeouts <n>, failed <n>
[RAG Reference Keys] tenant <12 hex> interrupted; resume with --resume-after <documentId>
```

The worker time bound is the number of targets (stale, or all listed with `--all`) times 2 times `build_deadline_ms`, in seconds; it is 0 without a rule set (no worker call). Step S33-3 of plan 09-33 reads it.

## Exit codes

0 done; 1 failed (database error, a document that failed or timed out, tenant check unavailable); 2 stopped after the report; 64 usage (bad arguments, switch off, refused tenant); 130 interrupted.

## Decisions (stated)

1. One subcommand, `rebuild`; `--tenant` required.
2. Contract of `attributes/cli.ts` (report first, exit 2, 64 usage); keyset batches and 130 from `lookup-backfill.ts`.
3. `--batch-size` counts documents, 1 to 500, default 50.
4. `NO_RULES_STAMP` = SHA-256 of `canonicalJson({ label: 'reference-keys-no-rules', builder: REFERENCE_BUILDER_VERSION })`; only this command writes it.
5. A stored rule set whose pattern lists are both empty after the load re-check is treated as no rule set, because the indexer writes nothing for it (`no_rules`) and its documents would otherwise stay stale forever. Decision under standing authority.
6. Without a rule set, `--all` still writes only documents that have a state row ("documents without a state row stay as they are"). Decision under standing authority.

## Deviations

- Base: origin/ci/merge-train-100d had moved to 202d06220 when fetched; the branch was cut from the sha the dispatcher named (90393042, an ancestor of that tip), as instructed.
- Timeout seam: `indexDocumentForLookup` exposes no matcher seam, so the timeout case uses `ReferenceRebuildDeps.indexDocument` (a wrapper of the real indexer answering the indexer's timeout report for one document) instead of a matcher seam. Same property: counted, old state kept, stale, exit 1.
- Tenant key check in the parser uses a local regex equal to `isTenantKey`'s, so the parser imports no app module before parsing.
- Tests seed documents with the Phase 3 writers and set the document key with `rag_set_document_attributes` before publish; the key-change case uses the Phase 3.3 import function `rag_import_document_attributes`.

## Gates

| Gate | Result |
|------|--------|
| `node --import tsx --test tests/rag-db/reference-rebuild.test.mts tests/rag-db/search-path-empty.test.mts` (both deployment modes in the first) | pass 68, fail 0, skipped 2 (the two tenant-B cases are multi-tenant only) |
| `npx vitest run tests/rag/references tests/rag/ingest/attribute-identifier-feed.test.ts` | 11 files, 200 passed |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 `error TS` |
| `npm run typecheck:new` | no type errors |
| check-rag-boundary, check-config, check-language-literals, check-settings-classification, check-identifier-domain-words | all exit 0 |
| eslint on the three touched files | 0 errors (warnings: parameter names in type signatures) |
| script line check (`node -e ... scripts['rag:reference-keys']`) | ok |
| acceptance greps | script line 1, planReferenceRebuild 1, exit-codes line 1, runReferenceRebuild 1, NO_RULES_STAMP 1, `nothing to rebuild` 1, embedding/parser/stage/chunker/captioner imports 0 |

Not run: the full vitest and DB suites (targeted gates per the executor brief; the merge train runs them). No SQL changed, so the tenant-mode DB block was limited to this plan's test and `search-path-empty`.

## Operator actions

- W-33-2 (plan 09-33): owner runs `npm run rag:reference-keys -- rebuild --tenant <key>` (dry run), reads the worker time bound, then `--apply`.

## Deferred

None.
