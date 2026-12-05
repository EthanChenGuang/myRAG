---
status: resolved
trigger: "Legal 10-05 baseline ingest (exec/10-05-resume @ 6732beaf, eval/reports/phase-10-live/baseline-ingest.md): (1) A02 version 3 publish_failed, SQLSTATE 57014, after 1031: a publish that supersedes a large version exceeds the 60 s writer timeout; (2) B161 embed_failed three times (provider_failed, not a 402)."
created: 2026-12-05
updated: 2026-12-05
---

## Symptoms

- A02 (lineage 6011d473): version 1, 3,247 chunks, published; version 2, 3,253 chunks, published and superseded version 1; version 3, 3,284 chunks, `publish_failed` with 57014 in `rag_publish_document_version` under 1031's 60 s. Version 2 stays current.
- Rank-1 publishes without a previous version, 2,376 to 3,247 chunks, took 44 to 55 s after 1031 (record). `pg_stat_statements` on legal (read-only): the publish RPC 695 calls, max 56.3 s; `rag_set_document_effective_dates` 232 calls, mean 8.7 s, max 52.9 s.
- B161 rank 1 (job 96f41d1b, document cc9f2188, 46,702 bytes, `text/plain`, profile `contract_legal@1`): `embed_failed` four attempts (retries 3), stage `images`, no chunk written, log `embedding target failed`, `provider_failed`, no status code.

## Evidence (publish)

- Newest publish body (0806, timeouts 1031): one statement makes every chunk of the new version `is_current = true, status = 'ready'` and every chunk of the previous version `is_current = false, embedding = NULL` (D-58). Only the current previous version is touched (A02 version 1 was already superseded and has no vectors), so the swap of version 3 rewrites 3,284 + 3,253 rows.
- Legal catalog (read-only): `document_chunks` has `reloptions` null (fillfactor 100), an HNSW index (m 64, ef_construction 200, 349 MB), 11 btree and 7 GIN indexes; `idx_document_chunks_tenant_current_id` (1022) is partial `WHERE is_current AND status = 'ready' AND id IS NOT NULL`. `pg_stat_user_tables`: 465,544 updates, 28,701 HOT. The statement triggers (lexical stats, vector sync, dup clusters) return at once: no stats state, no enabled target, no cluster.
- An UPDATE is HOT only when no column named by any index (key, expression or predicate) changes and the page has room. 1022's predicate names `is_current` and `status` (1026's `idx_document_chunks_live_profile`, not on legal, names them too), and the heap pages are full, so every flipped row is inserted into every index again, the HNSW index included. That is the 3.4 ms a row of debug large-version-publish-timeout; on legal it is now about 15 ms a row (rank-1 publishes: 44 to 55 s for 2,376 to 3,247 rows), as the HNSW graph has grown to about 60k vectors.
- The demotion sets `embedding = NULL`: still non-HOT (an indexed column changes), but NULL is not inserted into HNSW, so it costs only the btree and GIN inserts.
- PGlite profile (pgvector HNSW m 64 / ef_construction 200, 1,000 background chunks, 600-chunk versions with 1536-d vectors, scratch script, not committed):
  - main: first publish 2,395 ms; publish that supersedes it 3,148 ms (the demotion adds about 30 %); 0 HOT updates.
  - fillfactor 50 and no index naming `is_current` / `status`: first publish 71 ms; superseding publish 239 ms.
  - Scaled to legal (flip about 15 ms a row, demotion about a third of that): version 3 of A02 needs about 50 s for its flip plus about 15 s for demoting version 2, past 60 s; version 2 passed just under it. After 1033 the flip is a heap write per row and the swap is the demotion (about 15 s for 3,253 rows).
- New test `tests/rag-db/publish-hot-flip.test.mts` fails on main (366ea4937, both modes): an index names `is_current`/`status`, no fillfactor, a 120-chunk publish makes 0 HOT updates out of 120.

## Eliminated

- Moving the D-58 vector clearing out of the publish (the brief's first idea): the demotion is non-HOT because of `is_current` alone while 1022's predicate exists, and with the clearing moved out a demotion that does not fit its page would insert every superseded vector into HNSW (the expensive part) instead of skipping it. Kept in the statement; D-58 unchanged.
- Paging the swap: retrieval decides visibility per chunk row (`c.is_current AND c.status IN (...)`, dense also `c.embedding IS NOT NULL`), so a paged flip shows both versions or neither for its length (large-version-publish-timeout, Eliminated).
- A longer timeout: the advance route's maxDuration is 60 s (REVIEW MR-01 of 1032).
- Triggers: on legal every statement trigger exits at its first test; the row triggers do not touch indexed columns on a flip (lexical tsv only on a `lexical_text` change).
- Dropping the two partial indexes outright: 1022's keyset page and 1026's lexical start need them; both keep their keys and get a predicate that a flip does not change.

## Resolution (publish)

- root_cause: the publish swap is one statement over two whole versions, and every row it touched was a non-HOT update: 1022's (and, where applied, 1026's) partial index names `is_current` and `status`, and `document_chunks` pages were full. So each new-version chunk was inserted into HNSW again (about 15 ms a row on legal), and the demotion of an equally large previous version pushed A02 version 3 past the 60 s writer timeout.
- fix: migration `1033_publish_hot_flip.sql` (common file, not folded, idempotent, no function redefined):
  - `ALTER TABLE document_chunks SET (fillfactor = 50)`: pages written from now on leave room for the flip of every row on them.
  - `idx_document_chunks_tenant_current_id` becomes `(tenant_key, id) WHERE embedding IS NOT NULL AND id IS NOT NULL` (the legacy-column export query states `c.embedding IS NOT NULL`, so its keyset page still reads only rows with vectors, and superseded rows have none); `idx_document_chunks_live_profile` becomes `(tenant_key, chunking_profile_id) WHERE lexical_tsv IS NOT NULL` where 1026 is applied. Names kept, so a re-run of 1022 or 1026 finds them and changes nothing.
  - Stops with 55000 when any other index on `document_chunks` names either column.
  - Atomic visibility and D-58 unchanged: the swap is still one statement in one transaction.
