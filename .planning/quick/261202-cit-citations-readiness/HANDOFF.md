# HANDOFF — citations readiness (ops/citations-readiness)
- Done: code path review, local citation tests (233 pass), Vercel env/commit for rag-med, myrag, rag-leg, medical DB read-only checks. Findings in READINESS.md.
- In flight: none.
- Production DB aggregate: done 2026-12-03 (owner approved).
- Next step: S2 done (S2-RESULTS.md): R2, R3, R6 pass; R1 and R4 fail as written (R1 = pre-existing reorder noise on refused items; R4 = generation time). Owner decides S3 with a chat-path check after go-live.
- Open decisions: whether to redeploy rag-med to current main before citations go-live (recommended).
