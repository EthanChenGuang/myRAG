# Phase 8.1 plan 08.1-15: the fine-tune arm

This record holds counts, hashes, dates and register copies only: no corpus text, no generated query, no pair, no weight and no secret value.

registered before run
gates commit: 33328235f65edb71ec0a1a1115f09ac6f4ef76d8

## Task 1: preconditions in the registered order

headroom: shown (default pool recall at 50 = 0.883)
headroom basis: provisional
results: provisional (no reviewer)

The headroom line above is copied unchanged from `08-in-memory.md`, which reads it as provisional (formal reading: plan 08.1-21). No confirmation line stands there on the day this record was opened.

C1: use: yes with condition (2026-11-29) condition names training
M1: use: yes (2026-11-30)
M3: use: yes (2026-11-30)
M4: use: yes (2026-11-30)

Precondition 3, the host, was put to the owner with the teaching of step 1 of label FT-TRAIN (`08.1-15-CHECKPOINT.md`). Owner answer relayed by the orchestrator (2026-11-30, about 22:15Z, original words "A，开始这一步"): RunPod Secure Cloud, one L40S, rented per run, and step 1 started.

fine-tune host: cloud GPU per run (2026-11-30)
FT-TRAIN cap approved: $10.00 (2026-11-30)
FT-TRAIN owner start: 2026-11-30
FT-TRAIN step 1 estimate: $0.00 (download; runpod; items=1; certain; read-only; run=host-terms)
FT-TRAIN step 1 owner start: 2026-11-30

The session ran the owner-started read at 2026-11-30T22:20:02Z: one public page, HTTP 200, archive sha256 b57cf1a2e56d476bb9c4fc26f14f2c2ddaa71e28dae379db86f30b4f66f179ed, kept in the git-ignored sheets directory and in the private bucket. Its wording on retention, use of customer content and deletion, with the page's date, is now in row E7 of the egress register.

FT-TRAIN step 1 actual: $0.00

Owner egress decision for the host, relayed by the orchestrator (2026-11-30, about 22:23Z, words "E7 allowed（已看过条款）"), given after the terms excerpts with their two conflict points were shown; the conditions stand in row E7 of the register (bundle only, no network volume, pod and volume deleted right after the run).

E7 evaluation use: allowed (2026-11-30)
E6 evaluation use: allowed (2026-11-30)
E3 evaluation use: allowed (2026-11-30)
E4 evaluation use: allowed (2026-11-30)

The embeddings of the training tenant's ingest and of the query vectors go through OpenRouter (row E4), as the medical site's deployment value `RAG_OPENAI_EMBEDDINGS_VIA=openrouter` routes them; row E3 names the same model. Orchestrator decision of 2026-11-30, open to the owner's correction.

## Task 2: the tool configuration, the subset, and the commands of label FT-DATA

After the gates amendment of 2026-11-30 that registers the fine-tune tool configuration (paragraph 22, G15-0):
gates commit: 3d7355c0631fdb427f577f2f9869de698f4d6542
The file that amendment registered, finetune.medical.json at sha256 d6ead51fbc65eb2b3ea9db800f1ebb092434206f4bd0018f085af9eff98bac2f, was the tool configuration until gates amendment paragraph 23 of 2026-12-01, and the queries of 1073 of the 9639 eligible chunks were generated under it. The line that names the configuration stands below, under that amendment, with the hash in force.

FT-DATA cap approved: $10.00 (2026-11-30)
FT-DATA credit allowance approved: $100.00 until 2026-12-03 (2026-11-30)

The allowance is the owner's decision D-45 of 2026-11-30 (about 15:11Z, original word "放宽", relayed by the orchestrator): steps 2, 3 and 6 of this label, started by the owner on 2026-12-02 at the latest, are paid from the API credit of the owner's Anthropic organization (row E6, model claude-sonnet-5, D-47); the cash cap is unchanged.

The draw was made once, before anything was ingested, from the `TRAIN` list of plan 08.1-03 (504 documents, sha256 11c32755…) and the groups of its split record; the file-to-group map is the manifest v1 metadata (790 files), and the groups it gives match the `TRAIN` list exactly. No group was left out for missing chunk rows. Each group's estimate uses the chunk rows of plan 08.1-08's private export (25039 chunks, sha256 3ccec073…), the tools' own estimators (`generate.estimate_batch_usage` and `plan_batches`; the filter and the audit as the plan states them) and the research table's prices. The drawn subset manifest is private (sha256 0de63a71248942065a5c6b1793a3c2068fb9d48d5eef798904799b7c66856c9a). The whole `TRAIN` part would come to about $81.71 locally; the next group in the order would have added about $0.78 and crossed the limit.

training subset limit: $66.00 (60 percent of cap $10.00 + credit $100.00; 2026-11-30)
training subset: seed=20261130 groups=49 of 64 documents=386 chunks=11878 local estimate=$65.37 projected pairs=35634 minimum pairs=1280

Owner words relayed by the orchestrator (2026-11-30, about 22:31Z, original "组织建好了，开始 ingest 试运行，开始 consent"): the organisation was created by the owner in the rag-med interface; the ingest dry run and the consent grant are started.

FT-DATA owner start: 2026-11-30
FT-DATA command organisation owner start: 2026-11-30

The organisation was looked up read-only by its name: exactly one match, created 2026-11-30 22:28:15Z, one member with the role owner, no documents. Its id is the tenant key of this arm (training tenant `o:71bd9aa6…`; the full id is in the private sheet).
FT-DATA command ingest dry run owner start: 2026-11-30

The session ran the owner-started dry run on 2026-11-30 from 22:50:56Z to 23:00:48Z (local Docling sidecar with the ingest worker and a local app pointed at the medical project, access switch matched to the database flag `false`, embeddings through OpenRouter, row E4). Batch f1fade7e…: inventory 386 files, 129833320 bytes, about 4760 pages; duplicates 0 inside the source and 0 already in the knowledge base; 20 sample files parsed (20 dry-run jobs ready); projected cost $0.047598 (embeddings only, openai-3-small-1536; premium parse $0.00); projected wall time 76.3 minutes; exit 2 (report only). The worker was stopped after the report.

