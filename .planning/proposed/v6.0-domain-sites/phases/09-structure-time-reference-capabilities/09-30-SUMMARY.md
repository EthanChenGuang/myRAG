---
phase: 09-structure-time-reference-capabilities
plan: 30
status: complete
requirements: [CAP-10]
branch: exec/09-30
base: 578fc2f8d8b68f6020398b2a066397f7b28bbd94 (ci/merge-train-100e; holds 09-14, 09-15, 09-16, 09-17, 09-22 and main b99a2755)
key-files:
  created:
    - tests/rag-db/phase9-two-tenant.test.mts
  modified:
    - tests/rag-db/access-canary-matrix.test.mts
    - tests/rag-db/v2-two-tenant-matrix.test.mts
---

# 09-30 SUMMARY: two-tenant and access-group sweep of Phase 9 (CAP-10; rules G9-X-2, G9-X-3, G9-X-4)

Executed on Opus. Tests only: no product file, migration, harness module, package, hosted database, paid call or deploy.

## Preconditions found on the base

- Rebuild of plan 09-14: `src/lib/rag/references/rebuild.ts` present (`planReferenceRebuild`, `runReferenceRebuild`).
- Import origin of plan 09-17: `supabase/migrations/1039_effective_dates_import_origin.sql` (slug `effective_dates_import_origin`) present.
- Plan 09-16 was not held back (`09-16-SUMMARY.md`, status complete): the expansion rows were written.

## Commits

| Task | Commit |
|------|--------|
| 1 and 2: `phase9-two-tenant.test.mts` | 69f99c83 |
| 3: canary rows and two-tenant matrix paths | fa2e8193 |

## What was built

### `tests/rag-db/phase9-two-tenant.test.mts` (Tasks 1 and 2)

Parent process, per mode (`multi-tenant`, `single-tenant`), one PGlite database built with `createEmptyFixtureDatabase`; migrations found by slug (`reference_tenant_data`, `reference_key_store`, `effective_dates_import_origin`, `reference_read_functions`, `as_of_valid_chunks`), never by number. Multi-tenant tenants are organisations A and B (`o:` keys, fixed UUIDs, owners as admins); single-tenant is `s:default` with an operator admin. Seeding goes through the phase's writers: attribute definition, `rag_reference_rule_set_upsert`, `rag_reference_alias_upsert`, documents through the Phase 3 writers (begin, write chunks with section paths, `rag_set_document_attributes`, publish), keys through the in-process rebuild of plan 09-14 (`runReferenceRebuild`, which calls `rag_write_reference_keys`). A and B hold the same document key string (`quorvel handbook`) and the same unit paths.

Groups (multi-tenant-only groups are registered only in that mode, so none can show as a skip there; each asserts first that tenant B exists):

| Group | Modes | Negative control |
|-------|-------|------------------|
| Catalog: parsed names include the fixed names; empty `search_path`; no EXECUTE for anon, authenticated, PUBLIC; EXECUTE for service_role; `rag_set_document_effective_dates` SECURITY DEFINER, every other SECURITY INVOKER; a call as anon and as authenticated raises 42501 | both | a GRANT to anon in a rolled-back transaction is seen by the same privilege query |
| Key mode: every function taking `p_tenant_key` raises 22023 for a key of the other mode and a malformed key; digests of both tenants unchanged | both | the own key does not raise (`rag_reference_rules_for`, `rag_reference_key_state_for`) |
| Rebuild: B rebuilt first; A's rebuild (apply semantics) gives A its expected held and cited rows and changes no row of B (digest) | B part multi only; A's expected rows both | B's digest moves when a B row changes in a rolled-back transaction |
| Lookup: A's key returns only A's chunk for the shared key string, B's key only B's; an alias only B holds resolves nothing for A | multi; single counterpart: `s:default` returns its chunk, `o:`/`u:` raise 22023 | B resolves its own alias |
| Keys: `rag_write_reference_keys` with A's key and B's chunk or document raises 42501 and writes nothing; `rag_reference_cited` and `rag_reference_key_state_for` with A's key return no row of B | multi | the same reads with B's key return B's rows |
| Validity: the setter with A's key on B's document raises `not_found`, B's dates unchanged; `rag_as_of_valid_chunks` with A's key and B's chunk ids returns none while B's version is valid on the date | multi | B's own setter call writes; B's own as-of call keeps the ids |
| Purge: `rag_purge_lineage` of A's document removes its key rows, key state and validity; A's other document keeps its keys and state; every row of B unchanged (multi) | both | before the purge each store holds rows of the target |
| Tenant data: A's list, upsert, alias delete and `rag_reference_tenant_data_delete` never return, change or delete B's rows; A's admin naming B lists nothing and is refused `not_admin` on write; `rag_reference_rules_for` with A's key returns A's rule set and aliases only | multi (counterpart: key mode) | B's read holds B's alias and two patterns |

Function list of the catalog group (parsed from the files, 14 plus the setter): `rag_as_of_valid_chunks`, `rag_reference_alias_delete`, `rag_reference_alias_upsert`, `rag_reference_aliases_list`, `rag_reference_cited`, `rag_reference_key_state_for`, `rag_reference_lookup`, `rag_reference_rule_set_delete`, `rag_reference_rule_set_upsert`, `rag_reference_rule_sets_list`, `rag_reference_rules_for`, `rag_reference_tenant_data_delete`, `rag_write_reference_keys`, and `rag_set_document_effective_dates`. The test asserts the seven names fixed in 09-PLAN-INDEX.md are among them.

