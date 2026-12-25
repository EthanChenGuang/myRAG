---
phase: 08-python-retrieval-service
verified: 2026-12-25T14:15:00Z
status: human_needed
score: 6/6 roadmap success criteria verified (1 through an owner-accepted override); PYR-01..PYR-05 satisfied
covered_files: [".planning/phases/08-python-retrieval-service/08-01-PLAN.md", ".planning/phases/08-python-retrieval-service/08-01-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-02-PLAN.md", ".planning/phases/08-python-retrieval-service/08-02-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-03-PLAN.md", ".planning/phases/08-python-retrieval-service/08-03-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-04-PLAN.md", ".planning/phases/08-python-retrieval-service/08-04-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-05-PLAN.md", ".planning/phases/08-python-retrieval-service/08-05-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-06-PLAN.md", ".planning/phases/08-python-retrieval-service/08-06-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-07-PLAN.md", ".planning/phases/08-python-retrieval-service/08-07-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-08-PLAN.md", ".planning/phases/08-python-retrieval-service/08-08-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-09-PLAN.md", ".planning/phases/08-python-retrieval-service/08-09-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-10-PLAN.md", ".planning/phases/08-python-retrieval-service/08-10-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-11-PLAN.md", ".planning/phases/08-python-retrieval-service/08-11-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-12-PLAN.md", ".planning/phases/08-python-retrieval-service/08-12-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-13-PLAN.md", ".planning/phases/08-python-retrieval-service/08-13-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-14-PLAN.md", ".planning/phases/08-python-retrieval-service/08-14-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-15-PLAN.md", ".planning/phases/08-python-retrieval-service/08-15-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-16-PLAN.md", ".planning/phases/08-python-retrieval-service/08-16-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-17-PLAN.md", ".planning/phases/08-python-retrieval-service/08-17-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-18-PLAN.md", ".planning/phases/08-python-retrieval-service/08-18-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-19-PLAN.md", ".planning/phases/08-python-retrieval-service/08-19-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-20-PLAN.md", ".planning/phases/08-python-retrieval-service/08-20-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-21-PLAN.md", ".planning/phases/08-python-retrieval-service/08-21-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-22-PLAN.md", ".planning/phases/08-python-retrieval-service/08-22-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-22b-PLAN.md", ".planning/phases/08-python-retrieval-service/08-22b-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-22c-PLAN.md", ".planning/phases/08-python-retrieval-service/08-22c-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-23-PLAN.md", ".planning/phases/08-python-retrieval-service/08-23-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-24-PLAN.md", ".planning/phases/08-python-retrieval-service/08-24-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-25-PLAN.md", ".planning/phases/08-python-retrieval-service/08-25-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-26-PLAN.md", ".planning/phases/08-python-retrieval-service/08-26-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-27-PLAN.md", ".planning/phases/08-python-retrieval-service/08-27-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-28-PLAN.md", ".planning/phases/08-python-retrieval-service/08-28-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-29-PLAN.md", ".planning/phases/08-python-retrieval-service/08-29-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-30-PLAN.md", ".planning/phases/08-python-retrieval-service/08-30-SUMMARY.md", ".planning/phases/08-python-retrieval-service/08-31-PLAN.md", ".planning/phases/08-python-retrieval-service/08-31-SUMMARY.md", "config/rag/python-runtime-capabilities.json", "eval/config/phase8-stage1-comparison.json", "eval/config/phase8-stage3-comparison.json", "eval/config/phase8-stage4-comparison.json", "eval/harness/python-retrieval.mts", "eval/reports/phase-08/stage-1/comparison.json", "eval/reports/phase-08/stage-1/comparison.md", "eval/reports/phase-08/stage-1/latency.json", "eval/reports/phase-08/stage-2/comparison.json", "eval/reports/phase-08/stage-2/comparison.md", "eval/reports/phase-08/stage-3/comparison.json", "eval/reports/phase-08/stage-3/comparison.md", "eval/reports/phase-08/stage-4/comparison.json", "eval/reports/phase-08/stage-4/comparison.md", "eval/reports/phase-08/stage-4/latency.json", "eval/reports/phase-08/stage-5/latency.json", "eval/reports/phase-08/stage-5/latency.md", "eval/reports/phase-08/stage-5/ship-check.md", "eval/src/rag_eval/runtime_latency.py", "rag-sidecar/config/rag/python-runtime-capabilities.json", "rag-sidecar/deploy/lambda.Dockerfile", "rag-sidecar/deploy/retrieval-service.env.example", "rag-sidecar/deploy/retrieval-service.md", "rag-sidecar/src/rag_sidecar/contracts/retrieve.py", "rag-sidecar/src/rag_sidecar/retrieval/__init__.py", "rag-sidecar/src/rag_sidecar/retrieval/args.py", "rag-sidecar/src/rag_sidecar/retrieval/bm25.py", "rag-sidecar/src/rag_sidecar/retrieval/capabilities.py", "rag-sidecar/src/rag_sidecar/retrieval/core.py", "rag-sidecar/src/rag_sidecar/retrieval/eval_app.py", "rag-sidecar/src/rag_sidecar/retrieval/fusion.py", "rag-sidecar/src/rag_sidecar/retrieval/jsnum.py", "rag-sidecar/src/rag_sidecar/retrieval/models.py", "rag-sidecar/src/rag_sidecar/retrieval/refusal.py", "rag-sidecar/src/rag_sidecar/retrieval/rerank.py", "rag-sidecar/src/rag_sidecar/retrieval/rerank_client.py", "rag-sidecar/src/rag_sidecar/retrieval/router.py", "rag-sidecar/src/rag_sidecar/retrieval/rpc_client.py", "rag-sidecar/src/rag_sidecar/retrieval/stages.py", "rag-sidecar/src/rag_sidecar/retrieval/token.py", "rag-sidecar/src/rag_sidecar/retrieval/transform/__init__.py", "rag-sidecar/src/rag_sidecar/retrieval/transform/completeness.py", "rag-sidecar/src/rag_sidecar/retrieval/transform/condense.py", "rag-sidecar/src/rag_sidecar/retrieval/transform/decompose.py", "rag-sidecar/src/rag_sidecar/retrieval/transform/expand.py", "rag-sidecar/src/rag_sidecar/retrieval/transform/finish.py", "rag-sidecar/src/rag_sidecar/retrieval/transform/group.py", "rag-sidecar/src/rag_sidecar/retrieval/transform/hyde.py", "rag-sidecar/src/rag_sidecar/retrieval/transform/llm.py", "rag-sidecar/src/rag_sidecar/retrieval/transform/native.py", "rag-sidecar/src/rag_sidecar/retrieval/transform/prompts.py", "rag-sidecar/src/rag_sidecar/retrieval/transform/protocol.py", "rag-sidecar/src/rag_sidecar/retrieval/transform/translate.py", "rag-sidecar/src/rag_sidecar/retrieval/transform/wire.py", "src/lib/rag/tenant/retrieve-token.ts", "src/lib/rag/v2/python-capabilities.ts", "src/lib/rag/v2/python-core.ts", "src/lib/rag/v2/python-runtime-client.ts"]
covered_digest: "v4:sha256:13076fd936a0802bbf111667271e4511747e93c8b5ef7036ba4f629c46a6abe7"
behavior_unverified: 0
overrides_applied: 1
overrides:
  - must_have: "Stage 4: a Python failure or timeout falls back to TS v2 and marks the trace degraded"
    reason: "D-35 `stage-record-only`: the fallback is a `python_runtime` stage record (status `skipped`, reason code) that is excluded from the result-status derivation. A `degraded` result status would turn a correct strict 'information not available' into 'knowledge base temporarily unavailable'."
    accepted_by: "owner (typed in the executor session, 08-CONTEXT.md decision log)"
    accepted_at: "2026-12-04"
