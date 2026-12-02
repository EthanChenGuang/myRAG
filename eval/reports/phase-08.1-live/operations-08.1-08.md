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
| 2026-11-30T21:35:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20551 | ok |
| 2026-11-30T21:35:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18553 | ok |
| 2026-11-30T21:35:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20034 | ok |
| 2026-11-30T21:35:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20614 | ok |
| 2026-11-30T21:35:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21029 | ok |
| 2026-11-30T21:35:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21539 | ok |
| 2026-11-30T21:35:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21224 | ok |
| 2026-11-30T21:35:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19045 | ok |
| 2026-11-30T21:35:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20292 | ok |
| 2026-11-30T21:35:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19936 | ok |
| 2026-11-30T21:35:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20526 | ok |
| 2026-11-30T21:35:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20505 | ok |
| 2026-11-30T21:35:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21105 | ok |
| 2026-11-30T21:35:39Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20331 | ok |
| 2026-11-30T21:35:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18812 | ok |
| 2026-11-30T21:35:41Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18304 | ok |
| 2026-11-30T21:35:43Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20455 | ok |
| 2026-11-30T21:35:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21078 | ok |
| 2026-11-30T21:35:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20500 | ok |
| 2026-11-30T21:35:46Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20831 | ok |
| 2026-11-30T21:35:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20584 | ok |
| 2026-11-30T21:35:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20711 | ok |
| 2026-11-30T21:35:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20517 | ok |
| 2026-11-30T21:35:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21342 | ok |
| 2026-11-30T21:35:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19030 | ok |
| 2026-11-30T21:35:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19527 | ok |
| 2026-11-30T21:35:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19826 | ok |
| 2026-11-30T21:35:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18202 | ok |
| 2026-11-30T21:35:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21760 | ok |
| 2026-11-30T21:35:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20935 | ok |
| 2026-11-30T21:36:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20016 | ok |
| 2026-11-30T21:36:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21198 | ok |
| 2026-11-30T21:36:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20534 | ok |
| 2026-11-30T21:36:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19837 | ok |
| 2026-11-30T21:36:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21870 | ok |
| 2026-11-30T21:36:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21297 | ok |
| 2026-11-30T21:36:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18003 | ok |
| 2026-11-30T21:36:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20686 | ok |
| 2026-11-30T21:36:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20458 | ok |
| 2026-11-30T21:36:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20142 | ok |
| 2026-11-30T21:36:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20448 | ok |
| 2026-11-30T21:36:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22088 | ok |
| 2026-11-30T21:36:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20443 | ok |
| 2026-11-30T21:36:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20588 | ok |
| 2026-11-30T21:36:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20300 | ok |
| 2026-11-30T21:36:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21691 | ok |
| 2026-11-30T21:36:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19390 | ok |
| 2026-11-30T21:36:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19489 | ok |
| 2026-11-30T21:36:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20385 | ok |
| 2026-11-30T21:36:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19772 | ok |
| 2026-11-30T21:36:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19776 | ok |
| 2026-11-30T21:36:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20824 | ok |
| 2026-11-30T21:36:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19470 | ok |
| 2026-11-30T21:36:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21510 | ok |
| 2026-11-30T21:36:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19913 | ok |
| 2026-11-30T21:36:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20428 | ok |
| 2026-11-30T21:36:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20335 | ok |
| 2026-11-30T21:36:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20215 | ok |
| 2026-11-30T21:36:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20315 | ok |
| 2026-11-30T21:36:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19091 | ok |
| 2026-11-30T21:36:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20502 | ok |
| 2026-11-30T21:36:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20784 | ok |
| 2026-11-30T21:36:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21327 | ok |
| 2026-11-30T21:36:39Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21169 | ok |
| 2026-11-30T21:36:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19848 | ok |
| 2026-11-30T21:36:41Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21260 | ok |
| 2026-11-30T21:36:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20678 | ok |
| 2026-11-30T21:36:43Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21323 | ok |
| 2026-11-30T21:36:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19614 | ok |
| 2026-11-30T21:36:46Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21819 | ok |
| 2026-11-30T21:36:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20819 | ok |
| 2026-11-30T21:36:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20821 | ok |
| 2026-11-30T21:36:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19417 | ok |
| 2026-11-30T21:36:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20618 | ok |
| 2026-11-30T21:36:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20047 | ok |
| 2026-11-30T21:36:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20454 | ok |
| 2026-11-30T21:36:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20092 | ok |
| 2026-11-30T21:36:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20291 | ok |
| 2026-11-30T21:36:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20842 | ok |
| 2026-11-30T21:36:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20151 | ok |
| 2026-11-30T21:37:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19092 | ok |
| 2026-11-30T21:37:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19657 | ok |
| 2026-11-30T21:37:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20848 | ok |
| 2026-11-30T21:37:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18328 | ok |
| 2026-11-30T21:37:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20807 | ok |
| 2026-11-30T21:37:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20105 | ok |
| 2026-11-30T21:37:08Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21902 | ok |
| 2026-11-30T21:37:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19549 | ok |
| 2026-11-30T21:37:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20551 | ok |
| 2026-11-30T21:37:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19548 | ok |
| 2026-11-30T21:37:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20253 | ok |
| 2026-11-30T21:37:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19838 | ok |
| 2026-11-30T21:37:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20123 | ok |
| 2026-11-30T21:37:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19848 | ok |
| 2026-11-30T21:37:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21552 | ok |
| 2026-11-30T21:37:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22668 | ok |
| 2026-11-30T21:37:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20071 | ok |
| 2026-11-30T21:37:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20378 | ok |
| 2026-11-30T21:37:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20706 | ok |
| 2026-11-30T21:37:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20826 | ok |
| 2026-11-30T21:37:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20640 | ok |
| 2026-11-30T21:37:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19148 | ok |
| 2026-11-30T21:37:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19665 | ok |
| 2026-11-30T21:37:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19819 | ok |
| 2026-11-30T21:37:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19943 | ok |
| 2026-11-30T21:37:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21466 | ok |
| 2026-11-30T21:37:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20433 | ok |
| 2026-11-30T21:37:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20455 | ok |
| 2026-11-30T21:37:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19590 | ok |
| 2026-11-30T21:37:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20398 | ok |
| 2026-11-30T21:37:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20448 | ok |
| 2026-11-30T21:37:39Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20247 | ok |
| 2026-11-30T21:37:41Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20469 | ok |
| 2026-11-30T21:37:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19686 | ok |
| 2026-11-30T21:37:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21461 | ok |
| 2026-11-30T21:37:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21602 | ok |
| 2026-11-30T21:37:46Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19851 | ok |
| 2026-11-30T21:37:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22631 | ok |
| 2026-11-30T21:37:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21075 | ok |
| 2026-11-30T21:37:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21878 | ok |
| 2026-11-30T21:37:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19229 | ok |
| 2026-11-30T21:37:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21857 | ok |
| 2026-11-30T21:37:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18943 | ok |
| 2026-11-30T21:37:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19915 | ok |
| 2026-11-30T21:37:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20049 | ok |
| 2026-11-30T21:37:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19314 | ok |
| 2026-11-30T21:37:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22273 | ok |
| 2026-11-30T21:38:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21585 | ok |
| 2026-11-30T21:38:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19866 | ok |
| 2026-11-30T21:38:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 22176 | ok |
| 2026-11-30T21:38:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21687 | ok |
| 2026-11-30T21:38:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21041 | ok |
| 2026-11-30T21:38:08Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20885 | ok |
| 2026-11-30T21:38:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21871 | ok |
| 2026-11-30T21:38:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20592 | ok |
| 2026-11-30T21:38:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19930 | ok |
| 2026-11-30T21:38:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21014 | ok |
| 2026-11-30T21:38:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20730 | ok |
| 2026-11-30T21:38:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21564 | ok |
| 2026-11-30T21:38:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21191 | ok |
| 2026-11-30T21:38:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20640 | ok |
| 2026-11-30T21:38:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20231 | ok |
| 2026-11-30T21:38:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19529 | ok |
| 2026-11-30T21:38:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20643 | ok |
| 2026-11-30T21:38:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20698 | ok |
| 2026-11-30T21:38:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20151 | ok |
| 2026-11-30T21:38:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21148 | ok |
| 2026-11-30T21:38:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19390 | ok |
| 2026-11-30T21:38:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21481 | ok |
| 2026-11-30T21:38:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20165 | ok |
| 2026-11-30T21:38:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21089 | ok |
| 2026-11-30T21:38:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20845 | ok |
| 2026-11-30T21:38:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20474 | ok |
| 2026-11-30T21:38:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21086 | ok |
| 2026-11-30T21:38:39Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21333 | ok |
| 2026-11-30T21:38:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20239 | ok |
| 2026-11-30T21:38:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20678 | ok |
| 2026-11-30T21:38:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21095 | ok |
| 2026-11-30T21:38:46Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 18856 | ok |
| 2026-11-30T21:38:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 21431 | ok |
| 2026-11-30T21:38:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 20783 | ok |
| 2026-11-30T21:38:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 64 texts, rows e5) | model call | tokens 19830 | ok |
| 2026-11-30T21:38:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (document, 15 texts, rows e5) | model call | tokens 4786 | ok |
| 2026-11-30T21:38:51Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (query, 64 texts, rows e4) | model call | tokens 1893 | ok |
| 2026-11-30T21:38:52Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (query, 64 texts, rows e4) | model call | tokens 2200 | ok |
| 2026-11-30T21:38:53Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (query, 64 texts, rows e4) | model call | tokens 2131 | ok |
| 2026-11-30T21:38:55Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (query, 64 texts, rows e4) | model call | tokens 1722 | ok |
| 2026-11-30T21:38:56Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (query, 10 texts, rows e4) | model call | tokens 387 | ok |
| 2026-11-30T21:38:59Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21262 | ok |
| 2026-11-30T21:39:07Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20696 | ok |
| 2026-11-30T21:39:09Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20732 | ok |
| 2026-11-30T21:39:12Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21459 | ok |
| 2026-11-30T21:39:17Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 23056 | ok |
| 2026-11-30T21:39:22Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20240 | ok |
| 2026-11-30T21:39:28Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20307 | ok |
| 2026-11-30T21:39:30Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20111 | ok |
| 2026-11-30T21:39:33Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22263 | ok |
| 2026-11-30T21:39:36Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20341 | ok |
| 2026-11-30T21:39:42Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19808 | ok |
| 2026-11-30T21:39:47Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19482 | ok |
| 2026-11-30T21:39:51Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20389 | ok |
| 2026-11-30T21:39:54Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20938 | ok |
| 2026-11-30T21:40:00Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21549 | ok |
| 2026-11-30T21:40:05Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20970 | ok |
| 2026-11-30T21:40:10Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20697 | ok |
| 2026-11-30T21:40:12Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19683 | ok |
| 2026-11-30T21:40:15Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21243 | ok |
| 2026-11-30T21:40:18Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21472 | ok |
| 2026-11-30T21:40:23Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20629 | ok |
| 2026-11-30T21:40:26Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19236 | ok |
| 2026-11-30T21:40:30Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20445 | ok |
| 2026-11-30T21:40:33Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19311 | ok |
| 2026-11-30T21:40:36Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21984 | ok |
| 2026-11-30T21:40:39Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21613 | ok |
| 2026-11-30T21:40:43Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19300 | ok |
| 2026-11-30T21:40:48Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20163 | ok |
| 2026-11-30T21:40:51Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19738 | ok |
| 2026-11-30T21:40:57Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21583 | ok |
| 2026-11-30T21:41:01Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19346 | ok |
| 2026-11-30T21:41:07Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20610 | ok |
| 2026-11-30T21:41:10Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19380 | ok |
| 2026-11-30T21:41:15Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20097 | ok |
| 2026-11-30T21:41:16Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22156 | ok |
| 2026-11-30T21:41:19Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 23111 | ok |
| 2026-11-30T21:41:21Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20307 | ok |
| 2026-11-30T21:41:25Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21062 | ok |
| 2026-11-30T21:41:28Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20664 | ok |
| 2026-11-30T21:41:32Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 18879 | ok |
| 2026-11-30T21:41:39Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20455 | ok |
| 2026-11-30T21:41:42Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21349 | ok |
| 2026-11-30T21:41:43Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19284 | ok |
| 2026-11-30T21:41:46Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21337 | ok |
| 2026-11-30T21:41:49Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21341 | ok |
| 2026-11-30T21:41:53Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19388 | ok |
| 2026-11-30T21:41:57Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21787 | ok |
| 2026-11-30T21:42:00Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21525 | ok |
| 2026-11-30T21:42:04Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22305 | ok |
| 2026-11-30T21:42:05Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21559 | ok |
| 2026-11-30T21:42:08Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19754 | ok |
| 2026-11-30T21:42:13Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21746 | ok |
| 2026-11-30T21:42:16Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19657 | ok |
| 2026-11-30T21:42:18Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21004 | ok |
| 2026-11-30T21:42:23Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21172 | ok |
| 2026-11-30T21:42:25Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21546 | ok |
| 2026-11-30T21:42:30Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21966 | ok |
| 2026-11-30T21:42:35Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22048 | ok |
| 2026-11-30T21:42:38Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20164 | ok |
| 2026-11-30T21:42:39Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21883 | ok |
| 2026-11-30T21:42:43Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 17803 | ok |
| 2026-11-30T21:42:48Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20832 | ok |
| 2026-11-30T21:42:49Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20857 | ok |
| 2026-11-30T21:42:54Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22393 | ok |
| 2026-11-30T21:42:55Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20341 | ok |
| 2026-11-30T21:42:57Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21074 | ok |
| 2026-11-30T21:42:58Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20570 | ok |
| 2026-11-30T21:42:59Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20798 | ok |
| 2026-11-30T21:43:01Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20581 | ok |
| 2026-11-30T21:43:05Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21604 | ok |
| 2026-11-30T21:43:10Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21320 | ok |
| 2026-11-30T21:43:13Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 18535 | ok |
| 2026-11-30T21:43:18Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20949 | ok |
| 2026-11-30T21:43:22Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20799 | ok |
| 2026-11-30T21:43:27Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21845 | ok |
| 2026-11-30T21:43:28Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21143 | ok |
| 2026-11-30T21:43:33Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20701 | ok |
| 2026-11-30T21:43:38Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19854 | ok |
| 2026-11-30T21:43:43Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20976 | ok |
| 2026-11-30T21:43:48Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20434 | ok |
| 2026-11-30T21:43:52Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21630 | ok |
| 2026-11-30T21:43:54Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20179 | ok |
| 2026-11-30T21:44:00Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20083 | ok |
| 2026-11-30T21:44:01Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20447 | ok |
| 2026-11-30T21:44:06Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21364 | ok |
| 2026-11-30T21:44:07Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20199 | ok |
| 2026-11-30T21:44:08Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19982 | ok |
| 2026-11-30T21:44:12Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20927 | ok |
| 2026-11-30T21:44:15Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21567 | ok |
| 2026-11-30T21:44:18Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20929 | ok |
| 2026-11-30T21:44:22Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20505 | ok |
| 2026-11-30T21:44:24Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20980 | ok |
| 2026-11-30T21:44:26Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20346 | ok |
| 2026-11-30T21:44:28Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21227 | ok |
| 2026-11-30T21:44:31Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21488 | ok |
| 2026-11-30T21:44:32Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19962 | ok |
| 2026-11-30T21:44:36Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21499 | ok |
| 2026-11-30T21:44:44Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20377 | ok |
| 2026-11-30T21:44:45Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20360 | ok |
| 2026-11-30T21:44:47Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21144 | ok |
| 2026-11-30T21:44:50Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20933 | ok |
| 2026-11-30T21:44:53Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20119 | ok |
| 2026-11-30T21:44:55Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20558 | ok |
| 2026-11-30T21:45:00Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20491 | ok |
| 2026-11-30T21:45:02Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19610 | ok |
| 2026-11-30T21:45:07Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21231 | ok |
| 2026-11-30T21:45:08Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20363 | ok |
| 2026-11-30T21:45:15Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21399 | ok |
| 2026-11-30T21:45:16Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21477 | ok |
| 2026-11-30T21:45:21Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22749 | ok |
| 2026-11-30T21:45:22Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20356 | ok |
| 2026-11-30T21:45:27Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 18396 | ok |
| 2026-11-30T21:45:31Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19776 | ok |
| 2026-11-30T21:45:35Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20484 | ok |
| 2026-11-30T21:45:36Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21007 | ok |
| 2026-11-30T21:45:40Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22221 | ok |
| 2026-11-30T21:45:45Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21727 | ok |
| 2026-11-30T21:45:47Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20770 | ok |
| 2026-11-30T21:45:50Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20476 | ok |
| 2026-11-30T21:45:55Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21207 | ok |
| 2026-11-30T21:45:57Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21357 | ok |
| 2026-11-30T21:46:02Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20182 | ok |
| 2026-11-30T21:46:03Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21078 | ok |
| 2026-11-30T21:46:06Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19435 | ok |
| 2026-11-30T21:46:10Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20904 | ok |
| 2026-11-30T21:46:14Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20778 | ok |
| 2026-11-30T21:46:18Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19313 | ok |
| 2026-11-30T21:46:22Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20530 | ok |
| 2026-11-30T21:46:25Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22090 | ok |
| 2026-11-30T21:46:26Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21384 | ok |
| 2026-11-30T21:46:29Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22395 | ok |
| 2026-11-30T21:46:33Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19949 | ok |
| 2026-11-30T21:46:38Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21858 | ok |
| 2026-11-30T21:46:41Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20242 | ok |
| 2026-11-30T21:46:44Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19749 | ok |
| 2026-11-30T21:46:45Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20340 | ok |
| 2026-11-30T21:46:48Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21808 | ok |
| 2026-11-30T21:46:50Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19087 | ok |
| 2026-11-30T21:46:51Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20023 | ok |
| 2026-11-30T21:46:53Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19912 | ok |
| 2026-11-30T21:46:56Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20433 | ok |
| 2026-11-30T21:46:59Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22782 | ok |
| 2026-11-30T21:47:02Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 18775 | ok |
| 2026-11-30T21:47:06Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20470 | ok |
| 2026-11-30T21:47:10Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20421 | ok |
| 2026-11-30T21:47:13Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21746 | ok |
| 2026-11-30T21:47:17Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22523 | ok |
| 2026-11-30T21:47:21Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19712 | ok |
| 2026-11-30T21:47:24Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21210 | ok |
| 2026-11-30T21:47:27Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22257 | ok |
| 2026-11-30T21:47:28Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19501 | ok |
| 2026-11-30T21:47:29Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20172 | ok |
| 2026-11-30T21:47:30Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20169 | ok |
| 2026-11-30T21:47:34Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19856 | ok |
| 2026-11-30T21:47:36Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21778 | ok |
| 2026-11-30T21:47:41Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20731 | ok |
| 2026-11-30T21:47:44Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20953 | ok |
| 2026-11-30T21:47:45Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19811 | ok |
| 2026-11-30T21:47:47Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20530 | ok |
| 2026-11-30T21:47:49Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20450 | ok |
| 2026-11-30T21:47:50Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19294 | ok |
| 2026-11-30T21:47:51Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21201 | ok |
| 2026-11-30T21:47:55Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20817 | ok |
| 2026-11-30T21:47:56Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20741 | ok |
| 2026-11-30T21:47:58Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 18769 | ok |
| 2026-11-30T21:48:02Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21179 | ok |
| 2026-11-30T21:48:05Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22939 | ok |
| 2026-11-30T21:48:09Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20328 | ok |
| 2026-11-30T21:48:13Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21459 | ok |
| 2026-11-30T21:48:17Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19798 | ok |
| 2026-11-30T21:48:21Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21070 | ok |
| 2026-11-30T21:48:24Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20723 | ok |
| 2026-11-30T21:48:29Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20663 | ok |
| 2026-11-30T21:48:34Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20622 | ok |
| 2026-11-30T21:48:38Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21159 | ok |
| 2026-11-30T21:48:43Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20261 | ok |
| 2026-11-30T21:48:48Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21807 | ok |
| 2026-11-30T21:48:52Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20016 | ok |
| 2026-11-30T21:48:54Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19881 | ok |
| 2026-11-30T21:48:59Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20167 | ok |
| 2026-11-30T21:49:02Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 18879 | ok |
| 2026-11-30T21:49:07Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21080 | ok |
| 2026-11-30T21:49:11Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19809 | ok |
| 2026-11-30T21:49:12Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19767 | ok |
| 2026-11-30T21:49:13Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21748 | ok |
| 2026-11-30T21:49:15Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20149 | ok |
| 2026-11-30T21:49:19Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20470 | ok |
| 2026-11-30T21:49:20Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20387 | ok |
| 2026-11-30T21:49:25Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19120 | ok |
| 2026-11-30T21:49:26Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21009 | ok |
| 2026-11-30T21:49:27Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21276 | ok |
| 2026-11-30T21:49:28Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20149 | ok |
| 2026-11-30T21:49:31Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20126 | ok |
| 2026-11-30T21:49:32Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19853 | ok |
| 2026-11-30T21:49:33Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21124 | ok |
| 2026-11-30T21:49:36Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 23216 | ok |
| 2026-11-30T21:49:41Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21060 | ok |
| 2026-11-30T21:49:47Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20439 | ok |
| 2026-11-30T21:49:51Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22115 | ok |
| 2026-11-30T21:49:56Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20044 | ok |
| 2026-11-30T21:49:57Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20654 | ok |
| 2026-11-30T21:49:59Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21449 | ok |
| 2026-11-30T21:50:02Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20862 | ok |
| 2026-11-30T21:50:05Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19852 | ok |
| 2026-11-30T21:50:06Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19902 | ok |
| 2026-11-30T21:50:09Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 23053 | ok |
| 2026-11-30T21:50:10Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20360 | ok |
| 2026-11-30T21:50:15Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21062 | ok |
| 2026-11-30T21:50:19Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21742 | ok |
| 2026-11-30T21:50:21Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19888 | ok |
| 2026-11-30T21:50:22Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20810 | ok |
| 2026-11-30T21:50:25Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 18460 | ok |
| 2026-11-30T21:50:29Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20790 | ok |
| 2026-11-30T21:50:33Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20835 | ok |
| 2026-11-30T21:50:38Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22535 | ok |
| 2026-11-30T21:50:39Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21561 | ok |
| 2026-11-30T21:50:42Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21736 | ok |
| 2026-11-30T21:50:46Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21984 | ok |
| 2026-11-30T21:50:47Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20861 | ok |
| 2026-11-30T21:50:49Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21417 | ok |
| 2026-11-30T21:50:51Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20965 | ok |
| 2026-11-30T21:50:58Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 18975 | ok |
| 2026-11-30T21:51:00Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21332 | ok |
| 2026-11-30T21:51:03Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20089 | ok |
| 2026-11-30T21:51:08Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20375 | ok |
| 2026-11-30T21:51:09Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19373 | ok |
| 2026-11-30T21:51:10Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20915 | ok |
| 2026-11-30T21:51:13Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20441 | ok |
| 2026-11-30T21:51:14Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20598 | ok |
| 2026-11-30T21:51:17Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20679 | ok |
| 2026-11-30T21:51:18Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 18681 | ok |
| 2026-11-30T21:51:24Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20162 | ok |
| 2026-11-30T21:51:27Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20742 | ok |
| 2026-11-30T21:51:28Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21157 | ok |
| 2026-11-30T21:51:32Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21661 | ok |
| 2026-11-30T21:51:35Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21352 | ok |
| 2026-11-30T21:51:39Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19173 | ok |
| 2026-11-30T21:51:40Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20420 | ok |
| 2026-11-30T21:51:43Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20064 | ok |
| 2026-11-30T21:51:46Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20654 | ok |
| 2026-11-30T21:51:50Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20633 | ok |
| 2026-11-30T21:51:52Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21233 | ok |
| 2026-11-30T21:51:56Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20459 | ok |
| 2026-11-30T21:52:01Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 18940 | ok |
| 2026-11-30T21:52:05Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 18432 | ok |
| 2026-11-30T21:52:10Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20583 | ok |
| 2026-11-30T21:52:14Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21206 | ok |
| 2026-11-30T21:52:18Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20628 | ok |
| 2026-11-30T21:52:22Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20959 | ok |
| 2026-11-30T21:52:27Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20712 | ok |
| 2026-11-30T21:52:30Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20839 | ok |
| 2026-11-30T21:52:35Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20645 | ok |
| 2026-11-30T21:52:40Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21470 | ok |
| 2026-11-30T21:52:45Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19158 | ok |
| 2026-11-30T21:52:48Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19655 | ok |
| 2026-11-30T21:52:51Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19951 | ok |
| 2026-11-30T21:52:55Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 18330 | ok |
| 2026-11-30T21:52:59Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21888 | ok |
| 2026-11-30T21:53:02Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21063 | ok |
| 2026-11-30T21:53:05Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20144 | ok |
| 2026-11-30T21:53:08Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21326 | ok |
| 2026-11-30T21:53:12Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20662 | ok |
| 2026-11-30T21:53:15Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19965 | ok |
| 2026-11-30T21:53:17Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21998 | ok |
| 2026-11-30T21:53:20Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21425 | ok |
| 2026-11-30T21:53:23Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 18131 | ok |
| 2026-11-30T21:53:27Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20814 | ok |
| 2026-11-30T21:53:32Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20586 | ok |
| 2026-11-30T21:53:36Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20270 | ok |
| 2026-11-30T21:53:40Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20576 | ok |
| 2026-11-30T21:53:45Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22212 | ok |
| 2026-11-30T21:53:49Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20571 | ok |
| 2026-11-30T21:53:52Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20715 | ok |
| 2026-11-30T21:53:56Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20428 | ok |
| 2026-11-30T21:54:00Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21819 | ok |
| 2026-11-30T21:54:04Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19518 | ok |
| 2026-11-30T21:54:06Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19617 | ok |
| 2026-11-30T21:54:11Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20513 | ok |
| 2026-11-30T21:54:14Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19900 | ok |
| 2026-11-30T21:54:17Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19904 | ok |
| 2026-11-30T21:54:19Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20952 | ok |
| 2026-11-30T21:54:23Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19598 | ok |
| 2026-11-30T21:54:25Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21638 | ok |
| 2026-11-30T21:54:30Z | note | the H1 run stopped on an HTTP 521 from openrouter.ai (upstream unavailable) during M4 documents, after 18378 of 25305 M4 texts; M4 not resumed (taught stop point 1); default, M10, M2, M1 complete | model call | none | stopped |
| 2026-11-30T22:01:30Z | note | M4 resumed inside the same step 2 run on the owner's answer (a) of about 22:01Z; only texts without a stored vector are sent; counter limit 0.46 (1.85 less 1.39 spent), cap left 2.61 | model call | none | resumed |
| 2026-11-30T22:01:32Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20473 | ok |
| 2026-11-30T22:01:35Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20513 | ok |
| 2026-11-30T22:01:37Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21330 | ok |
| 2026-11-30T22:01:44Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20087 | ok |
| 2026-11-30T22:01:46Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20622 | ok |
| 2026-11-30T22:01:49Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20443 | ok |
| 2026-11-30T22:01:52Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20414 | ok |
| 2026-11-30T22:01:55Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20982 | ok |
| 2026-11-30T22:01:57Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21967 | ok |
| 2026-11-30T22:02:03Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21322 | ok |
| 2026-11-30T22:02:07Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19420 | ok |
| 2026-11-30T22:02:11Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21629 | ok |
| 2026-11-30T22:02:14Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20974 | ok |
| 2026-11-30T22:02:20Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19613 | ok |
| 2026-11-30T22:02:24Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22179 | ok |
| 2026-11-30T22:02:30Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22159 | ok |
| 2026-11-30T22:02:36Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20275 | ok |
| 2026-11-30T22:02:41Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19484 | ok |
| 2026-11-30T22:02:48Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21282 | ok |
| 2026-11-30T22:02:55Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20128 | ok |
| 2026-11-30T22:02:58Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20366 | ok |
| 2026-11-30T22:03:02Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20753 | ok |
| 2026-11-30T22:03:05Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20245 | ok |
| 2026-11-30T22:03:12Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20762 | ok |
| 2026-11-30T22:03:14Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19978 | ok |
| 2026-11-30T22:03:17Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19441 | ok |
| 2026-11-30T22:03:20Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19891 | ok |
| 2026-11-30T22:03:25Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20903 | ok |
| 2026-11-30T22:03:28Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 18724 | ok |
| 2026-11-30T22:03:34Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21662 | ok |
| 2026-11-30T22:03:36Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20042 | ok |
| 2026-11-30T22:03:44Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21889 | ok |
| 2026-11-30T22:03:47Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19956 | ok |
| 2026-11-30T22:03:54Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20448 | ok |
| 2026-11-30T22:04:00Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20048 | ok |
| 2026-11-30T22:04:02Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19687 | ok |
| 2026-11-30T22:04:10Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19955 | ok |
| 2026-11-30T22:04:16Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21248 | ok |
| 2026-11-30T22:04:19Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20504 | ok |
| 2026-11-30T22:04:25Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22668 | ok |
| 2026-11-30T22:04:28Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21817 | ok |
| 2026-11-30T22:04:31Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21214 | ok |
| 2026-11-30T22:04:37Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20954 | ok |
| 2026-11-30T22:04:44Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19864 | ok |
| 2026-11-30T22:04:46Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21741 | ok |
| 2026-11-30T22:04:49Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20401 | ok |
| 2026-11-30T22:04:53Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19567 | ok |
| 2026-11-30T22:04:55Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19158 | ok |
| 2026-11-30T22:04:58Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20780 | ok |
| 2026-11-30T22:05:04Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21727 | ok |
| 2026-11-30T22:05:11Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19855 | ok |
| 2026-11-30T22:05:17Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21021 | ok |
| 2026-11-30T22:05:23Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19875 | ok |
| 2026-11-30T22:05:29Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20589 | ok |
| 2026-11-30T22:05:31Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20879 | ok |
| 2026-11-30T22:05:38Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19881 | ok |
| 2026-11-30T22:05:44Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20619 | ok |
| 2026-11-30T22:05:46Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20223 | ok |
| 2026-11-30T22:05:52Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21595 | ok |
| 2026-11-30T22:05:55Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21128 | ok |
| 2026-11-30T22:05:58Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21071 | ok |
| 2026-11-30T22:06:00Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 23057 | ok |
| 2026-11-30T22:06:06Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21308 | ok |
| 2026-11-30T22:06:09Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21727 | ok |
| 2026-11-30T22:06:15Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19941 | ok |
| 2026-11-30T22:06:25Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20827 | ok |
| 2026-11-30T22:06:28Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19814 | ok |
| 2026-11-30T22:06:30Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20098 | ok |
| 2026-11-30T22:06:37Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19194 | ok |
| 2026-11-30T22:06:39Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20333 | ok |
| 2026-11-30T22:06:45Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 23084 | ok |
| 2026-11-30T22:06:47Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20572 | ok |
| 2026-11-30T22:06:50Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21576 | ok |
| 2026-11-30T22:06:53Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21814 | ok |
| 2026-11-30T22:06:55Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20845 | ok |
| 2026-11-30T22:06:58Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20733 | ok |
| 2026-11-30T22:07:00Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22854 | ok |
| 2026-11-30T22:07:06Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20707 | ok |
| 2026-11-30T22:07:12Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20924 | ok |
| 2026-11-30T22:07:14Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19825 | ok |
| 2026-11-30T22:07:17Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21421 | ok |
| 2026-11-30T22:07:22Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 23032 | ok |
| 2026-11-30T22:07:26Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20361 | ok |
| 2026-11-30T22:07:31Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 22019 | ok |
| 2026-11-30T22:07:37Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 20535 | ok |
| 2026-11-30T22:07:40Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 19848 | ok |
| 2026-11-30T22:07:43Z | POST | https://openrouter.ai/api/v1/embeddings model intfloat/multilingual-e5-large (document, 64 texts, rows e4) | model call | tokens 21432 | ok |
| 2026-11-30T22:07:54Z | note | the resumed M4 stopped on a second HTTP 521 from openrouter.ai after 23946 of 25305 M4 texts; not retried (owner's rule: stop on a second failure) | model call | none | stopped |
| 2026-11-30T22:11:08Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M1.jsonl.gz.part00 | 4f324b79be56608e6b50d6303fa2ec1cc0f7a479512d7e842eadeb73ee1580b2 | 200 |
| 2026-11-30T22:11:12Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M1.jsonl.gz.part01 | 974c2d41faa14986df17b20518e451d11f30c70fa0bae6d9c474ab0f7beb87a1 | 200 |
| 2026-11-30T22:11:17Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M1.jsonl.gz.part02 | e857fb5ecbcbdbc46e131a74405ae167ba7cfbaf1f5d1d7f71d66ecf3da293c0 | 200 |
| 2026-11-30T22:11:21Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M1.jsonl.gz.part03 | bc3f5fd16eaa0629fa7f67dc74311d60060c5bc75ef034d213dacbfcedfb81b0 | 200 |
| 2026-11-30T22:11:25Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M1.jsonl.gz.part04 | 2c6d40793b63874aca4294923a771db893865d8cfd84784d114c7e6c51717ff9 | 200 |
| 2026-11-30T22:11:29Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part00 | 2adfd52c960498f213b68d3bdec4f55b4dec166e5e0616fc39974cbbe816af0b | 200 |
| 2026-11-30T22:11:33Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part01 | 35fae5de63f6758bc1a12ceabc2d9597f6dba79022304bfa170985844e027f58 | 200 |
| 2026-11-30T22:11:37Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part02 | 033f7b7ad337158714072175e749f72db9d54905b96fb155a8bab1b8df9d8f4a | 200 |
| 2026-11-30T22:11:41Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part03 | ac247736070bab20e7d3ff06fbc64858f72bd70bfd67c62b5dcf50d52885be13 | 200 |
| 2026-11-30T22:11:45Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part04 | 5db3c7764d64869a4244c945569bcc8c18b92d459804863184246c83b0331f7b | 200 |
| 2026-11-30T22:11:47Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part05 | f4a247152ed0cc077b4e2bff5cb4734e9632c5ae2f0906e9ee36e12a43e6a83b | 200 |
| 2026-11-30T22:11:51Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M2.jsonl.gz.part00 | 102c6b2338d0540b7e5c204df889203fad1f60fc9f3e8568a9e93b340ef8e574 | 200 |
| 2026-11-30T22:11:55Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M2.jsonl.gz.part01 | 403f02862d55be638acb91e04b7e97d87acd15b1aa1a015a30ec23d0e19fe778 | 200 |
| 2026-11-30T22:12:00Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M2.jsonl.gz.part02 | 535914df502ca1afddf84c4bc290b155472439985d97316425884c6e995f0ee9 | 200 |
| 2026-11-30T22:12:03Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M2.jsonl.gz.part03 | 7cfdb5599288043d0f2cdd7433dc3727e18a17a810de27611d147977512d6a55 | 200 |
| 2026-11-30T22:12:07Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M4.jsonl.gz.part00 | 7416bb7d78d5208d48e07d2850f10ec029922452f3724cb729c85273d58edf1d | 200 |
| 2026-11-30T22:12:11Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M4.jsonl.gz.part01 | 3795eec91e59c4d5e363ceb9e029de7cd47f188bb9466846d58252f116eb9494 | 200 |
| 2026-11-30T22:12:16Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M4.jsonl.gz.part02 | 4942578224399099a9042eaf63e2e65c094e06acd051a71dd12c3a85e9d1bf88 | 200 |
| 2026-11-30T22:12:21Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M4.jsonl.gz.part03 | 22ef3dc47021cc4072d439ede5a935eb3232d0c44bc5367967887ea365e036b8 | 200 |
| 2026-11-30T22:12:24Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M4.jsonl.gz.part04 | 0b5020169af6c06f1c40f40f93bf32e03c94038623ad8027153845303e86a7b9 | 200 |
| 2026-11-30T22:12:25Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/README.txt | 4003bf27ff4ba3aa6ed31bc4517e6b55953d56df07ceceaec85b2107150e5e88 | 200 |
| 2026-11-30T22:12:25Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/SHA256SUMS | 1b93cc8c467f3e6f15ee7baaa1cf1e1ca253bdf0a4e6c236c7ebc33189b0587d | 200 |
| 2026-11-30T22:12:26Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/default-q.jsonl.gz | 95310dce15b982416cf615f2e0a0e33e0cbdcad7476bb4c2a6a5780723a07620 | 200 |
| 2026-11-30T22:12:27Z | POST | eval-artifacts/medical/phase-08.1/memory/vectors.v1/h1-scores.json | 01df88323cd46efd389bd83f338fcc574a78504926371d8280b57bca721a3b73 | 200 |
| 2026-11-30T22:12:35Z | POST | eval-artifacts/medical/phase-08.1/memory/scripts/h1_embed.v2.py | 305209f13537050dcfaec81ab758e064c2aad40b9e5a377f922824bbfe2166fd | 200 |
| 2026-11-30T22:12:36Z | POST | eval-artifacts/medical/phase-08.1/memory/scripts/h1_score.py | 2715ca52689d59000d4a2d4e405034b5ff7a2e73adce23991667dc06fe7aaaca | 200 |

Preparatory free reads of the private bucket by the orchestrator session on 2026-12-02, for plans 08.1-21 and 08.1-23: listings and downloads of `memory/`, `golden/` and the top-level lists. No step of label MEMORY (D-32); nothing written. The downloads of the fine-tune prefix in the same session belong to plan 08.1-15 and are not listed here.

| UTC time | call | kind | hash or rows | size | status |
|---|---|---|---|---|---|
| 2026-12-02T14:07:43Z | GET | eval-artifacts/medical/phase-08.1/memory/scripts/export_chunks.py | 3427f617e6780b25b0d02a28e8c74f974fb17e011bd67ff6f6a7107ffe6d3a9e | 200 |
| 2026-12-02T14:07:44Z | GET | eval-artifacts/medical/phase-08.1/memory/scripts/export_chunks.v2.py | 0b7402494bd5769a3d2fc0de30e546bd7af27571a849b10ce5afde6b249be39f | 200 |
| 2026-12-02T14:07:45Z | GET | eval-artifacts/medical/phase-08.1/memory/scripts/h1_embed.py | 21e31bde61906594f9fbbdccaa3645f836f0bd0f23a4fc90bea3fe1b6dacdb59 | 200 |
| 2026-12-02T14:07:45Z | GET | eval-artifacts/medical/phase-08.1/memory/scripts/h1_embed.v2.py | 305209f13537050dcfaec81ab758e064c2aad40b9e5a377f922824bbfe2166fd | 200 |
| 2026-12-02T14:07:46Z | GET | eval-artifacts/medical/phase-08.1/memory/scripts/h1_score.py | 2715ca52689d59000d4a2d4e405034b5ff7a2e73adce23991667dc06fe7aaaca | 200 |
| 2026-12-02T14:07:47Z | GET | eval-artifacts/medical/phase-08.1/golden/convert-golden-v1.py | 7a75f3a641d89922ae847d9775c2f20147ef1ad05db7d675b02e21848cbc02dc | 200 |
| 2026-12-02T14:07:48Z | GET | eval-artifacts/medical/phase-08.1/golden/documents-eval-tenant.json | d0118e254380619b9dd36083322c9462bc99dfa716f70d30b7c5c0270af91490 | 200 |
| 2026-12-02T14:07:49Z | GET | eval-artifacts/medical/phase-08.1/golden/golden-v1.goldenitem.jsonl | a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 | 200 |
| 2026-12-02T14:07:50Z | GET | eval-artifacts/medical/phase-08.1/golden/golden-v1.jsonl | a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f | 200 |
| 2026-12-02T14:07:50Z | GET | eval-artifacts/medical/phase-08.1/select-documents.v1.txt | bebfdf347bf1adb5c50ffa6cd2a30269246dd8422993213bdb9dcd1c3df5e9eb | 200 |
| 2026-12-02T14:07:51Z | GET | eval-artifacts/medical/phase-08.1/selection-clean-ids.v1.txt | 49205365806536f5d9a79171303ddc8a01ec0eed6e39d3fb9c32f9c260ddbb46 | 200 |
| 2026-12-02T14:07:51Z | GET | eval-artifacts/medical/phase-08.1/split-record.v1.json | 6a4162cdd8a98f38167fab7d8c1d7c010a201d395046ac6129efc41958988c97 | 200 |
| 2026-12-02T14:07:52Z | GET | eval-artifacts/medical/phase-08.1/train-documents.v1.txt | 11c327557e6dfbfe2d4ecfe9175dc4a9adaca9edf632996c5d2863825977096e | 200 |
| 2026-12-02T14:07:52Z | GET | eval-artifacts/medical/phase-08.1/verdict-documents.v1.txt | e1ccf779812ca89ab852f98d276fafbb80261c8b1ca09f50dbcd3e4aa648033a | 200 |
| 2026-12-02T14:07:54Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part00 | fb19b940a2b4ecc5861e4dcf678b875ac8b6cb4f7e855b47ad201d16368d75fc | 200 |
| 2026-12-02T14:07:56Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part01 | 509d8ad29b92a5b0dcdfa00108f92c6ebef703850cd61053a21f7c681af67235 | 200 |
| 2026-12-02T14:07:58Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part02 | 73924714639f32a737d491079dd2f03462698df6d8db5ad731d6b27513a0c4f3 | 200 |
| 2026-12-02T14:08:00Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part03 | 981e1a676fadd1599d067ba3fa4178546046dfc4cd4252c72b86e1c39a05776d | 200 |
| 2026-12-02T14:08:01Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part04 | ada322657f1bc351f112701698c2598659194a3fae167d6d144d4b4bb3812d63 | 200 |
| 2026-12-02T14:08:01Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/README.txt | 31feb5dd5291092f39237ec48bb84dabe37bae58314d8aea7cc2ea0f3a3239c4 | 200 |
| 2026-12-02T14:08:02Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/SHA256SUMS | 1ba84d80a34e08c922ef0a946ba869d4858dd9f58754357f45505fd8431c0c83 | 200 |
| 2026-12-02T14:08:05Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/default-q.jsonl.gz | 95310dce15b982416cf615f2e0a0e33e0cbdcad7476bb4c2a6a5780723a07620 | 200 |
| 2026-12-02T14:08:05Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/h1-scores.json | 01df88323cd46efd389bd83f338fcc574a78504926371d8280b57bca721a3b73 | 200 |
| 2026-12-02T14:08:09Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M1.jsonl.gz.part00 | 4f324b79be56608e6b50d6303fa2ec1cc0f7a479512d7e842eadeb73ee1580b2 | 200 |
| 2026-12-02T14:08:13Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M1.jsonl.gz.part01 | 974c2d41faa14986df17b20518e451d11f30c70fa0bae6d9c474ab0f7beb87a1 | 200 |
| 2026-12-02T14:08:22Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M1.jsonl.gz.part02 | e857fb5ecbcbdbc46e131a74405ae167ba7cfbaf1f5d1d7f71d66ecf3da293c0 | 200 |
| 2026-12-02T14:08:26Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M1.jsonl.gz.part03 | bc3f5fd16eaa0629fa7f67dc74311d60060c5bc75ef034d213dacbfcedfb81b0 | 200 |
| 2026-12-02T14:08:29Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M1.jsonl.gz.part04 | 2c6d40793b63874aca4294923a771db893865d8cfd84784d114c7e6c51717ff9 | 200 |
| 2026-12-02T14:08:35Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part00 | 2adfd52c960498f213b68d3bdec4f55b4dec166e5e0616fc39974cbbe816af0b | 200 |
| 2026-12-02T14:08:39Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part01 | 35fae5de63f6758bc1a12ceabc2d9597f6dba79022304bfa170985844e027f58 | 200 |
| 2026-12-02T14:08:43Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part02 | 033f7b7ad337158714072175e749f72db9d54905b96fb155a8bab1b8df9d8f4a | 200 |
| 2026-12-02T14:08:47Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part03 | ac247736070bab20e7d3ff06fbc64858f72bd70bfd67c62b5dcf50d52885be13 | 200 |
| 2026-12-02T14:08:51Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part04 | 5db3c7764d64869a4244c945569bcc8c18b92d459804863184246c83b0331f7b | 200 |
| 2026-12-02T14:08:53Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M10.jsonl.gz.part05 | f4a247152ed0cc077b4e2bff5cb4734e9632c5ae2f0906e9ee36e12a43e6a83b | 200 |
| 2026-12-02T14:08:57Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M2.jsonl.gz.part00 | 102c6b2338d0540b7e5c204df889203fad1f60fc9f3e8568a9e93b340ef8e574 | 200 |
| 2026-12-02T14:09:01Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M2.jsonl.gz.part01 | 403f02862d55be638acb91e04b7e97d87acd15b1aa1a015a30ec23d0e19fe778 | 200 |
| 2026-12-02T14:09:05Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M2.jsonl.gz.part02 | 535914df502ca1afddf84c4bc290b155472439985d97316425884c6e995f0ee9 | 200 |
| 2026-12-02T14:09:08Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M2.jsonl.gz.part03 | 7cfdb5599288043d0f2cdd7433dc3727e18a17a810de27611d147977512d6a55 | 200 |
| 2026-12-02T14:09:12Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M4.jsonl.gz.part00 | 7416bb7d78d5208d48e07d2850f10ec029922452f3724cb729c85273d58edf1d | 200 |
| 2026-12-02T14:09:16Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M4.jsonl.gz.part01 | 3795eec91e59c4d5e363ceb9e029de7cd47f188bb9466846d58252f116eb9494 | 200 |
| 2026-12-02T14:09:20Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M4.jsonl.gz.part02 | 4942578224399099a9042eaf63e2e65c094e06acd051a71dd12c3a85e9d1bf88 | 200 |
| 2026-12-02T14:09:24Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M4.jsonl.gz.part03 | 22ef3dc47021cc4072d439ede5a935eb3232d0c44bc5367967887ea365e036b8 | 200 |
| 2026-12-02T14:09:28Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/M4.jsonl.gz.part04 | 0b5020169af6c06f1c40f40f93bf32e03c94038623ad8027153845303e86a7b9 | 200 |
| 2026-12-02T14:09:29Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/README.txt | 4003bf27ff4ba3aa6ed31bc4517e6b55953d56df07ceceaec85b2107150e5e88 | 200 |
| 2026-12-02T14:09:30Z | GET | eval-artifacts/medical/phase-08.1/memory/vectors.v1/SHA256SUMS | 1b93cc8c467f3e6f15ee7baaa1cf1e1ca253bdf0a4e6c236c7ebc33189b0587d | 200 |

Listing calls of the same session, one line per call (a listing is a read; it is written outside the table because the table form of the bucket reads GET rows only):

- 2026-12-02T14:07:21Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/memory/ (read call, nothing written), status 200
- 2026-12-02T14:07:27Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/memory/scripts/ (read call, nothing written), status 200
- 2026-12-02T14:07:27Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/memory/vectors.v1/ (read call, nothing written), status 200
- 2026-12-02T14:07:27Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/memory/chunks.v1/ (read call, nothing written), status 200
- 2026-12-02T14:07:28Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/ (read call, nothing written), status 200
- 2026-12-02T14:07:42Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/memory/scripts/ (read call, nothing written), status 200
- 2026-12-02T14:07:47Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/golden/ (read call, nothing written), status 200
- 2026-12-02T14:07:50Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/ (read call, nothing written), status 200
- 2026-12-02T14:07:52Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/memory/chunks.v1/ (read call, nothing written), status 200
- 2026-12-02T14:08:02Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/memory/vectors.v1/ (read call, nothing written), status 200

MEMORY step 9 (run export-formal), started by the owner on 2026-12-02: read-only paged export, target checked by the script against the medical project reference before the first call.

| UTC time | call | kind | hash or rows | size | status |
|---|---|---|---|---|---|
| 2026-12-02T14:28:28Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 1) | read | rows 1000 |
| 2026-12-02T14:28:42Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 2) | read | rows 1000 |
| 2026-12-02T14:28:55Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 3) | read | rows 1000 |
| 2026-12-02T14:29:06Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 4) | read | rows 1000 |
| 2026-12-02T14:29:17Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 5) | read | rows 1000 |
| 2026-12-02T14:29:28Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 6) | read | rows 1000 |
| 2026-12-02T14:29:39Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 7) | read | rows 1000 |
| 2026-12-02T14:29:50Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 8) | read | rows 1000 |
| 2026-12-02T14:30:01Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 9) | read | rows 1000 |
| 2026-12-02T14:30:12Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 10) | read | rows 1000 |
| 2026-12-02T14:30:23Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 11) | read | rows 1000 |
| 2026-12-02T14:30:34Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 12) | read | rows 1000 |
| 2026-12-02T14:30:44Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 13) | read | rows 1000 |
| 2026-12-02T14:30:55Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 14) | read | rows 1000 |
| 2026-12-02T14:31:07Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 15) | read | rows 1000 |
| 2026-12-02T14:31:17Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 16) | read | rows 1000 |
| 2026-12-02T14:31:29Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 17) | read | rows 1000 |
| 2026-12-02T14:31:40Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 18) | read | rows 1000 |
| 2026-12-02T14:31:51Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 19) | read | rows 1000 |
| 2026-12-02T14:32:02Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 20) | read | rows 1000 |
| 2026-12-02T14:32:19Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 21) | read | rows 1000 |
| 2026-12-02T14:32:36Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 22) | read | rows 1000 |
| 2026-12-02T14:32:49Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 23) | read | rows 1000 |
| 2026-12-02T14:33:00Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 24) | read | rows 1000 |
| 2026-12-02T14:33:11Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 25) | read | rows 1000 |
| 2026-12-02T14:33:21Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 26) | read | rows 1000 |
| 2026-12-02T14:33:33Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 27) | read | rows 1000 |
| 2026-12-02T14:33:44Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 28) | read | rows 1000 |
| 2026-12-02T14:33:55Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 29) | read | rows 1000 |
| 2026-12-02T14:34:06Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 30) | read | rows 1000 |
| 2026-12-02T14:34:17Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 31) | read | rows 1000 |
| 2026-12-02T14:34:28Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 32) | read | rows 1000 |
| 2026-12-02T14:34:34Z | GET | rest/v1/document_chunks (eval tenant, current ready chunks of current ready documents, keyset page 33) | read | rows 524 |

