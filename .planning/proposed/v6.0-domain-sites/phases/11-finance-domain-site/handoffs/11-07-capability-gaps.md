# Plan 11-07 hand-off: capability needs for the milestone (rule G4-9, D-04, A-13)

The six needs that A-13 names, written as capabilities the product would need in any domain, not as finance patches. Each one gives what the finance baseline measured for it on the DEV half of golden v1, as counts and readings only, or `not measured in these waves`. Nothing was patched. Source: `eval/reports/phase-11-live/baseline-eval.md`. Golden v1 has no human review: one model drafted it and a model of the same vendor read it (gate amendment 2). These DEV readings explain misses and pick arms; they are not the scorecard verdict.

## 1. Currency units in quantity tokens

Capability: quantity tokens that carry the currency or unit of a figure, so that a figure is matched together with its unit and scale.

Measured: arm-0 misses at rank 10 on the numeric types were 59 of 105 (`tv` 21, `cv` 11, `xt` 27). Cause `table miss` covered 10 of them (`tv` 6, `cv` 4). `priority T: confirmed`, carried by type `cv` (4 of its 11 misses, above 30% with at least 10 misses); `table miss` alone is 9.5% of all misses. This counts the misses only. It does not show that units are the cause, because the baseline holds no arm that indexes quantities.

## 2. An Italian interface language

Capability: an Italian user interface and fixed texts next to the existing ones.

not measured in these waves (no interface run; the baseline is retrieval only, in memory)

## 3. English stemming

Capability: a stemmed English lexical variant that can be configured like the Italian one.

Measured: paired Recall@10 of `bm25-stemmed` against `bm25-base` on `en->en` (58 items): -0.017 [-0.069, +0.034], no difference shown. Pooled `q:en` (109 items): -0.028 [-0.064, +0.009]. Snowball stemming did not help this set.

## 4. Traditional Chinese folding

Capability: folding Traditional Chinese characters to Simplified ones at index and query time.

not measured in these waves (the corpus record reads `chinese script hant: 0` and `chinese script hans: 84`, so it holds no Traditional-script document)

## 5. A configurable query-translation share rule

Capability: a configurable threshold for the language share at which query translation fires (today a fixed 20%).

Measured: the corpus record reads `languages at or below 20% of documents: none`, so the shipped 20% rule could fire for no question language on this site. Cause `cross-lingual miss` per question language: zh 18, en 8, it 21 (47 in all). The cross-lingual misses therefore stand where today's rule cannot act.

## 6. Translation pairs that expand a query

Capability: dictionary translation pairs that expand a query into the other languages (today stored, never used for expansion).

Measured: cause `cross-lingual miss` 47 of 105 misses (45%); `priority X: confirmed`. `bm25-base` on `cross` (158 items): Recall@10 -0.475 [-0.557, -0.392] against arm 0, `G4-2 bm25-base cross: shown worse`. Lexical matching across languages without expansion finds almost nothing.