- effect: the flip becomes a heap write per row; the swap costs the demotion only (btree and GIN, no HNSW). Every other whole-version writer that changes `status` or `is_current` (mark failed, retry, hold, approve, effective dates, which change no indexed column at all) also stays in place when its page has room.
- stated limits:
  - Rows written before 1033 sit on full pages and flip the old way until they move. Legal: only A02 version 3 is pending; the owner desk moves its rows in 9 bounded statements (`legal-supersede-publish/train-live.sql`, part 3).
  - The demotion is still linear in the superseded version's size (about 4.8 ms a row on legal by the profile ratio; about 12,000 superseded chunks in 60 s).
  - Heap pages of `document_chunks` written from now on are half full (legal heap 165 MB of a 1.17 GB relation).
  - The finetune export's chunk_embeddings branch (non-legacy profiles) no longer has a partial index; 1026's lexical start also reads other versions of the live profiles and filters them on the heap.
- verification (2026-12-05, foreground, PGlite, both tenancy modes): `tests/rag-db/publish-hot-flip.test.mts` red on 366ea4937 (6 of 6), green with 1033 (8 of 8, idempotency case added); `live-profile-filter` (index definition assertion updated) and `finetune-export-keyset` pass; schema-equality, schema-migrations, q62 idempotency, search-path, definer search-path, base-invoker grants, supersession and the 1031/1032 timeout tests: see the gates list in the final report. `tsc --noEmit` 0 errors, `npm run typecheck:new` clean, scripts/ci checks (migration numbers, rag boundary, language literals, settings classification, identifier words, zod isolation, node runtime, vercel ignore) and `scripts/check-config.mjs` pass.
- files_changed: `supabase/migrations/1033_publish_hot_flip.sql`, `tests/rag-db/publish-hot-flip.test.mts`, `tests/rag-db/live-profile-filter.test.mts`, `AGENTS.md` (1033 rule), `.planning/debug/legal-supersede-publish/train-live.sql`.
- re-run rule: after re-running 1022 or 1026 on a database where the index was dropped in between, or applying 1026 after 1033, re-run 1033. A new index on `document_chunks` must not name `is_current` or `status` (the test fails).

## B161 (embed_failed)

- Job row (read-only): `error_class` `embed_failed`, stage `images`, retries 3, `embeddingTargets` `[]`, `embeddingGaps` `[]`; artifacts `parse.md`, `original.bin`, `queued-input.json`.
- The parse text (`rag-originals`, the version's `parse.md`, 46,702 bytes, read once into the scratch directory, not committed) has 224 lines; one is a level-3 Markdown heading of 43,841 characters (6,719 words: the act's amending text written on the heading line).
- Local reproduction with the app chunker (`contract_legal@1`, `legal_clauses`, max_tokens 768) and `buildEmbeddingText`, the 10-05 settings (`RAG_SECTION_PATH_FIT` unset = false): 827 chunks; that heading is an outer `section_path` element of 826 of them, so 826 embedding inputs are 13,483 tokens (cl100k), above the 8,192-token input limit of `text-embedding-3-small`. The provider rejects the batch the same way on every attempt; the SDK error carries no HTTP status in the `[Ingest] embedding target failed` log line, which logs only `error.name`.
- Same shape as A09's chunk explosion (debug legal-chunk-explosion: preamble paragraphs rendered as headings; A09 reproduces here as 33,488 chunks). There the heading fit the input limit and cut 1-token chunks; here it does not, so the embed call fails.
- With `RAG_SECTION_PATH_FIT=true` (owner decision pending for 10-05 since legal-chunk-explosion): 36 chunks, largest embedding text 256 tokens, so B161 embeds; A09: 548 chunks.
- Conclusion: a data shape (heading-marked body text in the source Markdown) meeting the default-off path fit that the owner kept at today's behaviour, not a provider fault and not a new code defect. Remaining product gap, recorded in legal-chunk-explosion as a known limitation: under the fit the over-long heading is cut in the path, and its text is in no chunk's content. For B161 that is 13,510 of 14,637 tokens (content tokens with the fit: 1,127). Follow-up candidate (not done here, it changes chunk output under the switch): treat a heading whose title alone exceeds the chunk budget as body text.
- Minor (deferred): an embedding input above the model limit is classified `provider_failed` and retried three times; it cannot succeed on retry.

## For the owner desk and the 10-05 executor

- After merge: `.planning/debug/legal-supersede-publish/train-live.sql` on legal (1033, then the 9 row moves of A02 version 3), then the 10-05 executor re-queues job 28775901 (A02 version 3) with `rag_retry_ingestion_job` and runs the worker. Expected: retry and publish well under 60 s; A02 version 3 current, version 2 superseded without vectors.
- B161 and A09: ingest only with `RAG_SECTION_PATH_FIT=true` (owner decision; ingestion-side setting, mechanism `rechunk`), and with the known limitation above.
