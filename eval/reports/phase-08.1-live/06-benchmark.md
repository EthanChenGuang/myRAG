# Phase 8.1 plan 08.1-06: public benchmark record

This record holds counts, hashes and register row ids only: no benchmark item, question, answer, document text or product name. The dataset, the public listing, the addendum and every derived file stay in the git-ignored private directory `eval/golden/private/medical/benchmark/` and, as owner-started uploads, in the private bucket.

## Task 1: condition check, download, addendum, fit counts

B1: use: yes with condition (2026-11-28)
C1: use: yes with condition (2026-11-29) condition names training
T1: use: yes (2026-11-30)
B1 condition: scoring only, never training, never selection, never shipped, never committed (D-27)
BENCH cap approved: $1.00 (2026-11-30)

Requests of step 1, fixed before the step (prose; no check reads these sentences): the file listing of the authors' dataset card of row B1, the dataset's card file, the one data file the listing names for its only split, and the agency's public pack listing of row T1 from its primary download host; four requests, none with a login.

BENCH step 1 estimate: $0.00 (download; dataset-host+agency; items=4; certain; read-only; run=bench-download)
BENCH step 1 actual: $0.00

benchmark source sha256: e6a0030418d7f29944114464da23d53f9660dc2f98339d6d5c0b1f6db42473f1
benchmark items: 861 documents: 498
split addendum 1 sha256: ca026ebf132025945a7e511f7246084f3c52a2f83be476068aa009241c054b37 new groups=262
fit on manifest v1: kept=6 not_in_manifest=819 train_or_select_group=34 no_name_in_question=2
addition candidates: documents=230 groups=182 items that would be kept=330 projected tokens=3249114 projected cost=$0.07
benchmark: possibly in model training data

Notes on task 1 (prose; no check reads these sentences):

- Step A read only each item's id and its link to the agency's record. The link gives the product code and the document kind; every item points to a summary of product characteristics, and the 861 items point to 498 distinct documents. Groups are the ATC codes of the public listing of row T1, the same grouping as the split record of plan 08.1-03. A product already in manifest v1 keeps its role from plan 08.1-03's lists; a product outside it takes `TRAIN` or `SELECT` when one of its codes has that role in the split record, `VERDICT` when all its codes are `VERDICT`, and otherwise its codes that the split record does not hold become new groups, which the addendum gives the role `VERDICT` (262 codes). 62 products are no longer in the current listing; they have no group and no listed name, so they can never pass the name filter and are counted under `not_in_manifest`.
- Only after the addendum line was written did step B read the question column. The name filter is G06-3: the question, with case and accents folded and punctuation as spaces, contains the product's listed name or one of its listed active substances (names shorter than four characters ignored) as whole words.
- Only 24 of the 498 documents are in manifest v1, so the fitting part on the present corpus is 6 items, far below the 51 of G06-5.
- The candidate documents are the documents of name-filter items that are not in manifest v1 and not in a `TRAIN` or `SELECT` group (230 documents of 230 products; a product with two codes counts once among the 182 groups). With them, 330 items would pass the first three filters. Tokens use the inventory's mean of about 14,127 tokens per manifest document; the cost uses the active embedding profile's price ($0.02 per million tokens, row E3) and is rounded up to the cent. Parsing is local; whether the ingest also captions images with a paid vision model is not established, which the owner's sample dry run shows before any batch.

## Task 2: owner decision on the corpus addition

corpus addition for the benchmark: add (2026-11-30)

Notes on task 2 (prose; no check reads these sentences): the owner's word "add" was given in the orchestrator session on 2026-11-30 at about 22:04Z, after being shown the two count lines above, the projected cost, the cap stop of the sample dry run, the move to manifest version 2 for every arm and both references, and that the ingest is a site write the owner starts. The orchestrator relayed it to this session.

## Task 3: addition, benchmark file and sample pack

Cap check (prose; no check reads these sentences): the projected cost of the addition candidates, $0.07, is under the approved cap of $1.00, so there is no cap stop before the download. Requests of step 2, fixed before the step: one request per candidate document, its summary of product characteristics from the agency's document link named in the public listing of row T1, one at a time and at least 0.7 seconds apart.

