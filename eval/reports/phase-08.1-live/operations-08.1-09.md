# Phase 8.1 plan 08.1-09: operations log

One line per call. Ids, names and counts only; no value of a secret.

target ref8: e9539992

- 2026-12-14 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query (read_only): storage.objects names and sizes in bucket `eval-artifacts` matching the golden and baseline file names (golden file present; ref-a and ref-b absent)
- 2026-12-14 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query (read_only): storage.objects names and sizes created after 2026-12-05 (no baseline file)
- 2026-12-14 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query (read_only): storage.objects names in every bucket matching the reference and baseline names
- 2026-12-14 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query (read_only): storage.objects names and sizes under eval-artifacts/medical/phase-08.1/
- 2026-12-14 supabase fsgaeysipkukqoocgzbx, GET storage/v1/object/sign (owner-made signed URL, download scope): eval-artifacts medical/phase-08.1/golden/golden-v1.goldenitem.jsonl, 379175 bytes, sha256 a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0, 476 lines; kept in the git-ignored eval/golden/private/medical/
- 2026-12-14 transition check (arm procedure step a): branch exec/08.1-09, registration ok at gates paragraph 64 (a4db2e17); review of paragraph 64 PASS (orchestrator); no operations log on any origin branch ends with an open `deployment lock: taken` (08.1-34 released its lock and restored the preview to dpl_9qZ961AN, f694c327)
deployment lock: taken
- 2026-12-14 vercel rag-med (team team_tHRDIP8AtALXIH4nKvMjUBwg), GET project: SSO protection on all deployments except custom domains; latest deployment dpl_9qZ961AN READY (preview)
- 2026-12-14 vercel rag-med, GET env list (step 1 of REBASE, run values-read, no decrypt: 45 preview-applicable names, values of plain entries kept privately under eval/out/phase-08.1/values-read-09/; sensitive entries not read; no branch-scoped entry exists)
- 2026-12-14 vercel rag-med, PATCH protection-bypass: automation bypass generated (note 08.1-09 REBASE; value private, eval/out/phase-08.1/secrets-09/, git-ignored); to be revoked after the runs
- 2026-12-14 vercel rag-med, POST env (27 preview entries scoped to branch owner-test/08.1-07-r2): refused 400 'Project rag-med does not have a connected Git repository' (since the move to the Pro team); nothing created
- 2026-12-14 owner word in this session: 「Git 已重新连接，继续跑 REBASE」; vercel rag-med GET project: Git link present again
- 2026-12-14 vercel rag-med, POST env scoped to branch owner-test/08.1-07-r2: refused 400 (branch not on the remote); nothing created
- 2026-12-14 git push f694c327 to owner-test/08.1-09-rebase (no new commit; the preview branch of label REBASE)
- 2026-12-14 vercel rag-med, POST env: 27 preview entries scoped to branch owner-test/08.1-09-rebase (state REF-A: configs/m0-default.json, unnamed union keys at their defaults, the branch's own RAG_EVAL_SECRET, value private); general Preview and Production entries untouched; ids kept privately
- 2026-12-14 vercel rag-med, POST deployment from owner-test/08.1-09-rebase at f694c327 (preview, state REF-A): dpl_DRuYJYZKr5z2kb4AbTF8JN4nsdGn, queued behind three builds of other branches started by the Git reconnect
- 2026-12-14 runner REF-A probe (1 item, --include-drafts, organisation scope; harness with the automation bypass and the branch's eval secret): ok, every stage ok, effective_config_hash differs from the tracer's (RAG_* names added to the deployment since 2026-12-06); about $0.00
- 2026-12-14 supabase fsgaeysipkukqoocgzbx, POST database/query (read_only), 4 reads: documents per tenant (eval organisation 1015 current ready, newest 2026-12-02), chunks created after 2026-12-05 (none), chunks per profile and status
- 2026-12-14 runner REF-A.1 to REF-A.3 (476 items each, preview dpl_DRuYJYZK, organisation scope): three valid runs, identical metrics
- 2026-12-14 vercel rag-med, PATCH 8 branch-scoped entries to state REF-B (configs/ref-b-general-production.json: RAG_PIPELINE v2, RAG_INGEST_PIPELINE unified, RAG_CONTEXT_TAGGING true, RAG_INJECTION_CHECK drop, RAG_LEXICAL_SEARCH true, RAG_RERANKER voyage, RAG_SUPPORTED_LANGUAGES en,zh,it, RAG_PRIMARY_LANGUAGE en); other union entries unchanged
- 2026-12-14 vercel rag-med, POST redeploy of dpl_DRuYJYZK -> dpl_6kbzz9ctKuE89fgtEbiZ5ifSXMRc (preview, f694c327)
- 2026-12-14 runner REF-B probe (1 item, preview dpl_6kbzz9ct): every stage as the tracer's REF-B probe; rerank served by Voyage rerank-3 (status ok); injection check mode drop, 0 detectors unavailable; about $0.002
- 2026-12-14 cap check before REF-B.1: spend so far about $0.03, + 3 × $0.82 (upper bound) = $2.49 <= $3.00
- 2026-12-14 runner REF-B.1 to REF-B.3 (476 items each, preview dpl_6kbzz9ct): three valid runs; rerank served on every item, injection mode drop, no detector unavailable
- 2026-12-14 local: baseline record-reports for ref-a and ref-b, refused without --allow-spread (MRR of category:general differs in the fifth decimal), written with it; private under eval/golden/private/medical/baselines/
- 2026-12-14 vercel rag-med, PATCH 6 branch-scoped entries back to the general Preview values (RAG_CITATIONS, RAG_RERANKER, RAG_LEXICAL_SCORING, RAG_QUERY_TRANSLATE, RAG_SUPPORTED_LANGUAGES, RAG_PRIMARY_LANGUAGE); every plain branch-scoped entry now equals the general value of its key
- 2026-12-14 vercel rag-med, GET env list (no decrypt): 57 general entries equal to the step-1 read, none edited during the label; 27 entries scoped to owner-test/08.1-09-rebase
- 2026-12-14 vercel rag-med, POST redeploy of dpl_6kbzz9ct -> dpl_6PBpdkkxvnzwYxVKpFNwf1UrrRpi (restore state)
- 2026-12-14 runner restore probe (1 item, dpl_6PBpdkkx): served values equal to the step-1 read; rerank disabled, injection check ok
- 2026-12-14 vercel rag-med, PATCH protection-bypass: the 08.1-09 REBASE bypass revoked (none left)
- 2026-12-14 step 2 of REBASE (usage-read): computed from the traces (2,859 embedded queries, 1,429 reranked queries at the input cap): USD 2.4238 upper bound
deployment lock: released
- 2026-12-14 supabase fsgaeysipkukqoocgzbx storage, PUT through two owner-issued signed upload URLs (create only): baselines/ref-a.json and ref-b.json, HTTP 200 each; second write of each refused (409 KeyAlreadyExists); storage.objects read (read_only): sizes equal the local files; the URLs deleted from the session's private file
