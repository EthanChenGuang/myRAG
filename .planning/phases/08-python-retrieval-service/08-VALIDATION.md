---
phase: "08"
slug: "python-retrieval-service"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-02"
---

# Phase 08 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: `08-RESEARCH.md` section "Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest 9.2.0 (`rag-sidecar/tests`, `eval/tests`); vitest and `node:test` (TypeScript); `rag_eval.phase_compare` for parity |
| **Config file** | `rag-sidecar/pyproject.toml`, `eval/pyproject.toml`, `vitest.config.ts` |
| **Quick run command** | `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_args.py tests/test_retrieval_fusion.py tests/test_retrieval_core.py` |
| **Full suite command** | `uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q && uv run --directory eval pytest -q && npm test` |
| **Estimated runtime** | quick: seconds; full: several minutes |

---

## Sampling Rate

- **After every task commit:** the quick run command, plus the vitest file the task touched
- **After every plan wave:** both pytest suites, `npm test`, `npx next typegen && npx tsc --noEmit -p tsconfig.json`, `node scripts/ci/check-rag-boundary.mjs`
- **Stage gate:** the stage's `phase_compare` spec exits 0, its `comparison.md` is committed under `eval/reports/phase-08/`, and the default smoke runs keep `paired.all_zero == true`
- **Max feedback latency:** 120 seconds for the quick command

---

## Per-Task Verification Map

The planner fills task ids. Requirement-level map (from research):

| Requirement | Behavior | Test Type | Automated Command | File Exists | Status |
|-------------|----------|-----------|-------------------|-------------|--------|
| PYR-01 | RPC argument body equals `buildRpcArgs` on shared vectors | unit, both runners | `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_args.py`; `npx vitest run tests/rag/v2/python-parity-args.test.ts` | ❌ W0 | ⬜ pending |
| PYR-01 | RRF and dedupe equal the TS functions | unit, both runners | `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_fusion.py`; `npx vitest run tests/rag/v2/python-parity-fusion.test.ts` | ❌ W0 | ⬜ pending |
| PYR-01 | Core over a stubbed wire: stage records, timeout, loopback-only guard | unit | `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_core.py` | ❌ W0 | ⬜ pending |
| PYR-01 | Seam absent: paired differences zero | eval smoke | `npm run test-rag -- --out eval/out/smoke --gates-report-only false_refusal_rate && jq -e '.paired.all_zero == true' eval/out/smoke/gate.json` | ✅ | ⬜ pending |
| PYR-01 | New flag and checks in `phase_compare` | unit | `uv run --directory eval pytest -q tests/test_phase_compare.py` | ✅ (extend) | ⬜ pending |
| PYR-01 | Zero per-item differences, exact scores, per-stage latency | eval comparison | `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase8-stage1-comparison.json --out eval/reports/phase-08/stage-1` | ❌ W0 | ⬜ pending |
| PYR-02 | Schemas and Zod regenerate without diff | contract | `npm run gen:schemas && git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts tests/fixtures/contracts/samples.json` | ✅ | ⬜ pending |
| PYR-02 | Token minted in TS verifies in Python; bad signature, audience, expiry, version rejected | unit, shared vectors | `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieve_token.py`; `npx vitest run tests/rag/tenant/retrieve-token.test.ts` | ❌ stage 2 | ⬜ pending |
| PYR-02 | Boundary rules | static | `node scripts/ci/check-rag-boundary.mjs && node --test scripts/tests/check-rag-boundary.node-test.mjs` | ✅ (extend) | ⬜ pending |
| PYR-03 | Same query plans on fixtures; concurrency; skip reasons | unit and eval | pytest for the transformer with the shared fake table; a stage-3 `phase_compare` spec | ❌ stage 3 | ⬜ pending |
| PYR-04 | Default off: every paired difference zero | eval smoke | the prechunked and ingest smoke runs with `jq -e '.paired.all_zero == true'` | ✅ | ⬜ pending |
| PYR-04 | Switch on: equal to TS v2; fallback; unsupported path | eval comparison, route canaries | `eval/config/phase8-stage4-comparison.json`; vitest canaries with a stub sidecar | ❌ stage 4 | ⬜ pending |
| PYR-04 | Env sync | static | `node scripts/check-config.mjs`; `node scripts/ci/check-settings-classification.mjs`; `npx vitest run tests/eval-env-pin.test.ts` | ✅ | ⬜ pending |
| PYR-05 | Latency report from exported rows | unit | pytest for the report script | ❌ stage 5 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `tests/fixtures/python-parity/*.json` — shared vectors for arguments, fusion, dedupe
- [ ] `rag-sidecar/tests/test_retrieval_args.py`, `test_retrieval_fusion.py`, `test_retrieval_core.py`
- [ ] `tests/rag/v2/python-parity-*.test.ts` — TS runners of the shared vectors and the seam's default-inert test
- [ ] `eval/tests/test_phase_compare.py` — cases for the new flag, the exact retrieval check, `allow_extra_stages`
- [ ] `eval/config/phase8-stage1-comparison.json`
- [ ] `rag-sidecar/tests/test_ingest_boundary.py` — allow-list of RPC client modules
- [ ] Executor setup: `npm ci --ignore-scripts`, the two `uv sync` commands, `python3 scripts/ci/fill-tiktoken-cache.py`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Sidecar host and region choice, latency probe | PYR-04 | Needs hosting accounts and the owner's decision (D-22, D-30) | Owner checkpoint before stage 4 |
| Deploy, Vercel variables, switch on | PYR-04, PYR-05 | Production-affecting (D-25) | Blocking owner checkpoints |
| Live latency and `rag_eval.ship_check` | PYR-05 | Needs production data and the private real set | `uv run --directory eval python -m rag_eval.ship_check --baseline <report.json> --candidate <report.json> --target <metric>` |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
