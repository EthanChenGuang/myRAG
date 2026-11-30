# Plan 08.1-15 operations log

One line per call. Counts, paths and hashes; no text, no secret. Target: Supabase project of the medical site only.

target ref8: e9539992

Before the first owner start, the session read the private evaluation files it needed to size the training subset (no step: local work on private files, D-42). Three object listings of the bucket (reads through the storage list endpoint) came first: the prefixes `medical/phase-08.1/`, `medical/phase-08.1/memory/` and `medical/phase-08.1/memory/chunks.v1/`, then `medical/phase-08.1/golden/`, `medical/phase-08.1/review/` and `medical/` (2026-11-30, about 21:58Z to 22:06Z, status 200 each).

| UTC time | call | kind | hash or rows | status |
|---|---|---|---|---|
| 2026-11-30T22:04:13Z | GET | eval-artifacts/medical/phase-08.1/split-record.v1.json | 6a4162cdd8a98f38167fab7d8c1d7c010a201d395046ac6129efc41958988c97 | 200 |
| 2026-11-30T22:04:14Z | GET | eval-artifacts/medical/phase-08.1/train-documents.v1.txt | 11c327557e6dfbfe2d4ecfe9175dc4a9adaca9edf632996c5d2863825977096e | 200 |
| 2026-11-30T22:04:15Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/README.txt | 31feb5dd5291092f39237ec48bb84dabe37bae58314d8aea7cc2ea0f3a3239c4 | 200 |
| 2026-11-30T22:04:15Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/SHA256SUMS | 1ba84d80a34e08c922ef0a946ba869d4858dd9f58754357f45505fd8431c0c83 | 200 |
| 2026-11-30T22:04:22Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part00 | fb19b940a2b4ecc5861e4dcf678b875ac8b6cb4f7e855b47ad201d16368d75fc | 200 |
| 2026-11-30T22:04:26Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part01 | 509d8ad29b92a5b0dcdfa00108f92c6ebef703850cd61053a21f7c681af67235 | 200 |
| 2026-11-30T22:04:31Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part02 | 73924714639f32a737d491079dd2f03462698df6d8db5ad731d6b27513a0c4f3 | 200 |
| 2026-11-30T22:04:35Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part03 | 981e1a676fadd1599d067ba3fa4178546046dfc4cd4252c72b86e1c39a05776d | 200 |
| 2026-11-30T22:04:36Z | GET | eval-artifacts/medical/phase-08.1/memory/chunks.v1/chunks.v1.jsonl.gz.part04 | ada322657f1bc351f112701698c2598659194a3fae167d6d144d4b4bb3812d63 | 200 |
| 2026-11-30T22:05:23Z | GET | eval-artifacts/medical/phase-08.1/golden/documents-eval-tenant.json | d0118e254380619b9dd36083322c9462bc99dfa716f70d30b7c5c0270af91490 | 200 |
| 2026-11-30T22:05:51Z | GET | eval-artifacts/medical/medical-eval-2026-11-26.tgz | c6a6d60b434d73452ff47997777e8098c8222b7aa332c7b3090b0fdef3d242e1 | 200 |
| 2026-11-30T22:20:02Z | GET | https://www.runpod.io/legal/terms-of-service (FT-TRAIN step 1, owner start 2026-11-30) | b57cf1a2e56d476bb9c4fc26f14f2c2ddaa71e28dae379db86f30b4f66f179ed | 200 |
| 2026-11-30T22:20:34Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/host-terms/runpod-terms-2026-11-30.html | b57cf1a2e56d476bb9c4fc26f14f2c2ddaa71e28dae379db86f30b4f66f179ed | 200 |
| 2026-11-30T22:28:54Z | GET rest/v1/organizations (name of the training organisation) | read | rows 1 | 200 |
| 2026-11-30T22:29:04Z | GET rest/v1/organizations (owner of the eval organisation) | read | rows 1 | 200 |
| 2026-11-30T22:29:04Z | GET rest/v1/documents (training organisation, limit 1) | read | rows 0 | 200 |
| 2026-11-30T22:29:04Z | RPC rag_access_enforced | read | false | 200 |
| 2026-11-30T22:29:30Z | GET auth/v1/admin/users (two owner ids; only provider and creation day read) | read | rows 2 | 200 |
| 2026-11-30T22:30:00Z | GET rest/v1/organization_members, organizations (training organisation membership) | read | rows 1 | 200 |
| 2026-11-30T22:31:00Z | GET rest/v1/ingestion_jobs, ingestion_batches (open jobs before the dry run) | read | queued 3 | 200 |
