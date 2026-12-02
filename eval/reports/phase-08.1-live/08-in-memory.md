# Phase 8.1 plan 08.1-08: in-memory check H1 (provisional headroom)

This record holds counts, hashes, dates and register copies only: no corpus text, no question, no answer and no secret value.

registered before run
gates commit: 54cd855924e07ae31689b7035cfb8b5a3cbf864a
golden v1 sha256: a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f
manifest in force: v1 sha256 909431e0dc8a1df5883b932f9ed2c5d63734bac02e5483feb1d35d4e1c6aaf8b files=790
MEMORY cap approved: $4.00 (2026-11-30)
results: provisional (no reviewer)

## Register copies

M1: use: yes (2026-11-30)
M2: use: yes (2026-11-30)
M4: use: yes (2026-11-30)
M10: use: yes with condition (2026-11-30)
M11: use: yes with condition (2026-11-30)
M13: use: yes with condition (2026-11-30)
M14: use: yes with condition (2026-11-30)
M15: use: yes with condition (2026-11-30)
T1: use: yes (2026-11-30)
E1 evaluation use: allowed (2026-11-29)
E3 evaluation use: allowed (2026-11-30)
E4 evaluation use: allowed (2026-11-30)
E5 evaluation use: allowed (2026-11-30)
E10 evaluation use: allowed (2026-11-29)
E10 customer data: refused (2026-11-29)
licence rows checked: M1 M2 M4 M10 M11 M13 M14 M15 T1
egress rows checked: E1 E3 E4 E5 E10

## Steps of label MEMORY

Each step was taught first (`08.1-08-CHECKPOINT.md`) and started by the owner (owner decision D-39).

MEMORY step 1 estimate: $0.00 (read; supabase; items=26; certain; read-only; run=export)
MEMORY owner start: 2026-11-30
MEMORY step 1 owner start: 2026-11-30

After the gates amendment of 2026-11-30 that rebuilt the golden v1 conversion (plan 08.1-08):

gates commit: a28c08dc41f532ba032568c5a7a2c60134b09e00

The first run of step 1 (2026-11-30, 19:38Z to about 19:49Z) stopped at the second taught stop point. It filtered on the documents but not on the chunks, so it also read chunk rows that are not current (more than 117000 rows from the 789 ready documents against 25039 in the inventory). The session stopped it, kept nothing (the partial file was deleted) and wrote no export line. Reads only, no write, nothing spent. The corrected script adds the chunk filters every retrieval function applies (current and ready); the rerun of step 1 waits for the owner's word.

Owner report relayed by the orchestrator (2026-11-30, about 19:45Z, original words "OpenRouter 设置好了"), for the account settings that decision N2 attaches to row E4:

M-6: training-use endpoints disabled; ZDR not enabled (shared account serves live sites) (2026-11-30)

The owner started the rerun of step 1 with the corrected script on 2026-11-30 at about 19:55Z (original words "开始这一步", relayed by the orchestrator); the line of step 1 above covers the same step on the same day.

MEMORY step 1 actual: $0.00
export: chunks=25039 sha256 3ccec073e8cdffe25cfef23516ab53263af2890fb8eddfa7b009d9fd8c8d6ade

The export (26 read pages, 25039 chunks, equal to the inventory) is private; it is kept in the private bucket under `medical/phase-08.1/memory/chunks.v1/` as five gzip parts with a hash list, because the whole file is above the bucket limit.

MEMORY step 2 estimate: $1.85 (model call; e4+e3+e1+e5+e4; items=101486; uncertain; no site change; run=h1)

Basis of the step 2 estimate: local cl100k token counts of the export (9465701 tokens) and of the 266 answerable selection questions (8164 tokens), times the research table unit prices (text-embedding-3-small 0.02, voyage-4-large 0.12, Qwen3-Embedding-8B 0.01, BGE-M3 0.01, multilingual-e5-large 0.01 US dollars per million tokens), which gives 1.42, plus 30 percent because each provider counts with its own tokenizer; that is why it reads uncertain. The counter refuses any call above 1.85 or above what is left of the 4.00 cap.

