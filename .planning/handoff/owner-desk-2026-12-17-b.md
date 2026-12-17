# Owner desk 2026-12-17 (b): migrations 1057 and 1058

Base: main b2f627f6 (train 104b-2). The owner typed 执行 in the owner desk session and chose option (a) for medical: apply even though 1047 is absent there.
Applied through the Management API migrations endpoint, which also records the migration history. Common files only; neither migration has a mode file. 0410 was not re-run because 1057 and 1058 apply the same grants.

| Project | 1057 history row | 1058 history row |
| --- | --- | --- |
| legal qxtrsysycjypvnamozzt | 20261217140302 legal_1057_lexstats_paged_runs | 20261217140316 legal_1058_lexstats_page_cursor_index_cond |
| finance muqcvcufvtfwhmrhqdjc | 20261217140323 finance_1057_lexstats_paged_runs | 20261217140325 finance_1058_lexstats_page_cursor_index_cond |
| medical fsgaeysipkukqoocgzbx | 20261217140332 1057_lexstats_paged_runs | 20261217140334 1058_lexstats_page_cursor_index_cond |

General production (ppvywaxrycaxrtrrditl): not touched.

## Prechecks (read-only, all three projects)
- Prerequisites of 1057 present (0905, 1014, 1042; rag_lexstats_rebuild has statement_timeout=120s).
- No 1057 objects existed beforehand: 0 rag_lexical_stats_run* tables and 0 rag_lexstats_run_* functions.
- Chunks: legal 122494, finance 42994, medical 50604. Lexical statistics state: legal 1 tenant ready, finance none, medical 1 tenant ready.

## Verification (identical on all three projects)
- Functions: 9 rag_lexstats_run_* with the expected signatures. Only the 3 chunk-trigger functions are SECURITY DEFINER.
- rag_lexstats_run_page: search_path="" and statement_timeout=30s, with the 1058 predicate present. Both finish functions have statement_timeout=120s.
- EXECUTE: service_role on all 9. anon and authenticated on none, and no PUBLIC entry. rag_purge_hook_lexical_stats and rag_purge_store_inventory are not executable by anon.
- Tables: all 5 rag_lexical_stats_run* tables have RLS on, 0 policies, and no anon or authenticated privileges.
- 3 run triggers on document_chunks. rag_purge_store_inventory has the 1057 rows.

## Known gap (owner choice a)
Medical has no 1047 (no rag_chunk_halfvec or rag_halfvec_state), yet its rag_purge_store_inventory now lists those two stores because the 1057 body is built on 1047. This is a static list and no runtime code reads it. When 1047 is applied on medical, re-run 1047, then 1050, 1057 and 1058, as the AGENTS.md rule requires.

## Not done (owner steps)
- No lexstats run was started.
- No (tenant_key, id) index was created on document_chunks.
