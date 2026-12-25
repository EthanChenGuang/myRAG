---
phase: "08"
slug: "python-retrieval-service"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-02"
validated: "2026-12-25"
audited_commit: "09fc6e82"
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
| PYR-01 | RPC argument body equals `buildRpcArgs` on shared vectors | unit, both runners | `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_args.py`; `npx vitest run tests/rag/v2/python-parity-args.test.ts` | ✅ | ✅ green |
| PYR-01 | RRF and dedupe equal the TS functions | unit, both runners | `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_fusion.py`; `npx vitest run tests/rag/v2/python-parity-fusion.test.ts` | ✅ | ✅ green |
| PYR-01 | Core over a stubbed wire: stage records, timeout, loopback-only guard | unit | `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_core.py` | ✅ | ✅ green |
| PYR-01 | Seam absent: paired differences zero | eval smoke | `npm run test-rag -- --out eval/out/smoke --gates-report-only false_refusal_rate && jq -e '.paired.all_zero == true' eval/out/smoke/gate.json` | ✅ | ✅ green |
| PYR-01 | New flag and checks in `phase_compare` | unit | `uv run --directory eval pytest -q tests/test_phase_compare.py` | ✅ (extend) | ✅ green |
| PYR-01 | Zero per-item differences, exact scores, per-stage latency | eval comparison | `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase8-stage1-comparison.json --out eval/reports/phase-08/stage-1` | ✅ | ✅ green |
| PYR-02 | Schemas and Zod regenerate without diff | contract | `npm run gen:schemas && git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts tests/fixtures/contracts/samples.json` | ✅ | ✅ green |
| PYR-02 | Token minted in TS verifies in Python; bad signature, audience, expiry, version rejected | unit, shared vectors | `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieve_token.py`; `npx vitest run tests/rag/tenant/retrieve-token.test.ts` | ✅ | ✅ green |
| PYR-02 | Boundary rules | static | `node scripts/ci/check-rag-boundary.mjs && node --test scripts/tests/check-rag-boundary.node-test.mjs` | ✅ (extend) | ✅ green |
| PYR-03 | Same query plans on fixtures; concurrency; skip reasons | unit and eval | pytest for the transformer with the shared fake table; a stage-3 `phase_compare` spec | ✅ | ✅ green |
| PYR-04 | Default off: every paired difference zero | eval smoke | the prechunked and ingest smoke runs with `jq -e '.paired.all_zero == true'` | ✅ | ✅ green |
| PYR-04 | Switch on: equal to TS v2; fallback; unsupported path | eval comparison, route canaries | `eval/config/phase8-stage4-comparison.json`; vitest canaries with a stub sidecar | ✅ | ✅ green |
| PYR-04 | Env sync | static | `node scripts/check-config.mjs`; `node scripts/ci/check-settings-classification.mjs`; `npx vitest run tests/eval-env-pin.test.ts` | ✅ | ✅ green |
| PYR-05 | Latency report from exported rows | unit | pytest for the report script | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

### Task ids (filled by the planner, 2026-12-02)

Rows of the table above, in order, and the tasks that own them (`plan-task`):

| Row | Owning tasks |
|-----|--------------|
| PYR-01 RPC argument body | 08-02-T1 |
| PYR-01 RRF and dedupe | 08-02-T2 |
| PYR-01 core over a stubbed wire, loopback guard | 08-01-T1 (first cases of `test_retrieval_core.py`: the core over a stubbed wire, one loopback refusal), 08-01-T2 (the eval app with no environment, without a client, with an injected client), 08-03-T1 (stages, timeouts), 08-03-T2 (guard, wire, bounds) |
| PYR-01 seam absent, paired differences zero | 08-01-T3; again in 08-06-T1 |
| PYR-01 new flag and checks in `phase_compare` | 08-05-T1, 08-05-T2 |
| PYR-01 zero per-item differences, exact scores, latency | 08-06-T1 (gate); tracer proof for one item in 08-01-T2 |
| PYR-01 same calls, same order, same bodies (D-06) | 08-04-T2 |
| PYR-01 no vacuous pass, seam refusals | 08-04-T1 (accounting; flag conflict by exit code and stderr line), 08-04-T3 (closed list of 25 refusal codes defined in 08-01-T2, one test per code, two drift guards) |
| PYR-02 schemas and Zod regenerate without diff | 08-08-T1; again in 08-11-T1 |
| PYR-02 token vectors, both runners | 08-09-T1 (TS), 08-09-T2 (Python) |
| PYR-02 boundary rules | 08-10-T1 (checker), 08-10-T2 (pytest) |
| PYR-03 same query plans, concurrency, skip reasons | 08-13-T1, 08-14-T1, 08-14-T2, 08-15-T1 to T3; gate 08-16-T1 |
| PYR-04 default off, paired differences zero | 08-23-T2, 08-25-T3; gate 08-27-T1 |
| PYR-04 switch on equal to TS v2, fallback, unsupported | 08-20-T1, 08-21, 08-22, 08-24, 08-25-T1, 08-25-T2, 08-26-T1; gate 08-27-T1 |
| PYR-04 env sync | 08-23-T1, 08-23-T2 |
| PYR-05 latency report from exported rows | 08-28-T1, 08-28-T2 |

