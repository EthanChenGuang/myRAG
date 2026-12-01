---
quick_id: 261128-w5v
status: complete
branch: quick/general-test-corpus-research
base: main bf3eae95
commits:
  - 01dc1466 docs(quick-261128-w5v): general-site test corpus research
date: 2026-11-28
---

# Quick 261128-w5v: general-site test corpus research

Deliverable: `.planning/research/general-test-corpus/RESEARCH.md`. Research only.

## Findings

- No public benchmark covers en, zh and it with real documents, gold evidence and no-answer items. The pack is composed, and about 60% of the questions are ours to write.
- Usable documents with official en, zh and it editions: Creative Commons legal code (CC0), W3C WCAG 2.0 and 2.1, US Social Security publications (public domain), the Italian Constitution (Chinese edition's licence unread). Also EUR-Lex (en, it), UN symbol documents (en, zh, real scans), ISTAT, WIPO, Wikipedia.
- Usable question sets: MKQA, Belebele, MLQA, MIRACL and NoMIRACL, MuSiQue, FRAMES, TimeQA, T²-RAGBench; DUDE after a per-document check.
- Excluded: DocVQA, InfographicVQA, CRAG, MultiHop-RAG, FinanceBench, MMLongBench-Doc, RGB and others (non-commercial, research-only or uncleared document rights).
- Recommended pack: about 130 documents and 420 questions (en 150, zh 135, it 135; 20% no-answer).
- Placement: `myrag-staging` configured like PROD for measured runs, plus a 10 to 15 document smoke pack in a dedicated test organisation on PROD on the owner's go. Not EVAL.
- PROD is recorded as multi-tenant; the live Vercel value is not in the repo and must be confirmed before any PROD load.
- The freeze rule is Phase 1 D-14 and Phase 5.1.1 D-21; Phase 4.2 D-37 is the pre-registration rule. Reviewed items over public documents count as `human` and can fill a `real` gate population.

## Owner decisions

Six, listed in RESEARCH.md section 7: placement, whether the public set may be the `real` population, conditional sources, size, zh and it reviewers, the PROD smoke pack.

## Not done

Nothing was downloaded, ingested or run. Unverified points are in RESEARCH.md section 8.

## Not changed (D-37)

Code, config, golden sets, gates, thresholds, run configs.
