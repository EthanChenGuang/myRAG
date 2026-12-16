# Phase 9 plan check, iteration 3 (after revision 2 `d48db5e82` and the merge of main 789f50a2 at `990709f5f`)

## ISSUES FOUND (1 blocker, 2 warnings, 2 info)

`checks/plan_index_check.py --plans`: ok (32 plans, 206 owned paths). The W2-1 fix (D-51) is correct and complete in 09-32 (truth :30, Limits :106, test fragment :97, greps :117/:141, hand-off Limits :158/:169) and 09-33 (superseded-without-key count). Merge of main: no migration-number collision (Phase 9 1037–1041; main 1034–1036, 1042, 1043). No Phase 9 plan redefines `hybrid_search_chunks` or `rag_bm25_search_chunks`, so 1042/1043 (applied later in number order) overwrite nothing of Phase 9.

### Blocker
- **B3-1 (09-32 Task 1, context_compliance).** 09-32:25,107,192 direct AGENTS.md to name 1026, then 1035/1036, as the newest search bodies, with only 1026's re-run rule. Main now has 1043 redefining both (on 1035/1036); AGENTS.md:160-162 says later redefinitions build on 1043 and the chain is re-run 1035, 1036, then 1043. Stale D-46/D-49/D-50 wording in 09-CONTEXT.md:98-101, 09-PLAN-INDEX.md:13, :323-324.

### Warnings
- **W3-1 (09-33 Task 1).** The legal-DB apply list (09-33:91, 09-PLAN-INDEX.md:241) names 1027–1036 only; 1042 and 1043 and the 1035 → 1036 → 1043 order are missing.
- **W3-2 (index, context).** D-49/D-50 list 1034–1036 as taken; 1042 and 1043 are now on main (09-PLAN-INDEX.md:178, 09-CONTEXT.md:100-101).

### Info
- **I3-1 (09-10).** read_first cites 1026 ranges; the expressions copied are identical in 1043 (select list :365, `p_effective_on` :89/:322). Optionally note 1043 as newest.
- **I2-1** carried over unchanged.

```yaml
issues:
  - {id: B3-1, plan: "09-32", task: 1, dimension: context_compliance, severity: blocker, fix_hint: "Name the newest body found on the base (1043 on current main) with the 1035->1036->1043 chain; grep that the corrected AGENTS.md bullets name 1043; D-52 note"}
  - {id: W3-1, plan: "09-33", task: 1, dimension: requirement_coverage, severity: warning, fix_hint: "Extend the apply list to 1042 and 1043 and state the order"}
  - {id: W3-2, plan: null, dimension: context_compliance, severity: warning, fix_hint: "D-52 note: 1042 and 1043 on main; candidates 1037-1041 unaffected"}
  - {id: I3-1, plan: "09-10", dimension: pattern_compliance, severity: info, fix_hint: "Optionally note 1043 as newest body"}
```
