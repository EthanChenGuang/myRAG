# Plan 11-06 checkpoint: closed (2026-12-05)

The plan is complete: `golden v1 frozen` (741 items; see `11-06-SUMMARY.md`). Gate amendment 2 replaced the human review with a machine read by claude-fable-5-2 (owner word `start golden machine review`, 22:53Z). No owner step of this plan is left. The text below is the earlier state, kept as history.

# Plan 11-06 checkpoint (updated 2026-12-05T12:30)

## Current state: waiting for the review marks (task 2)

- Task 1 is done. The owner typed `start golden draft` at 12:13 UTC. Preflight, provider check, draft, spot check, one redraft and the round-2 spot check all ran. Spend: $4.50 of the $30.00 cap.
- Checked draft: 897 items (sha256 recorded in `golden.md`). G3-1, G3-2 and G3-8 read PASS. `G3-3 draft: FAIL` because the Chinese-evidence cells are short, as known before the draft. `G3-4: FAIL (tv, xt)`: in the last spot-check round, 2 of 10 table-value reads and 6 of 10 cross-lingual table reads were judged wrong, mostly questions that do not name one table among several alike. That reading does not stop the plan. Your review decides which of those items stay: every rejected item is dropped at the freeze.
- The reviewer is recorded as named (you).
- The pack is ready: `review/pack-reviewer.csv` (330 rows) and `review/pack-README.txt` in the finance project's bucket `eval-artifacts`.
- Next owner action: Step 3 below. After the file comes back, the session counts the marks and freezes v1 (Step 4).

## Earlier state


Branch `exec/11-06`, tip after this file is pushed. The plan stopped at its first owner step: task 1 part A is done; nothing has been sent to a model and nothing was spent.

## Where it stands

- Done: decisions read; corpus restored from the bucket and checked (`md-tables` ok); egress E-06 allowed; Anthropic route line; driver `eval-finance/golden_draft.py` pushed to `ops/orchestrator-briefs` (16feebaf); sources counted; price file and estimate committed (`eval/reports/phase-11-live/prices-11-06.md`); route check ok (`MYRAG_EVAL_ANTHROPIC_KEY` is set in this session).
- Record line now: `waiting for the owner: OS-06-1 (the word)` in `eval/reports/phase-11-live/golden.md`.
- Known before drafting: the Chinese part of the corpus has no tables in DEV or TEST. Four slices cannot be drafted (`tv zhzh`, `cv zhzh`, `xt enzh`, `xt itzh`), so the cells zh->zh, en->zh and it->zh stay below 30, and the set holds at most 790 items. `G3-3` will read `FAIL (...)`. That is a registered reading and does not stop the plan: the set is frozen as it is, and plan 11-07 skips those cells but still reads the pooled sets.

## Step 1 (now): the owner starts the paid draft. About 1 minute, works on a phone

1. Read the numbers. Upper bound $25.19, cap $30.00, on your Anthropic credit. The route is the direct Anthropic API in Message Batches (vendor row E-06, nothing through OpenRouter). Models: `claude-sonnet-5-5` drafts 956 items plus at most one redraft; `claude-opus-5-5` spot-checks 95 to 185 items. The draft batch alone reserves $11.06, and the actual spend should be lower.
2. To start, type exactly `start golden draft` in this session (session_01Jf64a1JyUo44U6vcak2m4N), or in a continuation session the orchestrator names. A word relayed by another session does not count.
3. After your word, the session runs, in order: the preflight, `providers` (one tiny request per model), `draft` (one batch), `checks`, `spotcheck` (one batch), at most one `redraft` with its round-2 spot check, then `checks` again. It backs up every file to the bucket (`eval-artifacts/golden/11-06/`) and writes the counts, the G3-1, G3-2, G3-3 draft, G3-4 and G3-8 readings, and the spend. A batch can take up to 24 hours. If the session has to end before then, a continuation session collects the batch without asking you again.

## Step 2: name the reviewer (done 2026-12-05T12:05: the owner reviews; recorded as `reviewer named: yes`)

Tell the orchestrator, and nobody else, who the finance reviewer is (decision 6, second part). The name is written to no file. The orchestrator relays only "the owner has named the reviewer", and the record gets `reviewer named: yes`. The review pack can be built before you do this.

## Step 3 (later): what the reviewer does. About 10 hours, needs a computer

Decisions in force: 6 (a), so the reviewer reads Italian and English; 7 (b), so items with a Chinese side get no human reader and stay machine-checked; 8 = 300 marks.

1. Get the pack. Either download `review/pack-reviewer.csv` from the Supabase dashboard (finance project, Storage, bucket `eval-artifacts`, folder `review`), or take it from the session. The `pack-README.txt` beside it holds the instructions. The pack has 330 rows: 61 computed-value rows, 58 refusal rows of kinds 2 and 3, and the rest a spread over all types. Every question and its evidence is in Italian or English.
2. For each row, read the question, the expected answer and the quoted evidence (document, heading, quote). For a computed-value row, also read the operation and operands; a script computed the value. For a refusal row, read the kind and the reason.
3. In the `mark` column, write `approve` when the question is clear and the expected answer is right and supported by the quote (for a refusal: the named documents cannot answer it, for the stated reason). Write `reject` otherwise. `note` is optional. Do not edit any other column.
4. Mark every computed-value row (`cv`) and every refusal row of kinds 2 and 3 (`n2`, `n3`); an unapproved one of these is dropped at the freeze. Then keep marking until at least 300 rows carry a mark. The reviewer may stop there.
5. Send the file back as CSV. Either upload it to the same bucket folder, or the owner attaches it in the session and replies `review returned`. The session saves it unchanged and never writes a mark.

## Step 4 (after the marks): the freeze

No owner action. The session checks the marks (`golden-review`, at least 300 usable marks), records G3-5, runs `golden_freeze.py` (salted ids, the two half files and their hashes) and writes `golden v1 frozen`. Plan 11-07 can start only after that line.
