# HANDOFF — citations readiness (ops/citations-readiness)
- Done: code path review, local citation tests (233 pass), Vercel env/commit for rag-med, myrag, rag-leg, medical DB read-only checks. Findings in READINESS.md.
- In flight: none.
- Production DB aggregate: done 2026-12-03 (owner approved).
- Next step: S1 done (prod: 9 records, 0 with citations — see READINESS §6). Next: S1b free code check of why no markers were kept; then owner decides S2 paid eval (「开始医疗站引用评估（付费）」). Owner also redeploys rag-med from main (S2 step of plan, owner action).
- Open decisions: whether to redeploy rag-med to current main before citations go-live (recommended).
