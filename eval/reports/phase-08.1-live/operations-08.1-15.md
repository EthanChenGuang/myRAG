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

Download of the 386 PDFs of the drawn subset from the agency's public open-data host (free public download, authorised by the orchestrator under R0-11 (i)), 2026-11-30 about 22:24Z to 23:05Z, with `eval-medical/dl.py` against manifest v1 (sha256 909431e0…): 386 ok, 0 mismatch, 0 missing. Uploads of the subset files to the private bucket (D-46):

| UTC time | call | object | sha256 | status |
|---|---|---|---|---|
| 2026-11-30T22:34:40Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/subset-manifest.v1.json | 0de63a71248942065a5c6b1793a3c2068fb9d48d5eef798904799b7c66856c9a | 200 |
| 2026-11-30T22:34:41Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/backfill-manifest.v1.jsonl | a2fd6c89010d37461732e66625ad3d8476f0d847d7d2adc04e10cb16e42a7efe | 200 |
| 2026-11-30T22:34:42Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/subset-manifest.v1.csv | 39f47f033a0f5150e3af5d65b1f9b24ce447dadcffe02a9ca17aab97cdc83e87 | 200 |
| 2026-11-30T22:34:43Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/010130_FI.pdf | e615ff25db832d5cb442f11221c03dcb32f1e01553b7e410d956459a92e687e1 | 200 |
| 2026-11-30T22:34:43Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/010130_RCP.pdf | 7544219bf084fd0a8db7bd819741d80cf999948fb73230495e545ade2d13378f | 200 |
| 2026-11-30T22:34:44Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/016334_FI.pdf | a5eda4e21a98dac827e0a609110a01146283ac060a26d34f31d9604a8b4ed480 | 200 |
| 2026-11-30T22:34:45Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/016334_RCP.pdf | 2b017f0676cc0ef0ccb69c12b24bd8781ea643c239d583cdb4564ce71032524e | 200 |
| 2026-11-30T22:34:46Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/017837_FI.pdf | b2a1ede3ccfbe68dcb1eec2de007913a49fffc2471c06b9e768eec63100fce6b | 200 |
| 2026-11-30T22:34:46Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/017837_RCP.pdf | 48012038fd1637e4a77ea7751949e27aa8a13bef2878b82f0ce46bfd2f9f1fba | 200 |
| 2026-11-30T22:34:47Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/020708_FI.pdf | 05e041477c25aac301457db7693426a9e5f46066315b42cbe304a4ab96ea050b | 200 |
| 2026-11-30T22:34:48Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/020708_RCP.pdf | 2dc0ed57e07eab5352d8ec01850c12b2e1a32c8e1f619438f5ef1d77b893c849 | 200 |
| 2026-11-30T22:34:48Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/022033_FI.pdf | 7dd173bc9dfca24ae33043ca0e72eb9a53b55e1a2c6f22862fe6467f353b5a2f | 200 |
| 2026-11-30T22:34:49Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/022033_RCP.pdf | 7dcb634df9a742a829c08c3f216443381b4930ae9c40c57618e581d0264c6fdb | 200 |
| 2026-11-30T22:34:50Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/022547_FI.pdf | 2a791a29a90eafb1ba7e9cec2e092f8c966076a31260bd4c54dca02e6257e531 | 200 |
| 2026-11-30T22:34:50Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/022547_RCP.pdf | 96a8d6718f50c4f6406e9f7b756552c5ccac424fcefb6c191c3e9cfd6d854e7e | 200 |
| 2026-11-30T22:34:51Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/023382_FI.pdf | 56c9dda69d7318e61598d2c10ba506004d220f03cb09f247bc6ff36bd2fb4ed8 | 200 |
| 2026-11-30T22:34:51Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/023382_RCP.pdf | 5a06c4617fb5ef06883e9617b907e54c8abc0c6e03b0c11b536ffdcec4814eb9 | 200 |
| 2026-11-30T22:34:52Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/023605_FI.pdf | 5795f12f170d9fdc35f0d0aabf9677a32525b63be93c6f57e176d4a68c1770e2 | 200 |
| 2026-11-30T22:34:53Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/023605_RCP.pdf | 7474bacc10649b1ff10d4b0e61c2d4670f1f998fd41f5222250a4cebff5d3d49 | 200 |
| 2026-11-30T22:34:54Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/023616_FI.pdf | 17e79f76d045f13a673218ae8cc1edc2d81a2611b07f8b2937a7f9da4c4e0259 | 200 |
| 2026-11-30T22:34:55Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/023616_RCP.pdf | fba0b3c06a87d313995fbcba3e307fabaf9ea3e8e27668124865a3fe943e1b00 | 200 |
| 2026-11-30T22:34:56Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/023892_FI.pdf | 0333f4552e830165e72ceca11a900645331bfbc951ee6767668533ee2f788b44 | 200 |
| 2026-11-30T22:34:57Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/023892_RCP.pdf | 6c30d4a8c7e9054147376ceaa305069601df3c66416b8424e39e13428330216d | 200 |
| 2026-11-30T22:34:58Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024032_FI.pdf | 164efd6903ca0579c4167b59de4c267c651a713835078a7f9d90502b844db6a0 | 200 |
| 2026-11-30T22:34:59Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024032_RCP.pdf | f355d1efcacb2c3f9cfcd7acc234abf6686d5f492dea1a7d1903237e24613602 | 200 |
| 2026-11-30T22:34:59Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024150_FI.pdf | f208537ad361ebfd6c1f17a45b14b16fafcd7e2e792e5d86c6c4f85be470a1ae | 200 |
| 2026-11-30T22:35:00Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024150_RCP.pdf | 9cde192e9a7df9102f0eaf690bd1791dc47875940c0a4e18fd5197da8dbba064 | 200 |
| 2026-11-30T22:35:01Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024309_FI.pdf | 9b1f6ed92741e0bf38e47e8962860a57e318f199aa4e075f918816445edca8a9 | 200 |
| 2026-11-30T22:35:02Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024309_RCP.pdf | 679deb9d00cd66dd7b13fbf493f25b85a69b4ba4bfb44be0c609385af86ca2cb | 200 |
| 2026-11-30T22:35:02Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024444_FI.pdf | 93bfee264e4cbaf2c8f9537ac46c5a742aaf074d9cebb4441960efb732feded2 | 200 |
| 2026-11-30T22:35:03Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024444_RCP.pdf | d49112e15af9aaca33a1c9c2573f3ccb97e025d2f0bb6387bbf883821760a04c | 200 |
| 2026-11-30T22:35:04Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024453_FI.pdf | 5626fc25d3ca8b385569e07ebeac4b10e93ae2e47e6cc45cad6f3dcc3de1c6cd | 200 |
| 2026-11-30T22:35:05Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024453_RCP.pdf | bdc79d76241087c6a9df190f68eefe4444b67e4ca4117e24b978d90935feb356 | 200 |
| 2026-11-30T22:35:06Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024666_FI.pdf | f530e5998d50d431f5aa2f3b100c6cd5d49677924376f74b874ee43fb49c0146 | 200 |
| 2026-11-30T22:35:06Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024666_RCP.pdf | 1c07941cdb9d96278d73a37a6657071ea890420f808ebb90718f66542030928c | 200 |
| 2026-11-30T22:35:07Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024667_FI.pdf | d197906a2dbc2a168ca64bc832ba1b5e99c1bf50df0cc2d9946038696f000c5f | 200 |
| 2026-11-30T22:35:07Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024667_RCP.pdf | 783d0b5f8475eed5e7bfc4df4377639fff03f0f77d438edf235c6e8a6968f2ce | 200 |
| 2026-11-30T22:35:08Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024722_FI.pdf | c19cd7c038ad19f8d50bc1d73033030efa221a51f8aec499cb296d477464f137 | 200 |
| 2026-11-30T22:35:08Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024722_RCP.pdf | 5414590940022f9875aa108b9100afdfb093c8f26cac72cb0288df5445a6f5b2 | 200 |
| 2026-11-30T22:35:09Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024953_FI.pdf | 0962e1afaba609171be682b3e215e584dca9c951f1e081a07bd6467582459008 | 200 |
| 2026-11-30T22:35:10Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/024953_RCP.pdf | f7c17b00f38414ac839f305806d1957b0768d1d437af0b1a4ca8ccd024aa0ee6 | 200 |
| 2026-11-30T22:35:11Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/025035_FI.pdf | 732559932054f3fa57458e7f23a993d52b012d8d173049f369c1e849749e621a | 200 |
| 2026-11-30T22:35:13Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/025035_RCP.pdf | 6d6f98223b8e7263a93e66d815913684d5c0813a3715c842a1e0f9849306b072 | 200 |
| 2026-11-30T22:35:13Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/025212_FI.pdf | 532dee2aedf6bfa0a3842880b90cc8839a3831f95b35ca1334dd93139578b34c | 200 |
| 2026-11-30T22:35:14Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/025212_RCP.pdf | 6d5189bd1747215c10e0f9c979924afa0bb777c00dc0ae3f99ef6c98d64d6d56 | 200 |
| 2026-11-30T22:35:15Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/025602_FI.pdf | c26093bcbf5cdf0a142d1ff1a5e7d13caee9efd747359b390cb65f50db16041b | 200 |
| 2026-11-30T22:35:16Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/025602_RCP.pdf | 5b1a0390cd7514b774ce14fb8e76e9e628f7746da2d2d4b3e2512bf851b03a81 | 200 |
| 2026-11-30T22:35:17Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/025686_FI.pdf | 75dc9bbe8b47b939cd29fc987392a91573f9b19b6f6a7e1605d307acf2494926 | 200 |
| 2026-11-30T22:35:18Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/025686_RCP.pdf | a65f685a9d71278b7f6b402038ca9b5bc461c652d3500a1044a8a55a247c32f8 | 200 |
| 2026-11-30T22:35:19Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/026542_FI.pdf | fca20e78886dbfaf1bef6757ca49e62033f785e3aaaeb0391c579f6943ac05ba | 200 |
| 2026-11-30T22:35:19Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/026542_RCP.pdf | af6b9f8763ac978983546bca4df93b5c3c2f9f7d03b3a81c57630125b0226677 | 200 |
| 2026-11-30T22:35:20Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/026752_FI.pdf | 8d95bfcf1a8b7e68c622a00dca75afe400e2d24c712651191f350ee8ea7999e5 | 200 |
| 2026-11-30T22:35:21Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/026752_RCP.pdf | 222ab69d7b2ec908c4aa2bb2e55bddaa61f2aedc4e128c81d05b262876ee0d99 | 200 |
| 2026-11-30T22:35:22Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/027062_FI.pdf | 955155ec2262666f16c128ef4feb40c0841496067d749a04387c93c94397922e | 200 |
| 2026-11-30T22:35:22Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/027062_RCP.pdf | 1ff7566ae58ee9b46da68d96d56587c3d2eed87286a97fb99edb773a8f2854db | 200 |
| 2026-11-30T22:35:23Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/027248_FI.pdf | 2806290fef38cda84448591d5fa39356469c83e785f43a4aa8a57851e8744200 | 200 |
| 2026-11-30T22:35:24Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/027248_RCP.pdf | f451f146bffa39d817787f306e6f0ba9ace0ea58f8106de46e6996e53b5cbbd2 | 200 |
| 2026-11-30T22:35:25Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/027665_FI.pdf | 532130766ab5c1bd8eec4e7d91d1ac696190a667a3d912ae455eaa9b65037b4b | 200 |
| 2026-11-30T22:35:26Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/027665_RCP.pdf | a6fcb472d7a5625283ab0c7020eb7e5adc8621864d48ea380c7fc8cb75053868 | 200 |
| 2026-11-30T22:35:27Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/027754_FI.pdf | 27165eeef46ad071b3394360cbc8c289f1cd68bf812ed1c7801210f52b842992 | 200 |
| 2026-11-30T22:35:27Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/027754_RCP.pdf | e06274e81a321c10a21179e9ed47429c916e2ebc3ea17177b928b433ff09b3f6 | 200 |
| 2026-11-30T22:35:28Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/028404_FI.pdf | 94b09478d258ca0b9dcf5c5311e2888fba6b9279cb60cd127348bf67f0469e4d | 200 |
| 2026-11-30T22:35:28Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/028404_RCP.pdf | 1be16bca70b6e981ae18ab0d0ece934aa86affe6bfc91133354cf06cbfedbe6f | 200 |
| 2026-11-30T22:35:29Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/028702_FI.pdf | 63dd456f1c254692b9bd0520a1ce91ef9ea47e3c282df1af0ea5c30efc20574d | 200 |
| 2026-11-30T22:35:30Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/028702_RCP.pdf | 44e6e47eeae11704997d59106f776c46525180cff995e1a0de432375a180b977 | 200 |
| 2026-11-30T22:35:30Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/028896_FI.pdf | a5114144b969cf574689294f8d302d5d6bbf10023796335a51e5f1e0a9779f55 | 200 |
| 2026-11-30T22:35:31Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/028896_RCP.pdf | a85905274c650832a4b8a3b5b4420ed92433e79887e1b634013f1e486d933713 | 200 |
| 2026-11-30T22:35:32Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/028900_FI.pdf | 0f15f9b059c0f7f8b298aea1c5f8dbdc4ac7571119dc7bdb7a32f97f226bb8eb | 200 |
| 2026-11-30T22:35:32Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/028900_RCP.pdf | 437a61c27933fa0ff99e10c34066bdb988363b0cdbd833e45003032d84817edc | 200 |
| 2026-11-30T22:35:33Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/028949_FI.pdf | 14d6635b738322546f2dac49307e9568c69e6e8807b8b86b2bf923e083719da2 | 200 |
| 2026-11-30T22:35:34Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/028949_RCP.pdf | 92476dce01de3abd6f3911c4f52c8e5548c1936dc91e4694efb23ff7c28283cf | 200 |
| 2026-11-30T22:35:35Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/029036_FI.pdf | e6c52bc2af3207863b56ee67a384f30b061547bc45ec13e7d91f586972e9d972 | 200 |
| 2026-11-30T22:35:36Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/029036_RCP.pdf | fb79584c37f3367a15098a1e8f35c66e5d1a00ed7dcbd6f94b586f5f77075ebe | 200 |
| 2026-11-30T22:35:37Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/032647_FI.pdf | 76e155cc60c5e74e4b6a963c4eef175f2557a06f7a1e50d7e198a690c9de4876 | 200 |
| 2026-11-30T22:35:38Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/032647_RCP.pdf | 1461f833197e0d7cb8192e0e8cfcba6bfec22ef55386adf1d479463a3292c722 | 200 |
| 2026-11-30T22:35:38Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/032790_FI.pdf | 4dca9eb7265eb070a7798879a25f79947ff4193e9a687a0fa1e7a5e9f6a29753 | 200 |
| 2026-11-30T22:35:39Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/032790_RCP.pdf | 0a79f4c1b288103c3dec7d2245ae5e145c6e207f6778ab8d1b3577d5575ef972 | 200 |
| 2026-11-30T22:35:40Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/033295_FI.pdf | 09922d33cb978aa5613b8aadbc417aa30c9a958d3d13fd9ab8c94a957c69bd14 | 200 |
| 2026-11-30T22:35:41Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/033295_RCP.pdf | 3cc0e57bffe07449a36b4c2ac401f61363e037d782cb7610b89d7256a2b165d9 | 200 |
| 2026-11-30T22:35:42Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/033765_FI.pdf | a4a753f29f1fdb50a80ed51e8908be5e72ff21521f397b1ed0a9da778d739a13 | 200 |
| 2026-11-30T22:35:43Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/033765_RCP.pdf | 633e21c9af83b4b8cf7c67c4c1b7a92c86d0117f5ce826080f9d7722587689ab | 200 |
| 2026-11-30T22:35:43Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/033867_FI.pdf | b302d788d942d573c6ff08a7a81fc48ec7184269e3824fe45768307dd7c9c2db | 200 |
| 2026-11-30T22:35:44Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/033867_RCP.pdf | 8a74896d2e3b8bbe42556885f9e2cadcb91211d840082fbf06f474baf369ab75 | 200 |
| 2026-11-30T22:35:45Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/034004_FI.pdf | aab9b9342214178f4f44235b03320d052dcca307c0d61ea1a06d5b9c29f71a6f | 200 |
| 2026-11-30T22:35:45Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/034004_RCP.pdf | ee76c621a20c3fece00daa9152797268b587a2179e3130d8e7b8b2a37d1d1483 | 200 |
| 2026-11-30T22:35:46Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/034055_FI.pdf | 003e294632cac7e1f24f2d85794e29f40d2d9b5ba419866eb2ddec18f2cdf15b | 200 |
| 2026-11-30T22:35:47Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/034055_RCP.pdf | 85e070808c89f95157e3027a54e103dd2005b91280528348993238e0b771504d | 200 |
| 2026-11-30T22:35:48Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/034129_FI.pdf | b09973aec933428a36650b2425a010eb920133bece58d9a58fbe9338497f3a93 | 200 |
| 2026-11-30T22:35:49Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/034129_RCP.pdf | 6162be89e875b9ae0e6652c557f8771a40b87aa1a6fbac0b210430db27bc8061 | 200 |
| 2026-11-30T22:35:49Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/034261_FI.pdf | b322cb3578cf706e91b1a588d62f097a93d87220298d64e4f2903375106f2a7c | 200 |
| 2026-11-30T22:35:50Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/034261_RCP.pdf | 9b94eeb82f36db73eeb4211c50a9bb5b1db41fe33384200c2b955bf9e9f36a4d | 200 |
| 2026-11-30T22:35:51Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/034632_FI.pdf | 4b83fb924adef561ae1e7de737590c96b7f4de8b483e31e520eaa5a37b4edd34 | 200 |
| 2026-11-30T22:35:52Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/034632_RCP.pdf | dd48e4f47df0bd915a100a0956dae32de4161041000f3337188afac33abb41e2 | 200 |
| 2026-11-30T22:35:52Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/034842_FI.pdf | f2c328b0bac3c0c67e73adf82dcbd3775753781770e256c967046896119ad971 | 200 |
| 2026-11-30T22:35:54Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/034842_RCP.pdf | 1f261a46259474daec23426909f5182234c6965080d4f6d213fc8459e41c73b9 | 200 |
| 2026-11-30T22:35:54Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/035003_FI.pdf | 93d2767c4c51bc41c82d226354cf5b1ba65e5419dd65fba09358c09af9f5dedc | 200 |
| 2026-11-30T22:35:55Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/035003_RCP.pdf | 403ab36e85632afc999f84a842cb1ff2c73a3e510ddb156fe2eda920041ba7d3 | 200 |
| 2026-11-30T22:35:56Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/035008_FI.pdf | 6d840392167c2859a7bb30ef74533fe277c34fa5f9f39378a665717fc931faeb | 200 |
| 2026-11-30T22:35:57Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/035008_RCP.pdf | 85d01e50f21b3ecba758eac152646cadcaeaa1e916e1f978156663cc280fcae1 | 200 |
| 2026-11-30T22:35:57Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/035054_FI.pdf | e0322ae26d68dad17aef95c432fbb6bf25512942035521d00cc1d42d9e15cc29 | 200 |
| 2026-11-30T22:35:58Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/035054_RCP.pdf | ca293281915eb19c8ae9ad4e7720c8c7ee61508c7c5a23cc61cbde68c604eba1 | 200 |
| 2026-11-30T22:35:59Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/035517_FI.pdf | 72013d5b2946f0d9a6e5d97090d9ff640e006e6a5acaaba94b0c87605f5fde6c | 200 |
| 2026-11-30T22:36:00Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/035517_RCP.pdf | 8b843a53c93ad4e973717dfdc4c8b15f9e49af233aac1fb4bd4e675fa76a4547 | 200 |
| 2026-11-30T22:36:01Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/035733_FI.pdf | 3fa79dc983341f3e777346dcbe4f66b0eb7195e09bc3f3f3700af61e22791fe0 | 200 |
| 2026-11-30T22:36:02Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/035733_RCP.pdf | 8b7158e5673a6bd87e352c96c9ae03ca50a2b6038a5d04dd7debb7e3e174f70a | 200 |
| 2026-11-30T22:36:02Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/035851_FI.pdf | 19055cb3a2d8fd01f64f11433cd043675390d7a92d3c56953e4fbf51790cbe45 | 200 |
| 2026-11-30T22:36:03Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/035851_RCP.pdf | a0f2f9239594dadfcf2bd51a98d77091cd10c1b599ea59f90fbc6255d59810f3 | 200 |
| 2026-11-30T22:36:04Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036012_FI.pdf | c1982d6e0b84be3b9992687cbb00bec720e6ff0a96b12505688e88e4731f7b54 | 200 |
| 2026-11-30T22:36:04Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036012_RCP.pdf | 04011a5a3ce939de076972b4c1b554e455ba0a89f1d8d58ad230c10049420c18 | 200 |
| 2026-11-30T22:36:05Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036107_FI.pdf | e994a6d266ab92d189b11b8d0e0d13d06b263c20e6974223d0d114799b23f86c | 200 |
| 2026-11-30T22:36:06Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036107_RCP.pdf | d7e6d29f0c08053ce78b49ddf42132afce43c5c2d045fa210824f9e3d08e85ff | 200 |
| 2026-11-30T22:36:07Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036149_FI.pdf | eb709fb97e4bddb59f64b0b4b3a5978749d64e75a192d3f46115541c6bed951c | 200 |
| 2026-11-30T22:36:08Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036149_RCP.pdf | 0c66e9eb684fe82cb84aa5f4a9e7667dbb12b2f757edde4053bfeddf7c031e65 | 200 |
| 2026-11-30T22:36:08Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036161_FI.pdf | 0737097751eabc9eaed8b1d89a5b13f1ce5510a0b97f480633a74391d77e7836 | 200 |
| 2026-11-30T22:36:09Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036161_RCP.pdf | 0a59812e1af6cb13ee80a428932f3cd6d967e4d48841b32d2bc5493a93990132 | 200 |
| 2026-11-30T22:36:10Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036336_FI.pdf | cd80ba561184d3f27e1a99df080425f16ffd14efd0224d3f9f0192b875718b90 | 200 |
| 2026-11-30T22:36:11Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036336_RCP.pdf | 5a3f733fc5a84d29e93a32a74047581e0e4eb70d675ec63b934eb9510ad32316 | 200 |
| 2026-11-30T22:36:12Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036387_FI.pdf | 62bfabc3d0062111b68e9d87d59e272f0b9485fcddd353dc8bc36f0cdac60dfe | 200 |
| 2026-11-30T22:36:13Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036387_RCP.pdf | 89d21cf72c3b28867b037508a51b5bd89925c922871d6e013659fda4856472e3 | 200 |
| 2026-11-30T22:36:14Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036437_FI.pdf | 00b55b34cb57db52ae22784b473077dcaad0eb7a26ddb9352ddc5e2822e1899d | 200 |
| 2026-11-30T22:36:14Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036437_RCP.pdf | de3ed68813531bae89184e8f5224f171e1403d259ac01fbaaf40c551d9260ea9 | 200 |
| 2026-11-30T22:36:15Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036490_FI.pdf | e30ce6189f926316aae400991aeb2c5606eba13363f276ee515922fd17cb86c9 | 200 |
| 2026-11-30T22:36:16Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036490_RCP.pdf | efac5a76267d48d986c8541dafd9628e2728970f82de468c04d9b01cb0978502 | 200 |
| 2026-11-30T22:36:16Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036570_FI.pdf | a0ffa5c3a794ef64834e86ac2d2963e8a298329476898921b83856c7db273c93 | 200 |
| 2026-11-30T22:36:17Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036570_RCP.pdf | b9ecd6fcfb934d7d7a357ddcb8a7432bdc4ed50df5653e7591bd0d861f8aa587 | 200 |
| 2026-11-30T22:36:18Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036571_FI.pdf | a1440b2bac27ef054ab1fbf71ee712b5b3101af5b405db07e6ca49168dbe732c | 200 |
| 2026-11-30T22:36:19Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036571_RCP.pdf | eae1aa4d2e7e5df3fb87b3f3390e8e61ae58705b8dfe94d440f50d7f265776d0 | 200 |
| 2026-11-30T22:36:20Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036582_FI.pdf | a490381a6eb92e92f6a127d559a4abfacd4336e7329d4ee8ef309f9328f8b81e | 200 |
| 2026-11-30T22:36:21Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036582_RCP.pdf | 19c38bbd40ee843a2eef6412fa19207e0e7d22f4021ccdae844c0f0f99bc3ec7 | 200 |
| 2026-11-30T22:36:22Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036742_FI.pdf | ab5f32a50460333437eaad0acac5bc119fab4eec546e5a15ef1dc66bd9771d32 | 200 |
| 2026-11-30T22:36:22Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036742_RCP.pdf | b067c3ad39fa0b22ff29c2631860d23c608680df359ce67f501de70745a9bd50 | 200 |
| 2026-11-30T22:36:23Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036806_FI.pdf | 6bdb07ad744cc5ed45c9e518b54fb3655c50d6cc31b31f0879aa682e19e38343 | 200 |
| 2026-11-30T22:36:24Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036806_RCP.pdf | 513fef9d2d6afdd1c6512c7520a09c5677de9d51d25e2fab529fa6d49024165b | 200 |
| 2026-11-30T22:36:25Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036861_FI.pdf | 78174d4f0945a3eba40012897818df7adedb1eb55cac13d9b843447ad8f3042d | 200 |
| 2026-11-30T22:36:26Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036861_RCP.pdf | 79680eb5e0e0db23b69684943e629dfd69c8fd3e3f42c3750d84d844ae2d6dbc | 200 |
| 2026-11-30T22:36:26Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036953_FI.pdf | 5ef6a8964f21ef0f98aecef7c64e281700a7359538852f786edbc56cf0cf2113 | 200 |
| 2026-11-30T22:36:27Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/036953_RCP.pdf | 13c8267fbea95dcee39517aa36706e1ddcef5189b3f9d2ce8087ef54ec4a8ae9 | 200 |
| 2026-11-30T22:36:28Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037022_FI.pdf | 0065682ae49e85df7d2d004a504138d43a06f4bd7ad0ea61eb3253f4f8b952e6 | 200 |
| 2026-11-30T22:36:28Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037022_RCP.pdf | f007ccd4eeab85b5e51e4b23ce5fbe2343ec8b0180e2a35b903c68cc9a6a852d | 200 |
| 2026-11-30T22:36:30Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037244_FI.pdf | ef1b10e02c428886faa1adb5100505bf94334a88b73b7770a9206f7bfb6c2434 | 200 |
| 2026-11-30T22:36:31Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037244_RCP.pdf | 635ab2834412433e85cb18b0b9d272f9472ed91253b585164934b7c8a74723c5 | 200 |
| 2026-11-30T22:36:31Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037483_FI.pdf | 63840898c415b0dec30e2103ac7a6b57d216034d77b524cea7e92a1e61e0f165 | 200 |
| 2026-11-30T22:36:32Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037483_RCP.pdf | 30a6aa946966f3a9ede08fe461929b2bfa2600d06a7abc885b2932e7b28c22a7 | 200 |
| 2026-11-30T22:36:33Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037618_FI.pdf | 7edb0ebb2c75d8f1439cf50c67e6953371e1cbceb01013f2b69c4e1ada820bc5 | 200 |
| 2026-11-30T22:36:34Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037618_RCP.pdf | 6236f5c26e4eb433af30962d2562c8443b3796654a530fc401517642925f392f | 200 |
| 2026-11-30T22:36:35Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037634_FI.pdf | a26d7b8d1b65cf426635033b178c99f365bf155612c2dd6e9af399c2c994359c | 200 |
| 2026-11-30T22:36:36Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037634_RCP.pdf | f3d0040d66048e64b4bb3f8d0f46bff38b9b58c4f103c703ab9b2ef99cf45563 | 200 |
| 2026-11-30T22:36:37Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037679_FI.pdf | 32e80a1ea0d2e830ad3755f9b113cc4143b422c00c9b25d0ca1ddf9b9dd2e98b | 200 |
| 2026-11-30T22:36:38Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037679_RCP.pdf | 4747ca72d6a33de3af0b5543c5ddf62e285fe9b55a382af5a7972e9a1d82e901 | 200 |
| 2026-11-30T22:36:39Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037681_FI.pdf | af6b61ff930ea0cbeb17458a7dae2af48229f68a567a21acfdb1c79364e8a091 | 200 |
| 2026-11-30T22:36:40Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037681_RCP.pdf | 904ac929d117e03fb7843b342e2251d64c5cb36c381013fe27b810f590350764 | 200 |
| 2026-11-30T22:36:41Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037754_FI.pdf | f1c7c7411e1f280f386d40334013883817273297a987510046a4e28008d0de62 | 200 |
| 2026-11-30T22:36:42Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037754_RCP.pdf | d1f2c66d06e757b9c4f6f53dcf12fdc3f3b36d64863f2d4dc2c83d3376cb3345 | 200 |
| 2026-11-30T22:36:42Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037869_FI.pdf | 94bd431f23d14367665a9ea4167bd2fc040ac6e9abf328532ac088115c22abcc | 200 |
| 2026-11-30T22:36:43Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037869_RCP.pdf | a492e8293be30da41e39bb5eb2e6baf55bce401d04bb7cf4bc6f97e5f27e966d | 200 |
| 2026-11-30T22:36:44Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037927_FI.pdf | a8cf924ef27b830cfabe11c22131afe88d0b92a31cd2ff8564e0d6a69734f3c6 | 200 |
| 2026-11-30T22:36:44Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037927_RCP.pdf | 42a700226bea0764569af6025cdc7d07dc24b14e9ede2f5a87e2fd823dd6e87f | 200 |
| 2026-11-30T22:36:45Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037930_FI.pdf | e5320dfc926f1e0663ddd4c9588ad8011206afc6bcc86c7ab8b85d7d94133d16 | 200 |
| 2026-11-30T22:36:45Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037930_RCP.pdf | f4a63c2a0f1bb2bfb1e4add4ca72c93179451956061e5ef54b78b07709e0b6ad | 200 |
| 2026-11-30T22:36:47Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037993_FI.pdf | 12b00f6b043848f97d1373c91048c83cb264229e046b0d1eee2a2d9a99dfa0fc | 200 |
| 2026-11-30T22:36:47Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037993_RCP.pdf | afc076e741284cfef753de467fe8b3522870596a7d4ed909d7dbcf55d39f5694 | 200 |
| 2026-11-30T22:36:48Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037999_FI.pdf | 2612b8fa21839bacdc977cad52b17e8159eb6df1a2a32c40a1cb9ca8d3e6e751 | 200 |
| 2026-11-30T22:36:48Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/037999_RCP.pdf | 4095e72c8d43925e37fa5a5788c95389b46ee0e2e5263609bbd51c481090156a | 200 |
| 2026-11-30T22:36:49Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038056_FI.pdf | e6822c2cc3563320768f551b6ff6f52b2b64740bf3f3c6f69787dc921d22cd99 | 200 |
| 2026-11-30T22:36:49Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038056_RCP.pdf | 193867f0faa28dc49f0429eb712cf6f5221dd7ca290d608902795927fec5bd15 | 200 |
| 2026-11-30T22:36:50Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038075_FI.pdf | 71aa54a8d06f2d740d7177cc7d0f5c4aaa83a5c3db6800f898a45ea39092f7d8 | 200 |
| 2026-11-30T22:36:51Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038075_RCP.pdf | be06d04ede6f4864c19cbeec471eb9d4bd5edf9bfc492dbace8deed2f7897526 | 200 |
| 2026-11-30T22:36:51Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038132_FI.pdf | 6a088d515b6ea4b79e789ef45973eac32fda255d6607840fb856fa0166f66feb | 200 |
| 2026-11-30T22:36:52Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038132_RCP.pdf | 057dbb9b8e999f277498ae0b4a964f89d39e32f71e2209eeae78dcb3e9903845 | 200 |
| 2026-11-30T22:36:53Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038320_FI.pdf | 7edb8741f2a8c5848cfd7aa500d16fde47fb0292590c9ce537de372d6d8d1bea | 200 |
| 2026-11-30T22:36:54Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038320_RCP.pdf | 7a32ff6dc32984c2b8c5e680e707bdbbb87e1f24ae225f93c0aff6af3f877519 | 200 |
| 2026-11-30T22:36:55Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038446_FI.pdf | 038ac84eea0667ac20010429566b9ca9a8c8a490bfefa8321ef3685dcbf0e706 | 200 |
| 2026-11-30T22:36:56Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038446_RCP.pdf | 20fdec47c727a1676727a3a2117fc3a9b8ba0cf3ba0c28403e480bb87c0f293c | 200 |
| 2026-11-30T22:36:56Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038548_FI.pdf | c73321111e7a329c34470a8b2b77ec16de15d1c0c01e03b2a61f12fc6b6c82f2 | 200 |
| 2026-11-30T22:36:57Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038548_RCP.pdf | 253efa6f9c72af356e437ccc2d9b25a38f977b0f5af77410d959f56e910d1c57 | 200 |
| 2026-11-30T22:36:58Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038597_FI.pdf | 807b0ab2e635b8231e2458c7f81f06ea11b4dd4c0577cba901df78c41fbc2002 | 200 |
| 2026-11-30T22:36:59Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038597_RCP.pdf | 84188c52c2b222a7cfb75ef6adc3ed7c87ba8cbc494aaf9d7d1e8588c7a78531 | 200 |
| 2026-11-30T22:37:00Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038812_FI.pdf | 596e52432cc5f332a339f939f9ece14105e96d53c66e8db6d57501fa4ff36372 | 200 |
| 2026-11-30T22:37:01Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038812_RCP.pdf | 3e8c0597ba780860c4a64afcba14cfcb3e947dbc9452568a0d474ad11eccef5d | 200 |
| 2026-11-30T22:37:02Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038927_FI.pdf | 53c586f6127ef33a9e6b8cb019427abfee2703a494507287f2ee21cc1df08128 | 200 |
| 2026-11-30T22:37:03Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/038927_RCP.pdf | f0b683326e4003ae774751a765a84cfb5f611d5d127a66f5e6b2a7b32cc82d67 | 200 |
| 2026-11-30T22:37:03Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/039200_FI.pdf | eb4beeb6655648edfa856fb401a5a2c4dca98965f1b1f349721de5c213342e7b | 200 |
| 2026-11-30T22:37:04Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/039200_RCP.pdf | 82b27297f265624afb13a37513c342c65df5bc1091b219500fa6a060599f3f09 | 200 |
| 2026-11-30T22:37:04Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/039240_FI.pdf | d6ce3c8d3a9dbbc90f1c00089f30972bccc8f6cf70b1f1e95d8cb545d76ecdb5 | 200 |
| 2026-11-30T22:37:05Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/039240_RCP.pdf | 8300b94f39fe0697397647f7ec8e985655565faf2351176b7e2c89bafd34727a | 200 |
| 2026-11-30T22:37:06Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/039513_FI.pdf | ddd7c1330dbd11985bc13eb76e13d5356cdfe97ac0b20ac2eb71f198c3693c2a | 200 |
| 2026-11-30T22:37:07Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/039513_RCP.pdf | 93ee5d352604f5095152de638cd0333520e0062a6adb28e88ecad8e3110c03db | 200 |
| 2026-11-30T22:37:08Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/039514_FI.pdf | 982bf74b34533b853535dd0645ce7608225da25bc12e931a08a2ca505146fe41 | 200 |
| 2026-11-30T22:37:09Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/039514_RCP.pdf | cc22ecba493f8a5bcc9998393ae47778e0eed63d4e80666ea0ca44a844d34cc5 | 200 |
| 2026-11-30T22:37:09Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/039516_FI.pdf | 95d587dc64c5f1ed98877ad888642d0d3e963b5db73d30b7be60cc28e35a6c75 | 200 |
| 2026-11-30T22:37:10Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/039516_RCP.pdf | c370d56c3289512a41b502c82b557f5bfcb086c7741e4fed1ad8dc4f7beeefd9 | 200 |
| 2026-11-30T22:37:10Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/039596_FI.pdf | f0d7608c34494ca70f5b3b36fa4de5eeb9e8d6299db4bc97df0e7a408e9181c4 | 200 |
| 2026-11-30T22:37:11Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/039596_RCP.pdf | 674aee3f47c662fa8e30026e3dd495021417e487036a9bcf69d2c96d3943dcb7 | 200 |
| 2026-11-30T22:37:12Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040007_FI.pdf | 50e5a0be531e76834ff1f4f55ae8c59f39e776fcfdb36f2da9a19374f1312221 | 200 |
| 2026-11-30T22:37:13Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040007_RCP.pdf | dbc55952437da0c806bf52aa770cbb91696aece66aba26cedb4383049526a955 | 200 |
| 2026-11-30T22:37:14Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040138_FI.pdf | 1295953245f71be9f161e65b6680737c497211d28029cca4d40de5c29cc66b3c | 200 |
| 2026-11-30T22:37:15Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040138_RCP.pdf | d258af85dde00d2c264fd83eb99a65a64ee2305885390a68880f530204ff4e5a | 200 |
| 2026-11-30T22:37:15Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040144_FI.pdf | 5f61389497c405a016bb4d3b737748935cfc68e7663212069a31d79086e0d3d9 | 200 |
| 2026-11-30T22:37:16Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040144_RCP.pdf | bc4792108badc1546769ef58e01bcd42524ed870b8773e1debe3474714d0c478 | 200 |
| 2026-11-30T22:37:17Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040193_FI.pdf | 2b4a3d0bf02e8fbf23105be56742705ff8e1801dc05af358232b0ed6dfa19f26 | 200 |
| 2026-11-30T22:37:18Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040193_RCP.pdf | 352de8ba8f3519ea22ada55d003b00309dbee80889f735d2d81050fe0bb1f94a | 200 |
| 2026-11-30T22:37:19Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040466_FI.pdf | 7d081ecad91b45dce0c07689a5d6ed6ceeb6764ca366d1e8ef00188568f1b68e | 200 |
| 2026-11-30T22:37:19Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040466_RCP.pdf | e0388a614873bdf7239e2eb5b5aa3b25f3a7504aa634f588687add7a202bc6f0 | 200 |
| 2026-11-30T22:37:20Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040533_FI.pdf | 42dc6b5071a28a5e748ec6f01a56689050e247aa035f5a3259b0577560dd6cad | 200 |
| 2026-11-30T22:37:21Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040533_RCP.pdf | edd105f54f22ae4867179e2286f890796f2a39e0744a40e9ae48c23f0e369acc | 200 |
| 2026-11-30T22:37:22Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040534_FI.pdf | 526421d4ddfd92536ef7eedeb82eb8335e7cd9d236287fe56c909cc0be0a79ef | 200 |
| 2026-11-30T22:37:23Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040534_RCP.pdf | da9bea863fa393252f57140f9f3c31c97546bcf5558f95a998935eceade64cfe | 200 |
| 2026-11-30T22:37:24Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040540_FI.pdf | 84940775ca27f20630d6854eec753da84018c1905a11a34bc7d649406894c8ea | 200 |
| 2026-11-30T22:37:25Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040540_RCP.pdf | ddafecf205b6950dae8abdceb55d95c26a6942cb92cbf6919a716ad103fabc0b | 200 |
| 2026-11-30T22:37:25Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040546_FI.pdf | 9d936401e7473ba3f2aa2ee1b012cdcffc9176ebce680cf23299e55e45aea9d5 | 200 |
| 2026-11-30T22:37:27Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040546_RCP.pdf | 705bd95ed74fe2df25a92bfcc2841818862cca83aceebf599338a0514f0d1cbd | 200 |
| 2026-11-30T22:37:27Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040593_FI.pdf | ed7a8ee49971f4797ff208bfaf05ddaf3ae883eacf3c90aa1d22c28610858945 | 200 |
| 2026-11-30T22:37:28Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040593_RCP.pdf | 3e381336500c706f67f92c9ab28620e43840b675f864053f49f5c0ef97deae1f | 200 |
| 2026-11-30T22:37:29Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040646_FI.pdf | c41de172aefa285cd0cd9a0dc0c6accfc5e01d8928ceb43237def92c4ac4c460 | 200 |
| 2026-11-30T22:37:30Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040646_RCP.pdf | 2851602c0f9a2a6d59066819a7fe075fa942a85c0e2f4a80b2b7e9b89259df7a | 200 |
| 2026-11-30T22:37:31Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040673_FI.pdf | a8f90dcc5216edce241707804121ca03d0e52ed7177b3bfb759c5f3e7c702544 | 200 |
| 2026-11-30T22:37:31Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040673_RCP.pdf | 428e2a87eea57267593f9e8749d5fac7d6cb05b2017102d793b7fd378f895660 | 200 |
| 2026-11-30T22:37:32Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040773_FI.pdf | 51db036a5001cdf4876f52adce9e3dc3d4974972be4cabc75966cfdd38a65169 | 200 |
| 2026-11-30T22:37:32Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/040773_RCP.pdf | 9944143750ffc2e4f8575a866864b710140d48a9cc4248d397eede4759ef7071 | 200 |
| 2026-11-30T22:37:33Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/041122_FI.pdf | 039a86f161888c4f9992dd361fa6bf6140b71a42278819b6fab56098d0404ea7 | 200 |
| 2026-11-30T22:37:34Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/041122_RCP.pdf | 3968ce93cbb83ed314e10b290a19786c69e35a1725fbd6a246bc9e6de6567a8d | 200 |
| 2026-11-30T22:37:34Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/041183_FI.pdf | 79cc54132426f2dd1f5c4ed7d652e17aee5168be161e60dc8d0c33ad72126710 | 200 |
| 2026-11-30T22:37:35Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/041183_RCP.pdf | 5818633559c46768c9c1c0fbc97d3e0676bdb452bb879901f6f1a44e8ec898ee | 200 |
| 2026-11-30T22:37:36Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/041220_FI.pdf | 457703a9c8cd554b358482ed7f0bf8109940ac04f3e56915cbdcf73233227de9 | 200 |
| 2026-11-30T22:37:36Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/041220_RCP.pdf | ba5f5bf5f79efa71083842d3a2471c825abd2d0d36b7a7fe567c42ebe9b27cf6 | 200 |
| 2026-11-30T22:37:37Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/041409_FI.pdf | 36d7da06baaaf3f69551657d5151bdd0cc6b2f9ac8474a55964fb0e9d4f7c733 | 200 |
| 2026-11-30T22:37:38Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/041409_RCP.pdf | bd0c0858071e734160d4fd0b74fc9af95510a9ebd14da56f0ea845a679be416c | 200 |
| 2026-11-30T22:37:39Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/041650_FI.pdf | 59a6ef145757f58dd2da0a9a1010966304949231c4d3a695ed085ff1b0d3c39a | 200 |
| 2026-11-30T22:37:39Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/041650_RCP.pdf | 42b3c3168699e8a80998019a59da1f44413f371de73c36ba4f6ec03e6619a99e | 200 |
| 2026-11-30T22:37:40Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/041704_FI.pdf | 45c7bd41cb6af7297bd11fad578e64af3b8acbb80fb1b4cd2267d48519c97964 | 200 |
| 2026-11-30T22:37:41Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/041704_RCP.pdf | 4614ce8770eb2186904dd62cf7817f2b304ff07f853cdc98d7c294a437b94d91 | 200 |
| 2026-11-30T22:37:42Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/041850_FI.pdf | b7b0e74cf2c49007ac6d135edd3ece5292030d62a68177d7d334abe5d91270a0 | 200 |
| 2026-11-30T22:37:43Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/041850_RCP.pdf | f592337584174d00f1dc54414f67ebbf4bfec84f9f3b9ace74f6b57204db7522 | 200 |
| 2026-11-30T22:37:43Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/042006_FI.pdf | ac5e56bbb6be0b1c5ef995e14179930d567650b6b9d6c4cbbadca7d6dedb78f4 | 200 |
| 2026-11-30T22:37:44Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/042006_RCP.pdf | ebcff8cd9662331329ac2bc865ba6bc597bbd4e269cb5741b85e064447b6809d | 200 |
| 2026-11-30T22:37:45Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/042016_FI.pdf | 2f527cd244ac4266bd8b4542b5d4bd136919674845e886d822b11221ad2ce05c | 200 |
| 2026-11-30T22:37:46Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/042016_RCP.pdf | 3e8347d3498230963411ebb793447df97eb069adb64f5e118797a766d05a0466 | 200 |
| 2026-11-30T22:37:47Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/042196_FI.pdf | 0dca7ee11721c04d8585eda1a162997ea49537ad64ec019a8b5013991949b9e7 | 200 |
| 2026-11-30T22:37:47Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/042196_RCP.pdf | 016bcc6376e870d344fd2206d1c4f6c60217f55896fcdf8e93f5d5a27de336cf | 200 |
| 2026-11-30T22:37:48Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/042273_FI.pdf | b3f5038f58ccd8b748e7f8631b0b11b02f8e2f3e118d2a16fbe8e905e25d1337 | 200 |
| 2026-11-30T22:37:49Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/042273_RCP.pdf | 0945df60451b5ce04643076ead62873e655a5aa7cf3f3a9e651f88d101a54a22 | 200 |
| 2026-11-30T22:37:50Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/042419_FI.pdf | 29efd1b53ed9cff53dd1a32f699535d24408d768e757623454f534d079f59dca | 200 |
| 2026-11-30T22:37:51Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/042419_RCP.pdf | 183fc15908d9ef2e4380eb89ad548f75a3a70b009f5b081b2f892b3cecc01d31 | 200 |
| 2026-11-30T22:37:51Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/042505_FI.pdf | 50e18c56a82f04ec23c57e59e1f92be505caef624e11d0719c7e34b91ee103cc | 200 |
| 2026-11-30T22:37:52Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/042505_RCP.pdf | 156ef7b0aa1785e743567afbad32613c9905e0c929dda89ff12252ca1982b54d | 200 |
| 2026-11-30T22:37:53Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/042581_FI.pdf | dd64a0a74ac63e4f664e2494c4efbe94b0ce549d5d249951813b1cf968ec7e16 | 200 |
| 2026-11-30T22:37:54Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/042581_RCP.pdf | 0e4fcf9945067e6bf1e747630a558cdb1fe753d200c552a46d315e1a5283e910 | 200 |
| 2026-11-30T22:37:55Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/043185_FI.pdf | a15edef349ea0ebab4387cc0f1a2b4f3b5e8cfaf183a293e1c004be34b102e8e | 200 |
| 2026-11-30T22:37:55Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/043185_RCP.pdf | fe19bc6e89b066b948f49480f1dd1b97d7a448dab1f4e4e936957a593a97fb2a | 200 |
| 2026-11-30T22:37:56Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/043266_FI.pdf | b27377aeeb29f6614ffabbe854c474a93947800d14aeb8a5dfd1368aabe513ee | 200 |
| 2026-11-30T22:37:57Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/043266_RCP.pdf | d1a3db5f4a2f113eedf5f530db4c6a71cf133cce82b4f933c2a594bf51370a0d | 200 |
| 2026-11-30T22:37:57Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/043304_FI.pdf | 0bb8369dc8c9bee111323de5e2bfdcca5380f744c8ba30aa581128861a046c15 | 200 |
| 2026-11-30T22:37:58Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/043304_RCP.pdf | 93d268b12213f2b88b87b11fbac1d51dc76632204b05217aa2af6b6475f37557 | 200 |
| 2026-11-30T22:37:59Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/043646_FI.pdf | a3a75f6c6371b06b56d308b3735818b4ac1600dd95a701e5cd8785a4e73fead9 | 200 |
| 2026-11-30T22:38:00Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/043646_RCP.pdf | 785047d551920303b0675e79ab10bb93778bdf64095906808baced55c54b32e5 | 200 |
| 2026-11-30T22:38:01Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/043689_FI.pdf | 6755c486ee925e4350df4330a47e00aa205a9e0ab9e8dc8909ab01659935cf24 | 200 |
| 2026-11-30T22:38:02Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/043689_RCP.pdf | 9278554e2e4e083c9a26b0582ab6dc96187af5c30b331003d39528ce1622eaab | 200 |
| 2026-11-30T22:38:02Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/043737_FI.pdf | 9dbd97c8bc47420e4ca3d846a8298d1c5c2e55df828a26968b6d66fc4ac7fa75 | 200 |
| 2026-11-30T22:38:03Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/043737_RCP.pdf | fd756a86a0033431b9aad551f2587a749c81a8def6ee0409c2940792060d13eb | 200 |
| 2026-11-30T22:38:04Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/043969_FI.pdf | 5c1cd3a2106bdd6895cc7e86a9ce38f623ce11075742bd03eae1f6953da75c7a | 200 |
| 2026-11-30T22:38:05Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/043969_RCP.pdf | a93fd685ba484c6e593922bfd4daf63ac11f87e848ca606d4d3e5587d3c59ba5 | 200 |
| 2026-11-30T22:38:06Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044044_FI.pdf | 6c1e4970ab633f4330650c8a6f32046b097c4ffdac7c8206ca20ac32f5878067 | 200 |
| 2026-11-30T22:38:07Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044044_RCP.pdf | 7c00f8811467fbea3105ddb2bea696bd3641b1a2c6ce60c401b72345597bf0fc | 200 |
| 2026-11-30T22:38:08Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044062_FI.pdf | 12a2cfaedbac1ba2adf79aa4fa0a1b9ea81101b1c9a6bc3413873b41b503adad | 200 |
| 2026-11-30T22:38:09Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044062_RCP.pdf | 4b504d03be4a25be3707e22d2bd3ba1cb999e2b583507c6e74a14436c6a3eb8a | 200 |
| 2026-11-30T22:38:10Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044112_FI.pdf | b2d265f8c4cfbe0f90be1605977a7ea46f099b8cbf99db15240ccd67b73f7d3f | 200 |
| 2026-11-30T22:38:10Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044112_RCP.pdf | d943000f6411bb4984f9a27ee817d1b27e294226ccb7d0a89ad82a80919d503b | 200 |
| 2026-11-30T22:38:11Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044227_FI.pdf | 0125ae1965db6c19f04910f03af0f35ef7adcf60f83515de1b15d3a20a45152b | 200 |
| 2026-11-30T22:38:12Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044227_RCP.pdf | 5dba967ec681e89aae0045a87e719432ef8a090bbba488e9f9ac14ce54239d44 | 200 |
| 2026-11-30T22:38:13Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044287_FI.pdf | 3b8b07808746a8061eae375919d3dafc64666ad14898ed8cbbc02101bdbdd963 | 200 |
| 2026-11-30T22:38:14Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044287_RCP.pdf | 7df7fa3f89f23dbad796250fc15bd0abfc4438e15086073597fb58b2c97b79dd | 200 |
| 2026-11-30T22:38:15Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044464_FI.pdf | 2de73f174eb1ddf2ebfb190b963a174e6b70bd7a2aceb99b8d5c6da99c1cc153 | 200 |
| 2026-11-30T22:38:16Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044464_RCP.pdf | 9d091bddf7acb17fdced236438440767e77a98da953975f9de20dd96a6ff079f | 200 |
| 2026-11-30T22:38:16Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044697_FI.pdf | 2e6e9b63712b090dc87328154c9a8f08b4bbd00fb1107f5736d4da425e65a2ff | 200 |
| 2026-11-30T22:38:17Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044697_RCP.pdf | d0656c9492c93464afc2598a5070c4a18c2742afd8370d9f9a587498268750aa | 200 |
| 2026-11-30T22:38:18Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044715_FI.pdf | 1a8d1addcccdd2fe14ed01dbd4637077ad5327b32e0797f1677548088fc59f5d | 200 |
| 2026-11-30T22:38:19Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044715_RCP.pdf | 6e03dd2a2b96ef8d9c12324e740094c733d0308d9a1cf9f7ed9c69852ddf6f04 | 200 |
| 2026-11-30T22:38:20Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044927_FI.pdf | 380f5d8ee38a17f44cf909d769323531a0506ede5d2f23d5a2ddd32485191bdd | 200 |
| 2026-11-30T22:38:21Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/044927_RCP.pdf | e48f4a56b0a4ba871439c3971c5a5c7e0cf30ffdd53c6fa1f611e44dfec3acfa | 200 |
| 2026-11-30T22:38:21Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/045242_FI.pdf | bcd7fec6ea65615f21deb6c37fefe4930add4496b3a60ca13282acc7ca6494c8 | 200 |
| 2026-11-30T22:38:23Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/045242_RCP.pdf | 1cdaf769e9655f3001297a8cd9d0c57acd54762a3ce09cfec30d0eca2c4b8955 | 200 |
| 2026-11-30T22:38:24Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/045256_FI.pdf | 5817a64e3d8788893cd342e13c69b2748cb1c56b10652f0283a1427b86e96215 | 200 |
| 2026-11-30T22:38:25Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/045256_RCP.pdf | 0989cfd92bb9a6e6c30c0de3db7fa57efecb3c8773f4ad960fab6ff02017bfa0 | 200 |
| 2026-11-30T22:38:26Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/045257_FI.pdf | 7349d51bb4ec128126a23fdcaaf0e9a71481bc45629c8ceeee4c8574dad09f9c | 200 |
| 2026-11-30T22:38:26Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/045257_RCP.pdf | 01d0b9d3d34e661672a73ec030eb5b23493cbde2a711fdceba8ad791896ac489 | 200 |
| 2026-11-30T22:38:27Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/045272_FI.pdf | 58fe071f88c54129eb5dbc1df172e361b4edd129a46a3b0da7546ba539c7c31c | 200 |
| 2026-11-30T22:38:28Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/045272_RCP.pdf | e06530822f41abe14ae97bfe5b79eeb3d3a468d0d2debfc877d914e32b7020fa | 200 |
| 2026-11-30T22:38:28Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/045389_FI.pdf | 5ae36a67950658f39c9737c4bc0bd1e6065a2dadbae07f846f5e82450504470a | 200 |
| 2026-11-30T22:38:29Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/045389_RCP.pdf | c21895be0ad712fd0f95b4510fbf20dd54ab9fa6b6a805cb1122d5d7b3766e66 | 200 |
| 2026-11-30T22:38:30Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/045435_FI.pdf | 36f3a5d9ba094cdb6d9987489e95002fc05c2e40a637a41c3e973506e4b2dbbe | 200 |
| 2026-11-30T22:38:31Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/045435_RCP.pdf | ee19e7ea946be2b993be1040c9dc071e69ccb97c0dad27928ef347c01147ac18 | 200 |
| 2026-11-30T22:38:32Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/045526_FI.pdf | ae20abdac0972c28477dc723af6bcd92cb6409a70a41dfefb0a73fe52b9f1971 | 200 |
| 2026-11-30T22:38:33Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/045526_RCP.pdf | 7e305928651e7864095d7b82bfa6d4002576e6a0955c7d9908f7e6593d25a7ad | 200 |
| 2026-11-30T22:38:34Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/045930_FI.pdf | fe723a564c9f480038a70182e41ca5ce3ed35b56b8d279714168c9bfb3feae39 | 200 |
| 2026-11-30T22:38:35Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/045930_RCP.pdf | 4cf4c937fb0e1472c9cbbbe90f34c3d0ae95dc97e399b9fb88567693a65c134a | 200 |
| 2026-11-30T22:38:35Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/046053_FI.pdf | 21c80db8d83c68675c31f1862602f168af0305281009142c73d6917e1f8e2d09 | 200 |
| 2026-11-30T22:38:36Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/046053_RCP.pdf | 51d1af8fd75e4436ea266982ed86cf504d952b4d18e9ce51cc9fafedbb20c960 | 200 |
| 2026-11-30T22:38:37Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/046491_FI.pdf | 940be7c54ba09ae7ee619fe6be8d3c4a309c7c513d506e9a511d8250ac9bdb8e | 200 |
| 2026-11-30T22:38:38Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/046491_RCP.pdf | a7bf77076585c4014539d2288405da999196c0abb2a3feaf6840af633faa3f3b | 200 |
| 2026-11-30T22:38:38Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/046910_FI.pdf | 2584e8042d8e7b81501351144d35dd77de693a4fd2178548def1e9b7f7e591ee | 200 |
| 2026-11-30T22:38:40Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/046910_RCP.pdf | f92945039e8658096e5e0c60974306f9b5e4cded24d539390c44aefb08f911e5 | 200 |
| 2026-11-30T22:38:40Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/047827_FI.pdf | 0e757fdcbb99ae873c0bf8d5fd3a5701719885574dd270e28fc17fabb500c868 | 200 |
| 2026-11-30T22:38:41Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/047827_RCP.pdf | 0fb269cd258466dce5e2074224d975e41099b4400a50eeec2f210133b4acd724 | 200 |
| 2026-11-30T22:38:42Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/048121_FI.pdf | 584d6ad67e4802f6bb3afc14ceb6d3f7daff5c089a639b720cbea83645130610 | 200 |
| 2026-11-30T22:38:43Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/048121_RCP.pdf | a0189abc9291bf0f255aa5a7fa2c2f3f50683a29528c923ec3b0e55c4ea084fa | 200 |
| 2026-11-30T22:38:44Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/048260_FI.pdf | 0d6ce24647c74347cefc242d8566afda0e1aaae054b0fc8c9e271b06de036dfb | 200 |
| 2026-11-30T22:38:45Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/048260_RCP.pdf | 81a6a2baa13a010e5f4ef24f54d37c0586e5027e06979007dc284e02989a2b06 | 200 |
| 2026-11-30T22:38:46Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/048286_FI.pdf | 014b372c0f8b3e3f523da494d8518872b675af09f97068413bbe74dda4be6833 | 200 |
| 2026-11-30T22:38:47Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/048286_RCP.pdf | ee2adafb8ab09ebbc170d75c1cee55b409cdb8a6419c509f23abdeda65b1c77b | 200 |
| 2026-11-30T22:38:47Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/048365_FI.pdf | 3ec23453a5eb6738f0d7a83acc5a539c664b2b32f420c600964d6df7016d195f | 200 |
| 2026-11-30T22:38:48Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/048365_RCP.pdf | 145bfaad18842926c32e3a44c723f7776939db7b8bb48958c4fbc2528263ec82 | 200 |
| 2026-11-30T22:38:49Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/048540_FI.pdf | 81b80544d6ff8b0e8cf6d2bff7474369d4749fa0b1e97119b7ce074e664a20c9 | 200 |
| 2026-11-30T22:38:50Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/048540_RCP.pdf | d47acd3d3dd05a890d1526c0a91b44e00b73767fd31be063a9cc447a2c8a0798 | 200 |
| 2026-11-30T22:38:50Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/048713_FI.pdf | 9508fcdfaf860878dc896895da51bad9dda1c6685eef48dd70f5e33fa006d412 | 200 |
| 2026-11-30T22:38:51Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/048713_RCP.pdf | c2ea1ffc7499e056fe853fe94eadc2bd2ca0ec5692467eba7d7a6ab1ef75ae9f | 200 |
| 2026-11-30T22:38:52Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/048971_FI.pdf | 5307fcdd3ffc77a2f3e96ed7e17d04113d39d876abcbfd1b382d891c715368a2 | 200 |
| 2026-11-30T22:38:53Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/048971_RCP.pdf | 9e903725c27950474ba12be58c29a009c9fcdd4950813ce8a45ca4b567dc5f79 | 200 |
| 2026-11-30T22:38:53Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/049021_FI.pdf | 5e679287f4c69b32601fee8bc62056e88cbc3acb1c5c929b2fa3a339e5c0369c | 200 |
| 2026-11-30T22:38:55Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/049021_RCP.pdf | 5e778c3251de43e0776b4f1fc3ad3813b9ace284a1758c3f931cd572fee580ea | 200 |
| 2026-11-30T22:38:55Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/049726_FI.pdf | da1441062f2d52686da34485126899781669077298eab5ac7405e6ce375fdfa3 | 200 |
| 2026-11-30T22:38:56Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/049726_RCP.pdf | 9db9afca5d6b69c2158f9db2fbe94998d8b5c297a486cec0dd7186fdf428e0f8 | 200 |
| 2026-11-30T22:38:57Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/049748_FI.pdf | 93fa7c525bd238565321665d37b4df76aeb07e33521f62d28400aaa3fb5b399d | 200 |
| 2026-11-30T22:38:58Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/049748_RCP.pdf | d09ffe5bb5959247c7898ecd45dfc54998c90531aeefad054b669bbbbd22b6b3 | 200 |
| 2026-11-30T22:38:59Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/049751_FI.pdf | bfdeff5ace7d8cb66d91c3603fef8134def5e23c504102ba19c76a64a5ee9ce9 | 200 |
| 2026-11-30T22:39:00Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/049751_RCP.pdf | 45088117015bf71401e2097c85aa6bf8e269f9485c66233fa1d5c3201f609b4a | 200 |
| 2026-11-30T22:39:00Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/049754_FI.pdf | b7d5d8da72dd60c4b6863526b5e44f8aa1da7470ab72ce88882997eeaa90e34f | 200 |
| 2026-11-30T22:39:01Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/049754_RCP.pdf | 7622ec17e29c3a2e0d8ce60ec21dc475d4c2fa78731c439ab51431066d2f8838 | 200 |
| 2026-11-30T22:39:02Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/049769_FI.pdf | 70d0b56321f54f88d8da1000069b9d1638cb8fdba145d16d4c1e17d00e67291b | 200 |
| 2026-11-30T22:39:03Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/049769_RCP.pdf | 5bcd1ae57438f34731a685deaca4d13608b87bd8993c45cf131436fce0995484 | 200 |
| 2026-11-30T22:39:03Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/049861_FI.pdf | 5481dec4ac030805f1721465450965a9591a42d917cfa911b40449a1b6794a1e | 200 |
| 2026-11-30T22:39:04Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/049861_RCP.pdf | 84cace0baf2230cb70221223e3e667a4ad1dc5ea388b4e626e9c432562b03cbf | 200 |
| 2026-11-30T22:39:05Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/050115_FI.pdf | 48e03fecb8d83e19301dfbdff081ad704e40d9f73707fbf83dc8ca3be22037b9 | 200 |
| 2026-11-30T22:39:06Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/050115_RCP.pdf | afadf0242646b59ae0e291cb3d3f68e318fba85a0d494f7a8481f0177e85cee5 | 200 |
| 2026-11-30T22:39:07Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/050216_FI.pdf | dd04d486877ba8adf348a9fa6507c7ec109aecc1bcda9d7c76331ba36f6c20f6 | 200 |
| 2026-11-30T22:39:07Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/050216_RCP.pdf | d8b58c7d78d213f862657da5d56cf09876830643c434fadf2689d478b8283855 | 200 |
| 2026-11-30T22:39:08Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/050449_FI.pdf | 7dfe156146cefabd3e1d7ef8399a246b95695f5488f897d8f642cf2ac6b38b16 | 200 |
| 2026-11-30T22:39:09Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/050449_RCP.pdf | cf46a3f89795d9579f54fca5c69dbb5753ade89e331eaa4c9d666476f3cd84fc | 200 |
| 2026-11-30T22:39:09Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/050545_FI.pdf | e0fdfd02f6da466025b11aeb0ab00bbbad310cb51ed82b46b366cb4650993a75 | 200 |
| 2026-11-30T22:39:10Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/050545_RCP.pdf | 02f8ce9e47e6ded7a73b949c630b9217bd635d216d39ec7aa819cbc86a456e0f | 200 |
| 2026-11-30T22:39:11Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/050654_FI.pdf | 76c11b5ac8bd03d6cde71e6d3ccdb163bdcc91183346809a24fc9bc8b629b068 | 200 |
| 2026-11-30T22:39:12Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/050654_RCP.pdf | d33e30a4194158e5d8a4008d9491b3130c60b4bdc12f20e60a9a42177de21165 | 200 |
| 2026-11-30T22:39:12Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/050682_FI.pdf | f2a8b6789c1e38139b15fd39abbe3c68a31a4757566500238cf9a79d7fdb1b11 | 200 |
| 2026-11-30T22:39:13Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/050682_RCP.pdf | cd608cba627f2f21380862729e371f97c4238221974381697973f157773a3812 | 200 |
| 2026-11-30T22:39:14Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/050780_FI.pdf | be5e3292a859ca038ea625be26627bae47b954c261768bcfcc80280ac1e2acd4 | 200 |
| 2026-11-30T22:39:15Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/050780_RCP.pdf | 5b32c9f0276f694e47454e1340ab22243a8114cfbf8b9ed0d5a6eaba947d2f35 | 200 |
| 2026-11-30T22:39:16Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051014_FI.pdf | 508d256b522d60b8778c86ef72d158c3e684d6a5d6e8ee09b5c644edacc5e58f | 200 |
| 2026-11-30T22:39:17Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051014_RCP.pdf | abb1388cff5290e9a7d141b4a2d0646c493c42d44656ef0927ddd9619e9e8d5c | 200 |
| 2026-11-30T22:39:17Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051143_FI.pdf | 13227c6456c17583c8fadd8a6794eac0fce621cee8ff885d1fc291f7484a0099 | 200 |
| 2026-11-30T22:39:18Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051143_RCP.pdf | 79ec2986692632bf604adc3ee15d0cb9148c6f8b077e83471a0d26e6b5b2840c | 200 |
| 2026-11-30T22:39:19Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051144_FI.pdf | 7fcc957cbc5a433a058432869a604995cf29c1cbe4ffe9ce322a90990f642d33 | 200 |
| 2026-11-30T22:39:20Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051144_RCP.pdf | a5c8864e939e063b71335b95e2dc525be602fcf7f9d452004fb3b12153603dc1 | 200 |
| 2026-11-30T22:39:21Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051331_FI.pdf | 9109ab95675eaab715cfd845cf103317989a15a92161f10ad6b308723a208113 | 200 |
| 2026-11-30T22:39:22Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051331_RCP.pdf | 8c52f9a46b72a4646f5a4a9db4a881129548db97d5b1b03ecd4464b15f08a4ea | 200 |
| 2026-11-30T22:39:23Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051455_FI.pdf | 05797d0af3fbca8606eb6f85093fe822dd1f3f414aac8b5aaab8ed962b8fda8a | 200 |
| 2026-11-30T22:39:23Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051455_RCP.pdf | 3a70125f90bb675dc1e6eb62ac75c40467fb33de05545af15a474ad5e4010507 | 200 |
| 2026-11-30T22:39:24Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051458_FI.pdf | 4673454d57105300387bc1b1230f63ba5060b9608896ce1503aa66093e195043 | 200 |
| 2026-11-30T22:39:25Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051458_RCP.pdf | a17f1df2674133b5740e976eff07860e8566b673ffa108c2ae485a99c1acad01 | 200 |
| 2026-11-30T22:39:26Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051466_FI.pdf | add2e23ae4e39f88eb1e74ed643d047773cd78fd4380843f6e24329e80478659 | 200 |
| 2026-11-30T22:39:27Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051466_RCP.pdf | e2b61df311e1e0d14c9b7ac3008de76c375a89185e214864b9b07df129fa8801 | 200 |
| 2026-11-30T22:39:27Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051470_FI.pdf | 5bca217c50cbc24461836f414f7307069662470b4cae13ce27026452eca05e31 | 200 |
| 2026-11-30T22:39:28Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051470_RCP.pdf | 517c3ff0ef9e033cd4b4157b49521b1ca8ca0f15120375d9012b8f0e408c3f62 | 200 |
| 2026-11-30T22:39:29Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051516_FI.pdf | 01002d05be3f1651aac158d2e474136ab020c0b33547eed3509e4300d9515e44 | 200 |
| 2026-11-30T22:39:29Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051516_RCP.pdf | aa27eddf2520034add73e2dad56ab3055d1dddfaabc5f83eda3dd3af207acb4e | 200 |
| 2026-11-30T22:39:30Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051520_FI.pdf | 3e4ac074bdd8086c343c224503bf2b08c29a3bbcc794392f7986cde1e4871dc2 | 200 |
| 2026-11-30T22:39:31Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051520_RCP.pdf | 5b5e8585bec0ce7cafecb44f449c8ce6b6894249a0438b39ffec01f7a5a4c8da | 200 |
| 2026-11-30T22:39:31Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051537_FI.pdf | e1996b35c13f2fb7056d6e0a49ad7900b0bd0bfd4ff8156b9bb5ce61fed5fe3a | 200 |
| 2026-11-30T22:39:32Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051537_RCP.pdf | bada7a31b0a813f7c74e857914119fb7f8d970ffdc44c0ec60d4add7b216cbc0 | 200 |
| 2026-11-30T22:39:33Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051538_FI.pdf | b428540b4a052e1db311cf653940d579758f384762f04c54b74e6dc304c1f1cb | 200 |
| 2026-11-30T22:39:34Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051538_RCP.pdf | 37d69b7f68e070eaafa2f23758994f598b61dcf46fd594bbba1b061ebc7c6a9a | 200 |
| 2026-11-30T22:39:35Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051618_FI.pdf | d16ad6feeb4411d849f61156fa5f0143e57e8de9b924ddb390270cdc64174052 | 200 |
| 2026-11-30T22:39:36Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051618_RCP.pdf | ea86a688f14daca38db677e55078e88057f498843d7ece361bcbfa5ff6c73076 | 200 |
| 2026-11-30T22:39:36Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051662_FI.pdf | 349724e886d1c2ebd692902746a1f9157d702df4152f579fd4bea2555dc2cfe3 | 200 |
| 2026-11-30T22:39:37Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051662_RCP.pdf | 9a4ba0187ea660832ae7ff60ed809ca5595321b3018b765be1d968fb3c0cfe2f | 200 |
| 2026-11-30T22:39:38Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051674_FI.pdf | 45adc5c5dac5611aaaad139914fe897af69e71503589e98c9ea82e2cdd73c753 | 200 |
| 2026-11-30T22:39:39Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051674_RCP.pdf | f10c251ada2a48ac59de3fba517e2df110e684f90918cfb0ff7757d7ab9dd853 | 200 |
| 2026-11-30T22:39:40Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051726_FI.pdf | 27eb56f796c54918a64b2932aabfbdefe4504095b4802df26998e80a8c00556c | 200 |
| 2026-11-30T22:39:41Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051726_RCP.pdf | cdda4eb4b3a9907347aa408d1a5602447b88454c5725b28b790e712bab58fa07 | 200 |
| 2026-11-30T22:39:41Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051976_FI.pdf | 644170a4923b85239c8329b20d7e895403c660a5bf8d8eb53958164ad687b2a1 | 200 |
| 2026-11-30T22:39:42Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/051976_RCP.pdf | 4ef1e9ea3d024c44c012a330680ca975b32db7fcfd844abc5f6996f0b9238057 | 200 |
| 2026-11-30T22:39:43Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/052118_FI.pdf | 06517be7be143d15426ddb8372fcdb77f4a22e39e2779229f1fe778824091e44 | 200 |
| 2026-11-30T22:39:44Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/052118_RCP.pdf | 44ca3590aae1ebe4c1132bd8df0ae79f9ffb3016b24271e834be2ffa8d4b5f2f | 200 |
| 2026-11-30T22:39:44Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/052155_FI.pdf | dfa9dd46d963152715ea3e4a3cf2cc76c7329770fa82aedfee70086a8ba3d398 | 200 |
| 2026-11-30T22:39:45Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/052155_RCP.pdf | 6ee5417629c146d1ee5c2ef9b025d5348d9d29685f79d89774482ace4f889974 | 200 |
| 2026-11-30T22:39:46Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/052515_FI.pdf | 14c65bd22e601453349767d41bf235f621dee87bfdc4cebaee2919ea9c8ddb02 | 200 |
| 2026-11-30T22:39:47Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/052515_RCP.pdf | c4e0cc23a54781ae39b21926526f0ee2017eeedbb2dca2074856355143ed79af | 200 |
| 2026-11-30T22:39:48Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/052582_FI.pdf | ca558f7ecbe49b6a84e600597df2a81326e62b317f43e2bf1ed2fff46c43d48a | 200 |
| 2026-11-30T22:39:48Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/052582_RCP.pdf | f9a39394fe0accffb15113ca9c31962fe74533976389cbc686ec579ff2e214cf | 200 |
| 2026-11-30T22:39:49Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/053086_FI.pdf | 20af67876bf0e25f988442264c5c2438212e63efb32e053f73b8cf0bba1b2717 | 200 |
| 2026-11-30T22:39:50Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/pdf/053086_RCP.pdf | 593a02c22522d69d0180620460047c10011a68105d845b91b09e58de74989cc0 | 200 |