BENCH step 2 estimate: $0.00 (download; agency; items=230; certain; read-only; run=addition-download)
BENCH step 2 actual: $0.00

Notes on step 2 (prose; no check reads these sentences): 230 requests, one per candidate, from 22:03:39Z to 22:11:37Z, each at least 0.8 seconds after the previous one ended. 228 returned a document; 2 returned 404 at the agency and are not part of the addition. A content-type probe (one range request of the first candidate, made before the loop) is logged separately. The backfill manifest of the addition holds 228 entries (sha256 d4af939c0f35365417f0b0479771e95cf2f6a4739a22c0319413fee8173a28f7). The private uploads of D-46 were refused by this session's permission guard before any request was sent; they are on the owner's sheet as Part 0. The run sheet `eval/out/phase-08.1/sheets/08.1-06-BENCH.md` (git-ignored) holds Parts 0 to C with their estimates and stop points.

BENCH owner start: 2026-11-30

Notes on the owner start (prose; no check reads these sentences): the owner's own word in this session on 2026-11-30, about 22:25Z: allow the Part 0 uploads and start the Part A sample dry run. Part B (the batch) and Part C (relex and compaction) are not started by that word; they wait for the owner after the dry run's projection.

Notes on Part A (prose; no check reads these sentences): the sample dry run ran with the site's own ingestion-side values (read from the deployment's plain settings: unified pipeline, cloud parsing off, PDF image chunks off, embeddings through the router, language `it`). It created one batch row and three queued sample jobs in the eval tenant's ingestion ledger, then waited: the backfill's jobs are run only by the sidecar worker or the Ray runner, and both call back into the deployed app's internal ingest routes, which need a sidecar secret the medical deployment does not have. No job was leased or run, no document was written, nothing was embedded, and nothing was spent. The session stopped the command. The batch row and its three queued jobs remain in the ledger; a future runner of that batch would pick them up. The record holds no projection, so no cap line follows from Part A.

gates commit: 3d7355c0631fdb427f577f2f9869de698f4d6542

Notes on the Part A runs through a local runner (prose; no check reads these sentences): on the orchestrator's decision (option 1: a local app instance and the Ray runner in this session, no deployment change), the dry run of batch 9d3052e3 was resumed twice. Both times the three sample jobs ended with `worker_error` before any callback to the app, and their retries are now 3 of 3. The backfill always runs its sample with tiered routing, because the dry-run report needs per-page tiers, so the runner parses each file itself, and that needs the sidecar's Docling parse install, which this container lacks. No document was written, nothing was embedded, the batch's spend is 0.000000 and no projection exists. The runner and the local app are stopped; the three sample jobs stay `queued` and unlocked in the ledger, so the next worker to claim this tenant's jobs would pick them up.


Notes on the projection (prose; no check reads these sentences): the fourth run of Part A, with the Docling parse install in place, parsed a sample of 12 of the 228 files and printed the report of batch 9d3052e3: projected cost $0.030873 in total, all of it embeddings of the active profile (premium parse $0, detection $0), 3087 structured pages, wall time 48.8 minutes. Rounded up to the cent that is $0.04. It is under the approved cap of $1.00, so there is no cap stop, no projection line is written (that line stands only with a cap stop), and Part B may run once the owner starts it. The dry run wrote twelve dry-run job rows and the batch's report, published no document and spent nothing.

Notes on the owner start of Parts B and C (prose; no check reads these sentences): the owner's words "开始 06 的 Part B 和 C" were given in the orchestrator session on 2026-11-30 at about 22:52Z, after being shown the 228 documents, about 3,087 pages, the $0.03 projection (embeddings only), about 49 minutes and the $1.00 cap. The orchestrator relayed them. The sitting is on the same day as the owner start line above, which stays the label's one start line. Parts B and C wait for the worker slot, which plan 08.1-15 holds.

BENCH owner start: 2026-12-01

