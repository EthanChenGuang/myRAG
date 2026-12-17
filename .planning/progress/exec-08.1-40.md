# Progress: exec/08.1-40 (plan 08.1-40, label BM25LAT)

Base sha: 81e49f7b (hand-off). Orchestrator: session_01Jf64a4whAqBZZohmEdvkMm (send_message).

## Done
- Task 1 (registration) and task 2 (owner-desk read, `BM25LAT chosen: A`): see 40-bm25-latency.md.
- Task 3 started: owner start + cap $1.00 (2026-12-14), LIVE-40 free reads, `deployment lock: taken` at 85093bf8.

## In progress (2026-12-16, new account)
- Download the 4 private objects (eval-artifacts, medical/phase-08.1/...) to eval/golden/private/medical/ (not committed), check hashes.
- Test the preview x-rag-eval-secret credential; then the BM25ISO arm procedure (bypass, PATCH 5 entries to V1b, redeploy, probe, run 476, restore, revoke).

## State 2026-12-16 ~21:35Z
- Downloads done (hashes ok, git-ignored). Org uuid looked up (read only).
- Bypass generated (note 08.1-40 BM25LAT, value in session scratch only); 5 branch entries set to V1c; redeploy dpl_4P1pE4wLdpRzRVfTrPmeGJLZM3S3 (QUEUED at Vercel).
- BLOCKED: x-rag-eval-secret for the long preview host cannot be saved in the form. Rotating the secret myself was blocked by the auto-mode classifier. Asked the orchestrator for the owner's secret on the short alias ragmed-bm25lat.vercel.app (to assign).
- If abandoned: restore the 5 entries (RAG_CITATIONS true, RAG_RERANKER none, RAG_SUPPORTED_LANGUAGES it,en, RAG_PRIMARY_LANGUAGE it, RAG_QUERY_TRANSLATE false), redeploy, revoke bypass, release lock.

## Next step
- See handoffs/08.1-40-owner-desk.md "Next step" list.

## Spend
- BM25LAT: $0.00 of $1.00 (estimate $0.82).

## 2026-12-16 ~22:40Z: done
- Run valid (476, run b1a83c79), BM25LAT eligible: yes; restore done, bypass revoked, lock released, spend $0.81.
- Open: owner off-switch exercise; owner deletes/re-sets the preview RAG_EVAL_SECRET entry 0XLJviujBjPjzBKH. SUMMARY written.
