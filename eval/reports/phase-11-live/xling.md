# Phase 11 (Finance): cross-lingual readings (plan 11-17)

Record of plan 11-17 (rules G9-1 to G9-6, V-1 to V-16). Counts, hashes, metric tables, spend and readings only: no chunk, question, translation or prompt text. The export, the vectors, the items, the translations and the per-item files stay under `eval/golden/private/finance/` (git-ignored) and in the private bucket. Branch `exec/11-17`, started from `exec/11-25` at fe7d3464 (it carries plans 11-07, 11-10, 11-24 and 11-25).

gate commit: a2252a33cbf314c5fdaa9a88a89560df6cfe8582
registered before run

## Decisions (rule V-12)

decision 4 (xling-estimate): approved [owner 2026-12-08T21:30Z, typed in the session of plan 11-17, words "sì 11-17: tetto $3, finance sola lettura, push su ops"]

## Egress (rule V-11)

egress E-01: allowed
egress E-02: allowed
egress E-04: allowed
egress E-06: allowed

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)

No person read golden v1; these readings select arms and are not the verdict.

## Inputs (lost container)

Restored from one archive the owner packed in the private bucket (`handoff/1117-inputs.tar.part00`, one part, read with the owner's signed URL; the archive holds the bucket objects at their own paths): `exp/11-07/results-11-07.tar.gz` sha256 equal to baseline-eval.md (79e153f5…); `finance-corpus/2026-12-05/carry/corpus-carry.tar.gz` and `SHA256SUMS` equal to corpus-upload.md; `manifest.csv` against `manifest sha256` of corpus.md: `ok sha`; the DEV half file against `dev file sha256` and `dev items` of golden.md: `ok items` (357); `organisations.json` in the form {R, L, E} (Amendment 6). The TEST half and the whole file were not fetched.

## Shares of R (rule G9-1)

Registered query `language-shares`, one read request, saved request and unedited response under `PRIV/xling/`.

share zh (R): 0.398
share en (R): 0.322
share it (R): 0.280
translate fires for (R): none
translate targets zh (R): none
translate targets en (R): none
translate targets it (R): none
translate share constant: 0.2, at most 2 targets (65f2f765c2e5e7e5d74059faacea878bfecc2bcb)

## Gate counts (rule G9-3)

The product's own `needsRewrite` and `translationTargets`, imported read-only from this checkout and called on every DEV item with `hasHistory: false`, the shares above and no language (script `eval-finance/gate_count.mts`; no network).

gate count items: 357 of 357
rule R0_TOO_SHORT fired: 0 of 357
rule R1_PRONOUN fired: 0 of 357
rule R2_RELATIVE_TIME fired: 0 of 357
rule R3_COMPARISON fired: 87 of 357
rule R4_EXACT_CODE fired: 13 of 357
rule R5_ELLIPTICAL fired: 0 of 357
rule R6_COMPOUND fired: 12 of 357
rule R7_PROTECTED_LITERAL fired: 101 of 357
rule R8_LANGUAGE_MISMATCH fired: 0 of 357
rule R9_KEYWORDS fired: 0 of 357
rule R10_VAGUE fired: 0 of 357
rule R11_LONG_COMPLETE fired: 257 of 357
rule R12_SMALL_TALK fired: 0 of 357
R8 fired: 0 of 357
transform condense_history planned: 0 of 357
transform normalize_dates planned: 0 of 357
transform decompose planned: 89 of 357
transform expand planned: 0 of 357
transform translate planned: 0 of 357
translated variants planned: 0 of 357
not exercised (0 items): condense_history
not exercised (0 items): normalize_dates
not exercised (0 items): expand
not exercised (0 items): translate

query layer, other transforms: not an arm of this wave (not translation; counts per gate rule recorded; planned with the finance candidate)

## What the site rule can move (rule G9-2), written before any run

query translation (site): cannot act (no question language at or below 20% of documents)
translated floor (site): cannot act (no translated variant)
lexical translation: cannot act (translator none)

The share rule counts documents, not chunks or tokens: every language of R holds more than 20% of its 211 current, ready documents, so no question language fires and the gate plans no translated variant (`R8 fired: 0 of 357`). Counted by chunks, Chinese is 909 of 42,167 vectored chunks (baseline-eval.md), so a rule counted in chunks or tokens would fire for Chinese questions. Organisation L takes the same corpus; plan 11-18 reads its shares again. No share was changed.

G9-2: PASS

## Export of R (as plan 11-07 task 1 steps 6 and 7)

Registered queries `org-counts` and `tenant-documents`, saved as request and response under `PRIV/xling/`; the org counts equal plan 11-07's. Then `eval-finance/export_r.py` unchanged (43 pages, select statements only, `read_only`): `chunks.jsonl`, `vectors.npy`, `document-map.jsonl` (212 documents, 0 outside the manifest). 827 chunks carry no stored vector.

chunks exported: 42994

The registered DEV index rebuilt with `exp2.py index` unchanged: 29,880 chunks (`dev-index.jsonl`), byte for byte the file plan 11-07 saved.

## Baseline refusal reading (rule G9-5, first part)

From the saved arm-0 top 100 of plan 11-07 (`top-arm0-11-07.jsonl`), no call. The shipped similarity floor 0.65 applied to the top-1 cosine of `text-embedding-3-small`. The no-answer rows per question language hold 24, 27 and 26 items, under the minimum cell size; they are shown as the plan registers them and select nothing.

| Set (answerable) | Items | False-refusal rate at 0.65 (arm-0 top-1 cosine not above 0.65) |
|---|---|---|
| all | 280 | 0.364 |
| same | 122 | 0.139 |
| cross | 158 | 0.538 |
| q:zh | 70 | 0.586 |
| q:en | 109 | 0.257 |
| q:it | 101 | 0.327 |
| zh->zh | 15 | not read (cell below 30) |
| en->en | 58 | 0.172 |
| it->it | 49 | 0.143 |
| zh->en | 29 | not read (cell below 30) |
| zh->it | 26 | not read (cell below 30) |
| en->zh | 18 | not read (cell below 30) |
| en->it | 33 | 0.152 |
| it->zh | 17 | not read (cell below 30) |
| it->en | 35 | 0.286 |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

| Question language (no-answer) | Items | False-answer rate at 0.65 (arm-0 top-1 cosine above 0.65) |
|---|---|---|
| q:zh | 24 | 0.083 |
| q:en | 27 | 0.222 |
| q:it | 26 | 0.269 |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

G9-5: reported only; no threshold proposed (D-32)

## The estimate of step OS-17-1 (rule G9-4): arms, fixed before the step

translation prompt sha256: c79cf012128029ba9f6431cc9ad36980b3b899539cac662cef602b35d2bf0eda

Translator: `claude-haiku-5-5` on the direct Anthropic API (row E-06), plain requests, `max_tokens` 1,024, no `temperature`, no `thinking` field. A translation is kept only when it is in the target language (the language check of `exp1.py`) and holds every digit run of the question. Fusion: RRF with k 60 over the top 100 of each list.

Index A, every chunk of R with a stored vector:
- `text-embedding-3-small` (arm 0): reference of the dense arms
- `bm25-base`: reference of `qt-bm25`
- `rrf-bm25+text-embedding-3-small`: reference of `qt-rrf-bm25+dense`
- `qt-dense`: the dense lists of the question and of its kept translations
- `qt-dense-zh`: as `qt-dense` for Chinese questions, arm 0 for the others
- `qt-dense-oracle`: the question and its translation into the evidence language; report only (it uses the gold label; an upper bound)
- `qt-bm25`: the BM25 lists of the question and of its kept translations
- `qt-rrf-bm25+dense`: RRF of `qt-bm25` and `qt-dense`

Index B, the registered DEV index embedded again with `voyage-4-large`:
- `voyage-4-large`: reference of the dense arms
- `rrf-bm25+voyage-4-large`: reference of `qt-rrf-bm25+dense@voyage-4-large`
- `qt-dense@voyage-4-large`
- `qt-dense-zh@voyage-4-large`
- `qt-dense-oracle@voyage-4-large`: report only
- `qt-rrf-bm25+dense@voyage-4-large`

No rerank arm (no saved per-item reference of plan 11-07). Deviation, accepted by the orchestrator (owner may overturn): the finance bucket is read only for this plan, so the voyage vectors and the small result files are not uploaded to `exp/11-17/`; they stay in the private directory.

inputs recorded

## Step OS-17-1

anthropic route (OS-17-1): direct API, claude-haiku-5-5
step OS-17-1 started by the session: 2026-12-08T22:28

Preflight `ok preflight` at 2026-12-08T22:28 (saved privately). Hosts checked first: `api.anthropic.com` ok, `openrouter.ai` ok, `api.voyageai.com` ok.

translations asked: 714
translations kept: 597
translations dropped (language check): 77
translations dropped (digit run missing): 40

By target language: en digits 19, en language 4, it digits 18, it language 12, zh digits 3, zh language 61. No request was refused or cut. Most drops are Chinese targets that the registered check of `exp1.py` rejects when a question keeps more Latin letters (names, codes) than Han characters; an item without a kept translation keeps the lists it has.

arm-0 gold ranks equal to plan 11-07: 351

(The parity floor is 350. Six items have a gold rank that differs from plan 11-07's after their question was embedded again on the same route; the cause was not investigated.)

estimate spend: $1.60
actual OS-17-1: $1.60

Recomputed by `spend --cap-id xling-estimate` and `auto-step` from 1682 usage lines (`response`) at the committed prices; cap $3.00. Most of it is the DEV index on `voyage-4-large` (about $1.53).

## Readings G9-4 (estimate: in memory, not the product path)

not read (cell below 30): en->zh
not read (cell below 30): it->zh
not read (cell below 30): zh->en
not read (cell below 30): zh->it
not read (cell below 30): zh->zh
G9-4 text-embedding-3-small: reference
G9-4 qt-dense all: shown better
G9-4 qt-dense same: shown worse
G9-4 qt-dense cross: shown better
G9-4 qt-dense q:zh: no difference shown
G9-4 qt-dense q:en: no difference shown
G9-4 qt-dense q:it: no difference shown
G9-4 qt-dense zh->zh: not read (cell below 30)
G9-4 qt-dense en->en: shown worse
G9-4 qt-dense it->it: no difference shown
G9-4 qt-dense zh->en: not read (cell below 30)
G9-4 qt-dense zh->it: not read (cell below 30)
G9-4 qt-dense en->zh: not read (cell below 30)
G9-4 qt-dense en->it: shown better
G9-4 qt-dense it->zh: not read (cell below 30)
G9-4 qt-dense it->en: shown better
G9-4 qt-dense-zh all: no difference shown
G9-4 qt-dense-zh same: no difference shown
G9-4 qt-dense-zh cross: no difference shown
G9-4 qt-dense-zh q:zh: no difference shown
G9-4 qt-dense-zh q:en: no difference shown
G9-4 qt-dense-zh q:it: no difference shown
G9-4 qt-dense-zh zh->zh: not read (cell below 30)
G9-4 qt-dense-zh en->en: no difference shown
G9-4 qt-dense-zh it->it: no difference shown
G9-4 qt-dense-zh zh->en: not read (cell below 30)
G9-4 qt-dense-zh zh->it: not read (cell below 30)
G9-4 qt-dense-zh en->zh: not read (cell below 30)
G9-4 qt-dense-zh en->it: no difference shown
G9-4 qt-dense-zh it->zh: not read (cell below 30)
G9-4 qt-dense-zh it->en: no difference shown
G9-4 qt-dense-oracle all: shown better
G9-4 qt-dense-oracle same: no difference shown
G9-4 qt-dense-oracle cross: shown better
G9-4 qt-dense-oracle q:zh: no difference shown
G9-4 qt-dense-oracle q:en: shown better
G9-4 qt-dense-oracle q:it: shown better
G9-4 qt-dense-oracle zh->zh: not read (cell below 30)
G9-4 qt-dense-oracle en->en: no difference shown
G9-4 qt-dense-oracle it->it: no difference shown
G9-4 qt-dense-oracle zh->en: not read (cell below 30)
G9-4 qt-dense-oracle zh->it: not read (cell below 30)
G9-4 qt-dense-oracle en->zh: not read (cell below 30)
G9-4 qt-dense-oracle en->it: shown better
G9-4 qt-dense-oracle it->zh: not read (cell below 30)
G9-4 qt-dense-oracle it->en: shown better
G9-4 qt-dense-oracle: upper bound, report only
G9-4 bm25-base: reference
G9-4 qt-bm25 all: shown better
G9-4 qt-bm25 same: shown worse
G9-4 qt-bm25 cross: shown better
G9-4 qt-bm25 q:zh: shown better
G9-4 qt-bm25 q:en: shown better
G9-4 qt-bm25 q:it: shown better
G9-4 qt-bm25 zh->zh: not read (cell below 30)
G9-4 qt-bm25 en->en: no difference shown
G9-4 qt-bm25 it->it: shown worse
G9-4 qt-bm25 zh->en: not read (cell below 30)
G9-4 qt-bm25 zh->it: not read (cell below 30)
G9-4 qt-bm25 en->zh: not read (cell below 30)
G9-4 qt-bm25 en->it: shown better
G9-4 qt-bm25 it->zh: not read (cell below 30)
G9-4 qt-bm25 it->en: shown better
G9-4 rrf-bm25+text-embedding-3-small: reference
G9-4 qt-rrf-bm25+dense all: shown better
G9-4 qt-rrf-bm25+dense same: shown worse
G9-4 qt-rrf-bm25+dense cross: shown better
G9-4 qt-rrf-bm25+dense q:zh: no difference shown
G9-4 qt-rrf-bm25+dense q:en: shown better
G9-4 qt-rrf-bm25+dense q:it: shown better
G9-4 qt-rrf-bm25+dense zh->zh: not read (cell below 30)
G9-4 qt-rrf-bm25+dense en->en: shown worse
G9-4 qt-rrf-bm25+dense it->it: no difference shown
G9-4 qt-rrf-bm25+dense zh->en: not read (cell below 30)
G9-4 qt-rrf-bm25+dense zh->it: not read (cell below 30)
G9-4 qt-rrf-bm25+dense en->zh: not read (cell below 30)
G9-4 qt-rrf-bm25+dense en->it: shown better
G9-4 qt-rrf-bm25+dense it->zh: not read (cell below 30)
G9-4 qt-rrf-bm25+dense it->en: shown better
G9-4 voyage-4-large: reference
G9-4 qt-dense@voyage-4-large all: no difference shown
G9-4 qt-dense@voyage-4-large same: no difference shown
G9-4 qt-dense@voyage-4-large cross: no difference shown
G9-4 qt-dense@voyage-4-large q:zh: no difference shown
G9-4 qt-dense@voyage-4-large q:en: no difference shown
G9-4 qt-dense@voyage-4-large q:it: no difference shown
G9-4 qt-dense@voyage-4-large zh->zh: not read (cell below 30)
G9-4 qt-dense@voyage-4-large en->en: no difference shown
G9-4 qt-dense@voyage-4-large it->it: no difference shown
G9-4 qt-dense@voyage-4-large zh->en: not read (cell below 30)
G9-4 qt-dense@voyage-4-large zh->it: not read (cell below 30)
G9-4 qt-dense@voyage-4-large en->zh: not read (cell below 30)
G9-4 qt-dense@voyage-4-large en->it: no difference shown
G9-4 qt-dense@voyage-4-large it->zh: not read (cell below 30)
G9-4 qt-dense@voyage-4-large it->en: no difference shown
G9-4 qt-dense-zh@voyage-4-large all: no difference shown
G9-4 qt-dense-zh@voyage-4-large same: no difference shown
G9-4 qt-dense-zh@voyage-4-large cross: no difference shown
G9-4 qt-dense-zh@voyage-4-large q:zh: no difference shown
G9-4 qt-dense-zh@voyage-4-large q:en: no difference shown
G9-4 qt-dense-zh@voyage-4-large q:it: no difference shown
G9-4 qt-dense-zh@voyage-4-large zh->zh: not read (cell below 30)
G9-4 qt-dense-zh@voyage-4-large en->en: no difference shown
G9-4 qt-dense-zh@voyage-4-large it->it: no difference shown
G9-4 qt-dense-zh@voyage-4-large zh->en: not read (cell below 30)
G9-4 qt-dense-zh@voyage-4-large zh->it: not read (cell below 30)
G9-4 qt-dense-zh@voyage-4-large en->zh: not read (cell below 30)
G9-4 qt-dense-zh@voyage-4-large en->it: no difference shown
G9-4 qt-dense-zh@voyage-4-large it->zh: not read (cell below 30)
G9-4 qt-dense-zh@voyage-4-large it->en: no difference shown
G9-4 qt-dense-oracle@voyage-4-large all: no difference shown
G9-4 qt-dense-oracle@voyage-4-large same: no difference shown
G9-4 qt-dense-oracle@voyage-4-large cross: no difference shown
G9-4 qt-dense-oracle@voyage-4-large q:zh: no difference shown
G9-4 qt-dense-oracle@voyage-4-large q:en: no difference shown
G9-4 qt-dense-oracle@voyage-4-large q:it: no difference shown
G9-4 qt-dense-oracle@voyage-4-large zh->zh: not read (cell below 30)
G9-4 qt-dense-oracle@voyage-4-large en->en: no difference shown
G9-4 qt-dense-oracle@voyage-4-large it->it: no difference shown
G9-4 qt-dense-oracle@voyage-4-large zh->en: not read (cell below 30)
G9-4 qt-dense-oracle@voyage-4-large zh->it: not read (cell below 30)
G9-4 qt-dense-oracle@voyage-4-large en->zh: not read (cell below 30)
G9-4 qt-dense-oracle@voyage-4-large en->it: no difference shown
G9-4 qt-dense-oracle@voyage-4-large it->zh: not read (cell below 30)
G9-4 qt-dense-oracle@voyage-4-large it->en: no difference shown
G9-4 qt-dense-oracle@voyage-4-large: upper bound, report only
G9-4 rrf-bm25+voyage-4-large: reference
G9-4 qt-rrf-bm25+dense@voyage-4-large all: shown better
G9-4 qt-rrf-bm25+dense@voyage-4-large same: shown worse
G9-4 qt-rrf-bm25+dense@voyage-4-large cross: shown better
G9-4 qt-rrf-bm25+dense@voyage-4-large q:zh: no difference shown
G9-4 qt-rrf-bm25+dense@voyage-4-large q:en: shown better
G9-4 qt-rrf-bm25+dense@voyage-4-large q:it: shown better
G9-4 qt-rrf-bm25+dense@voyage-4-large zh->zh: not read (cell below 30)
G9-4 qt-rrf-bm25+dense@voyage-4-large en->en: no difference shown
G9-4 qt-rrf-bm25+dense@voyage-4-large it->it: no difference shown
G9-4 qt-rrf-bm25+dense@voyage-4-large zh->en: not read (cell below 30)
G9-4 qt-rrf-bm25+dense@voyage-4-large zh->it: not read (cell below 30)
G9-4 qt-rrf-bm25+dense@voyage-4-large en->zh: not read (cell below 30)
G9-4 qt-rrf-bm25+dense@voyage-4-large en->it: shown better
G9-4 qt-rrf-bm25+dense@voyage-4-large it->zh: not read (cell below 30)
G9-4 qt-rrf-bm25+dense@voyage-4-large it->en: shown better

cross-lingual misses of the baseline: 47
cross-lingual misses recovered bm25-base: 2 of 47
cross-lingual misses recovered qt-bm25: 22 of 47
cross-lingual misses recovered qt-dense: 14 of 47
cross-lingual misses recovered qt-dense-oracle: 11 of 47
cross-lingual misses recovered qt-dense-oracle@voyage-4-large: 43 of 47
cross-lingual misses recovered qt-dense-zh: 2 of 47
cross-lingual misses recovered qt-dense-zh@voyage-4-large: 44 of 47
cross-lingual misses recovered qt-dense@voyage-4-large: 42 of 47
cross-lingual misses recovered qt-rrf-bm25+dense: 26 of 47
cross-lingual misses recovered qt-rrf-bm25+dense@voyage-4-large: 38 of 47
cross-lingual misses recovered rrf-bm25+text-embedding-3-small: 6 of 47
cross-lingual misses recovered rrf-bm25+voyage-4-large: 26 of 47
cross-lingual misses recovered text-embedding-3-small: 0 of 47
cross-lingual misses recovered voyage-4-large: 44 of 47

Index B is the registered DEV index (29,880 chunks, every chunk of a DEV group plus a seeded sample), so its Recall values are higher than on index A and are compared only with their own reference.

### qt-dense against text-embedding-3-small (index A, dense)

| Set | n | Recall@10 diff [95%] | MRR diff [95%] | nDCG@10 diff [95%] |
|---|---|---|---|---|
| all | 280 | +0.057 [+0.011, +0.104] | +0.015 [-0.021, +0.050] | +0.024 [-0.009, +0.058] |
| same | 122 | -0.074 [-0.131, -0.016] | -0.112 [-0.164, -0.062] | -0.107 [-0.152, -0.063] |
| cross | 158 | +0.158 [+0.095, +0.228] | +0.113 [+0.071, +0.159] | +0.126 [+0.084, +0.169] |
| q:zh | 70 | +0.000 [-0.071, +0.071] | +0.002 [-0.040, +0.046] | +0.003 [-0.039, +0.044] |
| q:en | 109 | +0.064 [-0.018, +0.138] | +0.022 [-0.033, +0.080] | +0.030 [-0.023, +0.084] |
| q:it | 101 | +0.089 [+0.000, +0.178] | +0.017 [-0.057, +0.090] | +0.033 [-0.035, +0.103] |
| zh->zh | 15 | not read (cell below 30) | | |
| en->en | 58 | -0.086 [-0.172, -0.017] | -0.083 [-0.138, -0.030] | -0.090 [-0.138, -0.045] |
| it->it | 49 | -0.082 [-0.204, +0.020] | -0.172 [-0.272, -0.066] | -0.153 [-0.241, -0.059] |
| zh->en | 29 | not read (cell below 30) | | |
| zh->it | 26 | not read (cell below 30) | | |
| en->zh | 18 | not read (cell below 30) | | |
| en->it | 33 | +0.333 [+0.152, +0.515] | +0.197 [+0.098, +0.310] | +0.232 [+0.127, +0.343] |
| it->zh | 17 | not read (cell below 30) | | |
| it->en | 35 | +0.229 [+0.086, +0.371] | +0.165 [+0.089, +0.253] | +0.180 [+0.102, +0.266] |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

### qt-dense-zh against text-embedding-3-small (index A, dense)

| Set | n | Recall@10 diff [95%] | MRR diff [95%] | nDCG@10 diff [95%] |
|---|---|---|---|---|
| all | 280 | +0.000 [-0.018, +0.018] | +0.001 [-0.010, +0.011] | +0.001 [-0.010, +0.011] |
| same | 122 | +0.000 [+0.000, +0.000] | -0.004 [-0.020, +0.010] | -0.003 [-0.015, +0.008] |
| cross | 158 | +0.000 [-0.032, +0.032] | +0.004 [-0.011, +0.020] | +0.003 [-0.012, +0.020] |
| q:zh | 70 | +0.000 [-0.071, +0.071] | +0.002 [-0.040, +0.046] | +0.003 [-0.039, +0.044] |
| q:en | 109 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |
| q:it | 101 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |
| zh->zh | 15 | not read (cell below 30) | | |
| en->en | 58 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |
| it->it | 49 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |
| zh->en | 29 | not read (cell below 30) | | |
| zh->it | 26 | not read (cell below 30) | | |
| en->zh | 18 | not read (cell below 30) | | |
| en->it | 33 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |
| it->zh | 17 | not read (cell below 30) | | |
| it->en | 35 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

### qt-dense-oracle against text-embedding-3-small (index A, dense) — upper bound, report only

| Set | n | Recall@10 diff [95%] | MRR diff [95%] | nDCG@10 diff [95%] |
|---|---|---|---|---|
| all | 280 | +0.089 [+0.057, +0.125] | +0.074 [+0.050, +0.100] | +0.079 [+0.056, +0.104] |
| same | 122 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |
| cross | 158 | +0.158 [+0.101, +0.222] | +0.131 [+0.092, +0.174] | +0.141 [+0.101, +0.182] |
| q:zh | 70 | +0.043 [-0.014, +0.100] | +0.039 [-0.001, +0.085] | +0.043 [+0.003, +0.087] |
| q:en | 109 | +0.101 [+0.046, +0.156] | +0.082 [+0.043, +0.127] | +0.088 [+0.050, +0.131] |
| q:it | 101 | +0.109 [+0.050, +0.168] | +0.090 [+0.052, +0.133] | +0.095 [+0.057, +0.138] |
| zh->zh | 15 | not read (cell below 30) | | |
| en->en | 58 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |
| it->it | 49 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |
| zh->en | 29 | not read (cell below 30) | | |
| zh->it | 26 | not read (cell below 30) | | |
| en->zh | 18 | not read (cell below 30) | | |
| en->it | 33 | +0.303 [+0.152, +0.455] | +0.194 [+0.084, +0.311] | +0.221 [+0.113, +0.335] |
| it->zh | 17 | not read (cell below 30) | | |
| it->en | 35 | +0.257 [+0.114, +0.400] | +0.166 [+0.092, +0.255] | +0.186 [+0.110, +0.271] |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

### qt-bm25 against bm25-base (index A, lexical)

| Set | n | Recall@10 diff [95%] | MRR diff [95%] | nDCG@10 diff [95%] |
|---|---|---|---|---|
| all | 280 | +0.225 [+0.161, +0.289] | +0.085 [+0.035, +0.135] | +0.115 [+0.064, +0.165] |
| same | 122 | -0.115 [-0.189, -0.049] | -0.202 [-0.258, -0.143] | -0.181 [-0.232, -0.127] |
| cross | 158 | +0.487 [+0.411, +0.563] | +0.307 [+0.252, +0.365] | +0.343 [+0.284, +0.403] |
| q:zh | 70 | +0.229 [+0.129, +0.329] | +0.105 [+0.014, +0.201] | +0.129 [+0.038, +0.225] |
| q:en | 109 | +0.220 [+0.110, +0.330] | +0.116 [+0.034, +0.198] | +0.138 [+0.056, +0.221] |
| q:it | 101 | +0.228 [+0.109, +0.337] | +0.039 [-0.044, +0.124] | +0.080 [-0.005, +0.166] |
| zh->zh | 15 | not read (cell below 30) | | |
| en->en | 58 | -0.103 [-0.207, +0.000] | -0.125 [-0.209, -0.039] | -0.116 [-0.192, -0.037] |
| it->it | 49 | -0.143 [-0.265, -0.020] | -0.259 [-0.346, -0.174] | -0.234 [-0.310, -0.155] |
| zh->en | 29 | not read (cell below 30) | | |
| zh->it | 26 | not read (cell below 30) | | |
| en->zh | 18 | not read (cell below 30) | | |
| en->it | 33 | +0.424 [+0.273, +0.606] | +0.286 [+0.173, +0.412] | +0.305 [+0.186, +0.434] |
| it->zh | 17 | not read (cell below 30) | | |
| it->en | 35 | +0.543 [+0.371, +0.714] | +0.290 [+0.199, +0.391] | +0.346 [+0.239, +0.456] |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

### qt-rrf-bm25+dense against rrf-bm25+text-embedding-3-small (index A, fusion)

| Set | n | Recall@10 diff [95%] | MRR diff [95%] | nDCG@10 diff [95%] |
|---|---|---|---|---|
| all | 280 | +0.186 [+0.129, +0.243] | +0.147 [+0.103, +0.192] | +0.158 [+0.115, +0.202] |
| same | 122 | -0.074 [-0.131, -0.025] | -0.035 [-0.074, +0.005] | -0.049 [-0.082, -0.015] |
| cross | 158 | +0.386 [+0.304, +0.468] | +0.288 [+0.224, +0.353] | +0.318 [+0.256, +0.380] |
| q:zh | 70 | +0.086 [+0.000, +0.171] | +0.057 [-0.009, +0.126] | +0.068 [+0.003, +0.136] |
| q:en | 109 | +0.211 [+0.110, +0.312] | +0.202 [+0.131, +0.275] | +0.207 [+0.136, +0.281] |
| q:it | 101 | +0.228 [+0.129, +0.327] | +0.151 [+0.075, +0.228] | +0.168 [+0.094, +0.244] |
| zh->zh | 15 | not read (cell below 30) | | |
| en->en | 58 | -0.103 [-0.190, -0.034] | +0.008 [-0.053, +0.068] | -0.023 [-0.077, +0.029] |
| it->it | 49 | -0.061 [-0.143, +0.020] | -0.100 [-0.163, -0.038] | -0.097 [-0.148, -0.043] |
| zh->en | 29 | not read (cell below 30) | | |
| zh->it | 26 | not read (cell below 30) | | |
| en->zh | 18 | not read (cell below 30) | | |
| en->it | 33 | +0.606 [+0.424, +0.758] | +0.308 [+0.195, +0.430] | +0.380 [+0.264, +0.500] |
| it->zh | 17 | not read (cell below 30) | | |
| it->en | 35 | +0.486 [+0.286, +0.657] | +0.319 [+0.204, +0.441] | +0.360 [+0.241, +0.482] |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

### qt-dense@voyage-4-large against voyage-4-large (index B (voyage-4-large), dense)

| Set | n | Recall@10 diff [95%] | MRR diff [95%] | nDCG@10 diff [95%] |
|---|---|---|---|---|
| all | 280 | -0.004 [-0.025, +0.021] | -0.017 [-0.042, +0.008] | -0.015 [-0.036, +0.005] |
| same | 122 | -0.008 [-0.049, +0.033] | -0.104 [-0.143, -0.068] | -0.083 [-0.117, -0.051] |
| cross | 158 | +0.000 [-0.025, +0.025] | +0.051 [+0.024, +0.079] | +0.038 [+0.016, +0.060] |
| q:zh | 70 | +0.000 [+0.000, +0.000] | +0.029 [-0.002, +0.062] | +0.022 [-0.000, +0.047] |
| q:en | 109 | -0.009 [-0.046, +0.018] | -0.034 [-0.065, -0.003] | -0.030 [-0.056, -0.005] |
| q:it | 101 | +0.000 [-0.050, +0.050] | -0.031 [-0.083, +0.022] | -0.024 [-0.070, +0.021] |
| zh->zh | 15 | not read (cell below 30) | | |
| en->en | 58 | -0.017 [-0.052, +0.000] | -0.087 [-0.134, -0.043] | -0.074 [-0.111, -0.040] |
| it->it | 49 | +0.000 [-0.102, +0.102] | -0.169 [-0.239, -0.104] | -0.129 [-0.197, -0.066] |
| zh->en | 29 | not read (cell below 30) | | |
| zh->it | 26 | not read (cell below 30) | | |
| en->zh | 18 | not read (cell below 30) | | |
| en->it | 33 | +0.000 [-0.091, +0.091] | +0.042 [-0.012, +0.096] | +0.030 [-0.016, +0.076] |
| it->zh | 17 | not read (cell below 30) | | |
| it->en | 35 | +0.000 [-0.086, +0.086] | +0.134 [+0.059, +0.218] | +0.099 [+0.037, +0.167] |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

### qt-dense-zh@voyage-4-large against voyage-4-large (index B (voyage-4-large), dense)

| Set | n | Recall@10 diff [95%] | MRR diff [95%] | nDCG@10 diff [95%] |
|---|---|---|---|---|
| all | 280 | +0.000 [+0.000, +0.000] | +0.007 [-0.000, +0.016] | +0.006 [-0.000, +0.012] |
| same | 122 | +0.000 [+0.000, +0.000] | +0.005 [+0.000, +0.014] | +0.004 [+0.000, +0.010] |
| cross | 158 | +0.000 [+0.000, +0.000] | +0.009 [-0.003, +0.022] | +0.007 [-0.002, +0.017] |
| q:zh | 70 | +0.000 [+0.000, +0.000] | +0.029 [-0.002, +0.062] | +0.022 [-0.000, +0.047] |
| q:en | 109 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |
| q:it | 101 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |
| zh->zh | 15 | not read (cell below 30) | | |
| en->en | 58 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |
| it->it | 49 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |
| zh->en | 29 | not read (cell below 30) | | |
| zh->it | 26 | not read (cell below 30) | | |
| en->zh | 18 | not read (cell below 30) | | |
| en->it | 33 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |
| it->zh | 17 | not read (cell below 30) | | |
| it->en | 35 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

### qt-dense-oracle@voyage-4-large against voyage-4-large (index B (voyage-4-large), dense) — upper bound, report only

| Set | n | Recall@10 diff [95%] | MRR diff [95%] | nDCG@10 diff [95%] |
|---|---|---|---|---|
| all | 280 | +0.007 [-0.007, +0.021] | +0.033 [+0.016, +0.051] | +0.026 [+0.012, +0.040] |
| same | 122 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |
| cross | 158 | +0.013 [-0.013, +0.038] | +0.059 [+0.029, +0.091] | +0.046 [+0.023, +0.071] |
| q:zh | 70 | +0.014 [+0.000, +0.043] | +0.021 [-0.014, +0.057] | +0.018 [-0.011, +0.047] |
| q:en | 109 | +0.009 [+0.000, +0.028] | +0.033 [+0.010, +0.061] | +0.027 [+0.009, +0.048] |
| q:it | 101 | +0.000 [-0.030, +0.030] | +0.042 [+0.011, +0.076] | +0.031 [+0.007, +0.058] |
| zh->zh | 15 | not read (cell below 30) | | |
| en->en | 58 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |
| it->it | 49 | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] | +0.000 [+0.000, +0.000] |
| zh->en | 29 | not read (cell below 30) | | |
| zh->it | 26 | not read (cell below 30) | | |
| en->zh | 18 | not read (cell below 30) | | |
| en->it | 33 | +0.030 [+0.000, +0.091] | +0.089 [+0.026, +0.165] | +0.073 [+0.025, +0.131] |
| it->zh | 17 | not read (cell below 30) | | |
| it->en | 35 | +0.000 [-0.086, +0.086] | +0.120 [+0.047, +0.201] | +0.088 [+0.028, +0.154] |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

### qt-rrf-bm25+dense@voyage-4-large against rrf-bm25+voyage-4-large (index B (voyage-4-large), fusion)

| Set | n | Recall@10 diff [95%] | MRR diff [95%] | nDCG@10 diff [95%] |
|---|---|---|---|---|
| all | 280 | +0.146 [+0.096, +0.196] | +0.121 [+0.074, +0.168] | +0.133 [+0.089, +0.177] |
| same | 122 | -0.041 [-0.082, -0.008] | -0.083 [-0.136, -0.031] | -0.080 [-0.122, -0.040] |
| cross | 158 | +0.291 [+0.215, +0.367] | +0.278 [+0.217, +0.342] | +0.297 [+0.237, +0.358] |
| q:zh | 70 | +0.029 [-0.043, +0.114] | +0.000 [-0.060, +0.060] | +0.022 [-0.035, +0.080] |
| q:en | 109 | +0.193 [+0.110, +0.275] | +0.185 [+0.103, +0.266] | +0.189 [+0.113, +0.265] |
| q:it | 101 | +0.178 [+0.089, +0.267] | +0.135 [+0.053, +0.220] | +0.149 [+0.072, +0.228] |
| zh->zh | 15 | not read (cell below 30) | | |
| en->en | 58 | -0.034 [-0.086, +0.000] | -0.046 [-0.127, +0.034] | -0.053 [-0.114, +0.007] |
| it->it | 49 | -0.061 [-0.143, +0.000] | -0.126 [-0.211, -0.045] | -0.117 [-0.183, -0.052] |
| zh->en | 29 | not read (cell below 30) | | |
| zh->it | 26 | not read (cell below 30) | | |
| en->zh | 18 | not read (cell below 30) | | |
| en->it | 33 | +0.545 [+0.364, +0.727] | +0.364 [+0.232, +0.503] | +0.421 [+0.290, +0.555] |
| it->zh | 17 | not read (cell below 30) | | |
| it->en | 35 | +0.400 [+0.257, +0.571] | +0.331 [+0.201, +0.464] | +0.361 [+0.241, +0.481] |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

### Recall@10 by type (answerable items; types `cv`, `tv`, `xt` are shown and select nothing alone)

| Arm | cv (n 24) | fl (n 45) | tv (n 53) | xf (n 107) | xt (n 51) |
|---|---|---|---|---|---|
| text-embedding-3-small | not read (below 30) | 0.889 | 0.604 | 0.617 | 0.471 |
| bm25-base | not read (below 30) | 0.889 | 0.811 | 0.056 | 0.176 |
| rrf-bm25+text-embedding-3-small | not read (below 30) | 0.933 | 0.830 | 0.393 | 0.451 |
| qt-dense | not read (below 30) | 0.778 | 0.528 | 0.804 | 0.569 |
| qt-dense-zh | not read (below 30) | 0.889 | 0.604 | 0.617 | 0.471 |
| qt-dense-oracle | not read (below 30) | 0.889 | 0.604 | 0.794 | 0.588 |
| qt-bm25 | not read (below 30) | 0.778 | 0.698 | 0.617 | 0.510 |
| qt-rrf-bm25+dense | not read (below 30) | 0.911 | 0.717 | 0.860 | 0.667 |
| voyage-4-large | not read (below 30) | 0.978 | 0.962 | 0.916 | 0.941 |
| rrf-bm25+voyage-4-large | not read (below 30) | 0.978 | 0.943 | 0.551 | 0.745 |
| qt-dense@voyage-4-large | not read (below 30) | 0.933 | 1.000 | 0.925 | 0.922 |
| qt-dense-zh@voyage-4-large | not read (below 30) | 0.978 | 0.962 | 0.916 | 0.941 |
| qt-dense-oracle@voyage-4-large | not read (below 30) | 0.978 | 0.962 | 0.935 | 0.941 |
| qt-rrf-bm25+dense@voyage-4-large | not read (below 30) | 0.933 | 0.925 | 0.907 | 0.902 |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path
G3-5 rejection: high (cv, tv, xt)

### Recall@50 of the fused pools

| Pool | Recall@50 |
|---|---|
| rrf-bm25+text-embedding-3-small | 0.800 |
| qt-rrf-bm25+dense | 0.914 |
| rrf-bm25+voyage-4-large | 0.979 |
| qt-rrf-bm25+dense@voyage-4-large | 0.996 |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

## Floor estimate (rule G9-5, second part; report only)

Per item the larger of the top-1 cosine of the question and of its kept translations on index A; refused when not above 0.65. Beside the baseline of task 1, with the paired difference (bootstrap 10,000, seed 20261128). The no-answer rows hold 24, 27 and 26 items, under the minimum cell size; shown, select nothing.

### Floor estimate at 0.65: every question with its kept translations

| Set (answerable) | Items | False-refusal baseline | Estimate | Paired difference [95% interval] |
|---|---|---|---|---|
| all | 280 | 0.364 | 0.150 | -0.214 [-0.264, -0.168] |
| same | 122 | 0.139 | 0.115 | -0.025 [-0.057, +0.000] |
| cross | 158 | 0.538 | 0.177 | -0.361 [-0.437, -0.285] |
| q:zh | 70 | 0.586 | 0.229 | -0.357 [-0.471, -0.243] |
| q:en | 109 | 0.257 | 0.092 | -0.165 [-0.239, -0.101] |
| q:it | 101 | 0.327 | 0.158 | -0.168 [-0.248, -0.099] |
| zh->zh | 15 | not read (cell below 30) | | |
| en->en | 58 | 0.172 | 0.138 | -0.034 [-0.086, +0.000] |
| it->it | 49 | 0.143 | 0.122 | -0.020 [-0.061, +0.000] |
| zh->en | 29 | not read (cell below 30) | | |
| zh->it | 26 | not read (cell below 30) | | |
| en->zh | 18 | not read (cell below 30) | | |
| en->it | 33 | 0.152 | 0.061 | -0.091 [-0.212, +0.000] |
| it->zh | 17 | not read (cell below 30) | | |
| it->en | 35 | 0.286 | 0.143 | -0.143 [-0.257, -0.029] |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

| Question language (no-answer) | Items | False-answer baseline | Estimate | Difference |
|---|---|---|---|---|
| q:zh | 24 | 0.083 | 0.333 | +0.250 |
| q:en | 27 | 0.222 | 0.259 | +0.037 |
| q:it | 26 | 0.269 | 0.346 | +0.077 |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

### Floor estimate at 0.65: Chinese questions only translated

| Set (answerable) | Items | False-refusal baseline | Estimate | Paired difference [95% interval] |
|---|---|---|---|---|
| all | 280 | 0.364 | 0.275 | -0.089 [-0.125, -0.057] |
| same | 122 | 0.139 | 0.139 | +0.000 [+0.000, +0.000] |
| cross | 158 | 0.538 | 0.380 | -0.158 [-0.215, -0.101] |
| q:zh | 70 | 0.586 | 0.229 | -0.357 [-0.471, -0.243] |
| q:en | 109 | 0.257 | 0.257 | +0.000 [+0.000, +0.000] |
| q:it | 101 | 0.327 | 0.327 | +0.000 [+0.000, +0.000] |
| zh->zh | 15 | not read (cell below 30) | | |
| en->en | 58 | 0.172 | 0.172 | +0.000 [+0.000, +0.000] |
| it->it | 49 | 0.143 | 0.143 | +0.000 [+0.000, +0.000] |
| zh->en | 29 | not read (cell below 30) | | |
| zh->it | 26 | not read (cell below 30) | | |
| en->zh | 18 | not read (cell below 30) | | |
| en->it | 33 | 0.152 | 0.152 | +0.000 [+0.000, +0.000] |
| it->zh | 17 | not read (cell below 30) | | |
| it->en | 35 | 0.286 | 0.286 | +0.000 [+0.000, +0.000] |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

| Question language (no-answer) | Items | False-answer baseline | Estimate | Difference |
|---|---|---|---|---|
| q:zh | 24 | 0.083 | 0.333 | +0.250 |
| q:en | 27 | 0.222 | 0.222 | +0.000 |
| q:it | 26 | 0.269 | 0.269 | +0.000 |

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)
estimate: in memory, not the product path

## Limits

Not the product path: an in-memory estimate over a read-only export, with the product's own share rule unable to fire on this site. The translator is a model of the vendor that drafted the questions, which may flatter the result. No human review of golden v1. The five Chinese-evidence cells carry no reading. These readings select and are not the verdict.

estimate recorded

## Hand-off (rule G9-6)

hand-off addendum sha256: 0e6f4d6ec0ee111561d101be47e2a09374599568d456082a8c04754c8584ab95

The note of plan 11-07 is unchanged. The report for the owner was sent to the orchestrator before plan 11-18 asks decision 27.

cross-lingual readings recorded