MEMORY step 10 (run h1-formal), started by the owner on 2026-12-02: embedding calls for the formal export texts no vector exists for (M10 row E1; M2 and M1 row E5). Counts only.

| UTC time | call | kind | hash or rows | size | status |
|---|---|---|---|---|---|
| 2026-12-02T14:36:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24350 | 200 |
| 2026-12-02T14:36:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25598 | 200 |
| 2026-12-02T14:36:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25416 | 200 |
| 2026-12-02T14:36:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26491 | 200 |
| 2026-12-02T14:36:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24894 | 200 |
| 2026-12-02T14:36:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25180 | 200 |
| 2026-12-02T14:36:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26949 | 200 |
| 2026-12-02T14:36:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26092 | 200 |
| 2026-12-02T14:36:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24690 | 200 |
| 2026-12-02T14:36:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26412 | 200 |
| 2026-12-02T14:36:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24177 | 200 |
| 2026-12-02T14:36:31Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25869 | 200 |
| 2026-12-02T14:36:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24650 | 200 |
| 2026-12-02T14:36:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26297 | 200 |
| 2026-12-02T14:36:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25600 | 200 |
| 2026-12-02T14:36:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24420 | 200 |
| 2026-12-02T14:36:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26708 | 200 |
| 2026-12-02T14:36:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24868 | 200 |
| 2026-12-02T14:36:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26572 | 200 |
| 2026-12-02T14:36:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26166 | 200 |
| 2026-12-02T14:36:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24446 | 200 |
| 2026-12-02T14:36:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 23929 | 200 |
| 2026-12-02T14:36:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27195 | 200 |
| 2026-12-02T14:36:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25806 | 200 |
| 2026-12-02T14:36:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26460 | 200 |
| 2026-12-02T14:36:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25662 | 200 |
| 2026-12-02T14:36:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 23791 | 200 |
| 2026-12-02T14:36:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25941 | 200 |
| 2026-12-02T14:36:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25708 | 200 |
| 2026-12-02T14:36:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27413 | 200 |
| 2026-12-02T14:36:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24978 | 200 |
| 2026-12-02T14:36:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25036 | 200 |
| 2026-12-02T14:36:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25712 | 200 |
| 2026-12-02T14:36:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26133 | 200 |
| 2026-12-02T14:36:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25048 | 200 |
| 2026-12-02T14:36:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24206 | 200 |
| 2026-12-02T14:36:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25391 | 200 |
| 2026-12-02T14:36:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25759 | 200 |
| 2026-12-02T14:36:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24379 | 200 |
| 2026-12-02T14:36:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26688 | 200 |
| 2026-12-02T14:36:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26083 | 200 |
| 2026-12-02T14:36:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25351 | 200 |
| 2026-12-02T14:36:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27043 | 200 |
| 2026-12-02T14:36:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27200 | 200 |
| 2026-12-02T14:36:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 23979 | 200 |
| 2026-12-02T14:36:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24862 | 200 |
| 2026-12-02T14:36:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24169 | 200 |
| 2026-12-02T14:36:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25909 | 200 |
| 2026-12-02T14:36:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26245 | 200 |
| 2026-12-02T14:36:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27173 | 200 |
| 2026-12-02T14:36:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25187 | 200 |
| 2026-12-02T14:36:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26702 | 200 |
| 2026-12-02T14:36:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25579 | 200 |
| 2026-12-02T14:36:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24880 | 200 |
| 2026-12-02T14:36:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25446 | 200 |
| 2026-12-02T14:36:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24744 | 200 |
| 2026-12-02T14:36:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25086 | 200 |
| 2026-12-02T14:36:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24529 | 200 |
| 2026-12-02T14:36:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27214 | 200 |
| 2026-12-02T14:36:56Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24130 | 200 |
| 2026-12-02T14:36:56Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25571 | 200 |
| 2026-12-02T14:36:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25841 | 200 |
| 2026-12-02T14:36:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24174 | 200 |
| 2026-12-02T14:36:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24430 | 200 |
| 2026-12-02T14:36:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26360 | 200 |
| 2026-12-02T14:36:59Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24967 | 200 |
| 2026-12-02T14:36:59Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24983 | 200 |
| 2026-12-02T14:37:00Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26160 | 200 |
| 2026-12-02T14:37:00Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24545 | 200 |
| 2026-12-02T14:37:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26089 | 200 |
| 2026-12-02T14:37:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26747 | 200 |
| 2026-12-02T14:37:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 23704 | 200 |
| 2026-12-02T14:37:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26827 | 200 |
| 2026-12-02T14:37:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24141 | 200 |
| 2026-12-02T14:37:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26604 | 200 |
| 2026-12-02T14:37:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 23561 | 200 |
| 2026-12-02T14:37:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25473 | 200 |
| 2026-12-02T14:37:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26662 | 200 |
| 2026-12-02T14:37:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25102 | 200 |
| 2026-12-02T14:37:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25039 | 200 |
| 2026-12-02T14:37:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27023 | 200 |
| 2026-12-02T14:37:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24662 | 200 |
| 2026-12-02T14:37:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25697 | 200 |
| 2026-12-02T14:37:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27682 | 200 |
| 2026-12-02T14:37:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26068 | 200 |
| 2026-12-02T14:37:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24608 | 200 |
| 2026-12-02T14:37:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26521 | 200 |
| 2026-12-02T14:37:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25635 | 200 |
| 2026-12-02T14:37:10Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24812 | 200 |
| 2026-12-02T14:37:10Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24024 | 200 |
| 2026-12-02T14:37:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26464 | 200 |
| 2026-12-02T14:37:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27042 | 200 |
| 2026-12-02T14:37:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26317 | 200 |
| 2026-12-02T14:37:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 23648 | 200 |
| 2026-12-02T14:37:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25383 | 200 |
| 2026-12-02T14:37:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25091 | 200 |
| 2026-12-02T14:37:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26973 | 200 |
| 2026-12-02T14:37:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24003 | 200 |
| 2026-12-02T14:37:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25869 | 200 |
| 2026-12-02T14:37:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24256 | 200 |
| 2026-12-02T14:37:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25040 | 200 |
| 2026-12-02T14:37:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25167 | 200 |
| 2026-12-02T14:37:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26625 | 200 |
| 2026-12-02T14:37:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25176 | 200 |
| 2026-12-02T14:37:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 24689 | 200 |
| 2026-12-02T14:37:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25490 | 200 |
| 2026-12-02T14:37:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26469 | 200 |
| 2026-12-02T14:37:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26025 | 200 |
| 2026-12-02T14:37:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27238 | 200 |
| 2026-12-02T14:37:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25553 | 200 |
| 2026-12-02T14:37:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25895 | 200 |
| 2026-12-02T14:37:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26595 | 200 |
| 2026-12-02T14:37:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 26186 | 200 |
| 2026-12-02T14:37:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 25893 | 200 |
| 2026-12-02T14:37:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 texts, rows e1) | model call | tokens 27007 | 200 |
| 2026-12-02T14:37:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (47 texts, rows e1) | model call | tokens 18712 | 200 |
| 2026-12-02T14:37:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24474 | 200 |
| 2026-12-02T14:37:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25725 | 200 |
| 2026-12-02T14:37:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25537 | 200 |
| 2026-12-02T14:37:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26617 | 200 |
| 2026-12-02T14:37:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25023 | 200 |
| 2026-12-02T14:37:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25312 | 200 |
| 2026-12-02T14:37:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 27074 | 200 |
| 2026-12-02T14:37:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26221 | 200 |
| 2026-12-02T14:37:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24813 | 200 |
| 2026-12-02T14:38:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26540 | 200 |
| 2026-12-02T14:38:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24305 | 200 |
| 2026-12-02T14:38:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25995 | 200 |
| 2026-12-02T14:38:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24774 | 200 |
| 2026-12-02T14:38:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26422 | 200 |
| 2026-12-02T14:38:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25726 | 200 |
| 2026-12-02T14:38:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24545 | 200 |
| 2026-12-02T14:38:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26834 | 200 |
| 2026-12-02T14:38:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24990 | 200 |
| 2026-12-02T14:38:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26701 | 200 |
| 2026-12-02T14:38:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26293 | 200 |
| 2026-12-02T14:38:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24574 | 200 |
| 2026-12-02T14:38:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24054 | 200 |
| 2026-12-02T14:38:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 27320 | 200 |
| 2026-12-02T14:38:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25937 | 200 |
| 2026-12-02T14:38:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26584 | 200 |
| 2026-12-02T14:38:43Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25785 | 200 |
| 2026-12-02T14:38:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 23917 | 200 |
| 2026-12-02T14:38:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26068 | 200 |
| 2026-12-02T14:38:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25829 | 200 |
| 2026-12-02T14:38:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 27545 | 200 |
| 2026-12-02T14:38:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25101 | 200 |
| 2026-12-02T14:39:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25160 | 200 |
| 2026-12-02T14:39:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25839 | 200 |
| 2026-12-02T14:39:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26258 | 200 |
| 2026-12-02T14:39:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25180 | 200 |
| 2026-12-02T14:39:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24332 | 200 |
| 2026-12-02T14:39:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25518 | 200 |
| 2026-12-02T14:39:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25878 | 200 |
| 2026-12-02T14:39:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24503 | 200 |
| 2026-12-02T14:39:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26808 | 200 |
| 2026-12-02T14:39:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26211 | 200 |
| 2026-12-02T14:39:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25482 | 200 |
| 2026-12-02T14:39:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 27171 | 200 |
| 2026-12-02T14:39:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 27326 | 200 |
| 2026-12-02T14:39:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24107 | 200 |
| 2026-12-02T14:39:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24986 | 200 |
| 2026-12-02T14:39:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24293 | 200 |
| 2026-12-02T14:39:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26031 | 200 |
| 2026-12-02T14:39:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26373 | 200 |
| 2026-12-02T14:39:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 27303 | 200 |
| 2026-12-02T14:39:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25312 | 200 |
| 2026-12-02T14:39:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26831 | 200 |
| 2026-12-02T14:39:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25708 | 200 |
| 2026-12-02T14:40:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25008 | 200 |
| 2026-12-02T14:40:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25559 | 200 |
| 2026-12-02T14:40:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24875 | 200 |
| 2026-12-02T14:40:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25211 | 200 |
| 2026-12-02T14:40:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24647 | 200 |
| 2026-12-02T14:40:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 27339 | 200 |
| 2026-12-02T14:40:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24258 | 200 |
| 2026-12-02T14:40:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25694 | 200 |
| 2026-12-02T14:40:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25960 | 200 |
| 2026-12-02T14:40:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24295 | 200 |
| 2026-12-02T14:40:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24558 | 200 |
| 2026-12-02T14:40:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26478 | 200 |
| 2026-12-02T14:40:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25092 | 200 |
| 2026-12-02T14:40:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25107 | 200 |
| 2026-12-02T14:40:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26284 | 200 |
| 2026-12-02T14:40:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24667 | 200 |
| 2026-12-02T14:40:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26210 | 200 |
| 2026-12-02T14:40:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26879 | 200 |
| 2026-12-02T14:40:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 23834 | 200 |
| 2026-12-02T14:40:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26952 | 200 |
| 2026-12-02T14:40:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24272 | 200 |
| 2026-12-02T14:40:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26728 | 200 |
| 2026-12-02T14:40:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 23682 | 200 |
| 2026-12-02T14:40:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25599 | 200 |
| 2026-12-02T14:40:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26786 | 200 |
| 2026-12-02T14:41:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25220 | 200 |
| 2026-12-02T14:41:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25168 | 200 |
| 2026-12-02T14:41:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 27153 | 200 |
| 2026-12-02T14:41:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24782 | 200 |
| 2026-12-02T14:41:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25826 | 200 |
| 2026-12-02T14:41:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 27807 | 200 |
| 2026-12-02T14:41:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26192 | 200 |
| 2026-12-02T14:41:08Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24734 | 200 |
| 2026-12-02T14:41:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26640 | 200 |
| 2026-12-02T14:41:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25760 | 200 |
| 2026-12-02T14:41:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24934 | 200 |
| 2026-12-02T14:41:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24148 | 200 |
| 2026-12-02T14:41:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26589 | 200 |
| 2026-12-02T14:41:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 27172 | 200 |
| 2026-12-02T14:41:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26443 | 200 |
| 2026-12-02T14:41:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 23772 | 200 |
| 2026-12-02T14:41:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25506 | 200 |
| 2026-12-02T14:41:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25216 | 200 |
| 2026-12-02T14:41:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 27095 | 200 |
| 2026-12-02T14:41:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24127 | 200 |
| 2026-12-02T14:41:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25993 | 200 |
| 2026-12-02T14:41:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24378 | 200 |
| 2026-12-02T14:41:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25170 | 200 |
| 2026-12-02T14:41:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25300 | 200 |
| 2026-12-02T14:41:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26747 | 200 |
| 2026-12-02T14:41:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25298 | 200 |
| 2026-12-02T14:41:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 24815 | 200 |
| 2026-12-02T14:41:39Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25614 | 200 |
| 2026-12-02T14:41:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26589 | 200 |
| 2026-12-02T14:41:43Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26150 | 200 |
| 2026-12-02T14:41:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 27358 | 200 |
| 2026-12-02T14:41:46Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 25676 | 200 |
| 2026-12-02T14:41:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26017 | 200 |
| 2026-12-02T14:41:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26724 | 200 |
| 2026-12-02T14:41:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26309 | 200 |
| 2026-12-02T14:41:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 26015 | 200 |
| 2026-12-02T14:41:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (64 texts, rows e5) | model call | tokens 27129 | 200 |
| 2026-12-02T14:41:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (47 texts, rows e5) | model call | tokens 18804 | 200 |
| 2026-12-02T14:41:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20587 | 200 |
| 2026-12-02T14:41:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21561 | 200 |
| 2026-12-02T14:41:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21383 | 200 |
| 2026-12-02T14:42:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22050 | 200 |
| 2026-12-02T14:42:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21079 | 200 |
| 2026-12-02T14:42:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20970 | 200 |
| 2026-12-02T14:42:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22692 | 200 |
| 2026-12-02T14:42:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21844 | 200 |
| 2026-12-02T14:42:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20517 | 200 |
| 2026-12-02T14:42:08Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22284 | 200 |
| 2026-12-02T14:42:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20294 | 200 |
| 2026-12-02T14:42:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21430 | 200 |
| 2026-12-02T14:42:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20328 | 200 |
| 2026-12-02T14:42:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22149 | 200 |
| 2026-12-02T14:42:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21424 | 200 |
| 2026-12-02T14:42:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20106 | 200 |
| 2026-12-02T14:42:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22122 | 200 |
| 2026-12-02T14:42:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20619 | 200 |
| 2026-12-02T14:42:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22319 | 200 |
| 2026-12-02T14:42:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22078 | 200 |
| 2026-12-02T14:42:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20666 | 200 |
| 2026-12-02T14:42:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20299 | 200 |
| 2026-12-02T14:42:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22834 | 200 |
| 2026-12-02T14:42:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21464 | 200 |
| 2026-12-02T14:42:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22096 | 200 |
| 2026-12-02T14:42:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21253 | 200 |
| 2026-12-02T14:42:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20034 | 200 |
| 2026-12-02T14:42:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21817 | 200 |
| 2026-12-02T14:42:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21225 | 200 |
| 2026-12-02T14:42:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22925 | 200 |
| 2026-12-02T14:42:39Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20753 | 200 |
| 2026-12-02T14:42:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20740 | 200 |
| 2026-12-02T14:42:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21855 | 200 |
| 2026-12-02T14:42:43Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21804 | 200 |
| 2026-12-02T14:42:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20847 | 200 |
| 2026-12-02T14:42:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20186 | 200 |
| 2026-12-02T14:42:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21373 | 200 |
| 2026-12-02T14:42:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21705 | 200 |
| 2026-12-02T14:42:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20455 | 200 |
| 2026-12-02T14:42:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22073 | 200 |
| 2026-12-02T14:42:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21943 | 200 |
| 2026-12-02T14:42:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21333 | 200 |
| 2026-12-02T14:42:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22349 | 200 |
| 2026-12-02T14:42:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22257 | 200 |
| 2026-12-02T14:43:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 19941 | 200 |
| 2026-12-02T14:43:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20735 | 200 |
| 2026-12-02T14:43:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20297 | 200 |
| 2026-12-02T14:43:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21656 | 200 |
| 2026-12-02T14:43:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21847 | 200 |
| 2026-12-02T14:43:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22538 | 200 |
| 2026-12-02T14:43:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21110 | 200 |
| 2026-12-02T14:43:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22207 | 200 |
| 2026-12-02T14:43:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21382 | 200 |
| 2026-12-02T14:43:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20694 | 200 |
| 2026-12-02T14:43:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21122 | 200 |
| 2026-12-02T14:43:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20779 | 200 |
| 2026-12-02T14:43:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20926 | 200 |
| 2026-12-02T14:43:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20419 | 200 |
| 2026-12-02T14:43:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 23025 | 200 |
| 2026-12-02T14:43:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20290 | 200 |
| 2026-12-02T14:43:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20910 | 200 |
| 2026-12-02T14:43:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21313 | 200 |
| 2026-12-02T14:43:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20165 | 200 |
| 2026-12-02T14:43:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20146 | 200 |
| 2026-12-02T14:43:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21858 | 200 |
| 2026-12-02T14:43:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21108 | 200 |
| 2026-12-02T14:43:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20720 | 200 |
| 2026-12-02T14:43:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21844 | 200 |
| 2026-12-02T14:43:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20520 | 200 |
| 2026-12-02T14:43:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21777 | 200 |
| 2026-12-02T14:43:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22623 | 200 |
| 2026-12-02T14:43:43Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 19611 | 200 |
| 2026-12-02T14:43:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22263 | 200 |
| 2026-12-02T14:43:46Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20265 | 200 |
| 2026-12-02T14:43:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22068 | 200 |
| 2026-12-02T14:43:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 19643 | 200 |
| 2026-12-02T14:43:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21395 | 200 |
| 2026-12-02T14:43:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21967 | 200 |
| 2026-12-02T14:43:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20717 | 200 |
| 2026-12-02T14:43:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20701 | 200 |
| 2026-12-02T14:43:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22744 | 200 |
| 2026-12-02T14:43:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20600 | 200 |
| 2026-12-02T14:44:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21297 | 200 |
| 2026-12-02T14:44:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22871 | 200 |
| 2026-12-02T14:44:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21681 | 200 |
| 2026-12-02T14:44:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20513 | 200 |
| 2026-12-02T14:44:08Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22083 | 200 |
| 2026-12-02T14:44:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21565 | 200 |
| 2026-12-02T14:44:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20661 | 200 |
| 2026-12-02T14:44:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20003 | 200 |
| 2026-12-02T14:44:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22135 | 200 |
| 2026-12-02T14:44:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22222 | 200 |
| 2026-12-02T14:44:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22017 | 200 |
| 2026-12-02T14:44:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 19764 | 200 |
| 2026-12-02T14:44:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21213 | 200 |
| 2026-12-02T14:44:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20852 | 200 |
| 2026-12-02T14:44:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22517 | 200 |
| 2026-12-02T14:44:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20122 | 200 |
| 2026-12-02T14:44:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21767 | 200 |
| 2026-12-02T14:44:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20109 | 200 |
| 2026-12-02T14:44:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21114 | 200 |
| 2026-12-02T14:44:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20988 | 200 |
| 2026-12-02T14:44:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21995 | 200 |
| 2026-12-02T14:44:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21133 | 200 |
| 2026-12-02T14:44:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 20659 | 200 |
| 2026-12-02T14:44:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21589 | 200 |
| 2026-12-02T14:44:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21845 | 200 |
| 2026-12-02T14:44:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21614 | 200 |
| 2026-12-02T14:44:41Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22433 | 200 |
| 2026-12-02T14:44:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21468 | 200 |
| 2026-12-02T14:44:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21159 | 200 |
| 2026-12-02T14:44:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21980 | 200 |
| 2026-12-02T14:44:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21718 | 200 |
| 2026-12-02T14:44:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 21599 | 200 |
| 2026-12-02T14:44:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (64 texts, rows e5) | model call | tokens 22253 | 200 |
| 2026-12-02T14:44:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model BAAI/bge-m3 (47 texts, rows e5) | model call | tokens 15838 | 200 |