After the merge of planning revision 3 (amendment paragraph 21, revision gates commit 1cf875b6) into the branch of plan 08.1-08, the registration in force (R0-3):

gates commit: 33328235f65edb71ec0a1a1115f09ac6f4ef76d8

MEMORY step 2 owner start: 2026-11-30
MEMORY step 2 actual: $1.41

The actual is the provider usage reported on every call (100127 texts sent) times the research table unit prices; a free-token allowance on the Voyage account may make the charged amount lower. Every vector is kept in the private directory under the sha256 of the text sent and the model id.

## H1, embedder headroom at rerank depth (provisional)

Scored locally on the 266 answerable items of the selection population (golden v1, machine-drafted, 319 evidence spans, 3 spans without a matching chunk count as missed). Each pool fuses a BM25 ranking of the export with one model's dense ranking (reciprocal rank fusion, k 60, 200 per leg). A span is found when a chunk of its document in the top k contains its normalised quote or 80 percent of the quote's word tokens. Paired bootstrap against the default pool on recall at 50, 10000 resamples, seed 20261128; the reading is the 95 percent interval of the mean difference.

H1 default: recall@50=0.883 recall@100=0.908
H1 M10: recall@50=0.908 recall@100=0.936 vs default shown better
H1 M2: recall@50=0.898 recall@100=0.919 vs default no difference shown
H1 M1: recall@50=0.887 recall@100=0.904 vs default no difference shown
H1 M4: not run (owner decision)

The M4 embeddings stopped twice on an HTTP 521 from the router (its upstream unavailable), the second time after 23946 of 25305 texts; the owner had decided at about 22:01Z to resume once and to stop on a second failure, so the model has no numbers. Differences on recall at 50 against the default pool, with the 95 percent interval, are +0.024 [+0.004, +0.047] for M10, +0.015 [+0.000, +0.034] for M2 and +0.004 [-0.015, +0.023] for M1 (number file).

headroom: shown (default pool recall at 50 = 0.883)
headroom status: provisional (formal reading: plan 08.1-21)

provisional headroom recorded

## Plans 08.1-21 and 08.1-23

The fourth planning revision (amendment paragraph 29 and the paragraphs after it) and the fine-tune line were merged on this branch in merge commit c389512b; the registration in force for plans 08.1-21 and 08.1-23 (R0-3):

gates commit: 1a473e7f271536f3c7a64661b176b8b28cc02a48

Amendment paragraph 35 was put in force from the owner's word of 2026-12-02; the registration in force from then on (R0-3):

gates commit: b5d35921f332d83985a4012707972ba8c686fa4f

The owner's word of 2026-12-02, about 14:26Z, relayed by the orchestrator, original words: "同意第 35 段；MEMORY 上限 4.90；H2 不做；默认模型走 OpenRouter；同意脚本偏差；FT 等向量好了再跑第 11 步。开始第 9 步，开始第 10 步，开始第 3 步，开始第 7 步，开始第 12 步，开始第 13 步，开始第 14 步，等 FT 向量好了开始第 11 步，最后开始第 8 步". From it, the higher cap of the label (R0-5):

MEMORY cap approved: $4.90 (2026-12-02)

Rulings in the same word, each in one sentence. The default model's calls (steps 7 and 12) go to row E3 through the router of row E4, as plan 08.1-08 sent them; their lines name row E3 as registered. Script deviation one, approved: the formal export runs plan 08.1-08's export script with its runaway bound given as an argument (the v1 bound of 26039 rows would stop an export under manifest v2), and nothing else changed. Script deviation two, approved: plan 08.1-08 left no usage script, so the usage read of step 8 runs a new one that sums the provider-reported usage booked by the step scripts and reads the router's key counters.

MEMORY owner start: 2026-12-02

