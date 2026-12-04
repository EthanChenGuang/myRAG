---
phase: 10-legal-domain-site
plan: 06
checkpoint: human-verify
task: 2
blocker: the lawyer's review of at least 150 items (G3-5, owner decision 7 (a)); delivery route of the private review pack
status: waiting
---

# CHECKPOINT: human-verify (10-06, Task 2 of 3)

**Task 1 done.** Step OS-06-1 ran on route B (Anthropic direct, `MYRAG_EVAL_ANTHROPIC_KEY`), owner started 2026-12-04T14:02 by typing "start OS-06-1 route B" in the executor session. Actual spend **$10.14** (cap $15.00), 3,150 usage lines. Task 1 verify block exits 0 (`owner-started`, `decisions`, `pushed`, `jsonl`, `sha`, `egress` all ok). Record: `eval/reports/phase-10-live/golden.md`.

- Checked draft: 677 items (DEV 346, TEST 331), `draft file sha256` 295bf2ab…82c0. G3-1 PASS, G3-2 PASS, G3-4 PASS (six types redrafted once after the spot check, each re-read with 0 errors).
- **Shortfall:** `point_in_time` TEST 24 of 30 (three TEST A-hist acts; its one redraft used). Not padded. Unless the owner decides otherwise, G3-3 reads FAIL for that slice at the freeze (a registered reading, not a stop).
- `norm_reference` TEST is exactly 30 (no surplus left); a reviewer reject there also leaves that slice short.

## What the owner/reviewer needs to do

1. Get the review pack to the reviewer. It is private (question, answer and corpus text) and exists only in the executor container: `eval/golden/private/legal/golden/review/review-pack.csv` (210 rows, sha256 `34b45a46…018e`). Delivery route is an owner decision; options: (a) the session uploads it to the private `eval-artifacts` bucket of the legal project (`legal-golden/review/review-pack.csv`; target check and one line in `operations-10-06.md`) and the owner downloads it from the Supabase dashboard; (b) another private channel the owner names. Nothing is sent until the owner says which.
2. The reviewer (Italian-reading lawyer; recorded by role only) fills `mark` (`approve` or `reject`) and `note` for each row.
3. Return the file unedited; the session saves it as `eval/golden/private/legal/golden/review/returned.csv` (columns `review_key`, `mark`, `note`; extra columns are ignored by the check) and applies the marks exactly. At least 150 marks; rejected items are fixed or dropped, a fixed item goes back in one follow-up round, and a type with more than 10% rejections gets its review extended to all its items.

Resume signal: the marked pack (at least 150 marked items).
