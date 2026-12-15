# Plan 06-59: operations log

One line per call. Ids, names, counts and hashes only; no value of a secret, no item text.

target ref8: e9539992

- 2026-12-14T21:44:40Z transition check: clear (2026-12-14T21:44:40Z). Branches read: main, exec/08.1-09 (tip edc6573d, restore verified, bypass revoked), owner-test/08.1-09-rebase, exec/06-59; no operations-08.1-* or operations-06-* log there ends with an open `deployment lock: taken`.
deployment lock: taken
- REWRITE-AB owner lines typed in this executing session (2026-12-14): `CAP 06-59 $3.50` and `START 06-59 2026-12-14`.
- REWRITE-AB step 1 estimate: $0.00 (read; vercel; items=1; certain; read-only; run=values-read)
- vercel rag-med (team_tHRDIP8AtALXIH4nKvMjUBwg), GET project env list, no decrypt: 87 entries (plain 73, sensitive 12, encrypted 2); preview all-branch names 45 sha256 844ba03c34eedcdddde811ecb2a1de4ae1acfaca4469b8a7934f75eafff532b8; 30 entries scoped to branch owner-test/08.1-09-rebase; plain values of non-secret switches kept privately under eval/out/phase-06-59/values-read/ (git-ignored)
- REWRITE-AB step 1 actual: $0.00
- REWRITE-AB step 2 estimate: $0.00 (read; vercel; items=1; certain; read-only; run=prod-read)
- vercel rag-med, GET deployments target=production state=READY limit=1: dpl_HVdNCm23BVJFQUkjD4YoCjt4VNMQ (commit c5650a2e, branch medical-site-release); production value names 42 sha256 acfc4fdaf31865b4d73023844279e6c8c5e842dbc9b44a7585fa6556125f59e3
- REWRITE-AB step 2 actual: $0.00
- REWRITE-AB step 3 estimate: $0.00 (read; openrouter; items=1; certain; read-only; run=models-read)
- openrouter GET /api/v1/models, /api/v1/models/openai/gpt-4.1-nano/endpoints, /api/v1/providers and the endpoint lists of 80 of 108 price-eligible structured-output models (public, unauthenticated content)
- REWRITE-AB step 3 actual: $0.00
- golden-read: not done. Golden v1 and the VERDICT document list sit in the private bucket `eval-artifacts/medical/phase-08.1/`; the only read route on record uses SUPABASE_SERVICE_ROLE_KEY, which this session may not read or use. Waiting for the owner.
- 2026-12-14T21:48Z orchestrator relay received (session_01X342shLsAZx6PYph2vA7hc): owner rule change on relayed approvals, and a relayed run-sheet approval [owner 2026-12-14T21:45Z, words "上面这些事情你来帮我做，我给你全部需要的权限"]. Not acted on: plan 06-59 Task 3 counts a delegation only when typed in the executing session; asked for one typed line here. Signed URLs for the three private files requested from the owner through the orchestrator (paths only).
- 2026-12-14 owner delegation typed in this executing session, verbatim: "在这里需要我做什么？给我链接，告诉我详细的步骤，我来操作。如果你能自己做最好，你先试一下，不行再问我。" Recorded as `REWRITE-AB run sheet: delegated to the session by the owner (2026-12-14)`; Preview only, within the cap of $3.50, restore at the end.
- vercel rag-med, GET deployments branch=exec/06-59: Git link live (previews built on push; dpl_6MkF5nQoJJuYoS8xoZobTD6GqoBn for d3584ccf queued)
- vercel rag-med, POST env (Preview, gitBranch exec/06-59): RAG_QUERY_LAYER=true (id u1PfMsT3W8zmYghP), RAG_EVAL_SECRET new value held privately by the session (id cC9pBfhSg5hfogmO); all-branch Preview and Production entries untouched. State S1 = all-branch Preview set (RAG_PIPELINE=v2, RAG_SUPPORTED_LANGUAGES=it,en, ...) plus RAG_QUERY_LAYER=true; RAG_SPECULATIVE_RETRIEVAL and RAG_QUERY_LLM_PROVIDER_ORDER unset.
- vercel rag-med, PATCH protection-bypass: automation bypass created (note "06-59 rewrite A/B"; value private; revoke at restore)
- supabase fsgaeysipkukqoocgzbx storage, GET via the owner's three signed URLs (download scope): golden-v1.jsonl sha256 a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f (476 lines), golden-v1.goldenitem.jsonl sha256 a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 (476), verdict-documents.v1.txt sha256 e1ccf779812ca89ab852f98d276fafbb80261c8b1ca09f50dbcd3e4aa648033a (158); all equal to the record; git-ignored, no service-role key used
- subset draw stopped: all 113 evidence documents of golden v1 are VERDICT (test-group) documents, so the registered rule ("evidence in no TEST group") leaves 0 answerable items (54 no-answer). Items by label: dev 266 answerable + 54 no-answer (the 08.1 selection population of 320), test 141 + 15. Nothing drawn; waiting for the owner.
- 2026-12-15 subset drawn by amendment 4 (sha256 7cd7db01…, 25 ids recorded in the registration); eval organisation = the allowed scope holding 1,015 current documents (supabase fsgaeysipkukqoocgzbx read-only count)
- vercel rag-med: builds of exec/06-59 were cancelled by the ignored build step (deploy/vercel-ignore-build.sh: not a release or owner-test branch); POST env SITE_PREVIEW_ALLOW=1 (Preview, gitBranch exec/06-59, id 7mwn0LMhxtGelBHe; remove at restore)
- vercel rag-med: preview dpl_3cPMsE6w12bKHdafgds9Kw7R9bN7 (5e7fb2a7) READY = state S1
- harness fix (local, eval/harness/run-eval.mts): a run-config include_answer against --base-url answers with the live generator; the run-config query options are echoed in the manifest's request_options. No arm, runner, rule or subset file changed.
- S1 probe (1 item, K runner): run_id df3026a1-dcfa-4393-bbdb-135ec835b87f, query-layer record present, generator google/gemini-2.5-flash-lite, search served
- runs OFF, K, O on dpl_3cPMsE6w (25 items each, answers on): exit 0 each
- vercel rag-med, POST env RAG_SPECULATIVE_RETRIEVAL=true (Preview, gitBranch exec/06-59, id cm1FRVmt1Qs2ZF7c) = state S2; branch build triggered by the next push
- judge (rag_eval.judge.run, openai/gpt-5-mini via OpenRouter) on K, O, OFF: exit 0 each; key usage read before O and OFF 30.006502 USD, after 31.125945 (O+OFF judge about 1.12)
- vercel rag-med: preview dpl_5f1uZwdQGA1WjPCu2YmfksBnNMWJ (4c20969c) READY = state S2; P probe run_id d1e035cb-a8f5-49f8-b9c4-004811f03fe7: no speculative record. The Preview runs RAG_LEXICAL_SCORING=bm25, and speculative retrieval applies only under the default lexical scoring (speculativeSearchApplies, D-21/P-29). P: not run (speculation does not apply on this site).
- vercel rag-med, PATCH env cm1FRVmt1Qs2ZF7c: RAG_SPECULATIVE_RETRIEVAL entry changed to RAG_QUERY_LLM_MODEL=openai/gpt-oss-120b (Preview, gitBranch exec/06-59) = state S3 (arm M2)
- vercel rag-med: preview dpl_5QP14gYZs8ZMKaY9WMDv9F86gfHc (87beec03) READY = state S3; M probe run_id 23e561d0-33b7-4fcd-8d18-cb2ca4387e6c; M run 50b93de0-410d-44d7-b039-1da68961a7bd (25 items)
- readings and rule tool (local): outcome owner_decides; OpenRouter key usage after the judges 31.209483
- vercel rag-med, PATCH protection-bypass revoke: none left
- vercel rag-med, PATCH env 7mwn0LMhxtGelBHe SITE_PREVIEW_ALLOW=0 (branch exec/06-59 no longer builds)
- vercel rag-med, GET env list (no decrypt) and GET production deployment: production dpl_HVdNCm23BVJFQUkjD4YoCjt4VNMQ unchanged, production names 42 sha256 acfc4fda… equal, all-branch Preview names 45 sha256 844ba03c… equal, no pre-existing entry edited; 4 entries on branch exec/06-59 remain for the owner to delete (no delete tool)
deployment lock: released
