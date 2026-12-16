# Phase 9 plan check, part 1 of 3: capability C (plans 09-06 to 09-16)

Checked 2026-12-06 on `plan/phase-09` at `da59cd822`. Scope: 09-06 to 09-16 (CAP-06, CAP-07, CAP-08, CAP-09), their contracts with 09-02 and 09-03, and the consumers 09-22, 09-26, 09-29 and 09-30.

## ISSUES FOUND (1 blocker, 2 warnings, 2 info)

### What passes
- Requirement coverage. CAP-06 is covered by 09-06, 09-08, 09-09 and 09-11. CAP-07 by 09-07, 09-12 and 09-14. CAP-08 by 09-10, 09-13 and 09-15. CAP-09 by 09-10 and 09-16. Every requirement id appears in the `requirements` frontmatter of at least one plan.
- Task completeness. Every plan has 2 or 3 tasks, and every task has read_first, action, acceptance_criteria and done. All 72 `<automated>` commands have a `<fails_when>`. Every test path in a command either exists or is owned by a plan in its files_modified (checked by script).
- Dependencies. They are acyclic and the waves are consistent; `plan_index_check.py --plans` passes.
- Cross-plan names and signatures match across the plans that define and consume them:
  - the 8 role-1 functions (09-06), including `rag_reference_alias_upsert(uuid,text,jsonb,boolean)` with its counts, as consumed by 09-09
  - `rag_write_reference_keys` (09-07 to 09-12 and 09-30) and `rag_reference_key_state_for` (09-07 to 09-14)
  - `rag_reference_lookup` and `rag_reference_cited` (09-10 to 09-13, 09-15, 09-16, 09-22 and 09-30)
  - `V2Config.referenceKeys` and `referenceExpansion` (09-02)
  - `TraceReference` (09-03 to 09-15)
  - list `ref:0` (09-15 to 09-22 and 09-30)
- Claims about existing code, spot-checked:
  - newest bodies: `rag_purge_store_inventory` in 1021 and `rag_access_readiness` in 0986 (the base of 09-07); `rag_table_lookup` in 0936 (the base of 09-10)
  - `TABLE_LOOKUP_RPCS` at `scripts/ci/check-rag-boundary.mjs:175`
  - `hitFromLookupRow` and `lookupRankedList` at `src/lib/rag/v2/stages/search.ts:473,503`
  - `REFERENCE_NOTICE` at `src/lib/rag/context/wrap.ts:85`
  - `deleteTenantRuleData` at `src/lib/rag/ingest/rules/tenant-delete.ts:21`
  - `requiredCapabilities` and `backendForRequest` at `src/lib/rag/backend/registry.ts:31,43`
  - `readDocumentAttributes` at `src/lib/rag/ingest/attributes/apply.ts:247` (switch-free)
- Rules held in every plan:
  - D-19, D-28 and D-40 (off equals today; G9-OFF tests in each plan)
  - D-26 (SECURITY INVOKER, empty search_path, REVOKE and GRANT per signature, tenant resolved in SQL, access predicates)
  - D-23 and D-50 (placeholder pushed, number found by scan, slug-based checks)
  - D-25 (neutral nouns, the domain-word scan)
  - D-27 and D-41
  - D-29 (external backends degrade to pgvector)
  - D-30 (routes and report-first commands; no UI panel)
- The threat ids stay inside each plan's range.

### Blockers

**C-1. [cross_plan_contract] In ingest fixture mode the cap tenant's documents must get their document key at ingest, so held keys exist without a rebuild.**
- Plans: 09-29 (consumer), against 09-12 decision 2 and 09-06 decision 3.
- Evidence:
  - 09-06 and 09-12 take the document key only from the document attribute that `document_key_attribute` names.
  - Attributes reach a document at ingest only while `RAG_DOC_ATTRIBUTES` is effective (`src/lib/rag/ingest/attributes/apply.ts:50,126`).
  - 09-29 Task 2 extends the cap tenant's build env with `RAG_REFERENCE_KEYS`, `RAG_IMPORT_VALIDITY` and `RAG_PIPELINE` only. It saves "the document-key source" before the first upload, but attribute rows are keyed by document and cannot exist before the upload.
  - No run configuration in 09-GATES.md sets `RAG_DOC_ATTRIBUTES`.
  - So the ingest-time indexer of 09-12 finds no key (`document_key_missing`). The Task 2 behaviour "the key store holds the same holds rows as the prechunked load" cannot hold, and every G9-C fixture gate in ingest mode loses list `ref:0`.
  - 09-29 also hedges on how the key is supplied ("the document key source the contract names (for example ...)"), so the contract was never pinned.
