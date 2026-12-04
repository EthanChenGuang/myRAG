---
phase: 10-legal-domain-site
plan: 03
subsystem: eval (legal, first experiment)
tags: [exp1, retrievers, in-memory, SITE-06, G1, G5-9, G5-10]
requires: [10-02]
provides:
  - eval/reports/phase-10-live/exp1.md (record: readiness, egress, steps, metric tables, G1 readings; no text)
  - eval/reports/phase-10-live/prices-10-03.md (price lines and the estimates of OS-03-1 and OS-03-2)
  - private, git-ignored: eval/golden/private/legal/exp1/ (subset, questions, usage, vectors, results.json), eval/golden/private/legal/preflight/, eval/golden/private/legal/corpus/ (re-created)
affects: [10-07, 10-11]
key-files:
  created: [eval/reports/phase-10-live/exp1.md, eval/reports/phase-10-live/prices-10-03.md]
requirements-completed: [SITE-06]
completed: 2026-12-04
---

# Plan 10-03 summary: first in-memory retriever comparison on legal text

The record closes with `G5-9: PASS`, `G1-5: dropped` and `exp1 recorded`. No wait and no stop. Total spend $0.61 of the $1.00 cap; no database or Supabase call.

## Commits (exec/10-03, from exec/10-02 at 899d92e0)

| Task | Commit | What |
|---|---|---|
| 1 | `14669b2e` | record: gate commit, `registered before run`, decisions 8 and 12, egress E-01..E-04 allowed; price file |
| 2 | `798970d0` | OS-03-1 estimate ($0.14), subset counts |
| 2 | `c4f86d62` | price lines in the helper's form (see Deviations 2) |
| 2 | `3e29cb17` | step OS-03-1 recorded, question counts, `underpowered`, `G5-9: PASS` |
| 3 | `e4ffe7f2` | OS-03-2 estimate ($0.56) |
| 3 | `53669b52` | step OS-03-2, tables, G1-4/G1-5/G1-6, spend, limits, `exp1 recorded` |
| - | this file | summary |

## Arms

