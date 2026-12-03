---
status: resolved
trigger: "plan 08.1-15 step 4: npm run rag:finetune -- export-vectors on the medical DB (Supabase Micro) timed out; pages of 500 took 1.5-74 s, page 19 (~9000 of 9847 rows) hit the PostgREST 125 s upstream timeout; on Large compute it finished in 40 s"
created: 2026-12-02
updated: 2026-12-02
---

## Symptoms
- expected: every export page (500 rows) returns in roughly constant, short time.
- actual: page time grows from 1.5 s to 74 s and page 19 times out at 125 s (Micro); Large finishes in 40 s.
- error: PostgREST gateway "upstream request timeout".
- timeline: first real export run (plan 08.1-15).
- repro: rag_finetune_export_vectors called page by page with a keyset cursor (p_after) by src/lib/rag/finetune/export-vectors.ts.

## Current Focus
- hypothesis: confirmed (see Resolution).
- next_action: owner applies 1022 on the medical DB, then re-runs plan 08.1-15 step 4.

## Evidence
- timestamp: 2026-12-02 — PGlite, single-tenant, 3000 chunks, 1 current per 9 old-version chunks interleaved by id, cursor near the end (99 rows left).
  - custom plan (old predicate): index on document_id, 97 buffers — fine.
  - generic plan (old predicate, what PL/pgSQL uses after ~5 calls in a pooled session): Index Scan using document_chunks_pkey with Filter `(($2 IS NULL) OR (id > $2)) AND tenant_key = $1 ...`, Rows Removed by Filter 2901, 5742 buffers. No index bound: every page walks the PK from the first chunk id, so cost grows with the page number (quadratic export).
  - generic plan (1022): Index Scan using idx_document_chunks_tenant_current_id, Index Cond `(tenant_key = $1) AND (id > $2)`, 100 buffers, 0 rows removed.

## Eliminated
- hypothesis: only predicate sparsity — partly; the dominant factor is the unbounded cursor in the generic plan (the scan restarts at the first id on every page); sparsity multiplies it.

## Resolution
- root_cause: `(p_after IS NULL OR c.id > p_after)` in 0653 cannot become an index condition in a generic plan; tenant/version/status were also checked only after the PK walk.
- fix: migration 1022 — `v_after := COALESCE(p_after, nil uuid)` and `c.id > v_after` in both RETURN QUERY branches; partial index idx_document_chunks_tenant_current_id ON document_chunks (tenant_key, id) WHERE is_current AND status = 'ready'. Signature, refusals, VOLATILE, SECURITY DEFINER, search_path '' and grants unchanged.
- verification: tests/rag-db/finetune-export-keyset.test.mts (both modes: 0653 generic plan over-reads, 1022 generic plan bounded by the index, paging returns exactly the qualifying ids in order, idempotent, attributes kept); finetune-export, finetune-export-readonly, schema-equality, access-catalog-sentinel, schema-migrations pass; tsc and typecheck:new clean.
- files_changed: supabase/migrations/1022_finetune_export_keyset.sql, tests/rag-db/finetune-export-keyset.test.mts, scripts/ci/test-durations.json, AGENTS.md
