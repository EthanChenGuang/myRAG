# Parent-child status across the sites (read-only, 2026-12-02)

## HANDOFF
- Done: Vercel env read for rag-med, rag-leg, myrag (PROD); code facts; 08.1 candidate cells.
- Medical DB section 2 now read (below). Still unread: PROD and legal DBs. Earlier blocker: DB queries. The PROD query (chunking_profiles, document_parents, chunks per profile) was not approved and did not run. The Supabase connector here reaches only the production account (project list: myRAG, PaperPro, by-luggage, a RAG masterclass); `fsgaeysipkukqoocgzbx` (medical) is NOT reachable, so section 2 is unread for every site.
- Next step: owner (or a session holding a medical-scoped read credential) runs the SQL at the end, or approves the PROD read.
- Head: branch ops/parent-child-status; 08.1 files are only on origin/exec/plan-08.1-rev3 (not on main).

## 1. Env (Vercel, names and non-secret values only)
| Site | Vercel project | RAG_PIPELINE | RAG_PARENT_CHILD | RAG_SECTION_RULES | RAG_CONTEXT_TOKEN_BUDGET | RAG_PROMPT_BUDGET | Other |
|---|---|---|---|---|---|---|---|
| General production | myrag | v2 (production target) | not set (default false) | not set (default off) | not set (default 6000) | not set (default false) | RAG_INGEST_PIPELINE=unified; RAG_QUERY_LAYER not set |
| Medical (rag-med, Supabase fsgaeysipkukqoocgzbx) | rag-med | v2 | not set (false) | not set (off) | not set (6000) | not set (false) | unified ingest; it/it languages; RAG_QUERY_TRANSLATE=false; RAG_DISABLED_STAGES empty; RAG_CONTEXT_TAGGING=false; RAG_INJECTION_CHECK=off; multi-tenant; eval endpoint on |
| Legal (rag-leg) | rag-leg | no env vars at all | - | - | - | - | project exists, nothing configured |
| Fourth site | not found | - | - | - | - | - | Vercel team lists rag-med, rag-leg, myrag; no finance or myrag-staging project |

No env variable selects the active chunking profile; that lives in the database (`chunking_profiles.status = active`, per doc type) and in the per-request override `chunking_profile_by_doc_type` (eval harness).

## 2. DB, medical only (read via Management API, token saved to the environment; PROD still unread)
- Active profile for every doc type: `legacy` (parent_mode none, 0 parents). `RAG_PARENT_CHILD=true` alone does nothing there.
- Already built, status `ready`, not active (child 300, parent 2048): med-b2-fixed2048 (fixed; 1421 docs, 93255 chunks, 13841 parents), med-c2-struct2048 (structure; 1396 docs, 77577 chunks, 13138 parents), med-d2-qrd2048 (structure, qrd; 1365 docs, 84122 chunks, 24752 parents). Older med-b/c/d profiles sit in `building` with partial coverage (618-684 docs).
- Totals: 1801 documents, 72921 parent rows over all profiles; legacy has 53901 chunks over 1710 docs. Main tenant o:83d6f698... has 1015 ready documents.
- Not checked: exact documents missing from each ready profile, and whether any profile was built with section rules on (section titles).

## 3. Code facts
- RAG_PARENT_CHILD (src/lib/rag/config.ts): v2 only. Off disables the `expand_parents` stage and makes search dedupe by child rather than parent. On, `expand_parents` (src/lib/rag/v2/stages/context.ts) calls `rag_fetch_parents` on the service-role client for retrieved children (images skipped) and swaps in parent text within RAG_CONTEXT_TOKEN_BUDGET.
- It has nothing to expand unless the document's active chunking profile has parent_mode `structure` or `fixed` (table chunking_profiles, 0406; parent_tokens >= 2 x child_tokens) and the chunks were written with parent rows (document_parents, 0404). Documents written under the legacy profile have no parents and are counted as missing.
- Build and switch: `npm run rag:rechunk -- --profile <id> [--dry-run] [--tenant <key>] [--doc-type <t>]` builds children and parents (re-embeds; needs the original in rag-originals and the embedding profile available), then `npm run rag:chunking -- activate <id> [--doc-type <t>]` (`status`, `rollback <doc_type>`). Documents uploaded while RAG_PIPELINE=legacy are not written into non-legacy profiles.
- processing-profiles.json `parent_child` is null for general@1 (config/rag); ingest-time parent_child needs child_max_tokens < parent_max_tokens.
- 08.1 cells (origin/exec/plan-08.1-rev3, configs/): ix-ctl = unified, section rules off, boilerplate off, attributes off. ix-rules = RAG_SECTION_RULES=on + RAG_PAGE_BOILERPLATE=both. ix-rules-header = those plus RAG_DOC_ATTRIBUTES=true and RAG_ATTRIBUTE_HEADER=true. Harness cells l2c-ctl / l2-rules / l3-rules-header map `general` to chunking profiles site-ctl-a / site-rules-a / site-rules-header-a. None of the cells sets RAG_PARENT_CHILD; their parent settings were not found in the files I grepped (CONTEXT/PLAN-INDEX/RESEARCH) and should be read from the profile definitions.

## 4. To test parent-child with section titles on medical (prerequisites, rough cost)
1. Section rules for the medical tenant imported (`npm run rag:rules -- import ... --apply`) and RAG_SECTION_RULES=on, RAG_PAGE_BOILERPLATE as in ix-rules; optionally RAG_DOC_ATTRIBUTES/RAG_ATTRIBUTE_HEADER for the header cell (needs the attribute import).
2. A chunking profile with parent_mode `structure` built on rule sections (rechunk, then activate for that doc type), or a staged site-rules-a style profile with parents.
3. RAG_PARENT_CHILD=true on rag-med (v2 already).
4. Cost: rechunk re-embeds the whole medical corpus (embedding spend plus the owner-approved cap), time proportional to document count; evaluation by the 08.1 harness arms (candidate cells above) is the cheap part. Exact numbers need the document and chunk counts from section 2.

## SQL for the owner (read-only, run on each Supabase project)
select id, doc_type, child_tokens, parent_mode, parent_tokens, status, preset from chunking_profiles;
select count(*) from document_parents;