| UTC time | call | kind | hash or rows | status |
|---|---|---|---|---|
| 2026-11-30T22:49:14Z | GET rest/v1/ingestion_jobs (open jobs before the dry run) | read | rows 0 | 200 |
| 2026-11-30T22:49:14Z | RPC rag_access_enforced | read | false | 200 |
| 2026-11-30T22:50:56Z | rag:backfill --dry-run (training tenant, manifest of 386 files) | write: one batch row, 20 dry_run jobs; sample embeddings through OpenRouter | batch f1fade7e…; 20 ready | exit 2 |
| 2026-11-30T23:01:00Z | GET rest/v1/ingestion_jobs (batch f1fade7e…) | read | rows 20 ready | 200 |
| 2026-11-30T23:04Z to 2026-12-01T07:29Z | rag:backfill batches ccf55fe6…, aee2c4d3… and a last pass (training tenant; local sidecar worker and local app; embeddings through OpenRouter) | write: documents, chunks, ledger rows | 372 ready, 14 failed | done |
| 2026-12-01T07:29Z | GET rest/v1/documents (training organisation) | read | ready 372, failed versions 97 | 200 |
| 2026-12-01T07:29:57Z | rag:embedding ft-consent grant (training tenant, scope deployment, ref owner-D35-2026-11-29) | write: one consent row | 1 | exit 0 |
| 2026-12-01T07:30:22Z | rag_eval.finetune export (training tenant, purpose private) | read | documents 372, chunks 9847 | exit 0 |
| 2026-12-01T07:31Z | GET rest/v1/documents (training organisation, ids and file names for the train-role check) | read | rows 469 | 200 |
| 2026-12-01T09:39:13Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/manifest.json | 6bc97d9fcc9993e0fe1a5e105fdda7506a082ec869449a7e0a44bd9d96804124 | 200 |
| 2026-12-01T09:39:17Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/chunks.jsonl | e112c065de9d9fe942f66ec2fc8d09ddfd0e9a44d25bf13da8e5716b6e8d9e6c | 200 |
| 2026-12-01T09:40:29Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/subset-draw.v1.json | 49c423e645aaae7a36721a1207bd5eb823655ac450d662f9334f31a2eb6b1cab | 200 |
| 2026-12-01T09:40:30Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/retry-manifest.v1.jsonl | 27107b79323c63cc5f593aa5c48829888f7141f47c847642d6f9e2918afb0b73 | 200 |
| 2026-12-01T09:40:30Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/subset/retry2-manifest.v1.jsonl | eb55611748f250020ac9fff3af85d919174df579d95cc02c38ac4750938110a3 | 200 |
| 2026-12-01T09:40:31Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/scripts/size_subset.v1.py | c9a4a8a8f500834ca88da323243aeabc35cc9c087ad4d2431d2707a9a175d222 | 200 |
| 2026-12-01T09:40:31Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/scripts/mk_backfill_manifest.v1.py | 5c1ef8d190ab579ef40f194a44683c1d5203edf18cdb167ecbe02cb4de86bd6c | 200 |
| 2026-12-01T09:40:32Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/scripts/mk_retry_manifest.v1.py | 33b3b3a7c41002dee83dbcbcb4d1e9fca6d8720c81d90b125f9f74e556d3f14a | 200 |
| 2026-12-01T09:40:32Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/sheets/15-FT-DATA-steps-2-3-credit.v1.md | 465aef17b522f8ad0cdb11de5199379fea9c48240c80a99ad391896d372a78a4 | 200 |
| 2026-12-01T09:40:32Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/sheets/15-FT-DATA-commands-org-ingest-consent.v1.md | 36ed3b70cfc4fd566b30e900369075ff0575e4ae81217c2b2aceb328735bf081 | 200 |
| 2026-12-01T09:40:33Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/sheets/15-FT-TRAIN-step1-host-terms.v1.md | 3ff3395e725f8f7edf86e0edd6a8840dcac7e166f3fe1ebe1e94ac7c68b4817f | 200 |
| 2026-12-01T09:40:33Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/step2/record-lines-draft.v1.txt | 0b3e7aae344d92e3b6ae205e73bf9853da9943a3bc2c3377320097cb919f504f | 200 |
| 2026-12-01T09:40:33Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/logs/generate-dryrun.v1.txt | 338a492d55e41c48b593d7a0b845ed1977fb53da15153518ac5d27441c2321c1 | 200 |
| 2026-12-01T09:40:34Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/logs/export.v1.txt | 487ccda50bde5b91805994d31185a29ca490dc007c31af8b6815e6068053bfcc | 200 |
| 2026-12-01T10:17:50Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T101749Z/cache.tar.gz | 7d22ffd94ef1e1fadd7ddaf13a56cf448671e3e03f157fc829115f208fd6b9a1 | 200 |
| 2026-12-01T10:17:50Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T101749Z/tool.log | 7c7e3e1cbe91cfd76f372fc491a8ea4f16bff8f3243e10650197bdc066aa7122 | 200 |
| 2026-12-01T10:25:05Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T102504Z/cache.tar.gz | 00cd932b4a34eb8bbcd8ae95254c7f3fe946215686b41f5d92e21850ede0ad4f | 200 |
| 2026-12-01T10:25:05Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T102504Z/tool.log | f82fd7f1f140ced8d92d727857f3a7d0bb16bb8b34fce36efc0c70015e45eff5 | 200 |
| 2026-12-01T12:42:43Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T124242Z/cache.tar.gz | cba8e3bcd3d56ddc1aaf015943c0f298fc797f45f4feadf44b07a324d3864634 | 200 |
| 2026-12-01T12:42:44Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T124242Z/tool.log | 67194e906cd435f6d25c99f9a496fe22269c539494590cada951fda1547ede95 | 200 |
| 2026-12-01T13:18:00Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T131758Z/cache.tar.gz | d2089562d0c2f2736e5b7be960fd257c74428c25e890ff29cd84cfe96465115b | 200 |
| 2026-12-01T13:18:00Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T131758Z/tool.log | e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855 | 200 |
| 2026-12-01T13:30:22Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T133020Z/cache.tar.gz | b41a63a3ab3a6aa26786b3a924ea82424b657ccb7333f0978241f49ce0584954 | 200 |
| 2026-12-01T13:30:23Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T133020Z/tool.log | c57a928f16caa73e1ec9109d89212ed024e7e0a7c9e394dd00f4636f40fb3ee6 | 200 |
| 2026-12-01T14:00:39Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T140037Z/cache.tar.gz | ee21e8ab52499ff900b81af384785f1450a94ece8282316080769976e8bcd959 | 200 |
| 2026-12-01T14:00:39Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T140037Z/tool.log | 957dc51856dd6e59724ca33e5eebfa1e94fbe3a91aca92e72556f049b62e406d | 200 |
| 2026-12-01T14:14:01Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T141400Z/cache.tar.gz | fffd9af2c0ef17144e9a9c17669ac935583cddae19e1c887c7d16f212c6155e6 | 200 |
| 2026-12-01T14:14:02Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T141400Z/tool.log | 7e154f6b2162955c907a04704f022330035387449b8da2d64b07520a0b8b2251 | 200 |
| 2026-12-01T14:24:57Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T142455Z/cache.tar.gz | db0013139d2da60f7805eb03d3f8a0ea1608d293097a7150455e2d1175281abc | 200 |
| 2026-12-01T14:24:58Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T142455Z/tool.log | d540af554883134004247124d2d61153d7a3b6efe2170c7df855b8504147e0a7 | 200 |
| 2026-12-01T14:36:05Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T143603Z/cache.tar.gz | 32197305604067f1b36f04138902d636d30ff96c9f33e5485647c855a6971318 | 200 |
| 2026-12-01T14:36:06Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T143603Z/tool.log | c4ff86c47ecb372c2329e56db197a3a606757fcc1197139f02abca480717f6ef | 200 |
| 2026-12-01T14:47:21Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T144719Z/cache.tar.gz | 3b1caa0c29eed0b640e1bb8b13e2a43396db45a3da96b83edf146e219452f760 | 200 |
| 2026-12-01T14:47:22Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T144719Z/tool.log | 3e12acc7984cf44c30819760a1b0844decbb3ebfcfcd1a2bef8947f607ac9542 | 200 |
| 2026-12-01T14:51:19Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T145117Z/cache.tar.gz | 00b03b2840fb38aba218043a98cec45ef18ca510f48082a3c252184e37270c86 | 200 |
| 2026-12-01T14:51:20Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/generate/20261201T145117Z/tool.log | 295aa128ccbd5cd614cffc6bfb0288bafd851553dc27f8979b45e5cf2394749a | 200 |
| 2026-12-01T15:08:11Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/filter/20261201T150809Z/cache.tar.gz | 5d93c217161489f6482ae430c0a133b622730994eb300018b038ca617403f6ab | 200 |
| 2026-12-01T15:08:12Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/filter/20261201T150809Z/tool.log | 11d1da94264582bc807ae5b3fae08ae428695d7b0ab08d0bfbd7b8762064253f | 200 |
| 2026-12-01T19:53:35Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/queries.kept.jsonl | 9e9fb65018f2738481867c66839acba04eb8ff42183e2b50ad21a260792de93a | 200 |
| 2026-12-01T19:53:36Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/queries.test.kept.jsonl | c2b3ec76b3764198c4ea03321a8b045e5366032a2d9082a660417e3f2dd94540 | 200 |
| 2026-12-01T19:53:36Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/vectors/o_71bd9aa6-9e16-48e9-9821-e525478e48f0.openai-3-small-1536.header.json | 3f01037c0c4759fa1deb919355ce01c525c7d2ab70083094856dee826cd4fc2a | 200 |
| 2026-12-01T19:53:37Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/vectors/query-vectors.o_71bd9aa6-9e16-48e9-9821-e525478e48f0.openai-3-small-1536.header.json | b86221dd43cbededcce35866a1c8cc86772c05c3b630c152b999ef8d13c1309b | 200 |
| 2026-12-01T19:53:39Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/vectors/o_71bd9aa6-9e16-48e9-9821-e525478e48f0.openai-3-small-1536.rows.jsonl | b7ea44823423bf6ac5227bf415402bb9e08f836f10bb84255191b25c57b758f0 | 200 |
| 2026-12-01T19:53:42Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/vectors/o_71bd9aa6-9e16-48e9-9821-e525478e48f0.openai-3-small-1536.f32 | 9a6caacd13c1f0150c8a06597f33c0d21a8a624eaead3674af5d645f052977f5 | 400 |
| 2026-12-01T19:53:47Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/vectors/query-vectors.o_71bd9aa6-9e16-48e9-9821-e525478e48f0.openai-3-small-1536.f32 | 1ba50a5c1551f71ea6ac45df186a5d302a8d8862f30f5e5d1c3fb2e6649ed067 | 400 |
| 2026-12-01T19:55:27Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/vectors/o_71bd9aa6-9e16-48e9-9821-e525478e48f0.openai-3-small-1536.f32.part00 | 361942f1b01f42aa516d15607262eb07033e3c60893926d1dba3f31a53c82d7e | 200 |
| 2026-12-01T19:55:30Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/vectors/o_71bd9aa6-9e16-48e9-9821-e525478e48f0.openai-3-small-1536.f32.part01 | 3139e1d71d0728c341718feec0571ee9e029f3f146c9fabf2ad65cba65414e43 | 200 |
| 2026-12-01T19:55:34Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/vectors/query-vectors.o_71bd9aa6-9e16-48e9-9821-e525478e48f0.openai-3-small-1536.f32.part00 | ceb71d74373a4cfc03fbaf313bfec2bb7153aa594b5cea2ab2d7e1548f865237 | 200 |
| 2026-12-01T19:55:39Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/vectors/query-vectors.o_71bd9aa6-9e16-48e9-9821-e525478e48f0.openai-3-small-1536.f32.part01 | 570ffb58aab725f370f0c517365d6eadf2159a2e2e2b4132b11ed137c3ab2e32 | 200 |
| 2026-12-01T19:55:42Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/vectors/query-vectors.o_71bd9aa6-9e16-48e9-9821-e525478e48f0.openai-3-small-1536.f32.part02 | 0731dd403883fd23e221100e22ea77e2b30612e920b1073ab895468db4eb531e | 200 |
| 2026-12-01T19:55:48Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/vectors/query-vectors.o_71bd9aa6-9e16-48e9-9821-e525478e48f0.openai-3-small-1536.rows.jsonl.gz.part00 | 556f49c4ea277a35861839a8398905233ab9dec685f754d113fd42eb42e49c84 | 200 |
| 2026-12-01T19:55:52Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/vectors/query-vectors.o_71bd9aa6-9e16-48e9-9821-e525478e48f0.openai-3-small-1536.rows.jsonl.gz.part01 | 3375a02bfbf2f3c8ecda41b4dd2f7bcde28c54bb27a608f0874636711db19d86 | 200 |
| 2026-12-01T19:55:56Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/vectors/query-vectors.o_71bd9aa6-9e16-48e9-9821-e525478e48f0.openai-3-small-1536.rows.jsonl.gz.part02 | 1ce5c5fdfd2a2b40d4baf594d607ff9fbfb64eeba1ade65cb4bc6f59aff63ccf | 200 |
| 2026-12-01T19:55:57Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/vectors/SHA256SUMS | 00173ed8129ebd12949f12c44d503f60ed8a6771dc29461c04bd6144935a4965 | 200 |
| 2026-12-01T21:08:10Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/denoise/20261201T210807Z/cache.tar.gz | 3f9a2e4b986490b7322da984afc3900e2c8491950914b7b6b68cbbbaeb523f36 | 200 |
| 2026-12-01T21:08:11Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/progress/denoise/20261201T210807Z/tool.log | 1d652995967583c3dca144980517528262be556a2eacb1d8184b5b9e94511ed0 | 200 |
| 2026-12-01T21:08:30Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/denoise-report.json | b0f65126bdf75aedf386e3b52e23ea0a203bba62c1a0ebc4c7a00723e9998654 | 200 |
| 2026-12-01T22:36:05Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/manifest.json | 7e46e51901dcd67227e6e13cc49ccb0f191b7f9191030d5f21dcec7c7d375d4a | 200 |
| 2026-12-01T22:36:06Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/mining-report.json | 9d7ac1b1982a9958b320e41dd1104f79712f07584916b5da17287f0b51991bf9 | 200 |
| 2026-12-01T22:36:09Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/train_pairs.jsonl | f83da657c039665bc9cb31974838ad54494d2c4b4c4de79bade049f4b4c6d726 | 200 |
| 2026-12-01T22:36:09Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/train_ntuple.jsonl | e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855 | 200 |
| 2026-12-01T22:36:11Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/dev.jsonl | 8e4d12eaa0b3d9c8dd25c1404b27aedd645e01657677e84de62ef437f5d05219 | 200 |
| 2026-12-01T23:39:22Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input/SHA256SUMS | 7e0f9748e67485d06fd5d40e9048a2c15b839ef37de2b15ef6532bbac5081ef5 | 200 |
| 2026-12-01T23:39:26Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input/bundle.tar.gz.part00 | 24fee533ceb0a8a2d26e535ee3aed1f0274f26a3554a0aeb8d725c06bb30b1c7 | 200 |
| 2026-12-01T23:39:30Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input/bundle.tar.gz.part01 | 2ea00c8f3197cb59219ff8006ff75ef93dab90ea3f11db2169f49d3cbc08befd | 200 |
| 2026-12-01T23:39:35Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input/bundle.tar.gz.part02 | 66b62b6744d999d1d550f6b355d0fa18fb10c546bdd0c67b0703189d4c8fc770 | 200 |
| 2026-12-01T23:39:40Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input/bundle.tar.gz.part03 | 2a07cad7b8231548910732cd177352dec77d1621c7fefc1bb323c5fdac04d5fb | 200 |
| 2026-12-01T23:39:45Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input/bundle.tar.gz.part04 | a6630aec7571d04eaabb949242436694e3690122a05b731dc9c493f1b2e0f2fc | 200 |
| 2026-12-01T23:39:47Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input/bundle.tar.gz.part05 | 873f19dd609f1318378bd677fbedfdbd6f76939155d3b7bdb7e61ba3c981ea3f | 200 |
| 2026-12-01T23:39:48Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input/hostio.py | a4082a0652fa5be80f3fd1b9fa7bf5f16839339038381b5960daadc42e05a9e6 | 200 |
| 2026-12-01T23:39:49Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input/tools.tar.gz.part00 | e8d4090ce5f7c948523565a8c877e724e1a034460899da49d520b6f4e906a070 | 200 |
| 2026-12-02T12:17:33Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input-p32/tools.tar.gz.part00 | 0d5644895e0c5622ab26040ee9222947e4e876d39f27d0e59aa491a82557574e | 200 |
| 2026-12-02T12:17:34Z | POST | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input-p32/SHA256SUMS | 92258de9f7e2828ea24d6dd06743b01d8688c55bd0a580975a29c7d6b387f660 | 200 |

