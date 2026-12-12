---
phase: 09-structure-time-reference-capabilities
plan: 32
status: complete
branch: exec/09-32
base: 9f490e22 (main)
---

# 09-32 SUMMARY: guide, pipeline section and the Phase 10 hand-off

## Commits
- `7c0a7ccd` RED, `434e79ff` GREEN: AGENTS.md Phase 9 subsection and the newest search-body corrections. Section 6 now names 1048 as the newest `hybrid_search_chunks` and `rag_bm25_search_chunks` body.
- `4d018ebe` RED, `c8026372` GREEN: README_RAG_PIPELINE.md section "Structure, time and reference capabilities" (table of contents entry 12, after Phase 12's entry 11).
- `b356a756`: the `invoice` filter field written in code form.
- Rebase fix: the three Phase 9 newest-body sentences say "starts from the 1048 body", so the Phase 12 test's count of three "builds on the 1048 body" sentences holds.
- `103bc8ec`: `09-HANDOFF-PHASE10.md` (Task 3).

Tests: `tests/rag/agents-guide.test.ts` and `tests/rag/rag-pipeline-doc.test.ts`, 523 of 523 passed. The Task 3 verifies passed: 10 sections, `RAG_UNIT_LOCATORS` named, D-51 in Limits, and no Phase 10 file changed.

## Deviations
- The tasks were first made on `exec/09-32-held` (based on `d18eb8fd`) and rebased onto main `9f490e22`. In the conflicts, main's Phase 12 test block and README section were kept, followed by the Phase 9 ones.
- The hand-off lists a sixth switch, `RAG_VERSION_SCOPE_DENSE` (plan 09-34), because the owner amendment of 2026-12-12 turned it on in the cap run configurations. The AGENTS.md Phase 9 subsection does not name it yet; that change was not in this plan's scope and is left for a follow-up.
- The proof record `eval/reports/phase-09/proof.md` lives on `exec/09-31-fix`, not on this base. When this summary was written, every gating rule there read PASS and the record waited for the owner's resume line. The hand-off says so and points to the record.
- The 1035/1036/1043 bullets stay for plan 12-12, as on the held branch.

No hosted call, no paid call, no migration, no deploy. Plan 09-33 is untouched.
