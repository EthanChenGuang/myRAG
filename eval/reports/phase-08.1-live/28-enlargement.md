# Plan 08.1-28: enlargement of the reviewed selection set

Purpose: the go or no-go on enlarging the reviewed set on measured numbers and, on a go, the drafting, checks, review and freeze of golden v2r (labels XEXP-A, XEXP-R, XEXP-V).

Privacy: this record holds counts, hashes, amounts and dated lines only; no question, answer, quote, passage or model reason.

Branch: `exec/08.1-28-r`, cut from main `f9bfe522` (merge train 91) by the orchestrator's decision of 2026-12-08, since main `d3c920bb` differs from `f694c327` on the tool paths (checkpoint of 2026-12-08 on `exec/08.1-wave-1208`).

## Registration

registered before run
gates commit: 3026cb8790c04b61898f76f876ca5bbc809a9b17
trunk commits named: paragraph 55, base f694c327, product files 11, tool files 0
gates file sha256: e66cd23dd4178a90161c6c114bca661d6b5429478364e18b738928753135d772
SHA256SUMS sha256: 80a4c8b649e9da08688572ca718145763121c030eb1420a5d58a9da31dae5837

## Inputs copied from plan 08.1-27

reviewed selection population v1r: items=299 answerable=247 no-answer=52
go/no-go inputs: keep rate=0.934 mixed rate=0.091 owner accept rate on mixed=0.571 two-accept accepted=15 of 22
measured cost per judged item: J-A=$0.0342 J-B=$0.0153 J-G=$0.0189 translation per queue item=$0.0345

## The owner's answer and the enlargement paragraph

The owner answered in the orchestrator's session `session_01X342shLsAZx6PYph2vA7hc` on 2026-12-08 at about 11:16Z with the word "B" (relayed verbatim by the orchestrator): target 500, rule U, caps XEXP-A 78.00 (Anthropic credit), XEXP-R 22.00 (router cash, J-G), XEXP-V 2.00 (Voyage). It replaces the answer of about 11:10Z ("700, tetti approvati"). The answer came before the design effect below was measured; the measured value can only raise the target in force (gates paragraph 56). Together with the last XREV-A cap (45.00) the Anthropic caps add up to 123.00 of at most 180.00.

enlargement decided: target 500 rule unanimous (2026-12-08)
XEXP-A cap approved: $78.00 (2026-12-08)
XEXP-R cap approved: $22.00 (2026-12-08)
XEXP-V cap approved: $2.00 (2026-12-08)

Gates paragraph 56 registers the target, the rule, the limits (J-A 37.00, J-B 19.00, translator 6.00, generation 15.00, 1.00 unassigned; J-G 22.00) and `configs/draft.medical.json`; the validator prints `ok`.

gates commit: 7c39cd0003adf6a5774fc4034d80b938154852d5
gates file sha256: 113156a89d4a4823f46268b5cc63f0d9872d0ebb4304618b524d0f6074cd7a98
SHA256SUMS sha256: 47060533d33fa4684ba42eb0b07671bf0854ff919b892bd9460b19b9b70eaa26

## Task 2: the credential check (XEXP-A step 1, a free read)

XEXP-A step 1 estimate: $0.00 (read; anthropic; items=1; certain; read-only; run=credential-check)

The tool's free credential check (the model list) ran on 2026-12-08 at 12:14:46Z through the variable route of G24-5 as amended by paragraph 37, with no other Anthropic key variable set; it reported an organization id ending f56e72 and 14 models, cost USD 0.00. The owner compared it with the console of the organization and answered in this executing session on 2026-12-08: 「组织号尾号对上了，可以做 Claude 评判」.

anthropic credential check: organization ends f56e72 confirmed by the owner (2026-12-08)

XEXP-A step 1 actual: $0.00

## Design effect and sizing (task 1, local, no call)

Inputs, each checked against its upload row: the export in force (`00a34a5b…`, 32524 chunks), golden v1 (`a6548201…`, 476 items; its 266 answerable dev items), the documents table (`d0118e25…`), and the reranked lists that plan 08.1-27 rebuilt (default `4a974cc5…`, M10 `44d5d936…`), read as the stored differences of step 11 by the orchestrator's decision of 2026-12-08 (gates paragraph 56). The rebuilt lists give the same recall at 10 as step 11 (default 0.875, M10 0.890; difference +0.015 [-0.004, +0.036], no difference shown); MRR at 10 and doc at 1 differ in the third decimal (M10 0.695 and 0.598 against 0.697 and 0.602). Scoring with `mem_common.py` and `screen_score.py` of `ops/orchestrator-briefs` unchanged; script sha256 32707440ce645b60119053843224a163bb01be7ab053d299056333e57dfd4f17 (private). Cluster unit: the smallest file key among an item's evidence documents; 10,000 resamples each, seed 20261128.

design effect measured: 0.92 (documents=92 items=266)

