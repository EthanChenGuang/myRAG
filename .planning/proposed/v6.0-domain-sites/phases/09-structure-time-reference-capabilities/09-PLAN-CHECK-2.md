# Phase 9 plan check, iteration 2 (re-check after revision 1, `e5d9f46c5`)

## ISSUES FOUND (0 blockers, 1 warning, 1 info)

### (a) Issues from iteration 1
| Id | Plan | Status | Evidence |
|---|---|---|---|
| C-1 | 09-29 (+09-32) | Resolved | The document key is pinned to the attribute named in `document_key_attribute`. Prechunked mode sets values on every version through `rag_set_document_attributes`, which accepts any non-deleted version (1005:192, `status <> 'deleted'`). In ingest mode `IngestInput.attributes` is set on each upload. `RAG_DOC_ATTRIBUTES=true` is derived for the cap build env only; `applyDocumentAttributes` needs it (`src/lib/rag/ingest/attributes/apply.ts:124-127`). The cap load goes through `deps.ingest` directly (`eval/harness/q62-fixtures.mts:369`), so no route form is involved. After the load the 09-14 rebuild check must report stale 0, without key 0 and written 0, and `key_units` must equal the prechunked count. The verify asserts this. 09-32 documents the prerequisite. |
| C-2 | 09-29 | Resolved | The order is fixed as definition, then values, then rule set, then terminology, then keys. A reversed-order case is tested and expects `unknown_attribute`. |
| W-B1 | 09-18, 09-21 | Resolved | `importValidityRequested` reads the flag that was requested. `uploadValidityOutsideIngest` is keyed on that flag. 09-02 passes `RAG_IMPORT_VALIDITY` through `ingestEnv` (09-02 key_link line 82). 09-21 has a legacy-pipeline case on both routes; the wiring is at 09-21:155. With the flag off, the routes are unchanged. |
| I-B1 | 09-19, 09-22, 09-24 | Resolved | `depends_on` includes 09-04. The conditional `test ! -f` wrappers are gone. |
| I-B2 | 09-17 | Resolved | The precheck message names only 0801 and 0807. |
| X-W1 | 09-25 | Resolved | The R25-2 line covers what is pushed, what exists only in the container, six resume steps, and a stop when the hash differs. Acceptance asserts the commit order. |
| C-4 | 09-16 | Resolved | An eval-route trace case was added to `<behavior>`, plus a grep gate on `appended_chunk_ids`. |

The decisions that kept items unchanged were confirmed: X-W2, C-3, C-5, I-B3 and X-I1..3.

### (b) Changed plans re-checked
- `plan_index_check.py --plans` gives: ok (32 plans). 09-29 is now in wave 5 and depends on 09-14, which is in wave 4. Its consumer 09-31 is in wave 7. The index rows 33-36, 09-VALIDATION.md and the waves table are consistent with this.
- The names 09-29 now consumes match their definitions:
  - `planReferenceRebuild` and `runReferenceRebuild` ({db, scope, ...}), and the `without document key` report line (09-14:41,123,133,175)
  - the role-1 upserts (09-06)
  - the builder and indexer (09-12)
  - `cap-layer` and `cap-proposal`, which inherit `cap-all-on` and so `RAG_REFERENCE_KEYS` (09-26:131-132). This matches the derived-switch list in 09-29.
- New threat T-09-237 (high) is mitigated. No run configuration and no Phase 3.3 build default changes, and a guard enforces this. The main build env is unchanged.
- Every new `<automated>` has a `<fails_when>`. Task counts are unchanged (2-3).

### (c) D-51
D-51 is only partly carried; see W2-1.

### Warning
**W2-1 [context_compliance] D-51 must be stated as a limit in the documentation and the hand-off note, and 09-33 must record the count of superseded versions without a key.**
- 09-32 line 100 says that a version without the value gets no held key, and that the 1005 import writes current versions.
- But the "Limits" line (09-32:105) and the hand-off "Limits" list (D-58, D-29, D-41, D-12 only) do not state the D-51 consequence: superseded versions stored before the key was imported have no unit keys, and an `as_of` reference to them resolves nothing.
- No test fragment asserts it.
- 09-33 W-33-2 records `documents without a document key` as one total, not the superseded count D-51 names.
- No plan cites D-51.

### Info
**I2-1** The 09-29 scope grew: Task 2 now also covers the rebuild check and the set comparison. It stays at 3 tasks and 4 files. Watch it at execution.

```yaml
issues:
  - id: W2-1
    plan: "09-32, 09-33"
    dimension: context_compliance
    severity: WARNING
    description: "D-51 limit not stated in the AGENTS/README Limits lines or the hand-off Limits section; 09-33 records only a total 'without document key', not the superseded count; no plan cites D-51"
    evidence: "09-CONTEXT.md:102; 09-32-PLAN.md:100,105,159 (hand-off Limits: D-58, D-29, D-41, D-12); 09-33-PLAN.md:128"
    required_property: "Every locked decision is carried in full by the plans it names: the D-51 limit is stated in 09-32's docs and hand-off note, and 09-33 records the superseded-without-key count"
    fix_hint: "Add D-51 to 09-32 Limits (and a test fragment) and hand-off Limits; have 09-33 W-33-2 record the superseded part of 'without document key'"
  - id: I2-1
    plan: "09-29"
    dimension: scope_sanity
    severity: INFO
    description: "Task 2 now carries rebuild check and set comparison"
    evidence: "09-29-PLAN.md Task 2"
    required_property: "Each task completes within one executor context"
    fix_hint: "none required"
```

Recommendation: 1 warning (W2-1). It is a small text fix in 09-32 and 09-33; all blockers from iteration 1 are resolved.
