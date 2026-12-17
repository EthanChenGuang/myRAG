# Lexical scale gate: amendment 1 (LS-1 E reference, LS-2 solo cells)

Plan 04-59, 2026-12-17. Amends [LEXICAL-SCALE-GATE-PLAN.md](LEXICAL-SCALE-GATE-PLAN.md) (section 3, gates) for reruns only.

## Scope

- This amendment applies to a run of the lexical scale gate that is registered after the commit that adds this file. It supersedes the
  LS-1 and LS-2 wording of the plan for those runs; every other gate (LS-3 to LS-7), the cells, the parameters and the measurement stay as
  registered.
- It changes no past verdict. The run recorded in [LEXICAL-SCALE-GATE-SUMMARY.md](LEXICAL-SCALE-GATE-SUMMARY.md) stays
  `lexical scale gate: FAIL (LS-1,LS-2,LS-3,LS-4,LS-5,LS-6,LS-7)`, read under the wording it was registered with.
- The registered files are not edited: `LEXICAL-SCALE-GATE-PLAN.md` and `scripts/rag/bench/lexical-scale-gate-cells.json` keep their text.
  A rerun names this amendment in its registration commit.

## LS-1, the E-cell reference

Registered: the rows, ranks and scores of B, C, D and E cells (queries with Σ hits at most H) equal those of the S cell of the same scale
restricted to the same passing rows.

Finding (summary, LS-1): B, C and D were identical; the 4 differences were all E3 on the BM25 leg. The 1035 candidate cap (500 ranked
matches) picks its candidates from the unrestricted population, so the S list filtered to the access-passing rows is not the restricted
caller's top 75. The reference was wrong for E, not the search.

Amended LS-1, for E cells: the reference is the restricted caller's own unbounded (B0) result on the E database, same query, same
access-group arguments, same `work_mem`. The bounded (B1) result must equal it in rows, ranks and scores (0 differences) for every query whose
Σ hits is at most H. B, C and D cells keep the S reference as registered.

## LS-2, solo cells

Registered: in every I1 cell the gather statement reads 1045 (`idx_document_chunks_lexical_tenant_profile`) and not 0401, at every scale.

Finding (summary, LS-2 and "What this says" 2): B3, B10, C3 and C5 read 1045 in every plan with a 0401 `idx_scan` delta of 0. S, D and E
cells (one tenant and one chunking profile hold all rows with lexical text) keep 0401: 1045 narrows nothing there, so this is the
planner's correct choice.

Amended LS-2: it applies only to I1 cells with more than one tenant or more than one chunking profile holding lexical text (T > 1 or P > 1:
the B and C cells). There the gather statement must read 1045 (counter delta above 0) and not 0401, planner left alone, at every scale.
Solo cells (T1 P1: S, D, E) must use 0401; a solo cell reading 1045 is recorded as a finding, not a failure. The rule matches the
read-only advice of migration 1062 (`npm run rag:lexstats -- index`: `build_1045` exactly when tenants or profiles read `2+`).

## Registered fallback use (recorded)

C10 did not fit the bench machine's disk (14.2 KB a row measured on S1; about 75 GB predicted, 90 GB with the margin, against 59 GB free).
By the registered fallback it ran at 5x as C5, with a solo reference S5 added, both registered before any gated run; LS-5 at 5x used the
400 ms budget. A rerun that again cannot fit C10 uses the same fallback and names it in its registration.

## Not changed

LS-3 (isolation), LS-4 (dropped rows), LS-5 (budget), LS-6 and LS-7 (term order), the cells and their parameters, the companions and the
section 4 options. No database, setting or index is touched by this amendment.