gaps: []
human_verification:
  - test: "Review the 73 judgment-tier prohibitions of the 33 plans (all `verification: judgment`, `status: resolved`). The table 'Prohibitions' groups them with a non-authoritative verdict."
    expected: "No prohibition was broken in a way the owner did not authorise. The verifier found none broken; the rows marked 'record only' rest on the summaries and the owner's own reports."
    why_human: "unverified-prohibition: human review recommended. Judgment-tier prohibitions have no wired enforcement test, so an autonomous verifier may only record a non-authoritative verdict (ADR-550 D4)."
---

# Phase 8: Python Retrieval Service Verification Report

**Phase goal (ROADMAP):** The core of retrieval v2 can run in Python inside `rag-sidecar` as an optional retrieval service (`POST /v1/retrieve`), selected by a new switch whose default (`ts`) reproduces today's behaviour byte for byte. Next.js keeps tenant resolution, streaming chat, generation and citations. The phase proves, stage by stage, that the Python runtime returns the same results as TS v2 and stays within the latency budgets; it does not aim for higher scores. TS v2 is kept and both runtimes are held equal by eval.

**Verified:** 2026-12-25, `main` at `09fc6e826704ae6412ed3831d618f0d73a318ed3`
**Status:** human_needed. There is no gap. The only open item is the review of the judgment-tier prohibitions.
**Re-verification:** No, initial phase verification (`08-STAGE-1-VERIFICATION.md` covered stage 1 only).