Wave 0 note: the phase is tracer-first, so the items listed under "Wave 0 Requirements" are created by the stage-1 plans that first need them (the tracer 08-01 and its wave-2 expansions 08-02 to 08-05), each test written before the code it checks. The executor setup commands are a standing rule in every stage-1 plan's objective.

Manual-only rows map to blocking owner checkpoints: host and region 08-17-T1, 08-18-T1, 08-18-T3; deploy and Vercel variables 08-29-T2, 08-29-T3; switch on 08-30-T2; live latency 08-30-T1 and T3; ship check 08-31-T1 and T2; scope decision 08-31-T3. Design decisions: 08-07-T1, 08-12-T1 to T3, 08-19-T1 to T3. Stage-1 owner stop: 08-06-T3. The stage-2 and stage-3 gates (08-11, 08-16) are autonomous; the owner sees their result at the next blocking checkpoint, which shows the gate result and the Chinese report first: stage 2 at 08-12-T1, stage 3 at 08-17-T1 and 08-19-T1.

---

## Wave 0 Requirements

- [x] `tests/fixtures/python-parity/*.json` — shared vectors for arguments, fusion, dedupe
- [x] `rag-sidecar/tests/test_retrieval_args.py`, `test_retrieval_fusion.py`, `test_retrieval_core.py`
- [x] `tests/rag/v2/python-parity-*.test.ts` — TS runners of the shared vectors and the seam's default-inert test
- [x] `eval/tests/test_phase_compare.py` — cases for the new flag, the exact retrieval check, `allow_extra_stages`
- [x] `eval/config/phase8-stage1-comparison.json`
- [x] `rag-sidecar/tests/test_ingest_boundary.py` — allow-list of RPC client modules
- [x] Executor setup: `npm ci --ignore-scripts`, the two `uv sync` commands, `python3 scripts/ci/fill-tiktoken-cache.py`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Sidecar host and region choice, latency probe | PYR-04 | Needs hosting accounts and the owner's decision (D-22, D-30) | Owner checkpoint before stage 4 |
| Deploy, Vercel variables, switch on | PYR-04, PYR-05 | Production-affecting (D-25) | Blocking owner checkpoints |
| Live latency and `rag_eval.ship_check` | PYR-05 | Needs production data and the private real set | `uv run --directory eval python -m rag_eval.ship_check --baseline <report.json> --candidate <report.json> --target <metric>` |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 120s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-25 against `09fc6e82`.

- 14 of 14 mapped rows are green, from the runs in `08-VERIFICATION.md`, CI run 51790767080 (identical tree) and `node --test scripts/tests/check-rag-boundary.node-test.mjs` (102 passed).
- Both default smoke runs (prechunked and ingest) were run for this audit on fixtures: gate passed, `paired.all_zero` true in both.
- Every task without an `<automated>` block is a blocking owner checkpoint (listed above as manual-only). Plans 08-12 and 08-19 have three such checkpoints in a row; they write no code, so the sampling rule is read as covering code tasks. No plan runs a test in watch mode.
- The quick command takes about 5 seconds (132 passed).
- The stage-1 and stage-3 specs were not re-run for this audit: their committed comparisons pass, and the stage-1 pair is also in the CI spec.
