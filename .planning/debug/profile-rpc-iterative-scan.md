---
status: resolved
trigger: "CI ts-db (12/12) run 47254508024 job 144778284973 (PR #185, head 9399f269): tests/rag-db/profile-rpc-two-tenant.test.mts:219 'fills the requested count for a small tenant behind a large one (iterative scan)' expected 15 rows, got 0"
created: 2026-12-04
updated: 2026-12-04
---

# Debug: match_chunks_by_profile iterative-scan subtest returns 0 rows intermittently

## Symptom
The subtest asserted 15 rows and got 0, in about 385 ms. Every other subtest passed. The same test passes on main and on other PRs.

## Leads checked
- Shard ordering, shared state: ruled out. CI runs `node --import tsx --test $files`, so each file runs in its own process, and `createTwoTenantDatabase()` builds a fresh in-process PGlite database per file. No other file shares this database.
- Pooled connection, session settings: ruled out. PGlite is one in-process connection. The RPC sets `hnsw.iterative_scan = relaxed_order` with `set_config(..., true)` inside its own call.
- Dead entries left in the HNSW index by a rollback: ruled out. The `test_8_hnsw` index is created and filled outside the subtest's transaction. The only rollback is the `DROP INDEX` / `SET LOCAL` block, and earlier subtests touch only the `test-1536` profile, not this partial index.
- Tenant fixture timing: ruled out. The rows exist; only the graph search misses them (see below).

## Root cause
The fixture builds its vectors with unseeded `random()` into an HNSW index created with pgvector's defaults (m = 16, ef_construction = 64). Tenant A's 20 vectors form a tight cluster that is inserted first; the 380 tenant B vectors inserted after them are far away. HNSW neighbour pruning then sometimes drops every edge that leads into the A cluster, so the A nodes cannot be reached from the entry point. With `enable_seqscan` and `enable_bitmapscan` off, the planner must use the HNSW index. Even the iterative scan only walks reachable nodes, so it returns 0 rows. This is a property of the random graph, not of the RPC.

Evidence: a stress harness (same fixture, `setseed` per iteration, index built and rolled back each round) ran a query aimed at tenant A's own centre `[0.5,0.9,0,...]` under `relaxed_order`. For the failing seeds it returned 0 of A's 20 rows, so the whole cluster is unreachable, not just under-ranked:

| Index parameters / insert order | Failures |
| --- | --- |
| defaults (m 16, ef_c 64), A first (the old test) | 8 / 400 (2%) and 2 / 200 |
| m 64, ef_construction 200 (the production profile index parameters, 0308), A first | 0 / 400 |
| defaults, A interleaved among B | 0 / 400 |

The test's index also differed from production: every profile index in 0308 and the setup files uses `WITH (m = 64, ef_construction = 200)`.

## Fix (test fixture only; no SQL or migration change)
- `test_8_hnsw` is built `WITH (m = 64, ef_construction = 200)`, matching the production profile indexes.
- `SELECT setseed(0.42)` before the random inserts, so the graph is reproducible.
- New precondition: under `relaxed_order`, a query aimed at A's centre must reach all 20 tenant A rows ("fixture: every tenant A node must be reachable in the HNSW graph"). A disconnected graph now fails with that message instead of the misleading `0 !== 15`.
- The `assert.equal(result.rows.length, 15)` assertion and the under-fill control are unchanged.

## Verification
- `node --import tsx --test tests/rag-db/profile-rpc-two-tenant.test.mts`: 5/5 pass, 3 runs out of 3.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: clean.
- The fixture is multi-tenant only (`createTwoTenantDatabase`), so there is no single-tenant variant to run.

## Note for the owner (product, not changed here)
The same mechanism can hit production: pgvector HNSW does not repair connectivity. A small tenant's cluster inserted before a large, distant tenant can become hard to reach in a shared index, and the iterative scan cannot recover nodes that the graph cannot reach. Production indexes use m 64 / ef_construction 200, which held 0 / 400 here, so the risk is low but not zero. Whether to add a monitoring or recall probe is an owner decision.
