# Operations log, plan 08.1-10

target ref8: e9539992
Target: the medical site's database (Supabase `fsgaeysipkukqoocgzbx`) and Vercel project `rag-med`; public download hosts of licence rows T1 (`www.aifa.gov.it`, `api.aifa.gov.it`) and T13 (`www.ema.europa.eu`). Never `ppvywaxrycaxrtrrditl`, never the legal project.

| # | time (UTC) | label/step | call | target | result |
|---|------------|------------|------|--------|--------|
| 1 | 2026-12-17T13:21Z | STRUCT-DATA 1 | GET public file (T1-page) | www.aifa.gov.it | 200, 204484 bytes, sha256 ae02922b226f… |
| 2 | 2026-12-17T13:21Z | STRUCT-DATA 1 | GET public file (T13-page) | www.ema.europa.eu | 200, 575922 bytes, sha256 e0871899a8c3… |
| 3 | 2026-12-17T13:22Z | STRUCT-DATA 1 | GET public file (T1-listing) | drive.aifa.gov.it | 200, 82635272 bytes, sha256 e5aadd6acf04… |
| 4 | 2026-12-17T13:22Z | STRUCT-DATA 1 | GET public file (T1-ingredients) | drive.aifa.gov.it | 200, 11619379 bytes, sha256 58fb173dd4e2… |
| 5 | 2026-12-17T13:22Z | STRUCT-DATA 1 | GET public file (T5-atc) | drive.aifa.gov.it | 200, 198740 bytes, sha256 e9a2583c683e… |
| 6 | 2026-12-17T13:22Z | STRUCT-DATA 1 | GET public file (T13-centralised-v10.4) | www.ema.europa.eu | 200, 63563 bytes, sha256 262bdc5ae810… |
| 7 | 2026-12-17T13:22Z | STRUCT-DATA 1 | GET public file (T13-mrdc-v4.2) | www.ema.europa.eu | 200, 52873 bytes, sha256 a766d0468c04… |
| 8 | 2026-12-17T13:24Z | STRUCT-DATA 2 | Management API SQL read_only: documents by tenant, kind and status | the medical site's database | ok |
| 9 | 2026-12-17T13:25Z | STRUCT-DATA 2 | Management API SQL read_only: ids, source keys and text lengths of the eval tenant's current ready documents | the medical site's database | ok, 1015 rows |
| 10 | 2026-12-17T13:26Z | STRUCT-DATA 2 | Management API SQL read_only: stored text of the 40 sampled documents (one statement) | the medical site's database | ok, 40 rows |
| 11 | 2026-12-17T13:31Z | STRUCT-DATA 2 | Management API SQL read_only: source and kind counts of the eval tenant's current documents (binding check) | the medical site's database | ok |
| 12 | 2026-12-17T13:30Z | STRUCT-DATA 3 | Management API SQL read_only: tables of the rule, attribute and member stores | the medical site's database | ok |
| 13 | 2026-12-17T13:30Z | STRUCT-DATA 3 | Management API SQL read_only: member roles of the eval organisation; stored rule sets, boilerplate rules, attribute definitions and header templates of the eval tenant | the medical site's database | ok: 1 owner, 2 members; 0, 0, 0, 0 stored |
| 14 | 2026-12-17T13:31Z | STRUCT-DATA 3 | Management API SQL read_only: the owner's user id (kept privately; hash on the record) | the medical site's database | ok |
| 15 | 2026-12-17T13:31Z | STRUCT-DATA 3 | Management API SQL read_only: `rag_upload_approval_keys` for that id | the medical site's database | refused 42501 (service role only); admin status read from the function body of migration 0814 instead |
| 16 | 2026-12-17T13:36Z | STRUCT-DATA 3 | local: the CLI's own `readRulesFile`, `checkTenantLinePattern` (worker probe) and `planRulesImport` on the rule file against the 0 stored rows; no database client (placeholder URL 127.0.0.1:9, placeholder key) | none (local) | exit 2, pattern refusals 0, limit none, would create 1 rule set and 4 boilerplate rules |
| 17 | 2026-12-17T13:38Z | none (preview) | local: `readImportFile` and `validateAttributes` on the attribute rows against the schema file; Management API SQL read_only: empty attributes of the current documents | none (local); the medical site's database | 1015 rows, invalid 0; 1015 of 1015 documents hold no attributes |
| 18 | 2026-12-17T13:39Z | STRUCT-DATA 3 | CLI `rag:rules import --dry-run` through the session proxy (placeholder key variable) | the medical site's database (fsgaeysipkukqoocgzbx) | exit 2; create 1 rule set, 4 boilerplate rules; nothing written |
| 19 | 2026-12-17T22:1xZ | none (rebuild check) | GET public page (T1-page) | www.aifa.gov.it | 200, 204794 bytes, sha256 ec3804774df5… (dynamic page; differs from row 1) |
| 20 | 2026-12-17T22:1xZ | none (rebuild check) | GET public page (T13-page) | www.ema.europa.eu | 200, 575925 bytes, sha256 9820269bf4e6… (dynamic page; differs from row 2) |
| 21 | 2026-12-17T22:1xZ | none (rebuild check) | GET public file (T1-listing) | drive.aifa.gov.it | 200, 82635272 bytes, sha256 e5aadd6acf04… (equal to row 3) |
| 22 | 2026-12-17T22:1xZ | none (rebuild check) | GET public file (T1-ingredients) | drive.aifa.gov.it | 200, 11619379 bytes, sha256 58fb173dd4e2… (equal to row 4) |
| 23 | 2026-12-17T22:1xZ | none (rebuild check) | GET public file (T5-atc) | drive.aifa.gov.it | 200, 198740 bytes, sha256 e9a2583c683e… (equal to row 5) |
| 24 | 2026-12-17T22:1xZ | none (rebuild check) | GET public file (T13-centralised-v10.4) | www.ema.europa.eu | 200, 63563 bytes, sha256 262bdc5ae810… (equal to row 6) |
| 25 | 2026-12-17T22:18Z | none (rebuild check) | GET public file (T13-mrdc-v4.2) | www.ema.europa.eu | 429 (rate limit; body discarded) |
| 26 | 2026-12-17T22:19Z | none (rebuild check) | GET public file (T13-mrdc-v4.2), one retry | www.ema.europa.eu | 200, 52873 bytes, sha256 a766d0468c04… (equal to row 7) |
| 27 | 2026-12-18T21:16Z | none (credential probe) | GET storage/v1/bucket, GET rest/v1/organizations, POST object/list rag-originals (placeholder headers) | fsgaeysipkukqoocgzbx.supabase.co | 200, 200, 200 |
| 28 | 2026-12-18T21:17Z | STRUCT-DATA task 2 part 1 (owner start 2026-12-18) | Management API SQL write: insert test organisation `struct-data-08.1-10` (not personal, tier custom, max 50 documents) and its owner membership | the medical site's database | ok, org f1022132…, 1 member |
| 29 | 2026-12-18T21:18Z | STRUCT-DATA task 2 part 1 | 6 storage GETs of the drawn originals (seed 20261128, 3 of each kind) from `rag-originals` into the private directory | fsgaeysipkukqoocgzbx.supabase.co | 200 ×6, 1,413,966 bytes |
| 30 | 2026-12-18T21:20Z | STRUCT-DATA task 2 part 1 | `rag:backfill --dry-run` (local stack) | the medical site's database | exit 1, tenant check unavailable (local fetch not on the proxy); nothing written |
| 31 | 2026-12-18T21:24Z | STRUCT-DATA task 2 part 1 | `rag:backfill --dry-run`, batch ecc3f272 | the medical site's database | exit 2; 2 sample jobs failed `pool_crashed` (the L2 layout model was not in the offline model cache); batch cancelled; $0.00 |
| 32 | 2026-12-18T21:28Z | STRUCT-DATA task 2 part 1 | `rag:backfill --dry-run`, batch 0f9e4f17 | the medical site's database | exit 2; 6 files, about 133 pages; projected $0.001327 (embeddings only); batch cancelled |
| 33 | 2026-12-18T21:28Z–21:35Z | STRUCT-DATA task 2 part 1 | `rag:backfill --budget 0.50`, batch 542b257c | the medical site's database; openrouter.ai | exit 0; 6 ingest jobs failed `embed_failed` (the app's embedding client was not on the proxy: 401 without credential); parse docling-2.107.1; ledger cost $0.031000 (the ledger's figure; no embedding request was billed) |
| 34 | 2026-12-18T21:36Z | STRUCT-DATA task 2 part 1 | Management API SQL write: `rag_retry_ingestion_job` for the 6 failed jobs | the medical site's database | refused `not_admin` (the owner is not an operator admin); nothing written |
| 35 | 2026-12-18T21:36Z–21:40Z | STRUCT-DATA task 2 part 1 | `rag:backfill --budget 0.50`, batch 27427add (app restarted with the proxy hook for its embedding client) | the medical site's database; openrouter.ai | exit 0; 6 of 6 ready; parse docling-2.107.1 with `RAG_PAGE_BOILERPLATE=detect`; ledger cost $0.007000, projected $0.001110 |
| 36 | 2026-12-18T21:40Z | STRUCT-DATA 4 | Management API SQL read_only: cleaning reports (`metadata.boilerplate`) of the 6 ready documents | the medical site's database | ok, 6 rows; lines removed 0 in each |
| 37 | 2026-12-18T21:40Z | STRUCT-DATA 4 | Management API SQL read_only: stored parse output of the 6 ready documents (private export) | the medical site's database | ok, 6 rows |
| 38 | 2026-12-18T21:44Z | none (rebuild) | local: generator `build_struct_tenant_data.py` on the byte-equal sources | none (local) | 1 rule set, 36 headings, 4 boilerplate rules, 7 definitions, 1,015 rows, 0 unmatched; contracts valid |
| 39 | 2026-12-18T21:46Z | none (paragraph 72) | Management API SQL read_only: owner id of the eval organisation | the medical site's database | ok (hash prefix 2ab6729b999785bd) |
| 40 | 2026-12-18T21:46Z | none (paragraph 72) | CLI `rag:rules import --dry-run` on the rebuilt file, through the session proxy | the medical site's database (fsgaeysipkukqoocgzbx) | exit 2; create 1 rule set, 4 boilerplate rules; nothing written |
- 2026-12-18 R0-6 check for task 3: the ledger shows no live check or red-team run on rag-med in progress; no operations log on main or on its own executor branch ends with an open lock (stale copies of the 08.1-40 log on other branches end before its release; main and exec/08.1-40 read `released`). Owner's part A word typed in this session ("Run task 3 part A", 2026-12-18).
deployment lock: taken
| 41 | 2026-12-18T22:26Z | STRUCT-DATA 5 | Vercel read: environment variables of `rag-med` (no decrypt) | Vercel project rag-med | ok; production 42 names; values of non-secret plain switches kept privately; `RAG_DOC_ATTRIBUTES`, `RAG_ATTRIBUTE_HEADER`, `RAG_SECTION_RULES`, `RAG_PAGE_BOILERPLATE` unset |
| 42 | 2026-12-18T22:27Z | STRUCT-DATA task 3 part A (owner word 2026-12-18) | CLI `rag:rules import --apply` (rebuilt rule file), through the session proxy | the medical site's database (fsgaeysipkukqoocgzbx) | exit 0; 5 of 5 writes (1 rule set, 4 boilerplate rules) |
| 43 | 2026-12-18T22:27Z | STRUCT-DATA task 3 part A | Management API SQL: `rag_attribute_definition_upsert` ×7 and `rag_attribute_header_template_set` ×1 with the owner as actor (gates paragraph 73) | the medical site's database | ok; 7 definitions, template version 1 |
| 44 | 2026-12-18T22:27Z | STRUCT-DATA task 3 part A | Management API SQL read_only: the tenant's rows of `rag_attribute_definitions` and `rag_attribute_header_templates` (the two read functions are not executable by the read-only role) | the medical site's database | 7 of 7 definitions and the template equal the private files |
| 45 | 2026-12-18T22:28Z | STRUCT-DATA 6 | CLI `rag:attributes --import --dry-run`, through the session proxy | the medical site's database | exit 2; rows 1015, invalid 0; would change 1015 documents and 34436 chunk rows; nothing written |
