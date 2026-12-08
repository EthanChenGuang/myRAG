# Phase 11 later waves, plan check iteration 1 (11-10..11-24)

Verdict: ISSUES FOUND: 0 blockers, 3 warnings, 2 info. Scope note: sampled check (frontmatter, index, stub markers, key-rule, migrations); full per-call helper resolution was not re-traced and is delegated to 11-24 task 3 (`VerifyLinesParse`, >=400 calls).

## Warnings
1. [dependency] 11-12 frontmatter: 11-21 dependency under decision 19 (b) lives only in a YAML comment; both wave 7, both write the finance DB (rule G7-4). Fix: declare "11-21" in depends_on (11-12 -> wave 8, 11-13 -> 9, 11-18 -> 9, 11-16 -> 10, stubs +1) or add `coupling_justified` naming 11-21 with the runtime precondition.
2. [dependency] 11-18 (wave 8) must make no write on L before 11-13 (wave 8) closes under 19 (b) (precondition line ~118), but depends_on omits 11-13. Fix: add 11-13 to depends_on or `coupling_justified`.
3. [dependency] 11-10 `depends_on: []` at wave 5 is a set, not computed, wave; it reads 11-07 outputs (task 1 gate on commit 50ec1f8d). Fix: declare depends_on ["11-07"] (or 11-09) so the graph carries it.

## Info
- Stubs 11-19..11-23: `stub: true`, "Not executable", no tasks; contracts (11-21 G10, `site L index recorded`) match what 11-12/13/16/18 cite. OK.
- Key rule A-22 honoured (env -u ANTHROPIC_API_KEY..., MYRAG_EVAL_ANTHROPIC_KEY only). No SQL migration: read queries only (11-10 Table 3). Sizes: 11-10 ~72k chars, others <=50k: within budget.
