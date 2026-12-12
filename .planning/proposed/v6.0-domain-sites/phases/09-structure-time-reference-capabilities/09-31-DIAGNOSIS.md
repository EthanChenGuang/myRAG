# 09-31 diagnosis: why G9-B-3, G9-B-5 and G9-C-5 failed

Branch `exec/09-31-fix` from `94e47ac7` (the stopped 09-31 tip). Fixture only, $0: no hosted project, no paid call, no deploy, no migration. Diagnostic runs used scratch run configurations outside the repository, and their run directories stay outside the repository. No gate file, run configuration, golden item, fixture or baseline was edited. The resume line of `eval/reports/phase-09/proof.md` is not written; that line belongs to the owner.

## Summary

| Rule | Root cause | Kind | Fix |
|------|------------|------|-----|
| G9-B-3 | Every missed item asks for a superseded version (v1 or v2). Superseded versions have no stored vectors (D-58), so under `cap-all-on` they are reached by the lexical leg only, and the lexical leg misses them on 4 items (prechunked) and 3 (ingest). | known limitation, already solved behind a switch | Plan 09-34's `RAG_VERSION_SCOPE_DENSE=query_time` gives 24 of 24 (21 dated items and 3 controls) with 0 wrong-version kept. `cap-all-on` does not set it, because 09-34 was not allowed to touch run configurations. Setting it needs a dated gate amendment (owner). |
| G9-B-5 | Same cause: all four misses ask for a past version. | same | With the same switch on `cap-proposal`: 12 of 12, wrong-version kept 0. Same amendment (owner). |
| G9-C-5 (a) invalid citation rate | The eval metric `citation_is_valid` (D-24) required every cited chunk id to be in `trace.kept`. Plan 09-16 (D-48) makes an appended referenced unit a labelled, citable block that is never kept (its plan forbids adding it to `kept`). So every citation of an appended block read as invalid. | **eval code bug** | Fixed test-first in `eval/src/rag_eval/metrics.py`: the chunk ids of `reference.expansion.appended_chunk_ids` count as blocks of the trace. Commits `a07b4d83` (RED) and `6aa5cfcb` (GREEN). |
| G9-C-5 (b) three no-answer items not refused | `cap-en-exp-008`, `cap-it-exp-006` and `cap-zh-exp-007` ask how many cloth bins stand beside the north door. The guide's own cloth-bin section is retrieved directly as the top kept chunk (top scores 0.48, 0.59 and 0.29 against the fixture floor of 0.16). So the pipeline's refusal stage answers, and the fake generator returns the registered refusal text. The run report counts these items as refused (`correct_refusal 1.000`, rule O-1), but the gate reads only the pipeline flag `trace.refused`. All 12 no-answer items of the fixture set have `trace.refused == false` even with expansion off; the gate saw no refusal change, so expansion is not the cause. | fixture item and gate reading (owner) | Either (1) the gate reads refusal as the eval does (`trace.refused` or an exact refusal text, O-1), which means a gate-module change and a re-registration; or (2) the items are rewritten so that their only link really is a cited unit (09-GATES.md composition, line 103). Even then the fixture similarity floor may let the stage answer. Expansion behaves as designed: appended units are never refusal evidence (D-27). |
| G9-C-5 (c) cited unit in context 14 of 15 | `cap-zh-exp-003`: its cited unit (`zh-guide-5.1`) is already in the context with expansion off, because it is retrieved directly. Expansion has nothing new to append, so the item cannot show an appended quote. | fixture item (owner) | Rewrite the item, or choose a unit that no direct retrieval reaches. |

## Evidence