With the measured value at or below 1.25 the target in force is 500 (G28-7). Planning shares: quotes found 0.90, inside one chunk 0.92, not a near-duplicate 0.97, tool label dev 0.70, answerable 0.85, keep rate 0.934 (plan 08.1-27). Estimates: generation at the price of `claude-sonnet-5` (USD 2.00 and 10.00 a million, plain requests, plus 30 percent), the judges and the translator at the measured costs per item of plan 08.1-27, candidates at plan 08.1-27's measured rerank cost per item. The owner queue is the judged items times the measured mixed rate (0.091), adjudicated by machine (paragraph 53).

sizing 500: need=253 request=567 ceiling=1536 reachable=yes judged=319 owner queue=29 estimate A=$24.42 R=$6.03 V=$0.75
sizing 700: need=453 request=1015 ceiling=1536 reachable=yes judged=571 owner queue=52 estimate A=$40.13 R=$10.79 V=$1.25

The plan text's figure of about 1,460 requested items for 700 assumed a larger design effect than the one measured.

## Task 2: egress, source directories and the generation

Copies of the last decision lines of the egress register's rows (R0-4):

E1 evaluation use: allowed (2026-11-29)
E3 evaluation use: allowed (2026-11-30)
E4 evaluation use: allowed (2026-11-30)
E11 evaluation use: allowed (2026-12-03)
E11 customer data: refused (2026-12-03)
E13 evaluation use: allowed (2026-12-03)
E13 customer data: refused (2026-12-03)

The owner typed 「开始出新题，上限 15」 in this executing session on 2026-12-08 (generation limit USD 15.00, equal to the registered generation limit of gates paragraph 56).

XEXP-A owner start: 2026-12-08

Source directories (local): one text file for each SELECT document, built from the export in force. 127 of the 128 SELECT documents have chunks there; one SELECT file name has only `deleted` rows in the documents table and no chunk in the export, so no item can be drafted from it (ceiling 1,524 at 12 items a document; the request of 567 fits). The document-to-group map of the split record's manifest was not among the restored inputs, so the 127 documents are run as 16 batches in the order of the SELECT list (15 of 8, 1 of 7), not by ATC group; every batch holds SELECT documents only, and the batch changes no item rule (G28-4 splits by document role; the tool label follows the item id).

source: groups=16 documents=127 sha256 bebfdf347bf1adb5c50ffa6cd2a30269246dd8422993213bdb9dcd1c3df5e9eb

Basis of the step 2 estimate: the local cl100k count of the 127 source files (1861507 tokens) plus about 0.13 million tokens of prompt overhead in about 128 calls, and about 500 output tokens for each of the 567 requested items, at USD 2.00 and 10.00 a million (`claude-sonnet-5`, plain requests, no batch discount), 6.84, plus 30 percent. It is uncertain: the draft tool has no spending limit, so the session sums the provider's reported usage after each batch and starts no batch that would bring the generation above USD 15.00.

XEXP-A step 2 estimate: $8.89 (model call; anthropic; items=567; uncertain; no site change; run=generate)

