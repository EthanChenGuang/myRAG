---
phase: 09-structure-time-reference-capabilities
plan: 11
status: complete
requirements: [CAP-06]
branch: exec/09-11
base: e783dca8 (exec/09-09, contains 09-02, 09-03, 09-06, 09-08)
---

# 09-11 SUMMARY: `rag:references` report-first import and export (CAP-06)

Executed on Opus (Fable at limit), per the owner's model rule. No migration, SQL, hosted project, paid call, deploy or PR. Paid spend $0.

## Commits

| Step | Commit |
|------|--------|
| RED: `tests/rag/references/transfer.test.ts` alone (28 failing: modules missing) | 7d347ec6 |
| GREEN: `src/lib/rag/references/transfer.ts`, `src/lib/rag/references/cli.ts`, `package.json` script line (same commit, hot-file rule) | 2d24199e |

Both plan tasks landed in one RED/GREEN pair: the test file covers the behaviour blocks of Task 1 and Task 2 together (decision under standing authority, owner may overturn).

## Contract names used

`TenantReferenceFileSchema` / `TenantReferenceFile` (`schema_version` 1, optional `rule_set`, optional `aliases` of `{ alias, document_key }`, at most 5,000), `ReferenceRuleSet`, `ReferenceAlias` from `src/lib/rag-eval/contracts.generated.ts`. Rule set converted with `ruleSetInputOf` (09-09); size cap `referenceKeysParams().importFileMaxBytes` (8 MiB); alias cap `maxAliasesPerTenant` (5,000).

## Report lines (prefix `[RAG References]`)

- `tenant <12 hex of sha256(tenant key)>`
- `rule set: create | replace | unchanged (reference patterns <n>, unit patterns <n>, levels <n>)` or `rule set: not in file`
- `aliases in file: rows <n>, aliases <n>, with two or more document keys <n>` (after normalization; duplicate pairs counted once)
- `aliases: new <n>, existing <n>, stored before <n>, stored after <n>, ambiguous <n>` (dry run of the alias writer; omitted when the file has no alias)
- `report only, nothing written; run again with --apply to write` (exit 2), or `rule set written: version <n>`, `aliases written: <k> of <n> batches, stored after <n>`, `done` (exit 0)
- midway: `failed at alias batch <i> of <n>: <reason>; <k> of <n> alias batches landed` plus the rerun sentence (exit 1)
- export: `exported: rule set <0|1>, aliases <n>`; `nothing to export: ...; no file was written`

## Refusal codes (exit 3, `<path>: <code>`, never text)

`file_too_large`, `invalid_json`, Zod issue codes (`unrecognized_keys`, `invalid_literal`, `too_big`, ...), `checkReferenceRuleSet` finding codes under `rule_set.` (e.g. `rule_set.reference_patterns.0.pattern: backreference`), `rule_set.document_key_attribute: unknown_attribute` (no `code` or `text` definition of the tenant, read with `listAttributeDefinitions`), `aliases.<i>.alias: invalid_alias`, `aliases.<i>.document_key: invalid_document_key`, `aliases: aliases_over_limit` (dry-run stored after > 5,000). Export: `export_too_large` (exit 1).

## Exit codes

0 done, 1 failed (unavailable, interrupted, midway refusal), 2 report only, 3 file refused, 64 usage (flags, switch off, refused tenant, unreadable file, refused output path, `actor refused` on SQL `not_admin`). Switch off: `SWITCH_OFF_LINE` = `[RAG References] RAG_REFERENCE_KEYS is off: rag:references needs RAG_REFERENCE_KEYS=true with RAG_PIPELINE=v2; nothing was read or written`, checked before any tenant check, file read or RPC.

## Choices (decisions under standing authority, owner may overturn)

- Alias apply is done by calling `importReferenceAliases` once per batch of at most `REFERENCE_ALIAS_BATCH` (1,000) normalized rows, so the command can say how many batches landed; the dry run is one call (the service batches inside it).
- No alias write when the dry run reports `new 0`; no rule-set write when `unchanged` (second identical run writes nothing).
- The attribute check runs only when the file has a rule set; a file without aliases prints no `aliases:` dry-run line.
- SQL `rag_reference_rule_sets_list` answers empty for a non-admin, so a refused actor shows at the first write or alias dry run (`not_admin` -> exit 64).
- Export omits `rule_set` when none is stored and `aliases` when empty; aliases sorted by alias then document key; pages of 1,000 through `listReferenceAliases`; validated with the contract and the size cap before `writeFile` with `O_CREAT|O_EXCL`, mode 0600.

## Gates (2026-12-07, local)

| Gate | Result |
|------|--------|
| `npx vitest run tests/rag/references tests/rag/ingest/rules-cli.test.ts` | 165 passed (transfer.test.ts 28/28) |
| `npm run rag:references -- import` | prints usage, exit 64 |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 `error TS` |
| `npm run typecheck:new` | no type errors |
| check-rag-boundary, check-config, check-language-literals, check-settings-classification, check-identifier-domain-words, check-zod-isolation | all exit 0 |
| eslint on the three touched files | 0 errors, 3 warnings (unused names in the test fake's `then` type signature, same pattern as 09-09) |
| `package.json` diff vs base | one added line |

Not run: full vitest suite, smoke tiers, DB tests (no table, migration, retrieval or ingestion path touched), repo-wide `npm run lint` (pre-existing repo-wide errors, see 09-08).

## Deferred

None.

## Owner items

None. Plan 09-33 runs this command live as write run W-33-1.
