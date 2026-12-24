# 261223-fzh GATES: finance human golden v1 (owner-written Chinese questions)

Committed and pushed before any step it governs. Status: registered, nothing run. Nothing below is changed after a
result is seen; a change is an amendment with its own commit, pushed before the first step it covers.

Set name: `finance human v1`. Site: finance (Supabase ref `muqcvcufvtfwhmrhqdjc`, Vercel project `rag-fin`). It is a
new set beside finance golden v1 (`eval/reports/phase-11-live/golden.md`); golden v1 is not edited, re-frozen or
re-labelled, and no item of it changes provenance.

## H1 Authorship and provenance

What the contract says (`rag-sidecar/src/rag_sidecar/contracts/golden.py`): `Provenance` is a plain literal list.
`GoldenItem` has no validator that ties `provenance` to who wrote a field, and no field records who wrote
`expected_answer`. The contract therefore accepts `human` on any valid item; it neither allows nor forbids a
model-drafted answer. The meaning of `human` comes from the code that assigns it: the draft writer
(`eval/src/rag_eval/draft/writer.py`) can only write `claude_draft`, `ragas_generated` or `paraphrased`; the review
tooling (`golden_review/ledger.py`) never changes provenance; `review_queue._provenance` writes `human` when a person
wrote the question text and a person labelled evidence and answer. This set follows that meaning:

| Field | Written by | Rule |
|---|---|---|
| `question` | the owner, typed in the page | No model writes, rewrites, translates or corrects it. An edit by anyone else drops the item (`not_owner_text`) |
| `answerable`, `gold_evidence` | the owner's choice in the confirm page | The quote is the sentence the owner tapped, verbatim from the corpus file; no model picks or ranks what is frozen |
| `expected_answer` | answer mode A (registered default): the owner | Same-language item: the tapped sentence(s), which the owner may edit. Cross-lingual item: a short Chinese answer the owner types. No model call |
| `provenance` | `human` | Only for items that meet the three rows above |
| `review_status` | `approved` | Set at the freeze for items the owner confirmed; a skipped or dropped item is not frozen |

Answer mode B (owner decision D2, not the default): a model drafts `expected_answer` from the question and the
owner-chosen quote, and the owner accepts or edits every draft before the freeze. The contract accepts `human` for
such an item. If the owner chooses B: every such item carries the tag `answer_draft:model_owner_confirmed`, the record
prints their count, every table that reads the set says so, the call needs its own estimate, cap and start word, and
this file gets an amendment naming model and route before the call. Under mode A the tag never appears.

Nothing produced by a model is shown to the owner before the owner's choice on an item: no generated answer, no
score, no rank, no leg name. Candidates are shown in a seeded random order.

## H2 Counts (registered before any question is written)

`gate_split` is `dev` in the eval tools (`GoldenFilter.gate_split`), so the real gate population of a ship check is
counted in the dev half only. Targets written, by half:

| Kind | Tool category | DEV | TEST | Sum |
|---|---|---|---|---|
| zh question, zh evidence | `general` | 60 | 12 | 72 |
| zh question, en evidence (D1) | `cross_lingual`, `evidence_language: en` | 30 | 6 | 36 |
| no answer, by construction (kinds K1, K2) | `no_answer` | 16 | 6 | 22 |
| no answer, found (owner expected an answer) | `no_answer` | as they fall, expected 6 to 10 | as they fall | |
| Written in all | | 114 | 26 | 140 |

Registered no-answer share of the written set: 22 of 140 by construction (16%), 20% to 25% expected with the found
ones. If D1 is "no English", the 36 cross-lingual places become zh->zh (DEV 90, TEST 18), at most 2 questions per
passage.

Kinds by construction: K1, a question about an institution, rule or document that the private source list of the
corpus does not hold; K2, a finance question about a period or a market outside what the corpus covers. The source
list (all three languages) is shown in the write page.

Readings at the freeze (counts of frozen, approved items):

