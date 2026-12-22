---
quick_id: 261222-ge7
status: incomplete
waiting_on: owner approval of the two calc-live runs
---

# Summary

- Fix: `27d4eee9d6200742a6959c3916a6d4733a917d00`. New `src/lib/rag/calc/source-lines.ts`; the names of the turn's documents reach the reader from chat, embed and eval.
- Not reproduced: `(S1)` read as 1. The scanner already skips it; pinned by tests.
- Checks: calc tests 1085 passed, tsc clean, language-literal, boundary and zod checks ok; CI calc gates: four pass, the negative control exits 10 as required.
- Pre-registration: `eval/decisions/05.2.1-calc-live-remeasure-prereg.md`.
- Open: the two live runs, their record and the restated D-78 recommendation. `RAG_CALC_CHECK` stays off everywhere.
