---
phase: 09-structure-time-reference-capabilities
plan: 10
subsystem: rag-db
tags: [reference-lookup, reference-cited, access-groups, version-scope]
requirements: [CAP-08, CAP-09]
key-files:
  created:
    - supabase/migrations/1040_reference_read_functions.sql
    - tests/rag-db/reference-lookup.test.mts
    - tests/rag-db/reference-cited.test.mts
---

# Plan 09-10 Summary: reference read functions

Executed on Opus (Fable at limit), per the owner's model rule. Branch `exec/09-10`, cut from `exec/09-06` (70f1a5c9, on `plan/phase-09` 8609f6dc) with `exec/09-07` (c4c95f88) merged in (5e65774b6).

## Number claim and scan

- **Claimed number: 1040.** Scan: `git fetch origin`, then `git ls-tree` of `supabase/migrations/` on every origin ref for 1039 to 1049. Present: 1039 (`exec/09-17`), 1042 (`ci/merge-train-97`), 1043 (`ci/merge-train-98`); 1040 and 1041 free. 1040 sorts after 1037 (role 1) and 1038 (role 2). Placeholder pushed at once (2345c5255); the orchestrator was told. `check-migration-numbers` ok.

## Signatures and result columns (as created)

- `rag_reference_lookup(p_tenant_key text, p_refs jsonb, p_limit integer, p_version_scope jsonb DEFAULT NULL, p_effective_on date DEFAULT NULL, p_document_ids uuid[] DEFAULT NULL, p_chunking_override jsonb DEFAULT NULL, p_identifiers_norm text[] DEFAULT NULL, p_access_keys text[] DEFAULT NULL, p_access_all boolean DEFAULT false)` returns `ref_index integer, match_kind text, match_depth integer, doc_key text, unit_path text[]`, then the hit columns.
- `rag_reference_cited(p_tenant_key text, p_chunk_ids uuid[], p_limit integer, p_version_scope jsonb DEFAULT NULL, p_effective_on date DEFAULT NULL, p_document_ids uuid[] DEFAULT NULL, p_chunking_override jsonb DEFAULT NULL, p_identifiers_norm text[] DEFAULT NULL, p_access_keys text[] DEFAULT NULL, p_access_all boolean DEFAULT false)` returns `citing_chunk_id uuid, cite_ordinal integer, match_kind text, match_depth integer, doc_key text, unit_path text[]`, then the hit columns.
- Hit columns (both): `chunk_id, document_id, content, metadata, chunk_index, doc_type, language, parent_id, section_path, chunk_kind, document_filename, document_created_at, document_metadata, document_content_preview (left(d.content, 200)), dup_cluster_id, is_current, document_version (d.version)`.
- Both: plpgsql, STABLE, SECURITY INVOKER, `SET search_path = ''`, `#variable_conflict use_column`, one overload, REVOKE from PUBLIC/anon/authenticated and GRANT to service_role on the exact signature. No 0410 row, no allow-list entry.

## Order of statements and limits

Tenant assertion; `access_scope_required` (42501) without keys under enforcement; `access_keys_empty` (22023) for an empty or NULL-holding key array; then arguments (22023, fixed messages naming the argument): limit 1..50; lookup `p_refs` an array of 1..8 objects with exactly `names` (1..8 strings of 1..200 characters) and `unit_path` (1..8 elements matching the 1038 element rule `^[a-z][a-z0-9_]{0,23}=[^=[:cntrl:]]{1,40}$`); cited `p_chunk_ids` 1..10 ids, no NULL; identifiers at most 100; the chunking override validated as `hybrid_search_chunks` does; the version scope parsed word for word as `rag_table_lookup` does. The precheck raises 55000 `1040: apply the reference tenant data and key store migrations first` unless both tables, `rag_version_history_ok`, `rag_version_period_ok` and `rag_access_enforced` exist.

## Resolution rule as implemented

