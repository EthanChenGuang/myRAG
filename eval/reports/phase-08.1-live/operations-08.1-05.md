# Plan 08.1-05 operations log

One line per call. Counts, paths and hashes; no text, no secret. Target: Supabase project of the medical site only (the private bucket `eval-artifacts`, prefix `medical/phase-08.1/`); Anthropic calls of label `MREV` only after the owner's phrase. Purpose: the machine review in the reviewer's place, under the owner exception D-59 (gates paragraphs 52 and 54, section GM). Reads of the private bucket are free reads (R0-11 case (a)); uploads follow R0-11 (D-46) under `eval-artifacts/medical/phase-08.1/review-machine/`. Bucket reads go through the network proxy, which injects the storage credential; no key value is held by this session.

target ref8: e9539992

Listings of the bucket (read calls, nothing written):

- 2026-12-06T13:01:02Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/benchmark/ (read call, nothing written), status 200
- 2026-12-06T13:01:02Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/benchmark/addition/ (read call, nothing written), status 200
- 2026-12-06T13:01:02Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/benchmark/addition/docs/ (read call, nothing written), status 200

Downloads (read calls, nothing written):

| UTC time | method | object | sha256 | status |
|---|---|---|---|---|
| 2026-12-06T13:01:22Z | GET | eval-artifacts/medical/phase-08.1/golden/golden-v1.goldenitem.jsonl | a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 | 200 |
| 2026-12-06T13:01:23Z | GET | eval-artifacts/medical/phase-08.1/verdict-documents.v1.txt | e1ccf779812ca89ab852f98d276fafbb80261c8b1ca09f50dbcd3e4aa648033a | 200 |
| 2026-12-06T13:01:24Z | GET | eval-artifacts/medical/phase-08.1/split-record.v1.json | 6a4162cdd8a98f38167fab7d8c1d7c010a201d395046ac6129efc41958988c97 | 200 |
| 2026-12-06T13:01:25Z | GET | eval-artifacts/medical/phase-08.1/benchmark/benchmark-items.goldenitem.jsonl | 190cc517f86706b5557d0559dbcae4438e4e958e5e4fda2fec8ebfdab294b830 | 200 |
| 2026-12-06T13:01:25Z | GET | eval-artifacts/medical/phase-08.1/benchmark/benchmark-sample-pack.csv | 32bc3c642fa2308078cfefe62f20bf1140fcbe7b4a4c88cc29220bec608e47ae | 200 |
| 2026-12-06T13:01:26Z | GET | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/README.txt | d33e7354917f4f2bc4788a53eec4f1bc5a9a391489cc9ea881c5791db80bf8bd | 200 |
| 2026-12-06T13:01:27Z | GET | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/SHA256SUMS | 3d28b4477112a07ebf8bed8cebd9bc9b4641509c703a3d47ed388778978b528c | 200 |
| 2026-12-06T13:01:30Z | GET | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part00 | a562294f88047e6286ab4f53432839d47867ae228c158d06781c7ecfca458635 | 200 |
| 2026-12-06T13:01:34Z | GET | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part01 | 15fd29f320dbea30eb9e45f2c4362ab10c59a33b5bd0dba22d2fe3036ecff76c | 200 |
| 2026-12-06T13:01:38Z | GET | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part02 | f114aa68831d7566b016806f4d297f16e1f9b01a2307adf65e973ece7cacf3f0 | 200 |
| 2026-12-06T13:01:41Z | GET | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part03 | 7b466482ec208dd71f1fce7e29babe92708ed2d1e8e4b6ac41d5eb07daaa1ec4 | 200 |
| 2026-12-06T13:01:44Z | GET | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part04 | f09d3bd4677c387539b3d8d84e5bfccec28c592683032b6b1d7301da351ef525 | 200 |
| 2026-12-06T13:01:46Z | GET | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part05 | 12afffcf5c5b12066c4d419702a9eba97b62b380fd4b0a47eaa107f1a874773e | 200 |

Downloads of the second sitting (branch `exec/08.1-05-mrev2`; read calls, nothing written; target check: project ref of the URL host hashes to ref8 e9539992):

| UTC time | method | object | sha256 | status |
|---|---|---|---|---|
| 2026-12-06T18:13:31Z | GET | eval-artifacts/medical/phase-08.1/golden/golden-v1.goldenitem.jsonl | a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0 | 200 |
| 2026-12-06T18:13:32Z | GET | eval-artifacts/medical/phase-08.1/verdict-documents.v1.txt | e1ccf779812ca89ab852f98d276fafbb80261c8b1ca09f50dbcd3e4aa648033a | 200 |
| 2026-12-06T18:13:33Z | GET | eval-artifacts/medical/phase-08.1/split-record.v1.json | 6a4162cdd8a98f38167fab7d8c1d7c010a201d395046ac6129efc41958988c97 | 200 |
| 2026-12-06T18:13:33Z | GET | eval-artifacts/medical/phase-08.1/benchmark/benchmark-items.goldenitem.jsonl | 190cc517f86706b5557d0559dbcae4438e4e958e5e4fda2fec8ebfdab294b830 | 200 |
| 2026-12-06T18:13:33Z | GET | eval-artifacts/medical/phase-08.1/benchmark/benchmark-sample-pack.csv | 32bc3c642fa2308078cfefe62f20bf1140fcbe7b4a4c88cc29220bec608e47ae | 200 |
| 2026-12-06T18:13:34Z | GET | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part00 | a562294f88047e6286ab4f53432839d47867ae228c158d06781c7ecfca458635 | 200 |
| 2026-12-06T18:13:36Z | GET | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part01 | 15fd29f320dbea30eb9e45f2c4362ab10c59a33b5bd0dba22d2fe3036ecff76c | 200 |
| 2026-12-06T18:13:38Z | GET | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part02 | f114aa68831d7566b016806f4d297f16e1f9b01a2307adf65e973ece7cacf3f0 | 200 |
| 2026-12-06T18:13:40Z | GET | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part03 | 7b466482ec208dd71f1fce7e29babe92708ed2d1e8e4b6ac41d5eb07daaa1ec4 | 200 |
| 2026-12-06T18:13:42Z | GET | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part04 | f09d3bd4677c387539b3d8d84e5bfccec28c592683032b6b1d7301da351ef525 | 200 |
| 2026-12-06T18:13:44Z | GET | eval-artifacts/medical/phase-08.1/review/inputs/formal-export/formal-export.jsonl.gz.part05 | 12afffcf5c5b12066c4d419702a9eba97b62b380fd4b0a47eaa107f1a874773e | 200 |
| 2026-12-06T18:13:45Z | GET | eval-artifacts/medical/phase-08.1/golden/documents-eval-tenant.json | d0118e254380619b9dd36083322c9462bc99dfa716f70d30b7c5c0270af91490 | 200 |

