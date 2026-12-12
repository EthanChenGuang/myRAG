# Phase 9 proof record (plan 09-31, CAP-10)

- Tree commit: `0e723ed5cc5a6a39a8ab7b7b5147ded89ab9a45e` (`exec/09-31-fix`; plan 09-36 Task 4, the fresh run of plan 09-31 after the owner amendment; the first run on `d18eb8fd`, records on `exec/09-31`, stopped at G9-B-3)
- Date: 2026-12-12 (UTC)
- 09-GATES.md commit: `c77d0f3de24f1b4738d851be0c2e3df85da9ffe8` (dated owner amendment of 2026-12-12: `RAG_VERSION_SCOPE_DENSE=query_time` in `cap-all-on`, G9-C-5 no-answer read by rule O-1, item `cap-zh-exp-003` rewritten)
- `eval/config/phase9-gates.json` sha256: `bd58851e71dec2d05459a6a712f646023d4ffe2ecabc7108af9368c5210c647d` (last commit `bea1fbbb872ea0e7f016acda552c4595f55c6afb`)
- `eval/config/phase9-comparison.json` sha256: `e7a0c33524000f732d457897dea327351c368201267e97c639e3330b9d6be820`
- Fixture golden manifest: version 3 (`eval/fixtures/cap/golden.manifest.json`).
- Plan 09-16 was not held back: rule G9-C-5 and the run `cap-expansion` are registered and were run.
- Every run is in process with the fixture fakes: no paid call, no hosted project.

Evidence files: `off-identity.md` (G9-OFF), `comparison.json` (main set), `fixture-runs.md` and `fixture-gates/gates.json` (fixture set).

