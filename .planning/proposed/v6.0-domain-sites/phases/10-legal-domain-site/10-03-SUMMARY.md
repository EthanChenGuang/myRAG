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

## Container-only outputs

Added on the orchestrator's request (2026-12-04). These files exist only in this container, under `eval/golden/private/legal/` (git-ignored), until plan 10-07's final task copies them to the private bucket; nothing was uploaded. `exp1.py` (no helper modules; seeds and limits are constants in the file) is on `ops/orchestrator-briefs` as `eval-legal/exp1.py` (commit `bec77ef4`). SHA-256 per file; for a vector directory, the SHA-256 of its `.npy` files concatenated in name order. Regeneration assumes the private corpus is re-created first (free: the 10-02 scripts plus the steps in Deviations 1).

| file | SHA-256 | regenerated by exp1.py deterministically? | paid cost to regenerate |
|---|---|---|---|
| `exp1/subset.jsonl` (13.2 MB) | `2d16437f3053aaf6945b491c33cd3381ff115c3786e2d5262a36525c886ae41d` | yes (`subset`, seed 20261128, from hash-checked corpus files) | $0 |
| `exp1/subset-info.json` | `e3548cde5cb0f0a555016d5cc5594cd554de7697e133df387ae62417351e5fd8` | yes (`subset`) | $0 |
| `exp1/count.json` | `d2b08b167a61b6e45c8a00097e974bb567d4b756faf2c7543fb752182ce64131` | yes (`count`, local tokenizers) | $0 |
| `exp1/providers.json` | `7e371061ee02a2f7012727033ace4aea287e902f3ad82c2fd3bf1f6d055981ce` | yes in content (six `ok` and the dimensions), as long as the providers answer | under $0.0001 |
| `exp1/questions-raw.jsonl` | `dd05880b3b69d905e9ec54230e1577d75dc7284b1d41fda02d88f4ab7704f2c3` | no: the passages and modes are seeded, but the model's text (temperature 0.3) is not reproducible | about $0.05 for a new, different set |
| `exp1/questions.jsonl` | `69ad39175228fb9e3c6122cc8052a3d994d687b448c13ea0c441e2ca88acdb3c` | yes from `questions-raw.jsonl` and the spot-check files (`rebuild-questions`); not without them | $0 (given the raw file) |
| `exp1/questions-info.json` | `eeb5d86965f1f6aeadfcba434c64676efe5bf93f4e5db80af8f1cb18d3fe6049` | yes, as `questions.jsonl` | $0 |
| `exp1/spot-sample.json` | `4ef1cb8b0270f3bf77ad9bfa282c0dca747aee43aec763fcd368736c603bfdae` | yes from `questions.jsonl` before the drops (seeded sample) | $0 |
| `exp1/spot-drops.json` | `37ed24a1b9a9b79ed5a947e98d55a7c28662fb71734fa8993b53367d88b70cf0` | no: the reviewer's reading | $0 (a new review) |
| `exp1/spot-reasons.json` | `28928e549958982f45bfd64c7e979e60990d0a9192e87fc0e3b4ceb9d1958389` | no: the reviewer's reading | $0 |
| `exp1/vec/te3s-document` (47 files) | `ba41f40450c11cf9ad7086e5ac21025d4878ae57676be7017989127c0d834db1` | same inputs; vendor vectors are not guaranteed bit-identical | about $0.04 |
| `exp1/vec/te3s-query` (1) | `95db077bdb6343db656b3fa38939821772be8377b28fe0c5f419e62695ac8c67` | as above, needs this `questions.jsonl` | under $0.001 |
| `exp1/vec/bge-m3-document` (93) | `2f611f5d5b7611d7c44ea8bf0e354b1533e48382f95d34a2993dd65cd7ed856f` | as above | about $0.02 |
| `exp1/vec/bge-m3-query` (2) | `5967f2244a2bd3a199c616b656083c43c3da6732a62e3f002695785032f513fc` | as above | under $0.001 |
| `exp1/vec/qwen3-8b-1024-document` (93) | `4c8d1b3360c909343b56492b669c3f06e88a7dec65c6ee5e240eac2ecfc0b235` | as above | about $0.02 |
| `exp1/vec/qwen3-8b-1024-query` (2) | `e005a5450b5f0024713571bfe42d2c52ce79b41e1d019544a3cc50b7b9a8c893` | as above | under $0.001 |
| `exp1/vec/voyage-law-2-document` (47) | `d6e4239e2e089761dd25d2dc4816eeeb31e62f0d85b099d87c86ba1ff155d331` | as above | about $0.25 at list price |
| `exp1/vec/voyage-law-2-query` (1) | `cdf99cd8b0767b09c0a8b060cfe70d840b04964c8aa28d5224b31b2c72504d9c` | as above | under $0.001 |
| `exp1/vec/voyage-4-large-document` (47) | `8b8d156107d0080d501b9982f87303cbada81df350c918f1f7d218fcb63b1111` | as above | about $0.24 at list price |
| `exp1/vec/voyage-4-large-query` (1) | `e974c348b0bf68d161b83a29860789d5d1557b6ae302946b231c91cc0cd1e93e` | as above | under $0.001 |
| `exp1/vec/distil-ita-legal-bert-document` (24) | `a1e0c61e626971ad8c7fae5a96b0da2f542bf0d3a5e019f1786442c8231e74ce` | yes up to CPU floating-point noise (pinned revision `7f6f931a`) | $0 |
| `exp1/vec/distil-ita-legal-bert-query` (1) | `0a5fda838fcb55306c069947615691daee678e1882d56e227a603fe6a4151d4e` | as above | $0 |
| `exp1/results.json` | `0ea780f20f214c9a908e9c483cb87b65d446f12354c4e7a06059d65b4ac1fab8` | yes from the vectors and `questions.jsonl` (`arms` reuses cached vectors; bootstrap seeded) | $0 with the vectors; about $0.56 without them |
| `exp1/usage.jsonl` | `e8ba791156d8b5fee8752f9c0e278c52fc780526fc2a1557bf1a44412e76305f` | no: the log of the calls made; a rerun writes new lines | not regenerable |
| `exp1/run-head.txt` | `10f3424af26338f169d6bc818634f852fe0e0f556a53564527433a6a0a4a5886` | no: starting commit of the question run (`c4f86d62`) | not regenerable |
| `exp1/run-head-arms.txt` | `00dcb1101ce36ce2ed08557d793ef2eb2a11143c3efdd3c693fe64a36715de86` | no: starting commit of the arm run (`e4ffe7f2`) | not regenerable |
| `preflight/preflight-OS-03-1.txt` | `4488448526c0eef30c530487b4daa32ef9946dc39c7367a2c87c1a5791ad2bbb` | no: the saved preflight output the verifies read | not regenerable |
| `preflight/preflight-OS-03-2.txt` | `3bc6127b2ec730961a02cd3ba96ea76c55d7be64e4a40bcce5e0d237c902c678` | no: as above | not regenerable |

Losing the container would lose the verify inputs of tasks 2 and 3 (usage, run heads, preflights, questions); the readings in `exp1.md` would stand, but they could not be re-checked. The re-created corpus (272 MB, `eval/golden/private/legal/corpus/`) is free to rebuild and is checked against the manifest hashes.
