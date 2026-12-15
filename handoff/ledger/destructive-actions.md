## 2026-11-26 ~23:15Z prod ppvywaxrycaxrtrrditl — owner-requested delete of old duplicate CV
- documents.id dc833db3-ffd6-41be-99f4-08e672a8f63e (ChenG_CV.pdf, created 2026-11-25 21:07Z, tenant u:3ebd4f30-..., legacy writer, source_key legacy:<id>, 15 chunks, no original_path)
- Kept: c752666d-c91d-4233-a404-003b93721176 (ChenG_CV.pdf 2026-11-26, 19 chunks)
- Method: same as DELETE /api/documents/[id]: delete document_chunks of lineage, then documents row(s) of lineage in tenant.
- Backup: source PDF still with owner; no storage object existed.
## 2026-11-26 ~23:20Z prod — owner-requested delete of AI-answer note
- documents.id 8c032eaa-8ebf-403e-b796-79718b362c0b ("# Duration at Oracle Italia…" .md, 1 chunk, saved AI answer with stale date). Same method as DELETE /api/documents/[id].
- storage.objects rows for 8c032eaa (original.md, parse.md) deleted via SQL; underlying blob may remain orphaned in bucket rag-originals.
## 2026-11-26T23:43Z prod — owner-requested cleanup of preview versioning test: lineage 5b72765c-842a-4c24-bb93-ce0c2a02d739 (version-test.txt v1+v2, 2 chunks), 4 storage.objects rows in rag-originals. Test data only.
## 2026-12-13 medical (fsgaeysipkukqoocgzbx) — owner-run retire and purge of chunking profile med-c3-struct2048 (plan 08.1-32, dense guard failed)
- Retired `med-c3-struct2048` (status building → retired); purged in the eval tenant: 178,046 variant chunks (all with vector) and 9,896 parents, 102 batches, remaining 0. Serving `legacy` chunks untouched.
- After: REINDEX CONCURRENTLY idx_document_chunks_embedding (1,121,959,936 → 307,290,112 bytes), VACUUM (ANALYZE) document_chunks and document_parents, lexstats check clean.
- Backup: no PITR on the project; daily backups only. Purge is one-way; rebuild cost ~$2.68. Record: eval/reports/phase-08.1-live/32-parent-child.md on exec/08.1-32.
## 2026-12-13T23:28Z legal (qxtrsysycjypvnamozzt) — owner-started S33-1 migration apply (plan 09-33, amendment A-33-1)
- Owner, in session_01X342sjvKdWKhvscbBasxqW: built btree_gin and idx_document_chunks_lexical_tenant_profile CONCURRENTLY in psql (valid), then typed "none, accepted by the owner；现在没有测量和导入在跑；执行".
- Applied via Management API: 1040, 1041, 1044–1050, 0410 (11/11 HTTP 200); re-apply 11/11 HTTP 201, 0 errors. Catalog: 0 functions without empty search_path, 0 unexpected client-executable, 0 tables without RLS, vector in public; 7 new tables, 15 s search timeout, GIN index present.
- Backup: none (owner accepted); no PITR. Migrations are additive/idempotent; no row deleted. Record: exec/09-33 9d4f30080.

## 2026-12-14 00:09Z legal (qxtrsysycjypvnamozzt) — delete 11 attribute definitions from org R (A-33-3)
- Owner words in session_01X342sjvKdWKhvscbBasxqW: "同意 A-33-3；执行".
- 11x rag_attribute_definition_delete, all 201; R definitions 11 → 0; no other table touched; R 699 docs unchanged.
- Reason: D-58 keeps R as untouched reference index; legal attributes go to L after 10-14.

## 2026-12-14T11:58Z rag-fin — production rollback to dpl_AQg6RF58W7JACSsN3Ukcr6YaJf8J
- Why: S12-3 halfvec arm done; owner-approved flip/revert sequence; redeploy blocked by Vercel daily deploy quota (402).
- Target: same commit c6ca5041, float4 build with eval vars. Alias rag-fin.laoxiang.app verified on it.
- Note: rollback pauses auto-assignment of production domains on rag-fin until the next manual promote.

## 2026-12-14T13:00Z Vercel — rag-med project transfer to Pro team
- Owner request in this session. Source team_tj9uaLQQi2Qd3pbyhhtOBNPc, target team_tHRDIP8AtALXIH4nKvMjUBwg.
- Verified: envs, domains, deployments moved; site 200.

## 2026-12-14T12:48Z Vercel — rag-leg, myrag project transfer to Pro team
- Owner approved in this session. Target team_tHRDIP8AtALXIH4nKvMjUBwg. Domains verified, sites 200.

## 2026-12-14T13:31Z Vercel — rag-fin project transfer to Pro team; eval endpoint env set false
- Owner approved transfer of all three (12:47Z). Redeploy pending (429).

## 2026-12-14T13:54Z rag-fin — production redeploy + promote dpl_EL3MqrX1sXgmJWowVefsk8fRdQ2f
- Same commit c6ca5041, float4, eval endpoint off (owner: close at S12-3 end). Verified 200 / eval 404.
- 2026-12-14 16:22Z rag-leg: RAG_EVAL_ENDPOINT_ENABLED=false (env lNocoAeNQ7nTwyYs); redeploy dpl_2a7z9XDjgGfp7Ko8ZDGuT9fhAc29 (a613f911) READY, aliased rag-leg.laoxiang.app; site 200, POST /api/internal/rag/run 404. Closes S12-3 legal eval window.
- 2026-12-14T21:52Z rag-leg PRODUCTION: RAG_DENSE_STORAGE float4 -> halfvec (env LWCMY3CcV6NcYGl7), redeploy of dpl_2a7z9XDj (a613f911) as dpl_C2pRze6Zyi9sUK1o93CNfvvnCGGT. Consent: owner in orchestrator session 2026-12-14 ("上面这些事情你来帮我做，我给你全部需要的权限", answering the explicit halfvec question). S12-4 legal switch-on. Rollback: set float4, redeploy.
- 2026-12-14T21:55Z rag-leg dpl_C2pRze6Zyi9sUK1o93CNfvvnCGGT READY (halfvec); alias rag-leg.laoxiang.app ok, site 200, eval POST 404. smviFyaa notified for read-only verify. 06-59 declined orchestrator relay (needs owner line in-session).
- 2026-12-15T00:30Z rag-leg PRODUCTION deploy (owner consent "可以" in orchestrator session, after recommendation): legal-site-release a613f911 -> 451566a7 (merge main beba5a29, train 102); deployment dpl_CwyMJM7919ipLWk2cJvWB5KT3nkf building. First real halfvec serving. Rollback: promote dpl_C2pRze6Zyi9sUK1o93CNfvvnCGGT.
- 2026-12-15T09:19Z CORRECTION+VERIFY rag-leg: push of legal-site-release 451566a7 (~00:39Z) auto-built dpl_CbTeX2qKSgGB9dWoN34t12ZKQc5e (live since ~00:40Z); explicit redeploy dpl_CwyMJM7919ipLWk2cJvWB5KT3nkf READY ~09:11Z holds alias. Site 200, eval POST 404, no runtime errors on new code (only 1 stale refresh-token error on old dpl). Previous line time 00:30Z was approximate. smviFyaa asked to read counters after owner legal question.