Host line (paragraph 32), pod o5q4xm47oyaxnz, zero-shot evaluate started 2026-12-02T12:52:45Z: `[Finetune] evaluate device=cuda`; nvidia-smi at 12:53:30Z: GPU 100 %, 2813 MiB.
The probe of paragraph 33 was made at 2026-12-02 about 13:07Z under the prefix host-input-p33 with the repaired helper: the second write to the same name was refused with 409 KeyAlreadyExists and the content stayed the first write; the probe object was then removed.
signed upload probe: second write to an existing name refused (409)

| 2026-12-02T13:07:02Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input-p33/kit.tar.gz.part00 | 394e20b5f0074fa39ae8501c7913363743117e3526946b0f7a5d8d6cd5626c6d | 200 |
| 2026-12-02T13:07:02Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input-p33/SHA256SUMS | 1a0c09d95e72084b43f5c90734feb4a52486d5b3ce76c2105ed8f57c5d32cd18 | 200 |
| 2026-12-02T13:07:02Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-input-p33/hostio.py | e0d7e0920d5273875281662e60bd0b7199e9c10bb40b6a71db8b9ab43967d7f3 | 200 |

Host line (paragraph 32/33), pod j7w75cnihhm20h, zero-shot evaluate started 2026-12-02T13:30:07Z: `[Finetune] evaluate device=cuda`; nvidia-smi at 13:30:48Z: GPU 79 %, 2813 MiB.
| 2026-12-02T13:34:39Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/zero-shot.json | ef618b805017c46195395b766d3596489f51bbc40706ff8e18318bf2578a4ee1 | 200 |