Notes on the second sitting (prose; no check reads these sentences): the owner typed "开始 Part B 和 C" in this session on 2026-12-01 at about 09:18Z (the same parts the owner had started in words in the orchestrator session on 2026-11-30 at about 22:52Z). This sitting on a later day has its own line; the label's first owner start line stays the one that counts.

Notes on Part B, first run (prose; no check reads these sentences): batch e3a63ed2 (budget $1.00) ran its sample of 12 (projection $0.033613) and enqueued the 228 files. Every ingest job that reached the parse stage ended `no_parser_available`: under the site's fixed routing the app's parse chain tries LlamaParse (no key, and cloud parsing is off) and Docling through the sidecar's HTTP service, which this route does not configure. The session stopped the runner after ten such failures, with nothing published and nothing embedded. The 789 current documents of the eval tenant were all parsed with Docling 2.107.1 through a sidecar, so a local sidecar parse service is the route that matches the corpus.

Notes on Part B, paused (prose; no check reads these sentences): the owner paused the run on 2026-12-01 at 10:23Z. By then 52 of the 228 added files were ready in the eval tenant, 160 were waiting in the batch (47 of them after a transient callback error, which the tool retries), 14 had failed (11 with no parser before the local sidecar route, 3 on slow chunk writes), and two were still locked by the stopped runner. The route this run took (a local sidecar parse service and a local app instance, with the deployment unchanged) is a deviation from the run sheet, approved by the orchestrator. A resume of batch e3a63ed2 continues the waiting files; the failed ones go into one catch-up batch at concurrency 1. No ready count, stale count or manifest line is written before the batch ends.

