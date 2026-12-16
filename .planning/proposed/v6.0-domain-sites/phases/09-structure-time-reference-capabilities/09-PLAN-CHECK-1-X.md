# Phase 9 plan check 1, part X (09-02..09-05, 09-25..09-33, phase-level)

## ISSUES FOUND

**Plans checked:** 13 (09-02, 09-03, 09-04, 09-05, 09-25, 09-26 to 09-33) plus the phase-level checks
**Issues:** 0 blockers, 2 warnings, 3 info

### Phase-level results
- Requirement coverage: CAP-01..03 only on 09-25 (D-14, measurement only; build declared not planned, 09-PLAN-INDEX.md "Declared, not planned"); CAP-04..10 each on at least one plan; CAP-11/12 in no `requirements` field (they appear only in prose: 09-25 must_haves, 09-32 limits line). PASS.
- Decisions D-10 to D-50: every id is cited by a plan or the index (grep over 09-*-PLAN.md + 09-PLAN-INDEX.md). PASS.
- 09-GATES.md rules: every G9-*, G9A-*, R9-*, V9-* rule is named by at least one plan that writes its record line; G9-X-5 is "Not registered in this run" and `gate_rules()` (checks/phase9_checks.py:784-792) skips it, so `proof` (09-31) does not demand it. PASS.
- `plan_index_check.py --plans`: ok plan-index (32 plans). `test_phase9_checks.py`: OK.
- Structure: every task of the 13 plans has read_first, action, acceptance_criteria; every `<automated>` has a `<fails_when>` (counts equal per plan); every plan has a threat model; 09-25 and 09-33 are `autonomous: false` with blocking checkpoints and written estimates (index rows 234-241).
- Paths spot-checked and present: phase9_checks.py commands (registered, target, ops-rows, export, inputs, patterns, preflight, spend, owner-steps, no-text, exits, line, proof, reading-a..p at :823-840); run-smoke flags --golden-manifest/--no-gate/--run-config/--gates-report-only/--deployment-mode/--fixture-mode (eval/harness/run-smoke.mts:51-75); PairedReport.all_zero (eval/src/rag_eval/paired.py:150); `load_manifest`/`assign_split` (eval/src/rag_eval/split.py:16,21); `findDateSpans` (src/lib/rag/ingest/extractors/dates.ts:76, type-only import, runnable via tsx); `setup-database.sh --list-migrations` (:35); all referenced existing test files exist.
- Off-equals-today, D-22 (no production writes; only legal pre-launch with target check), D-21 (S25-1 automatic under USD 2.00 cap; all other live steps owner checkpoints), D-25, D-30/D-42 (no scripts/config-ui edit, git-diff guard in 09-02): carried.

### Warnings
1. [scope_sanity] Each task fits one executor context — 09-25 Task 2 (scripts + fake mode + ops-branch copy + target/registration + three downloads with hash checks + price file + pattern hashes + G9A-2..4, R9-C, R9-P, part of R9-B + numbers file) is far beyond one task's normal size; estimate 140k tokens, confidence low. Index acknowledges it (D-45: nothing private survives the container). Execution can proceed but container loss mid-task forces a full re-download path.
2. [scope_sanity] 09-02 touches ~22 files in 3 tasks (above the 15-file blocker threshold by count, mostly one-line/generated edits; D-42 locks one plan). Accepted by decision; warning stands for executor context.

### Advisories
1. 09-30 `depends_on` lists 09-16, which the orchestrator may hold back (D-48); 09-30/09-31 text handles the hold, but the dependency edge would then point at an unexecuted plan. Orchestrator must clear it explicitly.
2. ROADMAP success criteria 2 and 6 (unit citation part) are not reachable in this run by locked D-14; declared in "Declared, not planned" — not a defect.
3. 09-27 verify/prose contains a deny-list of domain words (in .planning only, never committed to product paths); consistent with D-25 scope.

```yaml
issues:
  - id: X-W1
    plan: "09-25"
    dimension: scope_sanity
    severity: WARNING
    description: "Task 2 bundles setup, downloads, pattern hashing and all free readings"
    evidence: "09-25-PLAN.md:134-177; estimate tokens 140000 confidence low"
    required_property: "Each task completes within one executor context"
    fix_hint: "Optional: keep as is per D-45 but add an explicit resume point after the pattern-hash push"
  - id: X-W2
    plan: "09-02"
    dimension: scope_sanity
    severity: WARNING
    description: "~22 owned files in one plan"
    evidence: "09-PLAN-INDEX.md row 09-02; D-42"
    required_property: "Plan stays within per-plan context budget"
    fix_hint: "Accepted by D-42; executor runs full vitest as planned"
  - id: X-I1
    plan: "09-30"
    dimension: dependency_correctness
    severity: INFO
    description: "depends_on 09-16 which may be held back"
    evidence: "09-30 frontmatter; 09-30-PLAN.md:61"
    required_property: "Dependencies resolve for every allowed execution path"
    fix_hint: "Orchestrator drops the edge in the dated entry that holds 09-16"
  - id: X-I2
    plan: null
    dimension: requirement_coverage
    severity: INFO
    description: "SC2/SC6 unit-citation parts unreachable this run"
    evidence: "D-14; 09-PLAN-INDEX.md Declared, not planned"
    required_property: "Unreached criteria are declared"
    fix_hint: "none"
  - id: X-I3
    plan: "09-27"
    dimension: context_compliance
    severity: INFO
    description: "Plan text lists domain words as a deny-list"
    evidence: "09-27-PLAN.md:73,139"
    required_property: "No domain vocabulary in product paths (D-25)"
    fix_hint: "none required"
```

Recommendation: 0 blockers, 2 warnings (both accepted by locked decisions). Execution may proceed.
