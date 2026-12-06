# Legal desk: 1026 + 1035 (2026-12-06)

Project: legal Supabase (qxtrsysycjypvnamozzt) only. Code: fix/lexical-leg-bounded-rank @ 50e7e08e. Owner start phrase typed in session: 「应用法律库 1026 和 1035」.
Path: Supabase Management API (database/query); the Supabase MCP connector cannot see this project. No service-role key used.

## Before
- 0936, 0938 applied (schema_migrations `legal_0936_*`, `legal_0938_*`); 1026 and 1035 not applied; `idx_document_chunks_live_profile` absent.
- 1033 effectively applied (document_chunks fillfactor=50, `idx_document_chunks_tenant_current_id` has the 1033 definition) but not recorded in schema_migrations.

## Applied (in order)
1. `CREATE INDEX CONCURRENTLY idx_document_chunks_live_profile` with the 1026 predicate (valid). Because 1033 is live, that predicate (names is_current/status) breaks the HOT flip, so:
2. 1033 live recipe: `CREATE INDEX CONCURRENTLY idx_document_chunks_live_profile_new (tenant_key, chunking_profile_id) WHERE lexical_tsv IS NOT NULL`, `DROP INDEX CONCURRENTLY` old, rename. Final def: `(tenant_key, chunking_profile_id) WHERE (lexical_tsv IS NOT NULL)`, valid.
3. `1026_medical_lexical_latency.sql` (no error; its CREATE INDEX IF NOT EXISTS was a no-op).
4. `1035_lexical_leg_bounded_rank.sql` (no error). hybrid_search_chunks: 1 overload, carries live-profile-filter and lexical_candidate_limit.
5. Re-ran `1033_publish_hot_flip.sql` per the AGENTS.md rule (1026 applied after 1033) (no error, 55000 check passed).
None of these are recorded in supabase_migrations.schema_migrations (applied as raw SQL).

## Verification (EXPLAIN (ANALYZE, BUFFERS) inside BEGIN/ROLLBACK, statement_timeout 60s)
The plan 10-12 tracer question text lives only in the private eval-artifacts files, so a worst-case stand-in was used: the 12 most frequent lexemes of the tenant (length > 3) as p_lexical_tokens.
Tenant o:c9c1…3227, 41,878 current ready chunks (one profile, legacy); the OR tsquery matched 41,521 rows.
Call: p_dense_limit 0, p_lexical_limit 75, p_query_embedding NULL, p_access_all true; 75 rows returned each time.

| body | execution | shared hit / read | temp read / written |
|---|---|---|---|
| uncapped (SET LOCAL rag.lexical_candidate_limit='0', = 1026 query) | 6,812.7 ms | 233,383 / 30,066 | 0 / 0 |
| 1035 default cap (min(2000, max(500, 375)) = 500) | 3,713.3 ms | 82,147 / 16,548 | 1,888 / 1,161 |

Reference before (plan 10-12, 27,526 matches): 10.47 s, 57014.
Single run each (warm-ish cache after the first). The capped plan still spends ~3.7 s finding and ordering matches term by term on a question whose terms hit 99% of the tenant; a real question with rarer terms should be lower. Re-run the plan 10-12 lexical-on arms to confirm (step 4 of the debug record, not done here).

## Rollback
Re-run 1026 (restores the uncapped body), then 1033 again (1026 after 1033 rule).
