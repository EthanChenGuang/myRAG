---
quick_id: 261204-mfc
slug: med-feature-compare
branch: exec/quick-med-feature-compare
base: 989a134ecba2b681591fd2dba48135da09b6eec8
---
# Quick 261204-mfc: medical site, recommended RAG features on a preview vs production

Owner approval relayed by the orchestrator (session_01Jf64a4whAqBZZohmEdvkMm, 2026-12-04): try the recommended features on the medical
site on a preview only and compare with production. No production behaviour change from this task.

## Steps
1. Read-only check that the medical database is ready for lexical search under v2.
2. Item set: golden v1 dev split only (frozen test split never used). Estimate cost; run only if under USD 3.
3. Baseline = production (RAG_PIPELINE=v2, dense only). Candidate = preview with RAG_LEXICAL_SEARCH=true, RAG_CONTEXT_TAGGING=true,
   RAG_INJECTION_CHECK=drop. Report doc hit / R@10 / MRR, refusal correctness, injection false positives, latency p50/p95 per stage,
   paired differences, errors.
4. Commit counts and aggregates only (no question, answer or corpus text).
