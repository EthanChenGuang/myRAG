# Go-live dry run (steps 1 and 2, catalog)

Plan v6-08-04, roadmap criterion 5 (ENV-06).

- commit: `e22a6e9f5cd752341ca6890319e7395a950dedcb` (branch `exec/v6-08-04`)
- database: throwaway: PGlite (in-process, with the Supabase role and schema shim of `eval/harness/pglite-supabase.mts` and hosted function default grants)
- command: `node --import tsx --test tests/rag-db/go-live-clean-build.test.mts tests/rag-db/definer-search-path-pglite.test.mts tests/rag-db/base-invoker-grants.test.mts` (16 tests, 16 passed, 0 failed, 30.5 s)
- checks file: `scripts/ops/go-live-catalog-checks.json` (version 1, C-1 to C-7)

## Migration lists

| Mode | Files | `bash scripts/setup-database.sh --list-migrations <mode> \| sha256sum` |
|---|---|---|
| single-tenant | 267 | `793fc2774e423771d34fd869ee2a637cda06b1cb1d79f446f81826bee11e2b79` |
| multi-tenant | 267 | `65b16d676eef84cfbb68554f0893dedaca34d8c2a8d8e6cfeeacc2b8328df90b` |

The applied order equals `--list-migrations` in both modes (the test asserts it).

## Results

second apply single-tenant: pass
second apply multi-tenant: pass

C-1 single-tenant: pass
C-1 multi-tenant: pass
C-2 single-tenant: pass
C-2 multi-tenant: pass
C-3 single-tenant: pass
C-3 multi-tenant: pass
C-4 single-tenant: pass
C-4 multi-tenant: pass
C-5 single-tenant: pass
C-5 multi-tenant: pass
C-6 single-tenant: pass
C-6 multi-tenant: pass
C-7 single-tenant: pass
C-7 multi-tenant: pass

Negative control (multi-tenant): a planted SECURITY DEFINER function without `search_path`, granted to anon and authenticated, one user and one table without row level security make C-1, C-2, C-3, C-5 and C-7 read 1; so the checks can fail.

Not covered: steps 3 to 9 of the runbook (only the catalog checks C-5 and C-6 of step 3 ran here), and the Management API as the transport; plan 08-06 repeats the catalog statements on real staging.

go-live dry run (steps 1 and 2, catalog): passed 2026-12-16T22:08:07Z
