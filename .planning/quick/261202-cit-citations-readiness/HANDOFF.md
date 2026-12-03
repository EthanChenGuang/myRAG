# HANDOFF — citations readiness (ops/citations-readiness)
- Done: code path review, local citation tests (233 pass), Vercel env/commit for rag-med, myrag, rag-leg, medical DB read-only checks. Findings in READINESS.md.
- In flight: none.
- Production DB aggregate: done 2026-12-03 (owner approved).
- Next step: S3 passed 2026-12-03 ~22:00Z (citations live on rag-med). Next: S4 24 h read-only check on or after 2026-12-04T22:00Z (READINESS §10).
- Open decisions: whether to redeploy rag-med to current main before citations go-live (recommended).
