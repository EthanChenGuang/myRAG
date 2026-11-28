---
quick_id: 261128-woi
status: incomplete
paused: 2026-11-28T23:54Z (owner order, resource limits; account handoff)
code_commit: ff3ef6c0
---

# 261128-woi summary (paused before the last gate run)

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

## Not yet run (stopped by the pause)
- rag-db: search-path-empty, schema-migrations, quarantine-retrieval (it calls the fallback), access-catalog-sentinel, purge-store-coverage. This run was stopped with no output. Run it first on resume.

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
`select proname, has_function_privilege('anon', oid, 'EXECUTE') anon, has_function_privilege('service_role', oid, 'EXECUTE') svc from pg_proc where proname like 'rag_voice_keyword_%';`
(expected: anon false, svc true). An INVALID index from a failed CONCURRENTLY build must be dropped (`DROP INDEX CONCURRENTLY ...`) and rebuilt. EVAL and PROD serve v2, so this matters only for a legacy probe.
