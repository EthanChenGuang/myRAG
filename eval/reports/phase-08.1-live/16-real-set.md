# Plan 08.1-16: the medical real set (receipt, golden v1 reading, benchmark kind, split and freeze)

Purpose: receive the machine review of plan 08.1-05, record the reader's golden v1 marks and the benchmark kind, split the kept items with the tool's own new manifest and freeze the real set before any arm, experiment or calibration reads it (gates section G16 read with section GM, owner decision D-59).

Privacy: this record holds counts, hashes and dated lines only; no question, answer, quote, passage, evidence text or item id. The set files, the manifest and the rejection list stay in the git-ignored `eval/golden/private/medical/` and the private bucket.

review route: machine only (reader claude-fable-5-2; drafter claude-opus-5-5; Message Batches; no human review; owner decision D-59)

## Registration

registered before run
gates commit: f694c327aa750b1f118217f548e5732d0b9e2dd0
gates file sha256: f96b50908ce02c54874590f9a74c36216be3d352e42e625ff6b08c5fb363ceee

## Task 1: the hand-over

The end state of plan 08.1-05 is its dated machine-review line of 2026-12-06. This session's disk held none of the hand-over files; each was fetched from the private bucket as a free read and hash-checked (rows in `operations-08.1-16.md`).

scripts commit: 540955c3106e4fdd49d696db799f64f851e2425a
machine review script sha256: 536f917e85467ec002f07a877e060e0113d81aff59ffae6d0a3132d6bc48969c
kept items: 406 (general 150, colloquial 122, no_answer 134) sha256 b15a81567156a3503700c573860d92b9855f13070e08b00573380902d814b985
sample marks: items=216 approved=204 rejected=12 unread=0 sha256 c5f60a342cef6cab01f2e1b976987d7583607fd4e0db5c653ef508e95054ef4e
benchmark marks: questions=30 yes=28 no=2 unread=0 sha256 719c44b691cbcbd466590a65b3fbe61d696aa1f221d26df582fd6b7e16fda02f
hand-over hashes equal: yes (files=3)
verdict document map: documents=158 mapped=158 sha256 7747631cf6e3d17d93d34b9cae900a230110a42245220b825fda509aaf9e0f50 (list sha256 e1ccf779812ca89ab852f98d276fafbb80261c8b1ca09f50dbcd3e4aa648033a; documents table sha256 d0118e254380619b9dd36083322c9462bc99dfa716f70d30b7c5c0270af91490)
verdict document ids equal: yes (sha256 7747631cf6e3d17d93d34b9cae900a230110a42245220b825fda509aaf9e0f50)

The id file holds 158 lines; its hash equals the pinned value, the hash on plan 08.1-05's map line and the hash of its upload row in `operations-08.1-05.md`.

## Task 1: the golden v1 reading (from the sample marks only)

golden v1 review no-answer: rejected 2 of 69 [0.008, 0.100]
golden v1 review multi-evidence: rejected 5 of 87 [0.025, 0.128]
golden v1 review seeded: rejected 5 of 60 [0.036, 0.181]
golden v1 review unread: no-answer=0 multi-evidence=0 seeded=0
golden v1 review reasons: wrong answer=1; evidence does not support=8; ambiguous question=1; answer present although marked no-answer=2; other=0
golden v1 rejection list: ids=12 sha256 9758f4c2f054b52d85f3cd5b8c9f66e5eb9de1fb54aa51326c2556d5ae997026

Intervals are 95% Wilson score intervals (z = 1.959964) of the rejected share over the items read. Golden v1 was not edited: the frozen file still hashes to a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f and its conversion to a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0, both fetched and checked in this sitting.

## Task 1: the benchmark kind

Plan 08.1-06 built a benchmark file of 144 items; the reader marked 28 of the 30 sampled questions answerable alone, at or above the threshold of 24 (G16-7).

benchmark sample: answerable alone 28 of 30
benchmark kind: fit (144 items)

## Task 2: the split and the counts

Just before the run the id file hashed again to the pinned value 7747631c…. The step script of the named commit (hash 536f917e…, its local `split` subcommand, no call) applied `rag_eval.split.freeze_group_splits` to the kept file with a new manifest (none existed before; nothing hand-seeded) and wrote the set, verdict and reserve files; `--verdict-docs` named the id file. The counts below were recounted by this session from the files themselves and equal the script's output; every item is the kept item unchanged except for its tool-given split.

promoted: items=406
dropped by the personal-data check: 0
promoted by tool label: dev=287 test=119
provenance: claude_draft=406 other=0
machine-reviewed tag: 406 of 406
categories outside the three: 0
answerable items on non-verdict documents: 0
verdict population: items=287 general=104 colloquial=87 no_answer=96
reserve: items=119

The floor is met (287 items, 96 of them `no_answer`); no category lies under 51.

slices below 51: none

## Task 2: the freeze

promoted file sha256: 9afcf53110cb3244ea8a59e3ecb08d889d94e80238263d1dc3407bba850d077d
verdict file sha256: 528aaec01a0b2507bb6737f1e99b2234864508d0f4474a6504baa5e0077a9d22
reserve file sha256: d0eb6857168538f8f3e14aab3d22914eea0a0352d459685bf55ab0aac194f275
split manifest sha256: 2bc82f90d2147a514e909da5fb991a8eb9fd8a5e50b5c5341ff57acb3b5eef8e
real items read by an arm before the freeze: 0
provenance stated: machine-drafted (claude_draft) and machine-reviewed items; no human review (owner decision D-59)
real set v1 frozen: 2026-12-06

No run directory and no operations log names a file of `eval/golden/private/medical/real/` before this freeze; the only models that saw a verdict item are the drafter and the reader (GM-7). The frozen files and the rejection list were uploaded as new objects under `review-machine/frozen/` (`operations-08.1-16.md`). `configs/gate-population.medical.json` was not touched (GM-10).
