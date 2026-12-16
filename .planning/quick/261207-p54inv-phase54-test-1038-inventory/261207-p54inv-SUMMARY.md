# Quick 261207-p54inv: phase54-migrations test follows the 1038 inventory re-run rule (train 99)

status: done

## Problem
PR #229 ts-db (8/12): `tests/rag-db/phase54-migrations.test.mts` subtest 4 ("a database built without the file accepts it applied last; re-running 0747 and then the file restores the purge wiring") failed in both modes: `purgeWiring` expected `inventory: false`, got `true`.

## Root cause
Migration 1038 (plan 09-07) redefines `rag_purge_store_inventory()` from its 1021 body, so it also carries the `rag_injection_verdicts` row (plus four Phase 9 rows). The test builds a database with every file except 1021 (so 1038 is applied and the row is already there) and then applies 1021 last, which would also replace 1038's newer body (the catalog would lose the Phase 9 rows). 1038's header rule is "after re-running 0728, 0747 or 1021, re-run 1038"; the test predates it.

## Fix
The test now leaves out, next to the phase file, the later files that redefine `rag_purge_store_inventory()` (computed from the migration texts, today 1038), and applies `[1021, ...later]` wherever it applied 1021 alone, which is the documented re-run order. Every assertion is unchanged: precondition all false, all true after applying, catalog equal to the ordered build, all false after re-running 0747, all true after the re-run.
No migration changed.

## Verification
`node --import tsx --test tests/rag-db/phase54-migrations.test.mts`: 12 pass, 0 fail (was 10/2).
