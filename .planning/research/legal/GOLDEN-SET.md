# Legal golden set design

**Status:** PROPOSED (planning branch `plan/legal-domain`)
**Date:** 2026-11-28
**Precedent:** medical golden v1 (476 items: 407 answerable, 69 no-answer; frozen with a SHA-256; ledger 2026-11-26 14:23Z). Its spot check found 5 errors in 45 items, mostly in multi-passage items, before the fix and freeze.
**Rule:** the set and the corpus are never committed. Files live under `eval/golden/private/legal/` (git-ignored) and in the private `eval-artifacts` bucket of the legal Supabase project. The repository gets counts, hashes and metric tables only.

## 1. Item format

The existing `GoldenItem` contract (`rag-sidecar/src/rag_sidecar/contracts/golden.py`), unchanged: `language: it`, `category` from the existing list, `answerable`, `expected_answer`, `gold_evidence` (document, section, quote), `provenance`, `review_status`, `split`, `tags`, and the `versions` sub-model for version items. Legal question types are expressed as `tags`, so no contract change is needed.

## 2. Splits

The unit is the **document group**: one act with all its versions and articles, or one court decision. No group appears in two splits. Tier A-hist versions follow their act.

| Split | Share of groups | Use |
|---|---|---|
| TRAIN | 60% | dev questions for the in-memory experiment, prompt and rule-set tuning, any later fine-tuning data. Never in the golden set |
| DEV | 20% | golden items with `split: dev`: every comparison, sweep and calibration reads these |
| TEST | 20% | golden items with `split: test`: read once per pre-registered regression; each use goes to `eval/decisions/test-split-ledger.jsonl` |

Assignment: seed 42, stratified by tier and, inside Tier B, by act type; Tier A has 17 groups, so it is assigned by hand to give each split at least three large acts, and the assignment is written into the manifest before any question is drafted. A second leakage rule: an EU act and the national act that implements it go to the same split when both are in the corpus (the pairs come from the Tier C fixed list).

The manifest's `split` column has three values. The golden contract's `split` field has two (`dev`, `test`); TRAIN items are not golden items.

## 3. Counts

Target 600 items: 300 DEV and 300 TEST, each half with the same mix (every count below is split evenly).

| Type (tag) | Category | Items | What it asks |
|---|---|---|---|
| `rule_lookup` | `general` | 120 | what a named or described provision says; answer in one article |
| `norm_reference` | `exact_term` | 60 | the question cites the provision by number and act, in one of several spellings |
| `multi_unit` | `compound` | 60 | answer needs two or more articles, of one act or of two |
| `point_in_time` | `stale_version` / `version_compare` | 60 | what the provision said at a past date, or what changed between two versions (Tier A-hist only) |
| `definition` | `glossary` | 60 | a term defined by an act |
| `decision` | `general` | 60 | what a court decision held and on which provision (Tier D) |
| `paraphrase` | `colloquial` (provenance `paraphrased`) | 60 | lay-language versions of `rule_lookup` items, linked with `pair_of` |
| no-answer | `no_answer` | 120 (20%) | see section 4 |
| **Total** | | **600** | 480 answerable, 120 no-answer |

Category names are the contract's `Category` literals as of `8433fdfb`. Every answerable type has at least 30 items in each half, so a type slice can be read (the binding gate also needs at least 30 real items of the doc type). Tier slices are reported with their counts; no per-tier floor is set.

## 4. Refusal items

One hundred and twenty no-answer items in four kinds of thirty, each kind split evenly between DEV and TEST:

1. **Out of corpus, in domain:** a real provision of an act that is not in the corpus (checked against the manifest).
2. **Near miss:** a real act in the corpus, an article number that does not exist or a paragraph that the article does not have.
3. **Wrong time:** a question about a version date before the act existed or about an amendment that never happened.
4. **Out of domain:** a factual question that no legal text answers.

Kinds 2 and 3 are the dangerous ones: the system has very similar text and must still refuse. They are reported as their own slice. The no-answer share (20%) is above the minimum (`no_answer_share_min` 0.15) and equals the target (0.2) of `eval/config/quality-gates.json`; the medical set had 14.5%.

## 5. Production

1. **Draft** from the DEV and TEST groups only, with a 15% surplus per type, refusal kind and half (trimmed at the freeze by a seeded random choice, so drops in steps 2 to 4 do not push a type below 30 per half), by a model given one article (or two for `multi_unit`, two versions for `point_in_time`) and asked for a question, a short answer and a verbatim quote. Provenance `claude_draft`, status `draft`. Spend cap $15 (medical: $9.25 for 460).
2. **Automatic checks:** the quote is found verbatim in the named unit; the gold document is in the right split; the question does not contain the quote; duplicate questions are dropped; `norm_reference` items are rendered in at least four citation spellings across the set.
3. **Machine spot check:** 60 items stratified by type, read against the source by a second model with the source text; an error rate above 10% in a type sends that type back to step 1.
4. **Human review (owner decision 7):** an Italian-reading reviewer with legal training approves or rejects a stratified sample of at least 150 items (every `point_in_time` item, every kind-2 and kind-3 refusal item, and 5 per remaining type in each half), using the review fields of the contract (`native_review`). Rejected items are fixed or dropped; a rejection rate above 10% in a type extends the review to the whole type. Items the reviewer wrote or approved get provenance `human`.
5. **Freeze v1:** write the file, its SHA-256, the per-type and per-split counts and the manifest hash into the private bucket and into `eval/reports/phase-10-live/golden.md` (counts and hashes only). After the freeze an item changes only by a version bump, never after seeing a result on it.