MEMORY step 3 (run listing-reads), started by the owner on 2026-12-02: the public listing (row T1) from the agency file host; the bucket read of earlier hosted rerank lists was not needed (H2 not run, owner decision) and was not made.

| UTC time | call | kind | hash or rows | size | status |
|---|---|---|---|---|---|
| 2026-12-02T14:48:06Z | GET | drive.aifa.gov.it/farmaci/confezioni_fornitura.csv (public listing, row T1) | cd02b785ef2c204a45a51970c9e2d4bf26e48e90d57c5f78b87367b009c6ae64 | 82529240 bytes | 200 |
| 2026-12-02T14:48:36Z | GET | rest/v1/documents select=id,filename,status,is_current org=eval offset=0 | read | rows 1000 | ok |
| 2026-12-02T14:48:37Z | GET | rest/v1/documents select=id,filename,status,is_current org=eval offset=1000 | read | rows 73 | ok |

MEMORY step 7 (run h3), started by the owner on 2026-12-02: one embedding pass of the default model over the simulated header text (row E3 through the router, row E4). Counts only.

| UTC time | call | kind | hash or rows | size | status |
|---|---|---|---|---|---|
| 2026-12-02T14:49:56Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30545 | 200 |
| 2026-12-02T14:49:57Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30289 | 200 |
| 2026-12-02T14:49:58Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30827 | 200 |
| 2026-12-02T14:49:58Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29998 | 200 |
| 2026-12-02T14:49:59Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30152 | 200 |
| 2026-12-02T14:50:00Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32705 | 200 |
| 2026-12-02T14:50:01Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31238 | 200 |
| 2026-12-02T14:50:02Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29782 | 200 |
| 2026-12-02T14:50:03Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30416 | 200 |
| 2026-12-02T14:50:03Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30333 | 200 |
| 2026-12-02T14:50:04Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29635 | 200 |
| 2026-12-02T14:50:05Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32133 | 200 |
| 2026-12-02T14:50:06Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28588 | 200 |
| 2026-12-02T14:50:06Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29568 | 200 |
| 2026-12-02T14:50:07Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30090 | 200 |
| 2026-12-02T14:50:08Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30551 | 200 |
| 2026-12-02T14:50:09Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29306 | 200 |
| 2026-12-02T14:50:10Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30014 | 200 |
| 2026-12-02T14:50:10Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31327 | 200 |
| 2026-12-02T14:50:11Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29665 | 200 |
| 2026-12-02T14:50:12Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31191 | 200 |
| 2026-12-02T14:50:13Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30382 | 200 |
| 2026-12-02T14:50:13Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29613 | 200 |
| 2026-12-02T14:50:14Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29419 | 200 |
| 2026-12-02T14:50:15Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30774 | 200 |
| 2026-12-02T14:50:17Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29907 | 200 |
| 2026-12-02T14:50:17Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30280 | 200 |
| 2026-12-02T14:50:18Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29390 | 200 |
| 2026-12-02T14:50:19Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30140 | 200 |
| 2026-12-02T14:50:20Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29877 | 200 |
| 2026-12-02T14:50:21Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29437 | 200 |
| 2026-12-02T14:50:21Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31268 | 200 |
| 2026-12-02T14:50:22Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30464 | 200 |
| 2026-12-02T14:50:23Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30292 | 200 |
| 2026-12-02T14:50:24Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29794 | 200 |
| 2026-12-02T14:50:25Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29933 | 200 |
| 2026-12-02T14:50:26Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29337 | 200 |
| 2026-12-02T14:50:26Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32009 | 200 |
| 2026-12-02T14:50:27Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29637 | 200 |
| 2026-12-02T14:50:28Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28175 | 200 |
| 2026-12-02T14:50:29Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31021 | 200 |
| 2026-12-02T14:50:29Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29255 | 200 |
| 2026-12-02T14:50:30Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29847 | 200 |
| 2026-12-02T14:50:31Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30116 | 200 |
| 2026-12-02T14:50:32Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31263 | 200 |
| 2026-12-02T14:50:33Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31405 | 200 |
| 2026-12-02T14:50:33Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31946 | 200 |
| 2026-12-02T14:50:34Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28117 | 200 |
| 2026-12-02T14:50:35Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31015 | 200 |
| 2026-12-02T14:50:36Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30199 | 200 |
| 2026-12-02T14:50:36Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28457 | 200 |
| 2026-12-02T14:50:37Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29107 | 200 |
| 2026-12-02T14:50:38Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30791 | 200 |
| 2026-12-02T14:50:39Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31518 | 200 |
| 2026-12-02T14:50:40Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28935 | 200 |
| 2026-12-02T14:50:40Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31416 | 200 |
| 2026-12-02T14:50:41Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30486 | 200 |
| 2026-12-02T14:50:42Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30079 | 200 |
| 2026-12-02T14:50:43Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28905 | 200 |
| 2026-12-02T14:50:43Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31678 | 200 |
| 2026-12-02T14:50:44Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29437 | 200 |
| 2026-12-02T14:50:45Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32387 | 200 |
| 2026-12-02T14:50:46Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31824 | 200 |
| 2026-12-02T14:50:46Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30511 | 200 |
| 2026-12-02T14:50:47Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30119 | 200 |
| 2026-12-02T14:50:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28933 | 200 |
| 2026-12-02T14:50:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31213 | 200 |
| 2026-12-02T14:50:49Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30236 | 200 |
| 2026-12-02T14:50:50Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29968 | 200 |
| 2026-12-02T14:50:51Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29400 | 200 |
| 2026-12-02T14:50:51Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31027 | 200 |
| 2026-12-02T14:50:52Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31066 | 200 |
| 2026-12-02T14:50:53Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30381 | 200 |
| 2026-12-02T14:50:54Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32176 | 200 |
| 2026-12-02T14:50:55Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31889 | 200 |
| 2026-12-02T14:50:55Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30375 | 200 |
| 2026-12-02T14:50:56Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30271 | 200 |
| 2026-12-02T14:50:57Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30166 | 200 |
| 2026-12-02T14:50:58Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 27505 | 200 |
| 2026-12-02T14:50:59Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29499 | 200 |
| 2026-12-02T14:51:00Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31386 | 200 |
| 2026-12-02T14:51:01Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30590 | 200 |
| 2026-12-02T14:51:02Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31441 | 200 |
| 2026-12-02T14:51:05Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29821 | 200 |
| 2026-12-02T14:51:05Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30695 | 200 |
| 2026-12-02T14:51:07Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30702 | 200 |
| 2026-12-02T14:51:07Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30451 | 200 |
| 2026-12-02T14:51:08Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30812 | 200 |
| 2026-12-02T14:51:09Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30357 | 200 |
| 2026-12-02T14:51:09Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32070 | 200 |
| 2026-12-02T14:51:10Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30549 | 200 |
| 2026-12-02T14:51:11Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29574 | 200 |
| 2026-12-02T14:51:12Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28476 | 200 |
| 2026-12-02T14:51:13Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30638 | 200 |
| 2026-12-02T14:51:13Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30837 | 200 |
| 2026-12-02T14:51:14Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30519 | 200 |
| 2026-12-02T14:51:15Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29951 | 200 |
| 2026-12-02T14:51:15Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30732 | 200 |
| 2026-12-02T14:51:16Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30062 | 200 |
| 2026-12-02T14:51:17Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29941 | 200 |
| 2026-12-02T14:51:18Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29126 | 200 |
| 2026-12-02T14:51:18Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31723 | 200 |
| 2026-12-02T14:51:19Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31612 | 200 |
| 2026-12-02T14:51:20Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28663 | 200 |
| 2026-12-02T14:51:21Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30616 | 200 |
| 2026-12-02T14:51:21Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30202 | 200 |
| 2026-12-02T14:51:22Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29688 | 200 |
| 2026-12-02T14:51:23Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29975 | 200 |
| 2026-12-02T14:51:24Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31003 | 200 |
| 2026-12-02T14:51:24Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31524 | 200 |
| 2026-12-02T14:51:25Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30364 | 200 |
| 2026-12-02T14:51:26Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29163 | 200 |
| 2026-12-02T14:51:26Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31498 | 200 |
| 2026-12-02T14:51:27Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28889 | 200 |
| 2026-12-02T14:51:28Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31678 | 200 |
| 2026-12-02T14:51:29Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29883 | 200 |
| 2026-12-02T14:51:30Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28756 | 200 |
| 2026-12-02T14:51:31Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30424 | 200 |
| 2026-12-02T14:51:31Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30446 | 200 |
| 2026-12-02T14:51:32Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29611 | 200 |
| 2026-12-02T14:51:33Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29205 | 200 |
| 2026-12-02T14:51:34Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31203 | 200 |
| 2026-12-02T14:51:35Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31879 | 200 |
| 2026-12-02T14:51:35Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29956 | 200 |
| 2026-12-02T14:51:36Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32014 | 200 |
| 2026-12-02T14:51:37Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29491 | 200 |
| 2026-12-02T14:51:38Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29986 | 200 |
| 2026-12-02T14:51:39Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30281 | 200 |
| 2026-12-02T14:51:39Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30265 | 200 |
| 2026-12-02T14:51:40Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31929 | 200 |
| 2026-12-02T14:51:41Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31681 | 200 |
| 2026-12-02T14:51:41Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29719 | 200 |
| 2026-12-02T14:51:42Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29817 | 200 |
| 2026-12-02T14:51:43Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30199 | 200 |
| 2026-12-02T14:51:43Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29352 | 200 |
| 2026-12-02T14:51:44Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28741 | 200 |
| 2026-12-02T14:51:45Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30514 | 200 |
| 2026-12-02T14:51:46Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30663 | 200 |
| 2026-12-02T14:51:46Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28903 | 200 |
| 2026-12-02T14:51:47Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31533 | 200 |
| 2026-12-02T14:51:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29946 | 200 |
| 2026-12-02T14:51:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31850 | 200 |
| 2026-12-02T14:51:49Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31403 | 200 |
| 2026-12-02T14:51:50Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29556 | 200 |
| 2026-12-02T14:51:51Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28843 | 200 |
| 2026-12-02T14:51:51Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28538 | 200 |
| 2026-12-02T14:51:52Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30335 | 200 |
| 2026-12-02T14:51:53Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31033 | 200 |
| 2026-12-02T14:51:53Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29717 | 200 |
| 2026-12-02T14:51:54Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32189 | 200 |
| 2026-12-02T14:51:55Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30873 | 200 |
| 2026-12-02T14:51:56Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31733 | 200 |
| 2026-12-02T14:51:57Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29986 | 200 |
| 2026-12-02T14:51:57Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29035 | 200 |
| 2026-12-02T14:51:58Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30551 | 200 |
| 2026-12-02T14:51:59Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29933 | 200 |
| 2026-12-02T14:52:01Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30763 | 200 |
| 2026-12-02T14:52:02Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29608 | 200 |
| 2026-12-02T14:52:03Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29899 | 200 |
| 2026-12-02T14:52:04Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29066 | 200 |
| 2026-12-02T14:52:04Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29847 | 200 |
| 2026-12-02T14:52:05Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30244 | 200 |
| 2026-12-02T14:52:06Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29917 | 200 |
| 2026-12-02T14:52:06Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29676 | 200 |
| 2026-12-02T14:52:07Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 27608 | 200 |
| 2026-12-02T14:52:08Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32411 | 200 |
| 2026-12-02T14:52:10Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31137 | 200 |
| 2026-12-02T14:52:11Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31196 | 200 |
| 2026-12-02T14:52:12Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31824 | 200 |
| 2026-12-02T14:52:12Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29006 | 200 |
| 2026-12-02T14:52:13Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30627 | 200 |
| 2026-12-02T14:52:14Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30804 | 200 |
| 2026-12-02T14:52:15Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29577 | 200 |
| 2026-12-02T14:52:15Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30403 | 200 |
| 2026-12-02T14:52:16Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28502 | 200 |
| 2026-12-02T14:52:17Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31258 | 200 |
| 2026-12-02T14:52:18Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32027 | 200 |
| 2026-12-02T14:52:19Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29500 | 200 |
| 2026-12-02T14:52:19Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28970 | 200 |
| 2026-12-02T14:52:21Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28883 | 200 |
| 2026-12-02T14:52:22Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30543 | 200 |
| 2026-12-02T14:52:23Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30329 | 200 |
| 2026-12-02T14:52:24Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29353 | 200 |
| 2026-12-02T14:52:25Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 33296 | 200 |
| 2026-12-02T14:52:25Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28137 | 200 |
| 2026-12-02T14:52:26Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30300 | 200 |
| 2026-12-02T14:52:27Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29982 | 200 |
| 2026-12-02T14:52:28Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30729 | 200 |
| 2026-12-02T14:52:28Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30331 | 200 |
| 2026-12-02T14:52:29Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32805 | 200 |
| 2026-12-02T14:52:30Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31059 | 200 |
| 2026-12-02T14:52:30Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29527 | 200 |
| 2026-12-02T14:52:31Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31651 | 200 |
| 2026-12-02T14:52:32Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30982 | 200 |
| 2026-12-02T14:52:33Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30504 | 200 |
| 2026-12-02T14:52:33Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28134 | 200 |
| 2026-12-02T14:52:34Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29409 | 200 |
| 2026-12-02T14:52:35Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30154 | 200 |
| 2026-12-02T14:52:35Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29096 | 200 |
| 2026-12-02T14:52:36Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29394 | 200 |
| 2026-12-02T14:52:37Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31512 | 200 |
| 2026-12-02T14:52:38Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29663 | 200 |
| 2026-12-02T14:52:39Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30568 | 200 |
| 2026-12-02T14:52:39Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30565 | 200 |
| 2026-12-02T14:52:40Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29699 | 200 |
| 2026-12-02T14:52:41Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28768 | 200 |
| 2026-12-02T14:52:41Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30243 | 200 |
| 2026-12-02T14:52:42Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29761 | 200 |
| 2026-12-02T14:52:43Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29779 | 200 |
| 2026-12-02T14:52:43Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30337 | 200 |
| 2026-12-02T14:52:44Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30984 | 200 |
| 2026-12-02T14:52:45Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30264 | 200 |
| 2026-12-02T14:52:46Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30846 | 200 |
| 2026-12-02T14:52:46Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 27240 | 200 |
| 2026-12-02T14:52:47Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30886 | 200 |
| 2026-12-02T14:52:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31341 | 200 |
| 2026-12-02T14:52:49Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 33127 | 200 |
| 2026-12-02T14:52:49Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30464 | 200 |
| 2026-12-02T14:52:50Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31116 | 200 |
| 2026-12-02T14:52:51Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30862 | 200 |
| 2026-12-02T14:52:52Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 27722 | 200 |
| 2026-12-02T14:52:53Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31839 | 200 |
| 2026-12-02T14:52:53Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29991 | 200 |
| 2026-12-02T14:52:54Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31500 | 200 |
| 2026-12-02T14:52:55Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29939 | 200 |
| 2026-12-02T14:52:56Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31817 | 200 |
| 2026-12-02T14:52:57Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28987 | 200 |
| 2026-12-02T14:52:57Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30646 | 200 |
| 2026-12-02T14:52:58Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29017 | 200 |
| 2026-12-02T14:52:59Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32087 | 200 |
| 2026-12-02T14:53:00Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30326 | 200 |
| 2026-12-02T14:53:01Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29566 | 200 |
| 2026-12-02T14:53:01Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29109 | 200 |
| 2026-12-02T14:53:02Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29704 | 200 |
| 2026-12-02T14:53:03Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28424 | 200 |
| 2026-12-02T14:53:04Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30255 | 200 |
| 2026-12-02T14:53:04Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28844 | 200 |
| 2026-12-02T14:53:05Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29489 | 200 |
| 2026-12-02T14:53:06Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29549 | 200 |
| 2026-12-02T14:53:06Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31263 | 200 |
| 2026-12-02T14:53:07Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29823 | 200 |
| 2026-12-02T14:53:08Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30775 | 200 |
| 2026-12-02T14:53:09Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30016 | 200 |
| 2026-12-02T14:53:09Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29975 | 200 |
| 2026-12-02T14:53:10Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28271 | 200 |
| 2026-12-02T14:53:11Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30970 | 200 |
| 2026-12-02T14:53:12Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29499 | 200 |
| 2026-12-02T14:53:13Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30065 | 200 |
| 2026-12-02T14:53:13Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29023 | 200 |
| 2026-12-02T14:53:14Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31043 | 200 |
| 2026-12-02T14:53:15Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29875 | 200 |
| 2026-12-02T14:53:16Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29540 | 200 |
| 2026-12-02T14:53:16Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29305 | 200 |
| 2026-12-02T14:53:17Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31552 | 200 |
| 2026-12-02T14:53:18Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 33556 | 200 |
| 2026-12-02T14:53:19Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29716 | 200 |
| 2026-12-02T14:53:19Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31122 | 200 |
| 2026-12-02T14:53:20Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30645 | 200 |
| 2026-12-02T14:53:21Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30408 | 200 |
| 2026-12-02T14:53:21Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30025 | 200 |
| 2026-12-02T14:53:22Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31326 | 200 |
| 2026-12-02T14:53:23Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29560 | 200 |
| 2026-12-02T14:53:24Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30570 | 200 |
| 2026-12-02T14:53:25Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30911 | 200 |
| 2026-12-02T14:53:26Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29319 | 200 |
| 2026-12-02T14:53:27Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30552 | 200 |
| 2026-12-02T14:53:27Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29360 | 200 |
| 2026-12-02T14:53:28Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32486 | 200 |
| 2026-12-02T14:53:29Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29861 | 200 |
| 2026-12-02T14:53:30Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30383 | 200 |
| 2026-12-02T14:53:31Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29618 | 200 |
| 2026-12-02T14:53:32Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31424 | 200 |
| 2026-12-02T14:53:33Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30870 | 200 |
| 2026-12-02T14:53:33Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28969 | 200 |
| 2026-12-02T14:53:34Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28721 | 200 |
| 2026-12-02T14:53:35Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28634 | 200 |
| 2026-12-02T14:53:36Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29996 | 200 |
| 2026-12-02T14:53:36Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28403 | 200 |
| 2026-12-02T14:53:37Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31440 | 200 |
| 2026-12-02T14:53:38Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32549 | 200 |
| 2026-12-02T14:53:39Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31731 | 200 |
| 2026-12-02T14:53:40Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30765 | 200 |
| 2026-12-02T14:53:40Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32551 | 200 |
| 2026-12-02T14:53:41Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31015 | 200 |
| 2026-12-02T14:53:42Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31111 | 200 |
| 2026-12-02T14:53:43Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30869 | 200 |
| 2026-12-02T14:53:44Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30099 | 200 |
| 2026-12-02T14:53:44Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29224 | 200 |
| 2026-12-02T14:53:45Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29305 | 200 |
| 2026-12-02T14:53:46Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29322 | 200 |
| 2026-12-02T14:53:47Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30655 | 200 |
| 2026-12-02T14:53:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29880 | 200 |
| 2026-12-02T14:53:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30560 | 200 |
| 2026-12-02T14:53:49Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30047 | 200 |
| 2026-12-02T14:53:50Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30210 | 200 |
| 2026-12-02T14:53:51Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30669 | 200 |
| 2026-12-02T14:53:52Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30649 | 200 |
| 2026-12-02T14:53:53Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29561 | 200 |
| 2026-12-02T14:53:54Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30423 | 200 |
| 2026-12-02T14:53:54Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28640 | 200 |
| 2026-12-02T14:53:55Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29725 | 200 |
| 2026-12-02T14:53:56Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29220 | 200 |
| 2026-12-02T14:53:57Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31313 | 200 |
| 2026-12-02T14:53:58Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29302 | 200 |
| 2026-12-02T14:53:59Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31046 | 200 |
| 2026-12-02T14:54:00Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31048 | 200 |
| 2026-12-02T14:54:00Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30282 | 200 |
| 2026-12-02T14:54:01Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30875 | 200 |
| 2026-12-02T14:54:02Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28840 | 200 |
| 2026-12-02T14:54:03Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31062 | 200 |
| 2026-12-02T14:54:04Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28028 | 200 |
| 2026-12-02T14:54:05Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30482 | 200 |
| 2026-12-02T14:54:06Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29355 | 200 |
| 2026-12-02T14:54:06Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29203 | 200 |
| 2026-12-02T14:54:07Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31282 | 200 |
| 2026-12-02T14:54:08Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30246 | 200 |
| 2026-12-02T14:54:08Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31174 | 200 |
| 2026-12-02T14:54:09Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28599 | 200 |
| 2026-12-02T14:54:10Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 27689 | 200 |
| 2026-12-02T14:54:11Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30218 | 200 |
| 2026-12-02T14:54:12Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29677 | 200 |
| 2026-12-02T14:54:12Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29338 | 200 |
| 2026-12-02T14:54:13Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29911 | 200 |
| 2026-12-02T14:54:14Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31652 | 200 |
| 2026-12-02T14:54:15Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30905 | 200 |
| 2026-12-02T14:54:16Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30754 | 200 |
| 2026-12-02T14:54:16Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30992 | 200 |
| 2026-12-02T14:54:17Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29496 | 200 |
| 2026-12-02T14:54:18Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30331 | 200 |
| 2026-12-02T14:54:19Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28692 | 200 |
| 2026-12-02T14:54:19Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29108 | 200 |
| 2026-12-02T14:54:20Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28259 | 200 |
| 2026-12-02T14:54:21Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30023 | 200 |
| 2026-12-02T14:54:22Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29323 | 200 |
| 2026-12-02T14:54:22Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28963 | 200 |
| 2026-12-02T14:54:23Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31219 | 200 |
| 2026-12-02T14:54:24Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30503 | 200 |
| 2026-12-02T14:54:25Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29876 | 200 |
| 2026-12-02T14:54:26Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31615 | 200 |
| 2026-12-02T14:54:27Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31484 | 200 |
| 2026-12-02T14:54:27Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28555 | 200 |
| 2026-12-02T14:54:28Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31277 | 200 |
| 2026-12-02T14:54:29Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31397 | 200 |
| 2026-12-02T14:54:30Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30386 | 200 |
| 2026-12-02T14:54:31Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30490 | 200 |
| 2026-12-02T14:54:31Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 26529 | 200 |
| 2026-12-02T14:54:32Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31017 | 200 |
| 2026-12-02T14:54:33Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29586 | 200 |
| 2026-12-02T14:54:34Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29982 | 200 |
| 2026-12-02T14:54:35Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29441 | 200 |
| 2026-12-02T14:54:35Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30512 | 200 |
| 2026-12-02T14:54:36Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31559 | 200 |
| 2026-12-02T14:54:37Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30779 | 200 |
| 2026-12-02T14:54:37Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29863 | 200 |
| 2026-12-02T14:54:38Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30617 | 200 |
| 2026-12-02T14:54:39Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29765 | 200 |
| 2026-12-02T14:54:40Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29961 | 200 |
| 2026-12-02T14:54:41Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30587 | 200 |
| 2026-12-02T14:54:41Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29837 | 200 |
| 2026-12-02T14:54:42Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29180 | 200 |
| 2026-12-02T14:54:43Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30437 | 200 |
| 2026-12-02T14:54:44Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30633 | 200 |
| 2026-12-02T14:54:44Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 27934 | 200 |
| 2026-12-02T14:54:45Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29667 | 200 |
| 2026-12-02T14:54:46Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31009 | 200 |
| 2026-12-02T14:54:47Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31863 | 200 |
| 2026-12-02T14:54:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29712 | 200 |
| 2026-12-02T14:54:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30839 | 200 |
| 2026-12-02T14:54:49Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29790 | 200 |
| 2026-12-02T14:54:50Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31023 | 200 |
| 2026-12-02T14:54:51Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30364 | 200 |
| 2026-12-02T14:54:52Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31130 | 200 |
| 2026-12-02T14:54:52Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28710 | 200 |
| 2026-12-02T14:54:53Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30052 | 200 |
| 2026-12-02T14:54:54Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29795 | 200 |
| 2026-12-02T14:54:55Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 27918 | 200 |
| 2026-12-02T14:54:55Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29321 | 200 |
| 2026-12-02T14:54:56Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30119 | 200 |
| 2026-12-02T14:54:57Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30776 | 200 |
| 2026-12-02T14:54:58Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31012 | 200 |
| 2026-12-02T14:54:59Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31780 | 200 |
| 2026-12-02T14:54:59Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30312 | 200 |
| 2026-12-02T14:55:00Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28095 | 200 |
| 2026-12-02T14:55:01Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32126 | 200 |
| 2026-12-02T14:55:02Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30210 | 200 |
| 2026-12-02T14:55:02Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30649 | 200 |
| 2026-12-02T14:55:03Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28089 | 200 |
| 2026-12-02T14:55:04Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32083 | 200 |
| 2026-12-02T14:55:04Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30063 | 200 |
| 2026-12-02T14:55:05Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29972 | 200 |
| 2026-12-02T14:55:06Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31762 | 200 |
| 2026-12-02T14:55:06Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 27210 | 200 |
| 2026-12-02T14:55:07Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30114 | 200 |
| 2026-12-02T14:55:08Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29860 | 200 |
| 2026-12-02T14:55:09Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29622 | 200 |
| 2026-12-02T14:55:10Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30763 | 200 |
| 2026-12-02T14:55:10Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30064 | 200 |
| 2026-12-02T14:55:11Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28865 | 200 |
| 2026-12-02T14:55:11Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31694 | 200 |
| 2026-12-02T14:55:12Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30605 | 200 |
| 2026-12-02T14:55:13Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29132 | 200 |
| 2026-12-02T14:55:14Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31104 | 200 |
| 2026-12-02T14:55:14Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28970 | 200 |
| 2026-12-02T14:55:15Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29210 | 200 |
| 2026-12-02T14:55:16Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31662 | 200 |
| 2026-12-02T14:55:17Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28735 | 200 |
| 2026-12-02T14:55:17Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28672 | 200 |
| 2026-12-02T14:55:18Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29061 | 200 |
| 2026-12-02T14:55:19Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30802 | 200 |
| 2026-12-02T14:55:20Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28218 | 200 |
| 2026-12-02T14:55:21Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31875 | 200 |
| 2026-12-02T14:55:22Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29049 | 200 |
| 2026-12-02T14:55:22Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29506 | 200 |
| 2026-12-02T14:55:23Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29416 | 200 |
| 2026-12-02T14:55:24Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29846 | 200 |
| 2026-12-02T14:55:25Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30104 | 200 |
| 2026-12-02T14:55:26Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29633 | 200 |
| 2026-12-02T14:55:27Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 27999 | 200 |
| 2026-12-02T14:55:27Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30518 | 200 |
| 2026-12-02T14:55:28Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29325 | 200 |
| 2026-12-02T14:55:29Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30691 | 200 |
| 2026-12-02T14:55:30Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32837 | 200 |
| 2026-12-02T14:55:30Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31493 | 200 |
| 2026-12-02T14:55:32Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30711 | 200 |
| 2026-12-02T14:55:33Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29996 | 200 |
| 2026-12-02T14:55:33Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28544 | 200 |
| 2026-12-02T14:55:34Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30322 | 200 |
| 2026-12-02T14:55:36Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30692 | 200 |
| 2026-12-02T14:55:37Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30086 | 200 |
| 2026-12-02T14:55:38Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28138 | 200 |
| 2026-12-02T14:55:38Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29628 | 200 |
| 2026-12-02T14:55:39Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29111 | 200 |
| 2026-12-02T14:55:40Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31128 | 200 |
| 2026-12-02T14:55:40Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28758 | 200 |
| 2026-12-02T14:55:41Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30666 | 200 |
| 2026-12-02T14:55:42Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29742 | 200 |
| 2026-12-02T14:55:43Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29658 | 200 |
| 2026-12-02T14:55:43Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29903 | 200 |
| 2026-12-02T14:55:44Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29591 | 200 |
| 2026-12-02T14:55:45Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29251 | 200 |
| 2026-12-02T14:55:46Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32073 | 200 |
| 2026-12-02T14:55:47Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 27992 | 200 |
| 2026-12-02T14:55:47Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30766 | 200 |
| 2026-12-02T14:55:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30176 | 200 |
| 2026-12-02T14:55:49Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29639 | 200 |
| 2026-12-02T14:55:50Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29744 | 200 |
| 2026-12-02T14:55:50Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30048 | 200 |
| 2026-12-02T14:55:51Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31120 | 200 |
| 2026-12-02T14:55:52Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29462 | 200 |
| 2026-12-02T14:55:52Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32360 | 200 |
| 2026-12-02T14:55:53Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31399 | 200 |
| 2026-12-02T14:55:54Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31604 | 200 |
| 2026-12-02T14:55:54Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31259 | 200 |
| 2026-12-02T14:55:55Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28968 | 200 |
| 2026-12-02T14:55:56Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30205 | 200 |
| 2026-12-02T14:55:57Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30611 | 200 |
| 2026-12-02T14:55:58Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29039 | 200 |
| 2026-12-02T14:55:58Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29287 | 200 |
| 2026-12-02T14:55:59Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28567 | 200 |
| 2026-12-02T14:56:00Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29186 | 200 |
| 2026-12-02T14:56:01Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29978 | 200 |
| 2026-12-02T14:56:02Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32069 | 200 |
| 2026-12-02T14:56:03Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31456 | 200 |
| 2026-12-02T14:56:03Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30001 | 200 |
| 2026-12-02T14:56:04Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31175 | 200 |
| 2026-12-02T14:56:05Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30560 | 200 |
| 2026-12-02T14:56:06Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32020 | 200 |
| 2026-12-02T14:56:06Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30395 | 200 |
| 2026-12-02T14:56:07Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31027 | 200 |
| 2026-12-02T14:56:08Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30584 | 200 |
| 2026-12-02T14:56:09Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32673 | 200 |
| 2026-12-02T14:56:10Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29983 | 200 |
| 2026-12-02T14:56:11Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30670 | 200 |
| 2026-12-02T14:56:11Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29334 | 200 |
| 2026-12-02T14:56:12Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30533 | 200 |
| 2026-12-02T14:56:13Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30131 | 200 |
| 2026-12-02T14:56:14Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32919 | 200 |
| 2026-12-02T14:56:14Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30090 | 200 |
| 2026-12-02T14:56:16Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31355 | 200 |
| 2026-12-02T14:56:16Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30602 | 200 |
| 2026-12-02T14:56:17Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29646 | 200 |
| 2026-12-02T14:56:18Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30505 | 200 |
| 2026-12-02T14:56:19Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28641 | 200 |
| 2026-12-02T14:56:20Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31117 | 200 |
| 2026-12-02T14:56:21Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29948 | 200 |
| 2026-12-02T14:56:21Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28709 | 200 |
| 2026-12-02T14:56:22Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30711 | 200 |
| 2026-12-02T14:56:22Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31029 | 200 |
| 2026-12-02T14:56:23Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30179 | 200 |
| 2026-12-02T14:56:24Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30042 | 200 |
| 2026-12-02T14:56:25Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29874 | 200 |
| 2026-12-02T14:56:25Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31212 | 200 |
| 2026-12-02T14:56:26Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31926 | 200 |
| 2026-12-02T14:56:27Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29663 | 200 |
| 2026-12-02T14:56:27Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30018 | 200 |
| 2026-12-02T14:56:28Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30220 | 200 |
| 2026-12-02T14:56:29Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31022 | 200 |
| 2026-12-02T14:56:30Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31590 | 200 |
| 2026-12-02T14:56:30Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30522 | 200 |
| 2026-12-02T14:56:31Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30371 | 200 |
| 2026-12-02T14:56:32Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29320 | 200 |
| 2026-12-02T14:56:33Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 31845 | 200 |
| 2026-12-02T14:56:33Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 28335 | 200 |
| 2026-12-02T14:56:34Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 30814 | 200 |
| 2026-12-02T14:56:35Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29739 | 200 |
| 2026-12-02T14:56:36Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 32703 | 200 |
| 2026-12-02T14:56:37Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29443 | 200 |
| 2026-12-02T14:56:37Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 texts, rows e4+e3) | model call | tokens 29267 | 200 |
| 2026-12-02T14:56:38Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (12 texts, rows e4+e3) | model call | tokens 5618 | 200 |

