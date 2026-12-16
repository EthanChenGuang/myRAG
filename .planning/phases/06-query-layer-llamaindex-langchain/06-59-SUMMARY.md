# 06-59 summary: rewrite A/B on the medical Preview

06-59 registration: commit=470d026b2d1a1689a762ce2c4315206e6e24be11
06-59 spend: $1.80
06-59 proposal: owner_decides
06-59 owner reading: keep_2000

## Result

| Arm | Recall@10 | answer correctness vs K | pre-generation p95 | decompose completed |
| --- | --- | --- | --- | --- |
| OFF (layer off) | 0.625 | n/a | 2655 ms | n/a |
| K (keep_2000) | 0.625 | reference | 2011 ms | 3 of 7 |
| O (one_step) | 0.625 | -0.010 (95% -0.024 to +0.003) | 2525 ms | 10 of 10 |
| M (gpt-oss-120b) | 0.625 | not judged | 2099 ms | 2 of 7 |

By the registered rule (amendments 2 to 4): no quality gain shown, nothing shown worse, latency within 3200 ms, so the outcome is `owner_decides`: keep one_step or revert to keep_2000. The tool never selects a revert.

Not exercised: condense (no golden item carries a conversation), translate and expand (never routed for these 25 questions), arm P (the Preview runs `RAG_LEXICAL_SCORING=bm25`, under which speculative retrieval does not apply). With 25 paired items only large differences can show; on this subset the router sent decompose alone, on 7 to 10 questions.

## Hand-off note (account move)

- State: Tasks 1 to 4 done; Task 5 (owner reading) open. Branch `exec/06-59`; record `eval/decisions/06-rewrite-ab.md`, numbers `eval/reports/phase-06-live/rewrite-ab.json`, call log `eval/reports/phase-06-live/operations-06-59.md`, registration with amendments 1 to 4 `eval/decisions/06-rewrite-ab-prereg.md`. Private run files (not committed) were under `eval/out/phase-06-59/` in the executing container.
- Spend: about $1.80 of the $3.50 cap (estimate; basis in the record).
- Deployment: lock released. Production unchanged. Bypass revoked. Four Preview entries scoped to branch `exec/06-59` remain (RAG_EVAL_SECRET, RAG_QUERY_LAYER, RAG_QUERY_LLM_MODEL, SITE_PREVIEW_ALLOW=0); the session's tools cannot delete an entry.
- Owner items:
  1. Reading of the outcome: `READ 06-59 <keep_2000|confirm_larger|plan_flip>` (keep one_step means no change to plan 06-55's choice).
  2. Delete the four branch entries above in the rag-med environment settings (Vercel, Settings, Environment Variables, filter branch exec/06-59).
- Findings for later plans: rag-med runs `RAG_SUPPORTED_LANGUAGES=it,en` (not monolingual) and `RAG_LEXICAL_SCORING=bm25` on Preview; golden v1's evidence lies entirely in VERDICT documents; non-release branches of rag-med build only with a branch-scoped `SITE_PREVIEW_ALLOW=1`; a `--base-url` run-config with `include_answer` needed the harness fix of 4c20969c.

## Owner reading

READ 06-59 keep_2000, relayed by the dispatcher (session_01X342shLsAZx6PYph2vA7hc, relay rule, ledger 8bfe75f0): the owner wrote "06-59 选 keep_2000" in the dispatcher session at about 2026-12-15T12:10Z. Not typed in the executing session. No file under src/, eval/config/ or config/ was changed by this plan; returning the shipped timeouts to keep_2000 (plan 06-55 recorded one_step) is a later plan.
