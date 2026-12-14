# Phase 8.1 plan 08.1-09: operations log

One line per call. Ids, names and counts only; no value of a secret.

target ref8: e9539992

- 2026-12-14 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query (read_only): storage.objects names and sizes in bucket `eval-artifacts` matching the golden and baseline file names (golden file present; ref-a and ref-b absent)
- 2026-12-14 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query (read_only): storage.objects names and sizes created after 2026-12-05 (no baseline file)
- 2026-12-14 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query (read_only): storage.objects names in every bucket matching the reference and baseline names
- 2026-12-14 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query (read_only): storage.objects names and sizes under eval-artifacts/medical/phase-08.1/
- 2026-12-14 supabase fsgaeysipkukqoocgzbx, GET storage/v1/object/sign (owner-made signed URL, download scope): eval-artifacts medical/phase-08.1/golden/golden-v1.goldenitem.jsonl, 379175 bytes, sha256 a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0, 476 lines; kept in the git-ignored eval/golden/private/medical/
- 2026-12-14 the lines of label REBASE (its transition check, lock, calls, restore, upload) are in operations-08.1-09-rebase.md (moved verbatim before any step of label QUERY)
- 2026-12-14 transition check (arm procedure step a) for label QUERY: registration ok at 23f3ee0f; label REBASE closed (baselines uploaded, lock released); orchestrator go for QUERY; no operations log on any origin branch ends with an open `deployment lock: taken`
deployment lock: taken
- 2026-12-14 vercel rag-med, GET env list (step 1 of QUERY, run values-read, no decrypt): 57 general entries (45 preview-applicable names) and 27 entries scoped to owner-test/08.1-09-rebase, kept privately
- 2026-12-14 vercel rag-med, PATCH protection-bypass: automation bypass generated (note 08.1-09 QUERY; value private); to be revoked after the runs
- 2026-12-14 vercel rag-med, PATCH 3 branch-scoped entries and POST 3 new ones (owner-test/08.1-09-rebase) to state V1 (configs/v1-bm25.json: RAG_CITATIONS false, RAG_RERANKER voyage, RAG_SUPPORTED_LANGUAGES it; new RAG_LEXICAL_BM25_B 0.75, RAG_LEXICAL_BM25_K1 1.2, RAG_RERANK_TIER_CHAT quality); every other union key already at the file's value or its default
- 2026-12-14 vercel rag-med, POST redeploy of dpl_6PBpdkkx -> dpl_Ab4D69psks853Ts9Qo744zvpxAEv (preview, f694c327, state V1)
- 2026-12-14 runner V1 probe (1 item, dpl_Ab4D69ps): search detail lexical_scoring_bm25; rerank served by Voyage rerank-3; injection check mode drop, 0 detectors unavailable; about $0.002
- 2026-12-14 cap check before V1: QUERY spend so far about $0.002 + $0.82 (upper bound) <= $1.00
- 2026-12-14 runner V1 (476 items, dpl_Ab4D69ps): valid; lexical_scoring_bm25 on every request, rerank Voyage rerank-3 on every item, injection mode drop, 0 detectors unavailable
- 2026-12-14 vercel rag-med, PATCH 2 branch-scoped entries to state L0 (configs/l0-it-base.json: RAG_RERANKER local_bm25; RAG_LEXICAL_SCORING not named, set to its default ts_rank_cd); RAG_LEXICAL_BM25_B, _K1 and RAG_RERANK_TIER_CHAT not named and already at their defaults; redeploy of dpl_Ab4D69ps -> dpl_Cq8KY1hSEFe4EeohEdqWkaRqrFGq
- 2026-12-14 runner L0 probe (1 item, dpl_Cq8KY1hS): rerank stage ok with RAG_RERANKER=local_bm25 (75 of 141 candidates reranked in 130 ms, no hosted call; the eval route's trace names no model, as in plan 08.1-31's S2-LOC); injection check mode drop, 0 detectors unavailable; about $0.00
- 2026-12-14 cap check before L0: QUERY spend so far about $0.825 + $0.01 <= $1.00
- 2026-12-14 runner L0 (476 items, dpl_Cq8KY1hS): valid; rerank stage ok on every item (in-app local_bm25), injection mode drop, 0 detectors unavailable
- 2026-12-14 vercel rag-med, PATCH 1 branch-scoped entry to state L1 (configs/l1-bm25.json: RAG_LEXICAL_SCORING bm25; RAG_LEXICAL_BM25_B 0.75 and _K1 1.2 already set); redeploy of dpl_Cq8KY1hS -> dpl_Fj4bRApwzFn1BebCcutDqwLAYjsg
- 2026-12-14 runner L1 probe (1 item, dpl_Fj4bRApw): search detail lexical_scoring_bm25; rerank stage ok with RAG_RERANKER=local_bm25 (75 of 133 candidates, 108 ms, no hosted call); injection check mode drop, 0 detectors unavailable; about $0.00
- 2026-12-14 cap check before L1: QUERY spend so far about $0.825 + $0.01 <= $1.00
- 2026-12-14 runner L1 (476 items, dpl_Fj4bRApw): valid; lexical_scoring_bm25 on every request, rerank stage ok on every item (in-app local_bm25), injection mode drop, 0 detectors unavailable
- 2026-12-14 local: rag_eval.paired for V1, L0 and L1 against ref-b.json and ref-a.json with configs/noise.medical.json (private outputs under eval/golden/private/medical/paired/)
- 2026-12-14 vercel rag-med, PATCH 3 branch-scoped entries back to the general Preview values (RAG_CITATIONS true, RAG_RERANKER none, RAG_SUPPORTED_LANGUAGES it,en); redeploy of dpl_Fj4bRApw -> dpl_Ef1pSE5GDU3REhFpDyZ717D2LhH3 (restore state)
- 2026-12-14 runner restore probe (1 item, dpl_Ef1pSE5G): served values equal to the QUERY step-1 read; vercel rag-med PATCH protection-bypass: the 08.1-09 QUERY bypass revoked (none left); GET env list (no decrypt): 57 general entries equal to the step-1 read, none edited during the label; step 2 (usage-read) computed from the traces: USD 0.8093
deployment lock: released