All 13 arms ran; none was refused by the cap or a provider. Set: 85 answerable and 30 no-answer questions (underpowered under G1-1's 100), 5,950 chunks of 96 TRAIN groups (Tier A 6 acts, all six TRAIN Tier A acts fit; B 40, C 10, D 40).

| arm | doc@1 | Recall@10 | AUROC | Recall@10 diff vs `text-embedding-3-small` | reading |
|---|---|---|---|---|---|
| `text-embedding-3-small` (reference) | 0.941 | 0.941 | 0.907 | - | - |
| BM25 (Italian stemming) | 0.918 | 0.918 | 0.879 | -0.024 [-0.094, +0.035] | no difference shown |
| `BAAI/bge-m3` | 0.965 | 0.988 | 0.944 | +0.047 [+0.012, +0.094] | shown better |
| `Qwen3-Embedding-8B` @1024 | 0.929 | 0.965 | 0.964 | +0.024 [-0.024, +0.071] | no difference shown |
| `voyage-law-2` | 0.929 | 0.976 | 0.972 | +0.035 [-0.012, +0.094] | no difference shown |
| `voyage-4-large` | 0.941 | 0.988 | 0.987 | +0.047 [+0.012, +0.094] | shown better |
| `distil-ita-legal-bert` (CPU) | 0.588 | 0.247 | 0.635 | -0.694 [-0.788, -0.600] | shown worse |
| RRF BM25 + each dense arm | 0.929-0.953 | 0.953-0.976 | 0.839-0.905 | all "no difference shown" except RRF + encoder (shown worse) | |

doc@1 differences: "no difference shown" for every arm except the encoder and RRF + encoder (shown worse). Full tables (doc@10, unit@10, Recall@50) are in the record.

- **G1-5: dropped.** The Italian legal encoder ran and is shown worse on Recall@10; no follow-up plan and no arm in the public probes of plan 10-11.
- **G1-6:** `voyage-law-2` goes on to the binding comparison regardless; G1 selects nothing else (so `bge-m3` and `voyage-4-large` being shown better selects nothing here).

## Spend

| step | estimate | actual |
|---|---|---|
| OS-03-1 (provider check, 150 questions with `openai/gpt-4.1-mini`) | $0.14 | $0.05 |
| OS-03-2 (five paid dense arms) | $0.56 | $0.56 |
| total | | $0.61 (cap $1.00) |

Per vendor row: E-01 OpenRouter $0.05, E-02 OpenAI behind OpenRouter $0.04, E-03 DeepInfra $0.04, E-04 Voyage $0.49 (list price; the Voyage free allowance likely makes the billed amount lower). Both steps were automatic (List 1), estimates committed and pushed before each preflight; both preflights ended `ok preflight`.

## What the result cannot show

- Model-written questions from single passages share words with their passage; the reference is already at Recall@10 0.94, so strong arms sit near the ceiling.
- Underpowered (85 answerable); 32 norm-citing answerable questions, too few for a slice.
- A 5,950-chunk subset index, not the ~44,000-chunk corpus: ranks and AUROC are optimistic.
- Some no-answer questions touch topics that subset acts also cover.
- Plain splitter of the script, not `legal_clauses`; nothing went through the application.

## Deviations

1. **Private corpus re-created.** The 10-02 corpus was not in this container. The split was recomputed by running `finalize.py` on rows rebuilt from `manifest-public.csv` (plus `tier_c_fixed.json` pairs and `public-ids.json`); it reproduces every count of the corpus record (677 groups, 393/147/137, never-TRAIN 29, 15,663,685 tokens). The in-force collections (sizes equal to the record), the court dump and the 26 TRAIN EU acts were fetched with the 10-02 scripts (same polite rules; a copy of `fetch.py` without the 1.2 GB multi-version collection, and one limited to the TRAIN EU targets). `convert.py` re-created 642 files; all 642 match the manifest's `sha256_md` and `sha256_source` (all 393 TRAIN groups). The Constitution and the multi-version collection (never TRAIN) were not fetched.
2. **Price lines rewritten in the helper's form.** The first price lines carried their source after the closing backtick, which the helper's regex (anchored at line end) does not read. Before any paid call, the same values were added as bare lines in a new section; the original lines were not edited.
3. **Question drops.** 27 quotes were not copied verbatim from the passage and 3 were empty or short; dropped automatically. The 30-item spot check dropped 5 more (2 named the wrong act, 3 not self-contained). 85 answerable remain, recorded `underpowered`; no question was added.
4. **No-answer draw** skips TRAIN groups that have no passage of 60 tokens or more (a fix made before the first paid call of `questions`; the run had stopped on such a group without calling a provider).
5. The provider check's chat request was billed 10 output tokens although `max_tokens` was 1 (estimate line said 1); under $0.0001.

## Scratch packages

Scratch virtual environment outside the repository (`/tmp/claude-0/s/500659052645/scratchpad/venv`): `tiktoken==0.9.0`, `defusedxml==0.7.1`, `numpy==2.2.6`, `snowballstemmer==2.2.0`, `torch==2.5.1`, `sentence-transformers==3.3.1`, `transformers==4.46.3` (all older than 14 days). Hugging Face downloads (row E-08): tokenizers of `voyageai/voyage-law-2`, `voyageai/voyage-4-large`, `BAAI/bge-m3`, `Qwen/Qwen3-Embedding-8B` (local token counts only) and the weights of `dlicari/distil-ita-legal-bert` at revision `7f6f931a`. Nothing was added to the repository's package files.

`exp1.py` lives in the scratch directory only (as the plan says); it is lost with this container unless the orchestrator wants it copied to `ops/orchestrator-briefs/eval-legal/`.

## Gates run

- Plan verifies of tasks 1, 2 and 3 (`pushed`, `decisions 8 12=approved`, `egress`, price line, `auto-step OS-03-1 OS-03-2`, `pushed --run-head` x2, `exp1-subset`, inline question-count check, `spend --cap 1.00`, G1-5 re-read from `results.json`, no tracked private file, no product or package file changed): pass.
- `stop-answers --record exp1.md --allow-missing --plan 10-03`: ok. `10-GATES.md` unchanged against `origin/plan/legal-phase10-v2`.
- `node scripts/ci/check-rag-boundary.mjs`, `scripts/check-config.mjs`, `scripts/ci/check-language-literals.mjs`, `scripts/ci/check-settings-classification.mjs`: pass.
- Not run: `npx next typegen && npx tsc`, vitest, pytest, test-rag; the diff of this plan is two Markdown records and this summary, no code, config or package file.

## Deferred

- None.

## Self-Check: PASSED
