# Operations log, plan 08.1-11

target ref8: e9539992
Target: the medical site's database (Supabase `fsgaeysipkukqoocgzbx`) and Vercel project `rag-med`. Never `ppvywaxrycaxrtrrditl`, never the legal or finance project.

| # | time (UTC) | label/step | call | target | result |
|---|------------|------------|------|--------|--------|
| 1 | 2026-12-20T14:05Z | STRUCT 1 | Management API SQL read_only: count of the eval tenant's current ready documents | the medical site's database | 1015 |
| 2 | 2026-12-20T14:05Z | none (preparation) | Management API SQL read_only: chunking profiles, runtime settings, chunk count | the medical site's database | site-ctl-a, site-rules-a, site-rules-header-a absent; active profile of `general`: legacy; no runtime setting (dense profile scope off); 34436 current chunks |
| 3 | 2026-12-20T14:08Z | STRUCT task 1 part A (owner start 2026-12-20, words "start 08.1-11 task 1 part A" typed in this session) | CLI `rag:chunking create site-ctl-a / site-rules-a / site-rules-header-a --doc-type general --preset custom --child-tokens 448 --parent-mode none` | the medical site's database | exit 0 ×3; status building; not activated |
| 4 | 2026-12-20T14:09Z–14:31Z | STRUCT task 1 part A | CLI `rag:rechunk --profile site-ctl-a --dry-run` (sequential loop) | the medical site's database | stopped by the session after 22 min (the loop would have passed the 30-minute background limit); no report; nothing written |
| 5 | 2026-12-20T14:32Z–14:45Z | STRUCT task 1 part A | CLI `rag:rechunk --dry-run` ×3 in parallel (site-ctl-a, site-rules-a, site-rules-header-a), each with its ix-*.json values in the command environment | the medical site's database and storage | site-ctl-a exit 1 `object_store_unavailable` at 14:45Z (one read of a stored parse output failed; the dry run has no retry and no resume); stop rule: the two others stopped by the session at 14:5xZ; no report; nothing written |
| 6 | 2026-12-20T14:50Z–15:12Z | STRUCT task 1 part A (rerun one at a time; owner word "Rerun dry runs") | CLI `rag:rechunk --profile site-ctl-a --dry-run` (ix-ctl values) | the medical site's database and storage | exit 0 first attempt; 1015 of 1015; 156557 children; $2.66 |
| 7 | 2026-12-20T15:12Z–15:36Z | STRUCT task 1 part A | CLI `rag:rechunk --profile site-rules-a --dry-run` (ix-rules values) | same | exit 0 first attempt; 1015 of 1015; 38856 children; $0.309485 |
| 8 | 2026-12-20T15:36Z–15:57Z | STRUCT task 1 part A | CLI `rag:rechunk --profile site-rules-header-a --dry-run` (ix-rules-header values) | same | exit 0 first attempt; 1015 of 1015; 38856 children; $0.325198 |
| 9 | 2026-12-20T16:06Z–17:54Z | STRUCT task 1 part B (owner sentence "STRUCT 执行 task 1 part B") | CLI `rag:rechunk --profile site-rules-a --batch-size 20` (ix-rules values), run 0a77f9d2-5a42-4451-8466-e96453588863 | the medical site's database and storage; OpenRouter embeddings | exit 0; completed; 1015 documents, 38856 children, 0 gaps; 15474228 tokens, $0.31; profile left `building` (not activated) |
| 10 | 2026-12-20T17:55Z– | STRUCT task 1 part B | CLI `rag:rechunk --profile site-rules-header-a --batch-size 20` (ix-rules-header values) | same | running |
| 11 | 2026-12-20T18:0xZ– | STRUCT task 1 part B (concurrent with row 10; technical decision: no registered order, rechunk runs are per profile and share no state, cost unchanged) | CLI `rag:rechunk --profile site-ctl-a --batch-size 20` (ix-ctl values) | the medical site's database and storage; OpenRouter embeddings | running; stop rule: the first error or timeout in either log stops this job |
