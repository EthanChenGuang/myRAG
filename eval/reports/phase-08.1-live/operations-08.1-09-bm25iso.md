# Phase 8.1 plan 08.1-09: operations log of label BM25ISO (gates paragraph 67)

One line per call. Ids, names and counts only; no value of a secret.

target ref8: e9539992

- 2026-12-14 owner word in this session: 「批准 08.1-09 V1b 隔离测试（REF-B 只加 BM25），标签 BM25ISO，上限 $1.00，按 2026-12-06 常设授权执行」; `BM25ISO cap approved: $1.00 (2026-12-14)` written in the decisions record
- 2026-12-14 transition check (arm procedure step a): registration ok at gates paragraph 67; labels REBASE and QUERY closed (locks released, preview restored); no operations log on any origin branch ends with an open `deployment lock: taken`
deployment lock: taken
- 2026-12-14 vercel rag-med, GET env list (step 1 of BM25ISO, run values-read, no decrypt): 57 general entries equal to the QUERY step-1 read, 30 entries scoped to owner-test/08.1-09-rebase; kept privately
- 2026-12-14 vercel rag-med, PATCH protection-bypass: automation bypass generated (note 08.1-09 BM25ISO; value private); to be revoked after the run
- 2026-12-14 vercel rag-med, PATCH 5 branch-scoped entries (owner-test/08.1-09-rebase) to state V1b (configs/v1b-bm25-refb.json: RAG_CITATIONS false, RAG_RERANKER voyage, RAG_SUPPORTED_LANGUAGES en,zh,it, RAG_PRIMARY_LANGUAGE en, RAG_QUERY_TRANSLATE true as REF-B's default); RAG_LEXICAL_SCORING bm25, RAG_LEXICAL_BM25_B 0.75 and _K1 1.2 already set; every other union key at the file's value or its default
- 2026-12-14 vercel rag-med, POST redeploy of dpl_Ef1pSE5G -> dpl_3u3mF9Ft9r4KXxXc9K9PVfdv6zpR (preview, f694c327, state V1b)
- 2026-12-14 runner V1b probe (1 item, dpl_3u3mF9Ft): search detail lexical_scoring_bm25; rerank served by Voyage; languages en,zh,it / en as REF-B; injection check mode drop, 0 detectors unavailable; about $0.002
- 2026-12-14 cap check before V1b: BM25ISO spend so far about $0.002 + $0.82 (upper bound) <= $1.00
- 2026-12-14 runner V1b (476 items, dpl_3u3mF9Ft): valid; lexical_scoring_bm25 on every request, rerank Voyage rerank-3 on every item, injection mode drop, 0 detectors unavailable; local: rag_eval.paired against ref-b.json and ref-a.json (private)
- 2026-12-14 vercel rag-med, PATCH 5 branch-scoped entries back to the general Preview values (RAG_CITATIONS true, RAG_RERANKER none, RAG_SUPPORTED_LANGUAGES it,en, RAG_PRIMARY_LANGUAGE it, RAG_QUERY_TRANSLATE false); redeploy of dpl_3u3mF9Ft -> dpl_A1agrs9SZvNDJjV8zx3cV1C7F6eN (restore state)
- 2026-12-14 runner restore probe (1 item, dpl_A1agrs9S): served values equal to the step-1 read; vercel rag-med PATCH protection-bypass: the BM25ISO bypass revoked (none left); GET env list (no decrypt): 57 general entries equal to the step-1 read, none edited during the label; step 2 (usage-read) computed from the traces: USD 0.8088
deployment lock: released
