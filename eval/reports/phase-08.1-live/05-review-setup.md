# Plan 08.1-05: machine review setup record (label MREV)

Purpose: the record of the machine review that stands in the reviewer's place under the owner exception D-59 (gates paragraphs 52 and 54, section GM): the script that runs it, its private inputs, the reader packets, the verdict document map and the steps of label `MREV`.

Privacy: this record holds counts, hashes, amounts and dated lines only; no question, answer, quote, passage, draft, notice text, model reason or any part of a key.

Earlier work: the record of branch `exec/08.1-05` (a cap line of another label and one free read of 2026-11-30) is not continued, merged or copied (paragraph 52).

Before this record existed, the first sitting of this plan made 16 of the calls of step 1 on 2026-12-06 about 13:01Z (3 listings, 13 downloads, each on `operations-08.1-05.md`) and stopped at the precondition; it made no model call.

## Registration

registered before run
gates commit: f694c327aa750b1f118217f548e5732d0b9e2dd0
gates file sha256: f96b50908ce02c54874590f9a74c36216be3d352e42e625ff6b08c5fb363ceee
SHA256SUMS sha256: 80a4c8b649e9da08688572ca718145763121c030eb1420a5d58a9da31dae5837
scripts commit: 540955c3106e4fdd49d696db799f64f851e2425a
machine review script sha256: 536f917e85467ec002f07a877e060e0113d81aff59ffae6d0a3132d6bc48969c
review route: machine only (reader claude-fable-5-2; drafter claude-opus-5-5; Message Batches; no human review; owner decision D-59)

## Inputs (copied unchanged from their records)

golden v1 sha256: a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f
verdict document list: 158 documents sha256 e1ccf779812ca89ab852f98d276fafbb80261c8b1ca09f50dbcd3e4aa648033a
formal export: chunks=32524 sha256 00a34a5bc6136ec2ee1f33947f237f222926f144e31503daa4bc282d85f6c1f1
benchmark sample pack sha256: 32bc3c642fa2308078cfefe62f20bf1140fcbe7b4a4c88cc29220bec608e47ae

## Step 1: private restore

MREV step 1 estimate: $0.00 (read; supabase; items=28; certain; read-only; run=private-restore)

MREV step 1 actual: $0.00

## Reader packets and the verdict document map (local, no call)

sample: 216 (no-answer 69, multi-evidence 87, seeded 60)
reader packets: golden=216 benchmark=30 notice=1 sha256 406b855d391f7591694b40c8008bf3b708edb775ba1492b15e7f76c63ebd71bc
machine review instructions sha256: 6ac0e2dc6716a72ba67dc3d6c79f74a68553a4f068f76d12948c0519b089f7cd
verdict document map: documents=158 mapped=158 sha256 7747631cf6e3d17d93d34b9cae900a230110a42245220b825fda509aaf9e0f50 (list sha256 e1ccf779812ca89ab852f98d276fafbb80261c8b1ca09f50dbcd3e4aa648033a; documents table sha256 d0118e254380619b9dd36083322c9462bc99dfa716f70d30b7c5c0270af91490)

## Prices and projection

Prices read on the provider pricing page on 2026-12-06: reader USD 8.00 in and 40.00 out, drafter USD 4.00 in and 20.00 out per million tokens, halved in a batch, equal to the registered prices. The local dry run of the pilot priced 20 requests at USD 0.80 (u = 0.0400).

MREV projection before the start: estimate $37.70 upper bound $55.10 (2026-12-06)

## Step 2: credential check

MREV step 2 estimate: $0.00 (read; anthropic; items=1; certain; read-only; run=credential-check)

anthropic credential check: organization ends f56e72, equal to the confirmed line of plan 08.1-27 (2026-12-06)

MREV step 2 actual: $0.00

## The owner's start

The owner typed the registered phrase in this executing session on 2026-12-06 with the amount 60 (a first message without its opening word was not taken as the phrase).

MREV cap approved: $60.00 (2026-12-06)
MREV owner start: 2026-12-06
E14 evaluation use: allowed (2026-12-06)
E14 customer data: refused (2026-12-06)
MREV role limits: reader $40.00 drafter $20.00 (cap $60.00)

## Step 4: pilot

MREV step 4 estimate: $0.80 (model call; anthropic; items=20; uncertain; no site change; run=pilot)

MREV step 4 actual: $0.55
pilot: items=20 valid=20 second pass=0 unread=0
pilot cost per item: $0.0272
review path: works
MREV projection after the pilot: steps 5 to 7 $37.40

## Step 5: rest of the sample, benchmark questions and the notice

MREV step 5 estimate: $8.08 (model call; anthropic; items=227; uncertain; no site change; run=sample-rest)

MREV step 5 actual: $5.16
sample marks: items=216 approved=204 rejected=12 unread=0 sha256 c5f60a342cef6cab01f2e1b976987d7583607fd4e0db5c653ef508e95054ef4e
benchmark marks: questions=30 yes=28 no=2 unread=0 sha256 719c44b691cbcbd466590a65b3fbe61d696aa1f221d26df582fd6b7e16fda02f
notice wording: machine-checked sha256 e01022f57278d738093144b3e7d62cc7bd7c8f70e192771a5f02f71c7da64a77 (2026-12-06)

## Step 6: draft

MREV step 6 estimate: $17.05 (model call; anthropic; items=158; uncertain; no site change; run=draft)

MREV step 6 actual: $5.80
drafts: documents=158 answered=158 abstained=0 items=474
draft checks: items=474 quote_not_found=0 near_duplicate=28 personal_data=0 invalid=0 passed=446

## Step 7: draft read

MREV step 7 estimate: $17.60 (model call; anthropic; items=446; uncertain; no site change; run=draft-read)

MREV step 7 actual: $11.88
draft read: items=446 approved=406 rejected=40 unread=0 general=150 colloquial=122 no_answer=134
round verdict population (projected): items=287 general=104 colloquial=87 no_answer=96
top-up: not needed

## Hand-over, spend and end

kept items: 406 (general 150, colloquial 122, no_answer 134) sha256 b15a81567156a3503700c573860d92b9855f13070e08b00573380902d814b985

MREV role spend: reader $17.59 drafter $5.80
MREV spend: $23.39

machine review recorded: 2026-12-06