This verification cost 0 USD: no model call, no live run, no database or deployment access. Production facts (switch values, teardown, live latency) come from committed records and were not re-checked against Vercel, AWS or Supabase.

## Goal achievement

### Roadmap success criteria

| # | Criterion | Status | Evidence |
|---|---|---|---|
| 1 | Stage 1: dense-only Python retriever on the fixture tenant, `RagTrace`, zero per-item differences, latency reported, owner confirms before stage 2 | VERIFIED | `eval/reports/phase-08/stage-1/comparison.json` passes. The same pair (`python-dense` against `v2-all-off`) is still equal in current CI: 571 compared, 0 differing. Owner "approved", 2026-12-02. |
| 2 | Stage 2: Pydantic contracts with generated Zod and CI parity; boundary rules; short-lived token signed by Next.js as the only tenant input | VERIFIED | `npm run gen:schemas` run here leaves no diff; CI job `schema-parity` passes. `check-rag-boundary.mjs` passes on 3,673 files with `retrieve-endpoint`, `retrieve-token-mint`, `retrieve-token-secret` and `python-retrieval-rpc`. In `retrieval/router.py`, `tenant_key` and `access` are built from the verified claims only. `retrieval/token.py` checks the signature before parsing and refuses a lifetime over 60 s. |
| 3 | Stage 3: Python condense, expand, decompose, translate and HyDE behind the same `QueryTransformer` contract, concurrent, same plans on fixtures; migration decisions recorded | VERIFIED | `eval/reports/phase-08/stage-3/comparison.json` passes. The transform vectors pass in both runners, and `test_transform_group.py` covers concurrency. Decisions `ts-computes`, `plain-httpx` and `retrieve-only` are in the 08-CONTEXT.md owner log. By `retrieve-only`, the transforms are eval-only and no production route serves them. |
| 4 | Stage 4: chat and embed retrieve through `/v1/retrieve` equal to TS; a failure falls back to TS and marks the trace; default changes nothing; voice, legacy, ingestion, generation and SQL untouched | VERIFIED, with override D-35 for "degraded" | See "Stage 4 in detail". |
| 5 | Stage 5: live per-stage latency measured against the budgets; `ship_check` has run; owner decides on scope; no default flipped | VERIFIED | `stage-5/latency.md`: 36 TS and 36 Python chat rows, 0% fallback. `stage-5/ship-check.md`: 9 of 9 FAIL, `not_real_population`, recorded as a failure (the expected outcome, D-36). Owner decision `keep-optional-off`, 2026-12-25. The default is still `ts` in the code. |
| 6 | Production-affecting actions only after a blocking owner checkpoint; host and region chosen before stage 4 | VERIFIED (record only) | Host choice "选 lambda-eu-west-1", logged 2026-12-04 to 2026-12-06. 08-29, 08-30 and 08-31 summaries record the approvals for deploy, variables, the measurement window and the teardown. |

**Score:** 6/6.

### Stage 4 in detail

