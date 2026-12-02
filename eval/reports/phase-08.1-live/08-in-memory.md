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
