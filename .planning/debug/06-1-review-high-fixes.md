---
status: resolved
trigger: "Fix H1-H7 of the Phase 06.1 code review (review/06.1 @ e251f0a1); owner approved in the orchestrator session 2026-12-01"
created: 2026-12-01
updated: 2026-12-01
---

# Debug: Phase 06.1 review high findings

## Symptoms
- expected: revoke stops every serving path; RAG_FINETUNE=off gates every slot command; held-out and golden data never reach training; prune removes text from the right directory; generate batches fit max_tokens, report honestly and meter spend across runs.
- actual: see `.planning/phases/06.1-embedding-fine-tuning-pipeline-synthetic-queries-hard-negati/06.1-REVIEW.md` on review/06.1 (H1-H7, M2, M9).
- errors: none raised; wrong results reported as success (exit 0).
- timeline: since Phase 06.1 shipped.
- repro: per finding in the review.

## Current Focus
- hypothesis: each finding's root cause is as stated in the review.
- next_action: done; DB test counts recorded in the SUMMARY

## Evidence

## Eliminated

## Resolution
- root_cause: see 06-1-review-high-fixes-SUMMARY.md (one row per finding)
- fix: H1-H7 fixed with a failing test first; M2 ledger and part of M10 fixed on the same lines
- verification: pytest fine-tune files 290 passed / 7 skipped; vitest embeddings, canary and rollout 368 passed / 119 skipped; tsc 0 errors; DB tests on PGlite 350 passed / 4 skipped / 0 failed; typecheck:new clean
- files_changed: eval/src/rag_eval/finetune/{budget,generate,filters,miner,prune,decontam,export,mined,kit}.py; src/lib/rag/embeddings/{finetune-switch,finetune-ops,cli}.ts; src/lib/rag/ingest/reembed/{run,cli}.ts; supabase/migrations/1018_finetune_taint_stops_serving.sql
