---
phase: 11-finance-domain-site
plan: 17
status: done
requirements: [SITE-09, DOM-07, DOM-14]
---

# Plan 11-17 summary: cross-lingual readings

Closed with `cross-lingual readings recorded`. Record: `eval/reports/phase-11-live/xling.md`; prices `prices-11-17.md`; operations `operations-11-17.md` (48 rows); addendum `handoffs/11-17-capability-gaps-addendum.md` (its hash is in the record; the note of plan 11-07 is unchanged). Branch `exec/11-17` from `exec/11-25` at fe7d3464. Counts and readings only; no text of a question, translation, chunk or prompt is in git.

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2).

## What the site rule can move: nothing (G9-1 to G9-3)

- Shares of R (registered query `language-shares`): zh 0.398, en 0.322, it 0.280. `translate fires for (R): none`.
- The product's rewrite gate on the 357 DEV questions: `R8 fired: 0 of 357`, `translated variants planned: 0 of 357`. The other transforms: decompose planned on 89; condense, dates and expand on none (`not exercised`).
- `query translation (site)`, `translated floor (site)`, `lexical translation`: `cannot act (...)`. `G9-2: PASS`.

## The in-memory estimate (step OS-17-1, automatic)

- Estimate $1.94 committed before the step. Actual $1.60 of the $3.00 cap (`spend` and `auto-step` recompute it from 1,682 usage lines).
- Translations: 714 asked and 597 kept. 77 were dropped by the language check (61 of them Chinese targets) and 40 for a missing digit run. None were refused or cut.
- Arm-0 parity: 351 of 357 against the floor of 350.
- Index A (`text-embedding-3-small`):
  - `qt-dense` is shown better on `all` (+0.057) and `cross` (+0.158), and on `en->it` and `it->en`.
  - `qt-dense` is shown worse on `same` and `en->en`.
  - `qt-dense-zh` shows no difference on any set.
- Index B (`voyage-4-large`): query translation shows no difference on Recall@10.
- `qt-bm25` against `bm25-base`: cross +0.487.
- Cross-lingual misses recovered, of 47: `qt-dense` 14, `qt-bm25` 22, `qt-rrf-bm25+dense` 26, `voyage-4-large` alone 44.
- Floor 0.65, reported only:
  - The false-refusal rate falls from 0.364 to 0.150 with every question translated.
  - The false-answer rate rises, for example q:zh 0.083 to 0.333 (24 items).
  - No threshold was proposed.

## Gates

- Task verifies 1, 2 and 3 all exit 0.
- Earlier on this branch: `npm ci` ok; `next typegen` and `tsc` gave 0 errors; `typecheck:new`, `check-rag-boundary`, `check-config` and the helper suite all ok.
- No product path or package file changed since then. No private file is tracked.

## Deviations

1. The record has the owner's cap line, typed in this session at 21:30Z. It is not the A-21 line: the session's permission check refused the A-21 line written by the session itself.
2. Inputs came from one archive the owner packed (`handoff/1117-inputs.tar.part00`), read once with a signed URL. Every per-file hash matched its earlier record.
3. Finance was read only, per the owner, so nothing was uploaded to `exp/11-17/`. That covers the Voyage vectors and the result files. The orchestrator accepted this; the owner may overturn it.
4. One empty query was sent by mistake: HTTP 400, nothing read. It is logged in the operations table.
5. `export_r.py` ran unchanged. Its calls were logged to a temporary file and then merged under the purpose `11-17 ... (export_r.py unchanged)`.
6. `K target` was given `--ref` (the finance reference) the first time, because `project-ref.txt` came only with the archive.
7. `gate_count.mts` runs with `NEXT_PHASE=phase-production-build`. That skips the env validation of `src/lib/env.ts` without any key; no network is called.
8. The gate commit is a2252a33, the last change to `11-GATES.md`.

## Scratch packages

A scratch venv (Python 3.13, `uv --exclude-newer 2026-11-20`) with the pins of plan 11-07: numpy 2.5.5, tiktoken 0.14.0, snowballstemmer 3.1.1, transformers 5.23.0, tokenizers 0.23.3, huggingface-hub 2.4.0. It also has anthropic 2.12.0, the pin of `eval/uv.lock`. `exp2.py index` downloaded the Voyage and other tokenizers from the Hugging Face Hub (row E-07, downloads only). No package file of the repository changed.

## Scripts (ops/orchestrator-briefs)

`eval-finance/gate_count.mts` and `eval-finance/xling.py` (subcommands `count`, `run`, `floor`).