MEMORY step 12 (run screen-latency), started by the owner on 2026-12-02: one query-embedding request per question, sequential and timed (default model row E3 through the router, row E4; M10 row E1; M2 row E5). Counts only.

| UTC time | call | kind | hash or rows | size | status |
|---|---|---|---|---|---|
| 2026-12-02T14:59:40Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, warm-up, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T14:59:40Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, warm-up, row E4 (router to E3)) | model call | tokens 22 | 200 |
| 2026-12-02T14:59:41Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, warm-up, row E4 (router to E3)) | model call | tokens 22 | 200 |
| 2026-12-02T14:59:41Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, warm-up, row E4 (router to E3)) | model call | tokens 11 | 200 |
| 2026-12-02T14:59:41Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, warm-up, row E4 (router to E3)) | model call | tokens 22 | 200 |
| 2026-12-02T14:59:42Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T14:59:42Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 22 | 200 |
| 2026-12-02T14:59:43Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 22 | 200 |
| 2026-12-02T14:59:43Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 11 | 200 |
| 2026-12-02T14:59:44Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 22 | 200 |
| 2026-12-02T14:59:44Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 28 | 200 |
| 2026-12-02T14:59:45Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 33 | 200 |
| 2026-12-02T14:59:45Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 15 | 200 |
| 2026-12-02T14:59:46Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 25 | 200 |
| 2026-12-02T14:59:46Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 42 | 200 |
| 2026-12-02T14:59:46Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 23 | 200 |
| 2026-12-02T14:59:47Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 17 | 200 |
| 2026-12-02T14:59:47Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 26 | 200 |
| 2026-12-02T14:59:47Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 28 | 200 |
| 2026-12-02T14:59:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 25 | 200 |
| 2026-12-02T14:59:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 33 | 200 |
| 2026-12-02T14:59:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 30 | 200 |
| 2026-12-02T14:59:49Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 42 | 200 |
| 2026-12-02T14:59:49Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 21 | 200 |
| 2026-12-02T14:59:50Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 37 | 200 |
| 2026-12-02T14:59:50Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 35 | 200 |
| 2026-12-02T14:59:50Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 32 | 200 |
| 2026-12-02T14:59:51Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T14:59:51Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 39 | 200 |
| 2026-12-02T14:59:51Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 37 | 200 |
| 2026-12-02T14:59:52Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 25 | 200 |
| 2026-12-02T14:59:53Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T14:59:53Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 24 | 200 |
| 2026-12-02T14:59:53Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 24 | 200 |
| 2026-12-02T14:59:54Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 34 | 200 |
| 2026-12-02T14:59:54Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 25 | 200 |
| 2026-12-02T14:59:55Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 26 | 200 |
| 2026-12-02T14:59:55Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 25 | 200 |
| 2026-12-02T14:59:55Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 37 | 200 |
| 2026-12-02T14:59:56Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 32 | 200 |
| 2026-12-02T14:59:56Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 28 | 200 |
| 2026-12-02T14:59:57Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 18 | 200 |
| 2026-12-02T14:59:57Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 28 | 200 |
| 2026-12-02T14:59:57Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 22 | 200 |
| 2026-12-02T14:59:58Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 27 | 200 |
| 2026-12-02T14:59:58Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 22 | 200 |
| 2026-12-02T14:59:59Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 23 | 200 |
| 2026-12-02T14:59:59Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 28 | 200 |
| 2026-12-02T14:59:59Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 37 | 200 |
| 2026-12-02T15:00:00Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 27 | 200 |
| 2026-12-02T15:00:00Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 25 | 200 |
| 2026-12-02T15:00:01Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 33 | 200 |
| 2026-12-02T15:00:01Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 21 | 200 |
| 2026-12-02T15:00:02Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T15:00:02Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 37 | 200 |
| 2026-12-02T15:00:02Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 33 | 200 |
| 2026-12-02T15:00:03Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T15:00:03Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 32 | 200 |
| 2026-12-02T15:00:03Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 32 | 200 |
| 2026-12-02T15:00:04Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 32 | 200 |
| 2026-12-02T15:00:04Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 36 | 200 |
| 2026-12-02T15:00:05Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 20 | 200 |
| 2026-12-02T15:00:05Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 39 | 200 |
| 2026-12-02T15:00:05Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 24 | 200 |
| 2026-12-02T15:00:06Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 25 | 200 |
| 2026-12-02T15:00:06Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 36 | 200 |
| 2026-12-02T15:00:07Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 22 | 200 |
| 2026-12-02T15:00:07Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 23 | 200 |
| 2026-12-02T15:00:07Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 33 | 200 |
| 2026-12-02T15:00:08Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 23 | 200 |
| 2026-12-02T15:00:08Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 35 | 200 |
| 2026-12-02T15:00:08Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 33 | 200 |
| 2026-12-02T15:00:09Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 26 | 200 |
| 2026-12-02T15:00:09Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 51 | 200 |
| 2026-12-02T15:00:09Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 24 | 200 |
| 2026-12-02T15:00:10Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 35 | 200 |
| 2026-12-02T15:00:10Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 39 | 200 |
| 2026-12-02T15:00:11Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 18 | 200 |
| 2026-12-02T15:00:11Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 28 | 200 |
| 2026-12-02T15:00:11Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T15:00:12Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 32 | 200 |
| 2026-12-02T15:00:12Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 17 | 200 |
| 2026-12-02T15:00:13Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 39 | 200 |
| 2026-12-02T15:00:13Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 23 | 200 |
| 2026-12-02T15:00:14Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 39 | 200 |
| 2026-12-02T15:00:14Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 22 | 200 |
| 2026-12-02T15:00:15Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 31 | 200 |
| 2026-12-02T15:00:15Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 30 | 200 |
| 2026-12-02T15:00:15Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 19 | 200 |
| 2026-12-02T15:00:16Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 23 | 200 |
| 2026-12-02T15:00:16Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 21 | 200 |
| 2026-12-02T15:00:16Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 27 | 200 |
| 2026-12-02T15:00:17Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 18 | 200 |
| 2026-12-02T15:00:17Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T15:00:17Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 31 | 200 |
| 2026-12-02T15:00:18Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 33 | 200 |
| 2026-12-02T15:00:18Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 12 | 200 |
| 2026-12-02T15:00:19Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 23 | 200 |
| 2026-12-02T15:00:19Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 20 | 200 |
| 2026-12-02T15:00:20Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 19 | 200 |
| 2026-12-02T15:00:20Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 24 | 200 |
| 2026-12-02T15:00:20Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T15:00:21Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 49 | 200 |
| 2026-12-02T15:00:21Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 47 | 200 |
| 2026-12-02T15:00:22Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 39 | 200 |
| 2026-12-02T15:00:22Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 33 | 200 |
| 2026-12-02T15:00:22Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 27 | 200 |
| 2026-12-02T15:00:23Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 34 | 200 |
| 2026-12-02T15:00:23Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T15:00:24Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 46 | 200 |
| 2026-12-02T15:00:24Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 58 | 200 |
| 2026-12-02T15:00:25Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 52 | 200 |
| 2026-12-02T15:00:25Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 39 | 200 |
| 2026-12-02T15:00:25Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 46 | 200 |
| 2026-12-02T15:00:26Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 39 | 200 |
| 2026-12-02T15:00:26Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 36 | 200 |
| 2026-12-02T15:00:27Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 25 | 200 |
| 2026-12-02T15:00:27Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 36 | 200 |
| 2026-12-02T15:00:27Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 34 | 200 |
| 2026-12-02T15:00:28Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 54 | 200 |
| 2026-12-02T15:00:28Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 25 | 200 |
| 2026-12-02T15:00:29Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 54 | 200 |
| 2026-12-02T15:00:29Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 45 | 200 |
| 2026-12-02T15:00:29Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 70 | 200 |
| 2026-12-02T15:00:30Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 32 | 200 |
| 2026-12-02T15:00:30Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 43 | 200 |
| 2026-12-02T15:00:30Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 50 | 200 |
| 2026-12-02T15:00:31Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 30 | 200 |
| 2026-12-02T15:00:31Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 33 | 200 |
| 2026-12-02T15:00:32Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 44 | 200 |
| 2026-12-02T15:00:32Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 35 | 200 |
| 2026-12-02T15:00:33Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 48 | 200 |
| 2026-12-02T15:00:33Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 52 | 200 |
| 2026-12-02T15:00:33Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 40 | 200 |
| 2026-12-02T15:00:34Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 50 | 200 |
| 2026-12-02T15:00:34Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 61 | 200 |
| 2026-12-02T15:00:35Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 34 | 200 |
| 2026-12-02T15:00:35Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 39 | 200 |
| 2026-12-02T15:00:35Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 46 | 200 |
| 2026-12-02T15:00:36Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 33 | 200 |
| 2026-12-02T15:00:36Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 48 | 200 |
| 2026-12-02T15:00:37Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 55 | 200 |
| 2026-12-02T15:00:37Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 33 | 200 |
| 2026-12-02T15:00:37Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 33 | 200 |
| 2026-12-02T15:00:38Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 31 | 200 |
| 2026-12-02T15:00:38Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 36 | 200 |
| 2026-12-02T15:00:38Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 27 | 200 |
| 2026-12-02T15:00:39Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 52 | 200 |
| 2026-12-02T15:00:39Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T15:00:40Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 16 | 200 |
| 2026-12-02T15:00:40Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 27 | 200 |
| 2026-12-02T15:00:41Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 25 | 200 |
| 2026-12-02T15:00:41Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 33 | 200 |
| 2026-12-02T15:00:41Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 34 | 200 |
| 2026-12-02T15:00:42Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 25 | 200 |
| 2026-12-02T15:00:42Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 43 | 200 |
| 2026-12-02T15:00:42Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 25 | 200 |
| 2026-12-02T15:00:43Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 31 | 200 |
| 2026-12-02T15:00:43Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 34 | 200 |
| 2026-12-02T15:00:44Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 16 | 200 |
| 2026-12-02T15:00:44Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 31 | 200 |
| 2026-12-02T15:00:44Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 24 | 200 |
| 2026-12-02T15:00:45Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 40 | 200 |
| 2026-12-02T15:00:45Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T15:00:46Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 23 | 200 |
| 2026-12-02T15:00:46Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 28 | 200 |
| 2026-12-02T15:00:46Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 27 | 200 |
| 2026-12-02T15:00:47Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 32 | 200 |
| 2026-12-02T15:00:47Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 25 | 200 |
| 2026-12-02T15:00:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 40 | 200 |
| 2026-12-02T15:00:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 41 | 200 |
| 2026-12-02T15:00:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 52 | 200 |
| 2026-12-02T15:00:49Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 26 | 200 |
| 2026-12-02T15:00:49Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 28 | 200 |
| 2026-12-02T15:00:50Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 35 | 200 |
| 2026-12-02T15:00:50Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 31 | 200 |
| 2026-12-02T15:00:50Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 41 | 200 |
| 2026-12-02T15:00:51Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 40 | 200 |
| 2026-12-02T15:00:51Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 45 | 200 |
| 2026-12-02T15:00:51Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 32 | 200 |
| 2026-12-02T15:00:52Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 34 | 200 |
| 2026-12-02T15:00:52Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 26 | 200 |
| 2026-12-02T15:00:53Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 26 | 200 |
| 2026-12-02T15:00:53Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 37 | 200 |
| 2026-12-02T15:00:53Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 27 | 200 |
| 2026-12-02T15:00:54Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 39 | 200 |
| 2026-12-02T15:00:54Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 41 | 200 |
| 2026-12-02T15:00:55Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 26 | 200 |
| 2026-12-02T15:00:55Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T15:00:55Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 31 | 200 |
| 2026-12-02T15:00:56Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 22 | 200 |
| 2026-12-02T15:00:56Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 23 | 200 |
| 2026-12-02T15:00:57Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 39 | 200 |
| 2026-12-02T15:00:57Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T15:00:57Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 20 | 200 |
| 2026-12-02T15:00:58Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 27 | 200 |
| 2026-12-02T15:00:58Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 30 | 200 |
| 2026-12-02T15:00:58Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 25 | 200 |
| 2026-12-02T15:00:59Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 25 | 200 |
| 2026-12-02T15:00:59Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 31 | 200 |
| 2026-12-02T15:01:00Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 26 | 200 |
| 2026-12-02T15:01:00Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 11 | 200 |
| 2026-12-02T15:01:01Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 30 | 200 |
| 2026-12-02T15:01:01Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 19 | 200 |
| 2026-12-02T15:01:02Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 22 | 200 |
| 2026-12-02T15:01:02Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 33 | 200 |
| 2026-12-02T15:01:02Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 13 | 200 |
| 2026-12-02T15:01:03Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 28 | 200 |
| 2026-12-02T15:01:03Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T15:01:03Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 22 | 200 |
| 2026-12-02T15:01:04Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 27 | 200 |
| 2026-12-02T15:01:04Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T15:01:05Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 30 | 200 |
| 2026-12-02T15:01:05Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 35 | 200 |
| 2026-12-02T15:01:06Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 28 | 200 |
| 2026-12-02T15:01:06Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 21 | 200 |
| 2026-12-02T15:01:06Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T15:01:07Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 24 | 200 |
| 2026-12-02T15:01:08Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 21 | 200 |
| 2026-12-02T15:01:08Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 31 | 200 |
| 2026-12-02T15:01:08Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 37 | 200 |
| 2026-12-02T15:01:09Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 31 | 200 |
| 2026-12-02T15:01:09Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 28 | 200 |
| 2026-12-02T15:01:09Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 25 | 200 |
| 2026-12-02T15:01:10Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 16 | 200 |
| 2026-12-02T15:01:10Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 30 | 200 |
| 2026-12-02T15:01:11Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 17 | 200 |
| 2026-12-02T15:01:11Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 22 | 200 |
| 2026-12-02T15:01:11Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 28 | 200 |
| 2026-12-02T15:01:12Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 21 | 200 |
| 2026-12-02T15:01:12Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 31 | 200 |
| 2026-12-02T15:01:13Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 18 | 200 |
| 2026-12-02T15:01:13Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 33 | 200 |
| 2026-12-02T15:01:13Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 20 | 200 |
| 2026-12-02T15:01:14Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 20 | 200 |
| 2026-12-02T15:01:14Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 18 | 200 |
| 2026-12-02T15:01:14Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 24 | 200 |
| 2026-12-02T15:01:15Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 31 | 200 |
| 2026-12-02T15:01:15Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 27 | 200 |
| 2026-12-02T15:01:15Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 23 | 200 |
| 2026-12-02T15:01:16Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 17 | 200 |
| 2026-12-02T15:01:16Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 27 | 200 |
| 2026-12-02T15:01:17Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 35 | 200 |
| 2026-12-02T15:01:17Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 32 | 200 |
| 2026-12-02T15:01:18Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 37 | 200 |
| 2026-12-02T15:01:18Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 28 | 200 |
| 2026-12-02T15:01:18Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 24 | 200 |
| 2026-12-02T15:01:19Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 30 | 200 |
| 2026-12-02T15:01:19Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 26 | 200 |
| 2026-12-02T15:01:20Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 22 | 200 |
| 2026-12-02T15:01:20Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 22 | 200 |
| 2026-12-02T15:01:20Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 35 | 200 |
| 2026-12-02T15:01:21Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 24 | 200 |
| 2026-12-02T15:01:21Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 28 | 200 |
| 2026-12-02T15:01:21Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 24 | 200 |
| 2026-12-02T15:01:22Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 22 | 200 |
| 2026-12-02T15:01:22Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 25 | 200 |
| 2026-12-02T15:01:22Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 24 | 200 |
| 2026-12-02T15:01:23Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T15:01:23Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 29 | 200 |
| 2026-12-02T15:01:24Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 21 | 200 |
| 2026-12-02T15:01:24Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 32 | 200 |
| 2026-12-02T15:01:24Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 39 | 200 |
| 2026-12-02T15:01:25Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 58 | 200 |
| 2026-12-02T15:01:25Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 36 | 200 |
| 2026-12-02T15:01:25Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 31 | 200 |
| 2026-12-02T15:01:26Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 41 | 200 |
| 2026-12-02T15:01:26Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 38 | 200 |
| 2026-12-02T15:01:27Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 43 | 200 |
| 2026-12-02T15:01:27Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 38 | 200 |
| 2026-12-02T15:01:28Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (latency, row E4 (router to E3)) | model call | tokens 35 | 200 |
| 2026-12-02T15:01:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, warm-up, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:01:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, warm-up, row E1) | model call | tokens 21 | 200 |
| 2026-12-02T15:01:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, warm-up, row E1) | model call | tokens 21 | 200 |
| 2026-12-02T15:01:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, warm-up, row E1) | model call | tokens 10 | 200 |
| 2026-12-02T15:01:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, warm-up, row E1) | model call | tokens 21 | 200 |
| 2026-12-02T15:01:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:01:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 21 | 200 |
| 2026-12-02T15:01:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 21 | 200 |
| 2026-12-02T15:01:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 10 | 200 |
| 2026-12-02T15:01:31Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 21 | 200 |
| 2026-12-02T15:01:31Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 27 | 200 |
| 2026-12-02T15:01:31Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:01:31Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 14 | 200 |
| 2026-12-02T15:01:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 24 | 200 |
| 2026-12-02T15:01:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 41 | 200 |
| 2026-12-02T15:01:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 22 | 200 |
| 2026-12-02T15:01:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 16 | 200 |
| 2026-12-02T15:01:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 25 | 200 |
| 2026-12-02T15:01:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 29 | 200 |
| 2026-12-02T15:01:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 24 | 200 |
| 2026-12-02T15:01:33Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:01:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 29 | 200 |
| 2026-12-02T15:01:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 41 | 200 |
| 2026-12-02T15:01:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 20 | 200 |
| 2026-12-02T15:01:34Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 36 | 200 |
| 2026-12-02T15:01:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 34 | 200 |
| 2026-12-02T15:01:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 31 | 200 |
| 2026-12-02T15:01:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:01:35Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 38 | 200 |
| 2026-12-02T15:01:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 36 | 200 |
| 2026-12-02T15:01:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 24 | 200 |
| 2026-12-02T15:01:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:01:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 23 | 200 |
| 2026-12-02T15:01:36Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 23 | 200 |
| 2026-12-02T15:01:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 33 | 200 |
| 2026-12-02T15:01:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 24 | 200 |
| 2026-12-02T15:01:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 25 | 200 |
| 2026-12-02T15:01:37Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 24 | 200 |
| 2026-12-02T15:01:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 36 | 200 |
| 2026-12-02T15:01:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 31 | 200 |
| 2026-12-02T15:01:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 27 | 200 |
| 2026-12-02T15:01:38Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 17 | 200 |
| 2026-12-02T15:01:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 26 | 200 |
| 2026-12-02T15:01:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 21 | 200 |
| 2026-12-02T15:01:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 26 | 200 |
| 2026-12-02T15:01:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 21 | 200 |
| 2026-12-02T15:01:39Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 22 | 200 |
| 2026-12-02T15:01:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 29 | 200 |
| 2026-12-02T15:01:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 36 | 200 |
| 2026-12-02T15:01:40Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 26 | 200 |
| 2026-12-02T15:01:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 24 | 200 |
| 2026-12-02T15:01:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:01:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 20 | 200 |
| 2026-12-02T15:01:41Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:01:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 36 | 200 |
| 2026-12-02T15:01:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:01:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:01:42Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 31 | 200 |
| 2026-12-02T15:01:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 31 | 200 |
| 2026-12-02T15:01:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 31 | 200 |
| 2026-12-02T15:01:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 35 | 200 |
| 2026-12-02T15:01:43Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 19 | 200 |
| 2026-12-02T15:01:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 40 | 200 |
| 2026-12-02T15:01:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 23 | 200 |
| 2026-12-02T15:01:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 24 | 200 |
| 2026-12-02T15:01:44Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 35 | 200 |
| 2026-12-02T15:01:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 21 | 200 |
| 2026-12-02T15:01:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 22 | 200 |
| 2026-12-02T15:01:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:01:45Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 22 | 200 |
| 2026-12-02T15:01:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 34 | 200 |
| 2026-12-02T15:01:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:01:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 25 | 200 |
| 2026-12-02T15:01:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 55 | 200 |
| 2026-12-02T15:01:46Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 23 | 200 |
| 2026-12-02T15:01:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 33 | 200 |
| 2026-12-02T15:01:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 38 | 200 |
| 2026-12-02T15:01:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 18 | 200 |
| 2026-12-02T15:01:47Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 27 | 200 |
| 2026-12-02T15:01:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:01:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:01:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 16 | 200 |
| 2026-12-02T15:01:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 38 | 200 |
| 2026-12-02T15:01:48Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 22 | 200 |
| 2026-12-02T15:01:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 38 | 200 |
| 2026-12-02T15:01:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 21 | 200 |
| 2026-12-02T15:01:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 30 | 200 |
| 2026-12-02T15:01:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 29 | 200 |
| 2026-12-02T15:01:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 18 | 200 |
| 2026-12-02T15:01:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 22 | 200 |
| 2026-12-02T15:01:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 20 | 200 |
| 2026-12-02T15:01:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 26 | 200 |
| 2026-12-02T15:01:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 17 | 200 |
| 2026-12-02T15:01:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:01:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 30 | 200 |
| 2026-12-02T15:01:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:01:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 11 | 200 |
| 2026-12-02T15:01:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 26 | 200 |
| 2026-12-02T15:01:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 19 | 200 |
| 2026-12-02T15:01:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 18 | 200 |
| 2026-12-02T15:01:52Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 23 | 200 |
| 2026-12-02T15:01:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:01:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 48 | 200 |
| 2026-12-02T15:01:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 48 | 200 |
| 2026-12-02T15:01:53Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 38 | 200 |
| 2026-12-02T15:01:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:01:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 26 | 200 |
| 2026-12-02T15:01:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 33 | 200 |
| 2026-12-02T15:01:54Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:01:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 47 | 200 |
| 2026-12-02T15:01:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 57 | 200 |
| 2026-12-02T15:01:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 51 | 200 |
| 2026-12-02T15:01:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 38 | 200 |
| 2026-12-02T15:01:55Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 45 | 200 |
| 2026-12-02T15:01:56Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 38 | 200 |
| 2026-12-02T15:01:56Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 35 | 200 |
| 2026-12-02T15:01:56Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 24 | 200 |
| 2026-12-02T15:01:56Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 35 | 200 |
| 2026-12-02T15:01:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 33 | 200 |
| 2026-12-02T15:01:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 54 | 200 |
| 2026-12-02T15:01:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 24 | 200 |
| 2026-12-02T15:01:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 53 | 200 |
| 2026-12-02T15:01:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 44 | 200 |
| 2026-12-02T15:01:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 71 | 200 |
| 2026-12-02T15:01:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:01:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 45 | 200 |
| 2026-12-02T15:01:58Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 49 | 200 |
| 2026-12-02T15:01:59Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 29 | 200 |
| 2026-12-02T15:01:59Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:01:59Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 44 | 200 |
| 2026-12-02T15:01:59Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 34 | 200 |
| 2026-12-02T15:02:00Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 47 | 200 |
| 2026-12-02T15:02:00Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 51 | 200 |
| 2026-12-02T15:02:00Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 39 | 200 |
| 2026-12-02T15:02:00Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 49 | 200 |
| 2026-12-02T15:02:00Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 62 | 200 |
| 2026-12-02T15:02:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:02:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 38 | 200 |
| 2026-12-02T15:02:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 45 | 200 |
| 2026-12-02T15:02:01Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:02:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 47 | 200 |
| 2026-12-02T15:02:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 54 | 200 |
| 2026-12-02T15:02:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:02:02Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 33 | 200 |
| 2026-12-02T15:02:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 30 | 200 |
| 2026-12-02T15:02:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 35 | 200 |
| 2026-12-02T15:02:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 26 | 200 |
| 2026-12-02T15:02:03Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 54 | 200 |
| 2026-12-02T15:02:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 31 | 200 |
| 2026-12-02T15:02:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 15 | 200 |
| 2026-12-02T15:02:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:02:04Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 24 | 200 |
| 2026-12-02T15:02:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:02:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 33 | 200 |
| 2026-12-02T15:02:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 25 | 200 |
| 2026-12-02T15:02:05Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 43 | 200 |
| 2026-12-02T15:02:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 25 | 200 |
| 2026-12-02T15:02:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 30 | 200 |
| 2026-12-02T15:02:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 33 | 200 |
| 2026-12-02T15:02:06Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 15 | 200 |
| 2026-12-02T15:02:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:02:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 23 | 200 |
| 2026-12-02T15:02:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 39 | 200 |
| 2026-12-02T15:02:07Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 29 | 200 |
| 2026-12-02T15:02:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 22 | 200 |
| 2026-12-02T15:02:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 31 | 200 |
| 2026-12-02T15:02:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 27 | 200 |
| 2026-12-02T15:02:08Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 31 | 200 |
| 2026-12-02T15:02:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 25 | 200 |
| 2026-12-02T15:02:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 40 | 200 |
| 2026-12-02T15:02:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 42 | 200 |
| 2026-12-02T15:02:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 52 | 200 |
| 2026-12-02T15:02:09Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 27 | 200 |
| 2026-12-02T15:02:10Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 27 | 200 |
| 2026-12-02T15:02:10Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 34 | 200 |
| 2026-12-02T15:02:10Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 31 | 200 |
| 2026-12-02T15:02:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 40 | 200 |
| 2026-12-02T15:02:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 39 | 200 |
| 2026-12-02T15:02:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 46 | 200 |
| 2026-12-02T15:02:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:02:11Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 33 | 200 |
| 2026-12-02T15:02:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 27 | 200 |
| 2026-12-02T15:02:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 26 | 200 |
| 2026-12-02T15:02:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 36 | 200 |
| 2026-12-02T15:02:12Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 27 | 200 |
| 2026-12-02T15:02:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 39 | 200 |
| 2026-12-02T15:02:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 40 | 200 |
| 2026-12-02T15:02:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 26 | 200 |
| 2026-12-02T15:02:13Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:02:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 31 | 200 |
| 2026-12-02T15:02:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 21 | 200 |
| 2026-12-02T15:02:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 22 | 200 |
| 2026-12-02T15:02:14Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 38 | 200 |
| 2026-12-02T15:02:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:02:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 18 | 200 |
| 2026-12-02T15:02:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 26 | 200 |
| 2026-12-02T15:02:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 29 | 200 |
| 2026-12-02T15:02:15Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 24 | 200 |
| 2026-12-02T15:02:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 23 | 200 |
| 2026-12-02T15:02:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 30 | 200 |
| 2026-12-02T15:02:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 25 | 200 |
| 2026-12-02T15:02:16Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 10 | 200 |
| 2026-12-02T15:02:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 29 | 200 |
| 2026-12-02T15:02:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 19 | 200 |
| 2026-12-02T15:02:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 21 | 200 |
| 2026-12-02T15:02:17Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:02:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 12 | 200 |
| 2026-12-02T15:02:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 27 | 200 |
| 2026-12-02T15:02:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:02:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 21 | 200 |
| 2026-12-02T15:02:18Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 26 | 200 |
| 2026-12-02T15:02:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:02:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 29 | 200 |
| 2026-12-02T15:02:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 34 | 200 |
| 2026-12-02T15:02:19Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 27 | 200 |
| 2026-12-02T15:02:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 20 | 200 |
| 2026-12-02T15:02:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:02:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 24 | 200 |
| 2026-12-02T15:02:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 20 | 200 |
| 2026-12-02T15:02:20Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 30 | 200 |
| 2026-12-02T15:02:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 36 | 200 |
| 2026-12-02T15:02:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 30 | 200 |
| 2026-12-02T15:02:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 27 | 200 |
| 2026-12-02T15:02:21Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 24 | 200 |
| 2026-12-02T15:02:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 15 | 200 |
| 2026-12-02T15:02:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 29 | 200 |
| 2026-12-02T15:02:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 16 | 200 |
| 2026-12-02T15:02:22Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 21 | 200 |
| 2026-12-02T15:02:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 27 | 200 |
| 2026-12-02T15:02:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 20 | 200 |
| 2026-12-02T15:02:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 30 | 200 |
| 2026-12-02T15:02:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 17 | 200 |
| 2026-12-02T15:02:23Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:02:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 19 | 200 |
| 2026-12-02T15:02:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 19 | 200 |
| 2026-12-02T15:02:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 17 | 200 |
| 2026-12-02T15:02:24Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 23 | 200 |
| 2026-12-02T15:02:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:02:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 27 | 200 |
| 2026-12-02T15:02:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 24 | 200 |
| 2026-12-02T15:02:25Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 16 | 200 |
| 2026-12-02T15:02:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:02:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 35 | 200 |
| 2026-12-02T15:02:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:02:26Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 37 | 200 |
| 2026-12-02T15:02:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:02:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 24 | 200 |
| 2026-12-02T15:02:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 32 | 200 |
| 2026-12-02T15:02:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 26 | 200 |
| 2026-12-02T15:02:27Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 21 | 200 |
| 2026-12-02T15:02:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 21 | 200 |
| 2026-12-02T15:02:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 34 | 200 |
| 2026-12-02T15:02:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 24 | 200 |
| 2026-12-02T15:02:28Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 28 | 200 |
| 2026-12-02T15:02:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 23 | 200 |
| 2026-12-02T15:02:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 23 | 200 |
| 2026-12-02T15:02:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 24 | 200 |
| 2026-12-02T15:02:29Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 23 | 200 |
| 2026-12-02T15:02:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 29 | 200 |
| 2026-12-02T15:02:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 30 | 200 |
| 2026-12-02T15:02:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 21 | 200 |
| 2026-12-02T15:02:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 31 | 200 |
| 2026-12-02T15:02:30Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 40 | 200 |
| 2026-12-02T15:02:31Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 57 | 200 |
| 2026-12-02T15:02:31Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 35 | 200 |
| 2026-12-02T15:02:31Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 30 | 200 |
| 2026-12-02T15:02:31Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 42 | 200 |
| 2026-12-02T15:02:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 38 | 200 |
| 2026-12-02T15:02:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 42 | 200 |
| 2026-12-02T15:02:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 37 | 200 |
| 2026-12-02T15:02:32Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (latency, row E1) | model call | tokens 34 | 200 |
| 2026-12-02T15:02:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, warm-up, row E5) | model call | tokens 49 | 200 |
| 2026-12-02T15:02:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, warm-up, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:02:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, warm-up, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:02:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, warm-up, row E5) | model call | tokens 31 | 200 |
| 2026-12-02T15:02:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, warm-up, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:02:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 49 | 200 |
| 2026-12-02T15:02:39Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:02:39Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:02:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 31 | 200 |
| 2026-12-02T15:02:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:02:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:02:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:02:41Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 35 | 200 |
| 2026-12-02T15:02:41Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:02:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 62 | 200 |
| 2026-12-02T15:02:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 43 | 200 |
| 2026-12-02T15:02:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 36 | 200 |
| 2026-12-02T15:02:43Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 46 | 200 |
| 2026-12-02T15:02:43Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 50 | 200 |
| 2026-12-02T15:02:43Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:02:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:02:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 50 | 200 |
| 2026-12-02T15:02:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 62 | 200 |
| 2026-12-02T15:02:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 41 | 200 |
| 2026-12-02T15:02:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 56 | 200 |
| 2026-12-02T15:02:46Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 55 | 200 |
| 2026-12-02T15:02:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 52 | 200 |
| 2026-12-02T15:02:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 49 | 200 |
| 2026-12-02T15:02:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 59 | 200 |
| 2026-12-02T15:02:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 57 | 200 |
| 2026-12-02T15:02:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:02:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:02:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 44 | 200 |
| 2026-12-02T15:02:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 44 | 200 |
| 2026-12-02T15:02:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 54 | 200 |
| 2026-12-02T15:02:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:02:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:02:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:02:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 57 | 200 |
| 2026-12-02T15:02:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 52 | 200 |
| 2026-12-02T15:02:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:02:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 38 | 200 |
| 2026-12-02T15:02:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 47 | 200 |
| 2026-12-02T15:02:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:02:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 47 | 200 |
| 2026-12-02T15:02:55Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:02:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 43 | 200 |
| 2026-12-02T15:02:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 50 | 200 |
| 2026-12-02T15:02:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 57 | 200 |
| 2026-12-02T15:02:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 47 | 200 |
| 2026-12-02T15:02:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:02:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:02:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 41 | 200 |
| 2026-12-02T15:02:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:02:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 57 | 200 |
| 2026-12-02T15:02:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:02:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 49 | 200 |
| 2026-12-02T15:02:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 52 | 200 |
| 2026-12-02T15:03:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 52 | 200 |
| 2026-12-02T15:03:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 52 | 200 |
| 2026-12-02T15:03:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 55 | 200 |
| 2026-12-02T15:03:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 40 | 200 |
| 2026-12-02T15:03:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 61 | 200 |
| 2026-12-02T15:03:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 44 | 200 |
| 2026-12-02T15:03:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:03:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 56 | 200 |
| 2026-12-02T15:03:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:03:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 43 | 200 |
| 2026-12-02T15:03:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:03:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 43 | 200 |
| 2026-12-02T15:03:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 55 | 200 |
| 2026-12-02T15:03:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:03:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 46 | 200 |
| 2026-12-02T15:03:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 76 | 200 |
| 2026-12-02T15:03:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 43 | 200 |
| 2026-12-02T15:03:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 55 | 200 |
| 2026-12-02T15:03:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 59 | 200 |
| 2026-12-02T15:03:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 39 | 200 |
| 2026-12-02T15:03:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:03:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 49 | 200 |
| 2026-12-02T15:03:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:03:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 37 | 200 |
| 2026-12-02T15:03:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 59 | 200 |
| 2026-12-02T15:03:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 43 | 200 |
| 2026-12-02T15:03:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 58 | 200 |
| 2026-12-02T15:03:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:03:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 51 | 200 |
| 2026-12-02T15:03:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 49 | 200 |
| 2026-12-02T15:03:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 39 | 200 |
| 2026-12-02T15:03:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:03:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 41 | 200 |
| 2026-12-02T15:03:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 47 | 200 |
| 2026-12-02T15:03:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 38 | 200 |
| 2026-12-02T15:03:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:03:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 51 | 200 |
| 2026-12-02T15:03:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:03:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 32 | 200 |
| 2026-12-02T15:03:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 47 | 200 |
| 2026-12-02T15:03:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 40 | 200 |
| 2026-12-02T15:03:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 39 | 200 |
| 2026-12-02T15:03:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 43 | 200 |
| 2026-12-02T15:03:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 49 | 200 |
| 2026-12-02T15:03:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 69 | 200 |
| 2026-12-02T15:03:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 69 | 200 |
| 2026-12-02T15:03:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 59 | 200 |
| 2026-12-02T15:03:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:03:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 47 | 200 |
| 2026-12-02T15:03:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 54 | 200 |
| 2026-12-02T15:03:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 49 | 200 |
| 2026-12-02T15:03:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 68 | 200 |
| 2026-12-02T15:03:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 78 | 200 |
| 2026-12-02T15:03:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 72 | 200 |
| 2026-12-02T15:03:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 59 | 200 |
| 2026-12-02T15:03:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 65 | 200 |
| 2026-12-02T15:03:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 59 | 200 |
| 2026-12-02T15:03:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 55 | 200 |
| 2026-12-02T15:03:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:03:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 56 | 200 |
| 2026-12-02T15:03:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 54 | 200 |
| 2026-12-02T15:03:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 74 | 200 |
| 2026-12-02T15:03:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:03:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 74 | 200 |
| 2026-12-02T15:03:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 65 | 200 |
| 2026-12-02T15:03:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 92 | 200 |
| 2026-12-02T15:03:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 52 | 200 |
| 2026-12-02T15:03:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 66 | 200 |
| 2026-12-02T15:03:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 70 | 200 |
| 2026-12-02T15:03:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 50 | 200 |
| 2026-12-02T15:03:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:03:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 65 | 200 |
| 2026-12-02T15:03:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 55 | 200 |
| 2026-12-02T15:03:37Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 67 | 200 |
| 2026-12-02T15:03:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 72 | 200 |
| 2026-12-02T15:03:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 60 | 200 |
| 2026-12-02T15:03:38Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 70 | 200 |
| 2026-12-02T15:03:39Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 83 | 200 |
| 2026-12-02T15:03:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 54 | 200 |
| 2026-12-02T15:03:40Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 59 | 200 |
| 2026-12-02T15:03:41Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 66 | 200 |
| 2026-12-02T15:03:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:03:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 68 | 200 |
| 2026-12-02T15:03:42Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 75 | 200 |
| 2026-12-02T15:03:43Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:03:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 54 | 200 |
| 2026-12-02T15:03:44Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 51 | 200 |
| 2026-12-02T15:03:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 56 | 200 |
| 2026-12-02T15:03:45Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 47 | 200 |
| 2026-12-02T15:03:46Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 74 | 200 |
| 2026-12-02T15:03:46Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 52 | 200 |
| 2026-12-02T15:03:46Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 35 | 200 |
| 2026-12-02T15:03:46Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 49 | 200 |
| 2026-12-02T15:03:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:03:47Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:03:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 54 | 200 |
| 2026-12-02T15:03:48Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 46 | 200 |
| 2026-12-02T15:03:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 63 | 200 |
| 2026-12-02T15:03:49Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 46 | 200 |
| 2026-12-02T15:03:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 51 | 200 |
| 2026-12-02T15:03:50Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 54 | 200 |
| 2026-12-02T15:03:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 36 | 200 |
| 2026-12-02T15:03:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:03:51Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 44 | 200 |
| 2026-12-02T15:03:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 59 | 200 |
| 2026-12-02T15:03:52Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 50 | 200 |
| 2026-12-02T15:03:53Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 43 | 200 |
| 2026-12-02T15:03:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 52 | 200 |
| 2026-12-02T15:03:54Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:03:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 52 | 200 |
| 2026-12-02T15:03:56Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 46 | 200 |
| 2026-12-02T15:03:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 61 | 200 |
| 2026-12-02T15:03:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 63 | 200 |
| 2026-12-02T15:03:57Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 73 | 200 |
| 2026-12-02T15:03:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:03:58Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:03:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 55 | 200 |
| 2026-12-02T15:03:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 52 | 200 |
| 2026-12-02T15:03:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 61 | 200 |
| 2026-12-02T15:03:59Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 60 | 200 |
| 2026-12-02T15:04:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 67 | 200 |
| 2026-12-02T15:04:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:04:00Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 54 | 200 |
| 2026-12-02T15:04:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:04:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 47 | 200 |
| 2026-12-02T15:04:01Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 57 | 200 |
| 2026-12-02T15:04:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:04:02Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 60 | 200 |
| 2026-12-02T15:04:03Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 61 | 200 |
| 2026-12-02T15:04:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 47 | 200 |
| 2026-12-02T15:04:04Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:04:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 52 | 200 |
| 2026-12-02T15:04:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:04:05Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:04:06Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 59 | 200 |
| 2026-12-02T15:04:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:04:07Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 40 | 200 |
| 2026-12-02T15:04:08Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 47 | 200 |
| 2026-12-02T15:04:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 50 | 200 |
| 2026-12-02T15:04:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:04:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:04:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 51 | 200 |
| 2026-12-02T15:04:09Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:04:10Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 31 | 200 |
| 2026-12-02T15:04:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 49 | 200 |
| 2026-12-02T15:04:11Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 39 | 200 |
| 2026-12-02T15:04:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:04:12Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 52 | 200 |
| 2026-12-02T15:04:13Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 33 | 200 |
| 2026-12-02T15:04:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:04:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:04:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:04:14Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 47 | 200 |
| 2026-12-02T15:04:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 49 | 200 |
| 2026-12-02T15:04:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 50 | 200 |
| 2026-12-02T15:04:15Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 55 | 200 |
| 2026-12-02T15:04:16Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:04:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 40 | 200 |
| 2026-12-02T15:04:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 49 | 200 |
| 2026-12-02T15:04:17Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 44 | 200 |
| 2026-12-02T15:04:18Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 41 | 200 |
| 2026-12-02T15:04:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 50 | 200 |
| 2026-12-02T15:04:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 56 | 200 |
| 2026-12-02T15:04:19Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 51 | 200 |
| 2026-12-02T15:04:20Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:04:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:04:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 36 | 200 |
| 2026-12-02T15:04:21Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 50 | 200 |
| 2026-12-02T15:04:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 37 | 200 |
| 2026-12-02T15:04:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:04:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:04:22Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 41 | 200 |
| 2026-12-02T15:04:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 51 | 200 |
| 2026-12-02T15:04:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 38 | 200 |
| 2026-12-02T15:04:23Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:04:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 40 | 200 |
| 2026-12-02T15:04:24Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 40 | 200 |
| 2026-12-02T15:04:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 38 | 200 |
| 2026-12-02T15:04:25Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 44 | 200 |
| 2026-12-02T15:04:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:04:26Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 48 | 200 |
| 2026-12-02T15:04:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:04:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 37 | 200 |
| 2026-12-02T15:04:27Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 49 | 200 |
| 2026-12-02T15:04:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 56 | 200 |
| 2026-12-02T15:04:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:04:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 58 | 200 |
| 2026-12-02T15:04:28Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 49 | 200 |
| 2026-12-02T15:04:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:04:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 53 | 200 |
| 2026-12-02T15:04:29Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 47 | 200 |
| 2026-12-02T15:04:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:04:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 42 | 200 |
| 2026-12-02T15:04:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 55 | 200 |
| 2026-12-02T15:04:30Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:04:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 49 | 200 |
| 2026-12-02T15:04:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 44 | 200 |
| 2026-12-02T15:04:31Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 44 | 200 |
| 2026-12-02T15:04:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 45 | 200 |
| 2026-12-02T15:04:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 44 | 200 |
| 2026-12-02T15:04:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 50 | 200 |
| 2026-12-02T15:04:32Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 51 | 200 |
| 2026-12-02T15:04:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 41 | 200 |
| 2026-12-02T15:04:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 52 | 200 |
| 2026-12-02T15:04:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 61 | 200 |
| 2026-12-02T15:04:33Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 78 | 200 |
| 2026-12-02T15:04:34Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 56 | 200 |
| 2026-12-02T15:04:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 51 | 200 |
| 2026-12-02T15:04:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 63 | 200 |
| 2026-12-02T15:04:35Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 59 | 200 |
| 2026-12-02T15:04:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 63 | 200 |
| 2026-12-02T15:04:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 58 | 200 |
| 2026-12-02T15:04:36Z | POST | https://api.deepinfra.com/v1/openai/embeddings model Qwen/Qwen3-Embedding-8B (latency, row E5) | model call | tokens 55 | 200 |