| Claim | Evidence |
|---|---|
| Parity on every supported configuration | CI job `python-parity` passed on run 51790767080 (merge-train head `1d5835018621`, whose tree is identical to `09fc6e82`). I downloaded its `comparison.json`: 21 runs, `passed: true`; all 11 comparison pairs (10 parity pairs and the forced-failure fallback) read 571 compared, 0 differing, 0 missing traces. |
| Python really served | Every searched trace of a Python run carries the `python_runtime` stage (571, or 565 where the query gate skips search); no reference trace carries it. |
| Wiring | `pipeline.ts` calls `retrievalRuntimeFor`, then `runPythonRuntime`, `callPythonRetrieve` and the sidecar router mounted in `main.py`. It falls back to `runSearchStages` when the hand-off returns null. |
| Chat and embed only | `retrievalRuntimeFor` admits only those two profiles. The voice-rag canary asserts no sidecar call and no marker. |
| Fallback | Hand-off tests cover HTTP 500, 409 capability mismatch, two invalid replies and a timeout: one `skipped` marker with the reason, one TS search, and a visible result equal to TS only. |
| User-facing status after a fallback | The route canary asserts "information not available", never the unavailable message. `v2/result.ts` excludes the marker from the status. |
| Tenant isolation | The two-tenant canary passes: a body field naming the other tenant changes nothing. |
| Default equals today | `defaults-equal-phase8.test.mts`: 2 of 2 pass. |
| Untouched areas | No reference to the Python runtime in `supabase/`, `voice-agent/`, `src/app/`, `rag/ingest`, `rag/generation` or `rag/security`. This is a text search of the current tree; the clone is shallow, so I did not re-derive the phase diff. |
| Standing gate | `python-parity` is in the `needs` list of the required `pr-smoke` job, and the coverage test fails when a supported capability has no pair. |

### Requirements

All five IDs are claimed by plans; none is orphaned.

| Requirement | Status | Basis |
|---|---|---|
| PYR-01 | SATISFIED | Criterion 1 |
| PYR-02 | SATISFIED | Criterion 2 |
| PYR-03 | SATISFIED | Criterion 3, fixture and eval scope by owner decision |
| PYR-04 | SATISFIED | Criterion 4, with override D-35 |
| PYR-05 | SATISFIED | Criterion 5. The ship check ran and failed as expected, so no default flip is allowed. |

### Artifacts and key links

`verify.artifacts`: 88 of 89 declared artifacts pass. The miss is `tests/eval-python-arm.test.ts`, since split into ten `tests/eval-python-arm-*.test.ts` files, all passing.

`verify.key-links`: 53 of 57 match by pattern. The other four are wired; only the search text differs:

| Plan | Pattern | Finding |
|---|---|---|
| 08-01 | `retrieve-core` | The stage-1 eval route was removed by plan 08-20; the harness now goes through `/v1/retrieve`. |
| 08-13 | `transform-condense` | The shared vector file is read by the vitest and pytest runners, not by the source files. |
| 08-22b | `rerank_body` | The shared vector section is read by both rank parity runners. |
| 08-22c | `RetrieveRerankCall` | `rank.ts` builds the `action: 'call'` plan; `core.py` runs it through `RerankClients`. |

### Checks run in this session

| Check | Result |
|---|---|
| Sidecar pytest: retrieval, retrieve route, contracts, token, transforms, capabilities, contract export | 1,295 passed |
| Sidecar pytest: auth, health, settings classification | 59 passed |
| Vitest: 29 files on the runtime, seam, capabilities, parity, canary, token and eval arms | 1,596 of 1,597 passed at first; see the note below |
| Vitest: Config UI panel, config, params hash, retrieval-log key | 519 passed |
| `defaults-equal-phase8.test.mts` | 2 passed |
| Eval pytest: `test_runtime_latency.py`, `test_phase_compare.py` | 214 passed |
| Boundary, config manifest and settings-classification checks | all pass |
| Schema generation | no diff |

Note: the one vitest failure was in `tests/eval-run-config-scenario.test.ts`, a Phase 6.2 test that reads an old commit with `git show`. This clone is shallow and did not hold that commit. After fetching it, all 25 tests in the file pass.

CI on the exact merge commit (`push` run 51796286134) was still running when this report was written: 13 jobs passed, none failed, 19 in progress, `python-parity` among them. The CI evidence above is from the identical tree.

**Config UI item left open by 08-23:** done here in a headless browser against a local config server. With the pipeline on legacy, "Retrieval runtime" shows `ts` and is disabled with the "Used only when" hint. With v2 it is enabled and offers `ts` and `python`. "Retrieve token secret" is a password field reading "Not set". At 375 px the secret input is 8 px wider than its row; the two older secret rows measured (sidecar and voice token) do the same, so it is a shared style and not a Phase 8 defect. The Chinese and Italian pages were not checked.

