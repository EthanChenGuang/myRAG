---
phase: 12-halfvec-vector-storage
plan: 12
subsystem: docs
status: complete
branch: exec/12-08
base: 2fa139f816fac58ae568ec3a37b52f1d79f9603e (exec/12-08 tip after plan 12-11)
requirements: [VEC-02, VEC-03, VEC-04, VEC-05, VEC-07]
tags: [halfvec, docs, agents-guide, pipeline-guide]
requires: ["12-02 to 12-06 (migrations 1047 to 1050, npm run rag:halfvec)", "12-07, 12-08 (read switch, v2 and legacy)", "12-09 (reading tools)", "12-10 (reach test)", "12-11 (proof record, N12-10 amendment)"]
provides:
  - "AGENTS.md section 6 block 'Half-precision vector storage (Phase 12)' and the section 16 row for npm run rag:halfvec"
  - "README_RAG_PIPELINE.md section 'Half-precision vector storage' (operator order, rollback levers, run sheet pointer)"
  - "tests/rag/agents-guide.test.ts describe block holding the Phase 12 lines"
affects: ["12-13 (the owner's live steps follow the documented order)"]
tech-stack:
  added: []
  patterns: ["guide block held by a test that compares the stated switch default with src/lib/env.ts"]
key-files:
  created: []
  modified:
    - AGENTS.md
    - README_RAG_PIPELINE.md
    - tests/rag/agents-guide.test.ts
decisions:
  - "The three Phase 4.4 sentences that said a later redefinition builds on the 1043 body now name the 1048 body, each with its re-run rule (after re-running 1035, 1036, 1043 or 1044, re-run 1048). The 1044 and 1046 bullets are left as they are, because neither names a newest body."
  - "The re-run rule for 1046 reads 'after re-running 1046 (search function statement timeouts), re-run 1048 and 1049 (then 0410)'. 0410 is added because 1049's header requires it after every re-run of 1049."
  - "The migration rollback steps are not copied into AGENTS.md. The block says to set float4 on every deployment first and then follow each file's header."
metrics:
  duration: ~25 min
  completed: 2026-12-12
  tasks: 2
  files: 3
actuals:
  tokens: 5400
  tasks: 2
  commits: 2
plan_head_before: 2fa139f816fac58ae568ec3a37b52f1d79f9603e
plan_head_after: f8fcb8507e385ea0c46661c83bdd87c6d23b67e5
---

# Phase 12 Plan 12: the operator and agent documentation Summary

AGENTS.md and README_RAG_PIPELINE.md now document the switch, the command, the four migrations with their re-run rules, the order each site follows and the rollback levers. A guide test holds the new AGENTS.md lines, including the check that the stated `RAG_DENSE_STORAGE` default equals `src/lib/env.ts`.

## Lines added to AGENTS.md

The block `### Half-precision vector storage (Phase 12)` sits directly after "True BM25 lexical scoring (Phase 4.4)" and has six bullets:

1. **Switch.** `RAG_DENSE_STORAGE=float4` (`halfvec`) is query-side and applies in every pipeline. An invalid value falls back to `float4` with one `[RAG Config]` warning. At `float4` nothing new runs.
   - With `halfvec`, the copy `rag_chunk_halfvec` serves a tenant only while it is ready (readiness is cached 60 s per tenant), and only for the legacy-column profile. The stage records `dense_storage_halfvec`.
   - The v2 path reads it through `hybrid_search_chunks` and `rag_bm25_search_chunks`. Legacy chat, voice, media and overview read it through `match_document_chunks` and `match_documents_by_workspace`.
   - Fallback is `dense_storage_unavailable`: the request is never refused and never marked degraded. A `halfvec_not_ready` answer gets one retry.
   - Under the Python runtime, a `halfvec` request is served by TS (`runtime_unsupported:dense_storage_halfvec`).
   - Not flipped: the proof record `eval/reports/phase-12/proof.md` reads `fixture: wiring proven`, and the shipped default stays `float4`.
2. **Write side.** `rag_halfvec_state` and the sync trigger hold the per-tenant state. `ready` is set only by `npm run rag:halfvec -- ready`.
3. **Command.**
   - The usage forms are the same as `src/lib/rag/halfvec/cli.ts`: `--batch-size` takes 1 to 1000 (default 500), and every write is report-first with `--apply --database-host <host>`.
   - Exit codes: 0, 1, 2, 3, with a different host giving 3.
   - It states the resume cursor, that `disable` keeps the copy rows, and that `clear` runs only on a disabled tenant.
4. **Migrations.**
   - It names the files of 1047, 1048, 1049 (common file, then the mode file) and 1050. All are service role only, idempotent and not folded.
   - Re-run rules, taken from the file headers:
     - 1038 → 1047 → 1050
     - 1026 (or 0932, 0936, 0938) → 1035, 1036, 1043, 1044, 1048
     - 1035, 1036, 1043 or 1044 → 1048
     - 0936 or 0938 on top of 1048 stops with 55000, so that order starts from 0932
     - 0930 or 0425's multi-tenant file → 1049, then 0410
     - "after re-running 1046 (search function statement timeouts), re-run 1048 and 1049 (then 0410)"
   - 1048 and 1049 carry `SET statement_timeout = '15s'`, and a later redefinition keeps it. The tests that hold this are named.
5. **Float4 removal.**
   - Step 1 (`DROP INDEX CONCURRENTLY public.idx_document_chunks_embedding` from psql) is an owner step after `removal-report` prints no blocker. The block lists the blockers that make it exit 3.
   - Clearing the float4 values (step 2) is not offered.
   - Any new reader or writer of `document_chunks.embedding` must be listed in `tests/rag-db/halfvec-reach.test.mts` (the 12-10 suggestion).
