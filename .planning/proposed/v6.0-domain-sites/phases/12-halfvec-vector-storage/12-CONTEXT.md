# Phase 12: Half-Precision Vector Storage - Context

**Status:** PROPOSED. Planning only.
**Gathered:** 2026-12-08, by the planning session of branch `plan/halfvec` (base `main` at `d3c920bb`).
**Mode:** auto (no question asked). The decisions below are the orchestrator's brief to this session (dispatcher `session_01X342shLsAZx6PYph2vA7hc`, 2026-12-08). They are an **orchestrator decision under the owner's standing authority; the owner may overturn any of them**. They are not an owner signature. Where this file says "the planner decides" or "open", the brief left the point open and the research and the planner settle it, each choice recorded with the alternative not taken.

<domain>
## Phase Boundary

Phase 12 is domain-neutral product work on trunk: migrations, the SQL retrieval functions that read the dense vector, the embedding write path, one conversion command, tests and eval specifications. It lets every site keep the vectors of its current embedding model (`openai-3-small-1536`, `text-embedding-3-small`, 1536 dimensions, today a `vector(1536)` float4 column `document_chunks.embedding` with the HNSW index `idx_document_chunks_embedding`, `vector_cosine_ops`, m=64, ef_construction=200) as `halfvec(1536)`, searched with an HNSW `halfvec_cosine_ops` index with the same m and ef_construction.

Why it exists (the brief's numbers, relayed and not verified by this session): on the medical project (`myrag-medical`, pre-launch) TOAST is 5.9 GB, said to be mostly float4 vectors of about 6.1 KB each, and the HNSW index is 293 MB after the chunking-profile variants were deleted; as documents grow the index will outgrow the memory of the Small instance. halfvec halves the bytes of each vector (2 bytes a dimension instead of 4) and so roughly halves the vector storage and the HNSW index. These numbers size the problem; they are not a test input and never enter the repository as fixtures. One inconsistency must be resolved by measurement before anything is sized on them: 293 MB of HNSW at about 6.1 KB a vector covers on the order of 45 thousand indexed vectors, while 5.9 GB of TOAST at 6.1 KB a vector would be on the order of 950 thousand, so most of the TOAST may be vectors of rows that are not current, or space that deletions left behind (VEC-01, D-02).

In scope: the storage option, its switch, the dual write for new chunks, the conversion of existing vectors without provider calls, the HNSW build path on a live site, every dense leg's read switch, the pre-registered recall reading against float4, storage and latency timing, rollback, the per-site removal of the float4 copy as a separate owner step, and the run sheets for the owner's live steps.

Out of scope: any change of embedding model, dimensions, chunking, lexical search, reranking or refusal; a new vector index type; the general production site before the owner says so.

This planning session writes files under `.planning/` only: no product code, no migration file, no write to any database, no paid call, no pull request, no force-push. It never reads or uses `SUPABASE_SERVICE_ROLE_KEY`. Under the PROPOSED rules of this milestone it never writes `.planning/STATE.md` or `.planning/ROADMAP.md`.
</domain>

<decisions>
## Decisions

### Placement (orchestrator decision)

- **D-00: A new phase, not a Phase 8.1 plan.** The work changes migrations, retrieval functions and the embedding write path, which DOM-07 rules out inside Phase 8.1 (no file under `src/`, `scripts/`, `tests/`, `config/` or `supabase/` changes there), and every site needs it, not only medical. By the `/gsd-phase` add rule it takes the next integer of the proposed v6.0 roadmap: Phase 12. Its number does not order it after Phase 11; it needs only trunk and no phase of the milestone waits for it. Requirements VEC-01 to VEC-08 were added to the proposed `REQUIREMENTS.md`.
- **D-01: Planning roles run on Opus.** Fable is unavailable until 2026-12-13, so the researcher, the pattern mapper and the planner, which `.claude/rules/gsd-model-roles.md` puts on Fable, run on Opus by the brief; the plan checker runs on Opus as usual.

### Measurement before sizing

- **D-02: The first plan is a free read.** Before any design is sized, a read-only catalog and statistics read on the medical project (numbers only, no row text, `read_only: true` through the Management API) records: vectors by row class (current and ready, not current, other statuses, failed versions, rows of other chunking profiles if any remain), the stored size per vector, heap, TOAST and index sizes of `document_chunks` and of every other store that holds a vector (`chunk_embeddings`, `chunk_translation_embeddings`, `rag_semantic_cache`, scope centroids and others the research names), dead tuples and an estimate of reclaimable space, the HNSW sizes against the instance's memory and `shared_buffers`, `maintenance_work_mem`, and the pgvector version. The same read is repeated on each site before that site's live steps. It computes the expected saving of halfvec, and the saving of reclaiming dead space alone. If most of the TOAST turns out to be reclaimable space rather than live vectors, the record says so in plain words and the owner gets both options side by side; the reading may stop or reorder the phase, but a change of the storage option after it goes back to the planner.

### Storage option (open, the planner decides with the research's evidence)

- **D-03: Candidates.** (a) A new embedding profile for the same model with storage `halfvec`, kept in `chunk_embeddings` (the guard, the tenant copy, the partial HNSW per profile, the purge hooks, the EMB-05 activation gate and `previous_active_id` rollback exist since Phase 3 and are used by `bge-m3-1024`, `voyage-*`, `qwen3-*`); (b) a storage mode of the existing profile `openai-3-small-1536`, which keeps the profile id; (c) a new `halfvec(1536)` column on `document_chunks`; (d) a new table. **Rejected up front:** `ALTER COLUMN embedding TYPE halfvec(1536)` in place (a table rewrite under an ACCESS EXCLUSIVE lock, every RPC that takes `vector(1536)` breaks, no switch, no way back).
- **D-04: Criteria the choice must meet.** With the switch off, today's behaviour byte for byte. One provider call per chunk: a halfvec vector of the same model is a cast of the float4 vector, never a second embedding call. Nothing keyed on the embedding profile id changes silently: refusal cells and their floor (the embedding profile's similarity floor, legacy 0.65 when a profile has no calibration), `score_calibration`, semantic cache keys (`embedding_profile_id`), scope centroids (one profile each), fixture floors, dup clusters, lexical and rerank statistics; if the chosen option changes a profile id, the plan lists every such consumer and proves or registers the consequence. Tenant isolation as strong as today. A way back. The 1033 rule: no index on `document_chunks` may name `is_current` or `status`. The migration re-run rules of AGENTS.md: a redefinition of `hybrid_search_chunks` or `rag_bm25_search_chunks` builds on the 1043 bodies and repeats every filter (`tests/rag-db/bm25-filter-parity.test.mts`), and the writer timeout rules of 1031 and 1032 hold for any whole-version writer it touches. If the research finds the choice is a one-way door, or that it changes refusal or caching behaviour in a way the owner should weigh, the plan carries a `checkpoint:decision` before the task that implements it.