Owner words relayed by the orchestrator (2026-11-30, about 23:05Z, original "开始 ingest 正式，开始导出"): the ingest batch and the export (step 1) are started; the batch runs with `--budget 0.10` (orchestrator decision, told to the owner: a cap stop at the projection's $0.05 would leave a partial tenant).

FT-DATA command ingest batch owner start: 2026-11-30

The ingest batch ran from 2026-11-30 23:04Z to 2026-12-01 07:29Z on the local stack (local Docling sidecar with the ingest worker, local app on the medical project, embeddings through OpenRouter, row E4), with three deviations the orchestrator accepted and that the summary names: (1) the OpenAI client of the local app did not use the session's proxy, so the first 40 embedding calls were refused with 401 and failed; the app was restarted with `--require global-agent/bootstrap` (no code change), and nothing was billed for the refused calls; (2) the medical database ran on its smallest compute size, so writes timed out at the sidecar's 55-second callback limit; the orchestrator raised the compute size twice (Medium at 00:41Z, Large at 06:14Z), and the worker was paused for each change and once more for a restart of the session's container; (3) the failed files were taken again by the same tool in two follow-up batches (69 files, then the 14 that still failed, at concurrency 1), counted as part of this owner-started command. Batches: ccf55fe6… (386 files: 317 ready, 69 failed), aee2c4d3… (69 files: 55 ready, 14 failed), and the last pass (14 files: 0 ready, 14 failed: 12 embed_failed, 1 callback_transient, 1 publish_failed; large product-information files whose chunk write stays above the callback limit). The tool's own cost lines read $0.256, $0.111 and $0.086 (retries embed a document again); the cash spent is read from provider usage in step 7. Failed versions keep their rows (status failed, not current); nothing was deleted.

The training tenant holds 372 current, ready documents, all of them `TRAIN` documents of the drawn subset; 14 documents of the subset did not ingest and are not in the tenant. The subset line above stays as drawn.

training guard: training tenant (documents=372)

FT-DATA command consent grant owner start: 2026-11-30
consent recorded: scope deployment (2026-12-01)

The owner started the consent grant on 2026-11-30 (relayed about 22:31Z); the session ran it after the ingest, as the order of amendment paragraph 18 requires, on 2026-12-01 at 07:29:57Z: tenant o:71bd9aa6…, scope deployment, evidence reference owner-D35-2026-11-29 (the owner decision on training use of row C1). The export of step 1 uses purpose private, which this scope covers.

FT-DATA step 1 estimate: $0.00 (read; supabase; items=1; certain; read-only; run=export)
FT-DATA step 1 owner start: 2026-11-30

The session ran the owner-started export on 2026-12-01 from 07:30:22Z to 07:30:45Z (exit 0; purpose private; registered configuration): run ft-20261201T073024Z-259f64, 1 tenant, 372 documents, chunks train 7609, dev 1023, test 1215 (the tool's own document split of the tenant), golden test documents 0; the tool counted tokens by its character estimate (its tokenizer is not installed with this extra). Bundle outside the repository; manifest sha256 6bc97d9fcc9993e0fe1a5e105fdda7506a082ec869449a7e0a44bd9d96804124, chunks file sha256 e112c065de9d9fe942f66ec2fc8d09ddfd0e9a44d25bf13da8e5716b6e8d9e6c. Every document of the bundle, in every split, is on the private `TRAIN` list of plan 08.1-03 (504 documents, sha256 11c32755…): 284 documents in train, 43 in dev, 45 in test, none outside the list.

train-role check: non-train documents in bundle train split = 0
FT-DATA step 1 actual: $0.00

First projection (no step; a local computation on the bundle's files, which calls no party), 2026-12-01 about 07:33Z: `generate --dry-run` with the registered configuration reads chunks 9847, eligible 9639, batches 248, input tokens 3729493, output tokens 1213840, cost_usd 19.597386. It is inside the credit allowance (USD 100.00, steps started by 2026-12-02); it is above the cash cap, so generation runs only as a step paid from the credit. The local estimate of the draw was USD 24.63 for the generation of 386 documents and 11878 eligible chunks; the tenant holds 372 documents and their re-parsed chunks.

generation projection: $19.60

FT-DATA owner start: 2026-12-01
FT-DATA step 2 estimate: $19.60 (model call; anthropic; items=9639; certain; no site change; run=generate) paid from credit
FT-DATA step 2 owner start: 2026-12-01

Owner words relayed by the orchestrator (2026-12-01, about 09:45Z, original "开始生成，上限 26"): the generation is started and its spending limit is USD 26.00, not the projection, so that a tokenizer count above the character estimate does not stop the run early. A deviation from the plan's rule that the limit equals the estimate line, made by the owner; the estimate line keeps the registered projection, and USD 26.00 lies inside the credit allowance. Before the start the owner checked the provider console: organization credit USD 114.76, automatic reload off, monthly spend limit USD 100 (relayed; the session cannot see the console).

The owner also confirmed the start in the executor session (2026-12-01, about 09:47Z, original "开始生成，上限 26").

## Gates amendment paragraph 23 (2026-12-01), made with step 2 interrupted

Step 2 was stopped by the executor session at 2026-12-01T10:24:47Z on the orchestrator's instruction, and by the checkpoint file nothing has been sent since. Its state then, from CHECKPOINT 4 and 5 of `08.1-15-CHECKPOINT.md`, was two runs with about 39 requests sent (at most 2 in the first run, about 37 in the second, the interrupted one counted), about 27 batches accepted, the queries of 1073 of the 9639 eligible chunks in the cache (1043 cache files), and 9 requests answered output_invalid (7 truncated at the output ceiling of 8000 tokens, 2 schema_invalid), each charged and none cached. No spend of the two runs was measured, because both ended by a signal and the tool states its spend only when it ends by itself. The free dry run made between 10:30Z and 10:40Z read cached 1073, pending 8566, batches 221, cost_usd 17.403986.

Owner words relayed by the orchestrator (2026-12-01, about 11:00Z, given in the orchestrator session, original "按建议，选 2") answer the choice of CHECKPOINT 5 with option 2, which is decision D-49 of `08.1-CONTEXT.md`. The registered setting `generation.max_tokens` is raised from 8000 to 16000 by a revision of gates rule G15-0, before the rest of the step is run. It is a deviation, made on the owner's decision, from the rule that a registered file changes before the run it governs, and gates amendment paragraph 23 records it as one. The words decide the change and start nothing.

gates commit: e247b70f4be66c881416240db9baa8b72a063afa
The file of gates amendment paragraph 23, finetune.medical.json at sha256 057abda98209d42e46a9f4f8fb8eb05054ab77119cb689afda1b7e2a0633d629, was the tool configuration from that amendment until gates amendment paragraph 24 of 2026-12-01 took effect at a segment boundary of run 4. The line that names the configuration stands below, under that amendment, with the hash in force.

One value of the file differs from the file of paragraph 22, the output ceiling of a request, 16000 where it read 8000. Nothing else changed in it (`validate_configs.py` prints `ok arm_files=16 harness_files=16`, `sha256sum -c SHA256SUMS` passes). The chunks in the cache were generated under the earlier file and stay, because the cache key is the content hash, the prompt version and the model, and the ceiling ends an answer without shaping it. The batch size (`generation.batch_chars` 60000), the model, the prompts, the prices, the estimate line of step 2, the generation projection, the seed, the subset, the caps, the credit allowance and the owner's spending limit of USD 26.00 for all runs of step 2 together are as they were. The amendment was written by a planning session that ran no paid and no live command. Its only checks were local (the validator, the checksum list, the record checks, and the pinned client library against a local stand-in for the provider, which accepts a request of 16000 without streaming).

What is left of step 2 is run only on the owner's start. The session that runs it writes here, from the tool's report of that run, the numbers invalid_batches and missing_chunks beside the generated queries, and the spend of the step as the sum over its runs, because the tool reports complete true and exit 0 while batches are missing and its spend counts one run (findings H6, H7 and M2 of `06.1-REVIEW.md` on branch `review/06.1` at `e251f0a1`). The spending limit of that run and its basis stand in CHECKPOINT 6 of the checkpoint file.

A second commit of the gates file on 2026-12-01, made after a plan check and before any run under the amended file, corrected wording and figures of paragraph 23 and one sentence of G15-0. The value 16000, the configuration file, the validator and the checksum list are those of the commit above.

gates commit: acf5d0662cd76618509693fceb9c5b19af85ddee

The owner started the rest of step 2 in the executor session (2026-12-01, about 11:29Z, original "继续生成，上限 30"). The owner raised the spending limit for all runs of step 2 together from USD 26.00 to USD 30.00. This deviation from the earlier limit was made by the owner, and USD 30.00 is inside the credit allowance. The third run gets a budget of USD 24.75 (30.00 − 5.00, the bound on the first two runs, − 0.25, the margin for the last request; basis in CHECKPOINT 6). The configuration is the one of paragraph 23, sha256 057abda9…, and nothing else changed. Before the start, the free checks of CHECKPOINT 6 steps 0–3 matched (sums-ok, registration acf5d066, the three bucket objects' sha256 OK, cached=1073 pending=8566 batches=221 cost_usd=17.403986). Because the key `FT-DATA owner start: 2026-12-01` already stands above for this day, this start is recorded in this sentence only.

Run 3 of step 2 ended without a report. The cloud container that ran it was reclaimed while the session was idle: the last cache write was at 2026-12-01T11:44:43Z, about 15 minutes after the 11:29:33Z start, and the container booted again at 12:42:15Z. The detached process and its progress watcher were lost with it, and the disk kept the cache. The tool wrote no `generate-report.json`, so the run has no measured spend. By CHECKPOINT 6 rule 2 its spend bound is the whole run budget plus one request, USD 24.96, and together with the bound of USD 5.00 on runs 1 and 2 that makes USD 29.96, inside the owner's limit of USD 30.00. Counted from the log and the cache, the run sent about 15 requests before it stopped (one `schema_invalid`, batch 1; no `truncated`), so the likely spend is about USD 1.5–3.3; that figure is an estimate, not a measured number. After it, the free dry run reads cached=1631 pending=8008 batches=208 cost_usd=16.298732 (before run 3: 1073, 8566, 221). The cache and the log were uploaded at 12:42:43Z (`progress/generate/20261201T124242Z/`, sha256 in the operations log). By the same rule, no further run of step 2 starts until the owner has read the actual spend of this key from the provider console.

The owner started run 4 of step 2 in the executor session (2026-12-01, about 12:46Z, original "今天 Console 已花 $4.57，继续生成，上限 30"). The owner read the spend of this key for today in the provider console: USD 4.57 (relayed in this session; the session cannot see the console). That is the actual spend of runs 1 to 3 together and replaces their bounds of USD 5.00 and USD 24.96. The limit for step 2 stays USD 30.00, so run 4 gets a budget of USD 25.18 (30.00 − 4.57 − 0.25, the margin for the last request). It runs in one process with the configuration of paragraph 23 (sha256 057abda9…). A harness-tracked waiter keeps the session active, so the container is not reclaimed while the run goes on. This start is recorded in this sentence only, because the key `FT-DATA owner start: 2026-12-01` already stands above for this day.

In a following message the owner added "分段跑" (2026-12-01, about 12:47Z): run 4 is split into consecutive segments, and nothing was sent before this. Each segment is one run of the tool with its own report and a budget of min(USD 5.00, 30.00 − 4.57 − the sum of spent_usd of the earlier segments − 0.25). Each segment ends on its own, by budget (exit 5) or after the last batch, inside a session task that keeps the container active. The total of all segments stays inside the USD 25.18 above. The early-stop rule of CHECKPOINT 6 rule 1 applies to the first segment.

The owner typed in the executor session (2026-12-01, about 13:29Z, original "加速，并发 4，上限 30 不变"): the remaining segments of run 4 may run with generate request concurrency 4 (gates amendment G15-1, written by a planning session), and the limit of USD 30.00 for step 2 is unchanged. The switch takes effect only at a segment boundary, after the registration checks and the free dry run pass on the new commit. While up to 4 requests are in flight a segment can overshoot its budget by more than one request; unless the new code reserves the estimate of each request in flight, each segment budget under concurrency is lowered by USD 0.63 (three more requests at USD 0.21).

## Gates amendment paragraph 24 (2026-12-01), made while run 4 goes on in segments

The amendment that the sentence above calls G15-1 is gates amendment paragraph 24. It revises rule G15-0 (the tool configuration) and names a change of product paths under rule R0-9; rule G15-1 (the preconditions) is unchanged. It applies the owner's decision D-50 of `08.1-CONTEXT.md`: the words above, and the word "加速" given in the orchestrator session (2026-12-01, about 13:28Z) and relayed by the orchestrator. The words decide the change and start nothing. The segments left of run 4 go on under the owner's start of that run.

The tools got the setting by three commits picked from trunk onto this branch: cb086290bf32c4f7d87fb782933277cfe438b283, daefec66f41889feaca57650e41d3dfae7c43305 and ab026d4c829df0c7891380f928698de93c635b3c (on trunk 7a32f99e, ae65cecf and 0a59f228). Trunk was not merged. It is a deviation from the wording of rule R0-9, and paragraph 24 records it with its reason.

gates commit: dbe26060452bb5cac5ca4ab355f8ec435d4661c8
fine-tune tool configuration: finetune.medical.json sha256 ef43ec9f76ebcd5608cdf20adae7a45ffbd3d085617af9fe16973fc68aeddfd6

One key of the file differs from the file of paragraph 23: `max_concurrency` reads 4 at the top level of the file, where the tool reads it, and was absent before. Nothing else changed in it (`validate_configs.py` prints `ok arm_files=16 harness_files=16`, `sha256sum -c SHA256SUMS` passes). The tools keep up to four requests in flight and send the same requests as before. The chunks in the cache stay: the cache key is the content hash, the prompt version and the model, the picked commits change neither that key nor the form of a cache entry, and the tools' own configuration hash leaves the new key out (92ff0710… under both files). The free dry run, made by the planning session on copies of the bundle with two uploaded caches, reads the same line under the earlier tool with the earlier file and under the picked tool with the new file: with the cache of 12:42:43Z, cached=1631 pending=8008 batches=208 cost_usd=16.298732, the numbers above; with the cache of 13:30:22Z, cached=3184 pending=6455 batches=167 cost_usd=13.140014. The 3184 are 20 more than the 1631 and the 1533 that segment 1 wrote: 20 chunks that were still waiting carry the content hash of a chunk written in segment 1.

The sentence above leaves one condition open, whether the new code reserves the estimate of each request in flight. It is answered so. The picked tool does reserve the estimate of each request in flight, and a request starts only while the money spent, those estimates and its own estimate fit under the budget. The estimate is lower than what a request costs (segment 1: USD 0.121 a request, estimate about USD 0.08), so a run can still end above its budget by what up to four requests cost beyond their estimates, less than 4 × USD 0.208 = USD 0.832. The lowering therefore applies. Each segment that runs with the new file gets a budget of min(USD 4.37, 30.00 − 4.57 − the sum of spent_usd of the earlier segments of run 4 − 0.88). A segment then ends at most about USD 5.21 after its start, as before, and all runs of step 2 together stay inside USD 30.00, under the assumptions gates amendment paragraphs 23 and 24 state. A segment that ends without a report is bounded by its budget plus USD 0.84.

The new file and the picked tool take effect with the first segment that starts after the executor session has taken the commit above. A segment in progress ends under the file and the tool it was started with. At that boundary the executor session writes below the number of chunks in the cache and that the free dry run read the same line before and after it took the commit. The owner's spending limit of USD 30.00 for all runs of step 2, the output ceiling of 16000, the batch size, the model, the prompts, the prices, the estimate line of step 2, the generation projection, the seed, the subset, the caps and the credit allowance are as they were. Steps 3 and 6 are not run with four requests in flight on this amendment alone: the tool has one key for all three steps and the owner's words name the generation, so each of the two steps needs the owner's word for it, or the key is first taken out again by a further amendment (CHECKPOINT 7 of the checkpoint file).

The amendment was written by a planning session that sent no request to the provider and wrote nothing to the database or the bucket. It downloaded the bundle and two uploaded caches from the private prefix, each matched to its sha256 in the operations log, for the free dry run, and its other checks were local (the validator, the checksum list, the record checks, the guard self-test and the tools' tests).

## Gates amendment paragraph 25 (2026-12-01), made before steps 3 and 6

In the environment the plan registers for the commands of task 2, the two commands filter and mine ended at import, in every mode, because the extra finetune-data does not install the package regex that the tools' language module needs. CHECKPOINT 7 of the checkpoint file reported it, and it was reproduced on the day for both commands. Gates amendment paragraph 25 adds one option to the command line of those two commands, the dry run of the second projection among them, which is the package regex at the one version of the lock file, 2026.11.19, given to uv run with its option --with. The orchestrator chose this of the two ways CHECKPOINT 7 named and relayed it on 2026-12-01, and the owner can correct it. The amendment was committed before any run of filter or of mine on the bundle, so it is no deviation. It changes nothing of step 2, whose generate command and segments stay as they are.

gates commit: f73ab808a2310742bbcc74f72d58de950d64fff5

The tool configuration is unchanged by this amendment, and the line that names it above, under paragraph 24, stays in force with its hash ef43ec9f…. No file under configs changed, the checksum list was not rebuilt and still passes, and no product path changed. No setting, price, prompt, model, batch, projection, limit or cap changed either.

The planning session that wrote the amendment sent no request to the provider and wrote nothing to the database or the bucket. It read one listing and five objects from the private prefix, namely the bundle's manifest and chunks file, the caches uploaded at 13:30:22Z and at 14:00:37Z and the log beside the second. On a copy of the bundle with the cache of 14:00:37Z it ran the free dry runs, the tools' fixture pipeline and the tools' tests in a network namespace without a route to any host and without the provider key. With the option, the dry run of the filter ended with exit 0 and read raw 13282, judge items 8421, batches 232 and cost_usd 9.027984 for the queries of the 4226 chunks in that cache, and the mine command loaded and stopped at its own refusal for missing vectors. Without the option both ended at import. These numbers are readings on a part of the generation and register nothing. The two lines of the second projection are written after step 2 has ended, as task 2 states.

Steps 3 and 6 are started by the owner (D-38), each with the owner's word on four requests in flight (gates amendment paragraph 24). CHECKPOINT 8 of the checkpoint file states the two commands, the registered amounts of the two steps and the words of each start with its spending limit.

Advance owner starts for steps 3 and 6, typed by the owner in the executor session (2026-12-01, about 14:23Z, originals "开始第 3 步过滤，并发 4，上限 40" and "开始第 6 步挖掘审计，并发 4，上限 2"). The orchestrator asked for them in advance because of the deadline (steps 3 and 6 must start by 2026-12-02). Each counts only when its step is reached, and step 3 is held until the last segment of step 2 has ended and its report is recorded. The owner thereby allows request concurrency 4 for both steps (CHECKPOINT 7 rule 5): the limit is USD 40.00 for step 3 (filter) and USD 2.00 for step 6 (mining audit). Each step's run budget is its limit less a margin for four requests in flight, worked out from that step's free dry run when it is reached. When each step is reached, its estimate line is written first and its line `FT-DATA step <k> owner start: 2026-12-01` below it, as the record checks require; this sentence is the source of both.

Run 4 of step 2, segments 1 to 4 (sequential, sequential, concurrent, concurrent), from the tool's reports: spent_usd 4.97, 5.03, 4.45 and 4.50 (sum USD 18.94); llm_calls 41, 41, 36 and 36; invalid_batches 1, 1, 3 and 3, all schema_invalid and none truncated. After segment 4 the free dry run reads cached=7344 pending=2295 batches=60. The orchestrator had set a watch rule for segment 4: three or more schema_invalid batches should switch the rest of step 2 back to sequential. Segment 4 met it. The orchestrator then ruled (2026-12-01, about 14:36Z) that step 2 continues at concurrency 4 to its end, because invalid batches are not cached and are sent again automatically, and switching back would need a further amendment of the registered configuration. The limit of USD 30.00 is unchanged.

Step 2 ended with run 4, segment 6 (2026-12-01T14:51:17Z, exit 5 on its budget of USD 1.10, spent_usd 1.26, llm_calls 10, invalid_batches 0). Over run 4 the tool's reports add up to spent_usd USD 24.70 (segments 4.97, 5.03, 4.45, 4.50, 4.51, 1.26), llm_calls 201 and invalid_batches 10 (all schema_invalid, none truncated). Together with the USD 4.57 the owner read from the console for runs 1 to 3, step 2 spent about USD 29.27 against the limit of USD 30.00. The tool's spend does not see retries by the client library, so the actual figure is the one the owner reads from the console, and the line FT-DATA step 2 actual is written only from that reading. The tool's last report reads cached_chunks 8689, generated 391 and missing_chunks 559 (of 9639 eligible chunks): 559 chunks have no questions because the limit was reached, and no further run of step 2 is made.

generated queries: 28561

The questions are 25030 train and dev and 3531 test, from the tool's last report.

filter projection: $19.50

mining audit budget: $0.04

FT-DATA step 3 estimate: $19.50 (model call; anthropic; items=28561; certain; no site change; run=filter) paid from credit
FT-DATA step 3 owner start: 2026-12-01

Step 3 runs on the owner's advance start recorded above (original "开始第 3 步过滤，并发 4，上限 40", 2026-12-01). The limit of USD 40.00 is above the registered estimate of USD 19.50; that is a deviation the owner made, as for step 2. Request concurrency 4 is the owner's word under gates amendment paragraph 24. The filter dry run on the final cache reads raw=28561 judge_items=18266 pending=18266 batches=500 cost_usd=19.496022 (1.6 times that is USD 31.19, below the advisory USD 35 of CHECKPOINT 8). The first run gets a budget of USD 35.12 (40.00 − 4.00 kept for re-judging unusable batches − 0.88 for four requests in flight).

The owner read the provider console at about 14:55Z on 2026-12-01: "$10.13 at 3:55pm" (relayed by the orchestrator). Filter run 1 of step 3 had started at 14:53:21Z, so its requests may already be counted in that figure. The reading is not used as the actual spend of step 2. It is below what the tool reports from the usage the provider returned (USD 24.70 for run 4 alone, plus USD 4.57 read earlier for runs 1 to 3), which points to a reporting lag in the console. It is also not confirmed whether the figure is for this key only or for the whole organisation. The line FT-DATA step 2 actual is written from a later console reading, once the day's usage has settled. Until then the limits are counted on the higher figures from the tool.

kept pairs: 17787 of 28561

Filter run 1 of step 3 (2026-12-01, 14:53:21Z to 15:08:09Z, concurrency 4, budget USD 35.12) ended with exit 0. No judge batch returned unusable output, so no second run is needed. The questions kept are 15588 train and dev and 2199 test. Of the 28561 generated questions, the local rules dropped 9846 as verbatim copies of their chunk (9842 of them Italian), 432 as near duplicates and 17 as the wrong language; the judge dropped 415 as not answerable and 64 as low confidence. 18266 went to the judge. The kept pairs are far above the minimum of 1280. The tool reports no spend on exit 0, so the line FT-DATA step 3 actual is written from the owner's console reading. Until then the limit of USD 40.00 is counted at USD 35.96 (budget plus USD 0.84).

FT-DATA step 4 estimate: $0.00 (read; supabase; items=1; certain; read-only; run=export-vectors)
FT-DATA step 4 owner start: 2026-12-01

The owner started steps 4 and 5 in the executor session (2026-12-01, about 15:20Z, originals "开始第 4 步取向量" and "开始第 5 步问题向量，现金，上限 1"). The orchestrator stated that no measured run of another plan was in flight on the medical database (plan 08.1-06 paused, its session archived).

Step 4 was run at about 15:25Z and refused before writing any vector: `[Fine-tune] refused: database (25006)`. One direct call of the same function, rag_finetune_export_vectors with limit 1, returned the database's text: "cannot execute SELECT FOR SHARE in a read-only transaction". That function (migration 0653) is declared STABLE, so it runs in a read-only transaction. It calls rag_finetune_consent_for_export, which locks the consent rows with FOR SHARE (migration 0651), and a lock is not allowed in a read-only transaction. Called on its own, the consent function answers normally (tenant o:71bd9aa6…, purpose private). The database is not in read-only mode. The defect is in the tool's own functions; main has no fix as of 2026-12-01. Nothing was written to the database or to the bundle (its vectors folder is empty). Two local workarounds were needed only to reach the database: a placeholder OPENAI_API_KEY and a placeholder NEXT_PUBLIC_SUPABASE_ANON_KEY, which the application's environment check requires and this command does not use, and Node's own proxy support (NODE_USE_ENV_PROXY=1). Step 4 is held. Step 5 needs its vectors and is held too. The repair is not the executor's to make.

Migration 1020 (rag_finetune_export_vectors made VOLATILE, owner-approved) was applied on the medical database at 2026-12-01T18:21Z by a separate session; this branch was not merged with main, because main's fine-tune Python changes conflict with the code that ran steps 2 and 3 and will run step 6. One direct call with limit 1 then returned one row (1536 dimensions, text-embedding-3-small), and consent passed. Step 4 was run twice (about 18:29Z and 18:36Z to 18:42Z) and refused both times with `[Fine-tune] refused: database` and no error code, before writing any vector (the vectors folder is empty). A page-by-page read of the same function with the tool's page size of 500 found the cause: pages took 1.5 to 12 seconds, one took 74 seconds, and page 19 (after 9000 of the expected 9847 rows) ended after 125 seconds with the gateway's "upstream request timeout", which the tool reports as a database refusal. The function pages in chunk id order over document_chunks and filters tenant, current and ready rows; a plan check (EXPLAIN) was not possible from this session. Step 4 is held again, and step 5 with it; no money was spent.

After the medical database was resized to Large (ACTIVE_HEALTHY at 18:44:06Z, by another session under the owner's start in 08.1-06), step 4 was re-run as registered at 18:44:32Z and finished at 18:45:12Z with exit 0: `[Fine-tune] export-vectors: 9847 rows for 1 tenants` (profile openai-3-small-1536). The vector file holds 9847 × 1536 float32 values (60499968 bytes).
FT-DATA step 4 actual: $0.00
chunk vectors: 9847
FT-DATA step 5 estimate: $0.01 (model call; openai; items=17787; certain; no site change; run=embed-queries) paid in cash
FT-DATA step 5 owner start: 2026-12-01

Step 5 was run at 18:45:23Z and refused within two seconds, before any model call: `[Fine-tune] bundle refused: rows_invalid (queries.kept.jsonl:1 anchor)`. The defect is a contract mismatch in the tool. `filter` writes queries.kept.jsonl and queries.test.kept.jsonl as RawSyntheticQuery rows (query_id, query), and the Python readers (mine, evaluate, the fixture pipeline's vector writer) accept them, keyed by query_id. The TypeScript reader of embed-queries (readKeptQueries in src/lib/rag/finetune/bundle-io.ts) parses every row of those files as FinetunePair (pair_id, anchor) only, so no bundle written by `filter` can be embedded; fixture runs write their query vectors from Python and never reach this reader. Main has no change to this reader as of a942f0c4. No money was spent and no query vector was written. Step 5 is held, and step 6 with it (mine refuses with vectors_missing without the query vectors).

The reader fix reached main through PR #171 (merge commit 8adae018, CI 31 of 31 passed; this is its R0-9 path). Only its fix commit a3575323 ("fix(finetune): embed-queries reads RawSyntheticQuery kept rows") was cherry-picked onto this branch as 6bb8d9a8; main was not merged. `npm run gen:schemas` then left no diff, and the fix's test (tests/rag/finetune/embed-queries-raw.test.ts) passed. Step 5 was run again under the owner's start of 2026-12-01 (cap $1).

The first runs after the fix (19:19Z and 19:20Z) failed before any billed call, each with HTTP 401 "Missing Authentication header" from openrouter.ai: the OpenAI SDK's default HTTP client in this container bypasses the network proxy that supplies the credential. A third local workaround, like the two already named, fixed it without a code change: the SDK's own `openai/shims/web` was preloaded (both its CommonJS and ES module files, through NODE_OPTIONS), so the SDK uses Node's built-in fetch with NODE_USE_ENV_PROXY=1. Three one-word test calls (about $0.0000001 in total) checked the route. Step 5 then ran from 19:20:57Z to 19:28:58Z through OpenRouter (row E4, RAG_OPENAI_EMBEDDINGS_VIA=openrouter) with exit 0: `[Fine-tune] embed-queries: 17787 rows in 278 batches` (profile openai-3-small-1536). The vector file holds 17787 × 1536 float32 values (109283328 bytes). The 17787 kept queries hold 387047 tokens (tiktoken cl100k_base), about $0.0077 at the list price; the actual comes from the usage reading of step 7.
query vectors: 17787
FT-DATA step 6 estimate: $0.04 (model call; anthropic; items=50; certain; no site change; run=mine) paid from credit
FT-DATA step 6 owner start: 2026-12-01
Step 6 is started on the owner's advance start above (original "开始第 6 步挖掘审计，并发 4，上限 2"), with run budget USD 0.12 as CHECKPOINT 8 sets it; it reads only the bundle and its vector files, not the medical database.

Deviation (R0-9): the cherry-picked fix 6bb8d9a8 changes product paths (src/, rag-sidecar/, tests/, eval/tests/), and the gates file requires, for a commit taken from trunk, a dated amendment paragraph that names it and a new gates commit before the next run (as paragraph 24 did for three picked commits). No such amendment was made: the instruction was a note in this record. Step 5 ran at 19:20:57Z with that amendment missing, and `check_record.sh registration` on this record now fails with "a product path differs from the gates commit f73ab808a231". Step 5's output is the TypeScript reader's only; the Python tools of steps 2, 3 and 6 are unchanged by the pick. Step 6 was not run: the line `FT-DATA step 6 owner start: 2026-12-01` above stands for the owner's advance start, and the run waits for the amendment and the new gates commit.

gates commit: b121239ed865fffc04e1e20ec59069006b72aaad

Step 6 ran from 19:33:22Z to 19:34:38Z under gates commit b121239e with the registered command (paragraph 25 environment, registered config, sha256 ef43ec9f…, four requests in flight, `--budget-usd 0.12`) and ended with exit 6: `[Finetune] mine run_id=ft-20261201T073024Z-259f64 miner=vectors tenants=1 pairs=15588 train=13738 dev=1850 with_full_negatives=9737 pairs_only=5851 mean_negatives=3.15 round_trip_miss=0 fn_audit=failed sampled=50 answerable=18 upper_95=0.4858 max=0.15`. In the audit sample, 18 of 50 mined negatives were judged to answer their query, and the upper bound of the false-negative share (0.4858) is above the registered limit of 0.15. This is the registered outcome for exit 6: it is not re-run and no setting is changed (the tool's hint to raise mining.relative_margin or mining.range_min is not taken). `mine` writes no pair file on this exit. The spend comes from the Console reading of step 7.
mining audit: above its limit (exit 6)
fine-tune arm: not run (mining audit)

gates commit: 0fcd5566ddbbdd0bb5a9e9efdaf87ad76abbca78
FT-DATA step 8 estimate: $32.00 (model call; anthropic; items=48685; certain; no site change; run=denoise) paid from credit
FT-DATA step 8 owner start: 2026-12-01
The owner started step 8 in the executor session (2026-12-01, about 20:48Z, original "开始第 8 步去噪复审，并发 4，上限 32"): limit USD 32.00 (at most the USD 33.81 that paragraph 27 leaves), four requests in flight; the run's `--budget-usd` is 32.00 − 0.88 = 31.12, of which USD 1.00 is held back for the audit. The free dry run (gates commit 0fcd5566) read complete_rows=9737, blocks=10, round0_items=9737 (none cached), round0_usd=9.769914, worst_case_items=48685, worst_case_usd=49.013266.

Step 8 ran from 20:49:07Z to 21:08:07Z under gates commit 0fcd5566 with the registered command, config and `--budget-usd 31.12`, four requests in flight, and ended with exit 6. Its report (denoise-report.json, sha256 b0f65126bdf75aedf386e3b52e23ea0a203bba62c1a0ebc4c7a00723e9998654, uploaded with the cache and log) reads: complete_before=9737 judged=18170 cached=0 invalid_items=69 answerable=5888 low_confidence=664 pairs_clean=1153 pairs_dead=6552 pairs_unresolved=2032 negatives_after=5765 complete_after_train=1023 complete_after_dev=130 budget_stopped=true spent_usd=30.288324; audit seed 20261201: sampled=50 answerable=6 upper_95=0.2232 passed=false (max 0.15). Of the 9737 rows that held five mined negatives, 1153 kept all five as clean, 6552 lost them because one negative was answerable or below the 0.7 confidence, and 2032 were not reached before the budget stop. The second audit, on the 5765 negatives left, is above its limit. Under paragraph 27, stop rule (1), nothing is trained and no third audit, other seed, other sample or other setting is tried. No pair file was written. The spend comes from the Console reading of step 7.
post-hoc denoise audit: above its limit (exit 6)

gates commit: 9cde511a83ab875248b45e55bea9f5d4ed4d7584
The owner decided route 1 (decision D-52, orchestrator session, 2026-12-01 about 21:15Z, original "微调改走路线 1"): training on the 15588 kept pairs alone, with the guided in-batch loss, no top-up and no further judging; FT-TRAIN cash cap USD 10.00. The tool change came from trunk 60fbc76d (PR #173, merge a2bf35e9) and was cherry-picked as 39e1fcda; paragraph 28 (gates commit 9cde511a) registers it. The free local run `mine --pairs-only` (22:35Z, exit 0) printed `[Finetune] mine run_id=ft-20261201T073024Z-259f64 mode=pairs_only tenants=1 pairs=15588 train=13738 dev=1850 with_full_negatives=0 pairs_only=15588 mean_negatives=0.00 round_trip_miss=0 fn_audit=skipped (no mined negatives)`, the registered counts. Its manifest, mining-report.json and the three pair files (train_pairs.jsonl, train_ntuple.jsonl, which is empty, and dev.jsonl) were uploaded to the private prefix under route1/ (operations log). The reports of steps 6 and 8 stay under their uploaded hashes; the 1153 clean rows of step 8 are not used.
post-hoc route 1: pairs only (pairs=15588 train=13738 dev=1850 negatives=0)

gates commit: 361cb2cf959aaa9976bc0ac57780758969c57958
The owner decided how the training host is operated (decision D-54, orchestrator session, 2026-12-01 about 23:30Z, original "主机由会话代管，工具源码可上主机"): this session drives the RunPod pod over the host's API on the owner's start, and the tool source named in row E7 may go to the host (paragraph 30).
USD 0 pre-checks of paragraph 30 (no step of the label; nothing rented), 2026-12-01 about 23:38Z to 23:45Z. The RunPod key was saved by the owner in the secure form of this session (host api.runpod.io, bearer, held by the environment's proxy; its value was never seen). `GET /v2/billing/balance`: balanceAmount 10, billingMode PREPAID; the API does not show automatic recharge. `GET /v2/pods`: no pod. `GET /v2/catalog/gpus`: refused (403, the key does not grant catalog:read), so the L40S price and stock are not read yet. Host input built locally and uploaded to `route1/host-input/` in 45 MB parts with SHA256SUMS (operations log): bundle.tar.gz (the validated run directory without its cache, 242777391 bytes, sha256 636bcba86953b5b8c45f20c5ee59d4bcfed96d9c4fc69081ecc2875f668ed889), tools.tar.gz (`git archive` at 19017cdb of the paths of row E7 plus configs/finetune.medical.json, 920724 bytes, sha256 e8d4090ce5f7c948523565a8c877e724e1a034460899da49d520b6f4e906a070) and the helper hostio.py (standard library only, sha256 a4082a0652fa5be80f3fd1b9fa7bf5f16839339038381b5960daadc42e05a9e6). The private folder eval-medical/ does not exist in this container and is not ignored by git, so the helper is kept untracked outside the repository (/home/user/ft-bundles/hostio.py). Signed-URL probe on `route1/host-output/_probe`: upload signed and PUT of one byte 200, download signed and GET returned the byte, delete 200, object gone; no URL was written anywhere.
The owner replaced the key with a new minimal one (pods read and write, catalog read, billing read; the first key is being deleted), saved in this session's secure form at about 23:46Z. Checks repeated with it, USD 0: balanceAmount 10, billingMode PREPAID; no pod; `GET /v2/catalog/gpus` and `/v2/catalog/gpus/NVIDIA L40S`: Secure Cloud on demand USD 1.09 an hour (community 0.79, serverless 1.89), Secure max count 8; the catalog gives no stock figure, which shows only at creation. Deadline by paragraph 30 at USD 1.09: createdAt + floor(min(8.00, 10.00 − 1.00) / 1.11 × 60) − 10 = 422 minutes.
The owner confirmed in this session (2026-12-01 about 23:48Z, original "确定auto-pay is turned off") that automatic recharge is off at RunPod, so the prepaid balance of USD 10.00 bounds what RunPod can bill.
FT-TRAIN owner start: 2026-12-01
FT-TRAIN step 2 estimate: $4.36 (training; runpod; items=1; uncertain; no site change; run=train-host)
FT-TRAIN step 2 owner start: 2026-12-01
The owner started step 2 of label FT-TRAIN in the executor session (2026-12-01 about 23:46Z, original "开始训练，现金，上限 10"): one rental of RunPod Secure Cloud, one NVIDIA L40S at USD 1.09 an hour, paid in cash under the FT-TRAIN cap of USD 10.00, driven by this session over the host's API (paragraph 30), training with `--loss cached_gist` on the route 1 pairs (paragraph 28); the pod is terminated at the deadline of paragraph 30 whatever its state.

Step 2, first attempt. Pod 039o264b76jrqx (myrag-ft-08-1-15; Secure Cloud, one NVIDIA L40S, USD 1.09 an hour, data center OC-AU-1, pinned image of paragraph 30, disk 80, no ports, no SSH, no Jupyter, env empty) was created at 2026-12-01T23:47:32Z; deadline by paragraph 30 2026-12-02T06:49:32Z (422 minutes), sent to the orchestrator at once. The first `exec` (host check) answered 403 "This API key cannot run commands on pods". The owner replaced the key twice through the secure form: the minimal key (pods read and write, catalog read, billing read), then a broader key (the owner selected all resources, read and write; it is broader than the minimal set, and the owner deletes it after the run). With each key the call still answered 403 with the same text; the broader key was shown to be in use (it reads the template list, which the minimal key could not). The API documentation names a further gate, the Terminal permission of the caller's team or organization role. No command ran on the pod and no bundle text reached it. On the orchestrator's instruction the pod was terminated at 23:57:29Z: `terminate` 204, then `GET /v2/pods/039o264b76jrqx` 404 and `GET /v2/pods` empty. The prepaid balance read 9.8681935352 after the termination (10.00 before), about USD 0.13 for the attempt; `GET /v2/billing/pods` for the pod held no record yet. The in-pod timer was not armed (no command could run). Step 2 is not finished; its actual line waits for the run and the owner's billing reading.

The owner read the provider console for the whole of 2026-12-01 (UTC day), relayed by the orchestrator on 2026-12-02: original "12-01全天花费$90.40". The reading does not say whether it is the amount of the fine-tune key alone or of the whole organization. By the tools' own counts the day's paid steps of this label were step 2 (USD 29.27: 4.57 read earlier for runs 1 to 3, 24.70 reported for run 4), step 3 (no figure from the tool; bound USD 35.96), step 6 (no figure; budget USD 0.12) and step 8 (USD 30.29). No step's actual line is written from this reading yet: how the day total is split per step is open with the orchestrator and the owner. The attempt of FT-TRAIN step 2 is cash at RunPod and not in this figure; the prepaid balance read 9.8183272463 on 2026-12-02, so the attempt cost about USD 0.18.
The provider's interface offers this key no reading per day (the key's endpoint gives only its lifetime spend, USD 3.5794 on 2026-12-02, shared with other plans; the activity endpoint answers 403 to a key that is not a management key). On the orchestrator's approval, step 5's actual is the local token count of the 17787 kept queries, 387047 tokens (tiktoken cl100k_base), at the list price of text-embedding-3-small (USD 0.02 per million tokens): USD 0.0077, written rounded up to the cent.
FT-DATA step 5 actual: $0.01 paid in cash
FT-DATA owner start: 2026-12-02
FT-DATA step 7 estimate: $0.00 (read; usage; items=1; certain; read-only; run=usage-read)
FT-DATA step 7 owner start: 2026-12-02
The owner started step 7 in the executor session (2026-12-02 about 10:11Z, original "開始第 7 步读用量"). The read takes the owner's console reading of 2026-12-01 above (USD 90.40, scope to be stated) and the provider readings of this session (OpenRouter key spend, RunPod balance); it costs nothing.
FT-DATA step 7 actual: $0.00
The scope of the reading is settled: the owner's screenshot (relayed by the orchestrator, 2026-12-02) shows the console total USD 90.40 for the fine-tune key alone (the key created on 2026-12-01 for this label), not for the organization. The provider gives no amount per step. On the orchestrator's approval the four credit steps are split as follows. Step 2 and step 8 take the tools' own counts (USD 29.27, of which 4.57 is the owner's console reading for runs 1 to 3 and 24.70 the tool's reports for run 4; USD 30.29 from denoise-report.json). The remainder, 90.40 − 29.27 − 30.29 = USD 30.84, is the filter and the mining audit together, for which the tools printed no amount. The audit takes its registered estimate, USD 0.04, and the filter the rest, USD 30.80, inside its owner limit of USD 40.00. Steps 3 and 6 are therefore derived amounts, not readings per step. Retries by the client library are inside the remainder, and the tool-counted figures of steps 2 and 8 may understate them.
FT-DATA step 2 actual: $29.27 paid from credit
FT-DATA step 3 actual: $30.80 paid from credit
FT-DATA step 6 actual: $0.04 paid from credit
FT-DATA step 8 actual: $30.29 paid from credit
FT-DATA credit spend: $90.40
FT-DATA spend: $0.01
