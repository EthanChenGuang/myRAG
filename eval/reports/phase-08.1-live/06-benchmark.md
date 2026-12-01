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
