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
