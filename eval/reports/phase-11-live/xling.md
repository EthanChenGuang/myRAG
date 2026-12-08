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
