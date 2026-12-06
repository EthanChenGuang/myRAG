---
phase: 11-finance-domain-site
plan: 07
status: done
requirements: [SITE-09, SITE-10, DOM-07]
---

# Plan 11-07 summary: finance baseline on the DEV half of golden v1

This plan measured the finance baseline on the 357 DEV items of golden v1 (280 answerable, 77 no-answer), in memory, over a read-only export of organisation R: 42,994 chunks, of which 42,167 carry a stored vector. Record: `eval/reports/phase-11-live/baseline-eval.md`. The branch `exec/11-07` started from `exec/11-06` at ae539c89; nothing else was merged. Counts and readings only; no chunk, question or answer text is in git.

golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2). `G3-5 rejection: high (cv, tv, xt)`.

## Headline (arm 0, `text-embedding-3-small`, Recall@10 on answerable items)

- Overall 0.625. By question language: zh 0.686, en 0.661, it 0.545.
- By language pair: en->en 0.724, it->it 0.633, it->en 0.400, en->it 0.394.
- Five pairs hold fewer than 30 items and are not read: zh->zh 15, zh->en 29, zh->it 26, en->zh 18, it->zh 17. The category `multi_step_calc` (24) and the type `cv` (24) are not read either.
- The full tables per language, pair, category and type are in the record.

## G4 readings

- G4-1: PASS.
- G4-2: `bm25-base` and `bm25-stemmed` are shown better on `same` and shown worse on `all`, `cross`, `q:zh` and `q:en`. On `q:it`, `bm25-base` shows no difference and the stemmed variant is shown worse.
- G4-3:
  - `voyage-4-large` is shown better on every pooled set (+0.282 on `all`). Worth a database profile.
  - `Qwen/Qwen3-Embedding-8B` is shown better on `all`, `same`, `cross` and `q:it`. Worth a database profile.
  - `Qwen/Qwen3-Embedding-4B` is shown better on `cross` only. Worth a database profile.
  - `BAAI/bge-m3` is shown better on `q:it` only. Not worth a database profile.
  - `voyage-finance-2` is shown better on `en->en` (+0.172) but reads not worth a database profile, because the rule reads only `all` and `cross`.
  - `intfloat/multilingual-e5-large`: not run (dropped by G1-6).
- G4-4: `rrf-bm25+voyage-4-large` is shown better on `all`. The other fusions are better on `same` and worse or no different on `cross`.
- G4-5: `rerank-3` at K 25 and K 50 is shown better on every pooled set. At K 50, Recall@10 rises by +0.196 on `all` and +0.272 on `cross`. `rerank-v5.0-pro`: not run (no price line).
- G4-6 (reported only): the `rerank-3@50` score gives no-answer AUROC 0.980 and a false-refusal rate of 0.046 at a false-answer rate of at most 5%. The arm-0 cosine gives 0.812 and 0.832. Among answerable items, 36% have a top-1 cosine below 0.65 (54% of `cross` items).

## Causes and priorities (G4-7, G4-8)

There are 105 arm-0 misses at rank 10:

| Cause | Misses |
|---|---|
| cross-lingual miss | 47 |
| wrong period or version | 21 |
| retrieved below 10 | 14 |
| not retrieved at 50 | 13 |
| table miss | 10 |
| value split across chunks | 0 |

- Confirmed: priority X (47), P (21) and T (type `cv`: 4 of its 11 misses).
- Priority S is not confirmed by the baseline.

## Spend

| Cap | Spend | Cap amount |
|---|---|---|
| exp2 | $2.94 | $5.00 |
| exp3 | $0.41 | $5.00 |
| Step OS-07-1 in all | $3.35 | estimate $4.83 |

The owner started OS-07-1 with the word `start exp2 exp3`, typed in this session at 2026-12-06T08:58. The preflight passed at that minute.

## Hand-off and owner decision

- The hand-off note is `handoffs/11-07-capability-gaps.md`; its sha256 is recorded in the record. It covers the six needs of A-13, each with a measurement or `not measured in these waves`.
- Later waves: the order is 1, 6, 3, 5, 7, 4, 2, 8, 9. This is the orchestrator's decision, made under the standing authority the owner relayed at 2026-12-06T11:43 ("proceed on own recommendations"), on the executor's recommendation. It is not an owner signature.
- `scorecard slice design: open (D-40)`.

## Gates run

- Every task verify line of the plan (tasks 1 to 4): all pass.
- `python3 -I checks/test_phase11_checks.py`: 53 tests ok.
- The other helper checks used: `review-note` (13 of 13 tables), `readings --rules g4` on both results files, `spend` for both caps, `owner-started`, `miss-causes`, `sha`, `ops-rows` (59 of 59) and `target --operations`.

## Not run

- `intfloat/multilingual-e5-large`: dropped by G1-6 in plan 11-03. Its fusion is not listed, because the helper accepts that reading only for arms `exp1.md` drops.
- Cohere `rerank-v5.0-pro`: no price line. Cohere's pricing page lists no per-model rerank price.
- No arm went through the application; that is wave 1. No TEST item was read.

## Scratch packages

A scratch venv outside the repository, Python 3.13, installed with `uv --exclude-newer 2026-11-20`:

- numpy 2.5.5
- tiktoken 0.14.0
- snowballstemmer 3.1.1
- transformers 5.23.0
- tokenizers 0.23.3
- huggingface-hub 2.4.0

The pins match plan 11-03. Tokenizers were downloaded from the Hugging Face Hub (row E-07). No package file of the repository changed.

## Deviations

- Two read-query attempts carried an empty query body because of the session's quoting. They returned HTTP 400, nothing was read, and both are logged.
- The project reference came from the proxy host list and was proved by `K target` against the README prefix, instead of being asked of the orchestrator.
- The exp3 estimate is an upper bound: the 50 largest chunks per item, because the pool exists only after arm 0 has run. The actual exp3 spend was $0.41 against that $1.89 bound.
- A dry run with seeded random vectors and no provider call checked the shape of both results files before the stop. It wrote no usage line, and its files were deleted.
- `G4-6` and other tables show `not read (cell below 30)` for short cells.
- The owner checkpoint carries the owner's relayed standing authority with an orchestrator decision, not the owner's own choice of waves.
- Scripts are on `ops/orchestrator-briefs` under `eval-finance/`: `export_r.py`, `exp2.py`, `exp3.py` and `failure_report.py`. A private `ops.py` client for the storage calls stayed in scratch.

## Open owner items

- Confirm or overturn the wave order 1, 6, 3, 5, 7, 4, 2, 8, 9, which the orchestrator decided while the owner was away.
- Golden v1 has no human review, and the types `cv`, `tv` and `xt` are the least trusted. The Chinese-evidence cells and `multi_step_calc` remain below 30.
- The scorecard slice design stays open (D-40).