### Anti-patterns

No TODO, FIXME, TBD or stub in the Phase 8 runtime files.

## Limits of the evidence (not gaps)

1. **The live p95 is over budget.** Retrieval total p95 was 2,800 ms for Python and 3,663 ms for TS, against 2,000 ms. Both p50 values are within 1,000 ms. The goal text says "stays within the latency budgets"; criterion 5 asks for measurement against them, and the owner decided with these numbers in the stage-5 report. The overrun is on both runtimes, so it is not caused by Python.
2. **The live reading does not compare speed.** The same 36 questions ran once per side, about 13 hours apart, Python second.
3. **Embedded chat had no live traffic**, and no live hosted rerank through Python is reported. Both rest on fixtures. There is no Voyage pair.
4. **Parity is prechunked only.** Ingest mode turns on exact-id lookup, which Python declares unsupported.
5. **The ship check covered 9 of 11 pairs.** The local run stopped before `python-floor-translated` and `python-access-groups`; both are equal to TS in CI.
6. **`transform/group.py` orchestration runs on no route** (stage-3 review IN-02). It is held only by its vectors and can drift from TS.

## Bookkeeping to update

These do not affect the status:

- `REQUIREMENTS.md` still lists PYR-01 to PYR-05 as Pending. `ROADMAP.md` leaves the phase and plans 08-01 to 08-28 unticked and does not list 08-22b and 08-22c.
- `08-VALIDATION.md` is still `status: draft`, `nyquist_compliant: false`.
- The stage-4 and stage-5 reports say "11 pairs plus 1 fallback pair"; the spec and the results hold 10 parity pairs plus 1 fallback pair, 11 in all.
- `08-REVIEW.md` still shows stage-1 WR-03 (failure paths) as open. For production, plan 08-25 supplies the bounded hop, the failure marker and the TS fallback, all tested. The eval arm fails the request by design.

## Prohibitions (judgment tier, non-authoritative verdicts)

| Group | Plans | Verdict | Basis |
|---|---|---|---|
| No tolerance, no hand-edited vector, no loosened or skipped comparison | 01, 02, 05, 06, 11, 16, 21, 24, 27 | holds | exact-equality specs and measures; both parity runners pass |
| Tenant and access from the verified token only; no secret or payload in logs or replies | 03, 04, 08, 09, 13, 20, 21, 22b, 22c, 23 | holds | router, token and client code read; canaries and boundary tests pass |
| No framework owning scheduling; no sequential transforms; no unapproved package | 03, 12, 14, 21 | holds | group tests pass; the package part is record only |
| Boundary rules not widened without the owner; rerank client only after the owner's answer | 10, 22, 22b, 22c | holds | boundary check passes; dated owner line in 08-CONTEXT.md |
| No silent or answer-changing fallback; no voice, media or legacy traffic; refusal not weakened | 01, 04, 15, 20, 22, 25 | holds | hand-off, canary and parity tests |
| No default changed | 23, 27, 29, 31 | holds | `ts` in `env.ts`, `init-env.js`, `config-server.js` and the manifest |
| Ship check not presented as passed; no private file committed | 31 | holds | the reports state FAIL; 0 tracked files under `eval/golden/private/` |
| No paid or live call in fixtures and CI | 01, 13, 26 | holds | the CI job uses fixtures and fake endpoints only |
| Owner checkpoints respected; no unapproved deploy, cost, live read or export; probes removed; secrets kept out of the session | 06, 07, 12, 17, 18, 19, 28, 29, 30, 31 | record only | summaries and the owner log. The final scope decision was relayed by the orchestrator session, not typed in the executor session (stated in 08-31-SUMMARY.md). |

## Human verification required

**Review the 73 judgment-tier prohibitions** in the table above.
**Expected:** none was broken without the owner's authorisation.
**Why human:** this tier has no enforcing test, and the last row cannot be confirmed from the repository.

## Conclusion

The codebase delivers what Phase 8 promised. The Python retrieval core exists, is reachable only through a signed-token contract, equals TS v2 on every declared capability, falls back without changing the answer, and is off by default. The scope decision and the failed ship check are recorded as they happened.
