# S2 results — medical citation eval (2026-12-03, pre-registration S2-PREREG.md @ c2b078e9)
Route: rag-med eval route, deployed ed1a6d7d (redeployed by the owner after the RAG_EVAL_SECRET rotation), strict, org:83d6f698-…; question set sha256 845f113f95e8 (30 answerable, 10 out of scope). Raw records: session scratchpad only (A-off, A-on, B-on jsonl); nothing with answer text is committed.

| Rule | Result | Detail |
|---|---|---|
| R1 retrieval identical off vs on | FAIL as written; attributed to noise | 36/40 identical. 4 differ (a00, a20, o00, o07): same candidate set, order changed; all 4 are refused items (below_similarity_floor). Control: retrieval-only repeats with citations OFF on both sides also reorder a00, a20, o07 between two runs; answered controls (a05, a11) stay identical. Pre-existing run-to-run nondeterminism on low-similarity queries, not caused by citations. |
| R2 invalid_citations = 0 | PASS | 0 invalid markers across 40 (mini) + 15 (Sonnet) on-runs. |
| R3 refusals unchanged, refused answers uncited | PASS | 13 refused off = same 13 refused on; no refused answer carries a citation. |
| R4 latency | FAIL as written (generation side); retrieval unchanged | Route p50 4161 → 4590 ms, p95 10076 → 14915 ms (+48%; 40 items, outliers 15–17 s on long answers). Retrieval-stage sum p95 off 9226 / on 8598 ms, i.e. unchanged. The 2000 ms pre-generation budget is missed with citations off as well (search ~3 s); pre-existing, report-only. |
| R6 citations present (answerable, not refused) | PASS | gpt-4o-mini 27/27; claude-sonnet-4.5 13/13. |
| Spend | USD ≈0.115 | OpenRouter account difference 139.0072 → 139.1226 (the account is shared, so this is an upper bound); cap 0.60. |

Reading:
- The model and the parser cite correctly in Italian on medical text, including Sonnet 4.5. So the production 0/9 (S1) is not a model problem; it lies in the chat path or in what those 9 turns were. The eval route does not exercise the web chat route, which is what the medical site would use.
- R4's +48% route p95 is generation time (the answer is longer with markers, n=40, noisy); the pre-registered threshold was too tight for an n=40 wall-clock measure. Owner decision whether to accept.
Next: S3 go-live with an immediate chat-path check (3 questions in rag-med chat + read-only count of rag_answer_records with citations > 0); roll back if 0.
