# Phase 8.1 plan 08.1-07: operations log

One line per call. Ids, names and counts only; no value of a secret.

target ref8: e9539992

- 2026-12-05 transition check (arm procedure step a): main 496b390e; preconditions of task 1 read from the four records (eval route ready; manifest in force v2; TRACER cap approved $3.00; reference (b) confirmed, `check_record.sh refb` ok); E1 and E3 evaluation use allowed. No other plan of the phase holds the deployment lock in these records. The R0-6 deployment lock is not taken (orchestrator instruction; no deployment change in this session).
- 2026-12-05 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query/read-only: pg_indexes for `idx_document_chunks_live_profile` and `idx_document_chunks_tenant_current_id` (both present; pre-1033 definitions)
- 2026-12-05 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query/read-only: md5 of `hybrid_search_chunks` and `rag_bm25_search_chunks` bodies and the presence of the live-profile test (present in both: migration 1026 live)
- 2026-12-05 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query/read-only: `document_chunks` reloptions (none: migration 1033 not applied; no bearing on this plan, which writes nothing)
- 2026-12-05 vercel rag-med, GET /v2/teams (team id)
- 2026-12-05 vercel rag-med, GET /v10/projects/rag-med/env (step 1, run values-read: 44 entries, 36 with a production target; values kept privately for non-secret registered switches only)
- 2026-12-05 vercel rag-med, GET /v6/deployments target=production state=READY limit=1 (commit 036062be, branch medical-site-release)
- 2026-12-06 re-cut (gates paragraph 53, A1): branch `exec/08.1-07-r2` at f694c327 (holds paragraph 53; last change of the gates file and `configs/`); `check_record.sh registration` ok there. Current main f9bfe522 fails it (11 product files changed after f694c327 by trains 87 to 91), so it is not the base. The R0-6 deployment lock is not taken (no deployment change in this session).
- 2026-12-06 vercel rag-med, GET /v2/teams (team id)
- 2026-12-06 vercel rag-med, GET /v10/projects/rag-med/env (names and targets only, no value: 46 entries, 38 names with a preview target, 37 with a production target; `VOYAGE_API_KEY` present on preview and production; `RAG_EVAL_SECRET` present on both)
- 2026-12-06 vercel rag-med, GET /v9/projects/rag-med (build settings: ignore command from `vercel.json`)
- 2026-12-06 vercel rag-med, GET /v6/deployments limit=5 (production READY commit 036062be, branch medical-site-release)
- 2026-12-06 owner start: the owner typed 「开始 08.1-07 TRACER（预览部署，上限 $6.00）」 in this executing session; `TRACER cap approved: $6.00 (2026-12-06)` appended to the decisions record, `TRACER owner start: 2026-12-06` written in the record.
- 2026-12-06 transition check (arm procedure step a): branch exec/08.1-07-r2 on f694c327, registration ok; preconditions of task 1 as on 2026-12-05; no operations log on any origin branch ends with an open `deployment lock: taken`.
deployment lock: taken
- 2026-12-06 vercel rag-med, GET /v10/projects/rag-med/env (step 1, run values-read, step c: preview 38 names, production 37 names; values of plain registered switches only, kept privately under eval/out/phase-08.1/values-read-r2/; `RAG_CITATIONS` on production is not a plain value and was not read)
- 2026-12-06 vercel rag-med, GET /v6/deployments limit=8 (no preview deployment of f694c327 yet; production READY dpl_3nbRee3dd79uVo9pDQcoDYAjqaLS commit 036062be)
- 2026-12-06 vercel rag-med, GET /v13/deployments/dpl_oJQpUgiCksVaotvy1sdiWXHpTzWq (preview built by the orchestrator: target preview, ref owner-test/08.1-07-r2, commit f694c327, state BUILDING at read)
- 2026-12-06 owner decision in this session: the owner asked the session to run the tracer itself (also future tests of this kind), and approved (a) one read-only download of golden v1 with the service-role key and (b) a Vercel protection-bypass secret on rag-med, removed after the runs; then "换新的" for the preview eval secret.
- 2026-12-06T13:06:00Z supabase fsgaeysipkukqoocgzbx storage GET eval-artifacts/medical/phase-08.1/golden/golden-v1.jsonl (service role, read-only; 200; sha256 a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f, 476 lines; git-ignored)
- 2026-12-06 vercel rag-med, PATCH /v1/projects/rag-med/protection-bypass (automation bypass created; value private; to be removed after the runs)
- 2026-12-06 vercel rag-med, POST /v2/deployments/dpl_oJQpUgiCksVaotvy1sdiWXHpTzWq/aliases (alias ragmed-tracer-0807.vercel.app on the preview)
- 2026-12-06 vercel rag-med, PATCH env RAG_EVAL_SECRET (Preview entry only; rotated to a new value held privately by the session; production entry untouched)
- 2026-12-06 vercel rag-med, GET env (eight registered keys share one entry for Preview and Production: RAG_PIPELINE, RAG_SUPPORTED_LANGUAGES, RAG_PRIMARY_LANGUAGE, RAG_QUERY_TRANSLATE, RAG_LEXICAL_TRANSLATION, RAG_DOC_TRANSLATION, RAG_EMBEDDING_PROFILES, RAG_INGEST_PIPELINE); no value changed, stopped for the owner
- 2026-12-06 owner word "同意拆分": eight shared Preview+Production entries split into a production-only entry (value unchanged) and a preview copy; production values re-read and equal the step-1 read. To be merged back after the restore.
- 2026-12-06 vercel rag-med, preview env set to REF-A (configs/m0-default.json; 25 changes over the registered key union; check equal)
- 2026-12-06 vercel rag-med, POST /v13/deployments redeploy of dpl_oJQpUgiCksVaotvy1sdiWXHpTzWq -> dpl_2zCwXT1iHinLKBfwreJcf8UUvhp7 (preview, READY, f694c327); alias ragmed-tracer-0807.vercel.app moved to it
- 2026-12-06 owner word: every read-only download under eval-artifacts/medical/phase-08.1/ needed for this test is allowed.
- 2026-12-06T17:54:57Z supabase storage GET eval-artifacts/medical/phase-08.1/golden/golden-v1.goldenitem.jsonl (service role, read-only; 200; sha256 a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0, 476 lines; git-ignored)
- 2026-12-06 REF-A probe, 1 item: eval route answered (bypass and eval secret accepted) with 500 retrieval failed; runtime log: stage embed failed, provider status 401 (embeddings go through OpenRouter with the preview's OPENROUTER_API_KEY). Stopped; no run started; spend about USD 0.00.
- 2026-12-06 owner word "好了": the owner replaced the preview's OPENROUTER_API_KEY (Preview entry only); vercel redeploy -> dpl_FMvNCSx3ijQC5v5wJt8FbsjJ3dKA (preview, f694c327); REF-A probe ok
- 2026-12-06 runner REF-A.1 to REF-A.3 (476 items each, preview, organisation scope; harness with the automation bypass header and the preview eval secret)
- 2026-12-06 vercel rag-med, preview env set to REF-B (configs/ref-b-general-production.json; check equal); redeploy -> dpl_3YsxBn2Fm4Uw8AN4AuWpG2mSXncy; REF-B probe ok (rerank served, injection check ran)
- 2026-12-06 runner REF-B.1 to REF-B.3 (476 items each)
- 2026-12-06 vercel rag-med, preview env set to V0 (configs/v0-it-base.json; check equal); redeploy -> dpl_4icVn2U3gWVtTGhxDy7Y7ULvpCNh; V0 probe ok; runner V0 (476 items)
- 2026-12-06 vercel rag-med, preview env set to DEP (configs/dep-site-recorded.json; check equal); redeploy -> dpl_GociChVSA8wtHUtMz5QTKg1h9BRs; DEP probe ok (rerank disabled); runner DEP (476 items)
- 2026-12-06 vercel rag-med, preview env restored to the step-1 read (check equal); redeploy -> dpl_AB3GkKdkmd7Bf6EHW8VFsKRhDXqx; restore probe: every registered value equal to the step-1 read
- 2026-12-06 vercel rag-med, eight split entries merged back to one Preview+Production entry each (values equal); preview and production values and names re-read: equal to the step-1 read (step 2 of the label, production part)
- 2026-12-06 vercel rag-med, PATCH /v1/projects/rag-med/protection-bypass (automation bypass revoked; 0 left); DELETE alias ragmed-tracer-0807.vercel.app (already gone with the last redeploy: not_found)
- 2026-12-06 local: baselines ref-a (without --allow-spread) and ref-b (refused for an mrr spread of 0.00018, rebuilt with --allow-spread); paired v0 and dep against both, ref-b.1 against ref-a
- Left in place on purpose: the Preview `RAG_EVAL_SECRET` holds the session's rotated value (owner word "换新的"); the Preview `OPENROUTER_API_KEY` holds the key the owner entered.
deployment lock: released