Credential check (step 2; free read, nothing written):

- 2026-12-06T18:15:28Z: GET api.anthropic.com model list through build_client (credential check), status 200, models=14, organization tail f56e72 (an earlier attempt at 18:15:19Z stopped locally before any call: the eval environment lacked the locked `review` extra, then installed from uv.lock)

Model calls of label MREV (api.anthropic.com, Message Batches; counts and ids only):

- 2026-12-06T18:21:21Z: POST batch submission, step 4 pilot pass 1, reader claude-fable-5-2, 20 requests, batch msgbatch_015KgDmtRjZPF8CbQmYboLUb, status 200
- 2026-12-06T18:23:23Z: GET batch results, step 4 pilot pass 1, ok=20, input 131321 / output 926 tokens, settled USD 0.543804, status 200
- 2026-12-06T18:23:51Z: POST batch submission, step 5 sample-rest pass 1, reader claude-fable-5-2, 227 requests, batch msgbatch_01JhJayWWTJnLSRvrVVhhqZ3, status 200
- 2026-12-06T18:25:53Z: GET batch results, step 5 sample-rest pass 1, ok=227, input 1234127 / output 10926 tokens, settled USD 5.155028, status 200
- 2026-12-06T18:26:22Z: POST batch submission, step 6 draft pass 1, drafter claude-opus-5-5, 158 requests, batch msgbatch_01BpNNrtWTBt1PovrkUvzuNd, status 200
- 2026-12-06T18:28:24Z: GET batch results, step 6 draft pass 1, ok=158, input 2273407 / output 124743 tokens, settled USD 5.794244, status 200
- 2026-12-06T18:30:07Z: POST batch submission, step 7 draft-read pass 1, reader claude-fable-5-2, 446 requests, batch msgbatch_01MSRqMF2bLgNVMhXQHkvmHY, status 200
- 2026-12-06T18:33:09Z: GET batch results, step 7 draft-read pass 1, ok=446, input 2849295 / output 23946 tokens, settled USD 11.876100, status 200

Hand-over uploads (R0-11, D-46; each a new object, no upsert):

- 2026-12-06T18:33:31Z: listing of the bucket prefix eval-artifacts/medical/phase-08.1/review-machine/ (read call, nothing written), status 200, 0 objects

| UTC time | method | object | sha256 | status |
|---|---|---|---|---|
| 2026-12-06T18:33:40Z | POST | eval-artifacts/medical/phase-08.1/review-machine/sample-marks.jsonl | c5f60a342cef6cab01f2e1b976987d7583607fd4e0db5c653ef508e95054ef4e | 200 |
| 2026-12-06T18:33:40Z | POST | eval-artifacts/medical/phase-08.1/review-machine/pilot-marks.jsonl | 6d6c96c394663bd187b9c4fce5260fc4d9bc477060ece677c6fa445fd6a5cb65 | 200 |
| 2026-12-06T18:33:41Z | POST | eval-artifacts/medical/phase-08.1/review-machine/benchmark-marks.jsonl | 719c44b691cbcbd466590a65b3fbe61d696aa1f221d26df582fd6b7e16fda02f | 200 |
| 2026-12-06T18:33:41Z | POST | eval-artifacts/medical/phase-08.1/review-machine/draft-marks-round.jsonl | 48ca8ed0697e5a13e7ee8f9a6af065ca399ccb0ea6d4415bf07b86e22a905bef | 200 |
| 2026-12-06T18:33:41Z | POST | eval-artifacts/medical/phase-08.1/review-machine/notice.txt | e01022f57278d738093144b3e7d62cc7bd7c8f70e192771a5f02f71c7da64a77 | 200 |
| 2026-12-06T18:33:42Z | POST | eval-artifacts/medical/phase-08.1/review-machine/kept.jsonl | b15a81567156a3503700c573860d92b9855f13070e08b00573380902d814b985 | 200 |
| 2026-12-06T18:33:42Z | POST | eval-artifacts/medical/phase-08.1/review-machine/drop-counts.json | db18155fde7a991f71e26dc9208c17b16d4f078564bd30a5a87ce40df77fc70b | 200 |
| 2026-12-06T18:33:43Z | POST | eval-artifacts/medical/phase-08.1/review-machine/verdict-document-ids.txt | 7747631cf6e3d17d93d34b9cae900a230110a42245220b825fda509aaf9e0f50 | 200 |
