# Phase 8 checkpoint (paused 2026-12-06 under the owner's quota rule, until Tuesday 08:00)

- Branch `exec/08-python-retrieval`, HEAD `f4813bae`, pushed; tree clean.
- Complete: 08-17, 08-18 (host = AWS Lambda eu-west-1), 08-19, 08-20, 08-21, 08-23 (merged from exec/08-23).
- **08-22 resumes from Task 2** (Tasks 1a and 1b committed). Task 2 covers `jsnum.py` / `to_fixed`, the scan test, `rank.json` with both runners, the seven scratch pairs and their `rank_python` trace assertions, the stage-1 re-run and the smoke gate. The resume notes are in `08-22-SUMMARY.md` (`status: partial`).
- Then: 08-22b, which opens with an owner checkpoint (Task 3). The owner answered on 2026-12-06 in the executor session: `rerank-client-module`, sidecar origin OK, differences accepted (fixed-form line in 08-CONTEXT.md). The Task 3 precondition is met. The questions:
  - the rerank HTTP boundary: `rerank-client-module`, `rerank-in-ts` or `defer`;
  - whether the sidecar may send text to Cohere/Voyage;
  - whether the four accepted differences listed in 08-22b are accepted.

  Only an answer the owner types in the executor session after the question is shown counts.
- Then 08-22c (only if `rerank-client-module`), 08-24, and 08-25 (after the 08-22c merge if 22c runs).
- Model rule: Fable is exhausted, so planning, research and checking use Opus (owner, 2026-12-06).
- Deferred to 08-26: the bm25-cluster pair differs on 46 items. The cause is fixture `dup_cluster_id` randomness; a TS-vs-TS control run also differs on 46.
