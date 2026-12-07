---
phase: 09-structure-time-reference-capabilities
plan: 06
status: complete
requirements: [CAP-06]
branch: exec/09-06
migration: 1037
---

# 09-06 SUMMARY: reference tenant data store (CAP-06)

Executed on Opus (Fable at limit), per the owner's model rule.

## Migration number

Claimed **1037** (`supabase/migrations/1037_reference_tenant_data.sql`), the orchestrator's assignment and the index candidate, so no path
was renamed. Scan: `git fetch origin '+refs/heads/*:refs/remotes/origin/*'`, then `git ls-tree --name-only` of `supabase/migrations/` on
every `refs/remotes/origin/*` branch: the 103x and above files in use were 1030-1036, 1042, 1043; 1037 was free. The valid-SQL placeholder
(`BEGIN; COMMIT;`) was committed and pushed (commit `chore(09-06): claim migration number 1037`) before the RED tests and the body.

## What was built

Tables (RLS on, no policy, all privileges revoked from PUBLIC, anon, authenticated; service_role SELECT/INSERT/UPDATE/DELETE; tenant key
guard trigger `rag_row_tenant_key_guard`):
- `rag_reference_rule_sets` (`tenant_key` PK, `rules jsonb`, `version`, audit columns; check: object, string template, 1-20 entries per
  pattern list, at most 65,536 bytes).
- `rag_reference_aliases` (PK `(tenant_key, alias_norm, doc_key)`; checks: 1-200 characters, equal to the trimmed form, no control
  character). No other index.

Eight functions, all `LANGUAGE plpgsql`, `SECURITY INVOKER`, `SET search_path = ''`, `rag_assert_tenant_key(p_tenant_key)` first, one
REVOKE from PUBLIC, anon, authenticated and one GRANT to service_role per exact signature:
- `rag_reference_rule_sets_list(uuid, text)` STABLE -> `(rules, version, rules_digest, created_at, updated_at)`
- `rag_reference_rule_set_upsert(uuid, text, jsonb)` -> `(rules, version, rules_digest, changed, created_at, updated_at)`
- `rag_reference_rule_set_delete(uuid, text)` -> `integer` (deleted version)
- `rag_reference_aliases_list(uuid, text, text, text, integer)` STABLE -> `(alias, doc_key, created_at)` keyset by `COLLATE "C"`
- `rag_reference_alias_upsert(uuid, text, jsonb, boolean)` -> `(received, inserted, existing, ambiguous, stored_before, stored_after)`
- `rag_reference_alias_delete(uuid, text, text, text)` -> `integer` (rows deleted)
- `rag_reference_rules_for(text, boolean)` STABLE -> `(rules, version, rules_digest, alias_count, aliases_digest, aliases)`
- `rag_reference_tenant_data_delete(text)` -> `TABLE (relation, deleted)` in the order rule sets, aliases

Refusal words: `not_admin` (42501), `not_found` (P0002), `limit_reached` (54000; DETAIL `reference_patterns`, `unit_patterns`, `aliases`,
`rules`), `invalid_argument` (22023; DETAIL the field: `rules`, `key_template`, `document_key_attribute`, `reference_patterns`,
`unit_patterns`, `name`, `pattern`, `flags`, `aliases`, `cursor`, `limit`, `alias`), `unknown_attribute` (22023, DETAIL
`document_key_attribute`). A key of the other deployment mode raises 22023 on every function.

Limits: 1-20 patterns per list, names 1-80 and patterns 1-200 characters unique within their list, flags `u`/`iu` (default `u`); template
1-200 characters, starts `{doc}`, 1-8 further levels (`^[a-z][a-z0-9_]{0,23}$`, not `doc`, each once, no stray brace); 64 KiB per rule
set; 5,000 aliases per tenant; 1,000 rows per alias call; list limit 1-1,000. Counts under per-tenant advisory locks
(`rag_reference_rule_sets|<key>`, `rag_reference_aliases|<key>`).

Decisions applied as planned: equal rules return `changed = false` without touching the row; `rules_digest` and `aliases_digest` are SHA-256
hex of `rules::text` and of the tab/newline-joined alias pairs in `COLLATE "C"` order (empty string when no rows). Patterns are stored and
returned as text; no statement matches against a pattern, and the file holds no dynamic SQL and names no content table.

tenant-data delete: wired by plan 09-09 (organization delete path)

## Commits (exec/09-06)

1. `chore(09-06): claim migration number 1037` (placeholder, pushed first)
2. `test(09-06): add failing reference rule set tests (RED)` (fails on the `to_regprocedure` assertion, not on import)
3. `test(09-06): add failing reference alias tests (RED)`
4. `feat(09-06): reference tenant data store ...` (migration body; level-count test case corrected, see Deviations)

## Gates

| Gate | Result |
|------|--------|
| `node --import tsx --test tests/rag-db/reference-rules.test.mts tests/rag-db/reference-aliases.test.mts` (both modes) | 47 pass, 0 fail |
| search-path-empty, definer-search-path-pglite, base-invoker-grants, purge-grants, schema-equality, purge-store-coverage, access-catalog-sentinel | 138 pass, 0 fail, 1 skipped (pre-existing skip) |
| `tests/rag-e2e/phase32-all-off.test.mts` (unchanged) | 14 pass, 0 fail |
| check-migration-numbers, check-rag-boundary, check-language-literals, check-config, check-settings-classification | all ok |
| `git diff --quiet <merge-base> -- supabase ':(exclude,glob)supabase/migrations/*_reference_tenant_data.sql'` | clean |
| `npm run typecheck:new` | ok (0 errors) |
| `tsc --strict` on the two new test files | 0 errors in them (pre-existing errors only in `tests/helpers/fake-public-image-store.ts`) |

Not run: the full `npx next typegen && npx tsc --noEmit -p tsconfig.json` (no TypeScript source changed; the orchestrator brief limits gates
to targeted ones). No paid step, no live database, no deploy.

## Deviations

- The test file's level-count case first used 8 non-`doc` levels as the refusal case; decision 2 allows 1 to 8 levels besides `{doc}`, so
  the refusal case is now 9 levels and the boundary case 8 levels. The SQL follows the plan.
- The alias writer builds its batch in two `text[]` arrays read with the multi-argument `unnest` (unqualified, as that form requires)
  instead of a temporary table, so no TEMP privilege or session object is needed.

## Environment notes (not code)

- `tests/rag-e2e/phase32-all-off.test.mts` needed `python3 scripts/ci/fill-tiktoken-cache.py` and `cd rag-sidecar && uv sync --frozen` in
  this container before it could run; neither changes a tracked file.

## Deferred

- None found in scope. Purge store inventory exempt rows for the two tables are plan 09-07's (purge-store-coverage passes unchanged).

## Owner items

- None.
