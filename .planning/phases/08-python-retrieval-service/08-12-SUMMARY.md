---
phase: 08-python-retrieval-service
plan: 12
subsystem: query-rewrite
tags: [python, owner-decision, stage-3]

requires:
  - phase: 08
    provides: "08-11 stage-2 gate passed and 08-STAGE-2-REPORT.md"
provides:
  - "the owner's stage-3 decisions: ts-computes, plain-httpx, no package"
  - "the owner's confirmation of the end of stage 2 and of the token claim-consistency rules"
affects: [08-13, 08-14, 08-15, 08-16]

actuals:
  tasks: 3
  commits: 1

key-decisions:
  - "Task 1: ts-computes (D-34). query_gate, the protected-token scan, the glossary and the semantic cache stay in TS; Python receives their results"
  - "Task 2: plain-httpx. No framework package; the query-LLM call uses the pinned httpx"
  - "Task 3: no package chosen, not applicable"
---

# Phase 8 Plan 12: Stage-3 decisions — Summary

## Shown to the owner first

The stage-2 gate result was shown before the decisions, together with the report path `.planning/phases/08-python-retrieval-service/08-STAGE-2-REPORT.md` (2026-12-02):
- All seven command groups exited 0.
- The re-run comparison found 0 of 571 items differing in both `equal_runs` and `equal_retrieval`.
- The default smoke gate passed with `paired.all_zero == true`.

The orchestrator relayed this to the owner from this executor's stage-2 report.

## Owner's answer

- Date: 2026-12-02
- Words (verbatim, typed by the owner in the orchestrator session and relayed): 「阶段 2 通过；确认令牌租户规则；阶段 3：TS 保留、纯 httpx」

How each part maps:
- 阶段 2 通过 ("stage 2 passes"): the end of stage 2 is confirmed.
- 确认令牌租户规则 ("confirm the token tenant rules"): the claim-consistency rules from stage-2 review WR-02 (`90d7a071`) are confirmed. The tenant key `u:`/`o:`/`s:default` names its `uid`/`oid`, `keys` requires `ash`, `off`/`admin_all` forbid it, and UUIDs are lowercase.
- Task 1, TS 保留 ("TS stays"): option `ts-computes`.
  - TS runs `query_gate` and the protected-token scan and sends the gate decision and the token list.
  - Python checks only that each protected token survives each output.
  - TS reads the glossary and passes the rendered lines.
  - The semantic cache stays in TS.
- Task 2, 纯 httpx ("plain httpx"): option `plain-httpx`. No LlamaIndex package; the query-LLM call is plain httpx, already pinned, with a JSON-schema response format and Pydantic validation.
- Task 3: no package chosen, not applicable.

Both answers are the planned design, so plans 08-13 to 08-15 run as written; none needs re-planning.

## Checks

`git status --porcelain rag-sidecar/pyproject.toml rag-sidecar/uv.lock eval/pyproject.toml eval/uv.lock package.json package-lock.json` is empty; no dependency file changed.

## Deviations

None. Besides this SUMMARY, the decision is logged in `08-CONTEXT.md` ("Owner decision log"), as the orchestrator asked.

## Self-Check: PASSED
