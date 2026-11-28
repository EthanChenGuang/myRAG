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