| Line | Rule |
|---|---|
| `H2 real-ready: PASS` | DEV at least 100; DEV answerable at least 20 and no-answer at least 10; TEST answerable at least 6 and no-answer at least 3 |
| `H2 floor-ready: PASS` | DEV + TEST at least 100, with the same four minimums (the pins of `eval/config/similarity-floor-gate.json`); printed when `real-ready` fails on the DEV count only |
| `H2: FAIL (<counts>)` | Otherwise. The set is frozen as it is; nothing is padded, no item is moved between halves, no machine-drafted item is added |
| `H2 cell zh->en: read / not read (below 20)` | DEV answerable cross-lingual items at least 20 (`cell_minimum_answerable`) |

A second sitting to add items is allowed before the freeze only; after the freeze, more items make `human v2`.

## H3 Candidates and labels

- Pool per question: the union of (a) a local lexical search over the corpus passages of all groups (TRAIN, DEV,
  TEST; character 2-gram BM25, top 10) and, if the owner starts it (D3), (b) the finance site's own retrieval, top 10,
  retrieval only (`include_answer` false). Without repeats, at most 12 shown, order shuffled by seed 42 and the
  question key. Italian passages are not shown (the owner does not read Italian) and are counted per item.
- The confirm page also holds every zh and en passage for a keyword search by the owner.
- Answerable: the owner taps one to three sentences in one to three passages. All evidence of an item lies in one
  half; evidence in a TRAIN group drops the item (`train_evidence`), evidence in both halves drops it (`mixed_half`).
  The item's split is the half of its evidence, whatever card it was written under.
- No answer, by construction: kept; if an Italian passage stood in the first 5 of either leg, the item carries the tag
  `it_unread`. No answer, found: kept only when no Italian passage stood in the first 5 of either leg, else dropped
  (`it_unread`). Split: the half of the card it was written under.
- Stated limit, printed under every table that reads the set: a no-answer label means "the owner found no answer among
  the pooled candidates and by search in the Chinese and English text"; it is not a proof over the whole corpus.

## H4 Mechanical checks (no model)

| Check | Rule | On failure |
|---|---|---|
| H4-1 quotes | Every quote is found verbatim in the manifest's `md_path` file (rule G3-2 of `11-GATES.md`, read by `K golden-source`) | item dropped (`quote`) |
| H4-2 source split | Gold documents are in the item's own half; no TRAIN group (rule G3-1) | item dropped |
| H4-3 PII | `rag_eval.review_queue.mask_text(question) == question`, and the same for `expected_answer` | item returned to the owner once, else dropped (`pii`) |
| H4-4 near duplicates | Character 3-gram Jaccard at the threshold of `rag_eval.near_dup`, against earlier items of this set and against the questions of finance golden v1 | the later item dropped (`duplicate`) |
| H4-5 contract | `GoldenItem` validates; `cross_lingual` exactly when evidence language differs; `language: zh` | item dropped (`contract`) |
| H4-6 language | The question is Chinese (registry detection) | item dropped (`language`) |

## H5 Ids, split, freeze, storage

- Id: `fh1-<type>-<cell>-h-<serial>-<salt>`; type `hq` (same language), `hx` (cross-lingual), `hn` (no answer); cell
  `zhzh`, `zhen`, or `zh` for no answer; marker `h` (a person approved it); four-digit serial; the smallest hexadecimal
  salt for which `rag_eval.split.assign_split(id)` equals the item's split (rule G3-7; the floor fit drops an item
  whose hash split differs, `split_mismatch`).