The generation ran on 2026-12-08 from 22:17Z: 16 runs of the draft tool (Claude drafter only, the registered configuration, the client from the route of `--eval-anthropic-key`, wrapped only to sum the usage each answer reports), 100 calls, every answer from `claude-sonnet-5` with stop reason `tool_use`. Reported usage 2935192 input and 157632 output tokens, USD 7.4467 at USD 2.00 and 10.00 a million, inside the estimate and the limit of USD 15.00. Requested 567 (36 or 35 a batch); the tool wrote 435 items, rejected 72 proposals or batch replies (a category not requested 43, an item failing the schema 14, a batch reply without an items list 12, a quote not found verbatim 3; counts from the tool's own summary lines) and skipped 2 duplicate questions.

XEXP-A step 2 actual: $7.45
drafted: requested=567 written=435 rejected by the tool=72

Conversion and checks (local, no call; G28-3). The script (private, sha256 1f1eeb79908674fadbf98bd760ba031060b0a7f283591a113a632fc7ed81a2cb) removed the added `.txt` suffix from the 437 evidence document names and changed nothing else (converted file sha256 `5faa413b23c720d50eb8ef36178a71ee134626cfe91ebfed9853b59241e44e78`, private). The source-role count is over evidence spans. The leakage check maps the bundle's 284 training documents to eval files by chunk text, as `leakage_check.py` does, and compares them, the train list and the `VERDICT` list with every evidence document. Near-duplicates: character 3-gram Jaccard at 0.85 over the dev items in file order, against golden v1's 476 questions, the new items kept before, and the bundle's 15588 kept training queries.

new items source roles: select=437 other=0
leakage (new items): training documents in evidence=0 train list in evidence=0 verdict documents in evidence=0
tool labels: dev=296 test=139
reserve (tool label test): items=139 unjudged
near-duplicates dropped: against v1=0 among new=3 against training queries=0

The reserve shares documents with the dev items (both drafted from the same SELECT documents); it stays unread and unjudged. Kept dev items: 293 (234 answerable, 59 no-answer). With the measured keep rate of plan 08.1-27 (0.934), about 219 new answerable items would be kept: 247 + 219 = 466, below the target in force of 500 by about 34. The plan's top-up round (「补出一轮题，上限 __」) can close the gap after the review; USD 7.55 of the generation limit is left.

## Generation repeated after the lost outputs (2026-12-08)

At the session restart of about 23:10Z the container was replaced and every git-ignored private file went with it, among them the 435 items written by step 2 (converted file `5faa413b…`), which had not been uploaded: the session had no write route to the bucket then. The counts and check lines above describe that lost file. The owner gave a write route (12 signed upload slots under `medical/phase-08.1/review/v2/`, tested at 23:15Z) and typed in this executing session on 2026-12-08: 「重新生成新题，上限 7.55」, the generation limit left (USD 15.00 less the 7.45 spent). The repeat runs the same registered configuration on the same 127 source files (same character count, 6884833) with the same batches and requests; after every batch the outputs (items, split manifest, usage ledger) and the scripts are packed and uploaded to the slots, the hashes go to the operations log, and a failed upload stops the run before the next paid call. The items will differ from the lost ones (a new draw), so the conversion, check, reserve and near-duplicate lines are written again below for the new file; the lines above stay as written for the record of what was spent.

Basis of the repeat estimate: the first run's reported usage (2935192 input and 157632 output tokens, USD 7.45) for the same requests, uncertain; the runner stops before a batch when the spend of the repeat plus USD 0.80 would pass USD 7.55, so the repeat may write fewer than 435 items.

The repeat ran on 2026-12-08 from 23:18Z to about 23:45Z: 16 runs of the draft tool as in step 2, 100 calls, every answer from `claude-sonnet-5` with stop reason `tool_use`, reported usage 2935192 input and 157628 output tokens, USD 7.4467. The runner held back the last batch at first, because its fixed allowance of USD 0.80 a batch would have crossed USD 7.55 after 15 batches (USD 6.88). The last batch was then started with an allowance of USD 0.62 (its measured cost in the first run, USD 0.57, plus 10 percent) and cost USD 0.57, so the repeat stays inside the owner's limit of USD 7.55. Requested 567; the tool wrote 437 items, rejected 71 proposals or batch replies and skipped 5 duplicate questions. After every batch the outputs and the scripts were uploaded as one tar to slot `slot01.bin` (overwritten; 16 uploads, each answered 200); the last tar, holding all 437 items, has sha256 `62670b2a46ee5ea80f21ceabc055493d3ee23c3371fb3e1d0126f98b733fe71d` (419840 bytes).

Generation spend of label XEXP-A: USD 7.45 (lost run) + USD 7.45 (repeat) = USD 14.90 of the registered generation limit of USD 15.00.

Conversion and checks of the repeat's file (local, no call; the same script, now committed as `eval-medical/phase-08.1/scripts/plan28_convert_check.py`): 438 evidence document names lost the added `.txt` suffix and nothing else changed (converted file sha256 `ad82a425c453d8ffbcfedd2ea0047201c7443c7967c2db9cdfee4146c7e3dff5`, private, uploaded). These lines replace, for the review, the check lines written above for the lost file:

new items source roles: select=438 other=0 (repeat)
leakage (new items): training documents in evidence=0 train list in evidence=0 verdict documents in evidence=0 (repeat)
tool labels: dev=309 test=128 (repeat)
reserve (tool label test): items=128 unjudged (repeat)
near-duplicates dropped: against v1=0 among new=2 against training queries=0 (repeat)

Kept dev items: 307 (244 answerable, 63 no-answer). With the keep rate 0.934 about 228 new answerable items would be kept: 247 + 228 = 475, below the target in force of 500 by about 25. USD 0.10 of the generation limit is left, so no top-up generation fits the registered limit; a top-up needs a new owner limit.

## Candidates (labels XEXP-V, steps 1 and 2)

The owner typed 「开始取新题候选段落，上限 2」 in this executing session on 2026-12-08 (cap XEXP-V USD 2.00, as approved). Inputs restored from the owner's vector archive (7 parts, joined sha256 `60e5cd68…`): `memory/vectors.v1/` (`M10.jsonl` `2a2be4d2…`, `default-q.jsonl.gz` checked against its SHA256SUMS) and `review/inputs/vectors-add/` (`M10.jsonl` `0ecdfc5c…`), each part checked against its SHA256SUMS. Prices read again on the provider's page on 2026-12-08: `rerank-3` USD 0.05 and `voyage-4-large` USD 0.12 a million tokens, unchanged; the router embedding (USD 0.02) is below a cent at this size. Scripts `embed_pass.py`, `pools.py`, `rerank.py`, `mem_common.py` of `ops/orchestrator-briefs`, unchanged. The items are the repeat's 309 dev items (246 answerable, 63 no-answer, the 2 near-duplicates included; `prepare` drops them).

XEXP-V owner start: 2026-12-08

Basis of the step 1 estimate: the local count of `embed_pass.py --mode questions --dry-count` for both item sets: 309 questions, 8063 cl100k tokens for each of the default model (router, rows E4 and E3) and M10 (row E1), USD 0.0011 raw, plus 30 percent, rounded up to the cent per set.

XEXP-V step 1 estimate: $0.02 (model call; e4+e3+e1; items=309; certain; no site change; run=cand-embed)

The step made 4 calls (two a set: router 309 questions, Voyage 309 questions); reported usage times the unit prices USD 0.0011.

XEXP-V step 1 actual: $0.01

The fused pools of the default model and of M10 for the 309 dev items were built locally by `pools.py` unchanged on the export in force (BM25 and one dense ranking, 200 per leg, reciprocal rank fusion k 60, 100 kept; private). Its recall figures read 0 for these items because their evidence names documents by file key and not by id; they are report-only and change no list.

Basis of the step 2 estimate: `pools.py`'s count of the rerank requests, `rerank-3` at depth 50 on both pools for every item: 618 requests, 13342685 cl100k tokens, times USD 0.05 a million, 0.6671, plus 30 percent, rounded up to the cent. With step 1 the label stays at USD 0.88 of its cap of USD 2.00.

XEXP-V step 2 estimate: $0.87 (model call; e1; items=309; certain; no site change; run=cand-rerank)

The step made 618 requests (492 for the answerable items, 126 for the no-answer items), none refused or repeated; reported tokens times USD 0.05 a million, USD 0.6782, inside the estimate and the cap. The reranked lists (private, uploaded): default 309 items sha256 `13fdadbc9f21a85def5b3641f0271579475616aac471691f9678dc0b8f787f9a`, M10 309 items sha256 `3fc96271ace542d788bf0347d90b50d4b9f6b07004ef7fc12c9fcdf0e096199c`. These lists are kept: plan 08.1-29 reads them again and pays nothing for these two arms.

XEXP-V step 2 actual: $0.68

Label XEXP-V actual lines: USD 0.69 of the cap USD 2.00.

Packets (local, no call). The export in force carries no file key, and the new items name their evidence documents by file key only, so a keyed copy of the export was written (each row's `document` from the documents table; 7485 rows of the addition documents have no row there and stay unkeyed, none of them a SELECT document; private, sha256 `5551c660…`; script `eval-medical/phase-08.1/scripts/plan28_augment_export.py`). The lexical leg was written by `lexical_list.py` for both item sets (BM25 depth 50). Then `python -m rag_eval.golden_review prepare --only-split dev` ran with the registered configuration, the keyed export, the two reranked lists as pools `default` and `m10`, the lexical list, and `--near-dup-against` golden v1 (the training-query comparison above found no near-duplicate, so it is not repeated here). Run directory `eval/golden/private/medical/review/v2/run/` (git-ignored, uploaded).

packets (new): items=309 answerable=244 no-answer=63 mechanical=2 sha256 3f3d6e0e3bc466c8f1b4f5c834193dbd35982c24d026ee11bef65402ed9609ca

The 2 mechanical rows are the two near-duplicates among the new items; no quote was missing.

## Review of the new items (XEXP-A step 3, XEXP-R step 1)

The owner typed in this executing session 「开始交叉审阅新题，Fable 上限 37，Opus 上限 19，Gemini 上限 22」 (2026-12-08), and on 2026-12-09 ruled that the run goes on without new upload slots: after each judge's results, a slim file (item id, judge, model, verdict label, score, cost; no question, passage, answer or reason) is committed to this branch and pushed, and a failed push stops the paid calls; the full outputs stay local and are listed at the end.

XEXP-R owner start: 2026-12-08

Basis (G27-3): the measured cost per judged item of plan 08.1-27 (`measured cost per judged item:` above) times the 307 packets: J-A 0.0342 x 307 = 10.50, J-B 0.0153 x 307 = 4.70, together 15.20; J-G 0.0189 x 307 = 5.80. `certain`: measured costs, and each command stops at its judge's cumulative limit (J-A 37.00, J-B 19.00, J-G 22.00), which also bounds repeated attempts (G27-5, at most 3). Label XEXP-A after this step: 14.90 + 15.20 = 30.10 of 78.00; XEXP-R 5.80 of 22.00.

XEXP-A step 3 estimate: $15.20 (model call; anthropic; items=307; certain; no site change; run=judge-ab)
XEXP-R step 1 estimate: $5.80 (model call; e4+e13; items=307; certain; no site change; run=judge-g)

The run of J-A and J-B (2026-12-09, 09:46Z to about 10:00Z): the tool sends one batch a command, sized to the output ceiling it reserves (16000 tokens a request) inside the judge's remaining limit, so each judge took several commands: J-A 109, 97, 85 and 16 requests (one request errored on the first pass and was answered on its second attempt), J-B 112, 102, 92 and 1. Every packet has a valid verdict of both. The tool's charge at the registered prices and the batch share, from the usage the batches report: J-A 11.3534 (0.0370 a judged item), J-B 4.9251 (0.0160), 16.2785 in all, above the estimate of 15.20 (J-A's cost per item is higher than plan 08.1-27's 0.0342) and inside both judges' limits. After each command the judge's slim verdicts were committed and pushed (`eval/reports/phase-08.1-live/28-review/J-A.slim.jsonl`, `J-B.slim.jsonl`: item id, judge, model, attempt, round, labels, cost).

XEXP-A step 3 actual: $16.28

The run of J-G (2026-12-09, 09:46:01Z to 10:40:48Z): 308 requests for the 307 packets, 307 verdicts, 1 attempt failed and was sent again (G27-5). Router-reported cost 6.1963 (the tool's charge at the registered prices 6.3012); output tokens 269641. Slim verdicts and the router's per-request costs committed (`J-G.slim.jsonl`, `J-G.router-cost.jsonl`).

XEXP-R step 1 actual: $6.20

Consensus (local, no call; rule U, `consensus` of the tool unchanged): consensus keep 196 (165 answerable, 31 no-answer), consensus drop 62, mixed 49, mechanical drop 2.

judge agreement (new): all accept=196 all reject=62 mixed=49 incomplete=0
judge accept rate (new): J-A=0.723 J-B=0.717 J-G=0.730
judge pair agreement (new): J-A/J-B kappa=0.89 J-A/J-G kappa=0.64 J-B/J-G kappa=0.67

The accept rates are far below plan 08.1-27's (keep rate 0.934): about one new item in four is rejected by each judge. Before the 49 mixed items are decided, the reviewed selection population would hold 247 + 165 = 412 answerable items; at plan 08.1-27's machine accept rate on mixed items (0.571) about 20 more, so about 430 against the target in force of 500. Label XEXP-A: 14.90 + 16.28 = 31.18 of 78.00; XEXP-R 6.20 of 22.00.

## Machine adjudication of the mixed items (paragraph 53 part B, paragraph 54; plan 08.1-28 "State since gates amendment paragraph 53")

owner queue (new): items=99 audit=40 mixed=49 incomplete=0 drop sample=10
queue (new): sha256 8265f1f4284eeb237ce06f6197a347726161d192f24f22c9b7170d52e12d7505 (`golden_review queue`, local, no call; page written locally, not uploaded: no upload URL)

Owner phrase (2026-12-09, this session): 「开始机器裁决 49 道分歧题，上限 5 美元」. No owner decisions file exists (the owner read nothing first); audit items are not sent.

adjudication scripts commit: 7f851be429f7bc76c262091a0d44e3f6761cea6b
machine adjudication script sha256: f34524de541ec753ee5c08305c580a03f56af2ac09c6ea92f0b2c8e55dd97123
machine adjudication instruction sha256: 39ea25b4201dce72664073f432c547b93e5bdcaa6e4a59a2daaac3959425bd41

The script is `machine_adjudicate.py` of `ops/orchestrator-briefs` (`db323d7f`) with one change: its pin names gates commit `7c39cd00` (the record's last `gates commit:` line) in place of `f694c327`. Between the two commits the gates file gains only paragraphs 55 and 56, which change no rule of the script; instruction and schema are unchanged (the same correction as `db323d7f` for plan 08.1-27).

Deviation (step number): plan 08.1-28 places the adjudication inside cap `XEXP-A` without a step number, and steps 1 to 7 of `XEXP-A` are taken by other runs; the lines below carry the key `XEXP-A adjudicate` in place of a step number. The script prints its own key `XREV-A step 7` and the basis 0.0340 of plan 08.1-27; the estimate below uses this plan's rule, J-A's measured 0.0370 a packet.

XEXP-A adjudicate estimate: $2.36 (model call; e11; items=49; certain; no site change; run=adjudicate) — 49 requests at 1.3 times 0.0370; upper bound 7.25 (49 at 0.074, every request repeated once), above the owner's limit of 5.00, which the script enforces before each batch (exit 3). Script dry run: requests=49, reservation 2.18.
adjudication: machine (claude-fable-5-2; Message Batches; mixed items only; owner decisions first; no human review; owner decision D-59)
The adjudicator is J-A's model: it is no independent check.

The run (2026-12-09): credential check of the script (free model list) showed the organization ending f56e72, the one the owner confirmed; first pass one batch of 49 requests (48 choices, 1 reply cut at the bound), technical second pass one batch of 1 request (`max_tokens` 2,000), which gave its choice. No refusal, no skip among the mixed items.

XEXP-A adjudicate actual: $0.70
decisions by source: owner=0 machine=49 skip=50
machine choices (new, mixed items): accept=20 fix=14 drop=15 (answerable: accept=19 fix=14 drop=1; no-answer: accept=1 drop=14)
merged decisions file (local, not uploaded: no upload URL): decisions-machine-8265f1f4-f4242bc516d9.json sha256 f4242bc516d988f71cfde66bc64f8c81654a6ebd36e4621fdc1375b18db58578 decisions=99 (the 50 skips are the audit items, never sent)

Slim choices committed (`28-review/adjudication.slim.jsonl`: item id, model, attempt, outcome, choice, the judge and index of the chosen correction, cost). With the 19 accepted answerable items the reviewed selection population would hold 412 + 19 = 431 answerable items, and 445 if all 14 fixes pass the fix round (phrase 「开始复评新题修正题」), against the target of 500. Label XEXP-A: 31.18 + 0.70 = 31.88 of 78.00.

## The fix round (owner phrase 「开始复评新题修正题」, 2026-12-09; XEXP-A step 5, XEXP-R step 2)

`decide` (local, no call) imported the merged decisions file unchanged: fixes 14, fix packets 14, refused fixes 0, stale decisions 0. The decisions file is local only (no upload URL).

XEXP-A step 5 estimate: $0.75 (model call; e11; items=14; certain; no site change; run=fix-a)

Basis: J-A plus J-B at this plan's measured USD 0.0530 a judged item (16.2785 / 307), 14 fixed items, 0.742, rounded up 0.75. J-A's cumulative charge so far 11.3534 of 37.00, J-B's 4.9251 of 19.00.

XEXP-R step 2 estimate: $0.29 (model call; e4+e13; items=14; certain; no site change; run=fix-r)

Basis: J-G at this plan's measured USD 0.0202 a judged item (6.20 / 307), 14 fixed items, 0.283, rounded up 0.29. Label XEXP-R so far 6.20 of 22.00.

## Free check of the shortfall (owner request, 2026-12-09; local arithmetic, no call, no rule changed)

On G28-6's own basis (standard deviation of an item's paired difference 0.166, two-sided 5 percent, power 80 percent; the formula reproduces the note's figure of 0.020 at 700 items with design effect 1.25), the smallest true difference shown and the half-width of the 95 percent interval:

- 500 items at the planning design effect 1.25 (the precision the target was set for): 0.0233, half-width 0.0163
- 500 items at the measured 0.92: 0.0199, half-width 0.0140
- 431 items at the measured 0.92: 0.0215, half-width 0.0150
- 445 items at the measured 0.92: 0.0211, half-width 0.0148

With the measured design effect, 431 answerable items are more precise than the 500 at 1.25 that G28-6 planned for; they match it as long as the true design effect is at most 1.08 (431 x 1.25 / 500), or 1.11 for 445 items. Limits of this check: 0.166 comes from the 266 items of step 11 and 0.92 from their 92 documents, not from the new items, and the measured design effect carries its own sampling error. G28-7 lets a measured value only raise the target, so stopping below 500 needs a gates paragraph and the owner's word; this check decides nothing.

The fix round (2026-12-09): J-A one batch of 14 (`msgbatch_01CCYid4ow88KseE3cirEPGy`), J-B one batch of 14 (`msgbatch_01GgZA5UyGuw86uUSk9KLS4e`), J-G 14 router requests, each `judge --fixes` with the registered configuration; 42 verdicts, no error, no repeat. J-A and J-B accepted all 14 fixed items, J-G accepted 13 and rejected 1, so 13 fixes keep their item and 1 drops it (G27-7). Slim verdicts committed (`28-review/fix-J-A.slim.jsonl`, `fix-J-B.slim.jsonl`, `fix-J-G.slim.jsonl`, `fix-J-G.router-cost.jsonl`).

XEXP-A step 5 actual: $0.76

J-A 0.5214 plus J-B 0.2340 at the registered prices and the batch share, 0.7554, rounded up; above the estimate of 0.75 by 0.01, inside J-A's limit (11.8748 of 37.00 cumulative) and J-B's (5.1592 of 19.00).

XEXP-R step 2 actual: $0.28

The router-reported costs of the 14 responses, 0.2795 (the tool's own charge the same), rounded up; J-G cumulative 6.5807 of 22.00.

`assemble` (local, no call):

new items reviewed: items=309 kept consensus=196 kept owner=20 kept fixed=13 dropped consensus=62 dropped owner=15 dropped fix=1 undecided=0 mechanical=2
owner decisions (new): accept=20 fix=14 drop=15 skip=50 undecided=0 minutes=not stated (merged file, every choice by the machine; the key's `owner` reads the merged file, paragraph 53 B5)
cross-review audit (new): incomplete rejected=0 decided=0 shown=40 needed=30 wilson=n/a
consensus drop audit (new): incomplete accepted=0 decided=0 shown=10 needed=8
same-vendor judges correlated (new): yes
reviewed new items (local): items=229 answerable=197 no-answer=32 sha256 d877f711684f130e94bf9d585c836754de532c0c506abe9351ce1446916c80bb
quotas (new): no-answer share=0.140 multi-evidence share=0.244
quota shortfall: none

Both audits read `incomplete`, the expected state without an owner reading (paragraph 53, B3). Both quotas of G28-5 are met, so the plan's top-up round is not open. The reviewed selection population would hold 247 + 197 = 444 answerable items against the target in force of 500 (shortfall 56); see the free check above (444 items at the measured design effect: smallest true difference 0.0211, against 0.0233 for 500 items at 1.25). Labels: XEXP-A 31.88 + 0.76 = 32.64 of 78.00; XEXP-R 6.20 + 0.28 = 6.48 of 22.00; XEXP-V 0.69 of 2.00. Nothing of this section is uploaded (no upload URL); `golden v2r` is not frozen (G28-8 waits for the owner's decision on the shortfall).

## The owner's decision on the shortfall (2026-12-09)

The owner, in this session, after the free check: "Fermiamoci a 444, 接受 444 道可答题，不再补题，按门槛文件写一段说明后继续。" Gates paragraph 57 registers it: no further generation, `golden v2r` frozen with the 444 answerable items, the target of 500 unchanged, the shortfall a line.

gates commit: c905fc0aad1b480eb6cc63bc662707fef0c0f8db
gates file sha256: ac0dbf4a25584980e92c2c04ecd07be0f822dd3afc5bc1131653dd77ea5bd4c3
SHA256SUMS sha256: 47060533d33fa4684ba42eb0b07671bf0854ff919b892bd9460b19b9b70eaa26

The freeze (G28-8) waits for one input: `golden v1r` (`review/golden-v1r/golden-v1r-655d8142.jsonl`, sha256 `655d8142…`) was read on 2026-12-08 at 21:40Z and lost with the container restart; the archive restored afterwards does not hold it. A signed download URL made by the owner is needed (a free read); the join, `golden_set bump`, the freeze lines, the spend lines and the uploads follow it.

## The lost review files and the owner's rule F2 (2026-12-17)

A new session (`session_01Jf64a2GA6bD4dkzZm11VFP`, branch `exec/08.1-28` from `exec/08.1-28-r` @79b46c60) found that the private run directory of the review was lost with the container of 2026-12-09. These files were never uploaded:
- the full verdicts;
- the queue `8265f1f4…`;
- the merged decisions file `f4242bc5…`;
- the fix packets;
- `reviewed new items (local)` `d877f711…`.

The last tar in `review/v2/slot01.bin` is `2fe9c937…`, written after the packets. The 14 corrections the adjudicator chose (J-A 7, J-B 6, J-G 1) cannot be recovered:
- the router keeps no copy of the J-G correction;
- the Claude corrections sit in the 2026-12-09 batch results of the Anthropic organization ending `f56e72`, while `MYRAG_EVAL_ANTHROPIC_KEY` now holds a key of the organization ending `346499`. With that key every batch answers 404 and the batch list is empty. These read-only requests created no message and charged nothing.

The owner, in this session on 2026-12-17: "Use rule F2". Gates paragraph 69 (58 on the plan branch, renumbered at the merge) registers it: the 13 items a fix kept are dropped, with no model call.

new items reviewed (F2): items=309 kept consensus=196 kept owner=20 kept fixed=0 dropped consensus=62 dropped owner=15 dropped fix=14 undecided=0 mechanical=2
reviewed new items (expected, F2): items=216 answerable=184 no-answer=32 (from the slim consensus and choices of 79b46c60; the file and its hash follow the rebuild)

The reviewed selection population would hold 247 + 184 = 431 answerable items against the target in force of 500 (shortfall 69). On G28-6's basis that is a smallest true difference of 0.0215 at the measured design effect 0.92 (free check above).

gates commit: c12733560b38fc569a0c29ee6c80afb3b383068f
gates file sha256: f6077983b0a8532507928a8fa5ad24b7a66350c122c7c886869c055b9f2834bb
SHA256SUMS sha256: 47060533d33fa4684ba42eb0b07671bf0854ff919b892bd9460b19b9b70eaa26

The rebuild and the freeze wait for two owner-made signed download URLs (free reads):
- `eval-artifacts/medical/phase-08.1/review/v2/slot01.bin`, tar sha256 `2fe9c937…`, which holds the packets;
- `eval-artifacts/medical/phase-08.1/review/golden-v1r/golden-v1r-655d8142.jsonl`, sha256 `655d8142…`.

## The rebuild under F2 (2026-12-17)

Session `session_01X342smdEHDyCondQo6U7mq` read both objects through owner-made signed download URLs (operations log); each sha256 equals its expected value (`slot01.bin` tar `2fe9c937…`, `golden-v1r-655d8142.jsonl` `655d8142…`). No model call; spend today USD 0.

Check of the merged decisions file (local, no call): rebuilt from the packets of the tar, the slim consensus and the slim verdicts and adjudication of 79b46c60, the registered review configuration (audit seed 20261202: keep audit 40, drop audit 10), the queue order of `consensus.queue_order` and the file form of `machine_adjudicate.py write_merged`. decisions=99 (skip 50, accept 20, drop 15, fix 14); sha256 f4242bc516d988f71cfde66bc64f8c81654a6ebd36e4621fdc1375b18db58578, equal to the file of 2026-12-09.

The kept file was built as `assemble` builds it: the source lines of the drafted golden file in the tar (`new-items.converted.jsonl`, sha256 `ad82a425…`, the file prepare read), in source order, for the 196 consensus keeps and the 20 accepted items. Each kept line was checked against its packet (question and expected answer equal). Private, not committed.

reviewed new items (rebuilt, F2): items=216 answerable=184 no-answer=32 sha256 d61a35d042d814d448e249c7dd3306f931d691e08a331a03638bfb004f59c6bb
quotas (new, F2): no-answer share=0.148 multi-evidence share=0.239
quota shortfall: none

## Freeze of golden v2r (G28-8; 2026-12-17)

Local, no call. `golden v1r` (299 items) and the 216 kept new items were joined into one private file (v1r lines first, then the new items in source order); no id stands twice, and every one of the 515 lines reads provenance `claude_draft`, review status `draft` and tool label `dev`. Then `python -m rag_eval.golden_set bump --golden golden-v2r-ecf184f4.jsonl --manifest manifest-v2r.json --set-id medical-v2r` (manifest_sha256 `50002e922ec61463b17174e419427b211eeaf200c727738ee42cfc0471403303`; 515 active, 0 stale, 0 retired). Scripts: `eval-medical/phase-08.1/scripts/plan28_f2_rebuild_merged.py`, `plan28_f2_rebuild_kept.py`, `plan28_f2_join.py`.

golden v2r: items=515 sha256 ecf184f402f78ee22aa67ee1cd966dc3efc5064ab81d56219b327106c113c60c
golden-set manifest v2r: version 1 sha256 1a98b6b112e66c482d20147f009df5404c35c7cebfc0b2e3ac6676704c57a48c
reviewed selection population v2r: items=515 answerable=431 no-answer=84 from v1r=299 new=216
target reached: no (431 of 500)
target shortfall accepted by the owner (2026-12-17): 69 (paragraphs 57 and 69)
results: provisional (no reviewer)

The manifest line gives the file's sha256; the manifest's own `manifest_sha256` field is `50002e92…`. The audits of both plans read `incomplete` (no owner reading), so the results stay provisional. The F2 ledger (ids, consensus class and status only; sha256 `8ac404a52246fa3799fddc402b310fe1a81695b3ff0b035e9a1ba5557a7758c4`) replaces the lost ledger of the new items: kept consensus 196, kept owner 20, dropped consensus 62, dropped owner 15, dropped fix 14, mechanical 2. The reserve (tool label `test`) is in `new-items.converted.jsonl` inside `slot01.bin` (tar `2fe9c937…`), already in the bucket.

XEXP-A spend: $32.64
XEXP-R spend: $6.48
XEXP-V spend: $0.69

`XEXP-A spend` is the sum of the two generation runs (7.45 each, the first lost with the container of 2026-12-08), the review batches (16.28), the adjudication (0.70) and the fix round (0.76), each rounded up to the cent, under its cap of 78.00. `XEXP-R spend` is J-G's router-reported cost of the first round (6.20) and the fix round (0.28), under 22.00. `XEXP-V spend` is steps 1 and 2 (0.01, 0.68), under 2.00. Nothing was spent on 2026-12-17.

Waiting on the owner: signed upload URLs for the freeze outputs, and the answer on `MYRAG_EVAL_ANTHROPIC_KEY` (the line `anthropic credential removal: confirmed|kept by the owner (<date>)`). `enlargement recorded` follows both.

## The Anthropic credential (2026-12-18)

Owner decision relayed by the orchestrator: owner, 2026-12-18T07:35Z, in session `session_01X342shLsAZx6PYph2vA7hc` (a typed message from the owner's phone, checked in that session's transcript by this session): "你的建议是什么？按照你的建议执行。所有的子任务都是这样。" The orchestrator's recommendation it approves: keep `MYRAG_EVAL_ANTHROPIC_KEY`. The variable is not changed; it holds a key of the organization ending `346499`, which plan 08.1-28 never used for a billed call.

anthropic credential removal: kept by the owner (2026-12-18)

## Uploads (R0-11; 2026-12-18)

Through the proxy's storage credential for the medical project (saved by the owner on 2026-12-18; no signed URL, no service-role variable), each as one POST with `x-upsert: false` under `eval-artifacts/medical/phase-08.1/review/golden-v2r/`, one row each in `operations-08.1-28.md`; every object was read back and its sha256 equals the row:
- `golden-v2r-ecf184f4.jsonl` (`ecf184f4…`)
- `manifest-v2r-1a98b6b1.json` (`1a98b6b1…`)
- `new-items-reviewed-f2-d61a35d0.jsonl` (`d61a35d0…`)
- `ledger-f2-8ac404a5.jsonl` (`8ac404a5…`)
- `decisions-machine-8265f1f4-f4242bc516d9.json` (`f4242bc5…`)

The reserve and the packets are in `review/v2/slot01.bin` (tar `2fe9c937…`), already in the bucket. No report file of `assemble` exists for the F2 set (the run directory was lost); this record and the F2 ledger stand for it.

enlargement recorded
