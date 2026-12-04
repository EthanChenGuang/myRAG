# Phase 10 discussion log (v2)

For the owner's reference only. Planning agents read `10-CONTEXT.md`, not this file.

**Date:** 2026-11-28. **Mode:** auto. No question was put to the owner in this step. Every gray area that Brief 2 opens was selected, the recommended option was taken, and each choice that is the owner's to make is listed in `.planning/research/legal/OWNER-STEPS.md`, Part 3, with its options and a recommendation.

**Not reopened** (owner decisions of 2026-11-28, about 22:00Z): Italian only; multi-tenant; Micro compute; spend caps of about $32 with new resources reported separately; reviewer is an Italian-reading lawyer, at least 150 items; case law in v1 is the Constitutional Court only.

| # | Gray area | Options considered | Taken | Decision |
|---|---|---|---|---|
| 1 | When may a resource be used | (a) licence read on the primary page, per use (evaluate, train, serve) / (b) a secondary source is enough / (c) one licence check for all uses | (a) | D-22, D-23 |
| 2 | Where dictionary files, benchmark files and training data live | (a) private paths and bucket, hashes in git / (b) derived files on the ops branch / (c) in the repository | (a) | D-24 |
| 3 | Where the legal dictionary is stored | (a) tenant layer of the eval organisation, through the admin import / (b) shared layer of the deployment / (c) a file in the repository | (a) for the evaluation; the production layer is an owner decision at go-live | D-25 |
| 4 | Which thesaurus relations become dictionary entries | (a) equivalences only (preferred and non-preferred terms, abbreviations) / (b) also broader, narrower and related terms / (c) also translations | (a) | D-26 |
| 5 | How entries are selected from a large source | (a) registered rules, source metadata plus TRAIN-split occurrence counts / (b) occurrence counts over the whole corpus / (c) import everything | (a). It understates the gain a little and cannot leak DEV or TEST | D-27 |
| 6 | How the dictionary is measured | (a) three arms: query expansion, dense variant, lexical dictionary; sources separable / (b) one combined arm | (a) | D-28 |
| 7 | Gazzetta Ufficiale | (a) only if a reuse licence is found on its own pages / (b) add it as a source of acts not yet consolidated / (c) leave out without checking again | (a) | D-29 |
| 8 | Canonical reference keys | (a) the official identifiers (URN:NIR, CELEX with ELI, ECLI) as tenant data / (b) keys invented for this site | (a). Unit-level keys wait for CAP-C of Phase 9 | D-30 |
| 9 | Source of the abbreviation table | (a) official drafting and citation rules, reviewed by the lawyer / (b) a list written by a model / (c) a commercial dictionary | (a) | D-31 |
| 10 | What makes a public benchmark count in the scorecard | (a) suitability rules registered before any file is opened; unsuitable sets are auxiliary / (b) every legal benchmark in Italian counts / (c) own golden set only | (a) | D-32 |
| 11 | Classification sets (MultiEURLEX, LEXTREME tasks) | (a) auxiliary for model arms; a derived retrieval probe only when registered and labelled derived / (b) treat as retrieval sets / (c) ignore | (a) | D-33 |
| 12 | Using a public set for comparisons and for the scorecard | (a) public-dev part and public-test part, the test part read only by the scorecard / (b) one part for both | (a) | D-34 |
| 13 | Corpus documents that are also benchmark documents | (a) never in TRAIN and never in fine-tuning data / (b) remove them from the benchmark / (c) ignore the overlap | (a) | D-35 |
| 14 | Arm judged on a probe built from the same resource | (a) recorded as circular and not read / (b) read anyway | (a) | D-36 |
| 15 | Italian legal encoders | (a) sentence encoders as frozen arms; masked-language encoders only after fine-tuning, as an optional in-memory side arm / (b) add them as frozen arms / (c) drop them | (a) | D-38, D-40 |
| 16 | Fine-tuning | (a) Phase 6.1 pipeline as it is, TRAIN groups only, consent first, scored in memory before any slot / (b) fine-tune only if the rerank arm leaves a gap (the v1 design) / (c) no fine-tuning | (a). The owner's intent names fine-tuning as a model arm; cost stays an owner decision | D-39, D-41 |
| 17 | Legal system prompt and the notice | (a) deployment value, measured as an arm, wording read by the lawyer / (b) set it without measuring / (c) a fixed notice outside the model's text | (a). (c) needs a generic product capability and is proposed in `MILESTONE-DELTA.md` | D-42 |
| 18 | What "general default configuration" is | (a) the D-16 baseline: unified ingestion and v2 with every optional switch at its default / (b) the shipped legacy pipeline / (c) both | (a). Whether a legacy row is added is an owner decision | D-43 |
| 19 | Scorecard verdict | (a) one registered target, paired 95% interval above zero, no class worse beyond the noise band; otherwise go live on the default and record "no improvement shown" / (b) a majority of metrics / (c) owner judgement without a rule | (a) | D-44 to D-46 |
| 20 | How often TEST is read | (a) by registered regressions only, at most twice per golden version in this phase / (b) no limit | (a) | D-47 |
| 21 | Text sent to vendors | (a) a list per vendor with retention terms and a local alternative; evaluation sends public text only; the live site is a separate owner decision / (b) no hosted vendor at all / (c) no list | (a) | D-48 |
| 22 | New spend | (a) a cap per new activity, approved before it starts, reported apart from the $32 / (b) one larger total | (a) | D-41, D-48 |
| 23 | Reviewer's scope beyond the 150 golden items | (a) abbreviation table, a dictionary sample, the prompt and notice; a blind answer sample if the owner agrees / (b) golden items only | (a) | D-31, D-42 |
| 24 | How v2 changes the checked plans | (a) keep 10-01 to 10-07 and gates G1 to G4, amend only where a decision requires, append new plans / (b) replan from scratch | (a) | Plan structure |
| 25 | Capability arms (unit locators, as-of filter, reference keys) | (a) register the reading rules and prepare tenant files now; plan the arms when Phase 9 is planned / (b) write arm plans against switches that do not exist yet | (a) | D-30, Plan structure |
