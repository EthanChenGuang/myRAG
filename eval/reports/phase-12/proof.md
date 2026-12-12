# Phase 12 proof record (fixture)

- Rules: `.planning/proposed/v6.0-domain-sites/phases/12-halfvec-vector-storage/12-GATES.md`, with the dated N12-10 amendment of 2026-12-12 (commit 7674d4ec, made before any run below).
- Base commit: b377281a (branch `exec/12-08`: plans 12-02 to 12-10 complete); the tree read is b377281a plus that amendment, no code change.
- Runs: 2026-12-12, between 18:30 and 19:30 UTC, on the fixture only (PGlite, fake edge, hashed n-gram vectors). No hosted project, no paid call.
- Fixture modes: `prechunked` (571 items) and `ingest` (719 items), against `eval/baselines/fixture-baseline.json` and `eval/baselines/fixture-ingest-baseline.json`.
- Environment: `RAG_DENSE_STORAGE` unset for every G12-OFF command; set only by the spec's run configurations and the dense-leg tool.
- A fixture result proves wiring only and allows no site's switch (12-GATES.md, D-08).

## G12-OFF. Off identity

G12-OFF-1: PASS (`npm run test-rag -- --fixture-mode prechunked`: exit 0, `paired.all_zero: true`, gate PASS (9 skipped); `npm run test-rag -- --fixture-mode ingest`: exit 0, `paired.all_zero: true`, gate PASS (10 skipped); `v2-halfvec-default` equals `v2-halfvec-off` in both modes: `eval/reports/phase-12/comparison.json` verdict `off1` PASS, checks `v2-halfvec-default/equal_runs:v2-halfvec-off` and `v2-halfvec-default-ingest/equal_runs:v2-halfvec-off-ingest`, with `halfvec-off/paired_all_zero` and `halfvec-off-ingest/paired_all_zero`; no phase-12 commit touches `eval/baselines/`, `eval/fixtures/` or `eval/golden/`)
G12-OFF-2: PASS (`node --import tsx --test tests/rag-e2e/defaults-equal-phase9.test.mts tests/rag-e2e/defaults-equal-phase54.test.mts tests/rag-e2e/defaults-equal-phase53.test.mts`: 47/47 pass, both deployment modes; phase9 and phase54 carry the one pin `RAG_DENSE_STORAGE=float4`, phase53 has no later-pin map and is unchanged)
G12-OFF-3: PASS (`node --import tsx --test tests/rag-db/halfvec-off-equals-today.test.mts tests/rag-db/halfvec-legacy-rpcs.test.mts`: 33/33 pass; suites `1048 off equals today` and `1049 legacy dense RPC` in single-tenant (`match_document_chunks`) and multi-tenant (`match_documents_by_workspace`) mode)
G12-OFF-4: PASS (`tests/rag-db/halfvec-store.test.mts`, both modes: "off equals today: with no state row every writer leaves the copy table empty and the state table stays empty"; `tests/rag-e2e/phase32-all-off.test.mts`: 14/14 pass, unchanged)
G12-OFF-5: PASS (`node scripts/check-config.mjs`: ok, 312 variables; `node scripts/ci/check-settings-classification.mjs`: ok, 260 RAG_* variables; `npx vitest run tests/rag/v2/config-hash-phase12.test.ts tests/rag/v2/python-parity-args.test.ts tests/ui/config-phase12-switches.test.ts`: 3 files, 42/42 pass; no phase-12 commit touches `scripts/config-ui/`)
G12-OFF-6: PASS (`tests/rag-db/publish-hot-flip.test.mts` and `tests/rag-db/bm25-filter-parity.test.mts` pass unchanged, both modes; `statement_timeout=15s` in `pg_proc.proconfig` of `hybrid_search_chunks` and `rag_bm25_search_chunks` (`tests/rag-db/halfvec-search.test.mts`, "both definitions carry statement_timeout=15s") and of the legacy function of each mode (`tests/rag-db/halfvec-legacy-rpcs.test.mts`), both modes)