Host line (paragraph 33), pod j7w75cnihhm20h, final evaluate started 2026-12-02T13:42:18Z: `[Finetune] evaluate device=cuda`; nvidia-smi at 13:42:49Z: GPU 100 %, 4355 MiB.
| 2026-12-02T13:47:34Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/card.json | 7763af5ef02f9da99fc5f453698b2e71f0a3ef93bcc5b868ffd45bb5d7e6a55d | 200 |
| 2026-12-02T13:47:34Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/offline-eval.json | bf0ddcb6e31656d62a486e456484b309f33e1385ae868a509d62b71670afe63d | 200 |
| 2026-12-02T13:47:34Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/offline-eval.provenance.json | 8d96bbfd63905a99b3e31ee03d3d2f0f24f025d78c745c51b85836602bf3e1f1 | 200 |
| 2026-12-02T13:47:34Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/probe.json | dc06e65865845752a23c66ca7c8e67b92b9f7604f132c7d42c70adfa6549e648 | 200 |
| 2026-12-02T13:47:34Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/s3r.log | 7fa19dfbc830320bfa76717a2e3dbcaeb694ba15e39d1c44c9eecc3903372373 | 200 |
| 2026-12-02T13:47:34Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/s4.log | cc3a340ae22a08aef7f5e840673556ec39b2e96f8e7f0bfeab4e109ff483b572 | 200 |
| 2026-12-02T13:47:34Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/s5.log | 03468b78ae56d1048c3dc1e867e816210e65b2ea5267f5076c4e611308d893fc | 200 |
| 2026-12-02T13:47:34Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/s6.log | 2d6bf053cd073f0502e887cc4abe0885fa7864308a7fdbfb865172247a5c2dea | 200 |
| 2026-12-02T13:47:34Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/s7.log | 142d3f08add0db7848753e42c0eb3b266ec460f2f26b0053bef0e958d9024ff9 | 200 |
| 2026-12-02T13:47:34Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/training-config.json | d1b11987b2c4718dac6268973a98fe7db7708020725220b58f92187f76d9828e | 200 |
| 2026-12-02T13:47:34Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/training-report.json | 4829c551df8dbca0fbb7891b0f40e08d7471a1f01eb9c4b86cde85d8733c112f | 200 |

