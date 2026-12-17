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