### Switch

- **D-05: Off equals today.** Every new component has a switch whose default reproduces today's behaviour; the write side (dual write) and the read side (which vector a dense leg searches) may be separate switches, each classified ingestion- or query-side in `config/rag/settings-classification.json`. Every new variable is mirrored in `.env.local` handling, `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js` and the Config UI (`check-config` passes). If the chosen option makes an existing switch (for example `RAG_EMBEDDING_PROFILES` and profile activation) sufficient, the plan says so and proves off-equals-today on it. A default flips only through the pre-registered gate, the ship check and the owner's decision.

### Conversion and index build

- **D-06: Conversion by cast, report first.** Existing vectors are converted by SQL cast with no embedding call, in bounded, resumable batches per tenant that fit the statement timeouts (role timeout 8 s; writers that touch many rows carry their own `SET statement_timeout` as 1031 and 1032 do), from a command that prints counts first and writes nothing without its apply flag (the repository's report-first exit code). Only current, ready rows need a halfvec copy, because superseded versions lose their vectors at publish (D-58).
- **D-07: HNSW build on a live site.** Production builds use `CREATE INDEX CONCURRENTLY`. The Management API stops a statement after about two minutes, so a bulk build that runs longer is an owner step from a run sheet (SQL editor or psql), with an estimate of build time and memory (`maintenance_work_mem`, parallel maintenance workers, the instance's RAM) before it and a validity check (`pg_index.indisvalid`, size) after it; an invalid index is detected, dropped and rebuilt. The research must also weigh the alternative of creating the partial index while its row set is empty (instant, inside the migration) and letting the batched conversion maintain it row by row (the 1031 note measured about 3.4 ms per HNSW insert live), which would keep every statement under the API limit; the planner records which path it chose and why.

### Recall reading

- **D-08: Registered before any run.** `12-GATES.md` is written and pushed by this planning run, before any measurement: recall@k (5, 10, 20), MRR@10 and nDCG@10 of halfvec against float4 as paired per-item differences with the repository's noise band; the top-k overlap (k = 10 and 50) of float4 HNSW and of halfvec HNSW against exact float4 search, with the same `ef_search` and iterative-scan settings; the distribution of the cosine difference between float4 and halfvec on the fixture vectors; the verdict words and what each one allows. Fixture runs prove wiring only (the EMB-05 path refuses fixture evidence); the reading that can allow a site's switch is the one on that site's golden set, started by the owner. Storage (bytes per vector, TOAST, index) and per-leg p50/p95 latency are measured beside it against `eval/config/latency-budgets.json`, report only.

### Rollback and the float4 copy

- **D-09: Removing float4 is a separate owner step per site.** While the float4 vectors exist, switching back restores float4 search at once. The space is freed only when the float4 copy is removed; that is a report-first owner step per site after the reading passes, behind a `checkpoint:decision` with a backup note, the way back (cast up from halfvec, which keeps the half-precision values, or a paid re-embed for the exact originals) and the VACUUM, VACUUM FULL or REINDEX guidance with what each step locks. A site whose deployment still reads the float4 column on any path (`RAG_PIPELINE=legacy` retrieval, vector sync, fine-tune export, scope centroids, dup clusters, rechunk, re-embed or any other reader the research finds) is refused the removal until that reader is covered or listed as unaffected.

### Isolation, numbers and order

- **D-10: Isolation and reach.** Every new SQL function is service-role only and checks the tenant key the way `rag_assert_tenant_key` does; grants follow 0410 and 1024; tests run in both tenancy modes; the purge reaches the new store (`rag_purge_store_inventory`, `tests/rag-db/purge-store-coverage.test.mts`); the vector sync and the access canaries (`tests/rag-db/access-canary-matrix.test.mts`) cover the new read path; no tenant's vectors are readable through another tenant's search.
- **D-11: Migration numbers from 1047** (orchestrator update, 2026-12-08, after planning: originally "from 1046"). On 2026-12-08 the scan of every origin branch found 1042 and 1043 on main, 1044 reserved by `exec/quick-gather-limit-default` and 1045 by `exec/quick-lexical-partial-gin`; Phase 9 claims 1037 to 1041 by its executors' scans. 1046 is now taken by `exec/quick-search-rpc-timeout`, which runs `ALTER FUNCTION ... SET statement_timeout = '15s'` on `hybrid_search_chunks`, `rag_bm25_search_chunks`, `hybrid_search_translations`, `match_chunks_by_profile`, `match_document_chunks` and `match_documents_by_workspace`. Plan text names 1047 upward as candidates; each executor scans every origin branch and the plan text again at execution time, takes the smallest free number, reserves it with a pushed header-only placeholder before writing a body, and runs `node scripts/ci/check-migration-numbers.mjs`. Any halfvec migration that CREATE OR REPLACEs one of those six functions carries `SET statement_timeout = '15s'` in the definition (a redefinition, and a drop of overloads, loses the setting 1046 gave the old function), a test asserts it in `pg_proc.proconfig`, and its header and the AGENTS.md lines carry the re-run rule "after re-running 1046, re-run this migration".
- **D-12: Site order is the owner's.** Medical is recommended first (largest vector storage, index closest to the instance's memory). For each site the sequence is: measurement, migration apply, conversion, index, reading, switch, and later the removal of the float4 copy. Every write to a site's database (migration, conversion, index build, a switch value, the removal) is an owner-started step from a run sheet the session prepares; the general production site is never touched before the owner says so.
</decisions>

<open_questions>
## Open Questions for the Research

1. pgvector: the version that introduced `halfvec` and `halfvec_cosine_ops` for HNSW, the maximum indexed dimensions for halfvec, iterative index scans for halfvec, the cast semantics float4 to halfvec (rounding, range limit 65504, subnormals) and back, and the version each site runs (Supabase's offered versions and how an upgrade is done there). The repository already creates halfvec columns and halfvec HNSW indexes (0308, 0811), so halfvec exists wherever those migrations ran; confirm which setup files fold them.
2. Every reader and writer of `document_chunks.embedding` in SQL and TypeScript (retrieval legs, legacy pipeline RPCs, translations, identifier and table legs, vector sync, fine-tune export, scope centroids, dup clusters, rechunk, re-embed, validation, semantic cache, eval harness), and which of them the switch must cover.
3. How the existing profile machinery reads and writes `chunk_embeddings` today (`embed-write.ts`, `match_chunks_by_profile`, the halfvec branch of `hybrid_search_chunks`), whether a same-model halfvec profile can share one provider call, and what changes for everything keyed on a profile id (D-04).
4. Expected sizes: bytes per halfvec(1536) row in heap or TOAST (it is still above the TOAST threshold), HNSW size per vector for float4 and halfvec at m=64, build memory and time at the medical row counts, and HNSW insert cost per row.
5. The fp16 rounding effect on cosine similarity for normalized `text-embedding-3-small` vectors, and the expected top-k overlap; what the noise band should be.
6. The live index-build path on Supabase: CONCURRENTLY limits, the Management API timeout, the SQL editor's limits, an invalid index after a cancelled build, and the empty-partial-index-then-batched-conversion alternative (D-07).
7. What removing the float4 copy really frees (TOAST pages are reused, not returned to the OS, without VACUUM FULL or a rewrite) and what each reclaim step locks.
</open_questions>

<canonical_refs>
## Canonical References

- `AGENTS.md` sections 6 (RAG pipeline, writer timeouts 1031 and 1032, publish flips in place 1033, bounded lexical legs 1035, 1036 and 1043, BM25 filter parity, embedding profiles and BGE-M3) and 15 (quality checklist).
- `.planning/proposed/v6.0-domain-sites/ROADMAP.md` (Phase 12 entry) and `REQUIREMENTS.md` (VEC-01 to VEC-08).
- `supabase/migrations/0307_embedding_profiles.sql`, `0308_chunk_embeddings.sql`, `0309_profile_activation.sql`, `0315_reembed_functions.sql`, `0408_profile_chunk_writer.sql`, `0811_bge_m3_profile.sql`, `0930_access_retrieval_functions.sql`, `1033_publish_hot_flip.sql`, `1043_lexical_gather_bounded.sql`.
- `src/lib/rag/ingest/stages/embed-write.ts`, `src/lib/rag/ingest/reembed/cli.ts`, `src/lib/rag/embeddings/`, `src/lib/rag/backend/`, `src/lib/env.ts`, `scripts/init-env.js`, `scripts/config-server.js`, `scripts/config-ui/index.html`, `config/rag/settings-classification.json`.
- `eval/harness/run-profile-compare.mts`, `eval/config/latency-budgets.json`, `python -m rag_eval.gate`, `python -m rag_eval.ship_check`.
- `scripts/ci/check-migration-numbers.mjs`, `scripts/ci/check-rag-boundary.mjs`, `node scripts/check-config.mjs`.
- `.claude/rules/supabase-access.md` (how each site's database is reached; every write needs the owner's approval).
- `.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/08.1-GATES.md` and `phases/09-structure-time-reference-capabilities/09-GATES.md` (how gates are registered in this milestone).
</canonical_refs>

<deferred>
## Deferred Ideas

- Binary or scalar quantization beyond halfvec (bit vectors with re-scoring), dimension reduction of `text-embedding-3-small` (shortened embeddings), IVFFlat, DiskANN or other index types not on Supabase, and different HNSW parameters.
- Reclaiming dead space alone (VACUUM FULL, a table rewrite) as a standalone measure: offered to the owner only if the VEC-01 reading shows it matters, not planned as a build here.
- Moving `chunk_translation_embeddings` or the semantic cache, which already store halfvec.
</deferred>
