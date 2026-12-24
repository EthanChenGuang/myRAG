---
quick: 261223-fzh
title: Finance human golden v1
status: stopped (no set was made)
date: 2026-12-24
spend: $0
---

# 261223-fzh SUMMARY: stopped at F1, no golden set

Counts and code words only.

## Outcome

No item was frozen, and the finance site still has no evaluation item that counts as real.

| Reading (Amendment 3, A3-5) | Result | Needed |
|---|---|---|
| Calibration, read by a model session, not by a person | 2 of 20 correct | 14 |
| `F1` DEV answerable | 10 (8 distinct passages) | 110 |
| `F1` DEV no answer (labels unchecked) | 30 | 30 |
| `F1` | FAIL | |

The site leg, reader A, the review page, the freeze and the bucket write were not started. Spend $0: no model call, no
request to the finance site, no database write. The only network use was 343 page requests to public hosts and
read-only downloads from the finance bucket.

Full counts, with the robots and terms reading of each host: `eval-finance/public-qa-f1.md` on
`ops/orchestrator-briefs` @ acd4b11643758c8d6750006e1e670ae32f5bf92f.

## Why

Mainly supply, not only matching rules.

- 205 pages gave 647 pairs, of which 121 came from technical pages. No matching rule could turn 121 pairs into 110 DEV
  answerable items.
- The finance corpus rarely holds the text that answers them. Many of its Chinese DEV and TEST files are the notices that
  issue a standard; many of the standards asked about are missing or stand in a TRAIN group.
- In 18 of the 20 calibration items the quote did not answer the question: often a title or a sentence that only names
  the standard.
- Two of the four hosts were left out: one forbids automated reading in robots.txt, one shows no terms that allow it.

## Decision of the owner

2026-12-24, relayed by the orchestrator ("按照你的推荐，全速执行"): stop this source and wait for real user questions on the
finance site (provenance `production`). No more fetching, no spend. The calibrated similarity floor on finance (04-52)
and the finance ship checks wait for them.

## What exists for later

- Tooling in `eval-finance/` on `ops/orchestrator-briefs`, with offline tests: `human_golden.py` and
  `human_golden_pages.py` (owner-written questions: write page, intake, pool, confirm page, freeze), `public_qa.py`,
  `public_qa_fetch.py`, `public_qa_page.py`, `public_qa_reader.py` and `public-qa-sources.json`.
- The owner's write page exists as a private artifact. An export from it needs `topics.json`, which `human_golden.py
  topics` rebuilds from the corpus; the hash in the export must match.
- Private files (pages, pairs, candidates, calibration) are not kept; the pages can be fetched again.

## Notes for a later plan

- Reader cost: with every reply reserved at `max_tokens` 800, 220 requests to judge J-B have an upper bound of $3.09 at
  the batch prices of `prices-11-06.md`, above the $2.50 cap of A2-4. Under that cap the driver sends a first batch and
  the rest after collecting it. The actual cost was not measured.
- Reader effort: the driver uses `medium`, while `eval/config/golden-review.json` sets `high` for J-B. The model always
  thinks, and thinking counts against `max_tokens`, so `high` at 800 tokens risks cut replies. Register the effort.
- Never run: the site leg (`site-convert`, `site-merge`) and the reader on real data; both are tested only with fakes. A
  `--base-url` harness run also needs `RAG_EVAL_SECRET`, which was not checked for the finance site.
- The local keyword leg rarely finds English passages for Chinese questions (Amendment 1, A1-2).
- Adding the full text of the standards to the corpus would help the technical questions, but changes the corpus and its
  halves, needs its own plan, and does not reach 100 DEV items alone.
