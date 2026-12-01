---
quick_id: 261128-woi
status: complete
completed: 2026-11-29
code_commit: ff3ef6c0
fix_commit: 568c49d6
---

# 261128-woi summary

## Done (commit ff3ef6c0)
- `supabase/migrations/1016_voice_keyword_fallback.sql` (new, common, idempotent, not folded): `pg_trgm` check; `idx_document_chunks_meta_name_trgm`, `idx_document_chunks_meta_image_context_trgm` (opclass schema found at apply time); `rag_voice_keyword_deadline(timestamptz, uuid)` (raises 57014 past the deadline; takes `c.id` so it is a scan-level filter); `rag_voice_keyword_candidates(...)`: image/phrase/keyword reads in one call, `c.tenant_key` + `d.tenant_key` plus the old document predicate (current, ready, access groups), `s:default` keeps the old unfiltered single-tenant read, same ILIKE patterns (as bound parameters), caps 20/100/50, `ORDER BY c.id`. Both functions SECURITY INVOKER, empty search_path, service_role only.
- `src/lib/rag/voice/keyword-fallback.ts`: one RPC per turn; the pre-1016 table reads stay as the fallback when the function is missing (PGRST202/42883, one warning per process). The scoring and merge code is unchanged. New input `timeoutMs` (the stage's own timeout; no new value). An RPC error throws, so the stage is skipped and voice uses the search rows, which is the same output as when every old read failed.
- `src/lib/rag/pipeline.ts`: passes `keywordSpec.timeoutMs`; the stage records `counts: { candidates_in, candidates_out }`, so they reach the eval trace's `stage_counts` and the `[RAG Trace]` line.
- Tests: `tests/rag-db/voice-keyword-fallback-parity.test.mts` (new). Both modes; scopes personal A/B and org O, or single; 3 access filters; 10 queries × 2 existing-row sets: deepEqual against `tests/helpers/voice-keyword-fallback-reference.ts` (frozen bf3eae95 copy). It also checks grants, the indexes, one round trip, the deadline, guard placement (EXPLAIN) and trigram index use. Unit tests were updated: recording-admin gains `rpc`; local-hybrid pins the RPC arguments and keeps the table-read tests as the "1016 missing" path; retrieval-readers-current; entrypoints-voice asserts the counts.

## Results read
- npm ci --ignore-scripts: exit 0.
- tsc --noEmit (after next typegen): exit 0. typecheck:new: no Phase 1 type errors, ignored 0.
- check-rag-boundary ok (2949 files); check-config ok (288); check-language-literals ok; check-settings-classification ok (237).
- rag-db voice-keyword-fallback-parity: tests 24, pass 24, fail 0, cancelled 0. Mutation check: with `ORDER BY c.id DESC` it was 12 pass / 12 fail, and the file was then restored.
- vitest: local-hybrid + hot-path-logs + retrieval-readers-current: 51/51. With the 7 stage/pipeline files that name the stage and search-rpc-grants: 10 files, 343/343. entrypoints-voice (PGlite route fixture, single-tenant): 1/1. All voice route tests (characterize-voice, voice-*-route, voice-rag-*): 18 files, 236 passed, 17 skipped, 0 failed.

## Fix found by the rag-db batch (commit 568c49d6; deviation, Rule: security first)
- RED: `tests/rag-db/access-catalog-sentinel.test.mts` failed in both modes (14 tests, 10 pass, 4 fail). In each mode, "every content-returning function is
  classified" and its self-check named `rag_voice_keyword_candidates`. The function read `document_chunks` with `p_access_keys` only: it had no
  `p_access_all` and no `access_scope_required` guard, so a call without keys while enforcement is on (`rag_access_enforced()`) returned
  unfiltered chunks.
- Fix: 1016 follows the 0933 FILTERED contract. It adds `p_access_all boolean DEFAULT false` (last parameter). A call with no keys under
  enforcement raises `access_scope_required` (42501), and an empty key array or one holding NULL raises `access_keys_empty` (22023). Rows are
  restricted only with keys and `p_access_all` not true. The file drops the draft 10-argument overload, so exactly one exists, and its
  precheck also requires `rag_access_enforced()` (0922). The caller sends `accessRpcArgs(access)`: off sends no access argument, admin_all
  sends `['all'], true`, keys sends `keys, false`. Results are unchanged for off, keys and admin_all (the parity test proves it).
- Tests: the sentinel lists the function in `FILTERED_COMMON` (so its one-overload, parameter and guard checks now cover it). The parity test
  gains the `admin all` access case and an enforcement test (no keys → access_scope_required; enforcement off → accepted; `['all']` with
  and without p_access_all → accepted; `{}` and `{NULL}` → access_keys_empty). local-hybrid pins the new RPC arguments and gains an
  admin_all case.

## Gates after the fix (2026-11-29, all foreground)
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. check-rag-boundary ok (2949), check-config ok (288),
  check-language-literals ok, check-settings-classification ok (237).
- vitest: the 21 test files that import the fallback, the voice stage or the pipeline, plus search-rpc-grants: 22 files, 523/523.
- rag-db (node --test, subtest counts):
  - access-catalog-sentinel: 14/14 (both modes; before the fix 10 pass / 4 fail)
  - voice-keyword-fallback-parity: 30/30 (was 24: +4 admin_all scope cases, +2 enforcement)
  - search-path-empty: 26/26 (both modes; run before and after the fix)
  - schema-migrations: 28/28. The file takes more than 10 minutes, so it was run in three slices: `--test-name-pattern=single-tenant` 13/13
    (468 s), `multi-tenant` 13/13 (476 s), `migration loader|each replaced definition` 2/2.
  - quarantine-retrieval: 10/10. The file runs multi-tenant only (its mode is hard-coded); it has no single-tenant case to run.
  - purge-store-coverage: 14/14 (both modes)
  - grants and schema equality: hybrid-grants 12/12, lexical-stats-grants 14/14, purge-grants 23 pass + 1 skip (by design: single-tenant has
    one connection tenant), schema-equality 45/45, search-rpc-grants-pglite 10/10.

## Behaviour notes (for the owner)
- The output is identical for tenants with at most 100 in-scope documents, which is what the tests prove. Before 1016, tenants above 100 documents had a batch-dependent order, and tenants above 500 documents were cut at 500 documents with a warning. The new query reads the whole tenant in chunk-id order, so a large tenant can get different candidates up to the same caps. Real PostgREST never defined an order for the old reads; the fixture edge ordered by id.
- Ingest write cost: two more GIN expression indexes on `document_chunks`. Each chunk insert and each metadata update pays for them; fastupdate is on by default, so the cost is amortised. Multi-tenant has no content trigram index, so `content ILIKE` (demo words only) still filters through the tenant-key path.

## Follow-ups (not changed; no test pins a domain-neutral replacement)
- Hard-coded demo-tenant words (`PERSON_TERMS` carlos/marcial, `CONTENT_MATCH_KEYWORDS`, the person/logo boosts) and English-only `STOP_WORDS`/`SYNONYMS`/`IMAGE_INTENT_WORDS`. `isImageIntent` is a substring test, so it fires on words such as "cardiologo"; the parity test pins this current behaviour. The ASCII `\w` cleaner drops accented letters. Replacing these changes results, so it needs an owner decision and a registry-driven design.

## EVAL apply note (owner desk; never PROD)
On large tables run the indexes CONCURRENTLY first, outside a transaction, one at a time. Find the opclass schema with
`select n.nspname from pg_opclass oc join pg_am am on am.oid=oc.opcmethod and am.amname='gin' join pg_namespace n on n.oid=oc.opcnamespace where oc.opcname='gin_trgm_ops';`
(on Supabase it is usually `extensions`):
```sql
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_document_chunks_meta_name_trgm ON public.document_chunks USING gin ((metadata ->> 'name') extensions.gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_document_chunks_meta_image_context_trgm ON public.document_chunks USING gin ((metadata ->> 'image_context') extensions.gin_trgm_ops);
-- check: both valid
select indexrelid::regclass, indisvalid from pg_index where indexrelid::regclass::text like 'idx_document_chunks_meta_%_trgm';
```
Then apply the whole file `supabase/migrations/1016_voice_keyword_fallback.sql`. Its CREATE INDEX IF NOT EXISTS lines become no-ops; it creates the two functions and grants. Verify:
`select oid::regprocedure, has_function_privilege('anon', oid, 'EXECUTE') anon, has_function_privilege('service_role', oid, 'EXECUTE') svc from pg_proc where proname like 'rag_voice_keyword_%';`
(expected: one `rag_voice_keyword_candidates(..., integer, integer, boolean)` and one `rag_voice_keyword_deadline`, anon false, svc true). An INVALID index from a failed CONCURRENTLY build must be dropped (`DROP INDEX CONCURRENTLY ...`) and rebuilt. EVAL and PROD serve v2, so this matters only for a legacy probe.