Host line (paragraph 33), pod j7w75cnihhm20h: the final evaluate printed `[Finetune] evaluate device=cuda` and ended with exit 0 at about 13:46Z.
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part00 | aa95ec7eb5c1b2c34c3382e38ca05811c39d8f87b6cd0bd51ae970a40ca71ada | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part01 | b23f8bad21e7c97229050b5c9e55d0fff48e58344e8e4413a0f00d6554a1df32 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part02 | ae343719e8e429c583f325c58b1182eb57e6dc828f623e460d1e118f0c677289 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part03 | 7877e20e1fa35f55e6d4a89d409aaafb778c4d34c072617585c37e6b4752ed74 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part04 | a0759e46631390d8517d2a040128ce54ca96d7360cad35638ff1165b49230c71 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part05 | b6c6d53893e16778145a4128c4e19882d7df082b51ab6e3b4be4f59748ae7cc4 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part06 | 2611ee90dab28d043f9278333fe3b512fd9692ca6872e997d2193edd09916908 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part07 | a87a608998c263254d9020a7bd6ec104a8a76ddc93d16db9edd0ba2ab36598d7 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part08 | d0f59ca53c0e4128f6fe1ae707bb48f779ff57f5a7d7688c293c0dfdb421ee1d | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part09 | 23e63511020f671898034717d4ddf9d3bc588b473a29111b093c201f980ceea5 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part10 | 1863486cc259bef14c8640f4bf0a6bec6f5aee3c6fd412cf8535ec32eebe1a3c | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part11 | 3ee805f9c6d8b4a6caa69675bbee244df28966bf9859d840263ca5b133cb73b9 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part12 | 184ac3d011f8d3d1f0fffc70cca2bb3eba2b5eb920fdde7b36ff5d92d4c01d2f | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part13 | e57d2dfa88cd8f8c3b6b08b653604f170ba143bedcbdcd98475f358693b94fcf | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part14 | c8502d938c1074b175ab8d75965663aa480d87a2a658f054a9d7705d7e029908 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part15 | 7497405f8a28c0b4819f6f1a4db1bfd581a1978698f64994d07ea18806af2675 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part16 | d25ad437a8dbb58b085708c52bf71b4bdfea25da3b6959c4bb1e167e4ca37263 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part17 | 1a44f448871880a152ac112cb92f477c6a3c68a9a25a82a2b5064c200943fde0 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part18 | 5669ac2c5712be0ed644b58cc7103d8181ec5115960d29688bace28b7b3ecc73 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part19 | 1bb76301e9249c44c5b8308eff479c748a45b1eca454f2562b71c58c9f0ffa3f | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part20 | fe02929488385c5c0f932fde670e6f7e5632ee71e83cd64943082173556507ff | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part21 | 799186c9e283ba2ae1d1a165351f88df611d44cd4d4fa68f0acf8d1813b2fd80 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part22 | c42b7ead05a791d99960b4370419661060404c28dc9da5e5f03200515de77596 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part23 | 5a30fe406d127d4bfc21055ee67d63c37fc724451794512e983ca90e19122dc0 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part24 | 7a57dababbc511d902c28733dfc67af81151cbb9ca9f1cdafc194c6cb92c11c3 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part25 | 5626fa7594ad1612c6b1db81a32f15d77fc81c8923a80a27640bcc3b95042f5f | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part26 | cd935cb8c15a164d32f90f2544f847c275820374eea14c82c56a020505074e8f | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part27 | e5e2c406485a34991f7708af1de6d914fe7e74c6e693449031cc2d48beff5f03 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part28 | 1fa717f727db43b2fccf2d5c6677c2b36caa2efbf1c366b6c01a8a083d69f7e1 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part29 | 802373c8446b8c67fdbc0d42fb1380f58cdc35bceffcbed64fb15e7c0d83ed1a | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part30 | 76eb976c1e031bc8ffdaf6bf45a5b07fcd3d265541cc1ed9105eab356cda1268 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part31 | 61502e3a5d5e8348c903063cf4f1d745ec7d426e9565819381fca36753c317fa | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part32 | c7c28aceb12a4fd11d4281495be1425e3f4219e4f982cabacb60a3676a471fa4 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part33 | 872c20c1470cf424ee223e9b011d65d0ffedf61ceed467548ba57562c2194b0a | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part34 | 9e6acf2d8a1ad6db0bfdd1684fcea9e0399030862c5865db42b3a68113bd40ee | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part35 | b064664190d315effa203d4db112398276da63c05d4d1a17feff7e0f60010936 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part36 | 79c7e6a66426eea5e04d4c319fb57ab81100bde6f04fb0e67ad19cc1e3b095c9 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part37 | a1f1c291a5f2fb02b7c21f6ec5b32c55c20abacf73e371495d149c83a455eefc | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part38 | ecb8491cf9d4b1cda5d7a8f5c76811ccf7da4b7f080b83e38d02f43e5d93265c | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part39 | 74005b03fdd1eea483026692954fab631ac3343bd0ac1c5f3bc9d6f68494fcda | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part40 | 8e92097a49123c433e27f23ce4852f3f0b47d71706269053f0760376fe02b78b | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part41 | 02041406fdf82d12d74e4a3ecc7410b6ea8060d8777464e14f1efbee6c6e8e95 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part42 | db4ab8febb98aac9590e6324b66e9902a58ea087bfb2a17f87434180a300f327 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part43 | c10467217013384628930180af405045fd17efc6bc4bbcba6257cc27838d3e58 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part44 | 580d0cbf7b26d8f25737f754ba9debdb77d604e854d92fd5c2357c699ead2079 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part45 | 60f630078bcf76a3be28aceec8e96ebf6cf5a2294fb8e33c498f07a888146acc | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part46 | 0bf023d2b1ceb1c4dc07178e3583b39cbdcf84cd3286193d95f5e14a4b88cbd3 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part47 | d26f0ba751fc3d9ad0b140fc008a3ed9e536e71db72f9663f42b6ae7760cc85b | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part48 | 6167407f549cc176b3952c2ff1a8a8c4e86b985b72297345d6f7f0cc7cabc64f | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part49 | 5e2575cbb7af4802c3b80c2b029bc9bea6113a084874e5ff7416a03e29bd7e49 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/model.tar.part50 | c044d7fce1ccb48172c08008fbc69e4d35bcd92cdb3c3757bebd272916882a93 | 200 |
| 2026-12-02T13:50:58Z | PUT (signed, x-upsert false) | eval-artifacts/medical/phase-08.1/fine-tune/bundle/ft-20261201T073024Z-259f64/route1/host-output-p33/model/SHA256SUMS | 2e1fdce9fdf9bd3d78b336fc708bee61540a56705a8e3884bcd4d9c03011f250 | 200 |
