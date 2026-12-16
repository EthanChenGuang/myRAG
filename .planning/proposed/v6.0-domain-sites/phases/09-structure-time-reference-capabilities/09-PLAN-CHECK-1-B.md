# Phase 9 plan check 1, part B (plans 09-17 to 09-24; CAP-04, CAP-05)

Checked 2026-12-06 by gsd-plan-checker (Opus), against 09-CONTEXT (D-10..D-50), 09-PLAN-INDEX, 09-GATES, and the code on the planning base. Contracts checked with 09-02, 09-03, 09-15 and the consumers 09-26, 09-29, 09-30.

## ISSUES FOUND (0 blockers, 1 warning, 3 info)

### Coverage
| Requirement | Plans | Status |
|---|---|---|
| CAP-04 import validity | 09-17 (SQL origin), 09-18 (ingest), 09-20 (manifest), 09-21 (uploads), 09-23 (stored versions, carry-forward) | Covered |
| CAP-05 point in time | 09-19 (request), 09-22 (every leg, as-of check), 09-24 (proposal, D-37) | Covered |

Structure: 2-3 tasks each; every `<automated>` has a `<fails_when>` (17:4/4, 18:7/7, 19:5/5, 20:4/4, 21:4/4, 22:10/10, 23:7/7, 24:7/7); new test paths are created by the plan or by 09-03/09-04. `plan_index_check.py --plans` passes. Every high threat is mitigated. No owner checkpoint is needed (no paid or live step). Migrations 09-17 and 09-22 claim the number by scan + placeholder (D-23/D-49/D-50), redefine no search function.

Verified against code: 0807 setter body and grants (`supabase/migrations/0807_effective_dates.sql:44-131,294-297`, SECURITY DEFINER, only 0807 and the 1031 ALTER touch it, `1031_large_version_writer_timeouts.sql:54`); constraint name `documents_effective_dates_origin_values` (`0801_phase32_columns_checks.sql:96-98`); `rag_version_period_ok` and the one-day-range behaviour (`0856_hybrid_search_42.sql:64-87`, `tests/rag-db/version-scope.test.mts:245`); `parseRetrievalFilters` defaults its switch itself (`src/lib/rag/query/filters.ts:251-258`); `effectiveOnFor`, `effectiveVersionScope` (`filters.ts:383,393`); `findDateSpans` (`src/lib/rag/ingest/extractors/dates.ts:76`); omit-none optional contract fields (`rag-sidecar/src/rag_sidecar/contracts/parse_eval.py:20-22`); canary BASE_ENV has lexical search on, so 09-30's `as_of` path makes `asOfFilter` effective (`tests/rag-db/access-canary-matrix.test.mts:42-52`).

Cross-plan names consistent: `v2.asOfFilter`, `v2.asOfPropose`, `IngestConfig.importValidity` (09-02); `RetrievalFilters.as_of`, `JobSettingsSnapshot.import_validity`, manifest keys (09-03); `kept_import` (09-17 -> 09-18, 09-23); `checkUploadValidity`, `uploadValidityOutsideIngest`, `importValidityToSnapshot` (09-18 -> 09-20, 09-21); `AS_OF_APPLIED`/`AS_OF_IGNORED`, `effectiveAsOf` (09-19 -> 09-22); `rag_as_of_valid_chunks` (09-07 registration -> 09-22 -> 09-30); `as_of_proposed` (09-24 -> 09-26).

### Warning
**W-B1 [task_completeness / cross-plan contract] The "legacy pipeline" refusal of 09-21 cannot happen.** 09-21 must_haves and Task 2 behavior (line 145) expect `RAG_IMPORT_VALIDITY` effective together with `RAG_INGEST_PIPELINE=legacy` to answer 400 `validity_not_enabled`. 09-02 makes `IngestConfig.importValidity` true only under the unified pipeline, and 09-18 `uploadValidityOutsideIngest` returns `null` without reading the form while the switch is not effective. The routes' `uploadPipeline()` reads the same ingest config (`src/app/api/process-document/route.ts:623-630`, `src/app/api/upload/route.ts:64-74`). So under legacy the fields are silently ignored, not refused. That breaks the "refused, never dropped" rule 09-21 itself states (the attribute precedent refuses on legacy whatever its switch). Also, the test case cannot pass as written.

### Info
- I-B1: 09-19, 09-22 and 09-24 run `tests/rag-e2e/defaults-equal-phase9.test.mts` (plan 09-04) without listing 09-04 in `depends_on`. This is safe only because 09-04 is in wave 1.
- I-B2: The precheck message of 09-17 says "apply 0801, 0807 and 1031 first", but the precheck does not test for 1031. That is harmless, because the timeout is now part of the setter's own definition.
- I-B3: 09-18 changes 10 files at an estimate of 150k tokens, and 09-22 at 150k tokens has 10 automated gates. Both are at the warning size. The confidence of both estimates is low.

### Structured issues
```yaml
issues:
  - id: W-B1
    plan: "09-21"
    dimension: task_completeness
    severity: WARNING
    description: "Legacy-pipeline refusal case is unreachable: the switch is never effective under legacy, so validity fields are silently ignored rather than refused, and the planned test case cannot pass."
    evidence: "09-21-PLAN.md:24,40,145; 09-02-PLAN.md:209 (importValidity true only with RAG_INGEST_PIPELINE=unified); 09-18-PLAN.md:242,251 (null while not effective); src/app/api/upload/route.ts:64-74"
    required_property: "Every refusal case a plan's test asserts is reachable under the switch semantics 09-02 defines, and validity fields are never silently dropped where the plan says they are refused"
    fix_hint: "Base uploadValidityOutsideIngest on the requested flag (RAG_IMPORT_VALIDITY=true, whatever the pipeline), or drop the legacy case from 09-21 and state that legacy behaves as switch off"
  - id: I-B1
    plan: "09-19, 09-22, 09-24"
    dimension: dependency_correctness
    severity: INFO
    description: "These plans use 09-04's defaults-equal-phase9 test without declaring 09-04 in depends_on"
    evidence: "09-19-PLAN.md:275"
    required_property: "Ordering between plans is declared, not implied"
    fix_hint: "Add 09-04 to depends_on, or keep the conditional wording"
  - id: I-B2
    plan: "09-17"
    dimension: task_completeness
    severity: INFO
    description: "The precheck message names 1031, but the precheck does not test for it"
    evidence: "09-17-PLAN.md Task 1 action, precheck block"
    required_property: "The precheck message matches what the precheck tests"
    fix_hint: "Name only 0801 and 0807 in the message"
  - id: I-B3
    plan: "09-18, 09-22"
    dimension: scope_sanity
    severity: INFO
    description: "09-18 changes 10 files at 150k tokens; 09-22 has 10 automated gates at 150k tokens"
    evidence: "frontmatter estimate blocks"
    required_property: "Each plan stays within the per-plan context budget"
    fix_hint: "None required; watch these at execution"
```

### Recommendation
1 warning (W-B1) needs a revision of 09-21 (and possibly 09-18). The rest is advisory.
