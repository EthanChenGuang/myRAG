---
phase: 09-structure-time-reference-capabilities
plan: 36
status: complete (every gating rule PASS; the proof waits for the owner's resume line)
branch: exec/09-31-fix
base: 94e47ac7 (exec/09-31)
---

# 09-36 SUMMARY: fixes for G9-B-3, G9-B-5 and G9-C-5, then the fresh 09-31 run

## Tasks
1. Citation metric (test first): a07b4d83 RED, 6aa5cfcb GREEN. An appended referenced block (plan 09-16, D-48) is now a valid citation target in `citation_is_valid`. Invalid citation rate is 0 in all 16 fixture runs.
2. Owner decisions of 2026-12-12 (typed in the dispatcher session: "1 同意开启，2 门槛改用评分算法，3 重写那道题"):
   - 09-GATES.md dated amendment c77d0f3d.
   - G9-C-5 reads the no-answer item by rule O-1: 472d83fd RED, 3ff67577 GREEN.
   - `RAG_VERSION_SCOPE_DENSE=query_time` in cap-all-on, cap-layer and cap-proposal: ba52141c RED, a4a0505c.
   - cap-zh-exp-003 rewritten; cap golden manifest bumped to v3 through `rag_eval.golden_set bump`: 4ff5f6af.
   - GATE_AMENDMENTS registered: 0e723ed5.
3. Fresh run of plan 09-31 on 0e723ed5. Records rewritten under eval/reports/phase-09/.

## Result
- phase9_gate: PASS, 10 of 10.
- G9-OFF-1..6, G9-B-1..5, G9-C-1..5, G9-X-1..4: PASS.
- G9-MAIN-1: FAIL. retrieval_unchanged moves on the main set's version_compare items; every move is a gain (28 items, 0 lost, refusals unchanged).
- Proof stop line: `plan 09-31 stopped: G9-MAIN-1`. No resume line was written; that line is the owner's.

## Deviations
- `eval/config/phase9-gates.json` is unchanged (sha256 bd58851e…647d). No registered value moved, so `phase9_gate check` passes without a re-registration.
- The switch was also added to cap-layer, so that the registered parent chain cap-all-on → cap-layer → cap-proposal keeps its one-switch steps.
- GATE_AMENDMENTS lists 09-31, 09-32, 09-33 and 09-36.
- The eval pytest modules that need optional packages (anthropic, numpy, deepeval, tiktoken, ragas, openai) cannot be collected in this container. The Phase 9 test modules pass.

No hosted call, no paid call, no migration, no deploy.

## Amendment 2 (G9-MAIN-1), 2026-12-12

Owner's words in this session: "G9-MAIN-1 改为允许 version_compare 条目变好，不允许变差". The dispatcher relayed the owner's choice of option (a), "G9-MAIN-1 选 (a)", and explained "及其同因条目" as items whose change has the same cause.

Commits:
- `7ee185bc` RED, `5678cd20` GREEN: an opt-in `retrieval_unchanged` variant. With gain-only categories, gain-only items (each with a cause) and a reference run, those items are compared item by item and may not drop on Recall@5, Recall@10 or MRR. Without these fields the check is unchanged.
- `bdb3f906` and `021a52cc`: the dated amendment in 09-GATES.md.
- `336cb921` RED, `8029548e` GREEN: the spec (`phase9-comparison.json`) lists `version_compare`, it-general-007 and zh-general-008.
- `d45defc5` and `3a4d6663`: GATE_AMENDMENTS registrations.

Each changed item's cause was checked in the traces: a chunk of a superseded version (`is_current` false) is newly kept or ranks higher. Re-gate result: G9-MAIN-1 PASS (gain-only lost 0); phase9_gate PASS 10/10. The full eval pytest run gives the same environment-only failures as before (34 failed, 16 collection errors, all missing optional packages); there are no new failures.
