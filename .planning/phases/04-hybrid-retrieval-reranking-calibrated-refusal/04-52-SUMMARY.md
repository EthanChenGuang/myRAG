---
phase: 04-hybrid-retrieval-reranking-calibrated-refusal
plan: 52
subsystem: eval
tags: [calibrated-refusal, similarity-floor, documentation, owner-step]
requires:
  - phase: 04-hybrid-retrieval-reranking-calibrated-refusal
    provides: "04-48 to 04-51 (record path, switch, fit and gate tools, serve path)"
provides:
  - "AGENTS.md and README_RAG_PIPELINE.md: calibrated similarity floor"
  - "Decision record at pending_owner; the single registered use is unspent"
completed: 2026-12-22
---

# Phase 04 Plan 52: Calibrated similarity floor, documentation and live step — Summary

Documentation done. The live fit was not started: no question set known to this session can pass the registered population
rule, and a run would spend the single registered use for a void result.

## Fixed lines

04-52 start: not_received; reason=owner told the session to follow its recommendation, which is not to run until real items exist
04-52 live run: not_started
04-52 gate: not_run

Decision record status: `pending_owner` (written by `floor_gate decision --status pending_owner`, content unchanged).
Starts: 0. Runs that measured: 0. The test-split ledger holds no line for the spec; no evidence file exists.

## Why the run is not worth starting

- The registration counts only items with `review_status` `approved` and provenance `production`, `human` or `historical`,
  at least 100 of them (`real_population`, `min_items`).
- Medical: every item is `claude_draft` (`eval/reports/phase-08.1-live/02-inventory.md`, 476 of 476; `16-real-set.md`, 406 of
  406, no human review, owner decision D-59).
- Legal: golden v1 is `claude_draft` or `paraphrased`, no human review (`10-06-SUMMARY.md`).
- Finance: golden v1 is machine read, no human review (`11-07-SUMMARY.md`); its provenance field was not read here.
- General: the records searched name no set with real items; not verified beyond that.
- `run_floor_calibration` appends the ledger line after the harness run and before it filters the population. A run on such a
  set therefore ends void and is then refused for good (`holdout_already_used`).

This corrects the session's earlier recommendation to run on the medical site, given before the provenance was checked.

## Done

- Task 1: `194ea6601`. 550 of 550 tests in the two documentation test files, `gen-pipeline-doc --check`, the four check
  scripts and the type check pass.
- Migration 1034: found applied on all four site databases by a read-only catalog query (`49d34d7db`).

## What the owner was shown

The texts given before any start words named the cost, what is sent and to whom, and the false-answer bound as a
planning-session choice that is not an owner decision; the cost did not come first in them. They named migration 1034,
`record-floor`, the ship check and the switch as owner-run steps the executor does not perform.

## Open owner steps, in order

1. Obtain at least 100 approved items of provenance `production`, `human` or `historical` for one site, enough in both
   splits (dev at least 20 answerable and 10 no-answer; test at least 6 and 3). Admitting machine-drafted items instead needs
   a new registration, not an edit of this one.
2. Confirm the deployment: `RAG_PIPELINE=v2`, similarity floor, rerank threshold gate off, and the query layer off or the
   translated floor on. Not checked in this plan.
3. `npm run --silent rag:embedding -- floor-status --json > eval/out/04-52/floor-status-before.json`
4. In the session that holds the files, name the base URL, golden file and tenant key, then type `START 04-52 FLOOR LIVE FIT`.
   Commands: README_RAG_PIPELINE.md, "Calibrated similarity floor", steps 3 and 4.
5. After a passed gate: `npm run rag:embedding -- record-floor <evidence.json> --profile <id>`, then `floor-status --json`.
6. Two ship-check runs, then `python -m rag_eval.ship_check --baseline <off> --candidate <on> --target false_refusal_rate`.
7. `RAG_REFUSAL_FLOOR_CALIBRATED=true` in that deployment.

## Deviations

- Read-only catalog queries ran on four hosted databases before any start words. Nothing was written and no deployment was
  called.
