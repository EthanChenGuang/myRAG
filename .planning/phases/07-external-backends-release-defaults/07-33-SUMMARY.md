---
phase: 07-external-backends-release-defaults
plan: 33
status: partial
requirements-completed: [RET-05, RET-06, RET-07, RET-08, RET-09, ADM-02]
---

# 07-33 Summary: Phase 7 live verification and release defaults

**Status: partial.** Tasks 1, 3 and 4 are done. Task 2 (provider Test-connection, vendor terms, voice latency) is still an owner step.

## Task 1: backends, live sync, canary

Verdict: **done under defer-external** (07-32, owner 2026-12-14). Details are in `07-33-PREP.md`.

- **Migrations.** 0701-0707 and 0740 onward are present on all four site databases (read-only catalog check, 2026-12-20).
  - Clients have 0 EXECUTE on any Phase 7 function and 0 SELECT on the Phase 7 tables. SELECT was checked on the three token sites; on general, the anon refusals below cover the tables.
- **Anon key.** On the general site, all 7 Phase 7 tables and the zero-argument Phase 7 RPCs are refused (401 / 42501).
  - Medical, legal and finance: the cloud proxy injects a privileged credential for those hosts, so the evidence there is the catalog check (orchestrator ruling).
- **Steps 2-7** are not applicable: no Weaviate or Qdrant was provisioned. The concurrent drain on real Postgres is deferred with the targets.

## Task 2: Test-connection, vendor terms, voice

**Open (owner).**
- A vendor terms draft is in `07-33-VENDOR-TERMS-DRAFT.md`.
- Test-connection and the 20-turn voice check still need the owner.

## Task 3: live regression

Done on the finance site. ADM-02 is read per site (orchestrator's provisional ruling).

- **Stage A** (dev split, 357 items), plan live-a2, canonical sha256 `5dc117e7…`:
  - Voyage beats the v2 control on recall@10, +0.146, CI [+0.107, +0.189].
  - live-a is superseded (its reranker arms were inert under legacy). See `07-33-STAGE-A2-REGISTRATION.md` and `07-33-STAGE-A2-RESULT.md`.
- **Stage B** (test split, 384 items, pgvector only), plan live-b, canonical sha256 `88d9500c…`:
  - The winner is `b.incumbent`. Every challenger and run ablation is `keep_incumbent` with reason `injection_not_measured`: the finance golden set has no injection slice.
  - The v2 arms also raise false refusal to 0.412, against 0.088 for the incumbent.
  - 11 ablations were skipped as inert under legacy (deviation D-1, owner's words).
  - 10 test-split uses of a budget of 21.
  - Records: the non-provisional `eval/config/release-defaults.json` and `eval/decisions/defaults-2026-12-20.md`. See `07-33-STAGE-B-RESULT.md`.
- **Spend:** about $0.65 for Stage A and about $0.75 for Stage B, under the owner's caps of $3 and $20.

## Task 4: apply the shipped defaults

Verdict: **no change.** The live record keeps every default. `defaults_changed` is empty, so no config location, manifest or eval pin moves.

Checker fix (owner's go-ahead, 2026-12-21): `scripts/check-release-defaults.mjs` compared the record's incumbent with the 04.1 `defaults` map even though 04.1 is `not_flipped`. It now uses `PHASE4_RETRIEVAL_DEFAULTS` in that case (owner decision 7a, as `rag_eval.regression.load_incumbent` does), and a node test covers it.

Verify chain, all green:
- `jq -e '.provisional == null'`
- `node scripts/check-release-defaults.mjs` ("ok: 19 default(s)")
- `node scripts/check-config.mjs`
- `node scripts/rag/gen-pipeline-doc.mjs --check`
- `node scripts/rag/gen-vendor-doc.mjs --check`
- vitest `tests/eval-env-pin.test.ts` and `tests/rag/rag-pipeline-doc.test.ts` (128 passed)
- `npm run typecheck:new`
- `node --test scripts/tests/check-release-defaults.node-test.mjs` (21 passed)

## Tool fixes made during the run

All in `eval/src/rag_eval/regression.py`, with tests:
- `plan --backends`
- `run --org`
- reranker arms run under v2
- `plan --pipeline-control`
- `run --skip-config / --skip-reason`

## Deviations

- live-a was superseded by live-a2 (defect fix).
- D-1: inert ablations were skipped (`07-33-STAGE-B-DEVIATION.md`).
- Judged Stage B runs were not done: the measurement is retrieval only.
