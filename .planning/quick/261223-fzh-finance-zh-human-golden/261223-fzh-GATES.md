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
