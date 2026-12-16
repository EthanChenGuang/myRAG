# Plan 11-17 addendum to the hand-off of plan 11-07: needs 5 and 6 (rule G9-6, D-04, A-13)

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)

Every value below is an in-memory estimate over a read-only export of organisation R and the registered DEV index, not the product path. Counts and readings only. The note of plan 11-07 (`11-07-capability-gaps.md`) is not edited; this file adds to it. Record: `eval/reports/phase-11-live/xling.md`.

## 5. A configurable query-translation share rule

(a) Basis. The product's rule counts documents: query translation fires for a question language whose share of the tenant's current, ready documents is at most 20%, and targets at most two languages above 20%. Shares of R: zh 0.398, en 0.322, it 0.280 (211 documents). `translate fires for (R): none`; the product's own gate, called on the 357 DEV questions, gives `R8 fired: 0 of 357` and `translated variants planned: 0 of 357`. Counted by chunks, Chinese is 909 of 42,167 vectored chunks, so a rule counted in chunks or tokens would fire for Chinese questions into English and Italian.

(b) Measured value (Recall@10 paired difference against the reference, 95% bootstrap interval; 280 answerable DEV items; 597 of 714 translations kept).

| Arm | Index | all | cross | q:zh | q:en | q:it | en->it | it->en |
|---|---|---|---|---|---|---|---|---|
| `qt-dense` (every question translated) | A, `text-embedding-3-small` | +0.057 [+0.011, +0.104] shown better | +0.158 [+0.095, +0.228] shown better | +0.000 no difference | +0.064 no difference | +0.089 no difference | shown better | shown better |
| `qt-dense-zh` (only Chinese questions: what a chunk-counted rule would fire for) | A | +0.000 [-0.018, +0.018] no difference | +0.000 [-0.032, +0.032] no difference | +0.000 [-0.071, +0.071] no difference | no difference | no difference | no difference | no difference |
| `qt-dense-oracle` (upper bound, report only) | A | +0.089 [+0.057, +0.125] | +0.158 [+0.101, +0.222] | +0.043 [-0.014, +0.100] | | | | |
| `qt-dense@voyage-4-large` | B, `voyage-4-large` | no difference | no difference | no difference | no difference | no difference | no difference | no difference |
| `qt-dense-zh@voyage-4-large` | B | +0.000 no difference | +0.000 no difference | +0.000 no difference | | | | |
| `qt-dense-oracle@voyage-4-large` (upper bound, report only) | B | +0.007 [-0.007, +0.021] | +0.013 [-0.013, +0.038] | +0.014 [+0.000, +0.043] | | | | |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

`qt-dense` is also shown worse on `same` and `en->en` (it adds other-language lists to questions already in the evidence language). The five Chinese-evidence cells and `zh->en`, `zh->it` hold fewer than 30 items and carry no reading. Cross-lingual misses of the baseline recovered into the top 10 (of 47): `qt-dense` 14, `qt-dense-zh` 2, `qt-dense-oracle` 11; on index B `voyage-4-large` alone 44, `qt-dense@voyage-4-large` 42, `qt-dense-zh@voyage-4-large` 44.

Reading for the milestone: with the baseline embedder, translating every question helps cross-language pairs; translating only Chinese questions, which is what a chunk- or token-counted rule would do on this corpus, moves nothing measurable. With `voyage-4-large`, query translation adds nothing on Recall@10.

(c) Refusal side (shipped floor 0.65 on the top-1 cosine, index A; rates; reported only, no threshold proposed). False-refusal rate on answerable items, baseline then with translations: all 0.364 to 0.150, cross 0.538 to 0.177, q:zh 0.586 to 0.229 (Chinese questions only translated: all 0.364 to 0.275, q:zh 0.586 to 0.229). False-answer rate on no-answer items (24, 27, 26 items, under the minimum cell size): q:zh 0.083 to 0.333, q:en 0.222 to 0.259, q:it 0.269 to 0.346. Translation lowers false refusals and raises false answers at the same floor.

## 6. Translation pairs that expand a query

Upper bound of what full lexical translation adds: `qt-bm25` (BM25 lists of the question and of its kept machine translations, RRF) against `bm25-base`, Recall@10: all +0.225 [+0.161, +0.289], cross +0.487 [+0.411, +0.563], q:zh +0.229 [+0.129, +0.329]; shown better on every pooled set but `same` (shown worse) and on `en->it` and `it->en`. It recovers 22 of the 47 cross-lingual misses (`bm25-base` 2). A dictionary of translation pairs expands only the terms it holds, so it sits below this bound.

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

The route the product records today: a cross-language pair entered as kind `alias` or `synonym` with language `any` expands a query; a row of kind `translation` is stored and does not.

## For the milestone

With every language share above the threshold, query translation, the translated refusal floor and lexical translation cannot act on a balanced multilingual tenant at all.