MEMORY step 9 estimate: $0.00 (read; supabase; items=32; certain; read-only; run=export-formal)
MEMORY step 9 owner start: 2026-12-02

formal export: chunks=32524 sha256 00a34a5bc6136ec2ee1f33947f237f222926f144e31503daa4bc282d85f6c1f1
MEMORY step 9 actual: $0.00

The formal export (33 read pages, private) holds every chunk of the first export unchanged and 7485 chunks more, from the 193 documents plan 08.1-06 added; no chunk of the first export is gone or changed.

MEMORY step 10 estimate: $0.53 (model call; e1+e5; items=22221; certain; no site change; run=h1-formal)

Basis of the step 10 estimate: a local count of the formal export's texts no vector exists for, 7407 distinct texts for each of M10, M2 and M1 (2896992 cl100k tokens each), times the research table unit prices (0.12, 0.01 and 0.01 US dollars per million tokens, read 2026-11-28 and so within seven days), which gives 0.41, plus 30 percent; the counter refuses any call above 0.53 or above what is left of the 4.90 cap. M4 has no numbers in H1 and is not sent; the default document vectors come with the export.

MEMORY step 10 owner start: 2026-12-02
MEMORY step 10 actual: $0.41

The actual is the provider usage reported on every call (7407 texts for each model) times the research table unit prices: M10 0.355, M2 0.030, M1 0.025 US dollars. The new vectors are kept privately beside the H1 vectors under the same keys.

Scored as H1 was, on the formal export (32524 chunks) with the same items, rule, seed and resamples; differences on recall at 50 against the default pool, with the 95 percent interval, are +0.024 [+0.004, +0.047] for M10, +0.015 [+0.000, +0.034] for M2 and +0.004 [-0.015, +0.023] for M1 (number file, `h1_formal`).

formal H1 default: recall@50=0.883 recall@100=0.897
formal H1 M10: recall@50=0.908 recall@100=0.921 vs default shown better
formal H1 M2: recall@50=0.898 recall@100=0.915 vs default no difference shown
formal H1 M1: recall@50=0.887 recall@100=0.897 vs default no difference shown
formal H1 M4: not run (owner decision)
formal headroom: shown (default pool recall at 50 = 0.883)
headroom confirmation: confirmed (re-measured)

MEMORY step 3 estimate: $0.00 (read; agency+supabase; items=2; certain; read-only; run=listing-reads)
MEMORY step 3 owner start: 2026-12-02

The two reads of step 3 were the public listing (row T1, file sha256 cd02b785ef2c204a45a51970c9e2d4bf26e48e90d57c5f78b87367b009c6ae64) and the eval tenant's document table (1073 rows, 982 ready and current); the bucket read of earlier hosted rerank lists was not needed, because H2 is not run, and was not made.

MEMORY step 3 actual: $0.00

The owner declined the open reranker check in the word above ("H2 不做"): no row was chosen, nothing was downloaded, sent or rented for it, and steps 4, 5 and 6 were not made.

H2 hosted lists: not available
H2 local weights: none
H2 hosted calls: none
H2 rented host: none
H2 M13: not run (owner decision)
H2 M14: not run (owner decision)
H2 M15: not run (owner decision)
open reranker close to hosted: no

MEMORY step 7 estimate: $0.40 (model call; e3; items=32524; certain; no site change; run=h3)