Notes on the third sitting (prose; no check reads these sentences): the owner typed "继续 Part B 和 C" in this session on 2026-12-01 at about 11:00Z. Compute was already Large (ci_large, set at 10:57:59Z on the owner's word), so no resize was asked for. Estimate before the resume: embeddings of the 176 files not yet ready, about $0.03 (the batch projection $0.033613 covers all 228; 52 are done), uncertain only in how many pages the remaining files hold; the $1.00 cap stops the batch.


Notes on Part B, third sitting, stopped (prose; no check reads these sentences): the resume of batch e3a63ed2 ran from about 11:08Z to 13:06Z on ci_large at concurrency 2. It brought the added files from 52 to 176 ready. Then the local sidecar parse service hit the session's 2-hour limit for background processes and was stopped; it could not be restarted in this session, so the session stopped the runner and the local app straight away. Left: 16 queued and 2 locked (they lapse), and 34 failed: 22 `embed_failed`, from an embed slice plus chunk write running past the runner's fixed 55 s read timeout, which happens even on Large compute; and 12 `no_parser_available` (11 from before the local sidecar route, 1 at the sidecar stop). The catch-up batch and Part C are not run. The orchestrator reports a fix for the timeout on an unmerged branch, which this session does not run. Actual spend: the batch records 0.000000 and the router key is shared, so the cost is taken from the projection: 176 of 228 files embedded, at most about $0.03 (the full-batch projection is $0.033613), well inside the $1.00 cap. No ready count, stale count or manifest line is written before the import ends.

Notes on the fourth sitting (prose; no check reads these sentences): fresh container. The branch was merged with main a942f0c4 (train 60, with the debug/ingest-retry-budget fix), and the 228 files and the manifest (sha256 d4af939c…) were restored from the private bucket with every hash matching. The owner typed "允许把医疗库算力调到 Large，继续 08.1-06 的 Part B 和 C" in this session on 2026-12-01 at 18:32:30Z. On the orchestrator's go the compute went to ci_large at 18:44:06Z. The import started only after plan 08.1-15's read-only vector export had finished (18:45:12Z). The local app ran with RAG_INGEST_EMBED_CHECKPOINT=true. The Ray runner's callback read timeout was 240 s, raised to 1200 s at 00:37Z on 2026-12-02 (local app, no route limit). Migration 0428 is not applied on the medical database, so the budget hard stop did not apply.

Notes on Part B, fourth sitting (prose; no check reads these sentences): the resume of batch e3a63ed2 ran from 18:47Z. At 19:03Z the Ray runner aborted: after an advance callback answered 500, its ledger fail call met "canceling statement due to lock timeout", which the runner does not catch. The session's worker then restarted and stopped every process; nothing ran from about 19:05Z to 23:48Z. The resume was restarted at 23:50Z. The 8 open jobs answered 409 at parse-external and were dead-lettered. The batch ended with 181 ready and 47 failed (embed_failed 22, no_parser_available 12, callback_transient 11, lease_expired 2), recorded actual $0.179.
One catch-up batch, bcd4c601-dff4-4b12-a7bf-7fdc9caa9556 (--budget 1.00, --concurrency 1, Ray), took the 47 files from 23:53Z. The rag:backfill CLI exited twice on a single failed rag_batch_progress read, which stops the runner with it. The runner then ran directly under a bounded supervisor (one batch, one runner at a time). That runner crashed several times on transient ledger errors after advance 500s: IngestWriterError after about 10 s, IngestLedgerError, and PostgREST PGRST002 during multi-minute writes of large documents. No file became ready between about 00:57Z and 01:50Z. The orchestrator chose to stop (option B): the supervisor was stopped at about 01:49Z and the last runner exited at 02:00:55Z. Catch-up result: ready 12, failed 5 (lease_expired 2, profile_write_failed 2, callback_transient 1), 29 still queued and 1 leased. These were left in the ledger and not cancelled. The CLI resume report was not taken, because it would restart the runner. The counts come from read-only ledger reads.
Part C on 2026-12-02: rag:relex at 02:01:32Z rebuilt 0 rows (exit 0). rag:lexstats compact at 02:02:04Z reported ready, chunks 248048, pending 0 (exit 0). Every process was stopped at 02:02:50Z. On the owner's words "08.1-06 做完后，医疗库算力改回 Micro" the compute went back to ci_micro (PATCH at 02:03:02Z, ACTIVE_HEALTHY at 02:03:49Z).

The ready count is the result line below the step 3 reads. The plan's line of at least 99% ready is not reached: 193 of 228 is 84.6%. The 35 files that are not ready are listed below (file ids and error classes only), for the debug ticket on the large-document write path.

| File | Class in e3a63ed2 | State in bcd4c601 |
|---|---|---|
| 022309_RCP.pdf | callback_transient | queued |
| 022748_RCP.pdf | callback_transient | queued |
| 023603_RCP.pdf | no_parser_available | queued |
| 025767_RCP.pdf | callback_transient | failed / profile_write_failed |
| 026834_RCP.pdf | no_parser_available | queued |
| 028667_RCP.pdf | embed_failed | queued |
| 035911_RCP.pdf | embed_failed | queued |
| 037237_RCP.pdf | no_parser_available | queued |
| 037378_RCP.pdf | no_parser_available | queued |
| 037621_RCP.pdf | callback_transient | queued |
| 037691_RCP.pdf | no_parser_available | queued |
| 037759_RCP.pdf | no_parser_available | queued |
| 037789_RCP.pdf | embed_failed | queued |
| 037972_RCP.pdf | embed_failed | queued |
| 038160_RCP.pdf | no_parser_available | queued |
| 040231_RCP.pdf | no_parser_available | queued |
| 041010_RCP.pdf | embed_failed | queued |
| 041496_RCP.pdf | embed_failed | queued |
| 041562_RCP.pdf | callback_transient | failed / callback_transient |
| 042161_RCP.pdf | callback_transient | queued |
| 042433_RCP.pdf | no_parser_available | queued |
| 042537_RCP.pdf | no_parser_available | queued |
| 042739_RCP.pdf | callback_transient | failed / lease_expired |
| 043004_RCP.pdf | callback_transient | failed / profile_write_failed |
| 043332_RCP.pdf | embed_failed | queued |
| 044013_RCP.pdf | embed_failed | queued |
| 044473_RCP.pdf | embed_failed | queued |
| 044584_RCP.pdf | embed_failed | queued |
| 044609_RCP.pdf | embed_failed | queued |
| 044781_RCP.pdf | embed_failed | queued |
| 045318_RCP.pdf | callback_transient | chunking |
| 045643_RCP.pdf | embed_failed | queued |
| 047048_RCP.pdf | lease_expired | queued |
| 048946_RCP.pdf | callback_transient | failed / lease_expired |
| 049717_RCP.pdf | embed_failed | queued |

Requests of step 3, fixed before the step (prose; no check reads these sentences): the ready count of the added files (ledger read), the stale count (count of current ready chunks of the eval tenant whose lexical version differs from the effective one), the statistics check (`rag:lexstats -- check`, writes nothing), the export of the stored text of the documents that the kept items point to, and the provider usage; five reads.

BENCH step 3 estimate: $0.00 (read; supabase+usage; items=5; certain; read-only; run=bench-reads)
BENCH step 3 actual: $0.00

added documents ready: 193 of 228
stale chunks: 0
manifest in force: v2 sha256 43d7210bd5b6898ae6a2d86f72cfcabe8670c5b93479a840be7d51e1a6400fca files=1018
fit on manifest in force: kept=144 not_in_manifest=411 train_or_select_group=34 no_name_in_question=90 no_evidence_match=182 contract_invalid=0
benchmark file built: 144 items sha256 190cc517f86706b5557d0559dbcae4438e4e958e5e4fda2fec8ebfdab294b830
benchmark sample pack sha256: 32bc3c642fa2308078cfefe62f20bf1140fcbe7b4a4c88cc29220bec608e47ae
BENCH spend: $0.12

Notes on step 3 and the build (prose; no check reads these sentences):

- Reads on 2026-12-02. The ready count comes from the ledger rows of both batches: 181 in e3a63ed2 and 12 in bcd4c601 have a current ready document. The stale count is the count of current ready chunks of the eval tenant whose lexical version is not the effective version 2 (0, and 0 with no version); relex rebuilt 0 rows the same morning. The statistics check reported ready, 248048 chunks, pending 0, df_mismatch 0, clean true. The export read the stored text of the 232 documents the kept-so-far items point to (six reads); 197 are current and ready, and the other 35 are files of the addition that are not ready. OpenRouter usage covers the whole account, including other plans the same day, so this plan's share cannot be read from it.
- Spend: the line is an upper estimate of this plan's embedding use. The 197 exported documents hold about 11.3 million characters, about 2.8 million tokens, about $0.06 at the embedding model's $0.02 per million tokens; repeated embedding of retried slices over four sittings is at most as much again. The two batches recorded no parse cost (local parser), and e3a63ed2's recorded actual of $0.179 counts parse attempts the ledger prices, not provider charges. The database compute on Large (two sittings, about 9.5 hours at about $0.15 per hour, about $1.40) is a site cost that the owner started, and is not part of this label's provider spend.
- Manifest version 2 is the inventory's version 1 file (hash 909431e0…, 790 files) followed by one row per added document (228 rows: the listing's fields, the source link, the file's sha256 and size, split test). Page count, text layer and token count were not measured for these rows and are empty.
- The four count filters were rebuilt on 2026-12-02 from the same inputs, because the earlier session's files were lost: the benchmark file (hash e6a00304…, re-downloaded), the split record and addendum (restored), manifest v1, and the agency's current pack listing (re-downloaded; it is newer than the listing of 2026-11-30). On manifest v1 the rebuilt filters give exactly task 1's counts (6, 819, 34, 2). On version 2, 326 items pass the first three filters, against task 1's prediction of 330.
- Evidence: the answer of each kept item is searched in the exported text of its document. Before the comparison, whitespace, case, curly quotes, dashes, soft hyphens, NFKC forms and the markdown marks of the parsed text are folded, and the quote is the exact stretch of the stored text. Of the 182 items without a match, 48 point to documents that are not ready and 134 have an answer that is not in the stored text. The file validates as 144 GoldenItem lines (`ragas_generated`, `draft`, `dev`, category `general`, tag `source:pharmaqa-it`). The 30-item sample pack (seed 20261128: question, document, section and an empty yes or no column) is private and goes to the reviewer through the orchestrator.

