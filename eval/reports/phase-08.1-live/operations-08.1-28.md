# Operations log, plan 08.1-28

One line per call; ids, counts and hashes only.

- 2026-12-08T12:14:46Z api.anthropic.com GET /v1/models (XEXP-A step 1, run credential-check; key from MYRAG_EVAL_ANTHROPIC_KEY only) | organization ends f56e72, 14 models | 200
- 2026-12-08T21:40:50Z supabase fsgaeysipkukqoocgzbx storage GET eval-artifacts/medical/phase-08.1/review/inputs/lists/rebuild-rerank-default.jsonl (signed URL made by the owner; read-only; private, git-ignored) | sha256 4a974cc53d78632c76a58c807c470c4ec8fedba4a69b6c172dec2df6b4255ef7 equal to its upload row | 200
- 2026-12-08T21:40:52Z supabase fsgaeysipkukqoocgzbx storage GET eval-artifacts/medical/phase-08.1/review/inputs/lists/rebuild-rerank-M10.jsonl (signed URL made by the owner; read-only; private, git-ignored) | sha256 44d5d936ef7556ed6b1a1b099bc7aa1b2c8cab97de630157b02c6437818d7e6c equal to its upload row | 200
- 2026-12-08T21:40:53Z supabase fsgaeysipkukqoocgzbx storage GET eval-artifacts/medical/phase-08.1/review/golden-v1r/golden-v1r-655d8142.jsonl (signed URL made by the owner; read-only; private, git-ignored) | sha256 655d8142c2d735bcf8b5fbb6c976ffcf075f5cd98f55cef428ddb80849e6781b equal to its upload row | 200
- 2026-12-08T21:40:54Z supabase fsgaeysipkukqoocgzbx storage GET eval-artifacts/medical/phase-08.1/review/inputs/formal-export/SHA256SUMS (signed URL made by the owner; read-only; private, git-ignored) | sha256 3d28b4477112a07ebf8bed8cebd9bc9b4641509c703a3d47ed388778978b528c equal to its upload row | 200
- 2026-12-08T21:40:55Z supabase fsgaeysipkukqoocgzbx storage GET eval-artifacts/medical/phase-08.1/review/inputs/formal-export/README.txt (signed URL made by the owner; read-only; private, git-ignored) | sha256 d33e7354917f4f2bc4788a53eec4f1bc5a9a391489cc9ea881c5791db80bf8bd equal to its upload row | 200
- 2026-12-08T21:40:58Z supabase fsgaeysipkukqoocgzbx storage GET eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part00 (signed URL made by the owner; read-only) | sha256 a562294f88047e6286ab4f53432839d47867ae228c158d06781c7ecfca458635 equal to its upload row | 200
- 2026-12-08T21:41:03Z supabase fsgaeysipkukqoocgzbx storage GET eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part01 (signed URL made by the owner; read-only) | sha256 15fd29f320dbea30eb9e45f2c4362ab10c59a33b5bd0dba22d2fe3036ecff76c equal to its upload row | 200
- 2026-12-08T21:41:08Z supabase fsgaeysipkukqoocgzbx storage GET eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part02 (signed URL made by the owner; read-only) | sha256 f114aa68831d7566b016806f4d297f16e1f9b01a2307adf65e973ece7cacf3f0 equal to its upload row | 200
- 2026-12-08T21:41:13Z supabase fsgaeysipkukqoocgzbx storage GET eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part03 (signed URL made by the owner; read-only) | sha256 7b466482ec208dd71f1fce7e29babe92708ed2d1e8e4b6ac41d5eb07daaa1ec4 equal to its upload row | 200
- 2026-12-08T21:41:19Z supabase fsgaeysipkukqoocgzbx storage GET eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part04 (signed URL made by the owner; read-only) | sha256 f09d3bd4677c387539b3d8d84e5bfccec28c592683032b6b1d7301da351ef525 equal to its upload row | 200
- 2026-12-08T21:41:21Z supabase fsgaeysipkukqoocgzbx storage GET eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part05 (signed URL made by the owner; read-only) | sha256 12afffcf5c5b12066c4d419702a9eba97b62b380fd4b0a47eaa107f1a874773e equal to its upload row | 200
- 2026-12-08T21:41:22Z supabase fsgaeysipkukqoocgzbx storage GET eval-artifacts/medical/phase-08.1/select-documents.v1.txt (signed URL made by the owner; read-only) | sha256 bebfdf347bf1adb5c50ffa6cd2a30269246dd8422993213bdb9dcd1c3df5e9eb | 200
- 2026-12-08 local: the six parts joined and decompressed: formal-export.jsonl sha256 00a34a5bc6136ec2ee1f33947f237f222926f144e31503daa4bc282d85f6c1f1, 32524 chunks, equal to the export in force
- 2026-12-08T22:12:23Z to 22:12:47Z supabase fsgaeysipkukqoocgzbx storage GET six parts of eval-artifacts/handoff/0817-inputs.tar (signed URLs made by the owner, read from the environment by name only; read-only) | joined sha256 a8ac415a0f222b357d985e060373aadc56eda604d6c7d08fa1a4b80d7a4569e4 | 200 each
- 2026-12-08 local: archive unpacked; golden-v1.goldenitem.jsonl a6548201… (476 lines), documents-eval-tenant.json d0118e25…, split-record.v1.json 6a4162cd…, train-documents.v1.txt 11c32755…, verdict-documents.v1.txt e1ccf779…, bundle SHA256SUMS 7e0f9748…, bundle parts 00–05 each equal to its upload row and to SHA256SUMS; joined bundle.tar.gz equal to SHA256SUMS
- 2026-12-08 local: design effect computed (no call)
- 2026-12-08 ~23:10Z: new container after the session restart; every git-ignored private file of the earlier container is gone, among them the 435 drafted items of XEXP-A step 2, which had not been uploaded (this session had no write route then). No call was made between the restart and this line.
- 2026-12-08 ~23:12Z supabase fsgaeysipkukqoocgzbx storage GET six parts of eval-artifacts/handoff/0817-inputs.tar again (owner's signed URLs, read by name only) | joined sha256 a8ac415a…, the five files and the bundle parts equal to their upload rows | 200 each
- 2026-12-08 ~23:14Z supabase storage GET formal-export SHA256SUMS and parts 00–05, select-documents.v1.txt again (owner's signed URLs of 2026-12-08) | joined export 00a34a5b…, select list bebfdf34… | 200 each
- 2026-12-08 ~23:15Z supabase storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed upload URL, read by name only; upsert) | a 10240-byte test tar sha256 cd9dbddbf604b398… | 200
- 2026-12-08T23:17:27Z local: first start of the generation repeat stopped before any call (the new container's eval environment lacked the locked extras; no client was built, nothing sent); `uv sync --locked --all-extras`, restarted at 23:18:09Z
- 2026-12-08 supabase fsgaeysipkukqoocgzbx storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed upload URL; upsert) after batch g00 of the generation repeat | tar sha256 78ce002c91c349deea4328c7beeccd09df7ade281828680e6364a1bf9e0ea187 51200 bytes | 200
- 2026-12-08 supabase fsgaeysipkukqoocgzbx storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed upload URL; upsert) after batch g01 of the generation repeat | tar sha256 b4737aadbb25062741e77eff9314e505271758a230393ef5f05a3684d8c23b2a 81920 bytes | 200
- 2026-12-08 supabase fsgaeysipkukqoocgzbx storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed upload URL; upsert) after batch g02 of the generation repeat | tar sha256 55bb7a1882d88fbe2c9fe98de1e9f8ad767d51e9f97f4801cdec4cc5f237f13f 102400 bytes | 200
- 2026-12-08 supabase fsgaeysipkukqoocgzbx storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed upload URL; upsert) after batch g03 of the generation repeat | tar sha256 d41847af1e440e7ac093d91448e5f9ce45f02fa08ee0413d2a24faf0be9c47df 133120 bytes | 200
- 2026-12-08 supabase fsgaeysipkukqoocgzbx storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed upload URL; upsert) after batch g04 of the generation repeat | tar sha256 65439b028f21bb0122338208f07731d5f53b892f22061f50ed1c8122a37f1e3d 153600 bytes | 200
- 2026-12-08 supabase fsgaeysipkukqoocgzbx storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed upload URL; upsert) after batch g05 of the generation repeat | tar sha256 4bb9f54a4584b9ba3b72022ffc5d88e9129babfda7d462893fa6637e4f07de88 184320 bytes | 200
- 2026-12-08 supabase fsgaeysipkukqoocgzbx storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed upload URL; upsert) after batch g06 of the generation repeat | tar sha256 308acd48449b01d731e50c43d2d4db33eda5c35ba62e8ff893553254a23158f6 204800 bytes | 200
- 2026-12-08 supabase fsgaeysipkukqoocgzbx storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed upload URL; upsert) after batch g07 of the generation repeat | tar sha256 f7476d8c4cad6ede2c8148f12b00cc7e4e1154d05fdbb200c8023fb0c9fcca9f 235520 bytes | 200
- 2026-12-08 supabase fsgaeysipkukqoocgzbx storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed upload URL; upsert) after batch g08 of the generation repeat | tar sha256 6f07d64b908f95e0494b080d4d25af98d58f8565cabd9cd38a1c6ea028580916 256000 bytes | 200
- 2026-12-08 supabase fsgaeysipkukqoocgzbx storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed upload URL; upsert) after batch g09 of the generation repeat | tar sha256 5b85b600706c1e97c29e09ca6949bff3e254f73268be14e166e52e5983c5a431 276480 bytes | 200
- 2026-12-08 supabase fsgaeysipkukqoocgzbx storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed upload URL; upsert) after batch g10 of the generation repeat | tar sha256 f69f9d63cc26c646cb34d6224435bc183d6f86c76dd6c4aaaccc254d53b642d0 296960 bytes | 200
- 2026-12-08 supabase fsgaeysipkukqoocgzbx storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed upload URL; upsert) after batch g11 of the generation repeat | tar sha256 2e9a19d8acf7d1a2c9fd45e567ee010f25e70b2ffc80d7be69f9f2e53bb8d4f5 327680 bytes | 200
- 2026-12-08 supabase fsgaeysipkukqoocgzbx storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed upload URL; upsert) after batch g12 of the generation repeat | tar sha256 6481f1ee7ef2f9db3ce388f849cc36e1f69b1c0438886c106a33a4d95dde77e7 358400 bytes | 200
- 2026-12-08 supabase fsgaeysipkukqoocgzbx storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed upload URL; upsert) after batch g13 of the generation repeat | tar sha256 e7ba429ee4785cd5e79720776a0a56f4c05b7078d5c7820530877677d3100f39 368640 bytes | 200
- 2026-12-08 supabase fsgaeysipkukqoocgzbx storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed upload URL; upsert) after batch g14 of the generation repeat | tar sha256 e9e32614a9b15586efe9361bcfddcb8688c808e9019afb57703d30eda492659d 389120 bytes | 200
- 2026-12-08 supabase fsgaeysipkukqoocgzbx storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed upload URL; upsert) after batch g15 of the generation repeat | tar sha256 62670b2a46ee5ea80f21ceabc055493d3ee23c3371fb3e1d0126f98b733fe71d 419840 bytes | 200
- 2026-12-08 23:18Z to 23:45Z api.anthropic.com POST /v1/messages x100 (XEXP-A generation repeat, run generate; key from MYRAG_EVAL_ANTHROPIC_KEY only; model claude-sonnet-5) | 2935192 in, 157628 out, USD 7.4467 | 200
XEXP-V step 1 (run cand-embed), started by the owner on 2026-12-08 (「开始取新题候选段落，上限 2」): query vectors of the 309 dev questions, default model through the router (rows E4 and E3) and M10 (row E1).
| 2026-12-08T23:45:47Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 questions, rows e4+e3, run cand-embed) | model call | tokens 1711 | 200 |
| 2026-12-08T23:45:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 questions, rows e4+e3, run cand-embed) | model call | tokens 1797 | 200 |
| 2026-12-08T23:45:48Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (64 questions, rows e4+e3, run cand-embed) | model call | tokens 1717 | 200 |
| 2026-12-08T23:45:49Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (54 questions, rows e4+e3, run cand-embed) | model call | tokens 1503 | 200 |
| 2026-12-08T23:45:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 questions, rows e1, run cand-embed) | model call | tokens 1674 | 200 |
| 2026-12-08T23:45:49Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 questions, rows e1, run cand-embed) | model call | tokens 1751 | 200 |
| 2026-12-08T23:45:50Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (64 questions, rows e1, run cand-embed) | model call | tokens 1680 | 200 |
| 2026-12-08T23:45:51Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (54 questions, rows e1, run cand-embed) | model call | tokens 1469 | 200 |
| 2026-12-08T23:45:56Z | POST | https://openrouter.ai/api/v1/embeddings model openai/text-embedding-3-small (63 questions, rows e4+e3, run cand-embed) | model call | tokens 1335 | 200 |
| 2026-12-08T23:45:57Z | POST | https://api.voyageai.com/v1/embeddings model voyage-4-large (63 questions, rows e1, run cand-embed) | model call | tokens 1267 | 200 |
XEXP-V step 2 (run cand-rerank), started by the owner on 2026-12-08 (「开始取新题候选段落，上限 2」): rerank-3 at depth 50 on the default and M10 pools of the 309 dev items, row E1.
| 2026-12-08T23:47:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21381 | 200 |
| 2026-12-08T23:47:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20696 | 200 |
| 2026-12-08T23:47:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21856 | 200 |
| 2026-12-08T23:47:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23085 | 200 |
| 2026-12-08T23:47:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20874 | 200 |
| 2026-12-08T23:47:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22952 | 200 |
| 2026-12-08T23:47:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23834 | 200 |
| 2026-12-08T23:47:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20153 | 200 |
| 2026-12-08T23:47:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20678 | 200 |
| 2026-12-08T23:47:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21932 | 200 |
| 2026-12-08T23:47:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22677 | 200 |
| 2026-12-08T23:47:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23047 | 200 |
| 2026-12-08T23:47:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 18365 | 200 |
| 2026-12-08T23:47:53Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 17760 | 200 |
| 2026-12-08T23:47:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22553 | 200 |
| 2026-12-08T23:47:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21748 | 200 |
| 2026-12-08T23:47:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24230 | 200 |
| 2026-12-08T23:47:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22293 | 200 |
| 2026-12-08T23:47:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21484 | 200 |
| 2026-12-08T23:47:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21319 | 200 |
| 2026-12-08T23:47:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22320 | 200 |
| 2026-12-08T23:47:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21991 | 200 |
| 2026-12-08T23:47:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21403 | 200 |
| 2026-12-08T23:47:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21909 | 200 |
| 2026-12-08T23:47:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22064 | 200 |
| 2026-12-08T23:47:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20014 | 200 |
| 2026-12-08T23:47:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23027 | 200 |
| 2026-12-08T23:47:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20875 | 200 |
| 2026-12-08T23:47:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22972 | 200 |
| 2026-12-08T23:47:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23463 | 200 |
| 2026-12-08T23:47:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22211 | 200 |
| 2026-12-08T23:47:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21185 | 200 |
| 2026-12-08T23:47:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 19039 | 200 |
| 2026-12-08T23:47:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21002 | 200 |
| 2026-12-08T23:47:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22198 | 200 |
| 2026-12-08T23:47:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23735 | 200 |
| 2026-12-08T23:47:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21230 | 200 |
| 2026-12-08T23:47:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22108 | 200 |
| 2026-12-08T23:47:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23200 | 200 |
| 2026-12-08T23:47:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23105 | 200 |
| 2026-12-08T23:47:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22290 | 200 |
| 2026-12-08T23:47:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21012 | 200 |
| 2026-12-08T23:47:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23433 | 200 |
| 2026-12-08T23:47:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23688 | 200 |
| 2026-12-08T23:48:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24636 | 200 |
| 2026-12-08T23:48:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22764 | 200 |
| 2026-12-08T23:48:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23492 | 200 |
| 2026-12-08T23:48:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 16869 | 200 |
| 2026-12-08T23:48:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21031 | 200 |
| 2026-12-08T23:48:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20951 | 200 |
| 2026-12-08T23:48:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23396 | 200 |
| 2026-12-08T23:48:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21387 | 200 |
| 2026-12-08T23:48:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24863 | 200 |
| 2026-12-08T23:48:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23307 | 200 |
| 2026-12-08T23:48:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21879 | 200 |
| 2026-12-08T23:48:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21731 | 200 |
| 2026-12-08T23:48:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21919 | 200 |
| 2026-12-08T23:48:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21378 | 200 |
| 2026-12-08T23:48:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23613 | 200 |
| 2026-12-08T23:48:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23267 | 200 |
| 2026-12-08T23:48:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21563 | 200 |
| 2026-12-08T23:48:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 18504 | 200 |
| 2026-12-08T23:48:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22061 | 200 |
| 2026-12-08T23:48:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24562 | 200 |
| 2026-12-08T23:48:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 17767 | 200 |
| 2026-12-08T23:48:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23638 | 200 |
| 2026-12-08T23:48:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22188 | 200 |
| 2026-12-08T23:48:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21364 | 200 |
| 2026-12-08T23:48:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24050 | 200 |
| 2026-12-08T23:48:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20278 | 200 |
| 2026-12-08T23:48:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21815 | 200 |
| 2026-12-08T23:48:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24398 | 200 |
| 2026-12-08T23:48:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24505 | 200 |
| 2026-12-08T23:48:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21885 | 200 |
| 2026-12-08T23:48:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22539 | 200 |
| 2026-12-08T23:48:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22369 | 200 |
| 2026-12-08T23:48:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21545 | 200 |
| 2026-12-08T23:48:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20797 | 200 |
| 2026-12-08T23:48:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21070 | 200 |
| 2026-12-08T23:48:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22487 | 200 |
| 2026-12-08T23:48:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22880 | 200 |
| 2026-12-08T23:48:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23756 | 200 |
| 2026-12-08T23:48:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 18559 | 200 |
| 2026-12-08T23:48:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23293 | 200 |
| 2026-12-08T23:48:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20061 | 200 |
| 2026-12-08T23:48:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23061 | 200 |
| 2026-12-08T23:48:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23526 | 200 |
| 2026-12-08T23:48:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23017 | 200 |
| 2026-12-08T23:48:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 18598 | 200 |
| 2026-12-08T23:48:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 19286 | 200 |
| 2026-12-08T23:48:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24354 | 200 |
| 2026-12-08T23:48:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22833 | 200 |
| 2026-12-08T23:48:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23053 | 200 |
| 2026-12-08T23:48:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24026 | 200 |
| 2026-12-08T23:48:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21429 | 200 |
| 2026-12-08T23:48:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23017 | 200 |
| 2026-12-08T23:48:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22608 | 200 |
| 2026-12-08T23:48:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22671 | 200 |
| 2026-12-08T23:48:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22989 | 200 |
| 2026-12-08T23:48:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21954 | 200 |
| 2026-12-08T23:48:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22621 | 200 |
| 2026-12-08T23:48:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 25014 | 200 |
| 2026-12-08T23:48:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20827 | 200 |
| 2026-12-08T23:48:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23041 | 200 |
| 2026-12-08T23:48:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21203 | 200 |
| 2026-12-08T23:48:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22829 | 200 |
| 2026-12-08T23:48:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 18560 | 200 |
| 2026-12-08T23:48:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23022 | 200 |
| 2026-12-08T23:48:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23216 | 200 |
| 2026-12-08T23:48:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22321 | 200 |
| 2026-12-08T23:48:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22506 | 200 |
| 2026-12-08T23:48:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24830 | 200 |
| 2026-12-08T23:48:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23693 | 200 |
| 2026-12-08T23:48:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 11132 | 200 |
| 2026-12-08T23:48:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23549 | 200 |
| 2026-12-08T23:48:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21936 | 200 |
| 2026-12-08T23:48:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23418 | 200 |
| 2026-12-08T23:48:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22160 | 200 |
| 2026-12-08T23:48:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24190 | 200 |
| 2026-12-08T23:48:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22823 | 200 |
| 2026-12-08T23:48:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22597 | 200 |
| 2026-12-08T23:48:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22738 | 200 |
| 2026-12-08T23:48:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23116 | 200 |
| 2026-12-08T23:48:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22094 | 200 |
| 2026-12-08T23:48:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 18458 | 200 |
| 2026-12-08T23:48:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20148 | 200 |
| 2026-12-08T23:48:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 19920 | 200 |
| 2026-12-08T23:48:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24641 | 200 |
| 2026-12-08T23:48:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22812 | 200 |
| 2026-12-08T23:48:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 16195 | 200 |
| 2026-12-08T23:48:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23574 | 200 |
| 2026-12-08T23:48:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20315 | 200 |
| 2026-12-08T23:48:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23486 | 200 |
| 2026-12-08T23:48:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22087 | 200 |
| 2026-12-08T23:48:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22788 | 200 |
| 2026-12-08T23:48:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21520 | 200 |
| 2026-12-08T23:48:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 19604 | 200 |
| 2026-12-08T23:48:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22065 | 200 |
| 2026-12-08T23:48:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21952 | 200 |
| 2026-12-08T23:48:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24080 | 200 |
| 2026-12-08T23:48:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24936 | 200 |
| 2026-12-08T23:48:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 19118 | 200 |
| 2026-12-08T23:48:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24359 | 200 |
| 2026-12-08T23:48:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 18169 | 200 |
| 2026-12-08T23:48:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22267 | 200 |
| 2026-12-08T23:48:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22685 | 200 |
| 2026-12-08T23:48:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23116 | 200 |
| 2026-12-08T23:48:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24375 | 200 |
| 2026-12-08T23:48:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21444 | 200 |
| 2026-12-08T23:48:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22059 | 200 |
| 2026-12-08T23:48:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21369 | 200 |
| 2026-12-08T23:48:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 25571 | 200 |
| 2026-12-08T23:48:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21540 | 200 |
| 2026-12-08T23:48:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22516 | 200 |
| 2026-12-08T23:48:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21945 | 200 |
| 2026-12-08T23:48:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20471 | 200 |
| 2026-12-08T23:48:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20993 | 200 |
| 2026-12-08T23:48:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22243 | 200 |
| 2026-12-08T23:48:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24378 | 200 |
| 2026-12-08T23:48:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21494 | 200 |
| 2026-12-08T23:48:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22846 | 200 |
| 2026-12-08T23:48:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20259 | 200 |
| 2026-12-08T23:48:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24427 | 200 |
| 2026-12-08T23:48:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 25722 | 200 |
| 2026-12-08T23:48:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20161 | 200 |
| 2026-12-08T23:48:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24319 | 200 |
| 2026-12-08T23:48:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22572 | 200 |
| 2026-12-08T23:48:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23309 | 200 |
| 2026-12-08T23:48:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20868 | 200 |
| 2026-12-08T23:48:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21358 | 200 |
| 2026-12-08T23:48:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23351 | 200 |
| 2026-12-08T23:48:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23636 | 200 |
| 2026-12-08T23:48:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22626 | 200 |
| 2026-12-08T23:48:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24208 | 200 |
| 2026-12-08T23:48:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23107 | 200 |
| 2026-12-08T23:48:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23574 | 200 |
| 2026-12-08T23:48:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21419 | 200 |
| 2026-12-08T23:48:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24755 | 200 |
| 2026-12-08T23:48:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 17577 | 200 |
| 2026-12-08T23:48:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 18917 | 200 |
| 2026-12-08T23:48:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21938 | 200 |
| 2026-12-08T23:48:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24650 | 200 |
| 2026-12-08T23:48:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 19962 | 200 |
| 2026-12-08T23:48:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22167 | 200 |
| 2026-12-08T23:48:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 19656 | 200 |
| 2026-12-08T23:48:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22195 | 200 |
| 2026-12-08T23:48:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23362 | 200 |
| 2026-12-08T23:48:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20483 | 200 |
| 2026-12-08T23:48:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21253 | 200 |
| 2026-12-08T23:48:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21580 | 200 |
| 2026-12-08T23:48:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23979 | 200 |
| 2026-12-08T23:48:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24778 | 200 |
| 2026-12-08T23:48:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 18868 | 200 |
| 2026-12-08T23:48:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23467 | 200 |
| 2026-12-08T23:48:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22689 | 200 |
| 2026-12-08T23:48:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23726 | 200 |
| 2026-12-08T23:48:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23578 | 200 |
| 2026-12-08T23:48:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22713 | 200 |
| 2026-12-08T23:48:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22994 | 200 |
| 2026-12-08T23:48:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22747 | 200 |
| 2026-12-08T23:48:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 18227 | 200 |
| 2026-12-08T23:48:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24152 | 200 |
| 2026-12-08T23:48:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22011 | 200 |
| 2026-12-08T23:48:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23965 | 200 |
| 2026-12-08T23:48:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24029 | 200 |
| 2026-12-08T23:48:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21443 | 200 |
| 2026-12-08T23:48:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20812 | 200 |
| 2026-12-08T23:48:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24409 | 200 |
| 2026-12-08T23:48:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22757 | 200 |
| 2026-12-08T23:48:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21734 | 200 |
| 2026-12-08T23:48:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22633 | 200 |
| 2026-12-08T23:48:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20021 | 200 |
| 2026-12-08T23:48:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20825 | 200 |
| 2026-12-08T23:48:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23118 | 200 |
| 2026-12-08T23:48:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24116 | 200 |
| 2026-12-08T23:48:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22693 | 200 |
| 2026-12-08T23:48:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23806 | 200 |
| 2026-12-08T23:48:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22841 | 200 |
| 2026-12-08T23:48:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22097 | 200 |
| 2026-12-08T23:48:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20522 | 200 |
| 2026-12-08T23:48:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24653 | 200 |
| 2026-12-08T23:48:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20999 | 200 |
| 2026-12-08T23:48:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23836 | 200 |
| 2026-12-08T23:48:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23959 | 200 |
| 2026-12-08T23:48:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 19018 | 200 |
| 2026-12-08T23:48:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21411 | 200 |
| 2026-12-08T23:48:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21969 | 200 |
| 2026-12-08T23:48:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20869 | 200 |
| 2026-12-08T23:48:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22595 | 200 |
| 2026-12-08T23:48:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 25341 | 200 |
| 2026-12-08T23:48:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23904 | 200 |
| 2026-12-08T23:48:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22307 | 200 |
| 2026-12-08T23:48:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22727 | 200 |
| 2026-12-08T23:48:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21629 | 200 |
| 2026-12-08T23:48:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 25447 | 200 |
| 2026-12-08T23:48:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 25599 | 200 |
| 2026-12-08T23:48:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23087 | 200 |
| 2026-12-08T23:48:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22881 | 200 |
| 2026-12-08T23:48:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21591 | 200 |
| 2026-12-08T23:48:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23273 | 200 |
| 2026-12-08T23:48:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20806 | 200 |
| 2026-12-08T23:49:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20170 | 200 |
| 2026-12-08T23:49:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20923 | 200 |
| 2026-12-08T23:49:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22787 | 200 |
| 2026-12-08T23:49:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22540 | 200 |
| 2026-12-08T23:49:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20215 | 200 |
| 2026-12-08T23:49:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21353 | 200 |
| 2026-12-08T23:49:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21858 | 200 |
| 2026-12-08T23:49:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21956 | 200 |
| 2026-12-08T23:49:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23464 | 200 |
| 2026-12-08T23:49:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 18790 | 200 |
| 2026-12-08T23:49:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22805 | 200 |
| 2026-12-08T23:49:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23885 | 200 |
| 2026-12-08T23:49:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21120 | 200 |
| 2026-12-08T23:49:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21651 | 200 |
| 2026-12-08T23:49:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20871 | 200 |
| 2026-12-08T23:49:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21829 | 200 |
| 2026-12-08T23:49:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21533 | 200 |
| 2026-12-08T23:49:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 18357 | 200 |
| 2026-12-08T23:49:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 18435 | 200 |
| 2026-12-08T23:49:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 18672 | 200 |
| 2026-12-08T23:49:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22284 | 200 |
| 2026-12-08T23:49:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23854 | 200 |
| 2026-12-08T23:49:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22684 | 200 |
| 2026-12-08T23:49:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22337 | 200 |
| 2026-12-08T23:49:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20801 | 200 |
| 2026-12-08T23:49:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22047 | 200 |
| 2026-12-08T23:49:14Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21710 | 200 |
| 2026-12-08T23:49:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20997 | 200 |
| 2026-12-08T23:49:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21665 | 200 |
| 2026-12-08T23:49:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23810 | 200 |
| 2026-12-08T23:49:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21720 | 200 |
| 2026-12-08T23:49:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23325 | 200 |
| 2026-12-08T23:49:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22699 | 200 |
| 2026-12-08T23:49:20Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22513 | 200 |
| 2026-12-08T23:49:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23503 | 200 |
| 2026-12-08T23:49:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22775 | 200 |
| 2026-12-08T23:49:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20677 | 200 |
| 2026-12-08T23:49:21Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20063 | 200 |
| 2026-12-08T23:49:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21909 | 200 |
| 2026-12-08T23:49:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22438 | 200 |
| 2026-12-08T23:49:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23596 | 200 |
| 2026-12-08T23:49:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21390 | 200 |
| 2026-12-08T23:49:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22028 | 200 |
| 2026-12-08T23:49:27Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22561 | 200 |
| 2026-12-08T23:49:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20268 | 200 |
| 2026-12-08T23:49:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21927 | 200 |
| 2026-12-08T23:49:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19573 | 200 |
| 2026-12-08T23:49:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22635 | 200 |
| 2026-12-08T23:49:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23615 | 200 |
| 2026-12-08T23:49:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23527 | 200 |
| 2026-12-08T23:49:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23190 | 200 |
| 2026-12-08T23:49:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23511 | 200 |
| 2026-12-08T23:49:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 15637 | 200 |
| 2026-12-08T23:49:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20933 | 200 |
| 2026-12-08T23:49:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20680 | 200 |
| 2026-12-08T23:49:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21780 | 200 |
| 2026-12-08T23:49:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23399 | 200 |
| 2026-12-08T23:49:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24733 | 200 |
| 2026-12-08T23:49:35Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23203 | 200 |
| 2026-12-08T23:49:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22099 | 200 |
| 2026-12-08T23:49:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23063 | 200 |
| 2026-12-08T23:49:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22027 | 200 |
| 2026-12-08T23:49:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21712 | 200 |
| 2026-12-08T23:49:36Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23707 | 200 |
| 2026-12-08T23:49:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22808 | 200 |
| 2026-12-08T23:49:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23116 | 200 |
| 2026-12-08T23:49:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19000 | 200 |
| 2026-12-08T23:49:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 17888 | 200 |
| 2026-12-08T23:49:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24748 | 200 |
| 2026-12-08T23:49:37Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22596 | 200 |
| 2026-12-08T23:49:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23401 | 200 |
| 2026-12-08T23:49:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22136 | 200 |
| 2026-12-08T23:49:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22081 | 200 |
| 2026-12-08T23:49:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24139 | 200 |
| 2026-12-08T23:49:38Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20203 | 200 |
| 2026-12-08T23:49:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21315 | 200 |
| 2026-12-08T23:49:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24496 | 200 |
| 2026-12-08T23:49:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24466 | 200 |
| 2026-12-08T23:49:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22327 | 200 |
| 2026-12-08T23:49:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21277 | 200 |
| 2026-12-08T23:49:44Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 18301 | 200 |
| 2026-12-08T23:49:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19168 | 200 |
| 2026-12-08T23:49:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 16624 | 200 |
| 2026-12-08T23:49:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20422 | 200 |
| 2026-12-08T23:49:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21541 | 200 |
| 2026-12-08T23:49:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21857 | 200 |
| 2026-12-08T23:49:45Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24263 | 200 |
| 2026-12-08T23:49:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19624 | 200 |
| 2026-12-08T23:49:46Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23618 | 200 |
| 2026-12-08T23:49:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21859 | 200 |
| 2026-12-08T23:49:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23528 | 200 |
| 2026-12-08T23:49:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19504 | 200 |
| 2026-12-08T23:49:51Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22715 | 200 |
| 2026-12-08T23:49:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 17978 | 200 |
| 2026-12-08T23:49:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 18770 | 200 |
| 2026-12-08T23:49:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24285 | 200 |
| 2026-12-08T23:49:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19809 | 200 |
| 2026-12-08T23:49:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23325 | 200 |
| 2026-12-08T23:49:52Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24364 | 200 |
| 2026-12-08T23:49:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20836 | 200 |
| 2026-12-08T23:49:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20351 | 200 |
| 2026-12-08T23:49:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22141 | 200 |
| 2026-12-08T23:49:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22500 | 200 |
| 2026-12-08T23:49:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21826 | 200 |
| 2026-12-08T23:49:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22972 | 200 |
| 2026-12-08T23:49:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22345 | 200 |
| 2026-12-08T23:49:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24717 | 200 |
| 2026-12-08T23:49:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 18315 | 200 |
| 2026-12-08T23:49:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21765 | 200 |
| 2026-12-08T23:49:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20844 | 200 |
| 2026-12-08T23:49:59Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23220 | 200 |
| 2026-12-08T23:50:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21634 | 200 |
| 2026-12-08T23:50:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22858 | 200 |
| 2026-12-08T23:50:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22231 | 200 |
| 2026-12-08T23:50:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22715 | 200 |
| 2026-12-08T23:50:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20511 | 200 |
| 2026-12-08T23:50:00Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24827 | 200 |
| 2026-12-08T23:50:01Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21168 | 200 |
| 2026-12-08T23:50:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 13260 | 200 |
| 2026-12-08T23:50:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23751 | 200 |
| 2026-12-08T23:50:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21816 | 200 |
| 2026-12-08T23:50:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22794 | 200 |
| 2026-12-08T23:50:07Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24455 | 200 |
| 2026-12-08T23:50:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23938 | 200 |
| 2026-12-08T23:50:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22913 | 200 |
| 2026-12-08T23:50:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23839 | 200 |
| 2026-12-08T23:50:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20530 | 200 |
| 2026-12-08T23:50:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21634 | 200 |
| 2026-12-08T23:50:08Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22655 | 200 |
| 2026-12-08T23:50:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19973 | 200 |
| 2026-12-08T23:50:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21377 | 200 |
| 2026-12-08T23:50:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 15639 | 200 |
| 2026-12-08T23:50:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24719 | 200 |
| 2026-12-08T23:50:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21071 | 200 |
| 2026-12-08T23:50:09Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 13388 | 200 |
| 2026-12-08T23:50:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23124 | 200 |
| 2026-12-08T23:50:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22372 | 200 |
| 2026-12-08T23:50:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21707 | 200 |
| 2026-12-08T23:50:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22514 | 200 |
| 2026-12-08T23:50:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22596 | 200 |
| 2026-12-08T23:50:15Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19548 | 200 |
| 2026-12-08T23:50:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19115 | 200 |
| 2026-12-08T23:50:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 16373 | 200 |
| 2026-12-08T23:50:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22444 | 200 |
| 2026-12-08T23:50:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24566 | 200 |
| 2026-12-08T23:50:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 25018 | 200 |
| 2026-12-08T23:50:16Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 17698 | 200 |
| 2026-12-08T23:50:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23070 | 200 |
| 2026-12-08T23:50:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19509 | 200 |
| 2026-12-08T23:50:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22928 | 200 |
| 2026-12-08T23:50:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23261 | 200 |
| 2026-12-08T23:50:22Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22577 | 200 |
| 2026-12-08T23:50:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23981 | 200 |
| 2026-12-08T23:50:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20110 | 200 |
| 2026-12-08T23:50:23Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22812 | 200 |
| 2026-12-08T23:50:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21700 | 200 |
| 2026-12-08T23:50:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 25893 | 200 |
| 2026-12-08T23:50:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24471 | 200 |
| 2026-12-08T23:50:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22535 | 200 |
| 2026-12-08T23:50:24Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22193 | 200 |
| 2026-12-08T23:50:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20779 | 200 |
| 2026-12-08T23:50:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22366 | 200 |
| 2026-12-08T23:50:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21586 | 200 |
| 2026-12-08T23:50:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23488 | 200 |
| 2026-12-08T23:50:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 18720 | 200 |
| 2026-12-08T23:50:25Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23614 | 200 |
| 2026-12-08T23:50:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19138 | 200 |
| 2026-12-08T23:50:26Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21952 | 200 |
| 2026-12-08T23:50:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 25522 | 200 |
| 2026-12-08T23:50:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21830 | 200 |
| 2026-12-08T23:50:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23233 | 200 |
| 2026-12-08T23:50:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22553 | 200 |
| 2026-12-08T23:50:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23662 | 200 |
| 2026-12-08T23:50:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23442 | 200 |
| 2026-12-08T23:50:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21052 | 200 |
| 2026-12-08T23:50:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24399 | 200 |
| 2026-12-08T23:50:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21160 | 200 |
| 2026-12-08T23:50:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22788 | 200 |
| 2026-12-08T23:50:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23820 | 200 |
| 2026-12-08T23:50:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22698 | 200 |
| 2026-12-08T23:50:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20064 | 200 |
| 2026-12-08T23:50:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21088 | 200 |
| 2026-12-08T23:50:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 25143 | 200 |
| 2026-12-08T23:50:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21120 | 200 |
| 2026-12-08T23:50:39Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 18167 | 200 |
| 2026-12-08T23:50:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22750 | 200 |
| 2026-12-08T23:50:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24456 | 200 |
| 2026-12-08T23:50:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 18073 | 200 |
| 2026-12-08T23:50:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21809 | 200 |
| 2026-12-08T23:50:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21798 | 200 |
| 2026-12-08T23:50:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21154 | 200 |
| 2026-12-08T23:50:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23858 | 200 |
| 2026-12-08T23:50:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 17817 | 200 |
| 2026-12-08T23:50:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 15345 | 200 |
| 2026-12-08T23:50:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22071 | 200 |
| 2026-12-08T23:50:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23282 | 200 |
| 2026-12-08T23:50:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 25023 | 200 |
| 2026-12-08T23:50:42Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 17859 | 200 |
| 2026-12-08T23:50:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24254 | 200 |
| 2026-12-08T23:50:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22933 | 200 |
| 2026-12-08T23:50:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24084 | 200 |
| 2026-12-08T23:50:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23037 | 200 |
| 2026-12-08T23:50:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22912 | 200 |
| 2026-12-08T23:50:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22924 | 200 |
| 2026-12-08T23:50:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24334 | 200 |
| 2026-12-08T23:50:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 18591 | 200 |
| 2026-12-08T23:50:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24031 | 200 |
| 2026-12-08T23:50:49Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22027 | 200 |
| 2026-12-08T23:50:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23065 | 200 |
| 2026-12-08T23:50:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24089 | 200 |
| 2026-12-08T23:50:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19396 | 200 |
| 2026-12-08T23:50:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19238 | 200 |
| 2026-12-08T23:50:50Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24213 | 200 |
| 2026-12-08T23:50:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22669 | 200 |
| 2026-12-08T23:50:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21428 | 200 |
| 2026-12-08T23:50:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22014 | 200 |
| 2026-12-08T23:50:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20807 | 200 |
| 2026-12-08T23:50:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21235 | 200 |
| 2026-12-08T23:50:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19837 | 200 |
| 2026-12-08T23:50:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23403 | 200 |
| 2026-12-08T23:50:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21652 | 200 |
| 2026-12-08T23:50:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22376 | 200 |
| 2026-12-08T23:50:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22313 | 200 |
| 2026-12-08T23:50:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22607 | 200 |
| 2026-12-08T23:50:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19514 | 200 |
| 2026-12-08T23:50:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24896 | 200 |
| 2026-12-08T23:50:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22284 | 200 |
| 2026-12-08T23:50:58Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24092 | 200 |
| 2026-12-08T23:51:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24149 | 200 |
| 2026-12-08T23:51:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 18769 | 200 |
| 2026-12-08T23:51:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20095 | 200 |
| 2026-12-08T23:51:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22425 | 200 |
| 2026-12-08T23:51:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20316 | 200 |
| 2026-12-08T23:51:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23289 | 200 |
| 2026-12-08T23:51:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 25218 | 200 |
| 2026-12-08T23:51:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24443 | 200 |
| 2026-12-08T23:51:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23592 | 200 |
| 2026-12-08T23:51:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20984 | 200 |
| 2026-12-08T23:51:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21673 | 200 |
| 2026-12-08T23:51:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 25196 | 200 |
| 2026-12-08T23:51:06Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 25086 | 200 |
| 2026-12-08T23:51:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23719 | 200 |
| 2026-12-08T23:51:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23146 | 200 |
| 2026-12-08T23:51:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 18048 | 200 |
| 2026-12-08T23:51:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22854 | 200 |
| 2026-12-08T23:51:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20226 | 200 |
| 2026-12-08T23:51:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 18527 | 200 |
| 2026-12-08T23:51:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20105 | 200 |
| 2026-12-08T23:51:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23326 | 200 |
| 2026-12-08T23:51:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21478 | 200 |
| 2026-12-08T23:51:13Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 18014 | 200 |
| 2026-12-08T23:51:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21151 | 200 |
| 2026-12-08T23:51:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22816 | 200 |
| 2026-12-08T23:51:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20147 | 200 |
| 2026-12-08T23:51:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22390 | 200 |
| 2026-12-08T23:51:28Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22839 | 200 |
| 2026-12-08T23:51:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22734 | 200 |
| 2026-12-08T23:51:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20516 | 200 |
| 2026-12-08T23:51:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20599 | 200 |
| 2026-12-08T23:51:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23344 | 200 |
| 2026-12-08T23:51:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 18164 | 200 |
| 2026-12-08T23:51:29Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22034 | 200 |
| 2026-12-08T23:51:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21531 | 200 |
| 2026-12-08T23:51:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22661 | 200 |
| 2026-12-08T23:51:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24028 | 200 |
| 2026-12-08T23:51:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22928 | 200 |
| 2026-12-08T23:51:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22010 | 200 |
| 2026-12-08T23:51:30Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22502 | 200 |
| 2026-12-08T23:51:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22429 | 200 |
| 2026-12-08T23:51:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22271 | 200 |
| 2026-12-08T23:51:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20152 | 200 |
| 2026-12-08T23:51:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 19819 | 200 |
| 2026-12-08T23:51:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23016 | 200 |
| 2026-12-08T23:51:31Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21369 | 200 |
| 2026-12-08T23:51:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20273 | 200 |
| 2026-12-08T23:51:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21188 | 200 |
| 2026-12-08T23:51:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20429 | 200 |
| 2026-12-08T23:51:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23083 | 200 |
| 2026-12-08T23:51:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23143 | 200 |
| 2026-12-08T23:51:32Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23112 | 200 |
| 2026-12-08T23:51:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20232 | 200 |
| 2026-12-08T23:51:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23693 | 200 |
| 2026-12-08T23:51:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23141 | 200 |
| 2026-12-08T23:51:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22327 | 200 |
| 2026-12-08T23:51:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21542 | 200 |
| 2026-12-08T23:51:33Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22050 | 200 |
| 2026-12-08T23:51:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22458 | 200 |
| 2026-12-08T23:51:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22864 | 200 |
| 2026-12-08T23:51:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20923 | 200 |
| 2026-12-08T23:51:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20262 | 200 |
| 2026-12-08T23:51:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23461 | 200 |
| 2026-12-08T23:51:34Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22889 | 200 |
| 2026-12-08T23:51:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22112 | 200 |
| 2026-12-08T23:51:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21378 | 200 |
| 2026-12-08T23:51:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21424 | 200 |
| 2026-12-08T23:51:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20908 | 200 |
| 2026-12-08T23:51:40Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21355 | 200 |
| 2026-12-08T23:51:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21201 | 200 |
| 2026-12-08T23:51:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22337 | 200 |
| 2026-12-08T23:51:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22134 | 200 |
| 2026-12-08T23:51:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20176 | 200 |
| 2026-12-08T23:51:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22302 | 200 |
| 2026-12-08T23:51:41Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21530 | 200 |
| 2026-12-08T23:51:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20258 | 200 |
| 2026-12-08T23:51:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 24267 | 200 |
| 2026-12-08T23:51:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 22758 | 200 |
| 2026-12-08T23:51:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21085 | 200 |
| 2026-12-08T23:51:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23234 | 200 |
| 2026-12-08T23:51:47Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 21671 | 200 |
| 2026-12-08T23:51:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20765 | 200 |
| 2026-12-08T23:51:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20588 | 200 |
| 2026-12-08T23:51:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 23767 | 200 |
| 2026-12-08T23:51:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20958 | 200 |
| 2026-12-08T23:51:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool default, 50 documents, row e1, run cand-rerank) | model call | tokens 20567 | 200 |
| 2026-12-08T23:51:48Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20706 | 200 |
| 2026-12-08T23:51:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22504 | 200 |
| 2026-12-08T23:51:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21457 | 200 |
| 2026-12-08T23:51:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21362 | 200 |
| 2026-12-08T23:51:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22643 | 200 |
| 2026-12-08T23:51:54Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21369 | 200 |
| 2026-12-08T23:51:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20756 | 200 |
| 2026-12-08T23:51:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21047 | 200 |
| 2026-12-08T23:51:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22631 | 200 |
| 2026-12-08T23:51:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19757 | 200 |
| 2026-12-08T23:51:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22617 | 200 |
| 2026-12-08T23:51:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19156 | 200 |
| 2026-12-08T23:51:55Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23869 | 200 |
| 2026-12-08T23:51:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24333 | 200 |
| 2026-12-08T23:51:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22164 | 200 |
| 2026-12-08T23:51:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22315 | 200 |
| 2026-12-08T23:51:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23127 | 200 |
| 2026-12-08T23:51:56Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22262 | 200 |
| 2026-12-08T23:51:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22415 | 200 |
| 2026-12-08T23:51:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22150 | 200 |
| 2026-12-08T23:51:57Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19793 | 200 |
| 2026-12-08T23:52:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22968 | 200 |
| 2026-12-08T23:52:02Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21335 | 200 |
| 2026-12-08T23:52:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 16679 | 200 |
| 2026-12-08T23:52:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20949 | 200 |
| 2026-12-08T23:52:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21155 | 200 |
| 2026-12-08T23:52:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20196 | 200 |
| 2026-12-08T23:52:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23163 | 200 |
| 2026-12-08T23:52:03Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22405 | 200 |
| 2026-12-08T23:52:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19475 | 200 |
| 2026-12-08T23:52:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 24268 | 200 |
| 2026-12-08T23:52:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21944 | 200 |
| 2026-12-08T23:52:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20458 | 200 |
| 2026-12-08T23:52:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22373 | 200 |
| 2026-12-08T23:52:04Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21818 | 200 |
| 2026-12-08T23:52:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22702 | 200 |
| 2026-12-08T23:52:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23056 | 200 |
| 2026-12-08T23:52:05Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20683 | 200 |
| 2026-12-08T23:52:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20668 | 200 |
| 2026-12-08T23:52:10Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22619 | 200 |
| 2026-12-08T23:52:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22442 | 200 |
| 2026-12-08T23:52:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 19254 | 200 |
| 2026-12-08T23:52:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20733 | 200 |
| 2026-12-08T23:52:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22536 | 200 |
| 2026-12-08T23:52:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20996 | 200 |
| 2026-12-08T23:52:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20862 | 200 |
| 2026-12-08T23:52:11Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20863 | 200 |
| 2026-12-08T23:52:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21904 | 200 |
| 2026-12-08T23:52:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21679 | 200 |
| 2026-12-08T23:52:12Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21926 | 200 |
| 2026-12-08T23:52:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20754 | 200 |
| 2026-12-08T23:52:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21260 | 200 |
| 2026-12-08T23:52:17Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21032 | 200 |
| 2026-12-08T23:52:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23173 | 200 |
| 2026-12-08T23:52:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22123 | 200 |
| 2026-12-08T23:52:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20719 | 200 |
| 2026-12-08T23:52:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 22679 | 200 |
| 2026-12-08T23:52:18Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 16174 | 200 |
| 2026-12-08T23:52:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 20145 | 200 |
| 2026-12-08T23:52:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21289 | 200 |
| 2026-12-08T23:52:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 23395 | 200 |
| 2026-12-08T23:52:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21796 | 200 |
| 2026-12-08T23:52:19Z | POST | api.voyageai.com/v1/rerank model rerank-3 (pool M10, 50 documents, row e1, run cand-rerank) | model call | tokens 21213 | 200 |
- 2026-12-08 supabase storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin after the checks (tar be63f602120f813442b34ba7afbe3f30f7355798677a233fcbb949c5bdf9d35e) and after the candidates (tar d1848df6e8a9174c647529509da852af4acc0ba04ed7293f57b1bbe095dc8421); owner's signed upload URL, upsert | 200 each
- 2026-12-08 supabase storage PUT eval-artifacts/medical/phase-08.1/review/v2/slot01.bin after the packets (tar 2fe9c937542372746077d4e4ba8534a3e2e792797e32892ae7510496c52e1e46); owner's signed upload URL, upsert | 200
XEXP-A step 3 (run judge-ab) and XEXP-R step 1 (run judge-g), started by the owner (「开始交叉审阅新题，Fable 上限 37，Opus 上限 19，Gemini 上限 22」): the 307 packets to J-A and J-B (Message Batches, api.anthropic.com, key from MYRAG_EVAL_ANTHROPIC_KEY only) and to J-G (router, rows E4 and E13).
- 2026-12-09 api.anthropic.com Message Batches msgbatch_012sSZXEujVXvXcQUrchPZcY (J-A, run judge-ab; key from MYRAG_EVAL_ANTHROPIC_KEY only) | ended
- 2026-12-09 api.anthropic.com Message Batches msgbatch_01A1ByLEfhquFxsTTziKKboo (J-A, run judge-ab; key from MYRAG_EVAL_ANTHROPIC_KEY only) | ended
- 2026-12-09 api.anthropic.com Message Batches msgbatch_01F6RPZh5BXtrUrJPQRXyMAR (J-A, run judge-ab; key from MYRAG_EVAL_ANTHROPIC_KEY only) | ended
- 2026-12-09 api.anthropic.com Message Batches msgbatch_01RQmG66WGXVwZru3X7Tu9T1 (J-A, run judge-ab; key from MYRAG_EVAL_ANTHROPIC_KEY only) | ended
- 2026-12-09 api.anthropic.com Message Batches msgbatch_011ZyYEgjcbKXfNwZSwXYPrt (J-B, run judge-ab; key from MYRAG_EVAL_ANTHROPIC_KEY only) | ended
- 2026-12-09 api.anthropic.com Message Batches msgbatch_013QCr7R9oTF7P4rNZok3DzW (J-B, run judge-ab; key from MYRAG_EVAL_ANTHROPIC_KEY only) | ended
- 2026-12-09 api.anthropic.com Message Batches msgbatch_014XHjgpRHHBkZZaHE9uXG4a (J-B, run judge-ab; key from MYRAG_EVAL_ANTHROPIC_KEY only) | ended
- 2026-12-09 api.anthropic.com Message Batches msgbatch_015X2GPYaqCSYwCawa5azREs (J-B, run judge-ab; key from MYRAG_EVAL_ANTHROPIC_KEY only) | ended
- 2026-12-09 09:46:01Z to 10:40:48Z https://openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview x308 (J-G, run judge-g, rows e4+e13, provider google-vertex) | 307 verdicts, router cost 6.1963 | 200 / 1 retried
- 2026-12-09 api.anthropic.com GET /v1/models (machine_adjudicate.py credential-check; key from MYRAG_EVAL_ANTHROPIC_KEY only) | org tail shown, models=14 | 200
- 2026-12-09 api.anthropic.com Message Batches msgbatch_01QqPCGHEALdh7pdA5zvUAm6 (adjudicator claude-fable-5-2, run adjudicate; key from MYRAG_EVAL_ANTHROPIC_KEY only) | ended
- 2026-12-09 api.anthropic.com Message Batches msgbatch_01UeWwNeLunCQ2BuNz2Z9Bha (adjudicator claude-fable-5-2, run adjudicate; key from MYRAG_EVAL_ANTHROPIC_KEY only) | ended
- 2026-12-09 api.anthropic.com Message Batches msgbatch_01CCYid4ow88KseE3cirEPGy (J-A, run fix-a; key from MYRAG_EVAL_ANTHROPIC_KEY only) | ended, 14 verdicts
- 2026-12-09 api.anthropic.com Message Batches msgbatch_01GgZA5UyGuw86uUSk9KLS4e (J-B, run fix-a; key from MYRAG_EVAL_ANTHROPIC_KEY only) | ended, 14 verdicts
- 2026-12-09 https://openrouter.ai/api/v1/chat/completions model google/gemini-3.1-pro-preview x14 (J-G, run fix-r) | 14 verdicts, router cost 0.2795 | 200
- 2026-12-17 supabase fsgaeysipkukqoocgzbx storage GET eval-artifacts/medical/phase-08.1/review/v2/slot01.bin (owner's signed download URL, read by name only) | tar sha256 2fe9c937542372746077d4e4ba8534a3e2e792797e32892ae7510496c52e1e46 6809600 bytes | 200
- 2026-12-17 supabase fsgaeysipkukqoocgzbx storage GET eval-artifacts/medical/phase-08.1/review/golden-v1r/golden-v1r-655d8142.jsonl (owner's signed download URL, read by name only) | sha256 655d8142c2d735bcf8b5fbb6c976ffcf075f5cd98f55cef428ddb80849e6781b 232788 bytes | 200
- 2026-12-18 21:16Z supabase fsgaeysipkukqoocgzbx storage GET object info of review/golden-v1r/golden-v1r-655d8142.jsonl and list of prefix review/golden-v2r/ (probe of the proxy storage credential; read-only) | list empty | 200 each
| 2026-12-18T21:16:25Z | POST | eval-artifacts/medical/phase-08.1/review/golden-v2r/golden-v2r-ecf184f4.jsonl | ecf184f402f78ee22aa67ee1cd966dc3efc5064ab81d56219b327106c113c60c | 200 |
| 2026-12-18T21:16:26Z | POST | eval-artifacts/medical/phase-08.1/review/golden-v2r/manifest-v2r-1a98b6b1.json | 1a98b6b112e66c482d20147f009df5404c35c7cebfc0b2e3ac6676704c57a48c | 200 |
| 2026-12-18T21:16:26Z | POST | eval-artifacts/medical/phase-08.1/review/golden-v2r/new-items-reviewed-f2-d61a35d0.jsonl | d61a35d042d814d448e249c7dd3306f931d691e08a331a03638bfb004f59c6bb | 200 |
| 2026-12-18T21:16:27Z | POST | eval-artifacts/medical/phase-08.1/review/golden-v2r/ledger-f2-8ac404a5.jsonl | 8ac404a52246fa3799fddc402b310fe1a81695b3ff0b035e9a1ba5557a7758c4 | 200 |
| 2026-12-18T21:16:27Z | POST | eval-artifacts/medical/phase-08.1/review/golden-v2r/decisions-machine-8265f1f4-f4242bc516d9.json | f4242bc516d988f71cfde66bc64f8c81654a6ebd36e4621fdc1375b18db58578 | 200 |
- 2026-12-18 ~21:17Z supabase fsgaeysipkukqoocgzbx storage GET of the five golden-v2r objects (read-back) | each sha256 equal to its upload row | 200 each
