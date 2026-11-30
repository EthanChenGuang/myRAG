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