MEMORY step 13 (run backbone-lite), started by the owner on 2026-12-02: rerank-3-lite on the first 50 chunks of the default pool, one request per question (row E1). Counts only.

| UTC time | call | kind | hash or rows | size | status |
|---|---|---|---|---|---|
| 2026-12-02T15:04:56Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23329 | 200 |
| 2026-12-02T15:04:56Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23323 | 200 |
| 2026-12-02T15:04:56Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 19725 | 200 |
| 2026-12-02T15:04:56Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21985 | 200 |
| 2026-12-02T15:04:57Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22125 | 200 |
| 2026-12-02T15:04:57Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21586 | 200 |
| 2026-12-02T15:04:57Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23244 | 200 |
| 2026-12-02T15:04:57Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22056 | 200 |
| 2026-12-02T15:04:58Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20272 | 200 |
| 2026-12-02T15:04:58Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23153 | 200 |
| 2026-12-02T15:04:58Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21471 | 200 |
| 2026-12-02T15:04:58Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 18129 | 200 |
| 2026-12-02T15:04:59Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22011 | 200 |
| 2026-12-02T15:04:59Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23916 | 200 |
| 2026-12-02T15:04:59Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 19008 | 200 |
| 2026-12-02T15:04:59Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23083 | 200 |
| 2026-12-02T15:05:00Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22665 | 200 |
| 2026-12-02T15:05:00Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23993 | 200 |
| 2026-12-02T15:05:00Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21551 | 200 |
| 2026-12-02T15:05:01Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22208 | 200 |
| 2026-12-02T15:05:01Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23320 | 200 |
| 2026-12-02T15:05:01Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23414 | 200 |
| 2026-12-02T15:05:02Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22337 | 200 |
| 2026-12-02T15:05:02Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24070 | 200 |
| 2026-12-02T15:05:02Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23290 | 200 |
| 2026-12-02T15:05:03Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21370 | 200 |
| 2026-12-02T15:05:03Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22473 | 200 |
| 2026-12-02T15:05:03Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22172 | 200 |
| 2026-12-02T15:05:04Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22497 | 200 |
| 2026-12-02T15:05:04Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24185 | 200 |
| 2026-12-02T15:05:04Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22754 | 200 |
| 2026-12-02T15:05:04Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20415 | 200 |
| 2026-12-02T15:05:05Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20728 | 200 |
| 2026-12-02T15:05:05Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21345 | 200 |
| 2026-12-02T15:05:05Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21759 | 200 |
| 2026-12-02T15:05:05Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20731 | 200 |
| 2026-12-02T15:05:06Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21375 | 200 |
| 2026-12-02T15:05:06Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20555 | 200 |
| 2026-12-02T15:05:06Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22733 | 200 |
| 2026-12-02T15:05:06Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22957 | 200 |
| 2026-12-02T15:05:07Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23449 | 200 |
| 2026-12-02T15:05:07Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20926 | 200 |
| 2026-12-02T15:05:07Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22369 | 200 |
| 2026-12-02T15:05:07Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21566 | 200 |
| 2026-12-02T15:05:08Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23439 | 200 |
| 2026-12-02T15:05:08Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22004 | 200 |
| 2026-12-02T15:05:08Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21984 | 200 |
| 2026-12-02T15:05:08Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20768 | 200 |
| 2026-12-02T15:05:09Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21468 | 200 |
| 2026-12-02T15:05:09Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20785 | 200 |
| 2026-12-02T15:05:09Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 18947 | 200 |
| 2026-12-02T15:05:09Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22847 | 200 |
| 2026-12-02T15:05:10Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20020 | 200 |
| 2026-12-02T15:05:10Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23692 | 200 |
| 2026-12-02T15:05:10Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24314 | 200 |
| 2026-12-02T15:05:10Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24587 | 200 |
| 2026-12-02T15:05:11Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21631 | 200 |
| 2026-12-02T15:05:11Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24495 | 200 |
| 2026-12-02T15:05:11Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21295 | 200 |
| 2026-12-02T15:05:11Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21026 | 200 |
| 2026-12-02T15:05:12Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23410 | 200 |
| 2026-12-02T15:05:12Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 19455 | 200 |
| 2026-12-02T15:05:12Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21547 | 200 |
| 2026-12-02T15:05:13Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21103 | 200 |
| 2026-12-02T15:05:13Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21647 | 200 |
| 2026-12-02T15:05:13Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22962 | 200 |
| 2026-12-02T15:05:13Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23559 | 200 |
| 2026-12-02T15:05:14Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21743 | 200 |
| 2026-12-02T15:05:14Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23816 | 200 |
| 2026-12-02T15:05:14Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21010 | 200 |
| 2026-12-02T15:05:14Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23846 | 200 |
| 2026-12-02T15:05:15Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22059 | 200 |
| 2026-12-02T15:05:15Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20482 | 200 |
| 2026-12-02T15:05:15Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21035 | 200 |
| 2026-12-02T15:05:15Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22481 | 200 |
| 2026-12-02T15:05:16Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22611 | 200 |
| 2026-12-02T15:05:16Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 19655 | 200 |
| 2026-12-02T15:05:16Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24718 | 200 |
| 2026-12-02T15:05:16Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23311 | 200 |
| 2026-12-02T15:05:17Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20101 | 200 |
| 2026-12-02T15:05:17Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22301 | 200 |
| 2026-12-02T15:05:17Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20986 | 200 |
| 2026-12-02T15:05:17Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 18340 | 200 |
| 2026-12-02T15:05:18Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 19077 | 200 |
| 2026-12-02T15:05:18Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21293 | 200 |
| 2026-12-02T15:05:18Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21439 | 200 |
| 2026-12-02T15:05:18Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22144 | 200 |
| 2026-12-02T15:05:19Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 18632 | 200 |
| 2026-12-02T15:05:19Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21195 | 200 |
| 2026-12-02T15:05:19Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23499 | 200 |
| 2026-12-02T15:05:19Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23513 | 200 |
| 2026-12-02T15:05:20Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22486 | 200 |
| 2026-12-02T15:05:20Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 19736 | 200 |
| 2026-12-02T15:05:20Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 19841 | 200 |
| 2026-12-02T15:05:20Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21173 | 200 |
| 2026-12-02T15:05:21Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20168 | 200 |
| 2026-12-02T15:05:21Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23106 | 200 |
| 2026-12-02T15:05:21Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23759 | 200 |
| 2026-12-02T15:05:21Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22740 | 200 |
| 2026-12-02T15:05:21Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22751 | 200 |
| 2026-12-02T15:05:22Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22209 | 200 |
| 2026-12-02T15:05:22Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21676 | 200 |
| 2026-12-02T15:05:22Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22795 | 200 |
| 2026-12-02T15:05:22Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21063 | 200 |
| 2026-12-02T15:05:23Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23401 | 200 |
| 2026-12-02T15:05:23Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 25039 | 200 |
| 2026-12-02T15:05:23Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23438 | 200 |
| 2026-12-02T15:05:24Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23219 | 200 |
| 2026-12-02T15:05:24Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23479 | 200 |
| 2026-12-02T15:05:24Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24200 | 200 |
| 2026-12-02T15:05:24Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21741 | 200 |
| 2026-12-02T15:05:24Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21046 | 200 |
| 2026-12-02T15:05:25Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 18560 | 200 |
| 2026-12-02T15:05:25Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22561 | 200 |
| 2026-12-02T15:05:25Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23830 | 200 |
| 2026-12-02T15:05:26Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21626 | 200 |
| 2026-12-02T15:05:26Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24877 | 200 |
| 2026-12-02T15:05:26Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24172 | 200 |
| 2026-12-02T15:05:27Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 25553 | 200 |
| 2026-12-02T15:05:27Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20796 | 200 |
| 2026-12-02T15:05:28Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23547 | 200 |
| 2026-12-02T15:05:28Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24101 | 200 |
| 2026-12-02T15:05:29Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22272 | 200 |
| 2026-12-02T15:05:29Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 18863 | 200 |
| 2026-12-02T15:05:29Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24636 | 200 |
| 2026-12-02T15:05:29Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22501 | 200 |
| 2026-12-02T15:05:30Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24311 | 200 |
| 2026-12-02T15:05:30Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23548 | 200 |
| 2026-12-02T15:05:30Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20664 | 200 |
| 2026-12-02T15:05:30Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23347 | 200 |
| 2026-12-02T15:05:31Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23390 | 200 |
| 2026-12-02T15:05:31Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21903 | 200 |
| 2026-12-02T15:05:31Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23584 | 200 |
| 2026-12-02T15:05:32Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24147 | 200 |
| 2026-12-02T15:05:32Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23045 | 200 |
| 2026-12-02T15:05:32Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21719 | 200 |
| 2026-12-02T15:05:32Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22321 | 200 |
| 2026-12-02T15:05:33Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20111 | 200 |
| 2026-12-02T15:05:33Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 19529 | 200 |
| 2026-12-02T15:05:33Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23447 | 200 |
| 2026-12-02T15:05:33Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23384 | 200 |
| 2026-12-02T15:05:34Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23638 | 200 |
| 2026-12-02T15:05:34Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24324 | 200 |
| 2026-12-02T15:05:34Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21706 | 200 |
| 2026-12-02T15:05:34Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21165 | 200 |
| 2026-12-02T15:05:35Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22664 | 200 |
| 2026-12-02T15:05:35Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22947 | 200 |
| 2026-12-02T15:05:35Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22478 | 200 |
| 2026-12-02T15:05:36Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23538 | 200 |
| 2026-12-02T15:05:36Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22076 | 200 |
| 2026-12-02T15:05:36Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23034 | 200 |
| 2026-12-02T15:05:36Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23225 | 200 |
| 2026-12-02T15:05:37Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23115 | 200 |
| 2026-12-02T15:05:37Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23040 | 200 |
| 2026-12-02T15:05:37Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 18605 | 200 |
| 2026-12-02T15:05:37Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22017 | 200 |
| 2026-12-02T15:05:38Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22096 | 200 |
| 2026-12-02T15:05:38Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24480 | 200 |
| 2026-12-02T15:05:38Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23708 | 200 |
| 2026-12-02T15:05:38Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23043 | 200 |
| 2026-12-02T15:05:39Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23415 | 200 |
| 2026-12-02T15:05:39Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20248 | 200 |
| 2026-12-02T15:05:39Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21962 | 200 |
| 2026-12-02T15:05:39Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22227 | 200 |
| 2026-12-02T15:05:40Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24417 | 200 |
| 2026-12-02T15:05:40Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 25365 | 200 |
| 2026-12-02T15:05:40Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24785 | 200 |
| 2026-12-02T15:05:41Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22260 | 200 |
| 2026-12-02T15:05:41Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22791 | 200 |
| 2026-12-02T15:05:41Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24239 | 200 |
| 2026-12-02T15:05:42Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23239 | 200 |
| 2026-12-02T15:05:42Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24219 | 200 |
| 2026-12-02T15:05:42Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23307 | 200 |
| 2026-12-02T15:05:42Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23274 | 200 |
| 2026-12-02T15:05:43Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22896 | 200 |
| 2026-12-02T15:05:43Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22202 | 200 |
| 2026-12-02T15:05:43Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23175 | 200 |
| 2026-12-02T15:05:43Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22780 | 200 |
| 2026-12-02T15:05:44Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24016 | 200 |
| 2026-12-02T15:05:44Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20593 | 200 |
| 2026-12-02T15:05:44Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22699 | 200 |
| 2026-12-02T15:05:44Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24775 | 200 |
| 2026-12-02T15:05:45Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22424 | 200 |
| 2026-12-02T15:05:45Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22893 | 200 |
| 2026-12-02T15:05:45Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22779 | 200 |
| 2026-12-02T15:05:45Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 19826 | 200 |
| 2026-12-02T15:05:46Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 18805 | 200 |
| 2026-12-02T15:05:46Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22307 | 200 |
| 2026-12-02T15:05:46Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20186 | 200 |
| 2026-12-02T15:05:46Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22353 | 200 |
| 2026-12-02T15:05:47Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22051 | 200 |
| 2026-12-02T15:05:47Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 19071 | 200 |
| 2026-12-02T15:05:47Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20980 | 200 |
| 2026-12-02T15:05:47Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21471 | 200 |
| 2026-12-02T15:05:48Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22841 | 200 |
| 2026-12-02T15:05:48Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22237 | 200 |
| 2026-12-02T15:05:48Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21432 | 200 |
| 2026-12-02T15:05:48Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22251 | 200 |
| 2026-12-02T15:05:49Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21853 | 200 |
| 2026-12-02T15:05:49Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22012 | 200 |
| 2026-12-02T15:05:49Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22480 | 200 |
| 2026-12-02T15:05:49Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21391 | 200 |
| 2026-12-02T15:05:50Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21323 | 200 |
| 2026-12-02T15:05:50Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20166 | 200 |
| 2026-12-02T15:05:50Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20452 | 200 |
| 2026-12-02T15:05:50Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 18724 | 200 |
| 2026-12-02T15:05:51Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24086 | 200 |
| 2026-12-02T15:05:51Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22074 | 200 |
| 2026-12-02T15:05:51Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21830 | 200 |
| 2026-12-02T15:05:51Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20470 | 200 |
| 2026-12-02T15:05:52Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21498 | 200 |
| 2026-12-02T15:05:52Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22906 | 200 |
| 2026-12-02T15:05:52Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23404 | 200 |
| 2026-12-02T15:05:53Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21027 | 200 |
| 2026-12-02T15:05:53Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22230 | 200 |
| 2026-12-02T15:05:53Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24773 | 200 |
| 2026-12-02T15:05:53Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21975 | 200 |
| 2026-12-02T15:05:54Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21092 | 200 |
| 2026-12-02T15:05:54Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22959 | 200 |
| 2026-12-02T15:05:54Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20804 | 200 |
| 2026-12-02T15:05:55Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20714 | 200 |
| 2026-12-02T15:05:55Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22840 | 200 |
| 2026-12-02T15:05:55Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21580 | 200 |
| 2026-12-02T15:05:55Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20208 | 200 |
| 2026-12-02T15:05:56Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21222 | 200 |
| 2026-12-02T15:05:56Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 19653 | 200 |
| 2026-12-02T15:05:56Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20935 | 200 |
| 2026-12-02T15:05:57Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22931 | 200 |
| 2026-12-02T15:05:57Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 18613 | 200 |
| 2026-12-02T15:05:57Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20459 | 200 |
| 2026-12-02T15:05:58Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 19483 | 200 |
| 2026-12-02T15:05:58Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21527 | 200 |
| 2026-12-02T15:05:58Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21835 | 200 |
| 2026-12-02T15:05:58Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21350 | 200 |
| 2026-12-02T15:05:58Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21359 | 200 |
| 2026-12-02T15:05:59Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21095 | 200 |
| 2026-12-02T15:05:59Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22058 | 200 |
| 2026-12-02T15:05:59Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21987 | 200 |
| 2026-12-02T15:05:59Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21888 | 200 |
| 2026-12-02T15:06:00Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22749 | 200 |
| 2026-12-02T15:06:00Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23462 | 200 |
| 2026-12-02T15:06:00Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22598 | 200 |
| 2026-12-02T15:06:00Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23199 | 200 |
| 2026-12-02T15:06:01Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21994 | 200 |
| 2026-12-02T15:06:01Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24871 | 200 |
| 2026-12-02T15:06:01Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20709 | 200 |
| 2026-12-02T15:06:01Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21986 | 200 |
| 2026-12-02T15:06:02Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 19981 | 200 |
| 2026-12-02T15:06:02Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22490 | 200 |
| 2026-12-02T15:06:02Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22394 | 200 |
| 2026-12-02T15:06:02Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22365 | 200 |
| 2026-12-02T15:06:03Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23240 | 200 |
| 2026-12-02T15:06:03Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 20005 | 200 |
| 2026-12-02T15:06:03Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22301 | 200 |
| 2026-12-02T15:06:03Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23148 | 200 |
| 2026-12-02T15:06:04Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 22322 | 200 |
| 2026-12-02T15:06:04Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21882 | 200 |
| 2026-12-02T15:06:04Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23113 | 200 |
| 2026-12-02T15:06:04Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24718 | 200 |
| 2026-12-02T15:06:05Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23383 | 200 |
| 2026-12-02T15:06:05Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21898 | 200 |
| 2026-12-02T15:06:05Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23484 | 200 |
| 2026-12-02T15:06:05Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 24044 | 200 |
| 2026-12-02T15:06:06Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21795 | 200 |
| 2026-12-02T15:06:06Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 21197 | 200 |
| 2026-12-02T15:06:06Z | POST | api.voyageai.com/v1/rerank model rerank-3-lite (pool default, 50 documents, row e1, run backbone-lite) | model call | tokens 23293 | 200 |

