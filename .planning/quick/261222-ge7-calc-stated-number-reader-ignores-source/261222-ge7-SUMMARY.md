---
quick_id: 261222-ge7
status: complete
---

# Summary

- Fix: `27d4eee9d6200742a6959c3916a6d4733a917d00`. New `src/lib/rag/calc/source-lines.ts`; the names of the turn's documents reach the reader from chat, embed and eval.
- Not reproduced: `(S1)` read as 1. The scanner already skips it; pinned by tests.
- Checks: calc tests 1085 passed, tsc clean, language-literal, boundary and zod checks ok; CI calc gates: four pass, the negative control exits 10 as required.
- Pre-registration: `eval/decisions/05.2.1-calc-live-remeasure-prereg.md`.
- Live reading (one run per arm, owner approved): numeric correctness 0.867 without the tool, 0.489 with it; runs d0f07778 and bf91f366, $0.14. Record: `eval/decisions/05.2.1-calc-live-remeasure.json`.
- D-78: not recommended. No item is right only with the tool.
- No remaining miss comes from a source line or a marker.
- New defect, not fixed: with a tool call and no markers the anchor rule reads a number at the start of the answer (8 tool-on items; all 3 corrected notices sit under right answers). `RAG_CALC_CHECK` stays off everywhere.
