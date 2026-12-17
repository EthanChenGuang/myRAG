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