MEMORY step 14 (run backbone-k75), started by the owner on 2026-12-02: rerank-3 on the first 75 chunks of the default pool, one request per question (row E1). Counts only.

| UTC time | call | kind | hash or rows | size | status |
|---|---|---|---|---|---|
| 2026-12-02T15:06:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34601 | 200 |
| 2026-12-02T15:06:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34119 | 200 |
| 2026-12-02T15:06:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 30811 | 200 |
| 2026-12-02T15:06:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32851 | 200 |
| 2026-12-02T15:06:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33548 | 200 |
| 2026-12-02T15:06:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33231 | 200 |
| 2026-12-02T15:06:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34970 | 200 |
| 2026-12-02T15:06:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31129 | 200 |
| 2026-12-02T15:06:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 30712 | 200 |
| 2026-12-02T15:06:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34087 | 200 |
| 2026-12-02T15:06:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31991 | 200 |
| 2026-12-02T15:06:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 26603 | 200 |
| 2026-12-02T15:06:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33640 | 200 |
| 2026-12-02T15:06:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35265 | 200 |
| 2026-12-02T15:06:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 28563 | 200 |
| 2026-12-02T15:06:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33811 | 200 |
| 2026-12-02T15:06:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34549 | 200 |
| 2026-12-02T15:06:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35468 | 200 |
| 2026-12-02T15:06:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32283 | 200 |
| 2026-12-02T15:06:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34366 | 200 |
| 2026-12-02T15:06:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35287 | 200 |
| 2026-12-02T15:06:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35680 | 200 |
| 2026-12-02T15:06:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34159 | 200 |
| 2026-12-02T15:06:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36121 | 200 |
| 2026-12-02T15:06:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34141 | 200 |
| 2026-12-02T15:06:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32799 | 200 |
| 2026-12-02T15:06:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33290 | 200 |
| 2026-12-02T15:06:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32512 | 200 |
| 2026-12-02T15:06:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33389 | 200 |
| 2026-12-02T15:06:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35705 | 200 |
| 2026-12-02T15:06:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33066 | 200 |
| 2026-12-02T15:06:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 30996 | 200 |
| 2026-12-02T15:06:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31179 | 200 |
| 2026-12-02T15:06:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32395 | 200 |
| 2026-12-02T15:06:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33161 | 200 |
| 2026-12-02T15:06:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31418 | 200 |
| 2026-12-02T15:06:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31975 | 200 |
| 2026-12-02T15:06:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31225 | 200 |
| 2026-12-02T15:06:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32518 | 200 |
| 2026-12-02T15:06:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34930 | 200 |
| 2026-12-02T15:06:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34815 | 200 |
| 2026-12-02T15:06:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31233 | 200 |
| 2026-12-02T15:06:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32780 | 200 |
| 2026-12-02T15:06:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33063 | 200 |
| 2026-12-02T15:06:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33868 | 200 |
| 2026-12-02T15:06:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33422 | 200 |
| 2026-12-02T15:06:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32389 | 200 |
| 2026-12-02T15:06:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32106 | 200 |
| 2026-12-02T15:06:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31725 | 200 |
| 2026-12-02T15:06:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31374 | 200 |
| 2026-12-02T15:06:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 29194 | 200 |
| 2026-12-02T15:06:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33772 | 200 |
| 2026-12-02T15:06:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31333 | 200 |
| 2026-12-02T15:06:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35088 | 200 |
| 2026-12-02T15:06:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36656 | 200 |
| 2026-12-02T15:06:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36028 | 200 |
| 2026-12-02T15:06:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32110 | 200 |
| 2026-12-02T15:06:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36906 | 200 |
| 2026-12-02T15:06:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32649 | 200 |
| 2026-12-02T15:06:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31585 | 200 |
| 2026-12-02T15:06:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35464 | 200 |
| 2026-12-02T15:06:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 29145 | 200 |
| 2026-12-02T15:06:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33012 | 200 |
| 2026-12-02T15:06:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31474 | 200 |
| 2026-12-02T15:06:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32574 | 200 |
| 2026-12-02T15:06:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34786 | 200 |
| 2026-12-02T15:06:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35253 | 200 |
| 2026-12-02T15:06:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32673 | 200 |
| 2026-12-02T15:06:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35233 | 200 |
| 2026-12-02T15:06:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31641 | 200 |
| 2026-12-02T15:06:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35207 | 200 |
| 2026-12-02T15:06:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32137 | 200 |
| 2026-12-02T15:06:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 30375 | 200 |
| 2026-12-02T15:06:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32590 | 200 |
| 2026-12-02T15:06:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33142 | 200 |
| 2026-12-02T15:06:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33592 | 200 |
| 2026-12-02T15:06:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 29241 | 200 |
| 2026-12-02T15:06:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36853 | 200 |
| 2026-12-02T15:06:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34020 | 200 |
| 2026-12-02T15:06:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31112 | 200 |
| 2026-12-02T15:06:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33723 | 200 |
| 2026-12-02T15:06:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31339 | 200 |
| 2026-12-02T15:06:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 27351 | 200 |
| 2026-12-02T15:06:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 30313 | 200 |
| 2026-12-02T15:06:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31902 | 200 |
| 2026-12-02T15:06:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31550 | 200 |
| 2026-12-02T15:06:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33836 | 200 |
| 2026-12-02T15:06:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 29090 | 200 |
| 2026-12-02T15:06:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32345 | 200 |
| 2026-12-02T15:06:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34390 | 200 |
| 2026-12-02T15:06:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34315 | 200 |
| 2026-12-02T15:06:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33725 | 200 |
| 2026-12-02T15:06:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 29724 | 200 |
| 2026-12-02T15:06:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 28993 | 200 |
| 2026-12-02T15:06:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31776 | 200 |
| 2026-12-02T15:06:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31276 | 200 |
| 2026-12-02T15:06:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34947 | 200 |
| 2026-12-02T15:06:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35726 | 200 |
| 2026-12-02T15:06:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34882 | 200 |
| 2026-12-02T15:07:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33716 | 200 |
| 2026-12-02T15:07:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33369 | 200 |
| 2026-12-02T15:07:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32870 | 200 |
| 2026-12-02T15:07:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34292 | 200 |
| 2026-12-02T15:07:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31869 | 200 |
| 2026-12-02T15:07:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36115 | 200 |
| 2026-12-02T15:07:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 37569 | 200 |
| 2026-12-02T15:07:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34885 | 200 |
| 2026-12-02T15:07:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35706 | 200 |
| 2026-12-02T15:07:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35128 | 200 |
| 2026-12-02T15:07:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35472 | 200 |
| 2026-12-02T15:07:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33117 | 200 |
| 2026-12-02T15:07:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31380 | 200 |
| 2026-12-02T15:07:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 29074 | 200 |
| 2026-12-02T15:07:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33505 | 200 |
| 2026-12-02T15:07:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34861 | 200 |
| 2026-12-02T15:07:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32818 | 200 |
| 2026-12-02T15:07:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36377 | 200 |
| 2026-12-02T15:07:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36511 | 200 |
| 2026-12-02T15:07:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 37778 | 200 |
| 2026-12-02T15:07:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31188 | 200 |
| 2026-12-02T15:07:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35009 | 200 |
| 2026-12-02T15:07:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35254 | 200 |
| 2026-12-02T15:07:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33415 | 200 |
| 2026-12-02T15:07:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 28698 | 200 |
| 2026-12-02T15:07:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 37120 | 200 |
| 2026-12-02T15:07:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33767 | 200 |
| 2026-12-02T15:07:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36313 | 200 |
| 2026-12-02T15:07:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34750 | 200 |
| 2026-12-02T15:07:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32837 | 200 |
| 2026-12-02T15:07:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35780 | 200 |
| 2026-12-02T15:07:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33542 | 200 |
| 2026-12-02T15:07:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32901 | 200 |
| 2026-12-02T15:07:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34970 | 200 |
| 2026-12-02T15:07:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36157 | 200 |
| 2026-12-02T15:07:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35227 | 200 |
| 2026-12-02T15:07:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33397 | 200 |
| 2026-12-02T15:07:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33523 | 200 |
| 2026-12-02T15:07:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 29629 | 200 |
| 2026-12-02T15:07:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 29809 | 200 |
| 2026-12-02T15:07:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35221 | 200 |
| 2026-12-02T15:07:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35220 | 200 |
| 2026-12-02T15:07:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34657 | 200 |
| 2026-12-02T15:07:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36074 | 200 |
| 2026-12-02T15:07:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32505 | 200 |
| 2026-12-02T15:07:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 30742 | 200 |
| 2026-12-02T15:07:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34231 | 200 |
| 2026-12-02T15:07:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34276 | 200 |
| 2026-12-02T15:07:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34596 | 200 |
| 2026-12-02T15:07:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33741 | 200 |
| 2026-12-02T15:07:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32945 | 200 |
| 2026-12-02T15:07:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34459 | 200 |
| 2026-12-02T15:07:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35459 | 200 |
| 2026-12-02T15:07:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35847 | 200 |
| 2026-12-02T15:07:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35208 | 200 |
| 2026-12-02T15:07:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 28719 | 200 |
| 2026-12-02T15:07:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33193 | 200 |
| 2026-12-02T15:07:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33250 | 200 |
| 2026-12-02T15:07:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36615 | 200 |
| 2026-12-02T15:07:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35477 | 200 |
| 2026-12-02T15:07:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33940 | 200 |
| 2026-12-02T15:07:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34903 | 200 |
| 2026-12-02T15:07:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31757 | 200 |
| 2026-12-02T15:08:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32482 | 200 |
| 2026-12-02T15:08:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33653 | 200 |
| 2026-12-02T15:08:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35123 | 200 |
| 2026-12-02T15:08:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 37122 | 200 |
| 2026-12-02T15:08:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 37198 | 200 |
| 2026-12-02T15:08:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34069 | 200 |
| 2026-12-02T15:08:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33757 | 200 |
| 2026-12-02T15:08:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36283 | 200 |
| 2026-12-02T15:08:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34887 | 200 |
| 2026-12-02T15:08:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36128 | 200 |
| 2026-12-02T15:08:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35301 | 200 |
| 2026-12-02T15:08:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35375 | 200 |
| 2026-12-02T15:08:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35400 | 200 |
| 2026-12-02T15:08:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32470 | 200 |
| 2026-12-02T15:08:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34913 | 200 |
| 2026-12-02T15:08:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34335 | 200 |
| 2026-12-02T15:08:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35577 | 200 |
| 2026-12-02T15:08:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33116 | 200 |
| 2026-12-02T15:08:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33500 | 200 |
| 2026-12-02T15:08:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36503 | 200 |
| 2026-12-02T15:08:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33188 | 200 |
| 2026-12-02T15:08:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34096 | 200 |
| 2026-12-02T15:08:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34064 | 200 |
| 2026-12-02T15:08:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 29613 | 200 |
| 2026-12-02T15:08:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 29054 | 200 |
| 2026-12-02T15:08:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33334 | 200 |
| 2026-12-02T15:08:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 29767 | 200 |
| 2026-12-02T15:08:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33030 | 200 |
| 2026-12-02T15:08:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32897 | 200 |
| 2026-12-02T15:08:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 28808 | 200 |
| 2026-12-02T15:08:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31218 | 200 |
| 2026-12-02T15:08:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31392 | 200 |
| 2026-12-02T15:08:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32963 | 200 |
| 2026-12-02T15:08:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31934 | 200 |
| 2026-12-02T15:08:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32015 | 200 |
| 2026-12-02T15:08:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34176 | 200 |
| 2026-12-02T15:08:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33526 | 200 |
| 2026-12-02T15:08:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33326 | 200 |
| 2026-12-02T15:08:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34465 | 200 |
| 2026-12-02T15:08:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32343 | 200 |
| 2026-12-02T15:08:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31345 | 200 |
| 2026-12-02T15:08:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 30938 | 200 |
| 2026-12-02T15:08:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 29570 | 200 |
| 2026-12-02T15:08:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 28304 | 200 |
| 2026-12-02T15:08:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35217 | 200 |
| 2026-12-02T15:08:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33230 | 200 |
| 2026-12-02T15:08:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31323 | 200 |
| 2026-12-02T15:08:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 27584 | 200 |
| 2026-12-02T15:08:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 29955 | 200 |
| 2026-12-02T15:08:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33657 | 200 |
| 2026-12-02T15:08:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35036 | 200 |
| 2026-12-02T15:08:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31818 | 200 |
| 2026-12-02T15:08:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33460 | 200 |
| 2026-12-02T15:08:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36024 | 200 |
| 2026-12-02T15:08:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33147 | 200 |
| 2026-12-02T15:08:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31627 | 200 |
| 2026-12-02T15:08:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34150 | 200 |
| 2026-12-02T15:08:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31594 | 200 |
| 2026-12-02T15:08:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31327 | 200 |
| 2026-12-02T15:08:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33693 | 200 |
| 2026-12-02T15:08:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31773 | 200 |
| 2026-12-02T15:08:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 30950 | 200 |
| 2026-12-02T15:08:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32218 | 200 |
| 2026-12-02T15:09:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 30467 | 200 |
| 2026-12-02T15:09:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 30450 | 200 |
| 2026-12-02T15:09:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33857 | 200 |
| 2026-12-02T15:09:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 28613 | 200 |
| 2026-12-02T15:09:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31489 | 200 |
| 2026-12-02T15:09:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 29537 | 200 |
| 2026-12-02T15:09:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 30984 | 200 |
| 2026-12-02T15:09:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32000 | 200 |
| 2026-12-02T15:09:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31839 | 200 |
| 2026-12-02T15:09:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32861 | 200 |
| 2026-12-02T15:09:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32128 | 200 |
| 2026-12-02T15:09:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33940 | 200 |
| 2026-12-02T15:09:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33812 | 200 |
| 2026-12-02T15:09:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33365 | 200 |
| 2026-12-02T15:09:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33841 | 200 |
| 2026-12-02T15:09:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34971 | 200 |
| 2026-12-02T15:09:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32768 | 200 |
| 2026-12-02T15:09:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34555 | 200 |
| 2026-12-02T15:09:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33398 | 200 |
| 2026-12-02T15:09:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36671 | 200 |
| 2026-12-02T15:09:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 31774 | 200 |
| 2026-12-02T15:09:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33382 | 200 |
| 2026-12-02T15:09:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 30404 | 200 |
| 2026-12-02T15:09:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34380 | 200 |
| 2026-12-02T15:09:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33604 | 200 |
| 2026-12-02T15:09:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33315 | 200 |
| 2026-12-02T15:09:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34647 | 200 |
| 2026-12-02T15:09:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 30568 | 200 |
| 2026-12-02T15:09:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33618 | 200 |
| 2026-12-02T15:09:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34089 | 200 |
| 2026-12-02T15:09:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32317 | 200 |
| 2026-12-02T15:09:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32450 | 200 |
| 2026-12-02T15:09:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35845 | 200 |
| 2026-12-02T15:09:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 37333 | 200 |
| 2026-12-02T15:09:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34370 | 200 |
| 2026-12-02T15:09:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 33610 | 200 |
| 2026-12-02T15:09:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35688 | 200 |
| 2026-12-02T15:09:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 36173 | 200 |
| 2026-12-02T15:09:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 34207 | 200 |
| 2026-12-02T15:09:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 32048 | 200 |
| 2026-12-02T15:09:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 75 documents, row e1, run backbone-k75) | model call | tokens 35012 | 200 |

MEMORY step 11 (run screen-rerank), started by the owner on 2026-12-02: rerank-3 on the first 50 chunks of five pools (default, M10, M2, the tuned model, M1), one request per question and pool (row E1). Counts only.

