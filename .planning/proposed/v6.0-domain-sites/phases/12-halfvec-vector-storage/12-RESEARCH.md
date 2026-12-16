# Phase 12: Half-Precision Vector Storage - Research

**Researched:** 2026-12-08 (UTC), branch `plan/halfvec`
**Domain:** pgvector `halfvec` storage and HNSW indexing on Supabase Postgres; the myRAG dense retrieval path, embedding write path and eval harness
**Confidence:** HIGH on repository facts and on the medical measurements; MEDIUM on sizing extrapolations and build timings; LOW where marked `[ASSUMED]`

<user_constraints>
## User Constraints (from CONTEXT.md)

CONTEXT.md has no "Claude's Discretion" heading. The points it leaves open ("open, the planner decides", D-03; "the planner records which path it chose", D-07) are the discretion areas; they are answered in this file with the alternative not taken.

### Locked Decisions (verbatim from 12-CONTEXT.md, `## Decisions`)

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
- **D-11: Migration numbers from 1046.** On 2026-12-08 the scan of every origin branch found 1042 and 1043 on main, 1044 reserved by `exec/quick-gather-limit-default` and 1045 by `exec/quick-lexical-partial-gin`; Phase 9 claims 1037 to 1041 by its executors' scans. Plan text names 1046 upward as candidates; each executor scans every origin branch and the plan text again at execution time, takes the smallest free number, reserves it with a pushed header-only placeholder before writing a body, and runs `node scripts/ci/check-migration-numbers.mjs`.
- **D-12: Site order is the owner's.** Medical is recommended first (largest vector storage, index closest to the instance's memory). For each site the sequence is: measurement, migration apply, conversion, index, reading, switch, and later the removal of the float4 copy. Every write to a site's database (migration, conversion, index build, a switch value, the removal) is an owner-started step from a run sheet the session prepares; the general production site is never touched before the owner says so.

### Claude's Discretion (the open points, answered below)

- Storage option among D-03 (a) to (d): see "Storage Option Comparison".
- Index build path of D-07: see "Index Build Path".

### Deferred Ideas (OUT OF SCOPE, verbatim)

- Binary or scalar quantization beyond halfvec (bit vectors with re-scoring), dimension reduction of `text-embedding-3-small` (shortened embeddings), IVFFlat, DiskANN or other index types not on Supabase, and different HNSW parameters.
- Reclaiming dead space alone (VACUUM FULL, a table rewrite) as a standalone measure: offered to the owner only if the VEC-01 reading shows it matters, not planned as a build here.
- Moving `chunk_translation_embeddings` or the semantic cache, which already store halfvec.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description (short) | Research Support |
|----|---------------------|------------------|
| VEC-01 | Measurement first, per site, numbers only | "Sizing": the eight read-only queries used on medical (reusable as the per-site read), measured numbers, the inconsistency resolved (most TOAST is free space). |
| VEC-02 | halfvec(1536) + HNSW halfvec_cosine_ops behind a switch; off = today | "Storage Option Comparison" (recommended option B/D), "Architecture Patterns" (switch shape, default `float4` runs the 1043 query text unchanged), config-sync locations. |
| VEC-03 | Conversion by cast, report-first, batched per tenant; dual write from one provider call | Pattern 2 (DB trigger maintains the copy for every float4 writer, 12+ writers listed), Pattern 3 (keyset batch over `idx_document_chunks_tenant_current_id`, 1027-style report-first CLI); pitfall on D-06 "current ready only". |
| VEC-04 | Live index build, CONCURRENTLY run sheet, validity check | "Index Build Path": empty-index-in-migration then incremental maintenance (recommended for sites up to ~200k vectors), CONCURRENTLY run sheet as recovery and large-site path; Supabase limits cited. |
| VEC-05 | Read switch on every dense leg; incomplete tenant answered from float4 and traced | "Reader and Writer Inventory" (must-switch set: `hybrid_search_chunks` dense leg, both lexical legs' similarity, `rag_bm25_search_chunks` similarity, two called legacy RPCs, Python core args parity); per-tenant readiness state (Phase 4.4 precedent). |
| VEC-06 | Pre-registered recall reading, storage and latency beside it | "Precision and Noise Band", "Validation Architecture"; report contract only carries recall@5/@10, MRR and nDCG@context_k (gap for recall@20, nDCG@10). |
| VEC-07 | Rollback and reclaim per site | "Reclaim and Rollback": what each step frees and locks, removal blockers (16 SQL readers that equate "has a vector" with `embedding IS NOT NULL`). |
| VEC-08 | Isolation and reach | "Security Domain", isolation patterns: guard trigger copying `tenant_key`, service-role grants (0410/1024), cascade + `rag_purge_store_inventory`, access canary matrix, two-tenant RPC tests. |
</phase_requirements>

## Project Constraints (from CLAUDE.md / AGENTS.md)

- New `.env.local` variables mirrored in `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js`, Config UI; classified in `config/rag/settings-classification.json` (`node scripts/ci/check-settings-classification.mjs`); `node scripts/check-config.mjs` passes.
- Every new component has a switch; off reproduces today's behaviour; defaults change only through a pre-registered gate, `rag_eval.ship_check` and the owner.
- Strict "information not available", webSearch with Exa, `source_images`, `{{context}}`, voice and embed chat must not change with the switch off.
- Multi-tenant isolation must not weaken; RLS on, service-role-only `rag_*` functions; tests in both tenancy modes.
- All knowledge-base retrieval goes through `@/lib/rag` (`scripts/ci/check-rag-boundary.mjs`).
- pgvector stays in schema `public` (0425 stops with 55000 otherwise).
- Migration re-run rules: a redefinition of `hybrid_search_chunks` / `rag_bm25_search_chunks` builds on the 1043 bodies; every filter parameter of `hybrid_search_chunks` exists with the same predicate in `rag_bm25_search_chunks` (`tests/rag-db/bm25-filter-parity.test.mts`); writers that change many rows carry `SET statement_timeout` (1031, 1032); no index on `document_chunks` may name `is_current` or `status` (1033, `tests/rag-db/publish-hot-flip.test.mts`).
- Log prefixes in brackets, counts and ids only, never vectors or text; no secrets; placeholder values in tests and docs.
- Supabase SQL writes need the owner's approval in the executing session (`.claude/rules/supabase-access.md`); never read or use `SUPABASE_SERVICE_ROLE_KEY`.
- Quality gate before hand-off: `npx next typegen && npx tsc --noEmit -p tsconfig.json`, lint, `node scripts/ci/check-zod-isolation.mjs`, `node scripts/ci/check-rag-boundary.mjs`.
- Domain-neutral: no site, tenant or profile value of a deployment in `src/`, `scripts/`, `tests/`, `config/`, `supabase/`.

## Summary

**The medical measurement changes the size of the prize.** A read-only catalog read on `myrag-medical` (2026-12-08 11:15 UTC, numbers in "Sizing") resolves the CONTEXT inconsistency: `document_chunks` holds 50,604 rows, of which 50,179 carry a float4 vector (45,033 current and ready, 5,088 of failed versions, 58 processing); every stored vector is 6,148 bytes; yet the TOAST relation is 6,173,646,848 bytes and the heap 1,133,887,488 bytes with `n_dead_tup = 0`. Live float4 vectors account for about 0.31 GB of TOAST; the remaining ~5.3 GB or more of the TOAST file, and most of the 1.1 GB heap, is free space inside the files left by earlier deletions (Phase 9 retire/purge), already vacuumed and reusable but not returned to the operating system. The HNSW index is 307,322,880 bytes (293 MiB), which at about 8 KB per float4 graph element is ~37.5k distinct vectors (identical vectors of failed-version duplicates share one element). halfvec would save at today's size about 0.15 GB of TOAST (only after the float4 copy is removed and the table rewritten) and about 145 MiB of index; a `VACUUM FULL` or `pg_repack` of `document_chunks` alone would return about 6 GB. This is exactly the D-02 case: the first plan must put both options side by side for the owner (`checkpoint:decision`), and the halfvec work is justified mainly by index RAM headroom as the corpus grows (293 MiB float4 index vs `shared_buffers` 512 MB on a 2 GB Small instance; a float4 index passes `shared_buffers` near ~65k distinct vectors, a halfvec index near ~130k).

**If the owner continues, build option B realised as D: keep the profile id `openai-3-small-1536`, and keep its half-precision copy in a new dedicated table** (one row per chunk: `chunk_id` primary key with `ON DELETE CASCADE` to `document_chunks`, `tenant_key` copied by a guard trigger, `embedding halfvec(1536) NOT NULL`, one plain HNSW `halfvec_cosine_ops` index m=64 ef_construction=200), **maintained by an AFTER INSERT/UPDATE OF embedding trigger on `document_chunks` that casts the float4 value for tenants enabled in a per-tenant state table**, and read by `hybrid_search_chunks` and `rag_bm25_search_chunks` (and the two legacy RPCs the app calls) when a new query-side parameter asks for `halfvec` and the tenant's state is `ready`; otherwise the unchanged 1043 float4 path runs and the dense mode reports the fallback. This meets every D-04 criterion: no profile id changes (so none of the ~12 profile-keyed consumers moves: config hash, scope-gate and dup-cluster cells, translation planning via `embedding-model-languages.json`, semantic-cache calibration, external collection names, ingest fingerprint, calibrated floors); one provider call by construction (the database casts); every one of the 12+ float4 writers is covered without editing them; HOT publish flips are untouched (the flip does not set `embedding`; the trigger is not an index); the way back is the switch, or `DROP TABLE` which frees the copy at once. The per-tenant state follows the Phase 4.4 BM25 precedent (`rag_lexical_stats_state`, fallback with a stage detail, never a refusal).

**Alternative not taken: option (a)**, a new same-model profile in `chunk_embeddings`. Its readers already branch on profile storage, which would make float4 removal easier, but it changes the active profile id and so moves every profile-keyed consumer, needs `RAG_EMBEDDING_PROFILES=on` on every site, makes two provider calls per chunk under today's `embed-write.ts` (`embedForTarget` calls once per target), embeds queries through a different code path, and returns NULL similarity for lexical hits (which feed the refusal floor). Option (c) rewrites every `document_chunks` row non-HOT (re-inserting each into the float4 HNSW and 19 other indexes); option (e), a half-precision expression index over the float4 column (pgvector's own recommendation), halves the index with no copy at all but never halves storage; it is the cheapest answer if the owner decides index RAM is the only concern, and it is recorded as the alternative for that decision.

