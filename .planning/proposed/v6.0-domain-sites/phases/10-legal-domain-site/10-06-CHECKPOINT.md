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

1. **Download the pack** (uploaded 2026-12-04T14:57Z, route (a), orchestrator decision under the owner's standing rule; the owner may overturn it): Supabase dashboard → project `myrag-legal` → Storage → bucket `eval-artifacts` (private) → folder `legal-golden/review/` → `review-pack.csv` (210 rows, UTF-8 with BOM, opens in Excel or Sheets) and `review-pack.csv.sha256` (`34b45a46a4616614365aa010317bd94556df6b3eeaaa65c8ed533f4a3f76018e`). Give it to the reviewer by a private channel.
2. **Reviewer** (Italian-reading lawyer; recorded by role only): for each row fill `mark` with `approve` or `reject` and, for a reject, a short `note` (what is wrong). Do not edit the other columns; `review_key` identifies the item. At least 150 rows must be marked; marking all 210 is best (every point_in_time and every kind-2 and kind-3 refusal row is needed for the freeze: an unapproved one of these kinds is not frozen).
3. **Return** the marked file unedited to the same bucket as `legal-golden/review/returned.csv` (Storage → Upload), then tell the orchestrator. The session downloads it, saves it as `eval/golden/private/legal/golden/review/returned.csv`, applies the marks exactly, and sends rejected-and-fixed items back in one follow-up round. A type with more than 10% rejections gets its review extended to all its items.

## Owner decision: point_in_time TEST shortfall — answered (a) accept, 2026-12-04T15:22Z

`point_in_time` TEST holds 24 checked items for a floor of 30 (the TEST split has only three acts with past versions; the type's one redraft is used). Rule G3-3 forbids padding. Options:
- **(a) accept** (recommended): freeze as it is; G3-3 reads `FAIL (point_in_time test: <n> of 30)` and the slice rules of G4 and G8 do not read that slice (a registered reading, not a stop).
- **(b) other**: e.g. allow drafting more point_in_time TEST items from other article pairs of the same three acts (one more paid run, under /bin/bash.50, outside the one-redraft rule of G3-4, so it needs the owner's word).

`norm_reference` TEST is exactly 30: any reject there makes that slice short too, under the same rule.

Resume signal: the returned file in the bucket (at least 150 marked items). The shortfall is answered (a).