- **Predicate block:** copied from `rag_table_lookup` (0936) unchanged (tenant on chunk and document, `c.status IN ('ready','variant')`, `d.status = 'ready'`, access on chunk and document, current or history through `rag_version_history_ok`, the effective-profile test, the identifier fragment with both marker comments, the period through `rag_version_period_ok`), plus `p_effective_on` (chunk effective dates) and `p_document_ids`. The `eff` CTE puts the override first, then the active profile, then `legacy` (the 1026 rule). Key and alias rows carry `tenant_key = p_tenant_key`.
- **Lookup, per reference:** candidate keys = the names plus the `doc_key` of the tenant's alias rows whose `alias_norm` is one of the names; visible = holds rows of those keys whose chunk and document pass the block; the reference resolves only when visible rows carry exactly one `doc_key` (none or two: no row; a restricted document's rows are invisible, so they count for nothing). Tier: rows whose path equals the asked path (`exact`); else the rows of the longest proper prefix that has rows (`ancestor`); else rows whose path starts with the asked path (`descendant`). One row per chunk (shortest matching path), ordered by `chunk_index`, chunk id, at most `p_limit` per reference; `ref_index` is the 0-based position.
- **Cited:** citing chunks are the ids of `p_chunk_ids` that pass the block; their `cites` rows in the order of `p_chunk_ids`, then ordinal; each cite resolved within its own document key (no alias) to `exact`, else the deepest `ancestor` rows (no descendants); targets that are in `p_chunk_ids` or already returned are skipped; at most `p_limit` rows in total.
- **One-day range (D-35):** no `p_as_of` and no other mechanism; `{ mode: 'range', from: D, to: D }` returns the version valid on D through the copied scope block (tested on a three-version lineage in both functions).

## Tests (both deployment modes)

- `tests/rag-db/reference-lookup.test.mts`: RED against the placeholder (31 fail) before the body; green 31 pass, 1 skipped (the multi-tenant-only tenant-B case in single-tenant mode; its counterpart, the other mode's key raising 22023, runs in both). Covers exact and absent units, current version only, building/active profile and override (22023 for another doc type, unknown profile, non-object), quarantined and failed documents, access keys and `p_access_all`, the document label alone, enforcement and empty keys, alias resolution, two-key ambiguity, restricted twin resolving to the visible one, tenant isolation, argument limits, one-day ranges / `all` / `current` / malformed scopes, `p_effective_on`, ancestor/descendant/exact-wins, `p_document_ids`, the identifier filter, catalog (invoker, search_path, one overload, grants, 42501 for anon and authenticated, the identifier fragment folding equal to `rag_table_lookup`'s), and a second apply of 1040 leaving definitions and ACLs unchanged.
- `tests/rag-db/reference-cited.test.mts`: 17 pass, 1 skipped (multi-tenant-only tenant case in single-tenant mode). Covers exact and ancestor cites in order, the `rag_source_recheck` agreement (G9-X-3) for three requests, invisible and quarantined citing ids, restricted targets (id absent from the JSON of the answer), self-skip, dedupe, limit, argument errors, one-day range, enforcement, tenant isolation, wrong-mode key, catalog.

## Gates run

| Gate | Result |
|------|--------|
| `reference-lookup`, `reference-cited` | 48 pass, 2 skipped, 0 fail |
| `access-catalog-sentinel`, `access-readiness`, `access-migrations-apply`, `source-recheck`, `identifier-document-filter`, `table-lookup` | 126 pass, 2 skipped, 0 fail (no edit to the 09-07 registrations) |
| `search-path-empty`, `definer-search-path-pglite`, `base-invoker-grants`, `purge-grants`, `schema-equality`, `purge-store-coverage` | 122 pass, 1 skipped, 0 fail |
| `check-migration-numbers`, `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification` | ok |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no errors |
| `git diff --quiet <merge-base main> -- supabase` excluding the three reference migrations | exit 0 |

Acceptance greps on 1040: `identifier-document-filter:begin` 3, `access_scope_required` 2, `p_as_of` 0, `CREATE OR REPLACE FUNCTION public.rag_reference_cited` 1, `rag_version_period_ok` 4, `SECURITY DEFINER` 0.

## Deviations

- The criterion "`git diff --stat <merge-base main> -- access-catalog-sentinel access-readiness` is empty" cannot hold literally on this branch: those files differ from main by 09-07's registrations, which are not on main yet. This plan does not touch them (`git diff 5e65774b6 HEAD` on both files is empty).
- No full suite run (targeted gates per the brief). No live database, no paid step, no deploy.

## Owner items

None.
