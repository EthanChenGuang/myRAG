---
quick_id: 261204-qtg
slug: quick-batch-test-gaps
branch: exec/quick-batch-test-gaps
base: origin/main 0a6a3b87
status: complete
date: 2026-12-04
migrations: none
---

# Quick batch: test and CI coverage gaps (04.2 RET-12, 04.3 G7/G11/G14, 05.2 uncited_sentence_rate)

Sources: `04.2-VERIFICATION.md`, `04.3-VERIFICATION.md` and `05.2-VERIFICATION.md` as reconciled against main in
`origin/exec/quick-stale-verify-reports:.planning/quick/261204-svr-stale-verify/reports/{04.2,04.3,05.2}.md`, and the
hand-off `.planning/phases/04.2-retrieval-tuning-additions/handoffs/04.2-30-canary.md`.

## Items

| Item | Commit | Result |
|---|---|---|
| 04.2 RET-12 / SC5: RET-08 canary cases for the Phase 4.2 stores | `a73bc4c4d` | New `tests/rag/canary/phase42-stores.test.ts` (103 tests, both modes, pgvector/PGlite, runs in the backend-canary job). Table rows, identifiers and suggestions, superseded versions and duplicate clusters, each for tenants a/b/o and chat/embed/voice with own and foreign markers; direct `rag_dup_cluster_sources` check; key-mode rejection for all 26 Phase 4.2 tenant functions; single-tenant personal/organization scopes refused with `backend_error`. Seeds and questions reused from `eval/harness/two-tenant-v2.mts`. |
| 04.3 G7: switch-on smoke as a CI step | `2b07f707a` | Report-only step in pr-smoke `eval-smoke` running `eval/config/runs/access-groups-on.json` (`--gates-mode enforce`, always exits 0, notice or warning on `paired.all_zero`). Local run as committed: on and off identical on every slice (571 items; recall@5 0.704, MRR 0.693, correct refusal 1.000, false refusal 0.201), `paired.all_zero` true, all false-refusal ceilings pass. |
| 04.3 G11 / NF-5: catalog sentinel covers derived stores | `ee1c13721` | `tests/rag-db/access-catalog-sentinel.test.mts` now also scans `rag_review_items`, `rag_retrieval_log`, `rag_answer_records`, `rag_semantic_cache`, `rag_golden_evidence_index`, `rag_scope_centroids`; 13 newly found functions classified EXEMPT with reasons (counts, ids or service-role operator tools; centroid readers join the G12 group); self-check that an unclassified reader is caught. |
| 04.3 G14: route canaries for `/api/images` and anonymous WhatsApp | `ed33db5cc` | Two cases in `tests/rag/access/routes-access-canary.test.ts`, both modes; negative controls (drop the `overlaps` filter; member caller on WhatsApp) fail as expected and were reverted. Test-harness change: `eval/harness/fake-edge.mts` accepts `order=<allow-listed column>.(asc|desc)` on table reads (any other order still refused); default and access-on smokes re-run, `paired.all_zero` still true. |
| 05.2 gap 5: `uncited_sentence_rate` in the committed comparison | `fc99d09fd` (RED), `3b5f55fc2`, `61488071f` | `SwitchRunResult.uncited_sentence_rate` (omitted when not measured, so other phases' reports are unchanged) and a report-only clause in the run summary line. `eval/reports/phase-05.2/comparison.{json,md}` regenerated with the unchanged spec `eval/config/phase52-comparison.json`: PASS 8/8; uncited rate rules-on 0.3388, violating-partial 0.3387, violating-versions 0.3368, violating-offtopic 0.3373, output-cap-512 0.1903. No threshold or gate spec changed; no gate entry added (report-only), so no pre-registration was needed. The hand-written closing notes of comparison.md are kept. |

## Gates run

- `npm ci --ignore-scripts`: OK. `uv sync --locked --all-extras` (eval): OK. `fill-tiktoken-cache.py`: OK.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: OK.
- `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification`: all exit 0.
- `check-workflows.py`: OK; `scripts/tests/test_check_workflows.py` 271 passed; `tests/eval-gate-mode-default.test.ts` 45 passed.
- `npx vitest run tests/rag/canary/phase42-stores.test.ts` 103/103; `tests/rag/canary/guard.test.ts` 11/11.
- Sentinel both modes 16/16; with definer-search-path-pglite, hybrid-grants, lexical-stats-grants, purge-grants, schema-equality, search-path-empty, search-rpc-grants-pglite: 152 pass, 1 existing skip.
- `routes-access-canary.test.ts` 44/44; `tests/rag/access` + tenancy canary + voice-rag + access-group-filter + pgvector-access + `tests/whatsapp`: 546 passed, 16 skipped.
- eval pytest over every test importing `phase_compare` (8 files): 304 passed.
- `phase_compare --spec eval/config/phase52-comparison.json`: PASS.

Pre-existing, not ours: `tests/fixture-edge-storage.test.mts` "sidecar module launcher" (3 subtests) fails identically on origin/main 0a6a3b87 in this container (uv cannot fetch a sidecar dependency inside the sanitized child env).

## Deviations

- G14: the `/api/images` DELETE refusal is not repeated in the canary (already covered with mocks in `documents-access.test.ts`; the fake edge cannot serve the delete path without wider changes).
- G7 step: `--gates-report-only false_refusal_rate` dropped because `check-workflows.py` rejects it for a tier without a measurement entry; every ceiling passes, so the step enforces the full absolute gate inside a report-only step.
- The 05.2 comparison numbers differ from the 2026-11-27 snapshot because main moved since; every check still passes.

## Deferred

- The 26-function Phase 4.2 key-mode list in `phase42-stores.test.ts` is copied from `tests/rag-db/v2-two-tenant-matrix.test.mts` (a node:test file that cannot be imported); a new 4.2 tenant function must be added to both.
- No product bug found; no todo tests.