**Primary recommendation:** Plan 1 = the VEC-01 read on each site plus an owner `checkpoint:decision` presenting (i) reclaim dead space (pg_repack/VACUUM FULL), (ii) halfvec copy (option B/D), (iii) half-precision expression index only (option e); then build B/D with an empty HNSW index created in the migration and maintained by the batched cast conversion, a per-tenant state, a read switch defaulting to `float4`, and float4 removal split into "drop the float4 HNSW index" (cheap, this phase) and "clear float4 values" (blocked by 16 readers, deferred unless a site's live float4 TOAST becomes material).

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Half-precision copy of each chunk vector | Database / Storage | — | A cast inside Postgres from the stored float4 value; no provider call, no app code on the write path. |
| Keeping the copy in step with every float4 writer | Database (trigger on `document_chunks`) | API (conversion CLI for existing rows) | 12+ writers (SQL and TS) set `embedding`; a trigger covers all of them, including legacy TS inserts. |
| Per-tenant readiness (converting/ready/disabled) | Database (state table, service role) | CLI (`enable`, `convert`, `check`, `disable`) | Same shape as `rag_lexical_stats_state` (Phase 4.4). |
| Choosing float4 or halfvec for a dense leg | API / Backend (`src/lib/rag/backend/pgvector.ts` builds args from config) | Database (function checks tenant state, falls back) | Query-side env switch; the SQL refuses to serve halfvec for a tenant that is not `ready`. |
| Tenant isolation of the copy | Database | — | Guard trigger copies `tenant_key` from the chunk; search joins `document_chunks` with the existing tenant and access filters; RLS on without policies, no grants to anon/authenticated. |
| Recall, storage and latency reading | Eval tooling (`eval/`, `eval/harness/`) | Owner (live runs) | Fixture proves wiring; the site golden set reading is owner-started. |
| HNSW build on a live site | Database (migration creates empty index) | Owner run sheet (psql) for CONCURRENTLY rebuilds | Keeps every statement under the Management API's ~2 min limit on medical-sized sites. |

## Standard Stack

### Core

| Component | Version | Purpose | Why Standard |
|-----------|---------|---------|--------------|
| pgvector `halfvec` type | added in 0.7.0 (2024-04-29) `[CITED: github.com/pgvector/pgvector/blob/master/CHANGELOG.md]`; medical runs 0.8.2 (= Supabase default there) `[VERIFIED: medical catalog read, 2026-12-08]` | 2-byte float storage, `2 * dimensions + 8` bytes `[CITED: pgvector README]` | Already used by `chunk_embeddings`, `chunk_translation_embeddings`, `rag_semantic_cache` in this repo. |
| HNSW `halfvec_cosine_ops` | halfvec indexable up to 4,000 dims; `vector` up to 2,000 `[CITED: pgvector README]` | ANN index on the copy | Same m=64, ef_construction=200 as today's index. |
| Iterative index scans | added 0.8.0 `[CITED: CHANGELOG]`; repo enables `relaxed_order`/`strict_order` per call and refuses below 0.8 (`1043_lexical_gather_bounded.sql:392-399`) | Keeps filtered HNSW scans from under-filling | The halfvec branch uses the same `hnsw.ef_search` and `hnsw.iterative_scan` code as the float4 branch. |
| Postgres | 17.12 on medical `[VERIFIED: medical catalog read]` | — | — |

pgvector 1.0.0 was released on 2026-12-08 and "Enabled iterative index scans by default for HNSW" `[CITED: CHANGELOG]`; Supabase's default on medical is still 0.8.2. When a site moves to 1.0, `hybrid_search_chunks` with `p_iterative_scan = 'off'` no longer sets anything and would inherit the new default: a pre-existing behaviour change for both float4 and halfvec, to be watched, not caused by this phase.

### Supporting

| Tool | Purpose | When to Use |
|------|---------|-------------|
| `pg_repack` (Supabase extension, client run with `-k`) | Online rewrite to return free space to the OS; ACCESS SHARE lock; needs a primary key; non-superuser needs pg_repack 1.5.2+; "free disk space about twice as large as the target table and its indexes" `[CITED: supabase.com/docs/guides/database/extensions/pg_repack]` | Reclaim step (dead space today; float4 values after removal). |
| psql over the direct connection or the Session pooler (port 5432) | Long DDL (CONCURRENTLY build/rebuild) with `SET maintenance_work_mem`, `SET max_parallel_maintenance_workers`, `SET statement_timeout = '0'` `[CITED: supabase.com/docs/guides/troubleshooting/increase-vector-lookup-speeds-by-applying-an-hsnw-index-ohLHUM]` | Index rebuild path, owner run sheet. |
| `pg_stat_progress_create_index` | HNSW build progress (`initializing`, `loading tuples`) `[CITED: pgvector README]` | During a CONCURRENTLY build. |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Dedicated table (option B/D) | `chunk_embeddings` under a new profile id (option a) | Readers already branch on storage; but profile id moves ~12 consumers, two provider calls, `RAG_EMBEDDING_PROFILES=on` required. |
| Dedicated table | `chunk_embeddings` rows under the legacy profile id | Overloads the profile machinery (rows of a `legacy_column` profile in `chunk_embeddings`); abandoning needs DELETE + VACUUM instead of DROP TABLE. |
| Copy + read switch | Expression HNSW `((embedding::halfvec(1536)) halfvec_cosine_ops)` on `document_chunks` (option e) | No copy, no conversion, no trigger; halves the index only; storage never halves. Recommended by pgvector's benchmark author ("storing the vector in the table and quantizing to halfvec in the index") `[CITED: jkatz05.com/post/postgres/pgvector-scalar-binary-quantization/]`. |

**Installation:** none. No npm, PyPI or crates package is added. `pg_repack` is a Supabase server extension enabled by the owner if the reclaim option is chosen.

## Package Legitimacy Audit

No external packages are installed by this phase (no `npm install`, `pip install` or `cargo add`). The test harness already pins `@electric-sql/pglite` 0.5.17 and `@electric-sql/pglite-pgvector` 0.0.18 (`package.json:158-159`).

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Storage Option Comparison

Criteria from D-04 (plus the phase goal "about half the space"). Evidence for each cell is in the inventory and pitfalls below.

| Criterion | (a) new profile in `chunk_embeddings` | (b) storage mode, same profile id, copy in `chunk_embeddings` | (c) column on `document_chunks` | **(d) dedicated table, same profile id (= recommended "B/D")** | (e) expression index only (outside D-03) |
|---|---|---|---|---|---|
| Off = today byte for byte | Yes (profile not active) | Yes | Yes if column unused | Yes: default `float4` runs the 1043 query text; no state row → trigger writes nothing | Yes |
| One provider call per chunk | **No** today: `embedForTarget` embeds per target (`embed-write.ts:120-133`); needs target dedupe + a cast-derive (`rag_reembed_derive_batch` only derives from halfvec sources and applies `l2_normalize(subvector(...))`, `0442`) | Yes (DB cast) | Yes (DB cast) | Yes (DB cast in trigger) | Yes (no copy) |
| Nothing keyed on profile id changes | **No**: config hash `embedding_profile_id` (`config-hash.ts:430`), scope-gate cells `embedding_profile_id|rag_mode` (`scope/calibration.ts`), dup params `by_profile` (`tuning-params.ts:179-182`), semantic-cache calibration per profile (`cache/threshold.ts:38`), external collection names (`backend/index-params.ts:28-40`), ingest fingerprint part (`ingest/fingerprint.ts:162`), translation planning (`planTranslations(profileId)`, `config/rag/embedding-model-languages.json`), `score_calibration`/1034 calibrated floors, rollouts, `RAG_QUERY_TRANSLATE_DISABLED_PROFILES` | Yes | Yes | Yes | Yes |
| Refusal behaviour unchanged with switch on | **No**: lexical-hit similarity is NULL for halfvec storage (`1043:495-497`, BM25 `1043:1094-1096`, `1179-1181`) and `similarityFloor` skips NULL (`refusal/floor.ts:80-88`) | Needs the same lexical-similarity edit (planned) | Same | Same edit planned: lexical hits get similarity from the copy | Same edit (expression) |
| Tenant isolation | Existing guard + canaries | Existing guard | Same row, unchanged | New guard trigger copying `tenant_key` + canaries (new tests) | Unchanged |
| Way back | `rag_rollback_embedding_profile` | Switch; DELETE + VACUUM | Switch; column stays until rewrite | Switch, `disable` per tenant (immediate), or `DROP TABLE` (instant space return) | Switch; DROP INDEX |
| 1033 rule / HOT flip | Unaffected | Unaffected | Conversion UPDATE is non-HOT on full pages: re-inserts each row into float4 HNSW (3.4–15 ms) and ~19 other indexes; doubles heap | Unaffected (trigger fires only when `embedding` is in the SET list; the flip sets `is_current`, `status` only, `0806:608`) | Unaffected (expression names only `embedding`) |
| Re-run rules | Touches 1043 bodies (lexical similarity) | Touches 1043 bodies | Touches 1043 bodies | Touches 1043 bodies + 0930 mode files (legacy RPCs) | Same |
| Halves storage | Yes after float4 retirement | Yes after removal | Yes after removal + rewrite | Yes after removal + rewrite | **No** (index only) |
| Float4 removal effort | Lowest: readers branch on active profile storage | High (16 readers) | High | High (16 readers) | n/a |
| Needs `RAG_EMBEDDING_PROFILES=on` | **Yes** (a site-wide behaviour change of its own; `env.ts:345` default `off`, classified `both`/`reembed` at `settings-classification.json:197-199`) | No | No | No | No |

**Recommendation: (d) with (b)'s identity ("B/D").** It is the only candidate that meets every D-04 criterion without moving a profile-keyed consumer and without editing the 12+ float4 writers.

**Alternative not taken: (a).** Choose (a) instead only if the owner plans to retire the float4 column soon on several sites (its readers already handle "vectors live in `chunk_embeddings`"), and accept a `checkpoint:decision` that registers every consumer listed in the table, rebuilds scope centroids, dup clusters and external collections, and proves the query-embedder path change.

**One-way-door and behaviour flags (each needs a `checkpoint:decision` in the plan):**
1. **Reorder decision (D-02):** the medical numbers show reclaimable space dominates; the owner chooses reclaim, halfvec, expression index, or a combination before any build.
2. **Lexical-hit similarity from the copy (VEC-05):** with the switch on, lexical hits' similarity is computed from halfvec instead of float4 (Δ ≈ 1e-5, see "Precision"); refusal-floor decisions can flip only for items within ~1e-4 of the floor. Behaviour-changing by design, gated by D-08.
3. **Clearing float4 values (VEC-07 step 2)** is a one-way door for precision: the way back is a cast up (fp16 values) or a paid re-embed. Dropping the float4 HNSW index (step 1) is reversible by rebuilding it.
4. After step 2, turning the read switch off (or `RAG_PIPELINE=legacy` uncovered RPCs) leaves dense search with no vectors: the off position stops being safe. The removal command must refuse while the switch can be off, and the config gate should block that change.

## Reader and Writer Inventory

Newest bodies found by scanning every migration in apply order (common file, then mode file) and keeping each function's last definition; TypeScript callers by grep. "Must switch" = must read the copy when the switch is on (VEC-05). "Blocks removal" = equates "has a vector" with `embedding IS NOT NULL` or reads float4 values, so clearing float4 breaks it.

### SQL readers

| Function (newest file) | What it does with `document_chunks.embedding` | Disposition |
|---|---|---|
| `hybrid_search_chunks` (`1043`) dense leg | `c.embedding <=> $1::vector(dims)`, filter `c.embedding IS NOT NULL` (`1043:368-371`) | **Must switch** |
| `hybrid_search_chunks` (`1043`) lexical leg | similarity of lexical hits `1 - (c.embedding <=> $15)` when storage `legacy_column` (`1043:495-497`, `618-620`) | **Must switch** (feeds the refusal floor) |
| `rag_bm25_search_chunks` (`1043`) | same lexical-hit similarity (`1043:1094-1096`, `1179-1181`); no dense leg | **Must switch**; receives the new arg automatically via `bm25ArgsFrom` (`pgvector.ts:222-229`), so it must accept it |
| `match_document_chunks` (`0930_….single-tenant.sql`), `match_documents_by_workspace` (`0930_….multi-tenant.sql`) | legacy pipeline dense search; the only legacy RPCs `src` calls (grep: one call each, `backend/supabase-rpc.ts`) | **Must switch** (or document: no effect under `RAG_PIPELINE=legacy`, blocks removal) |
| `match_documents`, `match_document_chunks_optimized` (single-tenant 0930), `match_document_chunks_by_org`, `match_documents_by_organization` (multi-tenant 0930) | float4 dense search | Not called by `src`/`scripts`/eval (grep); unaffected; return nothing after step 2 |
| `match_chunks_by_profile` (`0930`) | reads `chunk_embeddings` only | Unaffected |
| `hybrid_search_translations` (`0933`) | reads `chunk_translation_embeddings` (halfvec already) | Unaffected |
| `rag_cache_check` / `rag_cache_store` (`0931`/`0603`) | cache's own halfvec of the query, keyed by profile id | Unaffected |
| `rag_validate_chunks` (`0704`), `rag_validate_chunks_for_groups` (`0742`) | legacy branch: `c.embedding IS NOT NULL` as "has a vector" | Unaffected now; **blocks removal** (would drop every external-backend hit) |
| `rag_vector_sync_chunk_row`, `…_document_rows` (`0742`), `…_bucket_rows`, `…_reconcile_summary` (`0707`); trigger compare `o.embedding::text` (`0742`) | pushes `c.embedding::real[]` to Weaviate/Qdrant for the legacy profile | Unaffected now; **blocks removal** (switch to cast-up from the copy; external values become fp16-rounded) |
| `rag_finetune_export_vectors` (`1022`), index `idx_document_chunks_tenant_current_id … WHERE embedding IS NOT NULL` (`1033:60`) | exports float4 values; keyset index predicate | **Blocks removal** |
| `rag_scope_centroids_rebuild` (`0987`), `rag_scope_centroids_on_chunks_update` | legacy branch already casts `c.embedding::halfvec` | Unaffected (same values as the copy); **blocks removal** |
| `rag_dup_candidates` (`0857`) | `x.embedding <=> y.embedding` on the legacy column for the active profile | Unaffected; **blocks removal** |
| `rag_vectors_complete`, `rag_deferred_embed_chunks` (`0359`) | `c.embedding IS NULL` = "still needs a vector" for jobs in status `embedding` | **Blocks removal** (critical: would re-embed, i.e. paid calls, or never complete) |
| `rag_fingerprint_backfill_page` (`0808`) | "has legacy vector" from `c.embedding IS NOT NULL` | **Blocks removal** (every document would look affected) |
| `rag_activate_embedding_profile` (`0706`), `rag_rollback_embedding_profile` (`0425`) | legacy coverage counts | Blocks removal (rollback to legacy refused, acceptable) |
| `rag_chunking_usage_page`, `rag_chunking_purge_batch` (`1027`) | counts "chunks with vector" | Report numbers change after removal; not blocking |
| `rag_rebuild_activate`/`rag_rebuild_rollback` (`1032`), `rag_rollout_rebuild_publish_tenant`/`…_restore_tenant` (`1032`), `rag_recaption_candidates`/`rag_recaption_rollback_run` (`0813`) | save and restore float4 vectors around rebuilds | **Blocks removal** |

### SQL writers of `document_chunks.embedding` (all covered by the trigger; none needs editing)

`rag_write_chunks` (`0812`, upsert `embedding = EXCLUDED.embedding`), `rag_write_profile_chunks` (`0801`), `rag_write_deferred_vectors` (`0359`), `rag_reembed_write_batch` (`0425`), `rag_reembed_derive_batch` (`0442`, chunk_embeddings only), `rag_recaption_write_chunk` / `rag_recaption_rollback_run` (`0813`), `rag_rebuild_rollback`, `rag_rollout_rebuild_restore_tenant` (`1032`), `rag_publish_document_version` (`0806:599`, demotion sets NULL, D-58), `rag_soft_delete_document` (`0357`), `rag_reject_upload` (`0803`), `rag_write_chunk_translations` (`0810`, translations table only).

### TypeScript and script writers (direct inserts, legacy ingestion; covered by the trigger)

`src/app/api/process-document/route.ts:554`, `src/app/api/ai-to-rag/route.ts:216`, `src/lib/supabase.ts:245,286`, `src/lib/rag/ingest/backfill/orchestrate.ts:457`, `scripts/rag/reprocess-documents.js:286`.

### Other touch points for the read switch

| Touch point | Why |
|---|---|
| `src/lib/rag/backend/pgvector.ts` (arg builder; `dense_mode` parse accepts only `'ann'`/`'exact'`, `pgvector.ts:168`) | Pass the storage arg; map a fallback marker to the trace. |
| `rag-sidecar/src/rag_sidecar/retrieval/args.py` and `tests/fixtures/python-parity/rpc-args.json` | The Python retrieval core mirrors `buildRpcArgs` "key for key and in order"; a new key must be mirrored or the parity test fails. |
| `src/lib/rag/backend/supabase-rpc.ts` (`vectorSearch`) | Legacy RPC args. |
| `eval/harness/pglite-supabase.mts:312` | Seeds float4 directly; an eval arm with the switch on must enable and convert the fixture tenant first. |
| `src/lib/rag/v2/config-hash.ts` | Add a key only for the non-default value (Phase 5.4 pattern), so off keeps every hash. |

Voice (`/api/internal/voice-rag`) and embed chat go through the same `runRetrieval` paths; they need no change of their own.

## Architecture Patterns

### System Architecture Diagram

```
 WRITE PATH (unchanged callers)                         READ PATH
 provider call (1x) ──> float4 JSON                     query text ──> embed (unchanged, legacy embedder)
        │                                                     │
        v                                                     v
 any float4 writer (rag_write_chunks, deferred,      pgvector.ts builds args (+ p_dense_storage from env)
 re-embed, recaption, rebuild restore, legacy TS)            │
        │ INSERT / UPDATE OF embedding                       v
        v                                            hybrid_search_chunks / rag_bm25_search_chunks
 document_chunks.embedding (float4) ──trigger──┐       │ p_dense_storage = 'float4' ──> 1043 query text (today)
        │                    (tenant state      │       │ = 'halfvec' ─┬─ tenant state ready? ── no ──> float4 path,
        │                     enabled?)         v       │              │                                 dense_mode marks fallback
        │                         halfvec copy table     │              └─ yes ──> HNSW halfvec scan on copy JOIN document_chunks
        │                         (cast, guard copies    │                         (same filters, tenant, access groups),
        │                          tenant_key)           │                         lexical-hit similarity from copy
        v                              │                 v
 HNSW float4 (today)        HNSW halfvec (built empty   fused hits ──> rerank ──> refusal floor ──> answer
                             in migration, maintained)
 CONVERSION: report-first CLI ──> per-tenant keyset batches (cast INSERT ... ON CONFLICT) ──> check ──> state = ready
 REMOVAL (owner, later): step 1 DROP INDEX CONCURRENTLY float4 HNSW; step 2 (blocked by 16 readers) clear float4 + pg_repack
```

### Recommended structure (names are the planner's; placeholders here)

```
supabase/migrations/
  10xx_halfvec_store.sql        # copy table, guard trigger, state table, empty HNSW, trigger on document_chunks, purge inventory row, grants
  10xx_halfvec_search.sql       # hybrid_search_chunks + rag_bm25_search_chunks from 1043 bodies with p_dense_storage
  10xx_halfvec_legacy_rpcs.*.sql# match_document_chunks / match_documents_by_workspace (mode files, from 0930)
  10xx_halfvec_convert.sql      # batch, check, status functions (SET statement_timeout)
src/lib/rag/halfvec/            # CLI (enable|convert|check|status|disable), report-first
tests/rag-db/halfvec-*.test.mts # schema, off-equals-today, trigger coverage, two-tenant, purge, canary, HOT
eval/harness/dense-leg-run.mts  # top-k overlap and dense-leg timing (copy of lexical-leg-run.mts pattern)
```

### Pattern 1: Read switch with per-tenant readiness (copy Phase 4.4)
**What:** env `RAG_*` (query-side, default `float4`) → arg `p_dense_storage text DEFAULT 'float4'` on `hybrid_search_chunks` and `rag_bm25_search_chunks`. With `'float4'` the function executes exactly the 1043 statements. With `'halfvec'` it reads the tenant's state row; not `ready` → float4 statements and a fallback marker; `ready` → copy branch.
**Precedent:** `RAG_LEXICAL_SCORING=bm25` is effective only for a tenant whose statistics are ready; otherwise the `ts_rank_cd` leg serves and the stage records `lexical_stats_unavailable` (AGENTS.md §6 Phase 4.4). Signature changes use the `drop_overloads` block at the top of `1043` (lines 1-62).
**Copy branch shape (from the existing halfvec branch, `1043:373-378`):**
```sql
-- Source: 1043_lexical_gather_bounded.sql:373-378 (chunk_embeddings branch), adapted; v_dims comes from embedding_profiles
v_from := ' public.<copy_table> h JOIN public.document_chunks c ON c.id = h.chunk_id JOIN public.documents d ON d.id = c.document_id ';
v_vec  := format('h.embedding OPERATOR(public.<=>) $1::public.halfvec(%s)', v_dims);
-- v_filter keeps every 1043 predicate (tenant $2, current/ready, access keys, dates, scopes, versions, identifiers ...)
-- but NOT ' AND c.embedding IS NOT NULL ' (otherwise the leg dies once float4 is cleared)
```
Lexical-hit similarity in the copy branch: `(1 - ((SELECT h.embedding FROM public.<copy_table> h WHERE h.chunk_id = c.id) OPERATOR(public.<=>) $15::public.halfvec(dims)))::double precision`.

### Pattern 2: Trigger-maintained copy (one provider call by construction)
```sql
-- shape only; SECURITY DEFINER, SET search_path = '' like the repo's guards
CREATE TRIGGER rag_halfvec_copy AFTER INSERT OR UPDATE OF embedding ON public.document_chunks
  FOR EACH ROW EXECUTE FUNCTION public.rag_halfvec_copy();
-- body: IF NOT EXISTS (state row for NEW.tenant_key in ('converting','ready')) THEN RETURN NULL;
--       IF NEW.embedding IS NULL THEN DELETE FROM copy WHERE chunk_id = NEW.id;            -- D-58 demotion
--       ELSE INSERT INTO copy (chunk_id, tenant_key, embedding) VALUES (NEW.id, NEW.tenant_key, NEW.embedding::public.halfvec(1536))
--            ON CONFLICT (chunk_id) DO UPDATE SET embedding = EXCLUDED.embedding
--            WHERE copy.embedding IS DISTINCT FROM EXCLUDED.embedding;                      -- no HNSW re-insert on identical rewrite
```
Statement-level transition tables cannot be used with a column list (`UPDATE OF`), so the trigger is row-level `[ASSUMED: PostgreSQL rule, verify in executor test]`. There are already ~23 triggers on `document_chunks` (vector sync, scope centroids, lexical stats, dup clusters, access groups), so this is an established pattern.
**Cast identity:** `halfvec_in` parses text with `strtof` then `Float4ToHalfUnchecked`; `vector_to_halfvec` uses `Float4ToHalf` on the stored float4 `[CITED: github.com/pgvector/pgvector/blob/master/src/halfvec.c]`. The float4 column was itself parsed with `strtof`, so a copy cast from the stored float4 equals a halfvec parsed from the same JSON (single round-to-nearest-even step, F16C `_cvtss_sh(num, 0)` `[CITED: src/halfutils.h]`). Do **not** `l2_normalize` (the derive path in `0442` does); a plain cast keeps trigger-written and converted rows bit-identical.

### Pattern 3: Report-first batched conversion (copy 1027)
- Keyset over `idx_document_chunks_tenant_current_id (tenant_key, id) WHERE embedding IS NOT NULL` (exists on medical, 22 MB): `WHERE c.tenant_key = $1 AND c.id > $after AND c.embedding IS NOT NULL ORDER BY c.id LIMIT $n` → `INSERT … SELECT c.id, c.tenant_key, c.embedding::halfvec(1536) … ON CONFLICT DO NOTHING`.
- Function `SECURITY INVOKER`, `SET search_path = ''`, `SET statement_timeout = '120s'`, `PERFORM public.rag_assert_tenant_key(p_tenant_key)`, `p_apply boolean` (dry counts = applied counts), returns `next_after`, `has_more` — exactly the `rag_chunking_purge_batch` shape (`1027:488-540`).
- CLI: without `--apply` it reports and exits 2; `--apply` needs `--database-host <host>` equal to the host the report prints (`src/lib/rag/chunking/cli.ts:116-124`); prints counts, ids-free.
- Do not reuse `rag_reembed_derive_batch`: it picks `ORDER BY c.id LIMIT p_limit` with a NOT EXISTS anti-join and no cursor (`0442`), so each batch rescans finished rows.

### Anti-Patterns to Avoid
- **Editing every float4 writer for the dual write:** 12+ writers in SQL and TS; one missed writer leaves holes a `ready` tenant would serve from. Use the trigger.
- **Copying only current-and-ready rows (D-06 literally):** `rag_approve_upload` publishes versions written earlier (pending_review), `rag_retry_ingestion_job` resumes failed versions (1028), deferred publish completes later; their rows get float4 at write time and are flipped later without touching `embedding`. Convert every row with `embedding IS NOT NULL` for the tenant (on medical +5,146 rows, 11%); the trigger keeps the invariant "copy exists iff float4 exists".
- **Publishing writes into the copy:** never make the publish insert copies; that would turn the 1033 HOT flip back into HNSW inserts.
- **Keeping `c.embedding IS NOT NULL` in the copy branch's filter.**
- **Running CONCURRENTLY through the Management API or dashboard:** ~2 min limit; a cancelled build leaves an INVALID index that still costs writes.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| float32→float16 conversion | App-side rounding | `embedding::halfvec(1536)` in SQL | pgvector rounds to nearest even and rejects overflow; one code path for all rows. |
| Per-tenant readiness + fallback | New ad-hoc flags | The `rag_lexical_stats_state` pattern (Phase 4.4) | Proven fallback semantics and trace detail. |
| Report-first batch CLI | New CLI conventions | `rag:chunking purge` conventions (exit 2, `--apply --database-host`) | Owner already uses them. |
| Online table rewrite | Custom copy-swap | `pg_repack -k` or `VACUUM FULL` in a window | Lock and space behaviour documented. |
| Top-k overlap tool | New harness from scratch | Copy `eval/harness/lexical-leg-run.mts` (calls `hybrid_search_chunks` per item, writes git-ignored jsonl, prints counts) | Same function, `p_lexical_limit 0`, `p_exact_scan_cutoff` large for exact. |
| Percentiles | New stats code | nearest-rank p50/p95 of `eval/harness/query-llm-stats.mts` | Existing, numbers only. |

## Sizing

### Measured on medical (relayed facts for sizing; never fixtures)

All reads `read_only: true` through the Management API on `fsgaeysipkukqoocgzbx`, 2026-12-08 between 11:15:07 and 11:15:40 UTC. Five queries used (of eight allowed); no row text or ids read.

| # | Query (abridged) | Result |
|---|---|---|
| Q1 | `select extversion … 'vector'`, default_version, `server_version`, `maintenance_work_mem`, `shared_buffers`, `max_parallel_maintenance_workers`, `max_parallel_workers`, `effective_cache_size` | pgvector **0.8.2** (default 0.8.2), PG **17.12**, mwm **128MB**, shared_buffers **512MB**, parallel maintenance workers **1**, parallel workers **2**, effective_cache_size **1536MB** |
| Q2 | `pg_relation_size`, `pg_table_size`, `pg_indexes_size`, `pg_total_relation_size`, TOAST size of `reltoastrelid`, `reltuples`, `pg_stat_user_tables` for `document_chunks` and vector stores | `document_chunks`: heap **1,133,887,488**; table **7,408,689,152**; indexes **582,172,672**; total **7,990,861,824**; TOAST **6,173,646,848**; TOAST index **99,074,048**; reltuples 42,550 (stale); n_live_tup 42,550; **n_dead_tup 0**; last autovacuum 2026-12-07 14:09 UTC; reloptions `fillfactor=50`. `chunk_embeddings`, `chunk_translation_embeddings`, `rag_semantic_cache`, `rag_scope_centroids`: empty (8 KB tables). `document_parents` 0 rows (14 MB of indexes). |
| Q3 | index definitions and sizes on `document_chunks` and `chunk_embeddings` (`pg_index.indisvalid`) | `idx_document_chunks_embedding` hnsw `vector_cosine_ops` m=64 ef_construction=200, **307,322,880 bytes**, valid. 20 other indexes on `document_chunks` total ~275 MB. 11 partial halfvec HNSW indexes on `chunk_embeddings` (16 KB each, including `voyage-finance-2-1024`, `voyage-law-2-1024`, `voyage-4-large-1024-domain`, `ft-a/b-1024`), all valid. No index names `is_current`/`status`. |
| Q4 | `count(*)` by `is_current`, `status`, `embedding IS NULL` | current+ready with vector **45,033**; not current, failed, with vector **5,088**; not current, deleted, no vector **425**; not current, processing, with vector **58** (total 50,604; 50,179 with vector) |
| Q5 | `avg(pg_column_size(...))` over `TABLESAMPLE SYSTEM (1)` (516 rows) | embedding **6,148** (stored uncompressed, out of line); content 892; lexical_tsv 1,548; metadata 924 |

### Formulas

| Item | float4 `vector(1536)` | `halfvec(1536)` | Source |
|---|---|---|---|
| Value size | 4·1536 + 8 = 6,152 (pg_column_size 6,148 measured) | 2·1536 + 8 = 3,080 | `[CITED: pgvector README]`, Q5 |
| Toasted? (threshold ~2 KB per row) | yes, external, ~4 TOAST chunks (≤1,996 B each) | yes (3,080 > ~2,032), 2 chunks (1,996 + 1,084) | `[ASSUMED: PostgreSQL TOAST defaults]` |
| On-disk per value incl. chunk overhead | ≈ 6.3 KB | ≈ 3.2–3.3 KB (+ ~0.1 KB heap row in the copy table) | derived |
| HNSW per distinct element | ≈ 8 KB (one element + neighbour tuple per page: element ~6.2 KB + level-0 neighbours 2m·6 B = 768 B) | ≈ 4 KB (two per page) | Katz, 1536-d, m=16: 7,734 MB vs 3,867 MB per 1M (2.00×) `[CITED: jkatz05.com/post/postgres/pgvector-scalar-binary-quantization/]`; m=64 layout `[ASSUMED]` |

### The CONTEXT inconsistency, resolved

- 307,322,880 / 8,192 = 37,515 pages. 50,179 rows carry a vector, but pgvector stores identical vectors in one element with up to 10 heap TIDs `[ASSUMED: pgvector HnswElementTuple heaptids]`; the 5,088 failed-version rows are largely re-ingests of current text, so ~37.5k distinct vectors at ~8 KB each is consistent. The brief's "~6.1 KB each" equals 307 MB / 50,179 rows, not the per-element size.
- Live float4 TOAST ≈ 50,179 × ~6.3 KB ≈ **0.32 GB**. Other columns are mostly inline (content 0.9 KB, tsv 1.5 KB, metadata 0.9 KB). So of the 6.17 GB TOAST file, roughly **≥ 5.3–5.8 GB is free space** (n_dead_tup is 0, so it was vacuumed: reusable by future rows, not returned to the OS). Heap: ~50.6k rows at ~3–4 KB inline at fillfactor 50 ≈ 0.3–0.4 GB, so **≥ ~0.7 GB of the 1.13 GB heap is free space**. Exact free space needs `pgstattuple` (not run: forbidden for this session; an owner-approved read can confirm).
- **halfvec saving at today's size:** index 293 MiB → ~147 MiB (save ~145 MiB once the float4 index is dropped); vectors 0.32 GB → 0.16 GB in a separate table (save ~0.16 GB only after float4 values are cleared and the table rewritten). During the transition the site holds both: +~0.17 GB table, +~0.15 GB index.
- **Reclaim alone:** a rewrite of `document_chunks` (pg_repack/VACUUM FULL) returns ~6 GB now, with or without halfvec.
- **Memory:** `shared_buffers` 512 MB, effective cache 1.5 GB, RAM 2 GB (Small: shared CPU, 2 GB, 1,000 IOPS / 22 MB/s baseline `[CITED: supabase.com/docs/guides/platform/compute-and-disk]`). Float4 index fills `shared_buffers` at ~65k distinct vectors; halfvec at ~130k.

### Build and insert cost

- Per-row HNSW insert at m=64/ef_construction=200 on `document_chunks` (float4): about 3.4 ms live (general) `[CITED: 1031_large_version_writer_timeouts.sql:5-8]`, about 15 ms on the legal project `[CITED: 1033_publish_hot_flip.sql:6-9]`. halfvec inserts are expected similar or cheaper (half the bytes per distance; 1.0 adds F16C/SVE2 kernels, 0.8.2 does not list them) `[ASSUMED]`.
- Incremental conversion of medical with the index present: 50,179 × 3.4–15 ms ≈ **3–13 minutes** of statement time in total, split into batches.
- Bulk build: graph ≈ 37.5k × ~4 KB ≈ 150–200 MB > `maintenance_work_mem` 128 MB → on-disk build path unless the session raises mwm (≈ 256–384 MB fits on a 2 GB instance with 512 MB shared_buffers) `[ASSUMED]`; Katz measured 1M halfvec vectors at m=16 in 163 s on a large host, which does not transfer to 2 shared vCPUs and 1 parallel worker. Estimate 1–10 minutes for medical; measure from the first conversion batches.
- Dual write while both indexes exist doubles HNSW insert cost per chunk write; `rag_write_chunks` (60 s via 1031) then covers about half as many chunks per call. Budget it in the ingestion throughput reading.

## Index Build Path

### Option 1: empty index in the migration, maintained by the batched conversion (recommended for sites up to ~200k vectors)
- The copy table is new and empty; `CREATE INDEX … USING hnsw (embedding halfvec_cosine_ops) WITH (m = 64, ef_construction = 200)` takes milliseconds inside the migration. Precedent: `0811` creates `chunk_embeddings_bge_m3_1024_hnsw` with plain `CREATE INDEX IF NOT EXISTS` because its row set is empty.
- Every conversion batch is a bounded statement (e.g. 500 rows × ≤15 ms ≈ 7.5 s) under the function's own `statement_timeout`, runs through the CLI over PostgREST, and never meets the ~2 min limit. Resumable by cursor; the trigger keeps new writes covered in between.
- Graph quality: pgvector's on-disk build path also inserts element by element `[ASSUMED]`; the D-08 overlap gate (halfvec HNSW vs exact float4, compared with float4 HNSW vs exact float4) detects any loss.
- Costs: more WAL than a bulk build (each insert rewrites neighbour pages; full-page images after checkpoints) and random IO on a 1,000-IOPS disk; total time ≈ 3–13 min on medical.
- Locks: none on `document_chunks` beyond the brief SHARE ROW EXCLUSIVE of `CREATE TRIGGER` `[ASSUMED: PostgreSQL lock table]`.

### Option 2: CONCURRENTLY run sheet (recovery path and large sites)
1. Precheck (read-only): pgvector version, row counts with vector, current index sizes, free disk (`pg_database_size`), `shared_buffers`, mwm.
2. psql over the direct connection or Session pooler (5432), never the dashboard or the Management API `[CITED: Supabase troubleshooting guide]`.
3. `SET maintenance_work_mem = '<fits graph, leaves RAM>'; SET max_parallel_maintenance_workers = 1; SET statement_timeout = '0';`
4. `CREATE INDEX CONCURRENTLY <name> ON public.<copy_table> USING hnsw (embedding public.halfvec_cosine_ops) WITH (m = 64, ef_construction = 200);` (cannot run inside a transaction block; waits for older transactions) `[ASSUMED: PostgreSQL CREATE INDEX docs]`. Progress: `pg_stat_progress_create_index`.
5. Validity: `SELECT indisvalid, indisready, pg_relation_size(indexrelid) FROM pg_index WHERE indexrelid = '<name>'::regclass;` An invalid index is `DROP INDEX CONCURRENTLY` and rebuilt.
6. "HNSW indexes can produce temporary files during their construction that may consume a few GBs" `[CITED: Supabase troubleshooting guide]`: check disk headroom; the guide suggests a temporary compute upgrade for long builds.

**Choice:** Option 1 for the build; Option 2 kept in the run sheet for an invalid or corrupted index and for sites above ~200k vectors (or where measured per-insert cost exceeds ~10 ms). VEC-04 text says "built CONCURRENTLY"; that wording needs the owner to accept "incremental, or CONCURRENTLY from the run sheet" (Open Question 2).

**Environmental risk:** medical runs pgvector 0.8.2. 0.8.3 "Fixed possible index corruption with HNSW vacuuming" and 0.8.4 "Fixed `hnsw graph not repaired` error with HNSW vacuuming" `[CITED: CHANGELOG]`. This already applies to today's float4 index; the copy adds deletes (demotions, purges) to a second HNSW index. Upgrade with `ALTER EXTENSION vector UPDATE` (no version clause; pinning is ignored since 2026-08-05) once Supabase's default moves `[CITED: supabase.com/changelog/extension-version-pinning-ignored]`; until then the run sheet includes a REINDEX CONCURRENTLY recovery step.

## Precision and Noise Band

- **Rounding error (derived, `[ASSUMED]` until the D-08 reading measures it):** a normalized 1536-d vector has components of typical size 1/√1536 ≈ 0.026; fp16 keeps 11 significant bits, relative rounding error ≤ 2⁻¹¹ ≈ 4.9e-4 (RMS ≈ 2.8e-4); components below 2⁻¹⁴ ≈ 6.1e-5 are subnormal (≈ 0.2% of components, absolute error ≤ 6e-8); text-embedding-3-small values never approach the ±65,504 range. Both document and query are rounded (`$1::halfvec`), so σ(Δcos) ≈ √2 · 2.8e-4 · √(Σ qᵢ²dᵢ²) ≈ **1e-5**, max over a corpus a few × 1e-5. Distances between neighbouring top-k candidates are usually 1e-3 or more, so exact-search rank swaps from fp16 are rare; HNSW graph randomness (insertion order) is the larger source of difference.
- **Published measurement:** on dbpedia-openai-1000k-angular (1536 dims, 1M vectors, m=16, ef_construction=256) recall with vector vs halfvec was identical at every ef_search: 85.1/85.2% (10), 96.8/96.8% (40), 99.6/99.6% (200), 99.9/99.9% (800); QPS equal or slightly better `[CITED: jkatz05.com/post/postgres/pgvector-scalar-binary-quantization/]`.
- **Repository noise band:** `max(k · spread, floor)` with `k = 3`, `floor = 0.02` on recall@5, recall@10, MRR, refusal rates and coverage metrics (`eval/config/noise.json:2-23`; `gate.py:546`). The report contract carries only recall@5 and recall@10 (`eval/src/rag_eval/metrics.py:629-630`), MRR (not MRR@10) and `ndcg_at_context_k` (not nDCG@10). D-08's recall@20, MRR@10 and nDCG@10 therefore need either a contract extension or a separate reader in the overlap tool.
- **Suggested gate layering for `12-GATES.md` (planner decides):** (1) repo gate: no gated slice beyond the noise band on the contract metrics, paired halfvec vs float4 on the same manifest; (2) halfvec-specific: overlap@10 and @50 of halfvec HNSW vs exact float4 not more than 0.01 below that of float4 HNSW vs exact float4 with identical `hnsw.ef_search` (`least(greatest(dense_limit*2,100),1000)`, `1043:392`) and iterative-scan settings; (3) |Δcos| on real vectors: p99 ≤ 1e-4, max ≤ 5e-4 (fixture vectors are hashed n-grams from `eval/harness/fixture-embedder.mts`, so fixture Δcos proves wiring only); (4) refusal decisions identical on ≥ 99% of items and every flip within 1e-3 of its floor. The 0.02 floor is about 100–1,000× the expected effect, so (2) to (4) are the informative checks.
- **What the harness runs today:** `node --import tsx eval/harness/run-profile-compare.mts` compares profiles, not storage modes; a storage comparison is two runs of the same run config with the switch off and on, judged by `rag_eval.gate` / `rag_eval.phase_compare`, in both fixture modes (`prechunked`, `ingest`). Site golden-set readings follow the Phase 5.1.1 rule: `eval/config/gate-population.json` mode `real` and `python -m rag_eval.ship_check --baseline … --candidate … --target <metric>`.

## Reclaim and Rollback

| Step | Frees | Locks | Way back |
|---|---|---|---|
| Read switch to `float4` (env) | nothing | none | instant after redeploy (Vercel env changes need a new deployment) |
| `disable` the tenant (state row) | nothing | row lock on state | immediate, no redeploy; recommended rollback lever |
| Drop the copy (`DROP TABLE`) | copy table + its HNSW at once (file unlink) | ACCESS EXCLUSIVE on the copy table only (brief) | re-run conversion |
| Step 1: `DROP INDEX CONCURRENTLY idx_document_chunks_embedding` | ~293 MiB on medical at once | SHARE UPDATE EXCLUSIVE `[ASSUMED]`; no reader breaks once every called dense leg is switched (exact-scan mode still works) | `CREATE INDEX CONCURRENTLY` from the run sheet |
| Step 2: clear float4 values (batched `UPDATE … SET embedding = NULL`) | nothing until rewrite; old TOAST chunks become dead | each update is non-HOT (`embedding` is in the predicate of `idx_document_chunks_tenant_current_id`) and re-inserts the row into ~19 other indexes; batches with `SET statement_timeout`; the trigger must not delete copies here (session flag) | cast up `halfvec → vector` (fp16 values), or paid re-embed |
| `VACUUM` | makes dead space reusable; returns only trailing empty pages | SHARE UPDATE EXCLUSIVE | — |
| `VACUUM FULL document_chunks` | returns free space (≈ 6 GB on medical today, + 0.3 GB after step 2) | ACCESS EXCLUSIVE for the whole rewrite incl. all 21 indexes (HNSW rebuild!) | — |
| `pg_repack -k --table public.document_chunks` | same, online | ACCESS SHARE; no DDL meanwhile; needs pg_repack ≥ 1.5.2 and disk ≈ 2× table+indexes `[CITED: Supabase pg_repack docs]` | — |
| `REINDEX INDEX CONCURRENTLY` | rebuilds a bloated or corrupted index | SHARE UPDATE EXCLUSIVE | — |

Step 2 is blocked until every "blocks removal" reader in the inventory reads "has a vector" as "float4 or copy" (16 functions, including `rag_vectors_complete`/`rag_deferred_embed_chunks`, whose failure mode is paid re-embedding). At medical's size step 2 frees ~0.16 GB net; recommend planning step 1 in this phase and leaving step 2 as a separate, later owner decision when a site's live float4 TOAST is material (Open Question 4).

## Runtime State Inventory

| Category | Items Found | Action Required |
|----------|-------------|-----------------|
| Stored data | `document_chunks.embedding` float4 (medical: 50,179 values); new copy table and state table; Weaviate/Qdrant collections hold vectors pushed from float4 (`rag_vector_sync_chunk_row`); `rag_scope_centroids` built from `c.embedding::halfvec` (same values as the copy); dup bands from float4; fine-tune export bundles on the operator host | Conversion (data migration) per tenant; no change to external stores, centroids or bands while float4 exists; step 2 requires switching sync/export/centroids/dup to the copy first |
| Live service config | Vercel env per site (new read switch, default `float4`); Supabase extension version (0.8.2, managed by Supabase); no PostgREST role setting needed | Owner sets the switch per site after its reading; record values in the site record |
| OS-registered state | None: no pg_cron job is needed (conversion is CLI-driven); optional `supabase/optional/*-schedule.sql` not required | None — verified by design (no scheduler entry proposed) |
| Secrets/env vars | No new secret; the CLI uses existing admin-client configuration | None |
| Build artifacts | Python sidecar retrieval args parity fixture (`tests/fixtures/python-parity/rpc-args.json`); `src/lib/rag-eval/contracts.generated.ts` only if the eval report contract is extended (Pydantic → Zod generation, CI check) | Regenerate through the existing generators |

## Common Pitfalls

### Pitfall 1: Lexical hits lose their similarity
**What goes wrong:** with any halfvec storage, both lexical legs return `NULL::double precision` for similarity (`1043:495-497`; BM25 `1043:1094-1096`), and `similarityFloor` skips NULL (`refusal/floor.ts:80-88`), so a lexical-only answer can turn into a refusal.
**How to avoid:** compute lexical-hit similarity from the copy in the halfvec branch (Pattern 1). **Warning sign:** refusal rate rises with the switch on; `no_dense_similarity` reasons appear.

### Pitfall 2: The copy branch keeps `c.embedding IS NOT NULL`
Fine while float4 exists, empty dense leg after step 2. Test with a fixture tenant whose float4 is cleared.

### Pitfall 3: BM25 receives the new arg without accepting it
`bm25ArgsFrom` copies every hybrid arg except the three dense-only ones (`pgvector.ts:222-229`); an unknown arg is a PostgREST 42883/PGRST202 → the BM25 fallback to `ts_rank_cd` silently changes scoring. Add the parameter to both functions in the same migration; `bm25-filter-parity.test.mts` must still pass.

### Pitfall 4: D-06 "current ready only" leaves holes
Approval, retry/resume (1028) and deferred publish make earlier-written rows current without touching `embedding`. Convert every row with a float4 value; `check` verifies the invariant with an anti-join before a tenant becomes `ready`.

### Pitfall 5: Identical rewrites re-insert into HNSW
`rag_write_chunks` upserts `embedding = EXCLUDED.embedding` on resume; without `IS DISTINCT FROM` guards each resumed batch re-inserts copies into the halfvec HNSW (ms per row).

### Pitfall 6: `l2_normalize` in a derive path
`rag_reembed_derive_batch` normalizes (`0442`); conversion must be a plain cast so converted rows equal trigger-written rows.

### Pitfall 7: Long DDL through the wrong client
Dashboard and Management API stop at ~2 min; CONCURRENTLY cannot run in a transaction; a cancelled build leaves `indisvalid = false` and still slows writes.

### Pitfall 8: Rollback via env needs a redeploy
"At once" is only true for the per-tenant `disable`; document both levers.

### Pitfall 9: pgvector upgrades change iterative-scan defaults
1.0 enables iterative scans by default; readings must pin `hnsw.iterative_scan` explicitly in both arms.

### Pitfall 10: Removing float4 triggers paid re-embedding
`rag_deferred_embed_chunks`/`rag_vectors_complete` treat `embedding IS NULL` as "needs a vector" (`0359`). Any removal before these are covered can loop paid provider calls.

### Pitfall 11: Python retrieval core drift
`rag-sidecar/src/rag_sidecar/retrieval/args.py` mirrors the TS arg builder key for key; forgetting it fails `test_retrieval_wire.py`/parity tests or sends float4 requests from the Python core.

### Pitfall 12: Domain-neutral naming
The medical profile ids seen in Q3 (`voyage-finance-2-1024`, `voyage-law-2-1024`, `voyage-4-large-1024-domain`) are deployment data; nothing in `supabase/` or `tests/` may name them. The legacy id `openai-3-small-1536` is a code constant (`active-profile.ts`, `rag_write_chunks`) and may be used.

## Code Examples

### Existing halfvec search branch to copy (dense leg)
```sql
-- Source: supabase/migrations/1043_lexical_gather_bounded.sql:368-378
IF v_storage = 'legacy_column' THEN
  v_from := ' public.document_chunks c JOIN public.documents d ON d.id = c.document_id ';
  v_vec := format('c.embedding OPERATOR(public.<=>) $1::public.vector(%s)', v_dims);
  v_filter := v_filter || ' AND c.embedding IS NOT NULL ';
ELSE
  v_from := format(
    ' public.chunk_embeddings e JOIN public.document_chunks c ON c.id = e.chunk_id AND e.profile_id = %L'
    || ' JOIN public.documents d ON d.id = c.document_id ',
    p_profile_id
  );
  v_vec := format('(e.embedding::public.halfvec(%1$s)) OPERATOR(public.<=>) $1::public.halfvec(%1$s)', v_dims);
END IF;
```

### Demotion that the trigger must mirror (D-58)
```sql
-- Source: supabase/migrations/0806_supersession.sql:599-600
UPDATE public.document_chunks c SET is_current = false, embedding = NULL WHERE c.document_id = previous.id;
DELETE FROM public.chunk_embeddings ce USING public.document_chunks c WHERE ce.chunk_id = c.id AND c.document_id = previous.id;
```

### Copy-table shape (model: 0308)
```sql
-- Source pattern: supabase/migrations/0308_chunk_embeddings.sql:10-20 (chunk_id FK ON DELETE CASCADE, tenant_key, halfvec)
-- placeholder names; fixed typmod lets the HNSW index the column directly
CREATE TABLE IF NOT EXISTS public.<copy_table> (
  chunk_id uuid PRIMARY KEY REFERENCES public.document_chunks (id) ON DELETE CASCADE,
  tenant_key text NOT NULL,
  embedding public.halfvec(1536) NOT NULL
);
ALTER TABLE public.<copy_table> ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.<copy_table> FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.<copy_table> TO service_role;
CREATE INDEX IF NOT EXISTS <copy_table>_hnsw ON public.<copy_table>
  USING hnsw (embedding public.halfvec_cosine_ops) WITH (m = 64, ef_construction = 200);
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| float4 vectors and float4 HNSW | halfvec in the index (or column), float4 optional | pgvector 0.7.0 (2024-04) | ~2× smaller index, same recall at 1536 dims |
| Filtered HNSW could under-fill | Iterative index scans | 0.8.0 (2024-10); default on in 1.0.0 (2026-12-08) | Repo sets it per call |
| Extension version pinning on Supabase | Pinning ignored; `ALTER EXTENSION … UPDATE` to default | 2026-08-05 | Sites move only when Supabase's default moves |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | TOAST threshold ~2 KB, chunk size ~1,996 B, so halfvec(1536) is stored out of line in 2 chunks | Sizing | Copy table size off by ~20% |
| A2 | pgvector HNSW stores one element per page for float4 1536-d at m=64 and two for halfvec; identical vectors share an element | Sizing | Index saving smaller than 2× (worst ~1.5×) |
| A3 | halfvec HNSW insert cost ≤ float4 insert cost on 0.8.2/ARM | Sizing, Index Build Path | Conversion takes longer; still bounded per batch |
| A4 | Incremental inserts give the same graph quality as a bulk build | Index Build Path | Caught by the overlap gate; fall back to Option 2 |
| A5 | Row-level trigger needed (no transition tables with `UPDATE OF`) | Pattern 2 | Only a performance detail |
| A6 | σ(Δcos) ≈ 1e-5 for normalized text-embedding-3-small vectors | Precision | Gate thresholds (3) need retuning; measured in the reading |
| A7 | `DROP INDEX CONCURRENTLY` / `CREATE TRIGGER` lock levels as stated | Reclaim, Index Build Path | Brief write blocking during DDL |
| A8 | Free space ≥ 5.3 GB of TOAST and ≥ 0.7 GB of heap on medical (derived from sizes and counts, no pgstattuple) | Sizing | Reclaim option smaller than stated; confirm with an owner-approved pgstattuple read |
| A9 | Supabase Small runs on ARM (no F16C) | Sizing | None material |

## Open Questions

1. **Reorder after the medical reading (D-02).** What we know: ~6 GB reclaimable vs ~0.3 GB halfvec saving at today's size; index RAM headroom is the lasting benefit. Recommendation: plan 1 ends in a `checkpoint:decision` with three options side by side (reclaim, B/D, expression index (e)); reclaim itself is "Deferred" in CONTEXT unless the owner promotes it.
   - OWNER: decided at 12-01 checkpoint Q1. Built to the recommendation (D-13 in 12-CONTEXT.md); the code plans wait for the answer (D-21).
2. **VEC-04 wording.** The recommended build is incremental (empty index + batched conversion), not CONCURRENTLY. Recommendation: owner accepts "incremental, or CONCURRENTLY from the run sheet" or the planner keeps CONCURRENTLY as the primary path for every site.
   - OWNER: decided at 12-01 checkpoint Q3. Built to the recommendation (D-15 in 12-CONTEXT.md; plans 12-02, 12-06, 12-13).
3. **Report contract vs D-08 metrics.** recall@20, MRR@10, nDCG@10 are not in the eval report contract. Recommendation: compute them in the dense-leg overlap tool from ranked ids (no contract change), and gate the contract metrics with `rag_eval.gate`.
   - RESOLVED: the dense-leg tool computes recall@20, MRR@10 and nDCG@10 from ranked ids; no contract change (D-17 in 12-CONTEXT.md / plan 12-09).
4. **Scope of float4 removal in this phase.** Step 1 (drop float4 HNSW) is cheap and reversible; step 2 (clear values) needs 16 readers reworked. Recommendation: step 1 in this phase; step 2 a later owner decision, possibly its own phase.
   - RESOLVED: step 1 in this phase as an owner step per site, step 2 deferred (D-16 in 12-CONTEXT.md / plans 12-06, 12-13; reader list in 12-PLAN-INDEX.md, Deferred).
5. **Legacy RPC coverage.** Does any site run `RAG_PIPELINE=legacy` for retrieval? Not measured (Vercel env not read). Recommendation: cover the two called legacy RPCs; otherwise step 1 refuses on legacy sites.
   - RESOLVED: both called legacy functions are covered (D-18 in 12-CONTEXT.md / plans 12-05, 12-08).
6. **pgvector 0.8.2 on Supabase** carries the HNSW-vacuum fixes of 0.8.3/0.8.4 as an open risk (already present for the float4 index). Recommendation: record per-site version in VEC-01; include REINDEX CONCURRENTLY recovery in the run sheet.
   - RESOLVED: each site's pgvector version is recorded by the VEC-01 read (plan 12-01, statement M-1; plan 12-13, S12-0), the REINDEX/CONCURRENTLY recovery is in the live run sheet (plan 12-13, S12-2), and the upgrade itself is deferred (12-PLAN-INDEX.md, Deferred).
7. **Which sites run `RAG_EMBEDDING_PROFILES=on`?** Irrelevant to B/D; would matter only if the owner picks (a).
   - RESOLVED: not needed, because option (a) is not taken (D-13 in 12-CONTEXT.md); no plan reads it.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | tsx tests, CLI | ✓ | 22.23.5 | — |
| npm | `npm ci` (node_modules not installed in this checkout) | ✓ | 10.9.9 | — |
| uv / Python | eval and sidecar tests | ✓ | uv 0.11.32 / Python 3.13 (CI uses 3.12) | — |
| PGlite + pglite-pgvector | `tests/rag-db` harness | after `npm ci` | 0.5.17 / 0.0.18 (bundled pgvector version not verified: Wave 0 reads `extversion`) | — |
| psql | owner run sheet (Option 2) | ✓ here | 16.15 | dashboard not usable for long DDL |
| Docker | optional local Postgres | ✓ | 29.9.3 | PGlite |
| Medical Supabase (read-only) | VEC-01 | ✓ (Management API, read_only) | PG 17.12, pgvector 0.8.2 | — |

**Missing dependencies with no fallback:** none for planning; each live write is an owner step.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` via `node --import tsx --test` for `tests/rag-db/*.test.mts` (PGlite with real pgvector, both tenancy modes through helpers such as `MODES` in `tests/helpers/purge-fixture.mts`); vitest (`npm test`) for unit tests; pytest via uv for `eval/` and `rag-sidecar/` |
| Config file | none for node:test; CI shards in `.github/workflows/pr-smoke.yml:85-92` |
| Quick run command | `node --import tsx --test tests/rag-db/<file>.test.mts` |
| Full suite command | `node --import tsx --test --test-timeout=1800000 tests/rag-db/*.test.mts && npm test && npx next typegen && npx tsc --noEmit -p tsconfig.json && node scripts/check-config.mjs && node scripts/ci/check-settings-classification.mjs && node scripts/ci/check-migration-numbers.mjs && node scripts/ci/check-rag-boundary.mjs && uv run --directory rag-sidecar pytest -q tests/test_retrieval_wire.py tests/test_retrieval_bm25.py` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| VEC-01 | Per-site read produces the numbers table (queries are read-only, numbers only) | manual (owner, run sheet) + unit test of the report formatter | `node --import tsx --test tests/rag-db/halfvec-measure-report.test.mts` | ❌ Wave 0 |
| VEC-02 | Switch default: identical result rows to the 1043 bodies, no copy row written, both modes | integration (PGlite) | `node --import tsx --test tests/rag-db/halfvec-off-equals-today.test.mts` | ❌ Wave 0 |
| VEC-02 | Config sync of the new variable(s) | static | `node scripts/check-config.mjs && node scripts/ci/check-settings-classification.mjs` | ✅ |
| VEC-02 | 1033 rule still holds (no index names `is_current`/`status`), HOT flip unchanged with trigger present | integration | `node --import tsx --test tests/rag-db/publish-hot-flip.test.mts` | ✅ (extend) |
| VEC-03 | Trigger covers every writer (rag_write_chunks, profile writer, deferred vectors, re-embed, recaption, rebuild restore, legacy direct insert, demotion deletes copy) | integration | `node --import tsx --test tests/rag-db/halfvec-trigger-coverage.test.mts` | ❌ Wave 0 |
| VEC-03 | Cast identity: copy equals `halfvec_in` of the same JSON; no `l2_normalize` | integration | same file | ❌ Wave 0 |
| VEC-03 | Report-first CLI: exit 2 without `--apply`, host check, resumable cursor, dry counts = applied counts | unit + integration | `node --import tsx --test tests/rag-db/halfvec-convert-cli.test.mts` | ❌ Wave 0 |
| VEC-04 | Empty index created by migration is valid; invalid-index detection query flags a forced invalid index | integration | `node --import tsx --test tests/rag-db/halfvec-index.test.mts` | ❌ Wave 0 |
| VEC-05 | Switch on + ready: dense leg reads copy, lexical similarity from copy, same filters/access; not ready: float4 + fallback marker; BM25 accepts the arg | integration | `node --import tsx --test tests/rag-db/halfvec-search.test.mts tests/rag-db/bm25-filter-parity.test.mts` | ❌ / ✅ (extend) |
| VEC-05 | Python core arg parity | unit | `uv run --directory rag-sidecar pytest -q tests/test_retrieval_wire.py` | ✅ (extend fixture) |
| VEC-06 | Fixture reading runs end to end (wiring only); overlap tool computes overlap@10/@50, recall@20, MRR@10, nDCG@10 from ranked ids | eval | `npm run test-rag -- --run-config <halfvec-on run config>`; `npx tsx eval/harness/dense-leg-run.mts …`; `uv run --directory eval python -m rag_eval.gate …` | ❌ Wave 0 (run config, harness) |
| VEC-07 | `disable` restores float4 immediately; removal command refuses while any blocker or an off-able switch remains | integration | `node --import tsx --test tests/rag-db/halfvec-rollback.test.mts` | ❌ Wave 0 |
| VEC-08 | Two-tenant: no cross-tenant hit through the copy; guard rewrites `tenant_key`; anon/authenticated cannot read or execute; purge cascades; inventory lists the store; access canaries cover the copy path | integration | `node --import tsx --test tests/rag-db/halfvec-two-tenant.test.mts tests/rag-db/purge-store-coverage.test.mts tests/rag-db/access-canary-matrix.test.mts` | ❌ / ✅ (extend CASCADES list and canary legs) |

### Sampling Rate
- **Per task commit:** the quick command for the touched test file(s).
- **Per wave merge:** all `tests/rag-db/halfvec-*.test.mts` + `bm25-filter-parity`, `publish-hot-flip`, `purge-store-coverage`, `access-canary-matrix`, `profile-rpc-two-tenant`, `vector-sync-triggers`; `npx tsc --noEmit`.
- **Phase gate:** full suite green before `/gsd-verify-work`; fixture reading in both fixture modes; owner live readings per site.

### Wave 0 Gaps
- [ ] `tests/rag-db/halfvec-*.test.mts` (8 files above) and shared fixture helper to enable/convert a fixture tenant.
- [ ] Check of the pgvector version bundled in `@electric-sql/pglite-pgvector` 0.0.18 (`SELECT extversion`): halfvec needs ≥ 0.7.0, iterative scans ≥ 0.8.0.
- [ ] `eval/harness/dense-leg-run.mts` (copy of `lexical-leg-run.mts`: `p_lexical_limit 0`, exact via large `p_exact_scan_cutoff`, git-ignored output, counts-only console) and a halfvec-on run config.
- [ ] `12-GATES.md` registered and pushed before any run (planning output, not code).

## Security Domain

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | yes | Service-role-only grants (0410/1024 patterns); RLS on without policies; tenant from `scopeKey(scope)` only; `rag_assert_tenant_key` in every function with `p_tenant_key`; copy-branch search joins `document_chunks` with today's tenant and `p_access_keys`/`p_access_all` predicates; guard trigger overwrites `tenant_key` from the chunk (0308 pattern) |
| V5 Input Validation | yes | `p_dense_storage` whitelisted (`'float4' | 'halfvec'`, else 22023, like `p_iterative_scan`, `1043:198-199`); batch limits bounded; CLI arg parsing like `chunking/cli.ts` |
| V6 Cryptography | no | — |
| V7 Logging | yes | Bracketed prefix, counts, tenant-key hashes and ids only; never vectors |
| V8 Data Protection | yes | The copy is derived content: purge must reach it (FK cascade + `rag_purge_store_inventory` row 'cascade'; `rag_purge_verify` expects 0) |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Cross-tenant vector leak through a shared HNSW scan | Information disclosure | Tenant predicate next to the scan + join filters; two-tenant test; iterative scan to avoid under-fill (not a leak, but a recall issue) |
| Writer places a copy under another tenant | Tampering | Guard trigger copies `tenant_key` from `document_chunks` |
| Restricted document served via copy path | Information disclosure | Same access predicates as float4 branch; access canary matrix extended |
| Purged content survives in the copy | Information disclosure | Cascade + inventory + coverage test |
| Function callable by anon/authenticated | Elevation | REVOKE from PUBLIC, anon, authenticated; tests assert refusal |

## Sources

### Primary (HIGH confidence)
- Repository files read this session: `supabase/migrations/0307_embedding_profiles.sql`, `0308_chunk_embeddings.sql`, `0442_reembed_scope.sql`, `0806_supersession.sql`, `0812_chunk_language.sql`, `0930_*`, `0931`, `0933`, `0359`, `0704`, `0706`, `0742`, `0808`, `0857`, `0987`, `1022`, `1027`, `1031`, `1033`, `1034`, `1043`; `single-tenant-setup.sql:14,40-68`, `multi-tenant-setup.sql:29,215-223`; `src/lib/rag/ingest/embedding-targets.ts`, `ingest/stages/embed-write.ts`, `embeddings/active-profile.ts`, `embeddings/query-embedding.ts`, `backend/supabase-rpc.ts`, `backend/pgvector.ts`, `refusal/floor.ts`, `refusal/thresholds.ts`, `v2/stages/rank.ts`, `v2/config-hash.ts`, `v2/pipeline.ts`, `chunking/cli.ts`; `eval/config/noise.json`, `eval/config/latency-budgets.json`, `eval/src/rag_eval/metrics.py`, `gate.py`, `profile_compare.py`; `tests/rag-db/purge-store-coverage.test.mts`; `.github/workflows/pr-smoke.yml`; `package.json`.
- Medical Supabase catalog reads Q1–Q5 (2026-12-08 11:15 UTC), read-only.
- pgvector CHANGELOG and README: https://github.com/pgvector/pgvector/blob/master/CHANGELOG.md, https://github.com/pgvector/pgvector/blob/master/README.md; source `src/halfvec.c`, `src/halfutils.h`.

### Secondary (MEDIUM confidence)
- Supabase: [HNSW build troubleshooting](https://supabase.com/docs/guides/troubleshooting/increase-vector-lookup-speeds-by-applying-an-hsnw-index-ohLHUM), [compute and disk](https://supabase.com/docs/guides/platform/compute-and-disk), [pg_repack](https://supabase.com/docs/guides/database/extensions/pg_repack), [extension version pinning ignored](https://supabase.com/changelog/extension-version-pinning-ignored), [HNSW indexes](https://supabase.com/docs/guides/ai/vector-indexes/hnsw-indexes).
- J. Katz, [Scalar and binary quantization for pgvector](https://jkatz05.com/post/postgres/pgvector-scalar-binary-quantization/) (halfvec index size and recall at 1536 dims).

### Tertiary (LOW confidence)
- [Neon: use halfvec instead](https://neon.com/blog/dont-use-vector-use-halvec-instead-and-save-50-of-your-storage-cost) (secondary summary, not used for numbers).

## Metadata

**Confidence breakdown:**
- Storage option: HIGH on the repository evidence that drives it; the choice itself is the planner's and the owner may overturn it.
- Architecture: HIGH (each pattern copies an existing repo precedent).
- Sizing: HIGH for measured numbers, MEDIUM for free-space and halfvec estimates.
- Pitfalls: HIGH (each cites a file and line).
- Precision: MEDIUM (derived plus one published benchmark at m=16).

**Process note:** the `research-plan` / `research-store` seam was not run; sources were fetched directly with WebFetch/WebSearch and every external claim carries its URL.

**Research date:** 2026-12-08
**Valid until:** 2027-01-07 (pgvector 1.0 just released; Supabase defaults may move)
