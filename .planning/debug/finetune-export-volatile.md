---
status: resolved
trigger: "npm run rag:finetune -- export-vectors --bundle <B> → refused: database (25006); RPC rag_finetune_export_vectors → cannot execute SELECT FOR SHARE in a read-only transaction"
created: 2026-12-01
updated: 2026-12-01
---

## Symptoms
- expected: export-vectors pages vectors of a consenting tenant through PostgREST.
- actual: every call refused with 25006.
- timeline: since 0653 (Phase 6.1); never worked through PostgREST, PGlite tests call it in read-write transactions.
- repro: tests/rag-db/finetune-export-readonly.test.mts (read-only transaction for STABLE functions, as PostgREST does).

## Current Focus
- hypothesis: confirmed — STABLE export function PERFORMs the VOLATILE consent check that locks FOR SHARE.
- next_action: none (resolved)

## Evidence
- 0653 declares rag_finetune_export_vectors STABLE; it PERFORMs rag_finetune_consent_for_export (0651), which selects consent rows FOR SHARE.
- PostgREST runs STABLE/IMMUTABLE RPCs in READ ONLY transactions; FOR SHARE there raises 25006.
- New test red before the fix in both modes (4 of 5 failing, message "cannot execute SELECT FOR SHARE in a read-only transaction").

## Audit
- Scripted scan of the last definition of all 608 functions (setup + migrations, ALTER FUNCTION volatility included): non-VOLATILE functions
  whose body, directly or through any called function, has FOR SHARE/UPDATE, INSERT, UPDATE … SET, DELETE, advisory locks or nextval.
- Hits: rag_finetune_export_vectors (real); rag_purge_store_inventory (false positive: function names only inside text literals).
- rag_finetune_*: only export_vectors, list_consent, list_models (STABLE, plain SELECT) and normalize_doc_types (IMMUTABLE, pure) are non-volatile.
- Non-volatile with dynamic EXECUTE (not statically scannable; read checks only): rag_access_groups_drift, rag_purge_foreign_leftovers, rag_purge_verify.

## Resolution
- root_cause: volatility STABLE on a function that takes a row lock through its consent check.
- fix: supabase/migrations/1020_finetune_export_volatile.sql (ALTER FUNCTION … VOLATILE, guarded, idempotent; not folded — 0653 and setup files untouched so the last migration keeps changing the schema).
- files_changed: 1020 migration, tests/rag-db/finetune-export-readonly.test.mts