- Halves: the DEV and TEST document groups of the finance manifest, unchanged. No group is re-assigned.
- Files, private only: `eval/golden/private/finance-human-v1/` (`golden.jsonl`, `dev.jsonl`, `test.jsonl`, the split
  manifest, the owner's two export files, the pool file, the drop list) and the same files in the finance bucket
  `eval-artifacts`, folder `golden/human-v1/`. The bucket write is owner-started.
- Record, committed: `eval/reports/phase-11-live/golden-human-v1.md` with the set sha256, both half hashes, the
  manifest hash (`python -m rag_eval.golden_set`), per-kind and per-half counts, drop counts by reason, the H2 lines,
  the answer mode, minutes of owner time, and spend. Counts, hashes and code words only.
- Never committed: a question, an answer, a quote, a passage, a document title of the private source list, the pages.

## H6 Spend and calls

| Step | Calls | Estimate | Cap |
|---|---|---|---|
| Corpus restore from the finance bucket (read) | storage reads | $0 | $0 |
| Pages, local lexical leg, checks, freeze | none | $0 | $0 |
| Site retrieval leg (D3; word `start fzh site candidates`) | at most 140 retrieval-only requests to `rag-fin`: one query embedding each, plus the site's reranker if its settings run one | $0.10; the executor recomputes it from `config/rag/price-table.json` and the site's read-only settings before the word is asked | $1.00 |
| Bucket write of the frozen set (word `store fzh golden`) | storage writes | $0 | $0 |
| Answer mode B (D2), only by amendment | not estimated here | | |

No database write, no Vercel change, no deployment setting change in any step. A step above its cap stops and is
shown to the owner.

## H7 What this file does not register

It registers how the set is made. It registers no measurement on it. The floor fit of 04-52, any ship check and any
gate that reads `finance human v1` keep or get their own registration (PLAN.md, section "Afterwards").

## Amendment 1 (2026-12-23)

Written and pushed before the owner writes a question. No question, candidate, label or result exists. The text above
is not edited; where it differs from this section, this section holds.

Decisions of the owner (2026-12-23, "都按推荐", relayed by the orchestrator): D1 yes (36 questions may target English
files), D2 answer mode A, D3 yes (the site leg still runs only after the word `start fzh site candidates`), D4 drop.

**A1-1 Written counts (corrects the table of H2).** The rows of H2 add up to 130 places (106 DEV, 24 TEST), while its
sum line registers 140 (114, 26): the "found" no-answer items come out of questions written for an answer and have no
places of their own. The 10 missing places are Chinese questions on Chinese files. The sums 114, 26 and 140 stand.

| Kind | DEV | TEST | Sum |
|---|---|---|---|
| zh question, zh evidence | 68 | 14 | 82 |
| zh question, en evidence (D1) | 30 | 6 | 36 |
| no answer, by construction (K1 and K2, half each) | 16 | 6 | 22 |
| Written in all | 114 | 26 | 140 |

At most 2 questions per passage stays the rule for the places the write page offers. The readings of H2 do not change.

**A1-2 Known limits, printed in the record beside the limit of H3.**

- "No answer" labels are weaker for English text than for Chinese text. The confirm page and the local leg hold text
  passages only: no table, and 12% (DEV groups) and 23% (TEST groups) of the English text outside tables lies in no
  passage. For Chinese text that share is below 1%.
- The local leg matches character pairs, so a Chinese question rarely finds an English passage. In a trial with
  placeholder questions none of the 36 English-file questions got an English candidate. English candidates therefore
  come from the site leg (D3) and from the owner's search.
- 18 of the 33 Chinese files on the cards have no section heading. The owner writes those questions from the file name.

## Amendment 2 (2026-12-24)

Written and pushed before any question is fetched or written. No question, candidate, label, verdict or result exists.
The text above is not edited; where it differs from this section, this section holds. Sections H1, H2 (kinds), H3 and
the two sittings of the owner are replaced; H4, H5 and H6 hold except where a line below changes them.

Owner approval as relayed by the orchestrator (2026-12-24, words "同意，用公开问答当题源"); it was not typed in the
planning session. Reason: writing 140 questions is too slow for the owner.

Set name: `finance historical v1`. Private directory `eval/golden/private/finance-historical-v1/`, bucket folder
`golden/historical-v1/`, record `eval/reports/phase-11-live/golden-historical-v1.md`. Ids
`fq1-<type>-<cell>-h-<serial>-<salt>` (types `hq`, `hx`, `hn`; salt rule of H5).

### A2-1 Rules verified (read at 487e218c)

| Question | Answer | Where |
|---|---|---|
| Does an approved `historical` item count under `mode: real`? | Yes. `select_gate_population` keeps the gated-split results whose provenance is in the config list (`production`, `human`, `historical`); at least `min_items` (100) of them must be in `dev` | `eval/src/rag_eval/metrics.py`, `eval/config/gate-population.json` |
| Does it count for the 04-52 pins? | Yes. The live fit keeps items with `review_status` `approved` and provenance in `historical`, `human`, `production`, and drops an item whose `split` differs from the hash of its id | `eval/src/rag_eval/calibrate/refusal.py`, `eval/config/similarity-floor-gate.json` |
| Which code writes `historical` and `approved` on the product path? | `src/lib/rag/monitor/questions-import.ts` masks the questions and enqueues them in `rag_review_items` with source `historical`; an expert labels each in the review panel (triage, PII check, evidence by chunk, answer); `rag_eval.review_queue promote-db` then builds the item: `_provenance` returns `historical` for that source, `_build_item` sets `review_status` `approved`, `plan_group_splits` sets the split | `eval/src/rag_eval/review_queue.py` |

Gaps, stated:

1. This set does not use the product path. That path writes rows to the finance database, needs
   `RAG_DOMAIN_EXPERT_REVIEW` and the Phase 5.3 tables on the site, and its labelling screen is not a one-tap page. The
   driver of this plan writes `provenance: historical` and `review_status: approved` itself; no committed code checks
   either value against how an item was made (`golden.py` has no such validator).
2. Items made by `promote-db` get the id `prod-<language>-<hash>` without a salt and a split by the document-group
   hash rule. The floor fit would drop those whose id hash gives the other half (`split_mismatch`). This set avoids it
   with the salted id; the product path has the gap whoever uses it.
3. Meaning. D-51 calls `historical` the earlier questions of a tenant. These are questions published by regulators and
   standard setters: asked by real people, or written by the publisher for a press release, and never asked to this
   site. Every item carries the tag `source:public_qa`, and every table that reads the set prints: "questions from
   public regulator question-and-answer pages, not from the users of this site".
4. Review depth. Evidence is chosen by overlap and a model read; the owner taps pass or fail in about 15 seconds an
   item and is no finance expert. `approved` here means "the owner saw it and did not object". The record prints this.

### A2-2 Source, fetch, filters

- Pages: public question-and-answer pages of the four publishers the orchestrator named: accounting standard
  implementation questions and policy readings (host `kjs.mof.gov.cn`), questions answered for the press and common
  questions (hosts `www.csrc.gov.cn`, `www.pbc.gov.cn`, `www.nfra.gov.cn`). The first two hosts are the publishers of
  the Chinese corpus (`eval-finance/sources.json`, rows C-17 and C-18), so their questions are the likely answerable
  ones; the other two mostly feed the no-answer kind. The executor writes the page list, names and selection rules
  only, to `eval-finance/public-qa-sources.json` and pushes it before the first fetch.
- Fetch (owner word `start fzh fetch`): before the first page of a host, read its `robots.txt` and its terms page and
  record both readings; a disallowed path is not fetched. One request at a time, at least 2 seconds apart per host, at
  most 600 pages in all, the client identification the owner approved for the corpus fetch (decision 5 (a) of Phase
  11). A host that answers with a script challenge, a login or a block is left out and recorded (`host_blocked`);
  nothing is worked around. Hosts the network policy of the session must allow: `kjs.mof.gov.cn`, `www.csrc.gov.cn`,
  `www.pbc.gov.cn`, `www.nfra.gov.cn`. Pages are kept in the private directory only.
- Extraction, rules only: a pair is a question (it ends with a question mark, or follows a "问" marker) and the
  published answer that follows. The question text is kept as published; no model rewrites it.
- Kept only when: Chinese (H4-6); 8 to 200 characters; `mask_text` leaves question and answer unchanged, else dropped
  (`pii`; nothing is returned to the owner); not a near duplicate of an earlier pair or of a golden v1 question (H4-4).
- Leakage: a pair is dropped (`source_in_corpus`) when its question stands verbatim, after normalisation, in any file
  of the site corpus (TRAIN, DEV or TEST), or when its page address is a manifest source address. So gold evidence
  never comes from the page a question was taken from.
- Answerable candidate (no model): some corpus passage outside TRAIN shares with the published answer a run of at
  least 20 characters, or one of its sentences reaches a character 3-gram containment of 0.6 in the answer; the quote
  is the best-matching sentence of that passage (at most three sentences, one half only). `expected_answer` is the
  published answer, cut at sentence ends to at most 400 characters; no model writes it. Cross-lingual items exist only
  if the site leg returns an English passage that the reader confirms; no count is registered for them.
- No-answer candidate: no passage of any group reaches half the overlap above in either leg, and the rule or document
  the page is about is not in the private source list. An Italian passage in the first 5 of the site leg adds the tag
  `it_unread`; the item stays.
- Split: an answerable item takes the half of its evidence; a no-answer item takes DEV or TEST by the order of the
  sha256 of its question, DEV first until its count is reached.

### A2-3 Counts and the stop before any paid step

Shown to the owner: 160 (DEV 125: 97 answerable, 28 no answer; TEST 35: 27 and 8). Registered no-answer share of the
shown set: 36 of 160 (22.5%); a frozen share outside 16% to 25% is printed as `refusal share: outside`. The readings of
H2 (`real-ready`, `floor-ready`, `FAIL`) are unchanged.

`F1 supply` is read after the fetch and the local leg, before the site leg and before any model call: DEV answerable
candidates at least 110 and DEV no-answer candidates at least 30. `F1: FAIL (<counts>)` stops the plan with no spend;
the owner then chooses: fill the shortfall with owner-written questions under the rules above this amendment
(provenance `human`), freeze what exists as `floor-ready` at best, or stop. The Chinese DEV part holds 95 text
passages, so this stop is likely enough to be planned for.

### A2-4 Readers and spend

| Step | Calls | Estimate | Cap |
|---|---|---|---|
| Fetch (`start fzh fetch`) | at most 600 page reads on four public hosts | $0 | $0 |
| Extraction, filters, local leg, F1 | none | $0 | $0 |
| Site leg (`start fzh site candidates`, allowed as D3) | at most 240 retrieval-only requests to `rag-fin` | $0.15 | $1.00 |
| Reader A (`start fzh read`): one request per candidate with the question, the published answer, the quote in its passage and, for a no-answer candidate, its 4 best passages. Judge J-B of `eval/config/golden-review.json` through the Anthropic client of `golden_review`, Message Batches, key from `MYRAG_EVAL_ANTHROPIC_KEY` only, `max_tokens` 800 | at most 220 requests | $2.20 (about 3,000 input and 400 output tokens a request at the batch prices of `prices-11-06.md`; the executor recomputes it from the built requests) | $2.50 |
| Reader B, only by decision D5: judge J-G (another vendor, through OpenRouter) on the same requests | at most 220 requests | not provided: the config holds no price for it. The executor shows a dollar figure before the word | set with D5 |

Estimated sum without reader B: $2.35, under the $3 threshold of the owner. With reader B the sum is likely above $3
and needs a figure from the owner. An item is shown to the owner only when every reader that ran judged it right
(answerable: the quote supports the published answer; no answer: none of the passages answers). Nothing a reader
writes is frozen.

### A2-5 The page for the owner

One offline page in Chinese (data inline, no network request, the CSP of `queue_page.py`, progress in local storage).
Per item: the question, the published answer, the passage with the quote marked (or, for a no-answer item, the line
that the library holds no answer), and two buttons, 通过 and 不通过; a tap moves to the next item. The end shows the
counts and a button 复制导出内容, which puts the decisions (ids, choices, times; no text) on the clipboard, and the
same text in a read-only box for copying by hand when the frame blocks the clipboard. No download is used. The driver
reads the pasted text against the queue hash. 不通过 drops the item; nothing is edited or shown again.

### A2-6 Decision D5 (2026-12-24, before any step)

D5: one reader. Typed by the owner in the planning session ("按推荐，一个 reader"). Reader A only (A2-4); reader B does
not run. Estimated sum $2.35; caps $1.00 (site leg) and $2.50 (reader A). The host allowances and the four start words
are still to be given.

## Amendment 3 (2026-12-24)

Written and pushed before any registered step: no page has been fetched under `start fzh fetch`, no site request and
no reader request has been sent, and the owner has seen no item. It is not written before any result. The executor
ran a trial at $0 on pages that are already in the corpus (as reported by the orchestrator; tooling on
`ops/orchestrator-briefs` at d2066441f1f6b2426a3ce71ce980bd44c61940b6): 13 press question-and-answer pages, each
hidden from its own search, 80 pairs. The overlap rule of A2-2 passed 47 of the 80 as answerable, and by the reading
of the executor most of those quotes did not answer the question; it found 0 no-answer pairs. Those pages cannot
enter the set (leakage rule of A2-2), so no item of the set was seen. The rules below tighten A2-2 and A2-3 because of
that trial. The text above is not edited; where it differs from this section, this section holds.

### A3-1 Answerable candidate (replaces that bullet of A2-2)

All of the following, by rules only:

1. The overlap is measured against the answer as frozen: the published answer cut at sentence ends to at most 400
   characters. Text after the cut counts for nothing. A pair whose first answer sentence is longer than 400 characters
   is dropped (`answer_long`).
2. The overlap limits of A2-2 stand (a shared run of at least 20 characters, or a sentence at 3-gram containment 0.6),
   read on that cut answer. A sentence under 10 characters never counts, as a quote or for the containment.
3. The quote, or the section path of its passage, shares a specific term with the question itself: a numbered rule
   (an article, a document number), a name in title marks, a term of the private source list or terminology list, or
   a common run of at least 4 characters that is not made of function words only. Overlap with the answer alone is
   not enough (`no_question_term`).

### A3-2 No-answer candidate (replaces that bullet of A2-2)

The pair is below the answerable limits of A3-1 in both legs for every passage of every group, and the question names
its subject (a rule, a standard, a document or an institution) and that subject is not in the private source list.
Reader A confirms the label from the 4 best passages (A2-4); without that verdict the item is not shown. A pair below
the answerable limits whose subject is in the source list, or that names no subject, is dropped (`between`); this is
what "between the two limits" now means, and the half-overlap limit of A2-2 is no longer read.

### A3-3 Page-dependent questions

Dropped before any other rule (`page_dependent`): a question whose subject is only a pronoun or a deictic name ("this
notice", "these measures" and their Chinese forms); a question that names a document only by its kind in title marks
with no proper name; a stock question about the background, the main content or the next steps of the page's own
document. The patterns live in the driver and are tested on synthetic strings.

### A3-4 Source order (refines A2-2)

Pages are listed and fetched in this order, and the 600-page limit is spent in it: technical implementation
questions, interpretations and common-question pages first; press question-and-answer pages second. `www.nfra.gov.cn`
stays only if its `robots.txt` and terms allow an automated read of its public data files; otherwise the host is left
out and recorded (`host_not_allowed`). The orchestrator reports the network of the environment as unrestricted, so
the host allowance of A2-2 is not a step for the owner; the executor still records what its environment allows.

### A3-5 F1 (replaces the F1 paragraph of A2-3)

- Count: candidates after A3-1 to A3-3, with at most 2 answerable candidates counted per evidence passage (rule A1-1).
  The number of distinct evidence passages is printed beside it. Limits unchanged: DEV answerable at least 110, DEV
  no-answer at least 30.
- Calibration before the count is trusted, at $0: 20 answerable candidates drawn with seed 42 over the question
  hashes (all of them if fewer than 20) are read by the executor session against their quote and passage. Recorded:
  counts only (`calibration: <n> of 20 correct`). No paid call, and no text in any committed file. This is a read by
  a model session, not by a person, and the record says so.
- `calibration` below 14 of 20: stop, report, ask the owner. The rules are not tuned again after this read; a further
  change is a new amendment.
- `F1: FAIL (<counts>)` stops as in A2-3. The DEV part holds 95 Chinese text passages, so at most 190 candidates can
  count and a pass needs at least 55 distinct passages with usable questions.

A2-4 (spend), A2-5 (page) and A2-6 (D5) stand.