Basis of the step 7 estimate: a local cl100k count of the simulated text of every chunk of the formal export (the document's attribute line from the listing, the stored section path and the chunk text; 15361073 tokens) times the research table unit price of the default model (0.02 US dollars per million tokens, read 2026-11-28), plus 30 percent; the counter refuses any call above 0.40 or above what is left of the 4.90 cap. The requests go through the router of row E4 to row E3, as the owner's word rules.

MEMORY step 7 owner start: 2026-12-02
MEMORY step 7 actual: $0.31

The actual is the router's reported usage (15361073 tokens for 32524 texts) times the unit price. The simulated texts were built mechanically from the listing and the document table, one attribute line per document (product name, active substances, ATC code, forms, holder, document kind; 982 documents, none without listing rows) above the stored section path; no golden item was read to build them.

Both simulations were read on the formal export, the export in force, against its default fused pool (recall at 10 of 0.766 on the 266 answerable items), with the paired bootstrap of G08 (10000 resamples, seed 20261128). With the simulated header in the lexical and the embedded text, recall at 10 is 0.878, a difference of +0.113 [+0.073, +0.154]. With the mechanical dictionary of G12-1 (450 entries, 2504 product-name variants of the 251 ATC codes of the current documents; 175 names dropped as mapping to more than one active substance) expanding the lexical query under the caps of 8 matches, 24 added tokens and one hop, 111 answerable questions were expanded and recall at 10 is 0.764, a difference of -0.002 [-0.019, +0.015].

header simulation: shown better
dictionary simulation: no difference shown
dictionary simulation, no-answer items with a top-10 expansion-only hit: 23 of 54

The no-answer count reads the lexical leg's top 10 (a chunk in the expanded lexical top 10 that the unexpanded one lacks), because the 54 no-answer questions of the selection population have no stored query vector and this check makes no call. Scratch packages, in a scratch virtual environment and not in the repository: Python 3.11.18, numpy 2.4.6, tiktoken 0.14.0, torch 2.5.1+cpu, sentence-transformers 3.3.1, transformers 4.46.3, huggingface-hub 0.36.2 (the last three unused, as H2 was not run).

in-memory checks recorded

The owner chose the order of the screen's steps in the word above ("开始第 12 步，开始第 13 步，开始第 14 步，等 FT 向量好了开始第 11 步"): steps 12, 13 and 14 are made now and step 11 when the fine-tuned vectors are ready; the lines that report steps 12 to 14 are written below the lines of step 11, after it.

MEMORY step 12 estimate: $0.01 (model call; e3+e1+e5; items=813; certain; no site change; run=screen-latency)

Basis of the step 12 estimate: the local cl100k count of the 266 answerable questions and 5 warm-up questions for each of the default model, M10 and M2 (8270, 8270 and 13385 tokens with M2's instruction) times the research table unit prices (0.02, 0.12 and 0.01 US dollars per million tokens, read 2026-11-28), plus 30 percent, rounded up to the cent; the counter refuses any request above 0.01 or above what is left of the 4.90 cap. The default model's requests go through the router of row E4 to row E3, as the owner's word rules.

MEMORY step 12 owner start: 2026-12-02
MEMORY step 12 actual: $0.00

The actual is the providers' reported usage of the 813 requests (USD 0.0013) times the unit prices, rounded to the cent; the timings are kept privately until the lines of step 11 stand.

MEMORY step 13 estimate: $0.16 (model call; e1; items=13300; certain; no site change; run=backbone-lite)

Basis of the step 13 estimate: the local cl100k count of the requests on the formal export's default pool, the question and each of the first 50 chunks (5817068 tokens), times the research table unit price of rerank-3-lite (0.02 US dollars per million tokens, read 2026-11-28), plus 30 percent; the counter refuses any request above 0.16 or above what is left of the 4.90 cap.

MEMORY step 13 owner start: 2026-12-02
MEMORY step 13 actual: $0.12

The actual is the provider's reported tokens of the 266 requests (5896883) times the unit price; the reranked lists and timings are kept privately until the lines of step 11 stand.

MEMORY step 14 estimate: $0.57 (model call; e1; items=19950; certain; no site change; run=backbone-k75)

Basis of the step 14 estimate: the local cl100k count of the requests on the formal export's default pool, the question and each of the first 75 chunks (8710401 tokens), times the research table unit price of rerank-3 (0.05 US dollars per million tokens, read 2026-11-28), plus 30 percent; the counter refuses any request above 0.57 or above what is left of the 4.90 cap.

MEMORY step 14 owner start: 2026-12-02
MEMORY step 14 actual: $0.44

The actual is the provider's reported tokens of the 266 requests (8838821) times the unit price; the reranked lists and timings are kept privately until the lines of step 11 stand.

Amendment paragraph 36 was put in force from the owner's word of 2026-12-02, about 15:15Z (original words: "C-T 改为相对上限：慢端不超过默认模型，写段落后再跑第 11 步"); the registration in force from then on (R0-3):

gates commit: 8cda8706cda8e4675831bac4f286465e46fd4f09

Before the sheet of step 11, the check of G22-1 as paragraph 35 places it here: a comparison of private lists with no call. The bundle of plan 08.1-15 (run ft-20261201T073024Z-259f64; the fine-tune record holds its `train-role check:` line) and the tuned model are already in the session's private directory, so the free reads of label CLOSING, step 3 (`ft-list`) and step 6 (`ft-model`), are not needed and were not made. The bundle's train-split documents were matched to the eval tenant's documents by normalised chunk text (284 of 284 matched, all of them in the TRAIN list) and compared by file name with the VERDICT and SELECT lists and by document with the evidence documents of the 320 items of the selection population (92 documents).

leakage check: training documents=284 in VERDICT=0 in SELECT=0 evidence documents of the selection population=0
leakage: none found

MEMORY step 11 estimate: $1.90 (model call; e1; items=66500; certain; no site change; run=screen-rerank)

Basis of the step 11 estimate: the local cl100k count of the requests on the five pools of the formal export, the question and each of the first 50 chunks (default 5817068, M10 5686843, M2 5896269, the tuned model 5832434 and M1 5867172 tokens, 29099786 in all), times the research table unit price of rerank-3 (0.05 US dollars per million tokens, read 2026-11-28), plus 30 percent; the counter refuses any request above 1.90 or above what is left of the 4.90 cap. With the label's actual lines so far (2.69) the label reaches 4.59, inside the cap, so no pool is cut (paragraph 35). The pools are sent in the order default, M10, M2, the tuned model, M1. The owner's word of 2026-12-02 started this step once the tuned model's vectors were complete, which the orchestrator relayed at about 20:42Z.

MEMORY step 11 owner start: 2026-12-02
MEMORY step 11 actual: $1.47

The actual is the provider's reported tokens of the 1330 requests times the unit price; the reranked lists and the timings are kept privately. Each list is read at depth 10 on the 266 answerable items of the selection population, with the evidence rule of H1; the readings are the paired bootstrap of G08 against the default model's list (10000 resamples, seed 20261128), and the pool recall at 50 is the number of each model's formal H1 line (the tuned model's from its own pool on the formal export).

screen default: recall_at_10=0.875 mrr_at_10=0.691 doc_at_1=0.598 pool recall@50=0.883
screen M10: recall_at_10=0.890 mrr_at_10=0.697 doc_at_1=0.602 pool recall@50=0.908 vs default recall_at_10 no difference shown mrr_at_10 no difference shown doc_at_1 no difference shown
screen M2: recall_at_10=0.884 mrr_at_10=0.690 doc_at_1=0.594 pool recall@50=0.898 vs default recall_at_10 no difference shown mrr_at_10 no difference shown doc_at_1 no difference shown
screen FT: recall_at_10=0.878 mrr_at_10=0.691 doc_at_1=0.602 pool recall@50=0.891 vs default recall_at_10 no difference shown mrr_at_10 no difference shown doc_at_1 no difference shown
screen M1: recall_at_10=0.875 mrr_at_10=0.690 doc_at_1=0.598 pool recall@50=0.887 vs default recall_at_10 no difference shown mrr_at_10 no difference shown doc_at_1 no difference shown
rerank calls K50: p50 250 ms p95 498 ms tokens per question=22169 calls=266

Differences against the default model's list with their 95 percent intervals (number file, `screen`): M10 recall at 10 +0.015 [-0.004, +0.036], MRR at 10 +0.006 [-0.003, +0.017], doc at 1 +0.004 [-0.008, +0.019]; M2 +0.009 [-0.006, +0.026], -0.000 [-0.006, +0.004], -0.004 [-0.011, +0.000]; the tuned model +0.004 [-0.015, +0.023], +0.000 [-0.010, +0.011], +0.004 [-0.008, +0.015]; M1 +0.000 [-0.019, +0.019], -0.000 [-0.005, +0.004], +0.000 [+0.000, +0.000]. The lines of the tuned model and of M1 are read by no rule (paragraph 35).

screen latency default: p50 378 ms p95 515 ms calls=266 host=E3
screen latency M10: p50 232 ms p95 271 ms calls=266 host=E1
screen latency M2: p50 385 ms p95 1028 ms calls=266 host=E5
screen latency FT: local p50 135 ms p95 180 ms calls=266 (no endpoint)
screen latency limit: p95 515 ms (default model, factor 1.00)

The latencies are those of step 12 and, for the tuned model, of one local query encoding in this session (4 CPU threads, 5 uncounted warm-ups, 266 single-question encodings, nearest rank). By the owner's ruling the default model's requests went through the router of row E4 to row E3, so its time, and with it the limit, includes the router's own part and is likely higher than a direct call to the provider would give; M10 and M2 were measured on their registered hosts. A time measured from a session is no time of the site.

Paragraph 36 changed the latency limit of the challenger rule after step 12 was made and with its times known: the line in force reads against the default model's measured p95, and the line of the rule registered before step 12 (200 ms) stands directly above it, read by no rule.

screen challenger (200 ms rule): none
screen challenger: none
screen runner-up: none

fine-tuned entry: made

backbone lite: recall_at_10=0.873 mrr_at_10=0.682 doc_at_1=0.605 vs rerank-3 recall_at_10 no difference shown mrr_at_10 no difference shown doc_at_1 no difference shown
rerank calls lite: p50 244 ms p95 454 ms tokens per question=22169 calls=266
backbone K75: recall_at_10=0.873 mrr_at_10=0.690 doc_at_1=0.598 vs K50 recall_at_10 no difference shown mrr_at_10 no difference shown doc_at_1 no difference shown
rerank calls K75: p50 288 ms p95 472 ms tokens per question=33229 calls=266

Against the list of step 11 at depth 50, the lighter reranker differs by -0.002 [-0.006, +0.000] in recall at 10, -0.009 [-0.031, +0.014] in MRR at 10 and +0.008 [-0.034, +0.049] in doc at 1; depth 75 by -0.002 [-0.006, +0.000], -0.000 [-0.001, +0.000] and +0.000 [+0.000, +0.000] (number file, `backbone`). The two forms of the backbone differ in the lexical leg (the experiment's BM25 here, the application's lexical search on the site), in the fusion code and in the rerank depth (50 here, the application's cap of 75 on the site); a time measured from a session is no time of the site.

embedder screen recorded

MEMORY step 8 estimate: $0.00 (read; usage; items=1; certain; read-only; run=usage-read)
MEMORY step 8 owner start: 2026-12-02
MEMORY step 8 actual: $0.00

The usage read sums, per step and model, the usage each provider reported on every call of the label and booked by the step scripts: USD 2.7521 for steps 7, 10 and 11 to 14 of this session, beside USD 1.41 for step 2 of plan 08.1-08 (its actual line, from the provider usage reported then), USD 4.1621 in all; steps 1, 3, 8 and 9 were free reads. The router key's own counters (one read-only call) cover a key shared with live sites and with other plans, so they bound the router's part from above (USD 10.99 on the day, all uses together) and do not count the label; the Voyage and DeepInfra dashboards are the owner's to read. The spend line below is that sum rounded up to the next cent; it is at least the sum of the label's actual lines (USD 4.16) and inside the cap of USD 4.90.

MEMORY spend: $4.17

in-memory record closed