## 6. What the set cannot show

- Production question mix. The type shares are a design choice; when the site has users, Phase 5.1.1's review queue supplies real items (`production` provenance) and the gate population can move to `real`.
- Legal correctness of a full answer. The set checks that the right provision is retrieved, quoted and cited, and that the short answer matches. It is not a substitute for a lawyer reading answers; the site carries a notice that it does not give legal advice (owner decision 9).

## 7. v2 changes (2026-11-28)

After the owner approved the domain briefs (10-CONTEXT D-22 to D-63). Sections 1 to 6 stand except where a line below replaces a sentence.

- **Two sets, two jobs.** Golden v1 (this design, machine-drafted, at least 150 items reviewed by the lawyer) serves selection: every arm on DEV reads its DEV half. It is not the scorecard population. The scorecard population is a separate **real set** that the lawyer reviewer writes and labels through the existing review path (questions import, review panel, promotion): at least 100 gated items, of which at least 25 no-answer, in at most three categories of at least 30 items, written from TEST-split document groups only and sealed with its hash before anything reads it (D-49, D-56; plan 10-13, rules G14 of `10-GATES.md`). The TEST half of golden v1 is shown in the scorecard as a second, non-gating table.
- **Provenance is not changed by a review (replaces the last sentence of section 5, step 4).** A machine-drafted item keeps provenance `claude_draft` (or `paraphrased`) after the lawyer approves it; the approval is carried by `native_review` and by the id marker. Only items a person wrote through the review path count as real (D-49).
- **Two meanings of "test" (D-54).** The *corpus split* of section 2 (TRAIN, DEV, TEST of document groups) is unchanged. The *tool split* is the `split` field of an item. The verdict tool gates the tool split `dev` only, so the sealed real items are written from corpus-TEST documents and carry the tool split `dev`; golden v1 keeps `dev` for items from DEV groups and `test` for items from TEST groups. `10-GATES.md` rule V-1 registers both vocabularies; the owner accepts this in decision 19.
- **Item ids follow the tools' hash rule (D-50, rule G3-7).** The eval harness wrappers and the refusal calibration keep only items whose `split` equals a hash of the item id, and drop the rest silently. At the freeze every golden v1 id is therefore `lg1-<type>-<marker>-<serial>-<salt>` (type `rl`, `nr`, `mu`, `pt`, `df`, `dc`, `pp` for the seven answerable types of section 3 in that order, `n1` to `n4` for the refusal kinds of section 4; marker `h` for an item the reviewer approved, `m` otherwise; the smallest salt for which the hash split equals the item's split). The count the hash rule keeps must equal the count written, or the freeze stops. The DEV half and the TEST half are also written as two files with their own hashes; arms are given the DEV half file only.
- **The real set's ids cannot be chosen (D-55).** The review path assigns them, and its split comes from a hash of the gold document's group. The real set is therefore never passed through a tool that filters by the item-id hash; it goes through the direct harness only, and the count scored is checked against the count sealed. Answerable real questions are written about a *writable list*: the TEST documents of the reference index whose group hash gives the tool split `dev`.
- **Never-TRAIN reserve (D-35, D-61; replaces "at least three large acts" of section 2 for TRAIN).** Before the split is written, every group whose identifier is in a public benchmark list is marked never TRAIN, and the mark follows implementing pairs: the development and test parts of the two admitted public sets, and the document list of the one real Italian legal retrieval set, which is reserved although it is not admitted yet. The Constitution and the four codes are in that reserve, so they are DEV or TEST only. TRAIN still gets at least three large Tier A acts, taken from outside the reserved list (owner decision 38), and the first in-memory experiment draws its large acts from those. A group in a public-test part is TEST; a group only in a public-dev part is DEV or TEST.
- **What TRAIN is used for now.** Besides the first experiment: the occurrence counts that select dictionary entries, the rule set and header template, and the fine-tuning pairs (never Constitutional Court text). Nothing fitted reads a DEV or TEST document, a golden item or a result (D-27, D-39, D-60).
- **Binding and activation evidence.** Items imported through the questions import carry provenance `historical`: they count for the scorecard and not for a binding or a profile activation, whose gates accept only `human` and `production` items. Those come from pilot users or after go-live (D-63).
- **A second attempt needs unread items (D-47).** If the owner agrees to the extra work, the lawyer writes a second batch that stays with the owner, unimported, until a later scorecard is registered.