| UTC time | call | kind | hash or rows | size | status |
|---|---|---|---|---|---|
| 2026-12-02T20:45:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23329 | 200 |
| 2026-12-02T20:45:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23323 | 200 |
| 2026-12-02T20:45:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 19725 | 200 |
| 2026-12-02T20:45:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21985 | 200 |
| 2026-12-02T20:45:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22125 | 200 |
| 2026-12-02T20:45:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21586 | 200 |
| 2026-12-02T20:45:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23244 | 200 |
| 2026-12-02T20:45:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22056 | 200 |
| 2026-12-02T20:45:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20272 | 200 |
| 2026-12-02T20:45:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23153 | 200 |
| 2026-12-02T20:45:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21471 | 200 |
| 2026-12-02T20:45:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 18129 | 200 |
| 2026-12-02T20:45:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22011 | 200 |
| 2026-12-02T20:45:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23916 | 200 |
| 2026-12-02T20:45:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 19008 | 200 |
| 2026-12-02T20:45:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23083 | 200 |
| 2026-12-02T20:45:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22665 | 200 |
| 2026-12-02T20:45:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23993 | 200 |
| 2026-12-02T20:45:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21551 | 200 |
| 2026-12-02T20:45:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22208 | 200 |
| 2026-12-02T20:45:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23320 | 200 |
| 2026-12-02T20:45:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23414 | 200 |
| 2026-12-02T20:45:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22337 | 200 |
| 2026-12-02T20:45:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24070 | 200 |
| 2026-12-02T20:45:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23290 | 200 |
| 2026-12-02T20:45:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21370 | 200 |
| 2026-12-02T20:45:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22473 | 200 |
| 2026-12-02T20:45:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22172 | 200 |
| 2026-12-02T20:45:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22497 | 200 |
| 2026-12-02T20:45:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24185 | 200 |
| 2026-12-02T20:45:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22754 | 200 |
| 2026-12-02T20:45:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20415 | 200 |
| 2026-12-02T20:45:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20728 | 200 |
| 2026-12-02T20:45:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21345 | 200 |
| 2026-12-02T20:45:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21759 | 200 |
| 2026-12-02T20:45:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20731 | 200 |
| 2026-12-02T20:45:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21375 | 200 |
| 2026-12-02T20:45:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20555 | 200 |
| 2026-12-02T20:45:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22733 | 200 |
| 2026-12-02T20:45:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22957 | 200 |
| 2026-12-02T20:45:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23449 | 200 |
| 2026-12-02T20:45:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20926 | 200 |
| 2026-12-02T20:45:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22369 | 200 |
| 2026-12-02T20:45:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21566 | 200 |
| 2026-12-02T20:45:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23439 | 200 |
| 2026-12-02T20:45:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22004 | 200 |
| 2026-12-02T20:45:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21984 | 200 |
| 2026-12-02T20:45:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20768 | 200 |
| 2026-12-02T20:45:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21468 | 200 |
| 2026-12-02T20:45:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20785 | 200 |
| 2026-12-02T20:45:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 18947 | 200 |
| 2026-12-02T20:45:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22847 | 200 |
| 2026-12-02T20:45:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20020 | 200 |
| 2026-12-02T20:45:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23692 | 200 |
| 2026-12-02T20:45:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24314 | 200 |
| 2026-12-02T20:46:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24587 | 200 |
| 2026-12-02T20:46:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21631 | 200 |
| 2026-12-02T20:46:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24495 | 200 |
| 2026-12-02T20:46:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21295 | 200 |
| 2026-12-02T20:46:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21026 | 200 |
| 2026-12-02T20:46:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23410 | 200 |
| 2026-12-02T20:46:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 19455 | 200 |
| 2026-12-02T20:46:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21547 | 200 |
| 2026-12-02T20:46:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21103 | 200 |
| 2026-12-02T20:46:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21647 | 200 |
| 2026-12-02T20:46:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22962 | 200 |
| 2026-12-02T20:46:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23559 | 200 |
| 2026-12-02T20:46:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21743 | 200 |
| 2026-12-02T20:46:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23816 | 200 |
| 2026-12-02T20:46:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21010 | 200 |
| 2026-12-02T20:46:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23846 | 200 |
| 2026-12-02T20:46:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22059 | 200 |
| 2026-12-02T20:46:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20482 | 200 |
| 2026-12-02T20:46:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21035 | 200 |
| 2026-12-02T20:46:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22481 | 200 |
| 2026-12-02T20:46:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22611 | 200 |
| 2026-12-02T20:46:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 19655 | 200 |
| 2026-12-02T20:46:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24718 | 200 |
| 2026-12-02T20:46:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23311 | 200 |
| 2026-12-02T20:46:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20101 | 200 |
| 2026-12-02T20:46:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22301 | 200 |
| 2026-12-02T20:46:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20986 | 200 |
| 2026-12-02T20:46:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 18340 | 200 |
| 2026-12-02T20:46:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 19077 | 200 |
| 2026-12-02T20:46:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21293 | 200 |
| 2026-12-02T20:46:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21439 | 200 |
| 2026-12-02T20:46:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22144 | 200 |
| 2026-12-02T20:46:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 18632 | 200 |
| 2026-12-02T20:46:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21195 | 200 |
| 2026-12-02T20:46:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23499 | 200 |
| 2026-12-02T20:46:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23513 | 200 |
| 2026-12-02T20:46:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22486 | 200 |
| 2026-12-02T20:46:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 19736 | 200 |
| 2026-12-02T20:46:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 19841 | 200 |
| 2026-12-02T20:46:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21173 | 200 |
| 2026-12-02T20:46:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20168 | 200 |
| 2026-12-02T20:46:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23106 | 200 |
| 2026-12-02T20:46:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23759 | 200 |
| 2026-12-02T20:46:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22740 | 200 |
| 2026-12-02T20:46:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22751 | 200 |
| 2026-12-02T20:46:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22209 | 200 |
| 2026-12-02T20:46:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21676 | 200 |
| 2026-12-02T20:46:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22795 | 200 |
| 2026-12-02T20:46:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21063 | 200 |
| 2026-12-02T20:46:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23401 | 200 |
| 2026-12-02T20:46:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 25039 | 200 |
| 2026-12-02T20:46:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23438 | 200 |
| 2026-12-02T20:46:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23219 | 200 |
| 2026-12-02T20:46:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23479 | 200 |
| 2026-12-02T20:46:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24200 | 200 |
| 2026-12-02T20:46:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21741 | 200 |
| 2026-12-02T20:46:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21046 | 200 |
| 2026-12-02T20:46:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 18560 | 200 |
| 2026-12-02T20:46:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22561 | 200 |
| 2026-12-02T20:46:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23830 | 200 |
| 2026-12-02T20:46:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21626 | 200 |
| 2026-12-02T20:46:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24877 | 200 |
| 2026-12-02T20:46:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24172 | 200 |
| 2026-12-02T20:46:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 25553 | 200 |
| 2026-12-02T20:46:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20796 | 200 |
| 2026-12-02T20:46:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23547 | 200 |
| 2026-12-02T20:46:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24101 | 200 |
| 2026-12-02T20:46:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22272 | 200 |
| 2026-12-02T20:46:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 18863 | 200 |
| 2026-12-02T20:46:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24636 | 200 |
| 2026-12-02T20:46:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22501 | 200 |
| 2026-12-02T20:46:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24311 | 200 |
| 2026-12-02T20:46:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23548 | 200 |
| 2026-12-02T20:46:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20664 | 200 |
| 2026-12-02T20:46:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23347 | 200 |
| 2026-12-02T20:46:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23390 | 200 |
| 2026-12-02T20:46:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21903 | 200 |
| 2026-12-02T20:46:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23584 | 200 |
| 2026-12-02T20:46:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24147 | 200 |
| 2026-12-02T20:46:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23045 | 200 |
| 2026-12-02T20:46:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21719 | 200 |
| 2026-12-02T20:46:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22321 | 200 |
| 2026-12-02T20:46:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20111 | 200 |
| 2026-12-02T20:46:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 19529 | 200 |
| 2026-12-02T20:46:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23447 | 200 |
| 2026-12-02T20:46:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23384 | 200 |
| 2026-12-02T20:46:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23638 | 200 |
| 2026-12-02T20:46:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24324 | 200 |
| 2026-12-02T20:46:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21706 | 200 |
| 2026-12-02T20:46:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21165 | 200 |
| 2026-12-02T20:46:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22664 | 200 |
| 2026-12-02T20:46:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22947 | 200 |
| 2026-12-02T20:46:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22478 | 200 |
| 2026-12-02T20:46:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23538 | 200 |
| 2026-12-02T20:46:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22076 | 200 |
| 2026-12-02T20:46:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23034 | 200 |
| 2026-12-02T20:46:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23225 | 200 |
| 2026-12-02T20:46:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23115 | 200 |
| 2026-12-02T20:46:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23040 | 200 |
| 2026-12-02T20:46:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 18605 | 200 |
| 2026-12-02T20:46:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22017 | 200 |
| 2026-12-02T20:46:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22096 | 200 |
| 2026-12-02T20:46:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24480 | 200 |
| 2026-12-02T20:46:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23708 | 200 |
| 2026-12-02T20:46:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23043 | 200 |
| 2026-12-02T20:46:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23415 | 200 |
| 2026-12-02T20:46:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20248 | 200 |
| 2026-12-02T20:46:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21962 | 200 |
| 2026-12-02T20:46:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22227 | 200 |
| 2026-12-02T20:46:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24417 | 200 |
| 2026-12-02T20:46:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 25365 | 200 |
| 2026-12-02T20:46:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24785 | 200 |
| 2026-12-02T20:46:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22260 | 200 |
| 2026-12-02T20:46:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22791 | 200 |
| 2026-12-02T20:46:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24239 | 200 |
| 2026-12-02T20:46:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23239 | 200 |
| 2026-12-02T20:46:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24219 | 200 |
| 2026-12-02T20:46:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23307 | 200 |
| 2026-12-02T20:46:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23274 | 200 |
| 2026-12-02T20:46:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22896 | 200 |
| 2026-12-02T20:46:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22202 | 200 |
| 2026-12-02T20:46:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23175 | 200 |
| 2026-12-02T20:46:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22780 | 200 |
| 2026-12-02T20:46:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24016 | 200 |
| 2026-12-02T20:46:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20593 | 200 |
| 2026-12-02T20:46:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22699 | 200 |
| 2026-12-02T20:46:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24775 | 200 |
| 2026-12-02T20:46:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22424 | 200 |
| 2026-12-02T20:46:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22893 | 200 |
| 2026-12-02T20:46:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22779 | 200 |
| 2026-12-02T20:46:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 19826 | 200 |
| 2026-12-02T20:46:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 18805 | 200 |
| 2026-12-02T20:46:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22307 | 200 |
| 2026-12-02T20:46:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20186 | 200 |
| 2026-12-02T20:46:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22353 | 200 |
| 2026-12-02T20:46:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22051 | 200 |
| 2026-12-02T20:46:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 19071 | 200 |
| 2026-12-02T20:46:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20980 | 200 |
| 2026-12-02T20:46:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21471 | 200 |
| 2026-12-02T20:46:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22841 | 200 |
| 2026-12-02T20:46:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22237 | 200 |
| 2026-12-02T20:46:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21432 | 200 |
| 2026-12-02T20:46:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22251 | 200 |
| 2026-12-02T20:46:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21853 | 200 |
| 2026-12-02T20:46:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22012 | 200 |
| 2026-12-02T20:46:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22480 | 200 |
| 2026-12-02T20:46:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21391 | 200 |
| 2026-12-02T20:46:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21323 | 200 |
| 2026-12-02T20:46:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20166 | 200 |
| 2026-12-02T20:46:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20452 | 200 |
| 2026-12-02T20:46:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 18724 | 200 |
| 2026-12-02T20:46:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24086 | 200 |
| 2026-12-02T20:46:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22074 | 200 |
| 2026-12-02T20:46:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21830 | 200 |
| 2026-12-02T20:46:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20470 | 200 |
| 2026-12-02T20:46:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21498 | 200 |
| 2026-12-02T20:46:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22906 | 200 |
| 2026-12-02T20:46:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23404 | 200 |
| 2026-12-02T20:46:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21027 | 200 |
| 2026-12-02T20:46:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22230 | 200 |
| 2026-12-02T20:46:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24773 | 200 |
| 2026-12-02T20:47:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21975 | 200 |
| 2026-12-02T20:47:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21092 | 200 |
| 2026-12-02T20:47:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22959 | 200 |
| 2026-12-02T20:47:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20804 | 200 |
| 2026-12-02T20:47:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20714 | 200 |
| 2026-12-02T20:47:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22840 | 200 |
| 2026-12-02T20:47:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21580 | 200 |
| 2026-12-02T20:47:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20208 | 200 |
| 2026-12-02T20:47:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21222 | 200 |
| 2026-12-02T20:47:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 19653 | 200 |
| 2026-12-02T20:47:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20935 | 200 |
| 2026-12-02T20:47:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22931 | 200 |
| 2026-12-02T20:47:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 18613 | 200 |
| 2026-12-02T20:47:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20459 | 200 |
| 2026-12-02T20:47:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 19483 | 200 |
| 2026-12-02T20:47:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21527 | 200 |
| 2026-12-02T20:47:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21835 | 200 |
| 2026-12-02T20:47:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21350 | 200 |
| 2026-12-02T20:47:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21359 | 200 |
| 2026-12-02T20:47:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21095 | 200 |
| 2026-12-02T20:47:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22058 | 200 |
| 2026-12-02T20:47:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21987 | 200 |
| 2026-12-02T20:47:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21888 | 200 |
| 2026-12-02T20:47:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22749 | 200 |
| 2026-12-02T20:47:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23462 | 200 |
| 2026-12-02T20:47:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22598 | 200 |
| 2026-12-02T20:47:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23199 | 200 |
| 2026-12-02T20:47:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21994 | 200 |
| 2026-12-02T20:47:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24871 | 200 |
| 2026-12-02T20:47:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20709 | 200 |
| 2026-12-02T20:47:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21986 | 200 |
| 2026-12-02T20:47:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 19981 | 200 |
| 2026-12-02T20:47:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22490 | 200 |
| 2026-12-02T20:47:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22394 | 200 |
| 2026-12-02T20:47:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22365 | 200 |
| 2026-12-02T20:47:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23240 | 200 |
| 2026-12-02T20:47:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 20005 | 200 |
| 2026-12-02T20:47:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22301 | 200 |
| 2026-12-02T20:47:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23148 | 200 |
| 2026-12-02T20:47:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 22322 | 200 |
| 2026-12-02T20:47:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21882 | 200 |
| 2026-12-02T20:47:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23113 | 200 |
| 2026-12-02T20:47:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24718 | 200 |
| 2026-12-02T20:47:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23383 | 200 |
| 2026-12-02T20:47:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21898 | 200 |
| 2026-12-02T20:47:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23484 | 200 |
| 2026-12-02T20:47:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 24044 | 200 |
| 2026-12-02T20:47:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21795 | 200 |
| 2026-12-02T20:47:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 21197 | 200 |
| 2026-12-02T20:47:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run screen-rerank) | model call | tokens 23293 | 200 |
| 2026-12-02T20:47:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22674 | 200 |
| 2026-12-02T20:47:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22906 | 200 |
| 2026-12-02T20:47:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20543 | 200 |
| 2026-12-02T20:47:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20457 | 200 |
| 2026-12-02T20:47:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23451 | 200 |
| 2026-12-02T20:47:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21944 | 200 |
| 2026-12-02T20:47:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22745 | 200 |
| 2026-12-02T20:47:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20173 | 200 |
| 2026-12-02T20:47:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 17557 | 200 |
| 2026-12-02T20:47:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22869 | 200 |
| 2026-12-02T20:47:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21313 | 200 |
| 2026-12-02T20:47:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20166 | 200 |
| 2026-12-02T20:47:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21718 | 200 |
| 2026-12-02T20:47:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22124 | 200 |
| 2026-12-02T20:47:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 15749 | 200 |
| 2026-12-02T20:47:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23287 | 200 |
| 2026-12-02T20:47:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22068 | 200 |
| 2026-12-02T20:47:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23573 | 200 |
| 2026-12-02T20:47:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19001 | 200 |
| 2026-12-02T20:47:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21522 | 200 |
| 2026-12-02T20:47:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23170 | 200 |
| 2026-12-02T20:47:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23379 | 200 |
| 2026-12-02T20:47:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22387 | 200 |
| 2026-12-02T20:47:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24318 | 200 |
| 2026-12-02T20:47:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21930 | 200 |
| 2026-12-02T20:47:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19539 | 200 |
| 2026-12-02T20:47:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22702 | 200 |
| 2026-12-02T20:47:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21580 | 200 |
| 2026-12-02T20:47:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21693 | 200 |
| 2026-12-02T20:47:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22709 | 200 |
| 2026-12-02T20:47:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21888 | 200 |
| 2026-12-02T20:47:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21955 | 200 |
| 2026-12-02T20:47:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20131 | 200 |
| 2026-12-02T20:47:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22026 | 200 |
| 2026-12-02T20:47:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23140 | 200 |
| 2026-12-02T20:47:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19861 | 200 |
| 2026-12-02T20:47:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19513 | 200 |
| 2026-12-02T20:47:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21040 | 200 |
| 2026-12-02T20:47:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22146 | 200 |
| 2026-12-02T20:47:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22617 | 200 |
| 2026-12-02T20:47:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22549 | 200 |
| 2026-12-02T20:47:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19151 | 200 |
| 2026-12-02T20:47:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22031 | 200 |
| 2026-12-02T20:47:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21766 | 200 |
| 2026-12-02T20:47:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23097 | 200 |
| 2026-12-02T20:47:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23769 | 200 |
| 2026-12-02T20:47:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21749 | 200 |
| 2026-12-02T20:47:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 15896 | 200 |
| 2026-12-02T20:47:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21963 | 200 |
| 2026-12-02T20:47:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21202 | 200 |
| 2026-12-02T20:47:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 18409 | 200 |
| 2026-12-02T20:47:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21991 | 200 |
| 2026-12-02T20:47:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 18744 | 200 |
| 2026-12-02T20:47:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23806 | 200 |
| 2026-12-02T20:48:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24067 | 200 |
| 2026-12-02T20:48:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23443 | 200 |
| 2026-12-02T20:48:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21756 | 200 |
| 2026-12-02T20:48:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24362 | 200 |
| 2026-12-02T20:48:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21640 | 200 |
| 2026-12-02T20:48:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20871 | 200 |
| 2026-12-02T20:48:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23450 | 200 |
| 2026-12-02T20:48:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 18418 | 200 |
| 2026-12-02T20:48:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19309 | 200 |
| 2026-12-02T20:48:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21436 | 200 |
| 2026-12-02T20:48:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21435 | 200 |
| 2026-12-02T20:48:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22453 | 200 |
| 2026-12-02T20:48:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23938 | 200 |
| 2026-12-02T20:48:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22185 | 200 |
| 2026-12-02T20:48:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24438 | 200 |
| 2026-12-02T20:48:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21106 | 200 |
| 2026-12-02T20:48:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24027 | 200 |
| 2026-12-02T20:48:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21819 | 200 |
| 2026-12-02T20:48:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 16500 | 200 |
| 2026-12-02T20:48:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21954 | 200 |
| 2026-12-02T20:48:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21998 | 200 |
| 2026-12-02T20:48:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21862 | 200 |
| 2026-12-02T20:48:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19217 | 200 |
| 2026-12-02T20:48:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23467 | 200 |
| 2026-12-02T20:48:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22480 | 200 |
| 2026-12-02T20:48:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20305 | 200 |
| 2026-12-02T20:48:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21561 | 200 |
| 2026-12-02T20:48:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22186 | 200 |
| 2026-12-02T20:48:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 17761 | 200 |
| 2026-12-02T20:48:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20445 | 200 |
| 2026-12-02T20:48:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21347 | 200 |
| 2026-12-02T20:48:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20429 | 200 |
| 2026-12-02T20:48:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22240 | 200 |
| 2026-12-02T20:48:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 17520 | 200 |
| 2026-12-02T20:48:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21619 | 200 |
| 2026-12-02T20:48:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23255 | 200 |
| 2026-12-02T20:48:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21654 | 200 |
| 2026-12-02T20:48:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20773 | 200 |
| 2026-12-02T20:48:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 16260 | 200 |
| 2026-12-02T20:48:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19561 | 200 |
| 2026-12-02T20:48:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19832 | 200 |
| 2026-12-02T20:48:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 18839 | 200 |
| 2026-12-02T20:48:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21957 | 200 |
| 2026-12-02T20:48:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24750 | 200 |
| 2026-12-02T20:48:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23724 | 200 |
| 2026-12-02T20:48:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22749 | 200 |
| 2026-12-02T20:48:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23155 | 200 |
| 2026-12-02T20:48:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22482 | 200 |
| 2026-12-02T20:48:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24068 | 200 |
| 2026-12-02T20:48:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19426 | 200 |
| 2026-12-02T20:48:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23293 | 200 |
| 2026-12-02T20:48:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 25193 | 200 |
| 2026-12-02T20:48:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23397 | 200 |
| 2026-12-02T20:48:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24370 | 200 |
| 2026-12-02T20:48:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23581 | 200 |
| 2026-12-02T20:48:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24034 | 200 |
| 2026-12-02T20:48:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22694 | 200 |
| 2026-12-02T20:48:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21147 | 200 |
| 2026-12-02T20:48:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22784 | 200 |
| 2026-12-02T20:48:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22708 | 200 |
| 2026-12-02T20:48:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24064 | 200 |
| 2026-12-02T20:48:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21484 | 200 |
| 2026-12-02T20:48:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23955 | 200 |
| 2026-12-02T20:48:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 25136 | 200 |
| 2026-12-02T20:48:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 25559 | 200 |
| 2026-12-02T20:48:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21390 | 200 |
| 2026-12-02T20:48:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24221 | 200 |
| 2026-12-02T20:48:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23577 | 200 |
| 2026-12-02T20:48:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22377 | 200 |
| 2026-12-02T20:48:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 14921 | 200 |
| 2026-12-02T20:48:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24410 | 200 |
| 2026-12-02T20:48:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21181 | 200 |
| 2026-12-02T20:48:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23297 | 200 |
| 2026-12-02T20:48:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22764 | 200 |
| 2026-12-02T20:48:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21172 | 200 |
| 2026-12-02T20:48:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23743 | 200 |
| 2026-12-02T20:48:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22358 | 200 |
| 2026-12-02T20:48:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21910 | 200 |
| 2026-12-02T20:48:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24155 | 200 |
| 2026-12-02T20:48:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24467 | 200 |
| 2026-12-02T20:48:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22724 | 200 |
| 2026-12-02T20:48:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23309 | 200 |
| 2026-12-02T20:48:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23795 | 200 |
| 2026-12-02T20:48:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21288 | 200 |
| 2026-12-02T20:48:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19568 | 200 |
| 2026-12-02T20:48:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21221 | 200 |
| 2026-12-02T20:48:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23757 | 200 |
| 2026-12-02T20:48:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20087 | 200 |
| 2026-12-02T20:48:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24671 | 200 |
| 2026-12-02T20:48:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21369 | 200 |
| 2026-12-02T20:49:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 17562 | 200 |
| 2026-12-02T20:49:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21883 | 200 |
| 2026-12-02T20:49:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22608 | 200 |
| 2026-12-02T20:49:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22989 | 200 |
| 2026-12-02T20:49:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22762 | 200 |
| 2026-12-02T20:49:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21626 | 200 |
| 2026-12-02T20:49:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22512 | 200 |
| 2026-12-02T20:49:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20933 | 200 |
| 2026-12-02T20:49:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24160 | 200 |
| 2026-12-02T20:49:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22686 | 200 |
| 2026-12-02T20:49:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 15841 | 200 |
| 2026-12-02T20:49:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22359 | 200 |
| 2026-12-02T20:49:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20764 | 200 |
| 2026-12-02T20:49:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24912 | 200 |
| 2026-12-02T20:49:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21697 | 200 |
| 2026-12-02T20:49:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22511 | 200 |
| 2026-12-02T20:49:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22766 | 200 |
| 2026-12-02T20:49:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20920 | 200 |
| 2026-12-02T20:49:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22440 | 200 |
| 2026-12-02T20:49:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22077 | 200 |
| 2026-12-02T20:49:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24591 | 200 |
| 2026-12-02T20:49:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24809 | 200 |
| 2026-12-02T20:49:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 25191 | 200 |
| 2026-12-02T20:49:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22000 | 200 |
| 2026-12-02T20:49:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22675 | 200 |
| 2026-12-02T20:49:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24799 | 200 |
| 2026-12-02T20:49:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22944 | 200 |
| 2026-12-02T20:49:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23062 | 200 |
| 2026-12-02T20:49:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23761 | 200 |
| 2026-12-02T20:49:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21821 | 200 |
| 2026-12-02T20:49:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22212 | 200 |
| 2026-12-02T20:49:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22035 | 200 |
| 2026-12-02T20:49:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23374 | 200 |
| 2026-12-02T20:49:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21208 | 200 |
| 2026-12-02T20:49:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23934 | 200 |
| 2026-12-02T20:49:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21106 | 200 |
| 2026-12-02T20:49:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21636 | 200 |
| 2026-12-02T20:49:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24860 | 200 |
| 2026-12-02T20:49:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21284 | 200 |
| 2026-12-02T20:49:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23067 | 200 |
| 2026-12-02T20:49:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22381 | 200 |
| 2026-12-02T20:49:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20226 | 200 |
| 2026-12-02T20:49:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20355 | 200 |
| 2026-12-02T20:49:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22945 | 200 |
| 2026-12-02T20:49:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 18822 | 200 |
| 2026-12-02T20:49:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19908 | 200 |
| 2026-12-02T20:49:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19868 | 200 |
| 2026-12-02T20:49:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 18003 | 200 |
| 2026-12-02T20:49:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21151 | 200 |
| 2026-12-02T20:49:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21248 | 200 |
| 2026-12-02T20:49:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21764 | 200 |
| 2026-12-02T20:49:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21961 | 200 |
| 2026-12-02T20:49:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21927 | 200 |
| 2026-12-02T20:49:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21347 | 200 |
| 2026-12-02T20:49:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 18685 | 200 |
| 2026-12-02T20:49:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20770 | 200 |
| 2026-12-02T20:49:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 18768 | 200 |
| 2026-12-02T20:49:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 16864 | 200 |
| 2026-12-02T20:49:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20594 | 200 |
| 2026-12-02T20:49:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21279 | 200 |
| 2026-12-02T20:49:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20968 | 200 |
| 2026-12-02T20:49:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 18607 | 200 |
| 2026-12-02T20:49:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22546 | 200 |
| 2026-12-02T20:49:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22153 | 200 |
| 2026-12-02T20:49:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20998 | 200 |
| 2026-12-02T20:49:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 15161 | 200 |
| 2026-12-02T20:49:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20293 | 200 |
| 2026-12-02T20:49:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21449 | 200 |
| 2026-12-02T20:49:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23089 | 200 |
| 2026-12-02T20:49:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20884 | 200 |
| 2026-12-02T20:49:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 18609 | 200 |
| 2026-12-02T20:49:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23839 | 200 |
| 2026-12-02T20:49:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22467 | 200 |
| 2026-12-02T20:49:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21126 | 200 |
| 2026-12-02T20:49:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23093 | 200 |
| 2026-12-02T20:49:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20942 | 200 |
| 2026-12-02T20:49:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19408 | 200 |
| 2026-12-02T20:49:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21296 | 200 |
| 2026-12-02T20:49:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19733 | 200 |
| 2026-12-02T20:49:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 18370 | 200 |
| 2026-12-02T20:49:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 17865 | 200 |
| 2026-12-02T20:49:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 18842 | 200 |
| 2026-12-02T20:49:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21337 | 200 |
| 2026-12-02T20:49:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21361 | 200 |
| 2026-12-02T20:49:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 17277 | 200 |
| 2026-12-02T20:49:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19946 | 200 |
| 2026-12-02T20:49:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19823 | 200 |
| 2026-12-02T20:49:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20641 | 200 |
| 2026-12-02T20:49:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21193 | 200 |
| 2026-12-02T20:49:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21532 | 200 |
| 2026-12-02T20:49:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21002 | 200 |
| 2026-12-02T20:49:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 16926 | 200 |
| 2026-12-02T20:49:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20071 | 200 |
| 2026-12-02T20:49:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20633 | 200 |
| 2026-12-02T20:49:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23416 | 200 |
| 2026-12-02T20:49:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23579 | 200 |
| 2026-12-02T20:49:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21736 | 200 |
| 2026-12-02T20:49:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21148 | 200 |
| 2026-12-02T20:49:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22348 | 200 |
| 2026-12-02T20:49:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21935 | 200 |
| 2026-12-02T20:49:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24278 | 200 |
| 2026-12-02T20:49:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 18860 | 200 |
| 2026-12-02T20:49:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21805 | 200 |
| 2026-12-02T20:49:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 20299 | 200 |
| 2026-12-02T20:50:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22700 | 200 |
| 2026-12-02T20:50:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22380 | 200 |
| 2026-12-02T20:50:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 22686 | 200 |
| 2026-12-02T20:50:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 18711 | 200 |
| 2026-12-02T20:50:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 18975 | 200 |
| 2026-12-02T20:50:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21986 | 200 |
| 2026-12-02T20:50:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23242 | 200 |
| 2026-12-02T20:50:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 18971 | 200 |
| 2026-12-02T20:50:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 19617 | 200 |
| 2026-12-02T20:50:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23174 | 200 |
| 2026-12-02T20:50:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 25195 | 200 |
| 2026-12-02T20:50:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23668 | 200 |
| 2026-12-02T20:50:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 21458 | 200 |
| 2026-12-02T20:50:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24249 | 200 |
| 2026-12-02T20:50:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 24453 | 200 |
| 2026-12-02T20:50:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23097 | 200 |
| 2026-12-02T20:50:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 18921 | 200 |
| 2026-12-02T20:50:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run screen-rerank) | model call | tokens 23231 | 200 |
| 2026-12-02T20:50:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23299 | 200 |
| 2026-12-02T20:50:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23286 | 200 |
| 2026-12-02T20:50:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20631 | 200 |
| 2026-12-02T20:50:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21765 | 200 |
| 2026-12-02T20:50:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22864 | 200 |
| 2026-12-02T20:50:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22364 | 200 |
| 2026-12-02T20:50:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24045 | 200 |
| 2026-12-02T20:50:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21117 | 200 |
| 2026-12-02T20:50:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22339 | 200 |
| 2026-12-02T20:50:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23198 | 200 |
| 2026-12-02T20:50:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22303 | 200 |
| 2026-12-02T20:50:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21619 | 200 |
| 2026-12-02T20:50:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23101 | 200 |
| 2026-12-02T20:50:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22555 | 200 |
| 2026-12-02T20:50:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 17878 | 200 |
| 2026-12-02T20:50:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22833 | 200 |
| 2026-12-02T20:50:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23724 | 200 |
| 2026-12-02T20:50:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24191 | 200 |
| 2026-12-02T20:50:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21935 | 200 |
| 2026-12-02T20:50:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22419 | 200 |
| 2026-12-02T20:50:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23161 | 200 |
| 2026-12-02T20:50:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23957 | 200 |
| 2026-12-02T20:50:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22535 | 200 |
| 2026-12-02T20:50:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24276 | 200 |
| 2026-12-02T20:50:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23317 | 200 |
| 2026-12-02T20:50:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21924 | 200 |
| 2026-12-02T20:50:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22438 | 200 |
| 2026-12-02T20:50:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21947 | 200 |
| 2026-12-02T20:50:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23153 | 200 |
| 2026-12-02T20:50:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23083 | 200 |
| 2026-12-02T20:50:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22481 | 200 |
| 2026-12-02T20:50:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20724 | 200 |
| 2026-12-02T20:50:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 19572 | 200 |
| 2026-12-02T20:50:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21712 | 200 |
| 2026-12-02T20:50:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22108 | 200 |
| 2026-12-02T20:50:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22424 | 200 |
| 2026-12-02T20:50:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20817 | 200 |
| 2026-12-02T20:50:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21183 | 200 |
| 2026-12-02T20:50:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22488 | 200 |
| 2026-12-02T20:50:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23195 | 200 |
| 2026-12-02T20:50:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23050 | 200 |
| 2026-12-02T20:50:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21596 | 200 |
| 2026-12-02T20:50:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23148 | 200 |
| 2026-12-02T20:50:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21665 | 200 |
| 2026-12-02T20:50:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23439 | 200 |
| 2026-12-02T20:50:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22988 | 200 |
| 2026-12-02T20:50:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21502 | 200 |
| 2026-12-02T20:50:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20340 | 200 |
| 2026-12-02T20:50:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22413 | 200 |
| 2026-12-02T20:50:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21808 | 200 |
| 2026-12-02T20:50:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 17834 | 200 |
| 2026-12-02T20:50:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23007 | 200 |
| 2026-12-02T20:50:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 19801 | 200 |
| 2026-12-02T20:50:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23320 | 200 |
| 2026-12-02T20:50:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24041 | 200 |
| 2026-12-02T20:50:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24018 | 200 |
| 2026-12-02T20:50:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21892 | 200 |
| 2026-12-02T20:50:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24540 | 200 |
| 2026-12-02T20:50:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21336 | 200 |
| 2026-12-02T20:50:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21760 | 200 |
| 2026-12-02T20:50:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23684 | 200 |
| 2026-12-02T20:50:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21012 | 200 |
| 2026-12-02T20:50:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21271 | 200 |
| 2026-12-02T20:50:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22483 | 200 |
| 2026-12-02T20:50:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21379 | 200 |
| 2026-12-02T20:50:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22819 | 200 |
| 2026-12-02T20:50:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23565 | 200 |
| 2026-12-02T20:50:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21493 | 200 |
| 2026-12-02T20:50:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24684 | 200 |
| 2026-12-02T20:50:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20884 | 200 |
| 2026-12-02T20:50:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23540 | 200 |
| 2026-12-02T20:50:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22729 | 200 |
| 2026-12-02T20:50:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21166 | 200 |
| 2026-12-02T20:50:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21815 | 200 |
| 2026-12-02T20:50:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22994 | 200 |
| 2026-12-02T20:50:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22197 | 200 |
| 2026-12-02T20:50:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20710 | 200 |
| 2026-12-02T20:50:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23908 | 200 |
| 2026-12-02T20:50:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22975 | 200 |
| 2026-12-02T20:50:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21252 | 200 |
| 2026-12-02T20:50:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23240 | 200 |
| 2026-12-02T20:50:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21977 | 200 |
| 2026-12-02T20:50:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 19433 | 200 |
| 2026-12-02T20:50:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 19851 | 200 |
| 2026-12-02T20:50:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22252 | 200 |
| 2026-12-02T20:50:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22125 | 200 |
| 2026-12-02T20:50:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22773 | 200 |
| 2026-12-02T20:50:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 18928 | 200 |
| 2026-12-02T20:51:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22592 | 200 |
| 2026-12-02T20:51:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23536 | 200 |
| 2026-12-02T20:51:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23393 | 200 |
| 2026-12-02T20:51:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23093 | 200 |
| 2026-12-02T20:51:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 19139 | 200 |
| 2026-12-02T20:51:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20085 | 200 |
| 2026-12-02T20:51:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21390 | 200 |
| 2026-12-02T20:51:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22995 | 200 |
| 2026-12-02T20:51:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24066 | 200 |
| 2026-12-02T20:51:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24348 | 200 |
| 2026-12-02T20:51:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24177 | 200 |
| 2026-12-02T20:51:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22404 | 200 |
| 2026-12-02T20:51:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22117 | 200 |
| 2026-12-02T20:51:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22611 | 200 |
| 2026-12-02T20:51:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22776 | 200 |
| 2026-12-02T20:51:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20037 | 200 |
| 2026-12-02T20:51:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24059 | 200 |
| 2026-12-02T20:51:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24920 | 200 |
| 2026-12-02T20:51:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23818 | 200 |
| 2026-12-02T20:51:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22752 | 200 |
| 2026-12-02T20:51:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23461 | 200 |
| 2026-12-02T20:51:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23882 | 200 |
| 2026-12-02T20:51:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23027 | 200 |
| 2026-12-02T20:51:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20662 | 200 |
| 2026-12-02T20:51:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22115 | 200 |
| 2026-12-02T20:51:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23415 | 200 |
| 2026-12-02T20:51:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23724 | 200 |
| 2026-12-02T20:51:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21248 | 200 |
| 2026-12-02T20:51:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24399 | 200 |
| 2026-12-02T20:51:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24501 | 200 |
| 2026-12-02T20:51:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 25440 | 200 |
| 2026-12-02T20:51:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23096 | 200 |
| 2026-12-02T20:51:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24135 | 200 |
| 2026-12-02T20:51:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24146 | 200 |
| 2026-12-02T20:51:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23117 | 200 |
| 2026-12-02T20:51:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 17616 | 200 |
| 2026-12-02T20:51:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24679 | 200 |
| 2026-12-02T20:51:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22638 | 200 |
| 2026-12-02T20:51:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24297 | 200 |
| 2026-12-02T20:51:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23730 | 200 |
| 2026-12-02T20:51:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21374 | 200 |
| 2026-12-02T20:51:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23836 | 200 |
| 2026-12-02T20:51:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24759 | 200 |
| 2026-12-02T20:51:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22487 | 200 |
| 2026-12-02T20:51:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24004 | 200 |
| 2026-12-02T20:51:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24708 | 200 |
| 2026-12-02T20:51:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24177 | 200 |
| 2026-12-02T20:51:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22859 | 200 |
| 2026-12-02T20:51:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23564 | 200 |
| 2026-12-02T20:51:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21155 | 200 |
| 2026-12-02T20:51:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21177 | 200 |
| 2026-12-02T20:51:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22574 | 200 |
| 2026-12-02T20:51:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23298 | 200 |
| 2026-12-02T20:51:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22785 | 200 |
| 2026-12-02T20:51:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 25736 | 200 |
| 2026-12-02T20:51:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21560 | 200 |
| 2026-12-02T20:51:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21774 | 200 |
| 2026-12-02T20:51:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24324 | 200 |
| 2026-12-02T20:51:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23137 | 200 |
| 2026-12-02T20:51:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22296 | 200 |
| 2026-12-02T20:51:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22878 | 200 |
| 2026-12-02T20:51:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23323 | 200 |
| 2026-12-02T20:51:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24459 | 200 |
| 2026-12-02T20:51:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22926 | 200 |
| 2026-12-02T20:51:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23894 | 200 |
| 2026-12-02T20:51:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22978 | 200 |
| 2026-12-02T20:51:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 19975 | 200 |
| 2026-12-02T20:51:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22255 | 200 |
| 2026-12-02T20:51:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22530 | 200 |
| 2026-12-02T20:51:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24260 | 200 |
| 2026-12-02T20:51:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23447 | 200 |
| 2026-12-02T20:51:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22490 | 200 |
| 2026-12-02T20:51:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24087 | 200 |
| 2026-12-02T20:51:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21643 | 200 |
| 2026-12-02T20:51:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22834 | 200 |
| 2026-12-02T20:51:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22774 | 200 |
| 2026-12-02T20:51:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24457 | 200 |
| 2026-12-02T20:51:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 25194 | 200 |
| 2026-12-02T20:51:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 25106 | 200 |
| 2026-12-02T20:51:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21616 | 200 |
| 2026-12-02T20:51:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22477 | 200 |
| 2026-12-02T20:51:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24296 | 200 |
| 2026-12-02T20:51:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23137 | 200 |
| 2026-12-02T20:51:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23784 | 200 |
| 2026-12-02T20:51:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23681 | 200 |
| 2026-12-02T20:51:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20888 | 200 |
| 2026-12-02T20:51:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22641 | 200 |
| 2026-12-02T20:52:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22430 | 200 |
| 2026-12-02T20:52:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23106 | 200 |
| 2026-12-02T20:52:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23231 | 200 |
| 2026-12-02T20:52:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24100 | 200 |
| 2026-12-02T20:52:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21056 | 200 |
| 2026-12-02T20:52:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21481 | 200 |
| 2026-12-02T20:52:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24685 | 200 |
| 2026-12-02T20:52:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22178 | 200 |
| 2026-12-02T20:52:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23598 | 200 |
| 2026-12-02T20:52:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23177 | 200 |
| 2026-12-02T20:52:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22758 | 200 |
| 2026-12-02T20:52:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 19816 | 200 |
| 2026-12-02T20:52:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22410 | 200 |
| 2026-12-02T20:52:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21172 | 200 |
| 2026-12-02T20:52:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22595 | 200 |
| 2026-12-02T20:52:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22065 | 200 |
| 2026-12-02T20:52:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21517 | 200 |
| 2026-12-02T20:52:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22246 | 200 |
| 2026-12-02T20:52:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21068 | 200 |
| 2026-12-02T20:52:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22457 | 200 |
| 2026-12-02T20:52:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22421 | 200 |
| 2026-12-02T20:52:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22149 | 200 |
| 2026-12-02T20:52:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22127 | 200 |
| 2026-12-02T20:52:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21857 | 200 |
| 2026-12-02T20:52:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22917 | 200 |
| 2026-12-02T20:52:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23238 | 200 |
| 2026-12-02T20:52:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21669 | 200 |
| 2026-12-02T20:52:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20630 | 200 |
| 2026-12-02T20:52:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21318 | 200 |
| 2026-12-02T20:52:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21310 | 200 |
| 2026-12-02T20:52:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20368 | 200 |
| 2026-12-02T20:52:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23576 | 200 |
| 2026-12-02T20:52:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22672 | 200 |
| 2026-12-02T20:52:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21954 | 200 |
| 2026-12-02T20:52:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20267 | 200 |
| 2026-12-02T20:52:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20338 | 200 |
| 2026-12-02T20:52:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23000 | 200 |
| 2026-12-02T20:52:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23116 | 200 |
| 2026-12-02T20:52:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21699 | 200 |
| 2026-12-02T20:52:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22489 | 200 |
| 2026-12-02T20:52:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24817 | 200 |
| 2026-12-02T20:52:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22115 | 200 |
| 2026-12-02T20:52:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21806 | 200 |
| 2026-12-02T20:52:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23324 | 200 |
| 2026-12-02T20:52:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21405 | 200 |
| 2026-12-02T20:52:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20718 | 200 |
| 2026-12-02T20:52:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22706 | 200 |
| 2026-12-02T20:52:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21273 | 200 |
| 2026-12-02T20:52:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20406 | 200 |
| 2026-12-02T20:52:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 19788 | 200 |
| 2026-12-02T20:52:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 19922 | 200 |
| 2026-12-02T20:52:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21300 | 200 |
| 2026-12-02T20:52:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22625 | 200 |
| 2026-12-02T20:52:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 18121 | 200 |
| 2026-12-02T20:52:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 19285 | 200 |
| 2026-12-02T20:52:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 19877 | 200 |
| 2026-12-02T20:52:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23030 | 200 |
| 2026-12-02T20:52:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22301 | 200 |
| 2026-12-02T20:52:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21260 | 200 |
| 2026-12-02T20:52:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21497 | 200 |
| 2026-12-02T20:52:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20748 | 200 |
| 2026-12-02T20:52:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22696 | 200 |
| 2026-12-02T20:52:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23004 | 200 |
| 2026-12-02T20:52:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23215 | 200 |
| 2026-12-02T20:52:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22897 | 200 |
| 2026-12-02T20:52:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23345 | 200 |
| 2026-12-02T20:52:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21506 | 200 |
| 2026-12-02T20:52:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22593 | 200 |
| 2026-12-02T20:52:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22055 | 200 |
| 2026-12-02T20:52:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 25929 | 200 |
| 2026-12-02T20:52:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20954 | 200 |
| 2026-12-02T20:52:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22348 | 200 |
| 2026-12-02T20:52:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 19947 | 200 |
| 2026-12-02T20:52:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23290 | 200 |
| 2026-12-02T20:52:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22676 | 200 |
| 2026-12-02T20:52:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22737 | 200 |
| 2026-12-02T20:52:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22578 | 200 |
| 2026-12-02T20:52:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21299 | 200 |
| 2026-12-02T20:52:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21978 | 200 |
| 2026-12-02T20:52:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22595 | 200 |
| 2026-12-02T20:52:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22473 | 200 |
| 2026-12-02T20:52:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 21713 | 200 |
| 2026-12-02T20:52:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23549 | 200 |
| 2026-12-02T20:52:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24828 | 200 |
| 2026-12-02T20:52:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 24360 | 200 |
| 2026-12-02T20:52:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 20929 | 200 |
| 2026-12-02T20:52:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23810 | 200 |
| 2026-12-02T20:52:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 23870 | 200 |
| 2026-12-02T20:52:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22788 | 200 |
| 2026-12-02T20:52:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 18637 | 200 |
| 2026-12-02T20:52:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M2, 50 documents, row e1, run screen-rerank) | model call | tokens 22839 | 200 |
| 2026-12-02T20:52:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22573 | 200 |
| 2026-12-02T20:52:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22814 | 200 |
| 2026-12-02T20:52:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20869 | 200 |
| 2026-12-02T20:52:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21420 | 200 |
| 2026-12-02T20:53:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22545 | 200 |
| 2026-12-02T20:53:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22602 | 200 |
| 2026-12-02T20:53:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22214 | 200 |
| 2026-12-02T20:53:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21906 | 200 |
| 2026-12-02T20:53:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22395 | 200 |
| 2026-12-02T20:53:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23639 | 200 |
| 2026-12-02T20:53:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22174 | 200 |
| 2026-12-02T20:53:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22226 | 200 |
| 2026-12-02T20:53:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20160 | 200 |
| 2026-12-02T20:53:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23561 | 200 |
| 2026-12-02T20:53:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 18622 | 200 |
| 2026-12-02T20:53:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23344 | 200 |
| 2026-12-02T20:53:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21944 | 200 |
| 2026-12-02T20:53:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23385 | 200 |
| 2026-12-02T20:53:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21342 | 200 |
| 2026-12-02T20:53:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22389 | 200 |
| 2026-12-02T20:53:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22622 | 200 |
| 2026-12-02T20:53:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23079 | 200 |
| 2026-12-02T20:53:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22235 | 200 |
| 2026-12-02T20:53:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23569 | 200 |
| 2026-12-02T20:53:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23353 | 200 |
| 2026-12-02T20:53:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21897 | 200 |
| 2026-12-02T20:53:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22211 | 200 |
| 2026-12-02T20:53:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22369 | 200 |
| 2026-12-02T20:53:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21832 | 200 |
| 2026-12-02T20:53:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21662 | 200 |
| 2026-12-02T20:53:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22903 | 200 |
| 2026-12-02T20:53:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20342 | 200 |
| 2026-12-02T20:53:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21556 | 200 |
| 2026-12-02T20:53:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22619 | 200 |
| 2026-12-02T20:53:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22344 | 200 |
| 2026-12-02T20:53:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21429 | 200 |
| 2026-12-02T20:53:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20240 | 200 |
| 2026-12-02T20:53:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21156 | 200 |
| 2026-12-02T20:53:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22479 | 200 |
| 2026-12-02T20:53:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22234 | 200 |
| 2026-12-02T20:53:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22654 | 200 |
| 2026-12-02T20:53:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21276 | 200 |
| 2026-12-02T20:53:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23345 | 200 |
| 2026-12-02T20:53:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20917 | 200 |
| 2026-12-02T20:53:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22294 | 200 |
| 2026-12-02T20:53:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22223 | 200 |
| 2026-12-02T20:53:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21720 | 200 |
| 2026-12-02T20:53:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 19759 | 200 |
| 2026-12-02T20:53:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22241 | 200 |
| 2026-12-02T20:53:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21803 | 200 |
| 2026-12-02T20:53:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 17698 | 200 |
| 2026-12-02T20:53:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23012 | 200 |
| 2026-12-02T20:53:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20109 | 200 |
| 2026-12-02T20:53:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23618 | 200 |
| 2026-12-02T20:53:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24056 | 200 |
| 2026-12-02T20:53:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23776 | 200 |
| 2026-12-02T20:53:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21851 | 200 |
| 2026-12-02T20:53:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24160 | 200 |
| 2026-12-02T20:53:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21134 | 200 |
| 2026-12-02T20:53:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21669 | 200 |
| 2026-12-02T20:53:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23247 | 200 |
| 2026-12-02T20:53:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20491 | 200 |
| 2026-12-02T20:53:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20632 | 200 |
| 2026-12-02T20:53:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21281 | 200 |
| 2026-12-02T20:53:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21847 | 200 |
| 2026-12-02T20:53:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21969 | 200 |
| 2026-12-02T20:53:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23524 | 200 |
| 2026-12-02T20:53:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20752 | 200 |
| 2026-12-02T20:53:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23468 | 200 |
| 2026-12-02T20:53:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21634 | 200 |
| 2026-12-02T20:53:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23723 | 200 |
| 2026-12-02T20:53:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22116 | 200 |
| 2026-12-02T20:53:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 19612 | 200 |
| 2026-12-02T20:53:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22256 | 200 |
| 2026-12-02T20:53:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22964 | 200 |
| 2026-12-02T20:53:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21196 | 200 |
| 2026-12-02T20:53:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21086 | 200 |
| 2026-12-02T20:53:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24341 | 200 |
| 2026-12-02T20:53:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22191 | 200 |
| 2026-12-02T20:53:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20544 | 200 |
| 2026-12-02T20:53:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22974 | 200 |
| 2026-12-02T20:53:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21243 | 200 |
| 2026-12-02T20:53:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 18185 | 200 |
| 2026-12-02T20:53:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20333 | 200 |
| 2026-12-02T20:53:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21953 | 200 |
| 2026-12-02T20:53:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21770 | 200 |
| 2026-12-02T20:53:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22001 | 200 |
| 2026-12-02T20:53:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20675 | 200 |
| 2026-12-02T20:53:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22761 | 200 |
| 2026-12-02T20:53:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23378 | 200 |
| 2026-12-02T20:53:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23981 | 200 |
| 2026-12-02T20:53:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22041 | 200 |
| 2026-12-02T20:53:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 17755 | 200 |
| 2026-12-02T20:53:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20211 | 200 |
| 2026-12-02T20:53:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21035 | 200 |
| 2026-12-02T20:53:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21555 | 200 |
| 2026-12-02T20:53:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23596 | 200 |
| 2026-12-02T20:53:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24617 | 200 |
| 2026-12-02T20:53:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23739 | 200 |
| 2026-12-02T20:53:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23456 | 200 |
| 2026-12-02T20:53:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23175 | 200 |
| 2026-12-02T20:53:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22368 | 200 |
| 2026-12-02T20:53:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24238 | 200 |
| 2026-12-02T20:53:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21387 | 200 |
| 2026-12-02T20:54:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23792 | 200 |
| 2026-12-02T20:54:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 25262 | 200 |
| 2026-12-02T20:54:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24252 | 200 |
| 2026-12-02T20:54:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23024 | 200 |
| 2026-12-02T20:54:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23391 | 200 |
| 2026-12-02T20:54:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23493 | 200 |
| 2026-12-02T20:54:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23154 | 200 |
| 2026-12-02T20:54:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20663 | 200 |
| 2026-12-02T20:54:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21831 | 200 |
| 2026-12-02T20:54:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22709 | 200 |
| 2026-12-02T20:54:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24653 | 200 |
| 2026-12-02T20:54:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20777 | 200 |
| 2026-12-02T20:54:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23950 | 200 |
| 2026-12-02T20:54:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24705 | 200 |
| 2026-12-02T20:54:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 25381 | 200 |
| 2026-12-02T20:54:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22416 | 200 |
| 2026-12-02T20:54:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24273 | 200 |
| 2026-12-02T20:54:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23892 | 200 |
| 2026-12-02T20:54:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22338 | 200 |
| 2026-12-02T20:54:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 17106 | 200 |
| 2026-12-02T20:54:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23698 | 200 |
| 2026-12-02T20:54:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22569 | 200 |
| 2026-12-02T20:54:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23977 | 200 |
| 2026-12-02T20:54:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23192 | 200 |
| 2026-12-02T20:54:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21733 | 200 |
| 2026-12-02T20:54:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22808 | 200 |
| 2026-12-02T20:54:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21754 | 200 |
| 2026-12-02T20:54:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21672 | 200 |
| 2026-12-02T20:54:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23808 | 200 |
| 2026-12-02T20:54:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24292 | 200 |
| 2026-12-02T20:54:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23792 | 200 |
| 2026-12-02T20:54:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21276 | 200 |
| 2026-12-02T20:54:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23177 | 200 |
| 2026-12-02T20:54:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21114 | 200 |
| 2026-12-02T20:54:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20760 | 200 |
| 2026-12-02T20:54:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23846 | 200 |
| 2026-12-02T20:54:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23199 | 200 |
| 2026-12-02T20:54:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22097 | 200 |
| 2026-12-02T20:54:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 25160 | 200 |
| 2026-12-02T20:54:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21946 | 200 |
| 2026-12-02T20:54:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20631 | 200 |
| 2026-12-02T20:54:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24284 | 200 |
| 2026-12-02T20:54:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22969 | 200 |
| 2026-12-02T20:54:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22423 | 200 |
| 2026-12-02T20:54:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21875 | 200 |
| 2026-12-02T20:54:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23234 | 200 |
| 2026-12-02T20:54:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24286 | 200 |
| 2026-12-02T20:54:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23886 | 200 |
| 2026-12-02T20:54:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23185 | 200 |
| 2026-12-02T20:54:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23240 | 200 |
| 2026-12-02T20:54:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 19839 | 200 |
| 2026-12-02T20:54:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23985 | 200 |
| 2026-12-02T20:54:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24088 | 200 |
| 2026-12-02T20:54:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24365 | 200 |
| 2026-12-02T20:54:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22984 | 200 |
| 2026-12-02T20:54:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20581 | 200 |
| 2026-12-02T20:54:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24145 | 200 |
| 2026-12-02T20:54:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22214 | 200 |
| 2026-12-02T20:54:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22170 | 200 |
| 2026-12-02T20:54:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22462 | 200 |
| 2026-12-02T20:54:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24748 | 200 |
| 2026-12-02T20:54:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24590 | 200 |
| 2026-12-02T20:54:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 25129 | 200 |
| 2026-12-02T20:54:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22474 | 200 |
| 2026-12-02T20:54:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22924 | 200 |
| 2026-12-02T20:54:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23064 | 200 |
| 2026-12-02T20:54:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22652 | 200 |
| 2026-12-02T20:54:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22617 | 200 |
| 2026-12-02T20:54:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23642 | 200 |
| 2026-12-02T20:54:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21787 | 200 |
| 2026-12-02T20:54:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22956 | 200 |
| 2026-12-02T20:54:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21769 | 200 |
| 2026-12-02T20:54:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23112 | 200 |
| 2026-12-02T20:54:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23177 | 200 |
| 2026-12-02T20:54:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23681 | 200 |
| 2026-12-02T20:54:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22029 | 200 |
| 2026-12-02T20:54:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21520 | 200 |
| 2026-12-02T20:54:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24578 | 200 |
| 2026-12-02T20:54:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22038 | 200 |
| 2026-12-02T20:54:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22316 | 200 |
| 2026-12-02T20:54:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22150 | 200 |
| 2026-12-02T20:54:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21109 | 200 |
| 2026-12-02T20:54:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 19891 | 200 |
| 2026-12-02T20:54:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22444 | 200 |
| 2026-12-02T20:54:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20339 | 200 |
| 2026-12-02T20:54:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21972 | 200 |
| 2026-12-02T20:54:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21487 | 200 |
| 2026-12-02T20:54:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 19111 | 200 |
| 2026-12-02T20:54:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20946 | 200 |
| 2026-12-02T20:54:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21052 | 200 |
| 2026-12-02T20:54:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21681 | 200 |
| 2026-12-02T20:54:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20920 | 200 |
| 2026-12-02T20:54:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21339 | 200 |
| 2026-12-02T20:54:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22085 | 200 |
| 2026-12-02T20:54:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21693 | 200 |
| 2026-12-02T20:54:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23179 | 200 |
| 2026-12-02T20:55:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21859 | 200 |
| 2026-12-02T20:55:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21626 | 200 |
| 2026-12-02T20:55:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21854 | 200 |
| 2026-12-02T20:55:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21396 | 200 |
| 2026-12-02T20:55:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21312 | 200 |
| 2026-12-02T20:55:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 19030 | 200 |
| 2026-12-02T20:55:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22853 | 200 |
| 2026-12-02T20:55:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21484 | 200 |
| 2026-12-02T20:55:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 19187 | 200 |
| 2026-12-02T20:55:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 19701 | 200 |
| 2026-12-02T20:55:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20082 | 200 |
| 2026-12-02T20:55:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22613 | 200 |
| 2026-12-02T20:55:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22654 | 200 |
| 2026-12-02T20:55:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20946 | 200 |
| 2026-12-02T20:55:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21496 | 200 |
| 2026-12-02T20:55:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23749 | 200 |
| 2026-12-02T20:55:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21751 | 200 |
| 2026-12-02T20:55:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21791 | 200 |
| 2026-12-02T20:55:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23386 | 200 |
| 2026-12-02T20:55:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21122 | 200 |
| 2026-12-02T20:55:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21037 | 200 |
| 2026-12-02T20:55:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22617 | 200 |
| 2026-12-02T20:55:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21566 | 200 |
| 2026-12-02T20:55:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20534 | 200 |
| 2026-12-02T20:55:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21148 | 200 |
| 2026-12-02T20:55:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 18538 | 200 |
| 2026-12-02T20:55:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21524 | 200 |
| 2026-12-02T20:55:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22686 | 200 |
| 2026-12-02T20:55:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20442 | 200 |
| 2026-12-02T20:55:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21644 | 200 |
| 2026-12-02T20:55:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20556 | 200 |
| 2026-12-02T20:55:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22624 | 200 |
| 2026-12-02T20:55:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21123 | 200 |
| 2026-12-02T20:55:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21772 | 200 |
| 2026-12-02T20:55:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21758 | 200 |
| 2026-12-02T20:55:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 19317 | 200 |
| 2026-12-02T20:55:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22845 | 200 |
| 2026-12-02T20:55:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22189 | 200 |
| 2026-12-02T20:55:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22429 | 200 |
| 2026-12-02T20:55:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24639 | 200 |
| 2026-12-02T20:55:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23593 | 200 |
| 2026-12-02T20:55:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21704 | 200 |
| 2026-12-02T20:55:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22174 | 200 |
| 2026-12-02T20:55:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23126 | 200 |
| 2026-12-02T20:55:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24693 | 200 |
| 2026-12-02T20:55:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20091 | 200 |
| 2026-12-02T20:55:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23044 | 200 |
| 2026-12-02T20:55:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20071 | 200 |
| 2026-12-02T20:55:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21740 | 200 |
| 2026-12-02T20:55:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23263 | 200 |
| 2026-12-02T20:55:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23014 | 200 |
| 2026-12-02T20:55:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22532 | 200 |
| 2026-12-02T20:55:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21500 | 200 |
| 2026-12-02T20:55:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21762 | 200 |
| 2026-12-02T20:55:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22947 | 200 |
| 2026-12-02T20:55:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21774 | 200 |
| 2026-12-02T20:55:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 20482 | 200 |
| 2026-12-02T20:55:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23801 | 200 |
| 2026-12-02T20:55:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24995 | 200 |
| 2026-12-02T20:55:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 23997 | 200 |
| 2026-12-02T20:55:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21767 | 200 |
| 2026-12-02T20:55:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24123 | 200 |
| 2026-12-02T20:55:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 24508 | 200 |
| 2026-12-02T20:55:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 22882 | 200 |
| 2026-12-02T20:55:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 18869 | 200 |
| 2026-12-02T20:55:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool FT, 50 documents, row e1, run screen-rerank) | model call | tokens 21541 | 200 |
| 2026-12-02T20:55:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23091 | 200 |
| 2026-12-02T20:55:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23487 | 200 |
| 2026-12-02T20:55:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21257 | 200 |
| 2026-12-02T20:55:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21622 | 200 |
| 2026-12-02T20:55:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22846 | 200 |
| 2026-12-02T20:55:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22712 | 200 |
| 2026-12-02T20:55:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23355 | 200 |
| 2026-12-02T20:55:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21607 | 200 |
| 2026-12-02T20:55:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21825 | 200 |
| 2026-12-02T20:55:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23319 | 200 |
| 2026-12-02T20:55:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21233 | 200 |
| 2026-12-02T20:55:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22136 | 200 |
| 2026-12-02T20:55:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20935 | 200 |
| 2026-12-02T20:55:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22717 | 200 |
| 2026-12-02T20:55:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 19357 | 200 |
| 2026-12-02T20:55:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23380 | 200 |
| 2026-12-02T20:55:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22172 | 200 |
| 2026-12-02T20:55:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23649 | 200 |
| 2026-12-02T20:55:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20547 | 200 |
| 2026-12-02T20:55:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22148 | 200 |
| 2026-12-02T20:55:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23078 | 200 |
| 2026-12-02T20:55:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23236 | 200 |
| 2026-12-02T20:55:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22146 | 200 |
| 2026-12-02T20:55:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23945 | 200 |
| 2026-12-02T20:55:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23487 | 200 |
| 2026-12-02T20:55:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22904 | 200 |
| 2026-12-02T20:55:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22334 | 200 |
| 2026-12-02T20:55:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22675 | 200 |
| 2026-12-02T20:55:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22237 | 200 |
| 2026-12-02T20:56:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22146 | 200 |
| 2026-12-02T20:56:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22794 | 200 |
| 2026-12-02T20:56:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21322 | 200 |
| 2026-12-02T20:56:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20894 | 200 |
| 2026-12-02T20:56:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22849 | 200 |
| 2026-12-02T20:56:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22748 | 200 |
| 2026-12-02T20:56:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21334 | 200 |
| 2026-12-02T20:56:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20517 | 200 |
| 2026-12-02T20:56:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21225 | 200 |
| 2026-12-02T20:56:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22716 | 200 |
| 2026-12-02T20:56:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22222 | 200 |
| 2026-12-02T20:56:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23657 | 200 |
| 2026-12-02T20:56:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21038 | 200 |
| 2026-12-02T20:56:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22854 | 200 |
| 2026-12-02T20:56:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21989 | 200 |
| 2026-12-02T20:56:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22182 | 200 |
| 2026-12-02T20:56:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22357 | 200 |
| 2026-12-02T20:56:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21981 | 200 |
| 2026-12-02T20:56:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20033 | 200 |
| 2026-12-02T20:56:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22163 | 200 |
| 2026-12-02T20:56:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21773 | 200 |
| 2026-12-02T20:56:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 19108 | 200 |
| 2026-12-02T20:56:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23183 | 200 |
| 2026-12-02T20:56:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21269 | 200 |
| 2026-12-02T20:56:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23264 | 200 |
| 2026-12-02T20:56:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24166 | 200 |
| 2026-12-02T20:56:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23246 | 200 |
| 2026-12-02T20:56:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22153 | 200 |
| 2026-12-02T20:56:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24186 | 200 |
| 2026-12-02T20:56:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21983 | 200 |
| 2026-12-02T20:56:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22144 | 200 |
| 2026-12-02T20:56:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23043 | 200 |
| 2026-12-02T20:56:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20721 | 200 |
| 2026-12-02T20:56:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21320 | 200 |
| 2026-12-02T20:56:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21126 | 200 |
| 2026-12-02T20:56:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21938 | 200 |
| 2026-12-02T20:56:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21378 | 200 |
| 2026-12-02T20:56:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23499 | 200 |
| 2026-12-02T20:56:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20855 | 200 |
| 2026-12-02T20:56:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22830 | 200 |
| 2026-12-02T20:56:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21693 | 200 |
| 2026-12-02T20:56:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23826 | 200 |
| 2026-12-02T20:56:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21693 | 200 |
| 2026-12-02T20:56:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 19974 | 200 |
| 2026-12-02T20:56:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21734 | 200 |
| 2026-12-02T20:56:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23203 | 200 |
| 2026-12-02T20:56:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21417 | 200 |
| 2026-12-02T20:56:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20800 | 200 |
| 2026-12-02T20:56:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24037 | 200 |
| 2026-12-02T20:56:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23035 | 200 |
| 2026-12-02T20:56:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21067 | 200 |
| 2026-12-02T20:56:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23366 | 200 |
| 2026-12-02T20:56:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22295 | 200 |
| 2026-12-02T20:56:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 18940 | 200 |
| 2026-12-02T20:56:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 19255 | 200 |
| 2026-12-02T20:56:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22284 | 200 |
| 2026-12-02T20:56:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21755 | 200 |
| 2026-12-02T20:56:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22285 | 200 |
| 2026-12-02T20:56:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20544 | 200 |
| 2026-12-02T20:56:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22759 | 200 |
| 2026-12-02T20:56:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22597 | 200 |
| 2026-12-02T20:56:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23659 | 200 |
| 2026-12-02T20:56:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23290 | 200 |
| 2026-12-02T20:56:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 19350 | 200 |
| 2026-12-02T20:56:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20299 | 200 |
| 2026-12-02T20:56:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21960 | 200 |
| 2026-12-02T20:56:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21986 | 200 |
| 2026-12-02T20:56:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23973 | 200 |
| 2026-12-02T20:56:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24071 | 200 |
| 2026-12-02T20:56:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23278 | 200 |
| 2026-12-02T20:56:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23579 | 200 |
| 2026-12-02T20:56:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22932 | 200 |
| 2026-12-02T20:56:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21884 | 200 |
| 2026-12-02T20:56:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23997 | 200 |
| 2026-12-02T20:56:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21402 | 200 |
| 2026-12-02T20:56:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23332 | 200 |
| 2026-12-02T20:56:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 25227 | 200 |
| 2026-12-02T20:56:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24445 | 200 |
| 2026-12-02T20:56:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23487 | 200 |
| 2026-12-02T20:56:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23641 | 200 |
| 2026-12-02T20:56:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23647 | 200 |
| 2026-12-02T20:56:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23186 | 200 |
| 2026-12-02T20:56:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21026 | 200 |
| 2026-12-02T20:56:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21685 | 200 |
| 2026-12-02T20:56:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23176 | 200 |
| 2026-12-02T20:56:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24080 | 200 |
| 2026-12-02T20:56:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21207 | 200 |
| 2026-12-02T20:56:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24026 | 200 |
| 2026-12-02T20:56:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24636 | 200 |
| 2026-12-02T20:56:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24776 | 200 |
| 2026-12-02T20:56:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22164 | 200 |
| 2026-12-02T20:56:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23866 | 200 |
| 2026-12-02T20:56:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23635 | 200 |
| 2026-12-02T20:56:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22527 | 200 |
| 2026-12-02T20:56:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 17545 | 200 |
| 2026-12-02T20:56:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23971 | 200 |
| 2026-12-02T20:56:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22696 | 200 |
| 2026-12-02T20:56:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24101 | 200 |
| 2026-12-02T20:56:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23315 | 200 |
| 2026-12-02T20:57:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22276 | 200 |
| 2026-12-02T20:57:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23210 | 200 |
| 2026-12-02T20:57:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21808 | 200 |
| 2026-12-02T20:57:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21806 | 200 |
| 2026-12-02T20:57:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23787 | 200 |
| 2026-12-02T20:57:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24356 | 200 |
| 2026-12-02T20:57:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23758 | 200 |
| 2026-12-02T20:57:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21733 | 200 |
| 2026-12-02T20:57:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23096 | 200 |
| 2026-12-02T20:57:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21700 | 200 |
| 2026-12-02T20:57:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20709 | 200 |
| 2026-12-02T20:57:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23577 | 200 |
| 2026-12-02T20:57:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23084 | 200 |
| 2026-12-02T20:57:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22199 | 200 |
| 2026-12-02T20:57:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24424 | 200 |
| 2026-12-02T20:57:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22540 | 200 |
| 2026-12-02T20:57:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20902 | 200 |
| 2026-12-02T20:57:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23280 | 200 |
| 2026-12-02T20:57:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21593 | 200 |
| 2026-12-02T20:57:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22407 | 200 |
| 2026-12-02T20:57:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23142 | 200 |
| 2026-12-02T20:57:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23649 | 200 |
| 2026-12-02T20:57:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23972 | 200 |
| 2026-12-02T20:57:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23896 | 200 |
| 2026-12-02T20:57:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23089 | 200 |
| 2026-12-02T20:57:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23642 | 200 |
| 2026-12-02T20:57:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20932 | 200 |
| 2026-12-02T20:57:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23409 | 200 |
| 2026-12-02T20:57:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23508 | 200 |
| 2026-12-02T20:57:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24504 | 200 |
| 2026-12-02T20:57:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23561 | 200 |
| 2026-12-02T20:57:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21589 | 200 |
| 2026-12-02T20:57:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23775 | 200 |
| 2026-12-02T20:57:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22339 | 200 |
| 2026-12-02T20:57:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22490 | 200 |
| 2026-12-02T20:57:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22787 | 200 |
| 2026-12-02T20:57:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24685 | 200 |
| 2026-12-02T20:57:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24942 | 200 |
| 2026-12-02T20:57:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 25137 | 200 |
| 2026-12-02T20:57:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21885 | 200 |
| 2026-12-02T20:57:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22831 | 200 |
| 2026-12-02T20:57:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23656 | 200 |
| 2026-12-02T20:57:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22146 | 200 |
| 2026-12-02T20:57:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22989 | 200 |
| 2026-12-02T20:57:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23008 | 200 |
| 2026-12-02T20:57:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22913 | 200 |
| 2026-12-02T20:57:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22087 | 200 |
| 2026-12-02T20:57:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22290 | 200 |
| 2026-12-02T20:57:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23536 | 200 |
| 2026-12-02T20:57:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23053 | 200 |
| 2026-12-02T20:57:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23830 | 200 |
| 2026-12-02T20:57:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22013 | 200 |
| 2026-12-02T20:57:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22674 | 200 |
| 2026-12-02T20:57:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24956 | 200 |
| 2026-12-02T20:57:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22769 | 200 |
| 2026-12-02T20:57:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21968 | 200 |
| 2026-12-02T20:57:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22878 | 200 |
| 2026-12-02T20:57:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21860 | 200 |
| 2026-12-02T20:57:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20304 | 200 |
| 2026-12-02T20:57:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22028 | 200 |
| 2026-12-02T20:57:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20545 | 200 |
| 2026-12-02T20:57:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20614 | 200 |
| 2026-12-02T20:57:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21721 | 200 |
| 2026-12-02T20:57:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 19599 | 200 |
| 2026-12-02T20:57:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21286 | 200 |
| 2026-12-02T20:57:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20634 | 200 |
| 2026-12-02T20:57:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20710 | 200 |
| 2026-12-02T20:57:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22683 | 200 |
| 2026-12-02T20:57:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20880 | 200 |
| 2026-12-02T20:57:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22444 | 200 |
| 2026-12-02T20:57:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21459 | 200 |
| 2026-12-02T20:57:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23588 | 200 |
| 2026-12-02T20:57:43Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22214 | 200 |
| 2026-12-02T20:57:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22169 | 200 |
| 2026-12-02T20:57:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20942 | 200 |
| 2026-12-02T20:57:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21576 | 200 |
| 2026-12-02T20:57:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21707 | 200 |
| 2026-12-02T20:57:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 19431 | 200 |
| 2026-12-02T20:57:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22892 | 200 |
| 2026-12-02T20:57:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21483 | 200 |
| 2026-12-02T20:57:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 19432 | 200 |
| 2026-12-02T20:57:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 19353 | 200 |
| 2026-12-02T20:57:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20491 | 200 |
| 2026-12-02T20:57:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22678 | 200 |
| 2026-12-02T20:57:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23047 | 200 |
| 2026-12-02T20:57:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21107 | 200 |
| 2026-12-02T20:57:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21461 | 200 |
| 2026-12-02T20:57:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23738 | 200 |
| 2026-12-02T20:57:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21835 | 200 |
| 2026-12-02T20:57:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22405 | 200 |
| 2026-12-02T20:57:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23409 | 200 |
| 2026-12-02T20:57:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21167 | 200 |
| 2026-12-02T20:57:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21290 | 200 |
| 2026-12-02T20:57:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22512 | 200 |
| 2026-12-02T20:57:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20728 | 200 |
| 2026-12-02T20:57:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20868 | 200 |
| 2026-12-02T20:58:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22084 | 200 |
| 2026-12-02T20:58:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 19396 | 200 |
| 2026-12-02T20:58:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20843 | 200 |
| 2026-12-02T20:58:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22620 | 200 |
| 2026-12-02T20:58:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 19726 | 200 |
| 2026-12-02T20:58:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21698 | 200 |
| 2026-12-02T20:58:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 19404 | 200 |
| 2026-12-02T20:58:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22203 | 200 |
| 2026-12-02T20:58:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21322 | 200 |
| 2026-12-02T20:58:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21887 | 200 |
| 2026-12-02T20:58:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22139 | 200 |
| 2026-12-02T20:58:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21982 | 200 |
| 2026-12-02T20:58:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22665 | 200 |
| 2026-12-02T20:58:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23170 | 200 |
| 2026-12-02T20:58:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22946 | 200 |
| 2026-12-02T20:58:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24561 | 200 |
| 2026-12-02T20:58:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23784 | 200 |
| 2026-12-02T20:58:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22364 | 200 |
| 2026-12-02T20:58:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22301 | 200 |
| 2026-12-02T20:58:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23170 | 200 |
| 2026-12-02T20:58:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24179 | 200 |
| 2026-12-02T20:58:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20651 | 200 |
| 2026-12-02T20:58:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23268 | 200 |
| 2026-12-02T20:58:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20506 | 200 |
| 2026-12-02T20:58:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22716 | 200 |
| 2026-12-02T20:58:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23589 | 200 |
| 2026-12-02T20:58:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22744 | 200 |
| 2026-12-02T20:58:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23137 | 200 |
| 2026-12-02T20:58:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21562 | 200 |
| 2026-12-02T20:58:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22001 | 200 |
| 2026-12-02T20:58:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22623 | 200 |
| 2026-12-02T20:58:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 20613 | 200 |
| 2026-12-02T20:58:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22129 | 200 |
| 2026-12-02T20:58:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23235 | 200 |
| 2026-12-02T20:58:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24690 | 200 |
| 2026-12-02T20:58:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24172 | 200 |
| 2026-12-02T20:58:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 21600 | 200 |
| 2026-12-02T20:58:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 23934 | 200 |
| 2026-12-02T20:58:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 24920 | 200 |
| 2026-12-02T20:58:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22907 | 200 |
| 2026-12-02T20:58:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 19140 | 200 |
| 2026-12-02T20:58:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M1, 50 documents, row e1, run screen-rerank) | model call | tokens 22352 | 200 |

MEMORY step 8 (run usage-read), started by the owner on 2026-12-02: the step scripts' usage ledgers summed locally, and one read of the router key's usage counters.

| UTC time | call | kind | hash or rows | size | status |
|---|---|---|---|---|---|
| 2026-12-02T21:00:13Z | GET | openrouter.ai/api/v1/key (usage counters, read-only) | read | counters only | 200 |
