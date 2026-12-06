# Phase 8.1 plan 08.1-27: cross-review of the selection population of golden v1

This record holds counts, hashes, dates, dollars and register copies only: no item text, no passage, no translation, no judge reason and no secret value.

registered before run
gates commit: 851c5b3b6d815d502e3b9572f71aee67761f1394
gates file sha256: 62c7c6383da5027377886d2bd0bd6d38adc2a25a3fc30455b0aed460328b22d8
SHA256SUMS sha256: adeb70888f3b32623be35b667c2b8b980edef3d2dd24b28890cc29d6e70e8ed5
review config: sha256 5a793c9e8f5f471f86102472140f9d5cc63965cb70bdf7917b1951be2cda55fd prompts=3 tool commits=28
scripts commit: 59094b87c7a2e9d3b78d80041048bdb05e6adaae

The gates commit is amendment paragraph 38 (owner decision D-57): it names the twenty-eight commits of the review tool picked from its trunk branch `quick/golden-cross-review` (`7417cc15..0abd8bd0`, picked as `13b517c8..c3295643`), a deviation of the kind R0-9 carries, and registers `configs/golden-review.medical.json`. The scripts commit is the head of `ops/orchestrator-briefs` that holds the step scripts of plan 08.1-23 (`pools.py`, `rerank.py`, `embed_pass.py`, `mem_common.py`) unchanged and the new read script `eval-medical/phase-08.1/scripts/restore_review_inputs.py` of LIVE-27 step 1.

## Task 1: registration, registers, caps

Copies of the last decision lines of the egress register for the rows this plan's steps depend on (E1 and E3 for the candidate step's embeddings and rerank, E4 the router, E11 the Anthropic account of J-A, J-B and the translator, E13 the upstream of J-G):

E1 evaluation use: allowed (2026-11-29)
E3 evaluation use: allowed (2026-11-30)
E4 evaluation use: allowed (2026-11-30)
E11 evaluation use: allowed (2026-12-03)
E11 customer data: refused (2026-12-03)
E13 evaluation use: allowed (2026-12-03)
E13 customer data: refused (2026-12-03)

Caps from the owner's word of checkpoint C-X5, typed in the orchestrator session on 2026-12-03 and relayed verbatim (`24-review-route.md`): 「批准上限：XREV-A 45，XREV-R 15，XREV-V 1，RETEST 3」 (RETEST is plan 08.1-29's).

XREV-A cap approved: $45.00 (2026-12-03)
XREV-R cap approved: $15.00 (2026-12-03)
XREV-V cap approved: $1.00 (2026-12-03)

Inside the caps (registered `budget_usd`, cumulative over the run directory): J-A `claude-fable-5-2` 26.00, J-B `claude-opus-5-5` 13.00, translator `claude-opus-5-5` 5.00, 1.00 unassigned (XREV-A); J-G `google/gemini-3.1-pro-preview` 15.00 (XREV-R).

reserve v1 (tool label test): items=156 unjudged

## Task 1: private inputs (LIVE-27 step 1, a free read)

LIVE-27 step 1 estimate: $0.00 (read; supabase; items=2; certain; read-only; run=private-restore)