6. **Reading.**
   - `eval/harness/dense-leg-run.mts` with `--fixture`, `--iterative-scan` and `--access-admin-all`. Its exact arms send `p_exact_scan_cutoff` 100000, so a tenant with more than 100,000 vectors is refused with `exact_not_taken`. This matches the amended N12-10.
   - `python -m rag_eval.dense_compare` with `--fixture` and `--rule-results`, or with `--golden`, `--site` and `--eval-reports`.
   - The run configurations, with the harness key `halfvec_prepare`, and `eval/config/phase12-comparison.json`.

Section 16 gains a row after `npm run rag:chunking`:

```
| `npm run rag:halfvec` | Half-precision copy per tenant (Phase 12): `status`, `enable`, `convert`, `check`, `ready`, `disable`, `clear`, `removal-report` (report first; `--apply --database-host <host>`) |
```

## The corrected newest-body sentences

Three Phase 4.4 bullets said "a later redefinition ... builds on the 1043 body": 1035 (`hybrid_search_chunks`), 1036 (`rag_bm25_search_chunks`) and 1043 (either function). Each now reads "builds on the 1048 body (Phase 12 halfvec search; after re-running 1035, 1036, 1043 or 1044, re-run 1048)". `grep -c "1043 body" AGENTS.md` now gives 0.

## README_RAG_PIPELINE.md

The section `## Half-precision vector storage` sits before `## Data flow` and is entry 11 in Contents. It covers:

- what the copy is;
- the two controls, per-tenant state and `RAG_DENSE_STORAGE`;
- the report-first command;
- the nine steps per site: measure, apply, enable, convert, check, ready, reading, switch, step 1;
- a rollback table with five levers (`disable`, the env switch, `clear`, the migration rollback, step 1), giving for each what it frees, what it locks and the way back;
- that `VACUUM FULL` and `pg_repack` are separate owner decisions;
- a pointer to the run sheets and `12-GATES.md` under `.planning/proposed/v6.0-domain-sites/phases/12-halfvec-vector-storage/`.

The section names no site, tenant or deployment value. The generated switch region is untouched: `gen-pipeline-doc --check` reports ok.

## Gates (foreground)

| Gate | Result |
| --- | --- |
| `npx vitest run tests/rag/agents-guide.test.ts` (Task 1, tracer re-run) | 377 pass |
| `node scripts/rag/gen-pipeline-doc.mjs --check` | ok, 251 managed variables, tables up to date |
| `npx vitest run tests/rag/rag-pipeline-doc.test.ts tests/rag/agents-guide.test.ts` | 447 pass |
| `grep -q '^## Half-precision vector storage' README_RAG_PIPELINE.md` | found |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | exit 0 |
| `node scripts/ci/check-rag-boundary.mjs` | ok, 3,619 files |
| `npm run typecheck:new` | 1 error, the known deferred `tests/rag-e2e/halfvec-legacy-retrieval.test.mts(156,64)`; left as it is |
| `npx eslint tests/rag/agents-guide.test.ts` | 0 problems |
| Acceptance greps in AGENTS.md | `### Half-precision vector storage (Phase 12)`: 1; `npm run rag:halfvec`: 4; `after re-running 1046`: 1 |
| `git diff --name-only 2fa139f8 HEAD` | `AGENTS.md`, `README_RAG_PIPELINE.md`, `tests/rag/agents-guide.test.ts` |

## Deviations from Plan

1. **[Base reading] `origin/main` read as the plan base `2fa139f8`.** The acceptance check `git diff --name-only origin/main` would also list the 12-08 to 12-11 files of the stacked branch. As the orchestrator directed, it was run against the branch tip the plan started from, and it lists the three files only. The precondition ("12-02 to 12-09 merged to main") was read the same way: they are on `exec/12-08`.
2. **[Rule 2 - correctness] 0410 added to the 1046 re-run rule.** The plan's wording is "re-run the halfvec search migration and the halfvec legacy RPC migration". 1049's header requires 0410 after every re-run of 1049, so the line ends with "(then 0410)".
3. **The guide test does more than the plan asked.** The plan asked for one test that the block exists and that its default equals `env.ts`. The describe block also checks:
   - the block's place, after Phase 4.4 and before Terminology;
   - 19 required fragments;
   - that no `1043 body` sentence remains, with exactly three `1048 body` sentences;
   - the section 16 row;
   - that the named command, migrations, tools, run configurations and proof record exist.

   All of these are file reads; nothing runs.
4. **No STATE.md or ROADMAP.md update.** This phase lives under `.planning/proposed/`, and plans 12-08 to 12-11 committed only their SUMMARY. The same precedent is followed here, and no `gsd` state command was run.
5. **No hosted project was touched.** No paid call was made and no migration was applied anywhere.

## Owner step for 12-13

This plan adds no live step. The run sheet of 12-13 can cite the README section for the order and the rollback table. The owner's steps stay S12-1 to S12-5 of 12-13: apply, convert, index check, reading, switch, and the float4 index drop after `removal-report`.

## Known Stubs

None.

## Threat Flags

None. The changes are documentation and one test file. The docs name commands, switches, functions and placeholders only (T-12-60). The order sends step 1 through `removal-report`, which refuses while any blocker remains (T-12-59).

## Self-Check: PASSED

- FOUND: AGENTS.md, README_RAG_PIPELINE.md, tests/rag/agents-guide.test.ts
- FOUND: 610b2598 (Task 1), f8fcb850 (Task 2), both ancestors of HEAD
