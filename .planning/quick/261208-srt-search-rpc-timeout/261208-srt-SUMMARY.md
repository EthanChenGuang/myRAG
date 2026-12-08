# Quick 261208-srt: per-call statement_timeout on the retrieval search RPCs

status: done (not applied to any database; owner applies on medical via OWNER-APPLY.md)
branch: exec/quick-search-rpc-timeout (from origin/main d3c920bb)

## Problem
The app ends the search stage at 15 s and aborts the fetch, but PostgREST does not cancel the running SQL. On medical
(service_role statement_timeout 300 s) the search RPC averaged 33.5 s, max 77 s; abandoned searches kept reading the
table and piled up (`.planning/debug/medical-search-timeout.md`).

## Decision: option (a), function-level statement_timeout
- (a) chosen: `ALTER FUNCTION ... SET statement_timeout = '15s'`. PostgREST 12.2+ hoists it into the request transaction
  over the role value, so Postgres itself ends the call with 57014. It does not depend on connection-cancel behaviour.
- (b) rejected: the app already passes `abortSignal` to supabase-js (`src/lib/rag/backend/pgvector.ts`), which only drops
  the HTTP request; PostgREST does not cancel the backend query on client disconnect (that is exactly the medical symptom).
- Value 15 s, not 14 s: every search RPC starts after its stage starts, so 15 s (the search budget of chat, embed, eval
  and media) cuts only calls the app has already abandoned. 14 s would also cut calls finishing at 14-15 s that the app
  would still have used. Voice (5 s budget) is bounded at 15 s too, down from 300 s.
- Used ALTER (as 1031/1042), not new CREATE OR REPLACE bodies: bodies, security mode, search_path and grants stay those
  of their newest files; all six functions are plpgsql, so no inlining is lost.

## Functions (grep of every `.rpc(` call on the v2 and legacy retrieval paths)
`hybrid_search_chunks`, `rag_bm25_search_chunks`, `hybrid_search_translations`, `match_chunks_by_profile` (v2 legs and
profile/binding search), `match_document_chunks`, `match_documents_by_workspace` (legacy single/multi-tenant). Every
overload present is altered, so one common file serves both modes. Not included: small bounded lookups that are not
search scans (`rag_table_lookup`, `rag_exact_id_documents`, `rag_fetch_parents`, `rag_source_recheck`,
`rag_identifier_*`, `rag_attribute_documents`, `rag_lexical_rerank_stats`).

## Migration number: 1044 (deviation from the brief's 1041)
1041 was free in files and reserved (pushed placeholder), but 1043 CREATE OR REPLACEs `hybrid_search_chunks` and
`rag_bm25_search_chunks`, so an in-order apply of 1041 is reset by 1043. The RED test showed exactly that. Phase 9 plan
09-22 also names `1041_as_of_valid_chunks.sql`. 1044 is free on every origin branch and in plan text; reserved with a
pushed placeholder commit before the body. `check-migration-numbers` passes.

## Behaviour
- Medical (owner-desk read-only check): retrieval runs as service_role, whose rolconfig has statement_timeout=300s
  (authenticator 8s), so a search RPC could run up to 5 min; the function-level 15s hoisted by PostgREST overrides it.
- Calls finishing within 15 s: results unchanged (only proconfig changes).
- Calls past 15 s: 57014 -> `RetrievalBackendError` -> `status=error, reason=backend_error`; strict mode streams
  "knowledge base temporarily unavailable", never "information not available". This mapping already existed; new
  tests pin it for legacy single-tenant, legacy multi-tenant and v2, with an empty-rows control that stays `empty`.
- Sites where service_role has no value (authenticator 8 s: general, legal, finance): the ceiling for search RPCs
  goes from 8 s to 15 s (aligned with the app budget). Owner decision per site; noted in OWNER-APPLY.md.
- No switch: an operator rollback is `ALTER FUNCTION ... RESET statement_timeout` (SQL in OWNER-APPLY.md).
- No new store, no new function, no grant change; no env variable.

## Commits
- e49128ba placeholder `reserve migration 1041`, 48552815 placeholder `reserve migration 1044`
- b58db5a7 test (RED): `tests/rag-db/search-rpc-statement-timeout.test.mts`, `tests/rag/backend/search-rpc-timeout.test.ts`
- 2f6c1f4d fix(db): `supabase/migrations/1044_search_rpc_statement_timeout.sql`, AGENTS.md re-run rule line
- a942e3c1 test: catalog pins and re-run lists of 10 existing rag-db tests follow 1044 (shared helper
  `tests/helpers/search-rpc-timeout.ts`; `writerProconfig` knows the search RPCs)

## Tests that failed before the fix
- `search-rpc-statement-timeout` catalog and PostgREST-order tests (both modes): proconfig `['search_path=""']`,
  effective `5min` instead of `15s` (assertion failures). The re-run and precheck tests failed on the missing file.
- The app tests passed on the old code (the mapping was already correct); they are pinning tests.
- 57014 proof: PGlite has no statement timer, so the cancel runs on a real Postgres only when `RAG_DB_TEST_PG_URL`
  points at loopback (refuses any other host). Ran it against a local PG 16 in this container: pass (hoisted 200 ms
  cancels a 2 s stand-in with 57014; without hoisting the same call completes). Skipped in CI.

## Gates run (all with `env -u SUPABASE_SERVICE_ROLE_KEY -u NEXT_PUBLIC_SUPABASE_URL -u ANTHROPIC_API_KEY ...`)
- `npm ci --ignore-scripts --onnxruntime-node-install-cuda=skip`: ok
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors; `npm run typecheck:new`: clean
- vitest: search-rpc-timeout, chat-status, backend/pgvector-bm25, v2/search-stages, search-rpc-grants: 5 files, 90/90
- `node --import tsx --test`, foreground shards, both modes: the 35 rag-db files that read these functions' proconfig
  plus every `*grants*` and `*search-path*` file (incl. search-rpc-statement-timeout, schema-equality, phase32-*,
  lexical-*, bm25-*, access-*): all pass; ingestion-schema 69/69; access-migrations-apply, q62-migrations-idempotent,
  terminology-overload-rerun pass; the 16 other files that re-apply a search-defining migration or use
  `writerProconfig` (attribute-header-sites, chunk-translations, effective-dates-import, hybrid-filters,
  hybrid-include-undated, quarantine-reasons, scope-tags, profile-currency, claim-resume-stage, embedding-cli,
  finetune-export, ingest-dual-write, rechunk, reembed, rollouts, vector-sync-claim): all pass
- check-rag-boundary, check-config, check-language-literals, check-settings-classification, check-migration-numbers: ok
- Not run: full rag-db suite and `npm run test-rag` (no retrieval code changed); the merge train runs the full suite.

## Operator actions
- Medical: `.planning/quick/261208-srt-search-rpc-timeout/OWNER-APPLY.md` (read-only preflight, apply, check, rollback).
  If P1 (14 s on two functions) was applied by hand earlier, 1044 moves it to 15 s and covers all six.
- Re-run rule (also in AGENTS.md): after re-running any file defining one of the six functions, re-run 1044.