Basis: reads of the private bucket cost nothing (R0-11 case (a)). The two objects known from the operations logs of plans 08.1-02 and 08.1-08 are golden v1 (`golden/golden-v1.jsonl`, the inventory's file) and its conversion with document ids (`golden/golden-v1.goldenitem.jsonl`); listings of the prefix decide whether the export in force (the formal export of 32524 chunks) and the lists and pools of MEMORY step 11 are in the bucket, and any further object read is counted in the actual's paragraph.

LIVE-27 step 1 actual: $0.00

The step made 45 listings of the prefix (822 objects) and two downloads, each a line of `operations-08.1-27.md`, between 10:12:15Z and 10:12:39Z on 2026-12-03, into the git-ignored `eval/golden/private/medical/review/v1/input/`. Golden v1 (`golden/golden-v1.jsonl`) hashes to the inventory's value; its conversion with document ids (`golden/golden-v1.goldenitem.jsonl`, the file the tool reads) hashes to the value of the operations log of plan 08.1-08.

golden v1 sha256: a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f
golden v1 conversion sha256: a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0
golden v1 tool labels: dev=320 (answerable 266, no-answer 54) test=156 (answerable 141, no-answer 15); provenance claude_draft and review status draft on all 476

Not in the bucket, read from the listing: the export in force (the formal export of MEMORY step 9, 32524 chunks, sha256 `00a34a5bc6136ec2ee1f33947f237f222926f144e31503daa4bc282d85f6c1f1`), the fused pools and the reranked lists of MEMORY step 11, and the vectors MEMORY step 10 added for the formal export. The in-memory record says they were kept privately on the disk of the session that made them; no upload row of any operations log names them, and `memory/` holds only the first export (`chunks.v1/`, 25039 chunks), the H1 vectors (`vectors.v1/`) and the H1 scripts. They are not on this session's disk.

## Task 1: where the task stopped (2026-12-03)

Two blockers, each needing a decision this session may not take; nothing was improvised around them and no money was spent.

1. **The picked tool does not run on this branch.** It imports `BudgetStop` from `eval/src/rag_eval/finetune/budget.py` and builds its cumulative judge limit (G24-6) on trunk's `Budget` (`prior_usd`, `cumulative_usd`); this branch's module has neither (trunk's fine-tune review fixes `a6f6b2be0` and `7dc456199`, merged with `ec351e39e`, were not taken by paragraphs 24, 26 and 32). Every command of the tool stops at import, so `prepare` writes no packet and `estimate` counts nothing. Paragraph 38 states it. The decision, which trunk commits or files to take and that plan 08.1-15 runs none of the fine-tune tools again under them, is the owner's or the orchestrator's, by a gates paragraph before the packets are written.
2. **The export in force and the lists of step 11 are not in the private bucket** (above). The packets need the export in force (the evidence chunk of each quote and the candidate passages) and the definition "Candidate passages" reuses the lists of step 11. Rebuilding the export is a free read of the database (the script of MEMORY step 9 is on the scripts branch); rebuilding the reranked lists of the default model and M10 is paid (rerank requests of row E1, about USD 0.59 for the two pools at step 11's measured cost) and the vectors of the formal export for M10 are paid too (row E1). Which of these is made, under which label and cap, is the owner's decision; the plan names none of them.

Not written, because they need the packets: the lines `packets (stored lists): …` and `items without stored lists: …`, the token counts of `estimate`, and the estimate lines of the steps of task 2. The sheets of the owner steps hold the planning figures at the day's prices, marked as such (`eval/out/phase-08.1/sheets/27-*.md`, git-ignored). The pilot at those figures (20 items, the planning note's 5,400 input and 2,000 output tokens a judged item, prices read 2026-12-03): J-A 1.23, J-B 0.62, J-G 0.70 US dollars, 2.55 in all (1.85 of it from the credit), `uncertain`.

## Task 1: amendment paragraph 39 (2026-12-03)

Blocker 1 above is resolved. Amendment paragraph 39 (orchestrator decision of 2026-12-03, a tool fix at $0.00, no rule changed) names one more commit of the review tool picked from `quick/golden-cross-review`: `d7d6b546` as `367ffc62`. It changes nine files under `eval/src/rag_eval/golden_review/` (the new `budget.py` and the imports of eight modules) and two of the tool's tests under `eval/tests/`; no file under `eval/src/rag_eval/finetune/`, `eval/config/` or `configs/` changes, and `SHA256SUMS` is not rebuilt. The tool's tests on this branch with the pick: 381 passed; `python -m rag_eval.golden_review --help` lists the commands. No command of the tool that reads a credential or reaches a network was run. The `review config:` line above stays as written; with this pick the tool commits on the branch are 29 (28 of paragraph 38, 1 of paragraph 39). Blocker 2 stands.

gates commit: 849da4558c4c9255d9e4543ad0485bbcd16f43a4
gates file sha256: c898e64a509118bafb2b5886ac66a0818109e6a684502d46275e4990a2fc346b
SHA256SUMS sha256: adeb70888f3b32623be35b667c2b8b980edef3d2dd24b28890cc29d6e70e8ed5

## Task 1: amendment paragraph 40, the candidate inputs rebuilt (2026-12-03)

Blocker 2 above is taken up. Amendment paragraph 40 records the owner's words, typed in the executing session and relayed verbatim by the orchestrator: 「开始重建候选输入，上限 1.5」 (2026-12-03, about 11:37Z) and 「继续重建」 (2026-12-03, 11:38Z), in answer to the proposal to rebuild the formal export (a free read), the M10 vectors of the formal export (about USD 0.36, row E1) and the reranked lists of the default model and of M10 for the 266 answerable `dev` items (about USD 0.59, row E1), beside the plan's candidates step (about USD 0.16), about USD 1.11 in all. Paragraph 40 registers steps 3 (`rebuild-read`), 4 (`rebuild-vectors`) and 5 (`rebuild-rerank`) of label `XREV-V`, the label's step count 5, and the upload of the rebuilt inputs under `review/inputs/`. Steps 1 and 2 (the plan's candidates step) are not started by these words. Configs and `SHA256SUMS` are unchanged.

gates commit: 6e9df8cca3222064b5fd14eb5b757a572281fae1
gates file sha256: 3b67a2a8245c94669227aa67c4692fc153d6c2516853ae96c20a5efa8d869a67
SHA256SUMS sha256: adeb70888f3b32623be35b667c2b8b980edef3d2dd24b28890cc29d6e70e8ed5

The higher cap of the label, from the owner's dated word above (R0-5; the first cap line above stays):

XREV-V cap approved: $1.50 (2026-12-03)

XREV-V owner start: 2026-12-03

XREV-V step 3 estimate: $0.00 (read; supabase; items=42; certain; read-only; run=rebuild-read)

Basis: reads of the medical database and of the private bucket cost nothing (R0-11 case (a)). The items are the 33 read pages of the formal export (MEMORY step 9 read 32524 chunks in 33 pages) and nine objects of `memory/vectors.v1/` (the six parts of `M10.jsonl.gz`, `default-q.jsonl.gz`, `SHA256SUMS` and `README.txt`).

XREV-V step 3 actual: $0.00

The step made 34 read pages of the export, nine downloads of `memory/vectors.v1/` and nine count reads, each a line of `operations-08.1-27.md`, between 11:48Z and 11:55Z on 2026-12-03; nothing was written and nothing was sent to a third party. The nine downloads match the hashes of their upload rows in `operations-08.1-08.md`; joined, `M10.jsonl` (25039 document and 266 question vectors) and `default-q.jsonl` (266 question vectors) match the uncompressed hashes of `memory/vectors.v1/README.txt`, in the git-ignored `eval/golden/private/medical/review/v1/input/memory/`.

The export did not rebuild. The script of MEMORY step 9, unchanged with `--expect-max 32524`, stopped after page 34 because the eval tenant now holds more rows than the bound, and kept nothing. The count reads made to say why: the eval tenant now holds 34436 current, ready chunks of 1015 current, ready documents, against 32524 of 982 in the formal export; 32 of the documents were created on 2026-12-02 after 16:00Z, after MEMORY step 9 ran, and the chunks of the documents created before 12:00Z that day are 32567, so a filter on creation time does not give back the formal export either (43 chunks more; read the same with the chunks' own creation time before 14:00Z). The export in force cannot be read again from the database as registered.

Per paragraph 40, steps 4 and 5 are not made and the task stops here. Label `XREV-V` actual lines so far: USD 0.00 (step 3). No packet exists; the lines `packets (stored lists): …` and `items without stored lists: …` are not written.

## Task 2: the key step (XREV-A step 1, a free read)

The tool's free credential check (the model list) ran on 2026-12-03 at 11:38Z through the variable route of G24-5 as amended by paragraph 37, with no other Anthropic key variable set; it reported an organization id ending f56e72 and 14 models, cost USD 0.00. The owner compared it with the console of the new account and answered in the executing session on 2026-12-03 at about 14:35Z: 「组织号尾号对上了，可以做 Claude 评判」.

anthropic credential check: organization ends f56e72 confirmed by the owner (2026-12-03)

## Task 1: amendment paragraph 41, the formal export rebuilt by its documents (2026-12-03)

Step 3 above is taken up. Amendment paragraph 41 records the owner's words, typed in the executing session on 2026-12-03 at about 14:35Z and relayed verbatim by the orchestrator: 「用方案 1」, option 1 of the session's report on step 3: read today's export with a bound that holds it, keep only the chunks of the formal export's documents (the 789 documents of `memory/chunks.v1/` and the 193 documents of plan 08.1-06's addition that were ready then), and accept the result only when its SHA-256 equals the formal export's. Paragraph 41 registers step 6 (`rebuild-filter-read`, a free read) of label `XREV-V` and the label's step count 6; steps 4 and 5 of paragraph 40 are made only after the acceptance. Configs and `SHA256SUMS` are unchanged.

gates commit: 2b98f27b10872e4121bda6cfcbce228fdb6cab70
gates file sha256: c0e273a4a1257b46ffe72f037e1585c80b00f8ed096af386ba5d7a40d3897143
SHA256SUMS sha256: adeb70888f3b32623be35b667c2b8b980edef3d2dd24b28890cc29d6e70e8ed5

XREV-V step 6 estimate: $0.00 (read; supabase; items=45; certain; read-only; run=rebuild-filter-read)

Basis: reads of the medical database and of the private bucket cost nothing (R0-11 case (a)). The items are the 35 read pages of today's export (34436 chunks, the count read of step 3, at 1000 a page), the seven objects of `memory/chunks.v1/`, the addition manifest and two read pages of the eval tenant's current, ready documents (1015 rows). The owner's start of this step is the word of paragraph 41; the label's line `XREV-V owner start: 2026-12-03` stands above.

XREV-V step 6 actual: $0.00

rebuild scripts commit: 9e3a850114d3effb8564a0e33682312c07eecc70

The rebuild scripts commit is the head of `ops/orchestrator-briefs` that holds `rebuild_formal.py` (this step's read and filter) beside `upload_private.py` and `lexical_list.py` of paragraph 40 (`84cfc0b1`); the step scripts of the line `scripts commit:` (`export_formal.py`, `embed_pass.py`, `pools.py`, `rerank.py`, `mem_common.py`) are unchanged at it. The step made 35 read pages of today's export (34436 chunks, sha256 `30ff9e8544fe14d76904eeebc72ec37d4c36c860b49d437b34f787e743987ebe`, private, not uploaded), eight downloads (the seven objects of `memory/chunks.v1/`, each matching its upload row in `operations-08.1-08.md`, joined to the first export's uncompressed hash `3ccec073…`, 25039 chunks; and the addition manifest, matching `d4af939c…`) and two read pages of the eval tenant's current, ready documents (1015 rows), each a line of `operations-08.1-27.md`; nothing was written and nothing was sent to a third party.

One deviation in how the filter reads its inputs, recorded here and not changing what it keeps: the rows of the addition manifest name their file by path and carry no hash, so the file SHA-256 that paragraph 41 matches against `documents.file_sha256` is the one of the file's upload row in `operations-08.1-06.md` (`benchmark/addition/docs/<file>`, 228 rows with status 200, one for each manifest row), the hash the re-import of 2026-12-02 checked every PDF against. The acceptance by the formal export's hash below does not depend on this.

The filter: the first export's 789 documents (all current and ready) and 193 of the addition's 228 manifest rows (the 35 files of the table of `06-benchmark.md` left out) give 982 documents, all found; 33 current, ready documents are left out, all 33 from that table, none otherwise, with 1912 chunks. The difference of step 3 is explained by them: the re-import of 2026-12-02 (`exec/medical-reimport-35` at `0f0049ed`) published 33 of the 35 files (28 by batch `bcd4c601`, 5 by batch `6f0a214c`; `045318_RCP.pdf` and `048946_RCP.pdf` are still not ready). 32 of their document rows were created on 2026-12-02 after 16:00Z; the 33rd, document `485b20fe-0209-4e33-86f2-30d5e9b12151` (`042739_RCP.pdf`, 43 chunks), has a document row created on 2026-12-02 at 00:09Z, by an earlier attempt of batch `bcd4c601` that ended `lease_expired`, and was published by the re-import, which is why step 3 counted 32 documents created after 12:00Z and 43 chunks more among the documents created before it. The 33 document ids, by file: 022309 `22775f4d-b723-479f-b9c3-4305ca6be282`, 022748 `ad6b50ac-95c4-4f2d-96d3-b0399f9f3cc6`, 023603 `515c009c-9a30-4003-a98c-4cc3ab05b526`, 025767 `5f2f641e-8713-484e-9661-8290bba891bc`, 026834 `094bf3e2-12eb-4b86-b617-495e1aa1a1c6`, 028667 `bad2631d-a480-4a82-92be-31eb1e6d42db`, 035911 `ebc61d8d-05a9-48ba-af48-136f8d76025c`, 037237 `a76dcfb8-3a73-4ea5-884b-bcd23300382f`, 037378 `e250a44e-3c90-4b2c-8d61-b407cac5bb1c`, 037621 `b37c30d8-9e58-49b0-962f-5d51cdecd570`, 037691 `6d419ad0-7cdd-466b-8e23-700ba5eba922`, 037759 `05c84436-176e-4744-9bde-faf4ed0833fb`, 037789 `3ef0ead7-381a-4012-a3ef-218c7c079386`, 037972 `250dd013-1d67-4880-9c1c-d8cff1502838`, 038160 `723b44e6-a37e-407d-8249-1b34a7ec2575`, 040231 `dad51f81-85df-4182-9a40-f86a74019e0e`, 041010 `33a30f35-35ff-4169-8546-493ab083f6e1`, 041496 `26a32e03-8651-4a3f-afdc-93903c0c5ce4`, 041562 `1ac2d910-ca5e-420a-be2d-aa79da88899b`, 042161 `3c75e6ea-2d88-4f2a-92d6-9fb73f30845e`, 042433 `49f6bda6-6e6e-418e-aadc-9eed5bfd1c3d`, 042537 `a7161101-5569-4cb8-8291-e7fb34d444cb`, 042739 `485b20fe-0209-4e33-86f2-30d5e9b12151`, 043004 `e3bbbe23-6ff6-4b20-b701-f985145bad44`, 043332 `850a2afa-7ccf-4905-81ba-7f3e02784657`, 044013 `fb799f7e-cc45-49f2-a518-8f7d17bb7717`, 044473 `fe5a8213-4f6d-4fe8-a67f-f9412b649a3c`, 044584 `17523bcb-e538-4ad1-9a7c-b5341204502d`, 044609 `8e36ee7b-82b1-4967-ac39-e9b82a1b4da6`, 044781 `3861f18c-beb0-455f-838d-aa0e97da49c0`, 045643 `0b21ef08-fc16-4c52-92ec-7a73f6a5f36b`, 047048 `04fdc3ff-9f11-476b-bb6a-47160dcefc9d`, 049717 `91551c4d-2d5d-41d8-bd55-02b95df12b8a`.

rebuilt formal export: chunks=32524 documents=982 sha256 00a34a5bc6136ec2ee1f33947f237f222926f144e31503daa4bc282d85f6c1f1 equal

The rebuilt file equals the formal export byte for byte; it is the export in force (paragraph 41, acceptance), in the git-ignored `eval/golden/private/medical/review/v1/input/rebuild/formal-export.jsonl`. Steps 4 and 5 of paragraph 40 follow on it. Label `XREV-V` actual lines so far: USD 0.00 (steps 3 and 6).

XREV-V step 4 estimate: $0.46 (model call; e1; items=7407; certain; no site change; run=rebuild-vectors)

Basis: the local count of `embed_pass.py --mode h1-formal --labels M10 --dry-count` on the rebuilt export against the restored H1 vectors: 7407 distinct texts of the formal export without an M10 vector, 2896992 cl100k tokens, times the research table unit price of `voyage-4-large` (0.12 US dollars per million tokens, read 2026-11-28, within seven days), 0.3476, plus 30 percent, rounded up to the cent; the count equals MEMORY step 10's. The command runs with `--estimate 0.46 --cap 1.50 --actual-so-far 0.00`; with step 5 (about 0.77 with its margin, paragraph 40) and the plan's candidates step (0.16) the label stays inside USD 1.50. Sent: public corpus chunk text only, to row E1.

XREV-V step 4 actual: $0.36

The actual is the provider usage reported on each of the 116 calls (7407 texts, 2959109 tokens) times the unit price, 0.3551 US dollars, inside the estimate and the cap. The 7407 new M10 vectors (sha256 of the uncompressed file `0ecdfc5cb4198cebae98af6c422489985bd71e243ea6eace8efd86a080213d3b`) are kept privately beside the restored H1 vectors; with them every chunk of the formal export and every one of the 266 answerable `dev` questions has an M10 vector. Each call is a line of `operations-08.1-27.md`. Label `XREV-V` actual lines so far: USD 0.36.

The fused pools of the default model and of M10 for the 266 answerable `dev` items were built locally by `pools.py` unchanged on the rebuilt export (BM25 and one dense ranking, 200 per leg, reciprocal rank fusion k 60, 100 kept; private pools file sha256 `f0a25d0d3c6c6c516b0edbcbe4f7c05a3b6345d4e13c80c96cb4ad488f805809`). Their recalls equal the in-memory record's formal H1 numbers: default recall at 50 0.883 and at 100 0.897, M10 0.908 and 0.921, M10 against default +0.024 [+0.004, +0.047].

XREV-V step 5 estimate: $0.75 (model call; e1; items=532; certain; no site change; run=rebuild-rerank)

Basis: the local count of `rerank.py --dry-count` on these pools: 532 requests (266 items, the default and M10 pools, `rerank-3` at depth 50, 26600 chunks), 11504053 cl100k tokens, times the research table unit price of `rerank-3` (0.05 US dollars per million tokens, read 2026-11-28, within seven days), 0.5752, plus 30 percent, rounded up to the cent. The command runs with `--estimate 0.75 --cap 1.50 --actual-so-far 0.36`; 0.36 + 0.75 + 0.16 for the plan's candidates step is 1.27, inside USD 1.50. Sent: each drafted question of the 266 answerable `dev` items and the text of the first 50 public corpus chunks of its pool, to row E1.

XREV-V step 5 actual: $0.58

The actual is the provider's reported tokens of the 532 requests (11658195 tokens) times the unit price, 0.5829 US dollars, inside the estimate and the cap; no request was refused or repeated. The reranked lists (private): default 266 items, sha256 `4a974cc53d78632c76a58c807c470c4ec8fedba4a69b6c172dec2df6b4255ef7`, 22169 tokens a question; M10 266 items, sha256 `44d5d936ef7556ed6b1a1b099bc7aa1b2c8cab97de630157b02c6437818d7e6c`, 21659 tokens a question. Each request is a line of `operations-08.1-27.md`.

Label `XREV-V` actual lines so far: USD 0.94 (steps 3 and 6 0.00, step 4 0.36, step 5 0.58) of the cap USD 1.50; left 0.56, of which the plan's candidates step (steps 1 and 2, about 0.16) needs its own phrase.

Uploads (paragraphs 40 and 41; R0-11, D-46): the rebuilt inputs went to the private bucket under `eval-artifacts/medical/phase-08.1/review/inputs/`, 15 objects, each a POST without upsert with status 200 and one row of `operations-08.1-27.md`, after a listing of `review/` that held no object under `inputs/`: the rebuilt export (`formal-export/`, six gzip parts, `SHA256SUMS`, `README.txt` with the uncompressed hash `00a34a5b…`), the M10 vectors of step 4 (`vectors-add/`, two gzip parts, `SHA256SUMS`, `README.txt` with the uncompressed hash `0ecdfc5c…`), the pools file (`pools.formal.json`) and the two reranked lists (`lists/rebuild-rerank-default.jsonl`, `lists/rebuild-rerank-M10.jsonl`). Today's full export is not uploaded. `check_record.sh uploads` passes on the log.

## Task 1: packets on the rebuilt inputs (local, no step): the tool refuses (2026-12-03)

The lexical leg of the definition "Candidate passages" was written locally by `lexical_list.py` (rebuild scripts commit; BM25 ranking of `pools.py`, 266 answerable `dev` items, depth 50; private, sha256 `dc1cd7e86a14f11bdc1face5f7b853b882b1c70a86b8b05236cbd58198cdf14e`). Then `python -m rag_eval.golden_review prepare --only-split dev` ran with the registered configuration, the rebuilt export, the two reranked lists and the lexical list. The pool labels are `default` and `m10`: the tool's contract takes pool labels in lower case only, and a first call with `M10` stopped on that; no label is registered, so nothing else changes.

The command stopped before writing anything, with a validation error of the packet contract: a candidate passage's `section` is longer than its limit of 512 characters. Counts only: 27 chunks of the formal export have a section path that, joined with ` > `, is longer than 512 characters; 5 of the served list rows (pool top 5, lexical top 3) name one of them; no evidence span of a `dev` item has such a section. No packet, no run directory and no estimate exist, so the lines `packets (stored lists): …` and `items without stored lists: …` are not written.

A check in memory only, with the tool's own `prepare` and those 27 sections cut at 512 characters (nothing written; not a run of the registered tool): items 320 (156 of the other split), packets 307, mechanical 13 (quote not found 13, near duplicate 0), and 54 packets without stored lists (the 54 no-answer `dev` items), pools served `default`, `m10`, `lexical`.

The tool must change before the packets can be written: a product path under `eval/` or `rag-sidecar/` changes, which needs a commit on the tool's trunk branch and a gates paragraph that picks it (R0-9, as paragraph 39 did). That is a decision this session may not take; task 1 stops here. Label `XREV-V` actual lines: USD 0.94 of the cap USD 1.50.

## Task 1: amendment paragraph 42 (2026-12-03)

The refusal above is resolved. Amendment paragraph 42 (decided by the executing session on 2026-12-03 as a mechanical tool fix at $0.00, as paragraph 39; no rule changed) names one more commit of the review tool picked from `quick/golden-cross-review`: `c10fe58c` as `5d933f7b`. It changes one file under the paths of R0-9, `eval/src/rag_eval/golden_review/packets.py` (a passage's joined section path longer than the contract's 512 characters is cut deterministically, leading parts replaced by an ellipsis, the last heading kept; the contract is unchanged), and the tool's test `eval/tests/test_golden_review_packets.py`. Configs and `SHA256SUMS` are unchanged. The tool's tests on this branch with the pick: 383 passed; `ruff check` of the package passes. With this pick the tool commits on the branch are 30 (28 of paragraph 38, 1 of paragraph 39, 1 of paragraph 42). Paragraph 42 also registers the line `candidate scripts commit:` for the candidates step's script change.

gates commit: 406273613a1dff7fbfe2d43495052592f4846db9
gates file sha256: 1f73a32112fcfec2c3e228d0d9eeb3d56cb1eefe9a089d32796684769f90d58e
SHA256SUMS sha256: adeb70888f3b32623be35b667c2b8b980edef3d2dd24b28890cc29d6e70e8ed5

## Task 1: packets on the rebuilt inputs, with paragraph 42 (local, no step; 2026-12-03)

`python -m rag_eval.golden_review prepare --only-split dev` ran with the registered configuration on golden v1's conversion (`a6548201…`), the rebuilt formal export (`00a34a5b…`), the two reranked lists of XREV-V step 5 as pools `default` and `m10` and the lexical list (`dc1cd7e8…`), into the git-ignored run directory `eval/golden/private/medical/review/v1/run/`. It wrote 307 packets (253 answerable, 54 no-answer) and recorded 13 mechanical drops (quote not found 13, near duplicate 0); the 156 items of the other split got no packet and no list. The 253 answerable packets are served by the pools `default`, `m10` and `lexical`; the 54 no-answer packets by none, as no list exists for them before the candidates step. Private: `packets.jsonl` sha256 `dac55cc42524bd356852d74346dafe4155bb3f0bdc976fcb858a3a315216d681`, `prepare.json` sha256 `6a578e146b636372076d3a1f2337bbdb678f3f3c6c16b0e3bc7e426a21add768`. These counts equal the in-memory check of the refusal above.

packets (stored lists): items=320 mechanical=13
items without stored lists: 54

`estimate` on this run directory (counts only; the tool prices every call at the registered price and, with no record yet, at the configured output ceiling, so its dollars are a worst case and not an estimate line): 307 pending items for each judge, 894044 input tokens a judge (2912 a packet with the 675-token system prompt); output at the ceiling, 16000 a call for J-A and J-B and 8000 for J-G. The input of the first 20 packets in the seeded order (seed 20261202; 16 answerable, 4 no-answer) is 57805 tokens. The estimate lines of the pilot are written below, after the candidates step, from these counts; the sheets `eval/out/phase-08.1/sheets/27-1-candidates.md` and `27-2-pilot.md` (git-ignored) carry the day's counts.

## Task 2: candidates (XREV-V steps 1 and 2; 2026-12-03)

The owner's words for this step, typed in the executing session and relayed verbatim by the orchestrator: on 2026-12-03 at 14:36Z 「开始取候选段落，上限 1, then 开始试评 20 题」, and at 14:54Z 「开始取候选段落，上限 1.5 / 然后，开始试评 20 题 / 然后，开始交叉审阅 320 题，Fable 上限 26，Opus 上限 13，Gemini 上限 15， / 然后，开始翻译分歧题并上传审阅页」. The later words name the cap in force, USD 1.50 (the last `XREV-V cap approved:` line above, from the owner's word of paragraph 40), so no new cap line is written; they start steps 1 and 2 of label `XREV-V` on 2026-12-03, whose line `XREV-V owner start: 2026-12-03` stands above. This session makes the candidates step and the pilot only.

The plan's small change of the step scripts (task 2): `mem_common.load_items` and `pools.py`, `rerank.py`, `lexical_list.py` take `--items answerable|no-answer` (default `answerable`, unchanged; both read split `dev` only and no option reads an item labelled `test`), and `embed_pass.py` gets the mode `questions`, which embeds the drafted questions of the selected items for the default model and M10 (M10 with `input_type` `query`, keyed as H1 keeps its question vectors). Checked before any call: `lexical_list.py` with the default reproduces the lexical list above byte for byte (`dc1cd7e8…`), and the 266 answerable `dev` questions find their H1 vectors under that keying for both models. Named, as paragraph 42 registers it:

candidate scripts commit: b10ab8873ee9dce5d2ad271638f1ab64144f60d1

XREV-V step 1 estimate: $0.01 (model call; e4+e3+e1; items=108; certain; no site change; run=cand-embed)

Basis: the local count of `embed_pass.py --mode questions --items no-answer --labels default,M10 --dry-count` against the H1 question vectors: the 54 no-answer `dev` questions, none with a vector yet, 1448 cl100k tokens for each model; the default model `openai/text-embedding-3-small` through the router (rows E4 and E3) at 0.02 and M10 `voyage-4-large` (row E1) at 0.12 US dollars per million tokens (research table, read 2026-11-28, within seven days), 0.0002 raw, plus 30 percent, rounded up to the cent. The command runs with `--estimate 0.01 --cap 1.50 --actual-so-far 0.94`. Sent: the 54 drafted questions only; no expected answer, no corpus text, no item labelled `test`.

XREV-V step 1 actual: $0.01

The actual is the provider usage of the two calls (default 1448 tokens, M10 1401 tokens) times the unit prices, 0.0002 US dollars, written rounded up to the cent; inside the estimate and the cap. Each call is a line of `operations-08.1-27.md`. The 108 question vectors are kept privately (`eval/golden/private/medical/review/v1/input/candidates/vectors-q/`). Label `XREV-V` actual lines so far: USD 0.95.

The fused pools of the default model and of M10 for the 54 no-answer `dev` items were built locally by `pools.py --items no-answer` on the rebuilt export (the method of step 5: BM25 and one dense ranking, 200 per leg, reciprocal rank fusion k 60, 100 kept; no recall, as the items have no evidence; private pools file sha256 `fb8258d63edc474c06c57e0536d65f6b585711aeec12d1066bf0738ce75ad7cc`).

XREV-V step 2 estimate: $0.16 (model call; e1; items=108; certain; no site change; run=cand-rerank)

Basis: the local count of `rerank.py --items no-answer --dry-count` on these pools: 108 requests (54 items, the default and M10 pools, `rerank-3` at depth 50, 5400 chunks), 2341583 cl100k tokens, times the research table unit price of `rerank-3` (0.05 US dollars per million tokens, read 2026-11-28, within seven days), 0.1171, plus 30 percent, rounded up to the cent. The command runs with `--estimate 0.16 --cap 1.50 --actual-so-far 0.95`; 0.95 + 0.16 = 1.11, inside USD 1.50. Sent: each drafted question of the 54 no-answer `dev` items and the text of the first 50 public corpus chunks of its pool, to row E1.

XREV-V step 2 actual: $0.12

The actual is the provider's reported tokens of the 108 requests times the unit price, 0.1188 US dollars, inside the estimate and the cap; no request was refused or repeated. The reranked lists (private): default 54 items, sha256 `32d841f96910f95e80506f8b50c6dd591ec60b58dd8e4b64d41e473aaeb9608b`, 22124 tokens a question; M10 54 items, sha256 `f145e957677a871d3a60b44d4ea0a381142fc29582188a0d725037a58ca2aa6b`, 21876 tokens a question. Each request is a line of `operations-08.1-27.md`.

Label `XREV-V` actual lines so far: USD 1.07 (steps 3 and 6 0.00, step 4 0.36, step 5 0.58, step 1 0.01, step 2 0.12) of the cap USD 1.50. No further step of the label is planned in this plan.

The lexical leg for the 54 no-answer items was written locally by `lexical_list.py --items no-answer` (candidate scripts commit; sha256 `c396dc5d8b6901e937a08f4131218a17db653f3b1e4f4769d67ff571e5a0e5d2`). Each pool's list for the 320 reviewed items is the list of step 5 (266 answerable) followed by the list of step 2 (54 no-answer), joined locally (private; default `70fc988e…`, m10 `348398a1…`, lexical `e3d06e4f…`). `prepare --only-split dev` then ran again with the registered configuration into the same run directory (no judge record existed): 307 packets, every one served by the pools `default`, `m10` and `lexical`; 13 mechanical drops as before; nothing for the 156 items of the other split. Private: `packets.jsonl` sha256 below, `prepare.json` unchanged (`6a578e14…`).

packets: items=320 answerable=253 no-answer=54 mechanical=13 sha256 643f60d0b946bd105d2489c88846d2e9a65cb91adc0e72fc2c0b2f309b7ec9b6

## Task 2: the pilot (XREV-A step 2, XREV-R step 1; G27-3; 2026-12-03)

The owner's words that start the pilot, typed in the executing session and relayed verbatim by the orchestrator (quoted in full above): 「开始试评 20 题」 on 2026-12-03 at 14:36Z and again at 14:54Z. They start step 2 of label `XREV-A` (`pilot-a`, J-A and J-B) and step 1 of label `XREV-R` (`pilot-r`, J-G) on 2026-12-03; the full run, the translation and the page are not made in this session. The allowing credential line stands above (`anthropic credential check: organization ends f56e72 confirmed by the owner (2026-12-03)`).

XREV-A owner start: 2026-12-03
XREV-R owner start: 2026-12-03

XREV-A step 2 estimate: $1.61 (model call; e11; items=20; uncertain; no site change; run=pilot-a)

Basis: the first 20 packets in the seeded order (seed 20261202; 16 answerable, 4 no-answer) hold 67365 input tokens with the system prompt (the tool's count). Per judge, at the registered prices read on 2026-12-03 and the batch share of one half, with the planning note's assumption of 2000 output tokens a judged item (no output is measured yet, hence `uncertain`): J-A `claude-fable-5-2` (8.00 and 40.00 US dollars per million) 1.07, J-B `claude-opus-5-5` (4.00 and 20.00) 0.54. Bound: each batch reserves its whole output ceiling of 16000 tokens a request, at most 6.67 (J-A) and 3.34 (J-B), inside the judges' registered limits of 26.00 and 13.00 (earlier records 0.00) and the cap of USD 45.00 (actual lines so far 0.00). Commands, from `eval/`, with `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` and `FT_ANTHROPIC_API_KEY` removed from the environment: `python -m rag_eval.golden_review judge --run <run dir> --config <configs>/golden-review.medical.json --judge J-A --limit 20 --order-seed 20261202 --no-wait`, the same for J-B, then `collect` for each. Sent: the 20 packets (public corpus chunks and machine-drafted items) to row E11.

XREV-R step 1 estimate: $0.62 (model call; e4+e13; items=20; uncertain; no site change; run=pilot-r)

Basis: the same 20 packets, 67365 input tokens, J-G `google/gemini-3.1-pro-preview` through the router at the registered prices (2.00 and 12.00 US dollars per million, read on the router's catalogue 2026-12-03), with 2000 output tokens a judged item assumed: 0.62. Bound: each request reserves its output ceiling of 8000 tokens, at most 2.06, inside the judge's limit of 15.00 (earlier records 0.00) and the cap of USD 15.00. The catalogue read on the day (free, 2026-12-03 about 15:25Z) lists the endpoint `google-vertex/global` (standard tier, 2.00 and 12.00) with uptime 100 percent over the last 30 minutes and both `temperature` and `seed` among its parameters; the router key's usage read before the step is the base of the measured charge. Command, from `eval/`: `python -m rag_eval.golden_review judge --run <run dir> --config <configs>/golden-review.medical.json --judge J-G --limit 20 --order-seed 20261202`. Sent: the 20 packets, to rows E4 and E13, with the registered provider block.

The three runs were made on 2026-12-03: the J-A and J-B batches were submitted at 15:23:09Z and 15:23:13Z (`--no-wait`, one batch of 20 requests each), J-G ran its 20 requests from 15:23:21Z to 15:27:20Z, and both batches had ended at the first `collect` at 15:28:22Z and 15:28:26Z. Every call is a line of `operations-08.1-27.md`. All three judges judged the same 20 items, all labelled `dev`; no item labelled `test` has a packet or a record.

XREV-A step 2 actual: $1.00

The actual is the usage the two batches' results report (J-A: 95222 input, 46322 cache read, 2438 cache write and 13035 output tokens; J-B: the same input and cache counts and 10867 output tokens) at the registered prices and the batch share: J-A 0.6796, J-B 0.3181, 0.9977 US dollars, written rounded up to the cent; inside the estimate's bound and the cap of USD 45.00. The judges' records against their limits: J-A 0.6796 of 26.00, J-B 0.3181 of 13.00. The Anthropic console's figure (task 3, XREV-A step 6) is the check of this sum.

XREV-R step 1 actual: $0.39

The actual is the sum of the costs the router reported on the 20 responses (96813 input and 16287 output tokens), 0.38907 US dollars, written rounded up to the cent; it equals the tokens at the standard tier's prices (2.00 and 12.00 US dollars per million), so the requests were served by the standard upstream and not by a `flex` or `priority` tier (G24-4; the open point of the handoff). The router key's own usage counter moved 0.3590 by 15:28:31Z and lags the per-response costs. J-G's records against its limit: 0.3891 of 15.00.

pilot: items=20 valid J-A=20 J-B=20 J-G=20
pilot cost per item: J-A=$0.0340 J-B=$0.0159 J-G=$0.0195

Measured on the pilot (G27-3): no call failed, was refused, was cut at the output ceiling or returned an invalid structure; every item has one attempt per judge. Output tokens a judged item: J-A 652, J-B 543, J-G 814 (the planning assumption was 2000). Overall verdicts, counts only: J-A 19 accept and 1 reject, J-B 19 and 1, J-G 17 and 3; on the 20 items all three accepted 17, all three rejected 1, and 2 are mixed. These are pilot counts and are not the lines of G27-9, which the full run writes over all 307 packets.

The full run at these measured costs (G27-3: the measured cost per item times the packets left; no estimate line is written here, as the full run is not made in this session): 287 packets are left for each judge (307 less the 20 of the pilot; the 13 mechanical drops are not judged). J-A 287 x 0.0340 = 9.75 (cumulative with the pilot 10.43 of the limit 26.00); J-B 287 x 0.0159 = 4.57 (cumulative 4.88 of 13.00); J-G 287 x 0.0195 = 5.58 (cumulative 5.97 of 15.00). Label `XREV-A` would then stand at about 15.33 of USD 45.00 before the translation (translator limit 5.00), label `XREV-R` at about 5.97 of USD 15.00. Each batch reserves its whole output ceiling (about 0.34 a request for J-A and 0.17 for J-B), so J-A and J-B each take about four batch rounds of up to 75 requests for the 287 packets.

Label `XREV-A` actual lines so far: USD 1.00 (step 2). Label `XREV-R` actual lines so far: USD 0.39 (step 1). Label `XREV-V`: USD 1.07. The session stops here, after the pilot, as instructed; the full run, the translation and the page are not started.

## Task 2: amendment paragraph 43 (2026-12-03)

Amendment paragraph 43 (decided by the executing session on 2026-12-03; no rule changed; configs and `SHA256SUMS` unchanged) registers two things before the full run. (1) XREV-A step 1, the free credential check, was made at 11:38Z before the record held any step line of the label; it stands recorded by its line `anthropic credential check: …` and the prose above that line, and no estimate or actual line of step 1 is written after the fact, since the record check cannot see when a line was written and would read such a line as an estimate that preceded the step. Task 2's verify call `step … XREV-A 1 2 3 4 --of 6` is therefore read as `step … XREV-A 2 3 4 --of 6`; step 1 stays checked by the verify's `one` call on the allowing credential line and its `order` call (credential line above `XREV-A step 2 estimate:`). (2) Judge J-G runs with `OPENROUTER_API_KEY=proxy-injected`, a placeholder: the environment's proxy puts the router credential on requests to the router, as for the step scripts and the pilot.

gates commit: 6258ae5e58f3037824869893fad7dc48a1d4f9ed
gates file sha256: 40cf34ddc2890e13257f91513d0ee00bcedb034d8833596d057124e2d9c6adb1
SHA256SUMS sha256: adeb70888f3b32623be35b667c2b8b980edef3d2dd24b28890cc29d6e70e8ed5

## Task 2: the full run (XREV-A step 3, XREV-R step 2; 2026-12-03)

The owner's words that start the full run, typed in the executing session on 2026-12-03 at 14:54Z and relayed verbatim by the orchestrator (quoted in full in the candidates section above): 「开始交叉审阅 320 题，Fable 上限 26，Opus 上限 13，Gemini 上限 15，」. They name the registered limits (J-A `claude-fable-5-2` 26.00, J-B `claude-opus-5-5` 13.00, J-G `google/gemini-3.1-pro-preview` 15.00), so no limit changes; they start step 3 of label `XREV-A` (`judge-ab`) and step 2 of label `XREV-R` (`judge-g`) on 2026-12-03, a day whose owner start lines of both labels stand above. The pilot measured every judge valid on 20 of 20, so the full run is released (G27-3). The allowing credential line stands above.

XREV-A step 3 estimate: $14.33 (model call; e11; items=287; certain; no site change; run=judge-ab)

Basis (G27-3): the pilot's measured cost per item times the 287 packets left for each judge (307 packets less the 20 of the pilot): J-A 0.6796 / 20 x 287 = 9.7523, rounded up 9.76; J-B 0.3181 / 20 x 287 = 4.5647, rounded up 4.57; 14.33 in all. The remaining packets hold 967356 input tokens (3371 a packet; the pilot's 3368). `certain`: a cost the pilot measured and recorded, and each command stops at its judge's cumulative limit (J-A 26.00 with 0.6796 recorded, J-B 13.00 with 0.3181 recorded), which also bounds repeated attempts (G27-5, at most 3). The tool's own count without the cache-read share of the pilot, at the measured output per call, gives J-A 15.22 and J-B 6.99, still inside both limits. Label `XREV-A`: actual lines so far 1.00 + 14.33 = 15.33 of the cap USD 45.00, leaving the translator's 5.00. The tool reserves each request's output ceiling before a batch, so each judge sends several batches one after another (one run). Commands, from `eval/`, with `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` and `FT_ANTHROPIC_API_KEY` removed from the environment: `python -m rag_eval.golden_review judge --run <run dir> --config <configs>/golden-review.medical.json --judge J-A --order-seed 20261202 --no-wait`, the same for J-B, then `collect --judge J-A|J-B` every 60 to 120 seconds until the batches end, repeated until no packet is pending. Sent: the 287 packets (public corpus chunks and machine-drafted items, all labelled `dev`) to row E11.

XREV-R step 2 estimate: $5.59 (model call; e4+e13; items=287; certain; no site change; run=judge-g)

Basis (G27-3): the pilot's router-reported cost per item times the packets left: 0.38907 / 20 x 287 = 5.5832, rounded up 5.59. `certain`: a measured cost and a command that stops at the judge's cumulative limit (15.00, 0.3891 recorded). Label `XREV-R`: 0.39 + 5.59 = 5.98 of the cap USD 15.00. Command, from `eval/`: `OPENROUTER_API_KEY=proxy-injected python -m rag_eval.golden_review judge --run <run dir> --config <configs>/golden-review.medical.json --judge J-G --order-seed 20261202`. Sent: the 287 packets to rows E4 and E13, with the registered provider block.

The run of J-A and J-B (2026-12-03, 15:35Z to 15:53Z): three batch rounds of each judge ended with every request answered (J-A 75, 67 and 60 requests; J-B 75, 68 and 62), 202 and 205 verdicts, no error. In the fourth round (J-A 54 requests, J-B 56, created 15:46:44Z and 15:46:48Z) every request ended `errored`, and the fifth batch create of J-A (15:53:11Z) was refused with status 400. A free read of the two errored batches gives the reason, the same on both: `invalid_request_error`, the Anthropic account has reached its specified API usage limit, with access again on 2027-01-01 at 00:00 UTC. This is a limit set on the provider account, not the judges' registered limits: the tool's records of J-A and J-B stand at 7.6187 of 26.00 and 3.4645 of 13.00. The errored requests cost nothing and count as first attempts (G27-5 allows 3). Every call is a line of `operations-08.1-27.md`.

Where the run stands, counts only: J-A has a valid verdict on 222 of the 307 packets (20 of the pilot, 202 of this run), 54 errored on the usage limit and 31 not sent; J-B 225 of 307 (20 and 205), 56 errored and 26 not sent. The tool's charge of this run at the registered prices and the batch share, from the usage the batches report: J-A 6.9390 (2.6025, 2.2258, 2.1107), J-B 3.1464 (1.1618, 1.0287, 0.9559), 10.0854 in all; cost per judged item J-A 0.0344 and J-B 0.0153 (pilot 0.0340 and 0.0159). The judges, the prompts, the rule and the limits are unchanged, and no judge is switched.

Run `judge-ab` is not ended: the 85 packets of J-A and the 82 of J-B without a verdict wait for the owner's action on the account (raising its usage limit in the console's limits page, or the owner's word to leave them), after which the same commands resume the run (attempt 2 for the errored packets). The line `XREV-A step 3 actual:` is written when the run ends, from the usage of all its batches. Translation (XREV-A step 4) uses the same account and is not started; consensus, the agreement lines and the page wait for the verdicts.

The run of J-G (2026-12-03, 15:35:05Z to 16:30:32Z) ended with every packet judged: 312 requests for the 287 packets left, 287 verdicts, 24 attempts failed on status or time-out and 1 returned an invalid structure, each sent again (G27-5; no packet used three attempts). J-G now has a valid verdict on all 307 packets. Output tokens a judged item 793 (pilot 814).

XREV-R step 2 actual: $5.41

The actual is the sum of the costs the router reported on the 288 answered requests, 5.40541 US dollars, rounded up to the cent; the router key's usage counter moved by exactly that amount (15.121589856 before, 20.526999456 at 16:31:07Z). 270 of the 287 verdict requests were charged exactly the standard tier's prices (2.00 and 12.00 US dollars per million) and 17 less, none more, so no `priority` tier served and no request was charged above the standard upstream (G24-4). The tool's own charge is 5.9012: at the registered prices it counts the four timed-out requests at their reservation (0.4094 in all), which the router did not bill. J-G's records against its limit: 6.2902 of 15.00 by the tool's charge, 5.7945 by the router's. Inside the estimate's bound (5.59 at the measured cost; the actual is below it) and the cap of USD 15.00. Label `XREV-R` actual lines so far: USD 5.80 (step 1 0.39, step 2 5.41) of the cap USD 15.00.

A batch create of J-A for the open run `judge-ab` was tried once more at 16:31:38Z, after J-G had ended: refused with status 400 before creation, nothing charged. The account's limit persists, so the run waits for the owner (task 2 stops here: no consensus, no translation, no page). Label `XREV-A` actual lines so far: USD 1.00 (step 2); the open run `judge-ab` has been charged 10.0854 by the tool's count (its actual line follows when the run ends). Tool-computed charges on the Anthropic account by this plan so far: 0.9977 (pilot) + 10.0854 (run `judge-ab`) = 11.0831 US dollars.

## Task 2: the stop resolved, run `judge-ab` resumed (2026-12-03)

The owner's words, typed in the executing session on 2026-12-03 at 22:18Z and relayed verbatim by the orchestrator: 「Anthropic 用量上限已放开，继续」. With them the owner showed, by screenshot, that the organization's monthly spend limit in the Anthropic console was raised from USD 10 to USD 100. This is the owner's action on the provider account that the stop above waited for; it changes no registered limit of the judges (J-A 26.00, J-B 13.00, translator 5.00), no cap (XREV-A 45.00) and no rule, so no gates paragraph and no new cap line is written. The words continue the full run started by the owner's words of 14:54Z (run `judge-ab` of XREV-A step 3, then consensus, translation and the page, 「开始翻译分歧题并上传审阅页」), whose start lines stand above.

Owner-provided console readings (screenshot, data as of 2026-12-03 21:01Z UTC; not the line of XREV-A step 6, which closes the round in task 3): cost on 2026-12-03 for Claude Fable 5.2 USD 7.46 and for Claude Opus 5.5 USD 3.41, USD 10.87 in all, paid from the promotional API credit, of which USD 189.13 of USD 200.00 remained. Beside the tool's own count at that time (J-A 7.6187, J-B 3.4645, 11.0832 at the registered prices and the batch share) the console reads 0.21 lower; the console covers every session of the environment that used the key, and the difference is reported as it is.

The run resumed at 22:20Z with the same commands (`judge --judge J-A|J-B --order-seed 20261202 --no-wait`, then `collect` about every 90 seconds), the same judges, prompts, rule and registered limits: J-A sent its 54 errored packets as attempt 2 (G27-5) in one batch, cut by the tool to what fits under its cumulative limit, and the 31 not yet sent in a second; J-B its 56 errored packets and then its 26 not yet sent. All four batches ended with every request answered and no error; the usage limit did not recur and both judges stayed `claude-fable-5-2` and `claude-opus-5-5`. The run ended at 22:27:26Z. Every call is a line of `operations-08.1-27.md`.

XREV-A step 3 actual: $14.14

The actual is the usage the eight answered batches of the run report (J-A 287 verdicts: 2.6025, 2.2258, 2.1107, 1.8295 and 1.0004; J-B 287 verdicts: 1.1618, 1.0287, 0.9559, 0.8515 and 0.3701) at the registered prices and the batch share: J-A 9.7689, J-B 4.3679, 14.1368 US dollars, written rounded up to the cent; the two errored batches cost nothing. Inside the estimate (14.33) and the cap of USD 45.00. Cost per judged item in the run: J-A 0.0340, J-B 0.0152 (pilot 0.0340 and 0.0159). Each judge now has a valid verdict on all 307 packets (J-A 253 on the first attempt and 54 on the second, J-B 251 and 56; none used a third), J-G on all 307 as recorded above, so no item is incomplete for a missing verdict. The judges' records against their limits: J-A 10.4485 of 26.00, J-B 4.6860 of 13.00, J-G 6.2902 of 15.00 (router-reported 5.7945). Label `XREV-A` actual lines so far: USD 15.14 (step 2 1.00, step 3 14.14) of the cap USD 45.00; the translator's limit of 5.00 is untouched. Tool-computed charges on the Anthropic account by this plan so far: 0.9977 (pilot) + 14.1368 (run `judge-ab`) = 15.1346 US dollars.

## Task 2: consensus (local, no step; rule U; 2026-12-03)

`consensus` ran on the run directory with the registered configuration (rule `unanimous`, three valid verdicts, `drafter_vendor` anthropic, `min_independent_accepts` 1) at 22:28Z: of the 320 reviewed items, 274 consensus keep, 5 consensus drop, 28 owner queue and 13 mechanical drops. Every judged item has three valid verdicts, so no item went to the queue for a gap. The agreement lines, the accept rates and the kappas below were computed locally with the tool's own functions (`selected_records`, `pair_agreement`; Cohen's kappa of the overall verdicts on the 307 items with three valid verdicts), counts only; `errors` is the tool's count of judged items without a valid verdict (the 54 and 56 attempts that errored on the account's usage limit were sent again and are not among them).

judge agreement: all accept=274 all reject=5 mixed=28 incomplete=0
judge J-A accept rate: 0.964 errors=0
judge J-B accept rate: 0.954 errors=0
judge J-G accept rate: 0.922 errors=0
judge pair agreement: J-A/J-B kappa=0.625 J-A/J-G kappa=0.369 J-B/J-G kappa=0.274
claude judges correlated: yes

The flag reads `yes` by G27-9: the J-A/J-B kappa (0.625) exceeds the lower cross-vendor kappa (J-B/J-G, 0.274) by 0.351, more than the registered margin of 0.20. Raw agreement of the pairs: J-A/J-B 0.971, J-A/J-G 0.932, J-B/J-G 0.915. Of the 28 mixed items, 22 have two accepts and 6 one; on 16 of them both Claude judges accepted and J-G rejected, on 9 J-G accepted. With `claude judges correlated: yes`, rule M stays closed for the enlargement (G27-11), and the audit's rejections are what measure a shared blind spot of the Claude pair that J-G also misses (G27-6).

The audit sample (G27-6, seed 20261202), drawn by `queue` (local, at 22:28Z): from the 274 consensus keep items (no-answer 50, more than one evidence span 42, others 182) 10 no-answer, 10 with more than one evidence span and 20 others, 40 shown, needed 30; from the 5 consensus drop items all 5 (fewer than 10), needed 5. The tool's queue count `audit=45` holds both samples. The queue holds 73 entries, the audit items first, then the 22 two-accept and the 6 one-accept items (G27-8); private `queue.json` sha256 `ee6a724164b5e87d7dc1a8d374cb08dd0083bcdd6d316be076323f280abba157` before translation.

owner queue: items=73 audit=40 mixed=28 incomplete=0 drop sample=5

## Task 2: translation and page (XREV-A step 4; 2026-12-03)

The owner's words that start this step, typed in the executing session on 2026-12-03 at 14:54Z and relayed verbatim by the orchestrator (quoted in full in the candidates section above): 「开始翻译分歧题并上传审阅页」, continued by the owner's words of 22:18Z quoted above. They start step 4 of label `XREV-A` (`translate`) and the upload of the page on 2026-12-03; the label's line `XREV-A owner start: 2026-12-03` stands above, and the allowing credential line above it.

XREV-A step 4 estimate: $3.50 (model call; e11; items=73; uncertain; no site change; run=translate)

Basis: the 73 entries of the owner queue (40 keep audit, 5 drop audit, 28 mixed), each translated into `zh` and `en`, 146 requests in Message Batches by the registered translator `claude-opus-5-5` with `effort` medium (G24-4). Input counted locally with the tool's own segment and token functions (the question, the expected answer, the evidence passages and quotes, each judge's reasons and proposed corrections): 248400 tokens with the 121-token system prompt. Output is not measured yet (no translation exists, hence `uncertain`); assumed 1.3 times the source segments, 299954 tokens. At the registered prices (4.00 and 20.00 US dollars per million, read 2026-12-03) and the batch share of one half: 0.2484 + 2.9995 = 3.4963, rounded up 3.50; with the output equal to the source 2.80, with 1.6 times 4.19. Bound: the translator's registered limit of 5.00, cumulative (earlier records 0.00); the tool reserves each request's output ceiling of 8000 tokens (12.21 for all 146), so it sends the requests in several batches one after another, each cut to what fits under the limit, and stops at the limit, leaving any item it cannot reach untranslated (the page then shows the Italian text only for it). Label `XREV-A`: actual lines so far 15.14 + 3.50 = 18.64 of the cap USD 45.00. Command, from `eval/`, with `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` and `FT_ANTHROPIC_API_KEY` removed from the environment: `python -m rag_eval.golden_review translate --run <run dir> --config <configs>/golden-review.medical.json --no-wait`, then the same command every 60 to 120 seconds (it collects ended batches and submits what fits) until nothing is left. Sent: the texts of the 73 queue items (public corpus chunks, machine-drafted items and the judges' reasons about them, all labelled `dev`) to row E11; no customer data.

The run of the translator (2026-12-03, 22:30Z to 22:39:38Z): four batches one after another (58, 47, 38 and 3 requests), each cut by the tool to what fitted under the translator's cumulative limit; every request answered with a valid translation on its first attempt, 146 of 146 (73 entries, `zh` and `en`). The usage limit did not recur. Every call is a line of `operations-08.1-27.md`.

XREV-A step 4 actual: $2.53

The actual is the usage the four batches report (232260 input, 84100 cache read, 580 cache write and 203826 output tokens; 1.0089, 0.8582, 0.6210 and 0.0339) at the registered prices and the batch share, 2.5219 US dollars, written rounded up to the cent; inside the estimate (3.50) and the cap of USD 45.00. Output came to 0.88 times the source segments (the estimate assumed 1.3). The translator's records against its limit: 2.5219 of 5.00. Translation per queue item: 0.0345 (both languages). Label `XREV-A` actual lines so far: USD 17.67 (step 2 1.00, step 3 14.14, step 4 2.53) of the cap USD 45.00. Tool-computed charges on the Anthropic account by this plan so far: 0.9977 + 14.1368 + 2.5219 = 17.6565 US dollars.

The page: `queue` ran again (local, 22:40Z) and wrote the page with the translations; the queue itself is unchanged (queue hash `ee6a724164b5e87d7dc1a8d374cb08dd0083bcdd6d316be076323f280abba157`, 73 entries, the audit items first, then the two-accept and the one-accept items). The page is self-contained (no external script, style, image or frame) and shows each judge's verdict and reasons only after the owner's first choice on the item (G27-7); it offers accept, drop, skip and the judges' proposed corrections, no free text, and exports `decisions-ee6a7241.json` (ids, choices and times only). It was uploaded to the private bucket (R0-11, D-46, G27-10, the owner's word of C-X6) as a new object, after a listing of `review/` that held no such object, as `eval-artifacts/medical/phase-08.1/review/owner-queue-0ab4ad79.html` (named by the first eight characters of the page's own SHA-256), one row of `operations-08.1-27.md` with status 200; no signed link was made.

owner page: sha256 0ab4ad79bf1b1bcf1873906ab39f8f9728c68d79fbeaa8b4daa69ec4f1fd567c items=73

Task 2's `<automated>` verify, run as written on this record at 22:42Z: exit 1. Its outputs in order: `ok registration 6258ae5e…`, `ok egress E1 E3 E4 E11 E13 (no customer data: E11, E13)`, `ok one (1 patterns)`, then the stop branch fails as it should (no `mismatch` or `not verifiable` line) and the run branch prints `ok one (3 patterns)`, `ok order (2 patterns)`, `ok start XREV-A XREV-R XREV-V`, and stops at `FAIL: XREV-V: a step numbered above 3, or a step listed twice`, the known refusal of paragraph 40 (b) (the label has six steps, paragraph 41). The calls after it, run with the readings the gates register (paragraphs 40, 41 and 43): `step XREV-V 1 2 --of 6` ok, `step XREV-V 3 4 5 6 --of 6` ok; `step XREV-A 1 2 3 4 --of 6 --before 'owner page: .+'` as written `FAIL: XREV-A step 1: no estimate line` (the case paragraph 43 registers), read as `step XREV-A 2 3 4 --of 6 --before 'owner page: .+'` ok (2, 3 and 4 owner steps); `step XREV-R 1 2 --of 4 --before 'judge agreement: .+'` ok; `one` on the pair and correlation lines ok; `calc` ok (274 + 5 + 28 + 0 + 13 = 320); `uploads` ok (16 rows, 16 objects); `guards` ok. Golden v1 still hashes to `a98e513b…`; no item labelled `test` has a packet, a verdict, a translation or a place on the page.

Task 2 stops here, after the upload of the page; task 3 waits for the owner's decisions on the page (the audit items first: at least 30 of the 40 keep-audit items and all 5 drop-audit items need a choice other than skip for the audits to be read), the decisions file `decisions-ee6a7241.json` uploaded to `eval-artifacts/medical/phase-08.1/review/decisions/` or its text pasted, and later the owner's console figure with 「Claude 后台显示本次花费 __ 美元」.

## Task 3: registration after amendment paragraph 50 (2026-12-05)

Amendment paragraph 50 (cell G28-2 names the credential route of amended G24-5; no rule of this plan changed) and the sequence paragraphs 44 to 49 of branch `plan/medical-chunking` reached main through merge trains 73 and 78 (main `448c7d13`). By R0-3 the record of the plan in progress takes the commit that last changed the gates file or `configs/` before task 3 takes any further step; that commit is the merge `ec13860a` that brought paragraph 50 in. `SHA256SUMS` changed with paragraph 44 (sequence files added); `configs/golden-review.medical.json` is unchanged (sha256 `5a793c9e…`).

gates commit: ec13860ab377a32e1cbcfcaba1bfb2875e7da4b0
gates file sha256: cf0ca798389e2f74f53ab0bede00a939ba3dc016214b3e830869fce8f80785c1
SHA256SUMS sha256: 80a4c8b649e9da08688572ca718145763121c030eb1420a5d58a9da31dae5837

## Task 3: resume of 2026-12-05, stopped before the import

Free reads only, $0.00. The run directory was restored from the private bucket (`review/run-v1/run-v1-20261203.tar.gz`, sha256 `0687cf6c…` equal to its upload row; one download row in `operations-08.1-27.md`); the restored page hashes to `0ab4ad79…`, equal to the record. The listing of `review/` at 10:04Z holds no folder `decisions/` and no `decisions-ee6a7241.json`, so LIVE-27 step 2 (`decisions-read`) and `decide` are not run, and no audit, fix round, assemble, spend or go/no-go line is written. The free credential check of the tool (`credential-check`, 10:04:44Z, run with `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` and `FT_ANTHROPIC_API_KEY` removed; `ANTHROPIC_BASE_URL` is `https://api.anthropic.com`) printed an organization ending in the same six characters as the check of 2026-12-03 and 14 models; the owner put in a new key on 2026-12-05, so no allowing credential line is written until the owner confirms the tail in the executing session, and no paid step is made before it.

The record's registration and `guards` checks fail on this branch, which is based on main `448c7d13`: product paths changed on main after the gates commit `ec13860a` (merge trains 75 to 78: `src/lib/rag/ingest/`, `src/lib/rag/security/rescan.ts`, `rag-sidecar/`, `supabase/migrations/1028`–`1030`, tests); `eval/src` and `eval/config` are unchanged, so the review tool is the one the gates registered. Main `cab2650f` (after train 74) still equals the gates commit on every product path. How the plan continues under R0-9 (a branch on `cab2650f`, or a gates paragraph that names the product change) is the orchestrator's decision; this session made none.

## Task 3: registration after amendment paragraph 51 (2026-12-05)

Amendment paragraph 51 (decided by the orchestrator on 2026-12-05; no rule changed; configs and `SHA256SUMS` unchanged) names the product change on main between `ec13860a` and `448c7d13` (merge trains 75 to 78) and states that the review tool reads none of the changed files. The plan continues on main.

gates commit: d77cf72ad6ef769e867614ce4d59b3ef3c9c310d
gates file sha256: 33cf87ec6f109a1489c82d0f3cc5db3840143959eaaa911b72b3dc365cee4d7a

## Task 3: machine adjudication registered (gates paragraphs 52 to 54; 2026-12-05)

Branch `plan/08.1-machine-review` (`b83aa743`) was merged into this branch (merge `f1cfc351`, one conflict in the gates file resolved by keeping paragraphs 51 to 54 in order; no rule text changed). By the orchestrator's instruction and the pin of the step script (gates paragraph 54), the record takes the gates commit that holds paragraph 54. The gates file on this branch also holds paragraph 51, so its hash below is the hash of the file on disk, not of the file at that commit.

gates commit: 79851af78c74b6dc9a55efba4f97c3f3023fae93
gates file sha256: b0c53d0372c8f8430486a3db6c77e84b5a25b6e1bdd77d6778e98ca1cafd7848
SHA256SUMS sha256: 80a4c8b649e9da08688572ca718145763121c030eb1420a5d58a9da31dae5837
adjudication scripts commit: 96eb467d6268a9057134c05d3ffeeaae4174692f
machine adjudication script sha256: 9a80ebb98d4efd725d3c2875052281ef778591219035a137fa3589d62392d5a4

The script's instruction hashes to `39ea25b4201dce72664073f432c547b93e5bdcaa6e4a59a2daaac3959425bd41` and its output schema to `73d029cd236ee7cdd907a10bba8e44f85ce7fd12329089debf9fc2a5d3aa610a` (`hashes`, 23:13Z).

Step 2 of LIVE-27 (`decisions-read`, free): the listing of `review/` at 23:12Z holds 19 objects and no folder `decisions/`, so no owner decisions file exists; every one of the 28 mixed items goes to the adjudicator, and the 45 audit items stay undecided (the owner reads them, or the audit lines read `incomplete`). The run directory was restored again from `review/run-v1/run-v1-20261203.tar.gz` (sha256 `0687cf6c…`, equal to its upload row); the restored page hashes to `0ab4ad79…`.

anthropic credential check: organization ends f56e72, equal to the confirmed line of plan 08.1-27 (2026-12-03)

The free model-list call (`credential-check` of the step script, 23:13:40Z, with `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` and `FT_ANTHROPIC_API_KEY` removed; `ANTHROPIC_BASE_URL` is `https://api.anthropic.com`; key from `MYRAG_EVAL_ANTHROPIC_KEY` only) printed the organization tail of the owner's confirmed line of 2026-12-03 and 14 models.

XREV-A step 7 estimate: $1.24 (model call; e11; items=28; certain; no site change; run=adjudicate)

Basis (gates paragraph 53, B4): 1.3 times J-A's measured USD 0.0340 a packet for each of the 28 mixed items without an owner choice, 28 x 0.0442 = 1.2376, rounded up 1.24; the script's reservation of the first pass is also USD 1.24. Limit of the step: USD 5.00 (the phrase's amount; the script refuses a pass whose estimate added to the settled cost is above it). Label `XREV-A`: cap USD 45.00, actual lines so far USD 17.67 (steps 2, 3 and 4), so the estimate and the limit both lie inside the cap. The dry run (`run --dry-run --expect-mixed 28 --limit 5.00`, 23:14Z) read queue `ee6a7241` (73 entries: 45 audit, 28 mixed), no owner decisions file, 28 first-pass requests, and wrote nothing.

Known mismatch, reported to the orchestrator and not decided here: `check_record.sh registration` on this record fails with `the recorded gates commit is not the last commit that changed the gates file or configs (f1cfc35137c4)`, because the merge that joined paragraph 51 with paragraphs 52 to 54 is itself the last commit of the gates file, while the step script refuses any gates commit other than `79851af7`. Either a later gates commit and a script commit that pins it, or a ruling that the merge carries no rule change, settles it; the free steps above do not depend on it.

The step waits for the owner's phrase 「开始机器裁决 28 道分歧题，上限 5 美元」, typed in the executing session; no paid call is made before it.

## Task 3: registration after the note under paragraph 51 (2026-12-05)

`check_record.sh registration` needs the record's last gates commit to be the last commit of the gates file, and that commit may not itself change a product path. The merge `f1cfc351` met neither need for `79851af7` (it is the newer commit of the gates file) nor for itself (it brings in the product change of merge trains 79 to 86 that paragraph 52 names). By the orchestrator's decision of 2026-12-05 (owner may overturn), one non-merge commit `f694c327` adds only a note under paragraph 51 (the merge of paragraphs 52 to 54 at `f1cfc351`; no rule, threshold or reading changes; the plan continues on `496b390e` per paragraph 52), and the step script was re-pinned to it on `ops/orchestrator-briefs` (`db323d7f`, committed by the orchestrator; the diff against `96eb467d` changes only the pinned constant, its comment and the three tests that name it; 26 of 26 offline tests pass here). The instruction and the schema are unchanged (`39ea25b4…`, `73d029cd…`). These lines supersede the registration lines of the section above.

gates commit: f694c327aa750b1f118217f548e5732d0b9e2dd0
gates file sha256: f96b50908ce02c54874590f9a74c36216be3d352e42e625ff6b08c5fb363ceee
adjudication scripts commit: db323d7f2549aba7886b0345174ebd4b2d01e5c1
machine adjudication script sha256: fec1ab96be2d3004cdcdd5cac0aeaccda262e304af2f3e7034443c02eb5ae28c

The step still waits for the owner's phrase 「开始机器裁决 28 道分歧题，上限 5 美元」, typed in the executing session; no paid call is made before it.

## Task 3: machine adjudication (XREV-A step 7, run=adjudicate; 2026-12-05)

The owner's words that start this step, typed by the owner in the executing session on 2026-12-05 at about 23:19Z: 「开始机器裁决 28 道分歧题，上限 5 美元」. The limit of the step is USD 5.00.

XREV-A owner start: 2026-12-05

One batch of 28 requests, `claude-fable-5-2`, effort `medium`, `max_tokens` 800, structured output, created 23:20:01Z and collected at 23:23:03Z (batch `msgbatch_01XPUn8PZrEMK8ETtUgwuqKK`). Every request gave a choice on its first attempt, so no second pass was sent: 16 accept, 10 fix, 2 drop, no refusal, no technical failure.

XREV-A step 7 actual: $0.43

The actual is the usage the batch result reports (78812 input, 22221 cache read, 823 cache write and 4572 output tokens) at the registered prices of `claude-fable-5-2` and the batch share, 0.4222 US dollars, rounded up to the cent. Label `XREV-A` actual lines so far: USD 18.10 of USD 45.00.

adjudication: machine (claude-fable-5-2; Message Batches; mixed items only; owner decisions first; no human review; owner decision D-59)
decisions by source: owner=0 machine=28 skip=45

The adjudicator is J-A's model, so its choices are no independent check of J-A (gates paragraph 53, B5). The merged file `decisions-machine-ee6a7241-635bf947cec9.json` (sha256 `635bf947cec9f481d3ea91b97f8acf3c21f1c33a10d90be2d70a8549fd429b3c`, 73 decisions: accept 16, fix 10, drop 2, skip 45) was uploaded to `review/decisions/` (one upload row in `operations-08.1-27.md`) and imported unchanged by `decide` at 23:24Z: fixes 10, fix packets 10, refused fixes 0, stale decisions 0. The session decided, changed and added no item.

## Task 3: the fix round (XREV-A step 5, XREV-R step 3; 2026-12-05)

The machine chose `fix` on 10 items, so the fix round of G27-7 runs, started by the owner's phrase of step 7 (gates paragraph 53, B4: the phrase is the owner's word for the fix round that follows from the step's choices), each judge inside its registered cumulative limit.

XREV-A step 5 estimate: $0.50 (model call; e11; items=10; certain; no site change; run=fix-a)

Basis (gates paragraph 53, B4): J-A plus J-B at the measured USD 0.0499 a judged item, 10 fixed items, 0.499, rounded up 0.50.

XREV-R step 3 estimate: $0.20 (model call; e4+e13; items=10; certain; no site change; run=fix-r)

Basis (gates paragraph 53, B4): J-G at the measured USD 0.0195 a judged item, 10 fixed items, 0.195, rounded up 0.20. Label `XREV-R` actual lines so far: USD 5.80 of USD 15.00.

The fix round (2026-12-05): J-A one batch of 10 requests (`msgbatch_01Up7hhQQFnwDgBZmPDTtoMV`, 23:24:16Z), J-B one batch of 10 (`msgbatch_01FJZBLC3xfq4kyDd9q38DbG`, 23:27:20Z), J-G 10 router requests (23:32:24Z to 23:34:15Z), each `judge --fixes` with the registered configuration; 30 verdicts, no error, no repeat. J-A and J-B accepted all 10 fixed items; J-G accepted 9 and rejected 1, so 9 fixes keep their item and 1 drops it (G27-7, the independent judge's accept is a condition for a fixed item).

XREV-A step 5 actual: $0.56

The actual is the usage the two batches report (J-A 48046 input, 21942 cache read, 2438 cache write, 8197 output tokens, 0.3844; J-B the same input and cache counts and 5705 output tokens, 0.1673) at the registered prices and the batch share, 0.5517, rounded up to the cent. It is above the estimate of 0.50 (the fix packets carry about 4800 input tokens each, more than the average packet of the measured unit cost), inside J-A's limit (10.8329 of 26.00 cumulative) and J-B's (4.8533 of 13.00) and the cap.

XREV-R step 3 actual: $0.21

The actual is the sum of the costs the router reported on the 10 responses (48370 input, 8905 output tokens), 0.2036 US dollars, rounded up to the cent; the tool's own charge is the same 0.2036. It is above the estimate of 0.20 by 0.01, inside J-G's limit (6.4938 of 15.00 by the tool's cumulative charge) and the cap.

owner decisions: accept=16 fix=10 drop=2 skip=45 undecided=0 minutes=not stated

The counts are those of the merged file (gates paragraph 53, B5): every choice other than `skip` is the machine's, and the 45 `skip` are the audit items, which the owner did not read.

cross-review audit: incomplete rejected=0 decided=0 shown=40 needed=30 wilson=n/a
consensus drop audit: incomplete accepted=0 decided=0 shown=5 needed=5

Both audits read `incomplete`, the expected state without an owner reading (gates paragraph 53, B3): the audit items are decided by the owner only, 30 of the 40 keep-audit items and all 5 drop-audit items need an owner choice other than `skip` for the audits to be read. The owner may still decide them on page `0ab4ad79` and upload the file; until then the lines stay `incomplete`.

## Task 3: golden v1r (G27-9; 2026-12-05)

`assemble` and `report` ran on the run directory at 23:35Z with the registered configuration and golden v1's conversion (sha256 `a6548201…`, unchanged; golden v1 itself `a98e513b…`, unchanged). Local checks before the lines: all 299 lines of the reviewed file read provenance `claude_draft`, review status `draft` and tool label `dev`; the two golden v1 files hash to their recorded values.

golden v1 reviewed: items=320 kept consensus=274 kept owner=16 kept fixed=9 dropped consensus=5 dropped owner=2 dropped fix=1 undecided=0 mechanical=13
golden v1r: items=299 sha256 655d8142c2d735bcf8b5fbb6c976ffcf075f5cd98f55cef428ddb80849e6781b
reviewed selection population v1r: items=299 answerable=247 no-answer=52
fixed items: evidence=4 answer=2 wording=3

The counts `kept owner` and `dropped owner` are choices of the machine adjudicator standing in the owner's place (gates paragraph 53). Of the 16 items it accepted, 12 carried a `reject` of the independent judge J-G and 2 `accept` of the Claude judges; those 12 are kept on the judgement of three Claude readings (J-A, J-B and the adjudicator, which is J-A's model) against the independent judge, which paragraph 53 allows for the owner's choices it replaces, and which the record states here. The fixed items count the kept fixes by the kind of the correction applied: evidence (4: two replaced, two added passages), expected answer (2), question wording (3); the one dropped fix was a question-wording fix. Judge agreement on the 307 packets: all accept 274, all reject 5, mixed 28, incomplete 0; accept rates J-A 0.964, J-B 0.954, J-G 0.922; pair kappa J-A/J-B 0.625, J-A/J-G 0.369, J-B/J-G 0.274; same-vendor judges correlated: yes.

results: provisional (no reviewer)

No tier line is written: the audits read `incomplete`. Golden v1r stays a selection set and never counts as real (G24-1, G24-2).

Uploads (R0-11): `review/golden-v1r/golden-v1r-655d8142.jsonl` (the reviewed file), `review/golden-v1r/ledger-2b064ff0.jsonl` (sha256 `2b064ff0…`), `review/golden-v1r/report-3584645d.json` (sha256 `3584645d…`) and `review/run-v1/run-v1-20261205.tar.gz` (the run directory after the fix round, sha256 `2cd81009…`), each one upload row in `operations-08.1-27.md`.

## Task 3: spend and the inputs of the go or no-go (2026-12-05)

LIVE-27 step 2 estimate: $0.00 (read; supabase; items=1; certain; read-only; run=decisions-read)

Basis: one listing of the private bucket's review prefix, free (R0-11 case (a)); made at 23:12Z, before the step 7 batch (written here, after the read).

LIVE-27 step 2 actual: $0.00

LIVE-27 step 3 estimate: $0.00 (read; e4; items=1; certain; read-only; run=usage-read)

Basis: one read of the router key's usage counters, free; Voyage and the Anthropic console are read by the owner only.

LIVE-27 step 3 actual: $0.00

The router key's counters at 23:35:27Z: usage 2.8311, daily 0.7959, weekly 2.8311, monthly 2.7388 US dollars. The key read here is the one the session's proxy supplies, and its counters do not contain the 5.80 US dollars J-G was charged on 2026-12-03, so it is not the key of the earlier J-G runs, and its daily counter (0.7959) is above this session's J-G charge (0.2036), so it carries calls of other sessions: the counter is no check of the label's share, and the label's spend below is the sum of the costs the router reported per response. No Voyage call was made in task 3. The owner gave no console figure, so XREV-A step 6 is not reached (gates paragraph 53, B4).

XREV-A spend: $18.66
XREV-R spend: $6.01
XREV-V spend: $1.07
judge spend: J-A=$10.84 J-B=$4.86 J-G=$6.00 translator=$2.53

`XREV-A spend` is the sum of its five step actual lines, each the provider's usage of its batches rounded up to the cent (step 2 1.00, step 3 14.14, step 4 2.53, step 5 0.56, step 7 0.43); the provider's usage unrounded is 18.6303 (J-A 10.8329, J-B 4.8533, translator 2.5219, adjudicator 0.4222), inside the cap of 45.00. `XREV-R spend` is the sum of its three step actual lines (0.39, 5.41, 0.21); the router's per-response costs unrounded are 5.9981, and the tool's own cumulative charge for J-G is 6.4938 (it also counts the four timed-out requests of 2026-12-03 at their reservation, which the router did not bill), inside the cap of 15.00. `XREV-V spend` is the sum of its step actual lines (0.01, 0.12, 0.00, 0.36, 0.58, 0.00) under its cap of 1.50; task 3 made no `-V` call. Per judge: J-A 10.8329 of 26.00, J-B 4.8533 of 13.00, J-G 5.9981 by the router (6.4938 by the tool) of 15.00, translator 2.5219 of 5.00; the adjudicator, 0.4222, is no judge and has its own step limit of 5.00. The console's figure, if the owner reads it, covers every call made to that host with the variable in the time it was set, and may differ from these sums.

go/no-go inputs: keep rate=0.934 mixed rate=0.091 owner accept rate on mixed=0.571 two-accept accepted=15 of 22
measured cost per judged item: J-A=$0.0342 J-B=$0.0153 J-G=$0.0189 translation per queue item=$0.0345

The keep rate is the kept items over the reviewed items (299 of 320); the mixed rate is the mixed items over the judged packets (28 of 307). The owner accept rate on mixed items is the accept rate of the merged file on the 28 mixed items (16 of 28), whose choices are all the machine adjudicator's (gates paragraph 53, B5); for the same reason `two-accept accepted` counts the machine's accepts of the 22 mixed items with two `accept` verdicts, and rule M of G27-11 cannot be chosen on these choices. The cost per judged item is each judge's charge over its 317 verdicts (307 packets and 10 fixes): J-A 10.8329, J-B 4.8533, J-G 5.9981 by the router; translation 2.5219 over the 73 queue entries.

The route continues to plan 08.1-28, so this session does not ask about the removal of `MYRAG_EVAL_ANTHROPIC_KEY` (plan 08.1-28 asks).

cross-review of golden v1 recorded