- Example fix (non-binding): pin the ingest-mode key source in 09-29. Either send the attribute with each upload with `RAG_DOC_ATTRIBUTES` added to the cap build env only, or run the 09-14 rebuild after the load and state it. Then name the prerequisite in 09-02's warning list or 09-32's documentation.

### Warnings

**C-2. [cross_plan_contract] The prechunked seeding in 09-29 Task 1 must create the tenant's attribute definition before the reference rule set is saved.**
- Evidence:
  - 09-06 `rag_reference_rule_set_upsert` refuses with `unknown_attribute` when `document_key_attribute` names no `rag_attribute_definitions` row.
  - 09-29 Task 1 lists the order as: rule set and aliases, then terminology, then "the document key source". A refusal stops the load.
- Example fix (non-binding): put the attribute schema and values first, and state that order in 09-29.

**C-3. [scope_sanity] Each plan stays within the file budget.**
- Evidence: 09-08 touches 10 files and 09-09 touches 11, both at the warning threshold. Each has 3 tasks and confidence `low`.
- Example fix (non-binding): accept, or move the 09-09 alias route into its own small plan.

### Advisories (info)

**C-4.** 09-15 builds the trace's `expansion` part from fields that only 09-16 adds (`reference_expand`, `referenced_tokens`, `referencedBy`). It reads them forward-compatibly with `in` checks. This is fine if 09-16 is held back, but 09-16 should add a trace test for the populated part.

**C-5.** Every C plan carries `estimate.confidence: low` (no calibrated actuals).

## Structured issues

```yaml
issues:
  - id: C-1
    plan: "09-29"
    dimension: cross_plan_contract
    severity: BLOCKER
    required_property: "In ingest fixture mode every cap-tenant document has its document key when the 09-12 ingest indexer runs, so held keys exist without a rebuild"
    description: "The document key comes only from a document attribute (09-06 d3, 09-12 d2). Ingest applies attributes only while RAG_DOC_ATTRIBUTES is effective. 09-29 Task 2 does not add that switch to the cap build env and seeds 'the document-key source' before any document exists. No cap run config sets it."
    evidence: "src/lib/rag/ingest/attributes/apply.ts:50,126; 09-29-PLAN.md Task 2 action; 09-GATES.md run configurations; 09-12-PLAN.md decision 2"
    fix_hint: "Pin the mechanism: attributes sent with each upload under RAG_DOC_ATTRIBUTES (cap build env only), or the 09-14 rebuild after load. Document the prerequisite."
  - id: C-2
    plan: "09-29"
    dimension: cross_plan_contract
    severity: WARNING
    required_property: "The seeding order creates the attribute definition before rag_reference_rule_set_upsert"
    description: "The upsert refuses unknown_attribute. 09-29 Task 1 saves the rule set before the document-key source."
    evidence: "09-06-PLAN.md decision 3; 09-29-PLAN.md Task 1 action item (2)"
    fix_hint: "Seed the attribute schema and values first."
  - id: C-3
    plan: "09-08, 09-09"
    dimension: scope_sanity
    severity: WARNING
    required_property: "Each plan stays within the file budget"
    description: "10 and 11 files modified"
    evidence: "files_modified frontmatter"
    fix_hint: "Accept or split."
  - id: C-4
    plan: "09-15, 09-16"
    dimension: key_links_planned
    severity: INFO
    required_property: "The trace expansion part is tested once 09-16 lands"
    description: "09-15 reads the 09-16 fields forward-compatibly; 09-16 has no trace test"
    evidence: "09-15-PLAN.md Task 3; 09-16 files_modified lacks the route"
    fix_hint: "Add a trace assertion in 09-16 or 09-29."
  - id: C-5
    plan: "09-06..09-16"
    dimension: scope_sanity
    severity: INFO
    required_property: "Estimates are calibrated"
    description: "confidence low"
    evidence: "estimate blocks"
    fix_hint: "none"
```
