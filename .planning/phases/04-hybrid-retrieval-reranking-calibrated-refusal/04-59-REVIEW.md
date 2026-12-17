---
phase: 04
plan: 04-59
reviewed_ref: 7763609df0a00fc636fc5e96bdca422034aef30f
base: 5ed0d2aef (main b2f627f60 + plan/lexical-scale-followups-check)
reviewer: gsd-code-reviewer (opus)
date: 2026-12-17
verdict: clean
findings: { blocker: 0, warning: 0, info: 4 }
---

# 04-59 code review: rag_lexical_index_advice (1062), `rag:lexstats -- index`

**Verdict: clean.** No blocker or warning. Four info items, none needing a change before merge.

## Scope read

`supabase/migrations/1062_lexical_index_advice.sql`, `src/lib/rag/lexical/stats-admin.ts`, `src/lib/rag/lexical/stats-cli.ts`,
`tests/rag-db/lexical-index-advice.test.mts`, `tests/rag/lexical-stats-cli.test.ts`, `tests/helpers/large-version-writers.ts`
(OWN_TIMEOUTS), `tests/rag-db/access-catalog-sentinel.test.mts` (exemption), AGENTS.md (two lines),
`.planning/proposed/scale-rollout/LEXICAL-SCALE-GATE-AMENDMENT-1.md`, 04-59-SUMMARY.md, against 04-59-PLAN.md and 04-56-59-CHECK.md (N-1).

## Checks run (local, PGlite, no hosted database, no paid call)

| Command | Result |
|---|---|
| `node --import tsx --test tests/rag-db/lexical-index-advice.test.mts tests/rag-db/lexical-narrow-gin.test.mts tests/rag-db/lexical-stats-grants.test.mts` | 68 pass, 0 fail, 0 skipped |
| `node --import tsx --test tests/rag-db/phase32-migrations-apply.test.mts tests/rag-db/access-catalog-sentinel.test.mts tests/rag-db/large-version-writer-timeout.test.mts` | 32 pass, 0 fail, 0 skipped |
| `npx vitest run tests/rag/lexical-stats-cli.test.ts` | 82 pass |
| `node scripts/ci/check-migration-numbers.mjs` | ok |
| `node scripts/ci/check-rag-boundary.mjs`, `check-language-literals.mjs` | ok |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |

## Verified

- **Grants and definition.** `REVOKE ALL ... FROM PUBLIC, anon, authenticated; GRANT EXECUTE ... TO service_role`; STABLE, SECURITY INVOKER,
  `search_path=""`, `statement_timeout=60s`; asserted in the test through `has_function_privilege` and `proconfig`. Every object is
  schema-qualified (`pg_catalog.*`, `public.document_chunks`), so the empty search_path is safe. No DML, ALTER or dynamic SQL in the body.
- **No tenant leakage.** Output columns are the fixed strings `0|1|1+|2+`, codes, booleans, sizes, scan counts and constant DDL text; tenant
  keys and profile ids live only in plpgsql locals. The test checks the serialized row for tenant keys, user ids, profile ids and lexemes
  in both modes. The CLI prints only those fields. The access-catalog sentinel exemption reason is accurate.
- **Count semantics.** `chunking_profile_id` is `NOT NULL DEFAULT 'legacy'` (0404), so the probes never meet a NULL profile; rows with a
  NULL `tenant_key` are excluded on both paths (probe 1 filters it; probe 3's row comparison yields NULL for them), so the index and heap
  paths agree. Probe 3 `(tenant_key, profile) > (first, last_profile_of_first)` finds exactly the next tenant. `tenants` is exact in the
  0/1/2+ form; `profiles` is exact except for the documented `1+` case (2+ tenants, first tenant single profile), where the advice is
  already `build_1045`. This resolves N-1 by the "lower bound" option, with `counts_complete` flagging it; heap path returns the same form
  and is complete; empty database returns `0`/`0`/`not_needed`. One test row per case, both sources.
- **Index probe.** The regex on `pg_get_indexdef` matches the 1033 definition exactly; a 1026-only (pre-1033) or altered index falls back to
  `heap_scan`, which is correct. The test EXPLAINs all three probes (Index/Index Only Scan, possibly Backward, on the live-profile btree,
  no Seq Scan), checks `idx_scan` rises and `seq_scan` does not, and pins the probe shapes in `prosrc`.
- **1045 state.** `index_present` requires the index to be on `document_chunks`; `invalid_rebuild` covers `NOT indisvalid OR NOT indisready`
  and is exercised (PGlite allows the `pg_index` update). `create_sql`/`drop_sql` equal the 1045 definition; the CLI prints the drop before
  the create for `invalid_rebuild` (needed, since `IF NOT EXISTS` would no-op on the invalid index), and the btree_gin step when missing.
- **CLI.** `index [--json]` takes no tenant and rejects any other argument; strict answer validation (`bad_answer`); exit 1 with
  "apply 1062" on PGRST202/42883; the `runTenantFlow` `index` case is unreachable and returns false (exhaustive switch).
- **OWN_TIMEOUTS.** The `rag_lexical_index_advice: 'statement_timeout=60s'` entry matches the definition; the phase32 apply and
  large-version timeout tests pass with it.
- **Plan must-haves.** Read-only function, CLI with exit 0 and no `--apply`, separate amendment file with the registered gate files
  unedited, no hosted database touched, no index built. AGENTS.md lines match the plan's wording.

## Info

- **IN-1 (plan deviation, recorded).** The plan asked for a recursive loose index scan "stopping at two of each"; the build uses three
  fixed LIMIT 1 probes and reports `1+` when it does not walk further. This is the N-1 lower-bound option, bounded to three index
  descents, and is recorded in the SUMMARY. Accept.
- **IN-2 (plan deviation, recorded).** Prefix `[Lexical Stats]` instead of the plan's `[RAG Lexstats]`, keeping the CLI's existing prefix.
  Recorded in the SUMMARY. Accept.
- **IN-3 (nit).** `base_index_idx_scan` resolves `idx_document_chunks_lexical_tsv` by name only (`to_regclass`), without checking it is an
  index on `document_chunks`; an unrelated relation of that name would report its scan count. Harmless (name is migration-owned).
- **IN-4 (nit, amendment wording).** LEXICAL-SCALE-GATE-AMENDMENT-1.md says solo cells "must use 0401" and in the same sentence that a solo
  cell reading 1045 "is recorded as a finding, not a failure"; "are expected to use 0401" would read without the contradiction. Also
  `present` is returned on a solo site that has 1045 built; the hint says keep 0401 but does not say 1045 is unneeded there. Neither
  changes behaviour.

## Not checked

- Planner behaviour on a hosted Postgres at scale (the EXPLAIN shape is proven in PGlite only); the heap path's 60 s bound on a large site
  without 1033 (it would end with 57014 and the CLI exit 1, which is the documented outcome).