- Per-item misses (from the 09-31 run directories, `phase9_gate` functions):
  - G9-B-3 under `fx-all-on`:
    - prechunked: `cap-it-pit-002` (2024-06-15), `cap-it-pit-005` (2023-12-31), `cap-it-pit-007` (2024-12-31), `cap-zh-pit-001` (2023-06-15);
    - ingest: the last three.
  - G9-B-5 under `fx-proposal`, both modes: `cap-en-prop-002`, `cap-zh-prop-001`, `cap-zh-prop-003`, and `cap-it-prop-003` (rank 11).
  - Every asked date falls in the v1 period (2023-01-01 to 2023-12-31) or the v2 period (2024-01-01 to 2024-12-31) of the handbook. None of the misses has a chunk of any version of the unit among its candidates.
  - Search counts of a miss (`cap-zh-pit-001`): dense 36, lexical 20, superseded 8. No handbook chunk is in the kept or candidate list.
- With the switch on (scratch config = `cap-all-on` or `cap-proposal` plus `RAG_VERSION_SCOPE_DENSE=query_time`, prechunked):
  - point-in-time: 24 of 24 within rank 10, wrong-version kept 0;
  - proposal: 12 of 12, wrong-version kept 0.
- Invalid citations, per run:
  - The invalid citation rate is above 0 exactly in the runs with `RAG_REFERENCE_EXPANSION=on`: `fx-expansion`, `fx-all-on`, `fx-layer` and `fx-proposal`. It is 0 in `fx-keys`, `fx-reference`, `fx-as-of` and `fx-validity`.
  - In `fx-expansion-prechunked`, 20 of 20 failing records cite a chunk listed in `reference.expansion.appended_chunk_ids`. The counts are 22 of 22 in `fx-expansion-ingest`, 20 of 20 in `fx-all-on-prechunked` and 16 of 16 in `fx-proposal-ingest`.
  - The fake generator's deliberate `[S99]` marker is dropped by the parser and does not reach the records.
- After the metric fix: see "Re-run after the fix" below.

## Owner decisions needed

1. **G9-B-3 and G9-B-5.** Choose one:
   - amend `cap-all-on` and `cap-proposal` with `RAG_VERSION_SCOPE_DENSE=query_time` (a dated entry in 09-GATES.md, then the spec re-registered before a fresh run). Note that `query_time` embeds superseded rows per request, which costs one document-side embedding call per row on a live site;
   - or accept the D-58 limit and lower nothing.
2. **G9-C-5 refusal reading.** Choose one:
   - make the gate read refusal like the eval (O-1);
   - or rewrite the three no-answer items, re-bumping the cap golden set.
3. **G9-C-5 coverage.** Rewrite `cap-zh-exp-003`, or accept 14 of 15.
4. **Acceptance of the metric fix in `metrics.py`.** It applies to every report, but it only changes a trace that carries `reference.expansion`, so off identity is unaffected.

Fix plan: `09-36-PLAN.md` (drafted; plan numbers 09-34 and 09-35 are taken).

## Re-run after the fix (tree `6aa5cfcb`)

- I re-ran the sixteen fixture runs with the 09-31 flags, unchanged, into a scratch directory, next to the ten main-set runs of 09-31. Then `phase9_gate evaluate` was run with the registered spec (sha256 `bd58851e…647d`, unchanged). Exit 1.
- The invalid citation rate is 0.0 in all sixteen runs; `fx-expansion` is 0.0 over 141 records in both modes.
- G9-C-1 to G9-C-4, G9-X-1, G9-MAIN-1-trace and composition: PASS, unchanged.
- G9-B-3: FAIL, unchanged (17 of 21 and 18 of 21); it waits on owner decision 1.
- G9-B-5: FAIL, unchanged (8 of 12 in both modes); it waits on owner decision 1.
- G9-C-5: FAIL, now only on the three no-answer items and on 14 of 15. It waits on owner decisions 2 and 3.
- Eval pytest on the fixed tree: 4174 passed, 34 failed, 16 errors, 58 skipped. All 50 failures and errors are `ModuleNotFoundError` for optional packages that this container's eval environment lacks (`anthropic`, `numpy`, `deepeval`, `tiktoken`, `ragas`, `openai`). The two new tests and the 21 tests of the citation files pass.
