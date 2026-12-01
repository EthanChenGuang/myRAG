---
status: resolved
trigger: "06.1 review (review/06.1 @ e251f0a1), second pass: M9; the rest of M2 (bundle lock, max_retries=0 with charged retries, estimate charged on a failed call); the rest of M10 (staging directories); other mediums in the same files"
created: 2026-12-01
updated: 2026-12-01
---

## Current Focus

hypothesis: resolved
next_action: none

## Symptoms

- expected: duplicate content never sits in two splits; a test chunk never gets train queries from the cache; two runs never spend on one bundle; every billed attempt counts against --budget-usd; a revoke prune removes text from interrupted staging directories.
- actual: split per document only (copies across documents or tenants could straddle train and test; a forced-test document's copy took the hash split); the generate cache key had no split; no lock; the SDK retried twice unseen and a failed call charged nothing; prune ignored `.partial-*` and `.<out>.<pid>.staging` directories and directories without a manifest.
- reproduction: see 06.1-REVIEW.md M2, M9, M10 repros.

## Evidence

- `split.py` assigned splits per (tenant, document); `export.py` streamed chunks straight to the bundle with that split.
- `generate.py` `cache_key(content_hash|prompt_version|model)`.
- `llm.py` built `anthropic.Anthropic(api_key=...)` (SDK default `max_retries=2`); `LLMCallFailed` carried no billing signal; callers charged nothing on it.
- `prune.py` skipped every directory without `manifest.json` silently.

## Resolution

root_cause: splits and caches were keyed per document rather than per content; spend and concurrency had no guard outside the in-memory meter; prune only knew finished bundles.
fix: see 06-1-review-medium-fixes-SUMMARY.md.
verification: failing tests first in eval/tests/test_finetune_review_medium.py (23), test_finetune_mined.py (1), test_finetune_miner.py (1); all pass after the fixes.
files_changed: eval/src/rag_eval/finetune/{split,export,mined,generate,filters,llm,budget,miner,prune}.py
