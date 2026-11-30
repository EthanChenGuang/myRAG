# Plan 08.1-08 operations log

One line per call. Reads only. Counts, paths and hashes; no text, no secret.

target ref8: e9539992

| UTC time | call | kind | hash or rows | size | status |
|---|---|---|---|---|---|
| 2026-11-30T16:34:42Z | GET | eval-artifacts/medical/phase-08.1/split-record.v1.json | 6a4162cdd8a98f38167fab7d8c1d7c010a201d395046ac6129efc41958988c97 | 200 |
| 2026-11-30T16:34:43Z | GET | eval-artifacts/medical/phase-08.1/select-documents.v1.txt | bebfdf347bf1adb5c50ffa6cd2a30269246dd8422993213bdb9dcd1c3df5e9eb | 200 |
| 2026-11-30T16:34:44Z | GET | eval-artifacts/medical/phase-08.1/selection-clean-ids.v1.txt | 49205365806536f5d9a79171303ddc8a01ec0eed6e39d3fb9c32f9c260ddbb46 | 200 |
| 2026-11-30T16:34:45Z | GET | eval-artifacts/medical/phase-08.1/train-documents.v1.txt | 11c327557e6dfbfe2d4ecfe9175dc4a9adaca9edf632996c5d2863825977096e | 200 |
| 2026-11-30T16:34:45Z | GET | eval-artifacts/medical/phase-08.1/verdict-documents.v1.txt | e1ccf779812ca89ab852f98d276fafbb80261c8b1ca09f50dbcd3e4aa648033a | 200 |
| 2026-11-30T16:34:46Z | GET | eval-artifacts/medical/phase-08.1/golden/golden-v1.jsonl | a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f | 200 |
| 2026-11-30T16:35:18Z | GET rest/v1/documents select=id,filename,status,is_current org=eval offset=0 | read | rows 827 | (not kept in git) | ok |
| 2026-11-30T16:38:38Z | POST | eval-artifacts/medical/phase-08.1/memory/scripts/export_chunks.py | 3427f617e6780b25b0d02a28e8c74f974fb17e011bd67ff6f6a7107ffe6d3a9e | 200 |
| 2026-11-30T16:40:40Z | POST | eval-artifacts/medical/phase-08.1/golden/convert-golden-v1.py | 7a75f3a641d89922ae847d9775c2f20147ef1ad05db7d675b02e21848cbc02dc | 200 |
| 2026-11-30T16:40:40Z | POST | eval-artifacts/medical/phase-08.1/golden/documents-eval-tenant.json | d0118e254380619b9dd36083322c9462bc99dfa716f70d30b7c5c0270af91490 | 200 |
| 2026-11-30T16:40:41Z | POST | eval-artifacts/medical/phase-08.1/golden/golden-v1.goldenitem.jsonl | a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 | 200 |
| 2026-11-30T19:38:13Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 1) | read | rows 1000 |
| 2026-11-30T19:38:18Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 2) | read | rows 1000 |
| 2026-11-30T19:38:23Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 3) | read | rows 1000 |
| 2026-11-30T19:38:28Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 4) | read | rows 1000 |
| 2026-11-30T19:38:33Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 5) | read | rows 1000 |
| 2026-11-30T19:38:38Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 6) | read | rows 1000 |
| 2026-11-30T19:38:43Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 7) | read | rows 1000 |
| 2026-11-30T19:38:48Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 8) | read | rows 1000 |
| 2026-11-30T19:38:53Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 9) | read | rows 1000 |
| 2026-11-30T19:38:59Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 10) | read | rows 1000 |
| 2026-11-30T19:39:04Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 11) | read | rows 1000 |
| 2026-11-30T19:39:09Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 12) | read | rows 1000 |
| 2026-11-30T19:39:14Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 13) | read | rows 1000 |
| 2026-11-30T19:39:20Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 14) | read | rows 1000 |
| 2026-11-30T19:39:25Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 15) | read | rows 1000 |
| 2026-11-30T19:39:31Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 16) | read | rows 1000 |
| 2026-11-30T19:39:36Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 17) | read | rows 1000 |
| 2026-11-30T19:39:42Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 18) | read | rows 1000 |
| 2026-11-30T19:39:47Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 19) | read | rows 1000 |
| 2026-11-30T19:39:53Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 20) | read | rows 1000 |
| 2026-11-30T19:39:58Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 21) | read | rows 1000 |
| 2026-11-30T19:40:03Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 22) | read | rows 1000 |
| 2026-11-30T19:40:09Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 23) | read | rows 1000 |
| 2026-11-30T19:40:14Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 24) | read | rows 1000 |
| 2026-11-30T19:40:19Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 25) | read | rows 1000 |
| 2026-11-30T19:40:23Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 26) | read | rows 1000 |
| 2026-11-30T19:40:28Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 27) | read | rows 1000 |
| 2026-11-30T19:40:34Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 28) | read | rows 1000 |
| 2026-11-30T19:40:38Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 29) | read | rows 1000 |
| 2026-11-30T19:40:44Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 30) | read | rows 1000 |
| 2026-11-30T19:40:49Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 31) | read | rows 1000 |
| 2026-11-30T19:40:54Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 32) | read | rows 1000 |
| 2026-11-30T19:40:59Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 33) | read | rows 1000 |
| 2026-11-30T19:41:05Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 34) | read | rows 1000 |
| 2026-11-30T19:41:09Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 35) | read | rows 1000 |
| 2026-11-30T19:41:15Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 36) | read | rows 1000 |
| 2026-11-30T19:41:20Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 37) | read | rows 1000 |
| 2026-11-30T19:41:25Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 38) | read | rows 1000 |
| 2026-11-30T19:41:30Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 39) | read | rows 1000 |
| 2026-11-30T19:41:34Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 40) | read | rows 1000 |
| 2026-11-30T19:41:39Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 41) | read | rows 1000 |
| 2026-11-30T19:41:44Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 42) | read | rows 1000 |
| 2026-11-30T19:41:48Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 43) | read | rows 1000 |
| 2026-11-30T19:41:54Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 44) | read | rows 1000 |
| 2026-11-30T19:41:59Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 45) | read | rows 1000 |
| 2026-11-30T19:42:04Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 46) | read | rows 1000 |
| 2026-11-30T19:42:09Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 47) | read | rows 1000 |
| 2026-11-30T19:42:13Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 48) | read | rows 1000 |
| 2026-11-30T19:42:18Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 49) | read | rows 1000 |
| 2026-11-30T19:42:24Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 50) | read | rows 1000 |
| 2026-11-30T19:42:29Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 51) | read | rows 1000 |
| 2026-11-30T19:42:33Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 52) | read | rows 1000 |
| 2026-11-30T19:42:38Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 53) | read | rows 1000 |
| 2026-11-30T19:42:43Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 54) | read | rows 1000 |
| 2026-11-30T19:42:48Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 55) | read | rows 1000 |
| 2026-11-30T19:42:53Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 56) | read | rows 1000 |
| 2026-11-30T19:42:58Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 57) | read | rows 1000 |
| 2026-11-30T19:43:08Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 58) | read | rows 1000 |
| 2026-11-30T19:43:15Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 59) | read | rows 1000 |
| 2026-11-30T19:43:22Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 60) | read | rows 1000 |
| 2026-11-30T19:43:27Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 61) | read | rows 1000 |
| 2026-11-30T19:43:33Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 62) | read | rows 1000 |
| 2026-11-30T19:43:39Z | GET | rest/v1/document_chunks (eval tenant, current ready documents, keyset page 63) | read | rows 1000 |
| 2026-11-30T19:49Z | note | the first export run was stopped by the session at the taught stop point (row count above the inventory's 25039); its log lines above stop at page 63 because the log was buffered, while the partial file held 117000 rows (at least 117 pages, all GET reads); partial file deleted, nothing kept | read | none | stopped |
| 2026-11-30T19:49:17Z | POST | eval-artifacts/medical/phase-08.1/memory/scripts/export_chunks.v2.py | 0b7402494bd5769a3d2fc0de30e546bd7af27571a849b10ce5afde6b249be39f | 200 |
| 2026-11-30T19:55:05Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 1) | read | rows 1000 |
| 2026-11-30T19:55:16Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 2) | read | rows 1000 |
| 2026-11-30T19:55:25Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 3) | read | rows 1000 |
| 2026-11-30T19:55:34Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 4) | read | rows 1000 |
| 2026-11-30T19:55:42Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 5) | read | rows 1000 |
| 2026-11-30T19:55:50Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 6) | read | rows 1000 |
| 2026-11-30T19:55:58Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 7) | read | rows 1000 |
| 2026-11-30T19:56:05Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 8) | read | rows 1000 |
| 2026-11-30T19:56:12Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 9) | read | rows 1000 |
| 2026-11-30T19:56:20Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 10) | read | rows 1000 |
| 2026-11-30T19:56:28Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 11) | read | rows 1000 |
| 2026-11-30T19:56:36Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 12) | read | rows 1000 |
| 2026-11-30T19:56:43Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 13) | read | rows 1000 |
| 2026-11-30T19:56:51Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 14) | read | rows 1000 |
| 2026-11-30T19:56:59Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 15) | read | rows 1000 |
| 2026-11-30T19:57:07Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 16) | read | rows 1000 |
| 2026-11-30T19:57:15Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 17) | read | rows 1000 |
| 2026-11-30T19:57:23Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 18) | read | rows 1000 |
| 2026-11-30T19:57:31Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 19) | read | rows 1000 |
| 2026-11-30T19:57:39Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 20) | read | rows 1000 |
| 2026-11-30T19:57:47Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 21) | read | rows 1000 |
| 2026-11-30T19:57:54Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 22) | read | rows 1000 |
| 2026-11-30T19:58:01Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 23) | read | rows 1000 |
| 2026-11-30T19:58:09Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 24) | read | rows 1000 |
| 2026-11-30T19:58:20Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 25) | read | rows 1000 |
| 2026-11-30T19:58:22Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 26) | read | rows 39 |
| 2026-11-30T19:58:53Z | POST | eval-artifacts/medical/phase-08.1/memory/chunks.v1.jsonl | 3ccec073e8cdffe25cfef23516ab53263af2890fb8eddfa7b009d9fd8c8d6ade | 400 |
| 2026-11-30T20:01:44Z | POST | eval-artifacts/medical/phase-08.1/memory/chunks.v1/README.txt | 31feb5dd5291092f39237ec48bb84dabe37bae58314d8aea7cc2ea0f3a3239c4 | 200 |
| 2026-11-30T20:01:44Z | POST | eval-artifacts/medical/phase-08.1/memory/chunks.v1/SHA256SUMS | 1ba84d80a34e08c922ef0a946ba869d4858dd9f58754357f45505fd8431c0c83 | 200 |
| 2026-11-30T20:01:48Z | POST | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part00 | fb19b940a2b4ecc5861e4dcf678b875ac8b6cb4f7e855b47ad201d16368d75fc | 200 |
| 2026-11-30T20:01:52Z | POST | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part01 | 509d8ad29b92a5b0dcdfa00108f92c6ebef703850cd61053a21f7c681af67235 | 200 |
| 2026-11-30T20:01:57Z | POST | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part02 | 73924714639f32a737d491079dd2f03462698df6d8db5ad731d6b27513a0c4f3 | 200 |
| 2026-11-30T20:02:01Z | POST | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part03 | 981e1a676fadd1599d067ba3fa4178546046dfc4cd4252c72b86e1c39a05776d | 200 |
| 2026-11-30T20:02:02Z | POST | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part04 | ada322657f1bc351f112701698c2598659194a3fae167d6d144d4b4bb3812d63 | 200 |
| 2026-11-30T20:02:39Z | POST | eval-artifacts/medical/phase-08.1/memory/scripts/h1_embed.py | 21e31bde61906594f9fbbdccaa3645f836f0bd0f23a4fc90bea3fe1b6dacdb59 | 200 |
| 2026-11-30T21:06:59Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (query, 64 texts, rows e4+e3) | model call | tokens 1805 | ok |
| 2026-11-30T21:06:59Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (query, 64 texts, rows e4+e3) | model call | tokens 2186 | ok |
| 2026-11-30T21:07:00Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (query, 64 texts, rows e4+e3) | model call | tokens 2132 | ok |
| 2026-11-30T21:07:01Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (query, 64 texts, rows e4+e3) | model call | tokens 1650 | ok |
| 2026-11-30T21:07:01Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (query, 10 texts, rows e4+e3) | model call | tokens 391 | ok |
| 2026-11-30T21:07:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (query, 64 texts, rows e1) | model call | tokens 1746 | ok |
| 2026-11-30T21:07:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (query, 64 texts, rows e1) | model call | tokens 2144 | ok |
| 2026-11-30T21:07:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (query, 64 texts, rows e1) | model call | tokens 2106 | ok |
| 2026-11-30T21:07:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (query, 64 texts, rows e1) | model call | tokens 1611 | ok |
| 2026-11-30T21:07:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (query, 10 texts, rows e1) | model call | tokens 386 | ok |
| 2026-11-30T21:07:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25527 | ok |
| 2026-11-30T21:07:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24603 | ok |
| 2026-11-30T21:07:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24657 | ok |
| 2026-11-30T21:07:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25340 | ok |
| 2026-11-30T21:07:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 27572 | ok |
| 2026-11-30T21:07:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24433 | ok |
| 2026-11-30T21:07:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23996 | ok |
| 2026-11-30T21:07:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24082 | ok |
| 2026-11-30T21:07:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26083 | ok |
| 2026-11-30T21:07:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23990 | ok |
| 2026-11-30T21:07:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23635 | ok |
| 2026-11-30T21:07:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23461 | ok |
| 2026-11-30T21:07:10Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24459 | ok |
| 2026-11-30T21:07:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25069 | ok |
| 2026-11-30T21:07:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25939 | ok |
| 2026-11-30T21:07:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24971 | ok |
| 2026-11-30T21:07:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24303 | ok |
| 2026-11-30T21:07:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23491 | ok |
| 2026-11-30T21:07:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25315 | ok |
| 2026-11-30T21:07:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25640 | ok |
| 2026-11-30T21:07:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24583 | ok |
| 2026-11-30T21:07:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23135 | ok |
| 2026-11-30T21:07:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24227 | ok |
| 2026-11-30T21:07:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22936 | ok |
| 2026-11-30T21:07:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26062 | ok |
| 2026-11-30T21:07:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25584 | ok |
| 2026-11-30T21:07:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22887 | ok |
| 2026-11-30T21:07:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24366 | ok |
| 2026-11-30T21:07:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23278 | ok |
| 2026-11-30T21:07:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25878 | ok |
| 2026-11-30T21:07:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22979 | ok |
| 2026-11-30T21:07:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24827 | ok |
| 2026-11-30T21:07:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22905 | ok |
| 2026-11-30T21:07:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24122 | ok |
| 2026-11-30T21:07:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26313 | ok |
| 2026-11-30T21:07:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 27426 | ok |
| 2026-11-30T21:07:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24330 | ok |
| 2026-11-30T21:07:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24747 | ok |
| 2026-11-30T21:07:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24581 | ok |
| 2026-11-30T21:07:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22998 | ok |
| 2026-11-30T21:07:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24290 | ok |
| 2026-11-30T21:07:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25659 | ok |
| 2026-11-30T21:07:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23091 | ok |
| 2026-11-30T21:07:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25548 | ok |
| 2026-11-30T21:07:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25439 | ok |
| 2026-11-30T21:07:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23231 | ok |
| 2026-11-30T21:07:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25522 | ok |
| 2026-11-30T21:07:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25375 | ok |
| 2026-11-30T21:07:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26258 | ok |
| 2026-11-30T21:07:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25321 | ok |
| 2026-11-30T21:07:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23150 | ok |
| 2026-11-30T21:07:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25822 | ok |
| 2026-11-30T21:07:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23695 | ok |
| 2026-11-30T21:07:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25246 | ok |
| 2026-11-30T21:07:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25181 | ok |
| 2026-11-30T21:07:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25820 | ok |
| 2026-11-30T21:07:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25791 | ok |
| 2026-11-30T21:07:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26380 | ok |
| 2026-11-30T21:07:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23907 | ok |
| 2026-11-30T21:07:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25745 | ok |
| 2026-11-30T21:07:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 21083 | ok |
| 2026-11-30T21:07:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24440 | ok |
| 2026-11-30T21:07:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24831 | ok |
| 2026-11-30T21:07:31Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26851 | ok |
| 2026-11-30T21:07:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24240 | ok |
| 2026-11-30T21:07:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25214 | ok |
| 2026-11-30T21:07:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24532 | ok |
| 2026-11-30T21:07:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24765 | ok |
| 2026-11-30T21:07:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24500 | ok |
| 2026-11-30T21:07:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25515 | ok |
| 2026-11-30T21:07:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25820 | ok |
| 2026-11-30T21:07:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22170 | ok |
| 2026-11-30T21:07:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25068 | ok |
| 2026-11-30T21:07:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24612 | ok |
| 2026-11-30T21:07:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26433 | ok |
| 2026-11-30T21:07:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24925 | ok |
| 2026-11-30T21:07:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24782 | ok |
| 2026-11-30T21:07:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23180 | ok |
| 2026-11-30T21:07:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24967 | ok |
| 2026-11-30T21:07:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24469 | ok |
| 2026-11-30T21:07:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25937 | ok |
| 2026-11-30T21:07:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23962 | ok |
| 2026-11-30T21:07:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23699 | ok |
| 2026-11-30T21:07:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23917 | ok |
| 2026-11-30T21:07:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25660 | ok |
| 2026-11-30T21:07:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24148 | ok |
| 2026-11-30T21:07:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23903 | ok |
| 2026-11-30T21:07:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24561 | ok |
| 2026-11-30T21:07:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25257 | ok |
| 2026-11-30T21:07:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25030 | ok |
| 2026-11-30T21:07:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24218 | ok |
| 2026-11-30T21:07:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24922 | ok |
| 2026-11-30T21:07:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24309 | ok |
| 2026-11-30T21:07:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25441 | ok |
| 2026-11-30T21:07:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25459 | ok |
| 2026-11-30T21:07:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23760 | ok |
| 2026-11-30T21:07:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25740 | ok |
| 2026-11-30T21:07:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23890 | ok |
| 2026-11-30T21:07:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23974 | ok |
| 2026-11-30T21:07:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25499 | ok |
| 2026-11-30T21:07:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25397 | ok |
| 2026-11-30T21:07:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23672 | ok |
| 2026-11-30T21:07:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24170 | ok |
| 2026-11-30T21:07:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24578 | ok |
| 2026-11-30T21:07:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23432 | ok |
| 2026-11-30T21:07:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25248 | ok |
| 2026-11-30T21:07:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23867 | ok |
| 2026-11-30T21:07:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25587 | ok |
| 2026-11-30T21:07:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25361 | ok |
| 2026-11-30T21:07:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26918 | ok |
| 2026-11-30T21:07:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24157 | ok |
| 2026-11-30T21:07:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22119 | ok |
| 2026-11-30T21:07:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23271 | ok |
| 2026-11-30T21:07:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24387 | ok |
| 2026-11-30T21:07:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25152 | ok |
| 2026-11-30T21:07:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26434 | ok |
| 2026-11-30T21:07:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25745 | ok |
| 2026-11-30T21:07:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24576 | ok |
| 2026-11-30T21:07:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24319 | ok |
| 2026-11-30T21:07:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25354 | ok |
| 2026-11-30T21:07:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25574 | ok |
| 2026-11-30T21:07:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24033 | ok |
| 2026-11-30T21:07:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25216 | ok |
| 2026-11-30T21:07:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23281 | ok |
| 2026-11-30T21:07:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25008 | ok |
| 2026-11-30T21:07:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24705 | ok |
| 2026-11-30T21:07:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23065 | ok |
| 2026-11-30T21:07:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24105 | ok |
| 2026-11-30T21:07:56Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26471 | ok |
| 2026-11-30T21:07:56Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25646 | ok |
| 2026-11-30T21:07:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26614 | ok |
| 2026-11-30T21:07:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23477 | ok |
| 2026-11-30T21:07:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26143 | ok |
| 2026-11-30T21:07:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24038 | ok |
| 2026-11-30T21:07:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23679 | ok |
| 2026-11-30T21:07:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24291 | ok |
| 2026-11-30T21:07:59Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26255 | ok |
| 2026-11-30T21:07:59Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22693 | ok |
| 2026-11-30T21:08:00Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24021 | ok |
| 2026-11-30T21:08:00Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24018 | ok |
| 2026-11-30T21:08:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24439 | ok |
| 2026-11-30T21:08:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 27135 | ok |
| 2026-11-30T21:08:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22491 | ok |
| 2026-11-30T21:08:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24712 | ok |
| 2026-11-30T21:08:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24278 | ok |
| 2026-11-30T21:08:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25891 | ok |
| 2026-11-30T21:08:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26457 | ok |
| 2026-11-30T21:08:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23502 | ok |
| 2026-11-30T21:08:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25231 | ok |
| 2026-11-30T21:08:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26328 | ok |
| 2026-11-30T21:08:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23293 | ok |
| 2026-11-30T21:08:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24150 | ok |
| 2026-11-30T21:08:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23714 | ok |
| 2026-11-30T21:08:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24118 | ok |
| 2026-11-30T21:08:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26427 | ok |
| 2026-11-30T21:08:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24291 | ok |
| 2026-11-30T21:08:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24971 | ok |
| 2026-11-30T21:08:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23569 | ok |
| 2026-11-30T21:08:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24539 | ok |
| 2026-11-30T21:08:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24197 | ok |
| 2026-11-30T21:08:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22925 | ok |
| 2026-11-30T21:08:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25234 | ok |
| 2026-11-30T21:08:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24912 | ok |
| 2026-11-30T21:08:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24808 | ok |
| 2026-11-30T21:08:10Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22296 | ok |
| 2026-11-30T21:08:10Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25131 | ok |
| 2026-11-30T21:08:10Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 27542 | ok |
| 2026-11-30T21:08:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23956 | ok |
| 2026-11-30T21:08:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25726 | ok |
| 2026-11-30T21:08:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23557 | ok |
| 2026-11-30T21:08:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25090 | ok |
| 2026-11-30T21:08:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24624 | ok |
| 2026-11-30T21:08:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24492 | ok |
| 2026-11-30T21:08:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24617 | ok |
| 2026-11-30T21:08:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24798 | ok |
| 2026-11-30T21:08:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24652 | ok |
| 2026-11-30T21:08:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25811 | ok |
| 2026-11-30T21:08:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23749 | ok |
| 2026-11-30T21:08:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23801 | ok |
| 2026-11-30T21:08:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23805 | ok |
| 2026-11-30T21:08:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22721 | ok |
| 2026-11-30T21:08:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25131 | ok |
| 2026-11-30T21:08:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23614 | ok |
| 2026-11-30T21:08:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23540 | ok |
| 2026-11-30T21:08:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25863 | ok |
| 2026-11-30T21:08:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24446 | ok |
| 2026-11-30T21:08:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24607 | ok |
| 2026-11-30T21:08:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24354 | ok |
| 2026-11-30T21:08:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22409 | ok |
| 2026-11-30T21:08:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25197 | ok |
| 2026-11-30T21:08:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25020 | ok |
| 2026-11-30T21:08:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24035 | ok |
| 2026-11-30T21:08:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23652 | ok |
| 2026-11-30T21:08:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23671 | ok |
| 2026-11-30T21:08:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24965 | ok |
| 2026-11-30T21:08:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 27573 | ok |
| 2026-11-30T21:08:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25070 | ok |
| 2026-11-30T21:08:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24574 | ok |
| 2026-11-30T21:08:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26432 | ok |
| 2026-11-30T21:08:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24158 | ok |
| 2026-11-30T21:08:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24933 | ok |
| 2026-11-30T21:08:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25162 | ok |
| 2026-11-30T21:08:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25186 | ok |
| 2026-11-30T21:08:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23733 | ok |
| 2026-11-30T21:08:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23494 | ok |
| 2026-11-30T21:08:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 27540 | ok |
| 2026-11-30T21:08:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24066 | ok |
| 2026-11-30T21:08:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25226 | ok |
| 2026-11-30T21:08:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26193 | ok |
| 2026-11-30T21:08:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23769 | ok |
| 2026-11-30T21:08:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24458 | ok |
| 2026-11-30T21:08:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22070 | ok |
| 2026-11-30T21:08:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24740 | ok |
| 2026-11-30T21:08:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24719 | ok |
| 2026-11-30T21:08:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26568 | ok |
| 2026-11-30T21:08:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25915 | ok |
| 2026-11-30T21:08:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25803 | ok |
| 2026-11-30T21:08:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26307 | ok |
| 2026-11-30T21:08:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25099 | ok |
| 2026-11-30T21:08:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25546 | ok |
| 2026-11-30T21:08:31Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25226 | ok |
| 2026-11-30T21:08:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22605 | ok |
| 2026-11-30T21:08:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25271 | ok |
| 2026-11-30T21:08:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24076 | ok |
| 2026-11-30T21:08:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24511 | ok |
| 2026-11-30T21:08:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23069 | ok |
| 2026-11-30T21:08:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25029 | ok |
| 2026-11-30T21:08:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24531 | ok |
| 2026-11-30T21:08:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24703 | ok |
| 2026-11-30T21:08:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24570 | ok |
| 2026-11-30T21:08:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22370 | ok |
| 2026-11-30T21:08:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23820 | ok |
| 2026-11-30T21:08:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25024 | ok |
| 2026-11-30T21:08:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25160 | ok |
| 2026-11-30T21:08:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25463 | ok |
| 2026-11-30T21:08:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25072 | ok |
| 2026-11-30T21:08:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22911 | ok |
| 2026-11-30T21:08:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24159 | ok |
| 2026-11-30T21:08:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23956 | ok |
| 2026-11-30T21:08:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24554 | ok |
| 2026-11-30T21:08:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24582 | ok |
| 2026-11-30T21:08:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25055 | ok |
| 2026-11-30T21:08:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24420 | ok |
| 2026-11-30T21:08:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22752 | ok |
| 2026-11-30T21:08:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 21915 | ok |
| 2026-11-30T21:08:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24525 | ok |
| 2026-11-30T21:08:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25067 | ok |
| 2026-11-30T21:08:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24663 | ok |
| 2026-11-30T21:08:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25063 | ok |
| 2026-11-30T21:08:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24715 | ok |
| 2026-11-30T21:08:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25003 | ok |
| 2026-11-30T21:08:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24606 | ok |
| 2026-11-30T21:08:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25123 | ok |
| 2026-11-30T21:08:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23064 | ok |
| 2026-11-30T21:08:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23217 | ok |
| 2026-11-30T21:08:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23632 | ok |
| 2026-11-30T21:08:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 21662 | ok |
| 2026-11-30T21:08:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26161 | ok |
| 2026-11-30T21:08:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25281 | ok |
| 2026-11-30T21:08:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23672 | ok |
| 2026-11-30T21:08:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25193 | ok |
| 2026-11-30T21:08:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24403 | ok |
| 2026-11-30T21:08:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23550 | ok |
| 2026-11-30T21:08:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26143 | ok |
| 2026-11-30T21:08:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25192 | ok |
| 2026-11-30T21:08:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 21556 | ok |
| 2026-11-30T21:08:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24889 | ok |
| 2026-11-30T21:08:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24499 | ok |
| 2026-11-30T21:08:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24040 | ok |
| 2026-11-30T21:08:56Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24504 | ok |
| 2026-11-30T21:08:56Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26634 | ok |
| 2026-11-30T21:08:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24621 | ok |
| 2026-11-30T21:08:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24391 | ok |
| 2026-11-30T21:08:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24319 | ok |
| 2026-11-30T21:08:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25943 | ok |
| 2026-11-30T21:08:59Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23153 | ok |
| 2026-11-30T21:08:59Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23061 | ok |
| 2026-11-30T21:09:00Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24464 | ok |
| 2026-11-30T21:09:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23700 | ok |
| 2026-11-30T21:09:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23314 | ok |
| 2026-11-30T21:09:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24949 | ok |
| 2026-11-30T21:09:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23346 | ok |
| 2026-11-30T21:09:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25929 | ok |
| 2026-11-30T21:09:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23684 | ok |
| 2026-11-30T21:09:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24424 | ok |
| 2026-11-30T21:09:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24348 | ok |
| 2026-11-30T21:09:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24225 | ok |
| 2026-11-30T21:09:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24208 | ok |
| 2026-11-30T21:09:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22782 | ok |
| 2026-11-30T21:09:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24504 | ok |
| 2026-11-30T21:09:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24651 | ok |
| 2026-11-30T21:09:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25401 | ok |
| 2026-11-30T21:09:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25588 | ok |
| 2026-11-30T21:09:10Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23715 | ok |
| 2026-11-30T21:09:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24754 | ok |
| 2026-11-30T21:09:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24770 | ok |
| 2026-11-30T21:09:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25338 | ok |
| 2026-11-30T21:09:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23408 | ok |
| 2026-11-30T21:09:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25976 | ok |
| 2026-11-30T21:09:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24659 | ok |
| 2026-11-30T21:09:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24748 | ok |
| 2026-11-30T21:09:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23725 | ok |
| 2026-11-30T21:09:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24646 | ok |
| 2026-11-30T21:09:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23926 | ok |
| 2026-11-30T21:09:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24516 | ok |
| 2026-11-30T21:09:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24325 | ok |
| 2026-11-30T21:09:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24032 | ok |
| 2026-11-30T21:09:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24463 | ok |
| 2026-11-30T21:09:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24054 | ok |
| 2026-11-30T21:09:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23112 | ok |
| 2026-11-30T21:09:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23332 | ok |
| 2026-11-30T21:09:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24684 | ok |
| 2026-11-30T21:09:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 21889 | ok |
| 2026-11-30T21:09:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24968 | ok |
| 2026-11-30T21:09:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24062 | ok |
| 2026-11-30T21:09:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25942 | ok |
| 2026-11-30T21:09:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23460 | ok |
| 2026-11-30T21:09:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24726 | ok |
| 2026-11-30T21:09:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23483 | ok |
| 2026-11-30T21:09:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24054 | ok |
| 2026-11-30T21:09:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23952 | ok |
| 2026-11-30T21:09:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24181 | ok |
| 2026-11-30T21:09:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23996 | ok |
| 2026-11-30T21:09:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25832 | ok |
| 2026-11-30T21:09:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 27444 | ok |
| 2026-11-30T21:09:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23814 | ok |
| 2026-11-30T21:09:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24374 | ok |
| 2026-11-30T21:09:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24788 | ok |
| 2026-11-30T21:09:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24947 | ok |
| 2026-11-30T21:09:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25013 | ok |
| 2026-11-30T21:09:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22719 | ok |
| 2026-11-30T21:09:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23766 | ok |
| 2026-11-30T21:09:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23288 | ok |
| 2026-11-30T21:09:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24251 | ok |
| 2026-11-30T21:09:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25556 | ok |
| 2026-11-30T21:09:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24612 | ok |
| 2026-11-30T21:09:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24429 | ok |
| 2026-11-30T21:09:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23576 | ok |
| 2026-11-30T21:09:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24730 | ok |
| 2026-11-30T21:09:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24471 | ok |
| 2026-11-30T21:09:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24226 | ok |
| 2026-11-30T21:09:31Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24295 | ok |
| 2026-11-30T21:09:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23651 | ok |
| 2026-11-30T21:09:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25194 | ok |
| 2026-11-30T21:09:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25634 | ok |
| 2026-11-30T21:09:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23927 | ok |
| 2026-11-30T21:09:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26780 | ok |
| 2026-11-30T21:09:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24979 | ok |
| 2026-11-30T21:09:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26124 | ok |
| 2026-11-30T21:09:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22745 | ok |
| 2026-11-30T21:09:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26182 | ok |
| 2026-11-30T21:09:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22942 | ok |
| 2026-11-30T21:09:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24254 | ok |
| 2026-11-30T21:09:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23709 | ok |
| 2026-11-30T21:09:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23233 | ok |
| 2026-11-30T21:09:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26807 | ok |
| 2026-11-30T21:09:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25782 | ok |
| 2026-11-30T21:09:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23600 | ok |
| 2026-11-30T21:09:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26436 | ok |
| 2026-11-30T21:09:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25835 | ok |
| 2026-11-30T21:09:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24742 | ok |
| 2026-11-30T21:09:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25184 | ok |
| 2026-11-30T21:09:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 26403 | ok |
| 2026-11-30T21:09:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24513 | ok |
| 2026-11-30T21:09:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23888 | ok |
| 2026-11-30T21:09:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25632 | ok |
| 2026-11-30T21:09:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24693 | ok |
| 2026-11-30T21:09:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25700 | ok |
| 2026-11-30T21:09:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25086 | ok |
| 2026-11-30T21:09:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25004 | ok |
| 2026-11-30T21:09:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24179 | ok |
| 2026-11-30T21:09:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23490 | ok |
| 2026-11-30T21:09:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24898 | ok |
| 2026-11-30T21:09:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24608 | ok |
| 2026-11-30T21:09:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24172 | ok |
| 2026-11-30T21:09:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25410 | ok |
| 2026-11-30T21:09:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23578 | ok |
| 2026-11-30T21:09:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25167 | ok |
| 2026-11-30T21:09:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24265 | ok |
| 2026-11-30T21:09:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25115 | ok |
| 2026-11-30T21:09:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25293 | ok |
| 2026-11-30T21:09:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24410 | ok |
| 2026-11-30T21:09:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25491 | ok |
| 2026-11-30T21:09:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25708 | ok |
| 2026-11-30T21:09:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24363 | ok |
| 2026-11-30T21:09:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 24390 | ok |
| 2026-11-30T21:09:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25087 | ok |
| 2026-11-30T21:09:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 22889 | ok |
| 2026-11-30T21:09:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25823 | ok |
| 2026-11-30T21:09:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 25134 | ok |
| 2026-11-30T21:09:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 64 texts, rows e1) | model call | tokens 23619 | ok |
| 2026-11-30T21:09:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (document, 15 texts, rows e1) | model call | tokens 5657 | ok |
| 2026-11-30T21:09:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (query, 64 texts, rows e5) | model call | tokens 3084 | ok |
| 2026-11-30T21:09:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (query, 64 texts, rows e5) | model call | tokens 3478 | ok |
| 2026-11-30T21:09:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (query, 64 texts, rows e5) | model call | tokens 3445 | ok |
| 2026-11-30T21:09:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (query, 64 texts, rows e5) | model call | tokens 2946 | ok |
| 2026-11-30T21:09:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (query, 10 texts, rows e5) | model call | tokens 596 | ok |
| 2026-11-30T21:09:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25655 | ok |
| 2026-11-30T21:09:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24729 | ok |
| 2026-11-30T21:09:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24791 | ok |
| 2026-11-30T21:10:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25467 | ok |
| 2026-11-30T21:10:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 27698 | ok |
| 2026-11-30T21:10:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24557 | ok |
| 2026-11-30T21:10:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24125 | ok |
| 2026-11-30T21:10:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24207 | ok |
| 2026-11-30T21:10:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26213 | ok |
| 2026-11-30T21:10:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24123 | ok |
| 2026-11-30T21:10:08Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23762 | ok |
| 2026-11-30T21:10:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23596 | ok |
| 2026-11-30T21:10:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24586 | ok |
| 2026-11-30T21:10:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25192 | ok |
| 2026-11-30T21:10:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26059 | ok |
| 2026-11-30T21:10:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25100 | ok |
| 2026-11-30T21:10:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24427 | ok |
| 2026-11-30T21:10:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23612 | ok |
| 2026-11-30T21:10:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25451 | ok |
| 2026-11-30T21:10:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25765 | ok |
| 2026-11-30T21:10:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24706 | ok |
| 2026-11-30T21:10:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23265 | ok |
| 2026-11-30T21:10:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24356 | ok |
| 2026-11-30T21:10:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23066 | ok |
| 2026-11-30T21:10:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26184 | ok |
| 2026-11-30T21:10:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25713 | ok |
| 2026-11-30T21:10:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23012 | ok |
| 2026-11-30T21:10:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24494 | ok |
| 2026-11-30T21:10:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23405 | ok |
| 2026-11-30T21:10:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26000 | ok |
| 2026-11-30T21:10:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23106 | ok |
| 2026-11-30T21:10:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24955 | ok |
| 2026-11-30T21:10:39Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23031 | ok |
| 2026-11-30T21:10:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24247 | ok |
| 2026-11-30T21:10:41Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26436 | ok |
| 2026-11-30T21:10:43Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 27551 | ok |
| 2026-11-30T21:10:43Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24455 | ok |
| 2026-11-30T21:10:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24871 | ok |
| 2026-11-30T21:10:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24707 | ok |
| 2026-11-30T21:10:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23124 | ok |
| 2026-11-30T21:10:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24420 | ok |
| 2026-11-30T21:10:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25786 | ok |
| 2026-11-30T21:10:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23218 | ok |
| 2026-11-30T21:10:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25669 | ok |
| 2026-11-30T21:10:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25568 | ok |
| 2026-11-30T21:10:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23359 | ok |
| 2026-11-30T21:10:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25642 | ok |
| 2026-11-30T21:10:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25500 | ok |
| 2026-11-30T21:10:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26384 | ok |
| 2026-11-30T21:10:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25449 | ok |
| 2026-11-30T21:11:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23278 | ok |
| 2026-11-30T21:11:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25950 | ok |
| 2026-11-30T21:11:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23825 | ok |
| 2026-11-30T21:11:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25371 | ok |
| 2026-11-30T21:11:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25307 | ok |
| 2026-11-30T21:11:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25942 | ok |
| 2026-11-30T21:11:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25915 | ok |
| 2026-11-30T21:11:08Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26503 | ok |
| 2026-11-30T21:11:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24042 | ok |
| 2026-11-30T21:11:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25872 | ok |
| 2026-11-30T21:11:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 21207 | ok |
| 2026-11-30T21:11:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24569 | ok |
| 2026-11-30T21:11:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24955 | ok |
| 2026-11-30T21:11:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26981 | ok |
| 2026-11-30T21:11:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24367 | ok |
| 2026-11-30T21:11:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25338 | ok |
| 2026-11-30T21:11:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24664 | ok |
| 2026-11-30T21:11:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24891 | ok |
| 2026-11-30T21:11:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24631 | ok |
| 2026-11-30T21:11:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25645 | ok |
| 2026-11-30T21:11:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25946 | ok |
| 2026-11-30T21:11:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 22296 | ok |
| 2026-11-30T21:11:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25192 | ok |
| 2026-11-30T21:11:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24743 | ok |
| 2026-11-30T21:11:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26560 | ok |
| 2026-11-30T21:11:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25048 | ok |
| 2026-11-30T21:11:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24907 | ok |
| 2026-11-30T21:11:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23312 | ok |
| 2026-11-30T21:11:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25100 | ok |
| 2026-11-30T21:11:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24598 | ok |
| 2026-11-30T21:11:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26057 | ok |
| 2026-11-30T21:11:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24094 | ok |
| 2026-11-30T21:11:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23821 | ok |
| 2026-11-30T21:11:41Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24044 | ok |
| 2026-11-30T21:11:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25789 | ok |
| 2026-11-30T21:11:43Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24272 | ok |
| 2026-11-30T21:11:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24027 | ok |
| 2026-11-30T21:11:46Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24689 | ok |
| 2026-11-30T21:11:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25383 | ok |
| 2026-11-30T21:11:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25161 | ok |
| 2026-11-30T21:11:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24343 | ok |
| 2026-11-30T21:11:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25049 | ok |
| 2026-11-30T21:11:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24441 | ok |
| 2026-11-30T21:11:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25569 | ok |
| 2026-11-30T21:11:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25586 | ok |
| 2026-11-30T21:11:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23882 | ok |
| 2026-11-30T21:11:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25867 | ok |
| 2026-11-30T21:11:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24022 | ok |
| 2026-11-30T21:11:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24104 | ok |
| 2026-11-30T21:12:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25632 | ok |
| 2026-11-30T21:12:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25524 | ok |
| 2026-11-30T21:12:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23804 | ok |
| 2026-11-30T21:12:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24303 | ok |
| 2026-11-30T21:12:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24704 | ok |
| 2026-11-30T21:12:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23566 | ok |
| 2026-11-30T21:12:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25375 | ok |
| 2026-11-30T21:12:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23991 | ok |
| 2026-11-30T21:12:08Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25706 | ok |
| 2026-11-30T21:12:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25484 | ok |
| 2026-11-30T21:12:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 27044 | ok |
| 2026-11-30T21:12:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24285 | ok |
| 2026-11-30T21:12:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 22244 | ok |
| 2026-11-30T21:12:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23392 | ok |
| 2026-11-30T21:12:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24511 | ok |
| 2026-11-30T21:12:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25276 | ok |
| 2026-11-30T21:12:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26563 | ok |
| 2026-11-30T21:12:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25870 | ok |
| 2026-11-30T21:12:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24699 | ok |
| 2026-11-30T21:12:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24439 | ok |
| 2026-11-30T21:12:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25481 | ok |
| 2026-11-30T21:12:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25707 | ok |
| 2026-11-30T21:12:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24161 | ok |
| 2026-11-30T21:12:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25341 | ok |
| 2026-11-30T21:12:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23411 | ok |
| 2026-11-30T21:12:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25132 | ok |
| 2026-11-30T21:12:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24831 | ok |
| 2026-11-30T21:12:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23191 | ok |
| 2026-11-30T21:12:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24236 | ok |
| 2026-11-30T21:12:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26596 | ok |
| 2026-11-30T21:12:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25768 | ok |
| 2026-11-30T21:12:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26740 | ok |
| 2026-11-30T21:12:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23599 | ok |
| 2026-11-30T21:12:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26275 | ok |
| 2026-11-30T21:13:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24161 | ok |
| 2026-11-30T21:13:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23804 | ok |
| 2026-11-30T21:13:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24422 | ok |
| 2026-11-30T21:13:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26379 | ok |
| 2026-11-30T21:13:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 22816 | ok |
| 2026-11-30T21:13:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24148 | ok |
| 2026-11-30T21:13:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24139 | ok |
| 2026-11-30T21:13:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24556 | ok |
| 2026-11-30T21:13:39Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 27259 | ok |
| 2026-11-30T21:13:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 22617 | ok |
| 2026-11-30T21:13:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24841 | ok |
| 2026-11-30T21:13:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24398 | ok |
| 2026-11-30T21:13:46Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26005 | ok |
| 2026-11-30T21:13:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26581 | ok |
| 2026-11-30T21:13:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23628 | ok |
| 2026-11-30T21:13:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25359 | ok |
| 2026-11-30T21:13:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26452 | ok |
| 2026-11-30T21:13:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23419 | ok |
| 2026-11-30T21:13:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24278 | ok |
| 2026-11-30T21:13:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23844 | ok |
| 2026-11-30T21:13:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24250 | ok |
| 2026-11-30T21:13:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26557 | ok |
| 2026-11-30T21:13:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24425 | ok |
| 2026-11-30T21:13:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25097 | ok |
| 2026-11-30T21:14:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23696 | ok |
| 2026-11-30T21:14:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24662 | ok |
| 2026-11-30T21:14:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24333 | ok |
| 2026-11-30T21:14:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23054 | ok |
| 2026-11-30T21:14:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25360 | ok |
| 2026-11-30T21:14:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25032 | ok |
| 2026-11-30T21:14:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24938 | ok |
| 2026-11-30T21:14:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 22418 | ok |
| 2026-11-30T21:14:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25260 | ok |
| 2026-11-30T21:14:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 27665 | ok |
| 2026-11-30T21:14:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24079 | ok |
| 2026-11-30T21:14:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25850 | ok |
| 2026-11-30T21:14:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23682 | ok |
| 2026-11-30T21:14:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25219 | ok |
| 2026-11-30T21:14:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24750 | ok |
| 2026-11-30T21:14:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24618 | ok |
| 2026-11-30T21:14:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24739 | ok |
| 2026-11-30T21:14:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24926 | ok |
| 2026-11-30T21:14:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24776 | ok |
| 2026-11-30T21:14:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25942 | ok |
| 2026-11-30T21:14:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23880 | ok |
| 2026-11-30T21:14:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23922 | ok |
| 2026-11-30T21:14:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23930 | ok |
| 2026-11-30T21:14:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 22850 | ok |
| 2026-11-30T21:14:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25260 | ok |
| 2026-11-30T21:14:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23736 | ok |
| 2026-11-30T21:14:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23669 | ok |
| 2026-11-30T21:15:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25988 | ok |
| 2026-11-30T21:15:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24570 | ok |
| 2026-11-30T21:15:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24733 | ok |
| 2026-11-30T21:15:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24480 | ok |
| 2026-11-30T21:15:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 22535 | ok |
| 2026-11-30T21:15:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25322 | ok |
| 2026-11-30T21:15:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25149 | ok |
| 2026-11-30T21:15:41Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24158 | ok |
| 2026-11-30T21:15:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23773 | ok |
| 2026-11-30T21:15:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23801 | ok |
| 2026-11-30T21:15:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25091 | ok |
| 2026-11-30T21:16:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 27704 | ok |
| 2026-11-30T21:16:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25205 | ok |
| 2026-11-30T21:16:08Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24697 | ok |
| 2026-11-30T21:16:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26562 | ok |
| 2026-11-30T21:16:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24292 | ok |
| 2026-11-30T21:16:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25053 | ok |
| 2026-11-30T21:16:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25289 | ok |
| 2026-11-30T21:16:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25312 | ok |
| 2026-11-30T21:16:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23857 | ok |
| 2026-11-30T21:17:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23620 | ok |
| 2026-11-30T21:17:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 27670 | ok |
| 2026-11-30T21:17:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24191 | ok |
| 2026-11-30T21:17:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25355 | ok |
| 2026-11-30T21:17:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26312 | ok |
| 2026-11-30T21:17:39Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23896 | ok |
| 2026-11-30T21:17:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24582 | ok |
| 2026-11-30T21:17:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 22201 | ok |
| 2026-11-30T21:17:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24870 | ok |
| 2026-11-30T21:17:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24847 | ok |
| 2026-11-30T21:18:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26698 | ok |
| 2026-11-30T21:18:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26042 | ok |
| 2026-11-30T21:18:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25939 | ok |
| 2026-11-30T21:18:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26431 | ok |
| 2026-11-30T21:18:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25226 | ok |
| 2026-11-30T21:18:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25670 | ok |
| 2026-11-30T21:18:43Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25349 | ok |
| 2026-11-30T21:18:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 22731 | ok |
| 2026-11-30T21:18:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25400 | ok |
| 2026-11-30T21:18:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24200 | ok |
| 2026-11-30T21:19:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24631 | ok |
| 2026-11-30T21:19:08Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23203 | ok |
| 2026-11-30T21:19:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25152 | ok |
| 2026-11-30T21:19:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24657 | ok |
| 2026-11-30T21:19:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24825 | ok |
| 2026-11-30T21:19:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24699 | ok |
| 2026-11-30T21:19:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 22497 | ok |
| 2026-11-30T21:19:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23950 | ok |
| 2026-11-30T21:19:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25149 | ok |
| 2026-11-30T21:19:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25289 | ok |
| 2026-11-30T21:19:41Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25590 | ok |
| 2026-11-30T21:19:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25204 | ok |
| 2026-11-30T21:19:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23036 | ok |
| 2026-11-30T21:19:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24289 | ok |
| 2026-11-30T21:19:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24083 | ok |
| 2026-11-30T21:20:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24684 | ok |
| 2026-11-30T21:20:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24705 | ok |
| 2026-11-30T21:20:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25181 | ok |
| 2026-11-30T21:20:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24543 | ok |
| 2026-11-30T21:20:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 22885 | ok |
| 2026-11-30T21:20:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 22042 | ok |
| 2026-11-30T21:20:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24650 | ok |
| 2026-11-30T21:20:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25195 | ok |
| 2026-11-30T21:20:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24788 | ok |
| 2026-11-30T21:21:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25191 | ok |
| 2026-11-30T21:21:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24839 | ok |
| 2026-11-30T21:21:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25128 | ok |
| 2026-11-30T21:21:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24734 | ok |
| 2026-11-30T21:21:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25248 | ok |
| 2026-11-30T21:21:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23190 | ok |
| 2026-11-30T21:21:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23340 | ok |
| 2026-11-30T21:21:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23764 | ok |
| 2026-11-30T21:22:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 21784 | ok |
| 2026-11-30T21:22:08Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26285 | ok |
| 2026-11-30T21:22:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25409 | ok |
| 2026-11-30T21:22:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23801 | ok |
| 2026-11-30T21:22:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25323 | ok |
| 2026-11-30T21:22:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24529 | ok |
| 2026-11-30T21:22:41Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23675 | ok |
| 2026-11-30T21:22:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26269 | ok |
| 2026-11-30T21:23:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25322 | ok |
| 2026-11-30T21:23:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 21685 | ok |
| 2026-11-30T21:23:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25021 | ok |
| 2026-11-30T21:24:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24622 | ok |
| 2026-11-30T21:24:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24165 | ok |
| 2026-11-30T21:24:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24631 | ok |
| 2026-11-30T21:24:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26761 | ok |
| 2026-11-30T21:24:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24747 | ok |
| 2026-11-30T21:24:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24514 | ok |
| 2026-11-30T21:25:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24447 | ok |
| 2026-11-30T21:25:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26071 | ok |
| 2026-11-30T21:25:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23284 | ok |
| 2026-11-30T21:25:41Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23188 | ok |
| 2026-11-30T21:25:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24592 | ok |
| 2026-11-30T21:26:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23829 | ok |
| 2026-11-30T21:26:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23439 | ok |
| 2026-11-30T21:26:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25077 | ok |
| 2026-11-30T21:26:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23470 | ok |
| 2026-11-30T21:26:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26056 | ok |
| 2026-11-30T21:26:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23812 | ok |
| 2026-11-30T21:26:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24546 | ok |
| 2026-11-30T21:26:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24475 | ok |
| 2026-11-30T21:27:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24349 | ok |
| 2026-11-30T21:27:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24339 | ok |
| 2026-11-30T21:27:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 22909 | ok |
| 2026-11-30T21:27:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24627 | ok |
| 2026-11-30T21:27:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24777 | ok |
| 2026-11-30T21:27:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25526 | ok |
| 2026-11-30T21:27:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25717 | ok |
| 2026-11-30T21:27:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23846 | ok |
| 2026-11-30T21:27:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24881 | ok |
| 2026-11-30T21:27:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24897 | ok |
| 2026-11-30T21:27:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25468 | ok |
| 2026-11-30T21:27:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23537 | ok |
| 2026-11-30T21:27:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26100 | ok |
| 2026-11-30T21:27:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24788 | ok |
| 2026-11-30T21:27:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24871 | ok |
| 2026-11-30T21:27:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23851 | ok |
| 2026-11-30T21:27:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24768 | ok |
| 2026-11-30T21:27:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24052 | ok |
| 2026-11-30T21:27:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24643 | ok |
| 2026-11-30T21:28:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24458 | ok |
| 2026-11-30T21:28:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24154 | ok |
| 2026-11-30T21:28:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24587 | ok |
| 2026-11-30T21:28:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24183 | ok |
| 2026-11-30T21:28:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23237 | ok |
| 2026-11-30T21:28:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23462 | ok |
| 2026-11-30T21:28:08Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24812 | ok |
| 2026-11-30T21:28:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 22017 | ok |
| 2026-11-30T21:28:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25093 | ok |
| 2026-11-30T21:28:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24191 | ok |
| 2026-11-30T21:28:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26070 | ok |
| 2026-11-30T21:28:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23578 | ok |
| 2026-11-30T21:28:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24855 | ok |
| 2026-11-30T21:28:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23606 | ok |
| 2026-11-30T21:28:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24189 | ok |
| 2026-11-30T21:28:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24081 | ok |
| 2026-11-30T21:28:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24308 | ok |
| 2026-11-30T21:28:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24118 | ok |
| 2026-11-30T21:28:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25960 | ok |
| 2026-11-30T21:28:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 27572 | ok |
| 2026-11-30T21:28:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23939 | ok |
| 2026-11-30T21:28:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24500 | ok |
| 2026-11-30T21:28:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24912 | ok |
| 2026-11-30T21:28:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25070 | ok |
| 2026-11-30T21:28:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25135 | ok |
| 2026-11-30T21:28:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 22851 | ok |
| 2026-11-30T21:28:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23891 | ok |
| 2026-11-30T21:28:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23414 | ok |
| 2026-11-30T21:28:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24379 | ok |
| 2026-11-30T21:28:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25679 | ok |
| 2026-11-30T21:28:39Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24736 | ok |
| 2026-11-30T21:28:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24555 | ok |
| 2026-11-30T21:28:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23703 | ok |
| 2026-11-30T21:28:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24858 | ok |
| 2026-11-30T21:28:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24602 | ok |
| 2026-11-30T21:28:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24355 | ok |
| 2026-11-30T21:28:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24422 | ok |
| 2026-11-30T21:28:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23781 | ok |
| 2026-11-30T21:28:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25321 | ok |
| 2026-11-30T21:28:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25760 | ok |
| 2026-11-30T21:28:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24048 | ok |
| 2026-11-30T21:28:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26902 | ok |
| 2026-11-30T21:28:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25108 | ok |
| 2026-11-30T21:28:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26258 | ok |
| 2026-11-30T21:28:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 22872 | ok |
| 2026-11-30T21:28:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26309 | ok |
| 2026-11-30T21:28:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23072 | ok |
| 2026-11-30T21:29:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24377 | ok |
| 2026-11-30T21:29:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23842 | ok |
| 2026-11-30T21:29:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23358 | ok |
| 2026-11-30T21:29:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26931 | ok |
| 2026-11-30T21:29:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25903 | ok |
| 2026-11-30T21:29:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23725 | ok |
| 2026-11-30T21:29:08Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26565 | ok |
| 2026-11-30T21:29:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25965 | ok |
| 2026-11-30T21:29:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24866 | ok |
| 2026-11-30T21:29:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25316 | ok |
| 2026-11-30T21:29:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 26527 | ok |
| 2026-11-30T21:29:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24641 | ok |
| 2026-11-30T21:29:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24014 | ok |
| 2026-11-30T21:29:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25761 | ok |
| 2026-11-30T21:29:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24820 | ok |
| 2026-11-30T21:29:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25832 | ok |
| 2026-11-30T21:29:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25210 | ok |
| 2026-11-30T21:29:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25132 | ok |
| 2026-11-30T21:29:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24310 | ok |
| 2026-11-30T21:29:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23617 | ok |
| 2026-11-30T21:29:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25028 | ok |
| 2026-11-30T21:29:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24734 | ok |
| 2026-11-30T21:29:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24296 | ok |
| 2026-11-30T21:29:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25535 | ok |
| 2026-11-30T21:29:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23705 | ok |
| 2026-11-30T21:29:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25297 | ok |
| 2026-11-30T21:29:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24392 | ok |
| 2026-11-30T21:29:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25244 | ok |
| 2026-11-30T21:29:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25416 | ok |
| 2026-11-30T21:29:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24540 | ok |
| 2026-11-30T21:29:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25619 | ok |
| 2026-11-30T21:29:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25839 | ok |
| 2026-11-30T21:29:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24491 | ok |
| 2026-11-30T21:29:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 24519 | ok |
| 2026-11-30T21:29:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25210 | ok |
| 2026-11-30T21:29:39Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23017 | ok |
| 2026-11-30T21:29:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25952 | ok |
| 2026-11-30T21:29:41Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 25263 | ok |
| 2026-11-30T21:29:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 64 texts, rows e5) | model call | tokens 23745 | ok |
| 2026-11-30T21:29:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (document, 15 texts, rows e5) | model call | tokens 5687 | ok |
| 2026-11-30T21:29:43Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (query, 64 texts, rows e5) | model call | tokens 1701 | ok |
| 2026-11-30T21:29:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (query, 64 texts, rows e5) | model call | tokens 2008 | ok |
| 2026-11-30T21:29:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (query, 64 texts, rows e5) | model call | tokens 1939 | ok |
| 2026-11-30T21:29:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (query, 64 texts, rows e5) | model call | tokens 1530 | ok |
| 2026-11-30T21:29:46Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (query, 10 texts, rows e5) | model call | tokens 357 | ok |
| 2026-11-30T21:29:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21134 | ok |
| 2026-11-30T21:29:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20568 | ok |
| 2026-11-30T21:29:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20604 | ok |
| 2026-11-30T21:29:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21331 | ok |
| 2026-11-30T21:29:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22928 | ok |
| 2026-11-30T21:29:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20112 | ok |
| 2026-11-30T21:29:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20179 | ok |
| 2026-11-30T21:29:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19983 | ok |
| 2026-11-30T21:29:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22135 | ok |
| 2026-11-30T21:29:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20213 | ok |
| 2026-11-30T21:29:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19680 | ok |
| 2026-11-30T21:30:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19354 | ok |
| 2026-11-30T21:30:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20261 | ok |
| 2026-11-30T21:30:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20810 | ok |
| 2026-11-30T21:30:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21421 | ok |
| 2026-11-30T21:30:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20843 | ok |
| 2026-11-30T21:30:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20569 | ok |
| 2026-11-30T21:30:08Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19555 | ok |
| 2026-11-30T21:30:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21115 | ok |
| 2026-11-30T21:30:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21344 | ok |
| 2026-11-30T21:30:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20501 | ok |
| 2026-11-30T21:30:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19108 | ok |
| 2026-11-30T21:30:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20317 | ok |
| 2026-11-30T21:30:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19187 | ok |
| 2026-11-30T21:30:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21856 | ok |
| 2026-11-30T21:30:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21485 | ok |
| 2026-11-30T21:30:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19172 | ok |
| 2026-11-30T21:30:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20035 | ok |
| 2026-11-30T21:30:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19610 | ok |
| 2026-11-30T21:30:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21455 | ok |
| 2026-11-30T21:30:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19218 | ok |
| 2026-11-30T21:30:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20482 | ok |
| 2026-11-30T21:30:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19252 | ok |
| 2026-11-30T21:30:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19969 | ok |
| 2026-11-30T21:30:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22028 | ok |
| 2026-11-30T21:30:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22983 | ok |
| 2026-11-30T21:30:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20179 | ok |
| 2026-11-30T21:30:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20934 | ok |
| 2026-11-30T21:30:39Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20536 | ok |
| 2026-11-30T21:30:41Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18755 | ok |
| 2026-11-30T21:30:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20327 | ok |
| 2026-11-30T21:30:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21221 | ok |
| 2026-11-30T21:30:46Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19156 | ok |
| 2026-11-30T21:30:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21209 | ok |
| 2026-11-30T21:30:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21213 | ok |
| 2026-11-30T21:30:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19260 | ok |
| 2026-11-30T21:30:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21659 | ok |
| 2026-11-30T21:30:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21397 | ok |
| 2026-11-30T21:30:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22177 | ok |
| 2026-11-30T21:30:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21431 | ok |
| 2026-11-30T21:30:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19643 | ok |
| 2026-11-30T21:30:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21618 | ok |
| 2026-11-30T21:30:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19529 | ok |
| 2026-11-30T21:31:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20876 | ok |
| 2026-11-30T21:31:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21044 | ok |
| 2026-11-30T21:31:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21418 | ok |
| 2026-11-30T21:31:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21838 | ok |
| 2026-11-30T21:31:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21920 | ok |
| 2026-11-30T21:31:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20036 | ok |
| 2026-11-30T21:31:08Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21755 | ok |
| 2026-11-30T21:31:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 17675 | ok |
| 2026-11-30T21:31:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20704 | ok |
| 2026-11-30T21:31:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20729 | ok |
| 2026-11-30T21:31:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22265 | ok |
| 2026-11-30T21:31:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20213 | ok |
| 2026-11-30T21:31:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20946 | ok |
| 2026-11-30T21:31:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20442 | ok |
| 2026-11-30T21:31:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20670 | ok |
| 2026-11-30T21:31:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20453 | ok |
| 2026-11-30T21:31:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21476 | ok |
| 2026-11-30T21:31:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21192 | ok |
| 2026-11-30T21:31:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18407 | ok |
| 2026-11-30T21:31:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20821 | ok |
| 2026-11-30T21:31:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20671 | ok |
| 2026-11-30T21:31:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21717 | ok |
| 2026-11-30T21:31:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21016 | ok |
| 2026-11-30T21:31:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20573 | ok |
| 2026-11-30T21:31:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19726 | ok |
| 2026-11-30T21:31:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20849 | ok |
| 2026-11-30T21:31:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20306 | ok |
| 2026-11-30T21:31:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21502 | ok |
| 2026-11-30T21:31:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20051 | ok |
| 2026-11-30T21:31:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19955 | ok |
| 2026-11-30T21:31:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20319 | ok |
| 2026-11-30T21:31:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21236 | ok |
| 2026-11-30T21:31:46Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20071 | ok |
| 2026-11-30T21:31:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19854 | ok |
| 2026-11-30T21:31:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20799 | ok |
| 2026-11-30T21:31:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21439 | ok |
| 2026-11-30T21:31:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20801 | ok |
| 2026-11-30T21:31:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20377 | ok |
| 2026-11-30T21:31:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20852 | ok |
| 2026-11-30T21:31:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20218 | ok |
| 2026-11-30T21:31:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21099 | ok |
| 2026-11-30T21:31:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21360 | ok |
| 2026-11-30T21:32:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19834 | ok |
| 2026-11-30T21:32:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21371 | ok |
| 2026-11-30T21:32:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20249 | ok |
| 2026-11-30T21:32:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20232 | ok |
| 2026-11-30T21:32:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21016 | ok |
| 2026-11-30T21:32:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20805 | ok |
| 2026-11-30T21:32:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19991 | ok |
| 2026-11-30T21:32:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20430 | ok |
| 2026-11-30T21:32:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20363 | ok |
| 2026-11-30T21:32:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19482 | ok |
| 2026-11-30T21:32:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21103 | ok |
| 2026-11-30T21:32:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20235 | ok |
| 2026-11-30T21:32:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21271 | ok |
| 2026-11-30T21:32:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21349 | ok |
| 2026-11-30T21:32:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22621 | ok |
| 2026-11-30T21:32:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20228 | ok |
| 2026-11-30T21:32:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18268 | ok |
| 2026-11-30T21:32:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19648 | ok |
| 2026-11-30T21:32:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20356 | ok |
| 2026-11-30T21:32:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20879 | ok |
| 2026-11-30T21:32:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22093 | ok |
| 2026-11-30T21:32:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21599 | ok |
| 2026-11-30T21:32:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20642 | ok |
| 2026-11-30T21:32:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20348 | ok |
| 2026-11-30T21:32:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21079 | ok |
| 2026-11-30T21:32:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21229 | ok |
| 2026-11-30T21:32:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20054 | ok |
| 2026-11-30T21:32:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20984 | ok |
| 2026-11-30T21:32:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19307 | ok |
| 2026-11-30T21:32:41Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20776 | ok |
| 2026-11-30T21:32:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20650 | ok |
| 2026-11-30T21:32:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19185 | ok |
| 2026-11-30T21:32:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20402 | ok |
| 2026-11-30T21:32:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21962 | ok |
| 2026-11-30T21:32:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21256 | ok |
| 2026-11-30T21:32:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22267 | ok |
| 2026-11-30T21:32:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19821 | ok |
| 2026-11-30T21:32:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21730 | ok |
| 2026-11-30T21:32:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20114 | ok |
| 2026-11-30T21:32:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19621 | ok |
| 2026-11-30T21:32:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20212 | ok |
| 2026-11-30T21:33:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21680 | ok |
| 2026-11-30T21:33:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18959 | ok |
| 2026-11-30T21:33:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19895 | ok |
| 2026-11-30T21:33:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19784 | ok |
| 2026-11-30T21:33:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20305 | ok |
| 2026-11-30T21:33:08Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22661 | ok |
| 2026-11-30T21:33:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18647 | ok |
| 2026-11-30T21:33:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20342 | ok |
| 2026-11-30T21:33:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20293 | ok |
| 2026-11-30T21:33:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21618 | ok |
| 2026-11-30T21:33:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22395 | ok |
| 2026-11-30T21:33:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19584 | ok |
| 2026-11-30T21:33:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21082 | ok |
| 2026-11-30T21:33:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22129 | ok |
| 2026-11-30T21:33:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19373 | ok |
| 2026-11-30T21:33:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20044 | ok |
| 2026-11-30T21:33:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20041 | ok |
| 2026-11-30T21:33:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19728 | ok |
| 2026-11-30T21:33:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21650 | ok |
| 2026-11-30T21:33:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20603 | ok |
| 2026-11-30T21:33:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20825 | ok |
| 2026-11-30T21:33:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19683 | ok |
| 2026-11-30T21:33:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20402 | ok |
| 2026-11-30T21:33:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20322 | ok |
| 2026-11-30T21:33:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19166 | ok |
| 2026-11-30T21:33:41Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21073 | ok |
| 2026-11-30T21:33:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20689 | ok |
| 2026-11-30T21:33:43Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20613 | ok |
| 2026-11-30T21:33:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18641 | ok |
| 2026-11-30T21:33:46Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21051 | ok |
| 2026-11-30T21:33:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22811 | ok |
| 2026-11-30T21:33:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20200 | ok |
| 2026-11-30T21:33:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21331 | ok |
| 2026-11-30T21:33:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19670 | ok |
| 2026-11-30T21:33:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20942 | ok |
| 2026-11-30T21:33:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20595 | ok |
| 2026-11-30T21:33:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20535 | ok |
| 2026-11-30T21:34:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20494 | ok |
| 2026-11-30T21:34:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21031 | ok |
| 2026-11-30T21:34:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20133 | ok |
| 2026-11-30T21:34:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21679 | ok |
| 2026-11-30T21:34:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19888 | ok |
| 2026-11-30T21:34:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19753 | ok |
| 2026-11-30T21:34:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20039 | ok |
| 2026-11-30T21:34:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18751 | ok |
| 2026-11-30T21:34:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20952 | ok |
| 2026-11-30T21:34:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19681 | ok |
| 2026-11-30T21:34:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19639 | ok |
| 2026-11-30T21:34:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21620 | ok |
| 2026-11-30T21:34:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20021 | ok |
| 2026-11-30T21:34:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20342 | ok |
| 2026-11-30T21:34:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20259 | ok |
| 2026-11-30T21:34:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18992 | ok |
| 2026-11-30T21:34:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20881 | ok |
| 2026-11-30T21:34:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21148 | ok |
| 2026-11-30T21:34:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20021 | ok |
| 2026-11-30T21:34:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19998 | ok |
| 2026-11-30T21:34:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19725 | ok |
| 2026-11-30T21:34:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20996 | ok |
| 2026-11-30T21:34:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 23088 | ok |
| 2026-11-30T21:34:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20932 | ok |
| 2026-11-30T21:34:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20311 | ok |
| 2026-11-30T21:34:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21987 | ok |
| 2026-11-30T21:34:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19916 | ok |
| 2026-11-30T21:34:43Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20526 | ok |
| 2026-11-30T21:34:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21321 | ok |
| 2026-11-30T21:34:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20734 | ok |
| 2026-11-30T21:34:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19724 | ok |
| 2026-11-30T21:34:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19774 | ok |
| 2026-11-30T21:34:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22925 | ok |
| 2026-11-30T21:34:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20232 | ok |
| 2026-11-30T21:34:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20934 | ok |
| 2026-11-30T21:34:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21614 | ok |
| 2026-11-30T21:34:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19760 | ok |
| 2026-11-30T21:34:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20682 | ok |
| 2026-11-30T21:34:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18332 | ok |
| 2026-11-30T21:35:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20662 | ok |
| 2026-11-30T21:35:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20707 | ok |
| 2026-11-30T21:35:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22407 | ok |
| 2026-11-30T21:35:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21433 | ok |
| 2026-11-30T21:35:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21608 | ok |
| 2026-11-30T21:35:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21856 | ok |
| 2026-11-30T21:35:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20733 | ok |
| 2026-11-30T21:35:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21289 | ok |
| 2026-11-30T21:35:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20837 | ok |
| 2026-11-30T21:35:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18847 | ok |
| 2026-11-30T21:35:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21204 | ok |
| 2026-11-30T21:35:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19961 | ok |
| 2026-11-30T21:35:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20247 | ok |
| 2026-11-30T21:35:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19245 | ok |
| 2026-11-30T21:35:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20787 | ok |
| 2026-11-30T21:35:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20313 | ok |
| 2026-11-30T21:35:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20471 | ok |