Child process per mode (`PHASE9_MATRIX_CHILD`): `prepareInProcessEval` with `RAG_PIPELINE=v2`, `RAG_REFERENCE_KEYS=true`, `RAG_LEXICAL_SEARCH=true`; seeds rule set, alias and key rows for A (and B in multi-tenant) with the same key string; posts to the eval route under A's scope and under B's scope; prints one JSON report of counts only. Asserted: `reference_resolve` resolved 1 for A and A's `ref:0` list (the trace `reference.leg.chunk_ids`) holds only A's chunks; under B's scope only B's; an alias only B holds resolves 0 under A's scope and 1 under B's (negative control).

### `tests/rag-db/access-canary-matrix.test.mts` (Task 3)

`PATH_ENV` gains `reference`, `reference_expansion`, `as_of`. A new describe block per mode seeds, inside the test file: attribute definition, rule set and alias (writers, actor the workspace admin), held key rows of each language's restricted child (`quorvel canary`, part 1/2/3), cites rows on the open control chunk naming the three units, validity on each restricted document through the setter (`import`). Cleanup in `after`.

- Per language and mode: `reference` (outsider: no marker, no `ref:0` row, strict `empty`; member-a and admin: the restricted chunk on `ref:0`), `as_of` (outsider: no marker, strict `empty`; member-a and admin: the chunk, with the as-of check's `as_of=2025-06-01` detail), each with a negative control calling the reader with `p_access_all` forced true (`rag_reference_lookup`, `rag_as_of_valid_chunks`).
- Per mode: `reference_expansion` (the control chunk is a candidate and `reference_expand` ran for the outsider; no marker and no `[Referenced context` block; member-a and admin get all three cited units in the context) with its `rag_reference_cited` negative control.

### `tests/rag-db/v2-two-tenant-matrix.test.mts` (Task 3)

`Path`, `PATHS`, `QUERY_OF`, `PATH_ENV` and `PATH_FILTERS` gain `reference`, `reference_expansion`, `as_of` on top of the all-on environment; `seedPhase9References` writes the same rule set, key string and unit for tenants a, b and o inside the test (held on the canary document's chunks, cited from the exact-id chunk). The loop's existing checks (own chunks, documents, parents, images, rerank input; no foreign marker) run for every profile, tenant and scoring; `assertPhase9Path` adds: chat, embed and eval: `reference_resolve` resolved 1 and every `ref:0` row is the caller's own chunk; `reference_expand` ran; the as-of check ran with the date. Voice: the result names neither `reference_lookup` nor `reference_expand` and its chunk ids equal path `all` for the same question (D-41). `TENANT_KEY_FUNCTIONS` gains `rag_reference_lookup`, `rag_reference_cited`, `rag_as_of_valid_chunks`, `rag_reference_rules_for`, `rag_reference_key_state_for` (both the multi-tenant and the single-tenant key-mode loops).

## Gates (all foreground, both modes inside each file)

| File | Result | Time |
|------|--------|------|
| `phase9-two-tenant` | pass 30, fail 0, skipped 0 (multi parent 17, single parent 10, children 2 + 1) | 105 s |
| `access-canary-matrix` | pass 172, fail 0, skipped 0 | 25 s |
| `v2-two-tenant-matrix` | pass 439, fail 0, skipped 0 | 208 s |
| `access-catalog-sentinel` | pass 16, fail 0 | 11 s |
| `phase9-purge` | pass 8, fail 0 | 15 s |
| `purge-store-coverage` | pass 16, fail 0 | 10 s |
| `base-invoker-grants` | pass 6, fail 0 | 34 s |
| `purge-grants` | pass 23, fail 0, skipped 1 (pre-existing single-tenant skip) | 11 s |
| `search-path-empty` | pass 26, fail 0 | 41 s |
| `definer-search-path-pglite` | pass 6, fail 0 | 23 s |
| `schema-equality` | pass 45, fail 0 | 140 s |

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: no errors.
- `check-rag-boundary`, `check-config`, `check-migration-numbers`, `check-language-literals`, `check-settings-classification`: exit 0.
- Mutation checks: the alias negative control of the two-tenant file and the reference negative control of the canary fail when their expectation is inverted (1 and 6 failures), then restored.
- Acceptance greps: `multi-tenant` 11, `single-tenant` 4, migration numbers in the three files 0, `reference_expansion` in the canary 8, `as_of` in the matrix 9; `git diff --name-only 578fc2f8..HEAD` lists only the three test files (plus this SUMMARY).
- `npm ci` ran; `python3 scripts/ci/fill-tiktoken-cache.py` filled the tiktoken cache for the eval route child (environment only). `uv sync` was not needed.

## Deviations

1. **Child tenants are personal (`u:`) keys**, not the parent's `o:` organisations: the eval route resolves its scope from `options.user_id`, as `phase33-two-tenant` does. The parent covers the `o:` keys.
2. **Rule G9-X-2 groups are registered only in their mode** instead of `{ skip }`, so the verify signal (no skipped test in the multi-tenant run) holds; the single-tenant counterparts are separate tests.
3. **Expansion canary is one test per mode**, not per language: the question that makes the open citing chunk top-ranked is the same for all three languages; the test checks all three languages' units (outsider none, member-a and admin each).
4. **Two-tenant matrix reference data is written by direct inserts** for the rule set and attribute definition (the fixture's personal and organisation tenants have no admin of the rule writers); key rows go through `rag_write_reference_keys`. The canary and the parent of the two-tenant file use the writers.
5. **Validity in the canary is cleared by direct UPDATE in `after`**: the setter has no clear path; the restore keeps the later variant tests on the seeded state.

## Owner items

None. No step of this plan needs a live database, vendor, deploy or payment.
