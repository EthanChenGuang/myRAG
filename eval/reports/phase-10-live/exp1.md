# Phase 10 (Legal domain site): first experiment, in-memory retriever comparison (plan 10-03)

Live record of plan 10-03 (SITE-06, rules G1-1 to G1-6, G5-9, G5-10, V-11 to V-14). Counts, metrics, spend and readings only; no corpus, question or answer text. Questions, chunks, vectors and raw results stay under `eval/golden/private/legal/exp1/` (git-ignored).

gate commit: 2228ea337c6fdff9fda6ee77cc2fbd885edf793e
registered before run

The gates file `10-GATES.md` (section G1 and the common definitions) was last changed by that commit, which is on `origin/plan/legal-phase10-v2` and an ancestor of this branch; this plan does not edit it.

## Readiness

- decision 8: (a) (README: the arms of EMBEDDING-EVAL.md section 4; no paid legal model beyond them)
- decision 12: approved (the $1.00 cap of D-14 and G1-2)
- corpus record: `G5-7: PASS` and `G5-8: PASS` present; manifest of plan 10-02 with a `train` split (393 TRAIN groups, 6 of them Tier A)
- private corpus re-created in this container from the 10-02 scripts on `ops/orchestrator-briefs` (same polite fetch rules, same seeds): the in-force Normattiva collections, the court dump and the 26 TRAIN EU acts; the split was recomputed with `finalize.py` from `manifest-public.csv` and reproduces every count of the corpus record. Every re-created TRAIN file matches the manifest's `sha256_md` and `sha256_source` (393 of 393 TRAIN groups; 642 files checked in all, 0 mismatches). The multi-version code collection and the Constitution (never TRAIN) were not fetched again.

## Egress (rule G5-10)

egress E-01: allowed
egress E-02: allowed
egress E-03: allowed
egress E-04: allowed

Each row reads verified in `egress.md` (read 2026-12-04) and its README line `decision 32 (i) <row id>` reads `yes`. Only public legal text and drafted questions are sent.

subset groups: 96
subset chunks: 5950 (cap 6,000; plain splitter at the Markdown headings, windows of at most 400 cl100k tokens inside a unit)
subset tokens (cl100k): 1923769
subset by tier: A 6 groups (3034 chunks: every TRAIN Tier A act, largest first, all fit), B 40 (1501), C 10 (162), D 40 (1253); seed 20261128

## Step OS-03-1: provider check and questions

step OS-03-1 started by the session: 2026-12-04T01:48
actual OS-03-1: $0.05

Estimate $0.14 (price file); actual from the usage file: 67,178 input and 16,301 output tokens of `openai/gpt-4.1-mini` through OpenRouter, plus 8 embedding tokens of the provider check. The provider check's chat request was billed 10 output tokens although `max_tokens` was 1 (the estimate line said 1); its cost is below $0.0001.

Provider check (`providers.json`, one request each through the proxy):

| arm or model | row | answered | dimensions |
|---|---|---|---|
| `openai/gpt-4.1-mini` (questions) | E-01 | yes | - |
| `openai/text-embedding-3-small` | E-02 | yes | 1536 |
| `BAAI/bge-m3` | E-03 | yes | 1024 |
| `Qwen/Qwen3-Embedding-8B` | E-03 | yes | 1024 (requested) |
| `voyage-law-2` | E-04 | yes | 1024 |
| `voyage-4-large` | E-04 | yes | 1024 |

Questions: generated once by `openai/gpt-4.1-mini` (temperature 0.3, input under 1,500 tokens, output at most 220 tokens per call), each with its gold group, gold unit and a quote meant to be copied from the passage; 40 asked to name the provision and the act, 80 asked not to; 30 no-answer questions about 30 TRAIN groups outside the subset (seeded draw, groups without a passage of 60 tokens or more skipped). The script asserts per question that every gold group is TRAIN and carries no never-TRAIN mark. Gold chunks of an answerable question: the chunks of its gold unit that contain its quote.

questions requested: 150
questions generated: 150
dropped, quote not copied from the passage (whitespace and case ignored): 27
dropped, empty answer or quote under 20 characters: 3
spot check: 30 kept questions read against their source; 5 failed and were dropped, not fixed (2 named the wrong act, 3 referred to "the text" or "this annex" and could not stand alone)
answerable kept: 85
no-answer kept: 30
norm-citing answerable kept: 32
groups behind questions: 58
underpowered

The answerable count is under the 100 of rule G1-1, so the set is underpowered; the experiment runs as registered and no question was added.

G5-9: PASS

(`phase10_checks.py exp1-subset`: 96 subset groups and 58 groups behind questions, all TRAIN, none with a never-TRAIN mark.)