G9-OFF-1: PASS (smoke tiers prechunked 571 items and ingest 719 items, both `paired.all_zero == true`, exit 0; phase_compare `main-all-off-prechunked` and `main-all-off-ingest` gate and paired_all_zero passed; phase commits on baselines, main golden files, main corpus and ingest fixtures: 0)
G9-OFF-2: PASS (tests/rag-e2e/defaults-equal-phase9.test.mts 17 of 17; defaults-equal-phase54.test.mts 14 of 14; defaults-equal-phase53.test.mts 16 of 16)
G9-OFF-3: PASS (tests/rag/eval-route-as-of.test.ts, tests/rag/query/filters-as-of.test.ts, tests/rag/ingest/backfill-validity.test.ts, tests/rag/routes/upload-validity.test.ts: 4 files, 96 tests passed)
G9-OFF-4: PASS (tests/rag-e2e/phase32-all-off.test.mts 14 of 14; phase commits on that test: 0)
G9-OFF-5: PASS (tests/rag/v2/config-hash-phase9.test.ts, tests/rag/v2/params-hash.test.ts, tests/rag/query/stage-names.test.ts: 3 files, 200 tests passed; phase stage names in the all-off traces: 0 of 571 prechunked, 0 of 719 ingest)
G9-OFF-6: PASS (scripts/check-config.mjs ok, 312 variables; scripts/ci/check-settings-classification.mjs ok, 260 variables; tests/ui/config-phase9-switches.test.ts 5 of 5; phase commits under scripts/config-ui: 0)
G9-MAIN-1: FAIL (comparison.json: main-cap-all-on against main-cap-reference retrieval_unchanged FAIL in both modes, prechunked overall recall_at_5 14 items moved and recall_at_10 13, ingest 13 and 12, all in slices version_compare and two general items; refusals_unchanged PASS, 109 and 134 refused items; phase9_gate G9-MAIN-1-trace PASS, 571 and 719 traces without reference work. Every move is a gain: in a separate prechunked pair of runs 28 items rank a second gold span in the first 5, none loses one, first-hit rank and refusal unchanged on all 28: en-version-compare-001 to -014, it-version-compare-001 to -006, zh-version-compare-001 to -006, it-general-007, zh-general-008. Cause: `RAG_VERSION_SCOPE_DENSE=query_time`, added to `cap-all-on` by the owner amendment, also scores the main set's superseded versions densely)
G9-MAIN-2: reported (main-cap-proposal against main-cap-layer: 0 of 571 items changed prechunked, 0 of 719 ingest; no id to list)
G9-B-1: PASS (tests/rag-db/effective-dates-import.test.mts 26 of 26; tests/rag-e2e/import-validity.test.mts 2 of 2; tests/rag-e2e/import-validity-carry.test.mts 7 of 7; tests/rag/ingest/import-validity.test.ts, backfill-validity.test.ts, validity-cli.test.ts 66 passed; cap-seeding validity_versions 15 in fx-all-on-prechunked and fx-all-on-ingest)
G9-B-2: PASS (tests/rag-db/as-of-legs.test.mts 25 passed, 1 skipped by design: the second-tenant case in single-tenant mode, covered there by the key-mode refusal; 0 failed)
G9-B-3: PASS (phase9_gate: gold span at rank 10 or better on 21 of 21 point-in-time items in both modes; wrong-version kept 0; 3 controls per mode)
G9-B-4: PASS (tests/rag/query/filters-as-of.test.ts, tests/rag/v2/search-as-of.test.ts 53 passed; tests/rag-db/embed-version-scope.test.mts 2 of 2)
G9-B-5: PASS (phase9_gate: gold span at rank 10 or better on 12 of 12 as-of-proposal items in both modes; wrong-version kept 0; unit part tests/rag/query/as-of-proposal.test.ts 39 of 39)
G9-C-1: PASS (phase9_gate: resolved 30 of 30 registered in both modes; tests/rag/references/resolve.test.ts in the unit run of 71 passed)
G9-C-2: PASS (phase9_gate: named unit in the first 10 on 30 of 30 and first under cap-all-on on 30 of 30, both modes; tests/rag/v2/reference-leg.test.ts in the unit run of 71 passed)
G9-C-3: PASS (phase9_gate G9-C-3 passed in both modes; tests/rag-e2e/reference-unresolved.test.mts 2 of 2)
G9-C-4: PASS (phase9_gate: refusal decision equal on 12 of 12 no-answer items in both modes)
G9-C-5: PASS (phase9_gate: cited unit in context 15 of 15 in both modes; invalid citation rate 0.0000 in both modes (metric fix 6aa5cfcb: an appended referenced block is citable, plan 09-16); every no-answer item refused by rule O-1; largest appended tokens 461 and 397, within 800; unit part tests/rag/v2/reference-expand.test.ts in the unit run of 71 passed)
G9-X-1: PASS (phase9_gate: no gated slice outside the feature tags moved beyond the noise band, 12 untagged items per mode)
G9-X-2: PASS (tests/rag-db/phase9-two-tenant.test.mts 30 of 30)
G9-X-3: PASS (tests/rag-db/access-catalog-sentinel.test.mts 16 of 16; tests/rag-db/access-canary-matrix.test.mts 172 of 172)
G9-X-4: PASS (tests/rag-db/purge-store-coverage.test.mts 16 of 16; tests/rag-db/phase9-purge.test.mts 8 of 8)
R9-LAT: reported (fx-all-on prechunked: reference_resolve n 112 p50 45 ms p95 74 ms against budget 60 ms; reference_lookup n 30 p50 0 p95 0 against 60; reference_expand n 109 p50 8 p95 42 against 100; source_recheck n 30 p50 25 p95 40 against 150. ingest: reference_resolve n 112 p50 44 p95 82 against 60; reference_lookup n 30 p50 0 p95 0 against 60; reference_expand n 109 p50 8 p95 56 against 100; source_recheck n 30 p50 32 p95 49 against 150)
R9-CTL: reported (30 items stripped of 100 feature-tagged DEV items, fx-reference prechunked and ingest)

Fixture `version@1` (report only, D-15): 1.0000 prechunked and 1.0000 ingest, n 21.

plan 09-31 stopped: G9-MAIN-1
