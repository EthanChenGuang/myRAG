# Phase 10 gate pre-registration (waves 1 to 4)

Registered and pushed with the plans on branch `plan/legal-domain`, before any corpus was downloaded, any question drafted or any experiment run (10-CONTEXT D-13; the pre-registration pattern of Phase 4.2 D-37 and `04.4-24-GATES.md`). Plans run these rules and never edit them after a result exists. A failed rule is recorded as failed; nothing is tuned toward a pass.

Common definitions:
- Paired difference: per-question metric of an arm minus that of the reference arm, mean over questions, 95% interval by paired bootstrap with 10,000 resamples and seed 20261128.
- "Shown better": the interval's lower bound is above 0. "Shown worse": the upper bound is below 0. Otherwise "no difference shown".
- Reference arm: `text-embedding-3-small` dense, unless a row says otherwise.
- Metrics as defined in `.planning/research/legal/EMBEDDING-EVAL.md`, section 3.

## G1. In-memory first experiment (plan 10-03)

| Rule | Criterion |
|------|-----------|
| G1-1 inputs | Questions come only from TRAIN groups of the manifest; the script asserts it per question and aborts otherwise. At least 100 answerable and 25 no-answer questions remain after the spot check; fewer is recorded as "underpowered" and the experiment still runs |
| G1-2 spend | Total paid spend at most $1.00, counted by the script before each call; the call that would cross the cap is refused and the arm is recorded "not run (cap)" |
| G1-3 no database | The script opens no database connection and calls no Supabase endpoint |
| G1-4 reading | For each arm: doc@1, doc@10, unit@10, Recall@10, Recall@50, no-answer AUROC, and the paired Recall@10 and doc@1 differences against the reference with intervals; each stated as shown better, shown worse or no difference shown |
| G1-5 Italian legal encoder | The 768-dimension Italian legal sentence encoder gets a follow-up plan (provider, profile, index) only if it is shown better than the reference on Recall@10; otherwise it is dropped and recorded as dropped |
| G1-6 no selection effect on gated arms | `voyage-law-2` proceeds to the binding comparison of a later wave whatever G1-4 says; G1 selects nothing else |

Expectation written in advance: with about 120 answerable questions, differences under about 8 points of Recall@10 will read "no difference shown". That outcome is valid and is not a reason to add questions after seeing results.

## G2. Baseline ingest (plan 10-05)

| Rule | Criterion |
|------|-----------|
| G2-1 sample first | The backfill's own sample dry run completes and its cost projection is at most $3.00 before `--budget` is passed |
| G2-2 spend | Embedding spend at most $3.00 |
| G2-3 completeness | At least 99% of manifest files reach `ready`; every failure is listed by reason kind and count |
| G2-4 identity with the manifest | Stored original hashes equal the manifest hashes for every ingested file |
| G2-5 isolation | All rows carry the legal eval tenant key; a second, empty organisation retrieves nothing for 5 probe questions |
| G2-6 record only | Chunk-size distribution, share of chunks above 700 tokens, share of documents whose article headings were all recognised by the default chunker: recorded, no threshold (they inform Phase 9) |

## G3. Golden set v1 (plan 10-06)

| Rule | Criterion |
|------|-----------|
| G3-1 source split | Every item's gold documents are in the item's own split (DEV or TEST) in the manifest; no TRAIN group is cited |
| G3-2 quotes | 100% of `gold_evidence` quotes are found verbatim in the named unit of the corpus Markdown (the manifest's `md_path` file) |
| G3-3 composition | Between 570 and 630 items; no-answer share between 0.15 and 0.22; in each half at least 30 items of every answerable type and at least 15 of every refusal kind (a type or kind that cannot reach its floor is recorded and reported, not padded with weaker items, and G3-3 is then FAIL). The draft carries a 15% surplus per type, kind and half; the surplus is trimmed at freeze by a seeded random choice that reads no retrieval or model result |
| G3-4 machine spot check | Error rate at most 10% per type on the 60-item sample; a type above it is redrafted once, then reported |
| G3-5 human review | At least 150 items reviewed by the named reviewer, including every `point_in_time` item and every refusal item of kinds 2 and 3; rejection rate at most 10% per type after fixes, else the type's review is extended to all its items |
| G3-6 freeze | The file's SHA-256, per-type and per-split counts and the manifest hash are recorded before plan 10-07 starts; spend at most $15.00 |

Without a human reviewer (owner decision 7 answered "machine checks only"), G3-5 is recorded as "not met: no human review" and v1 is frozen as `v1-machine`; every later record that uses it says so.

## G4. Baseline evaluation and comparisons (plan 10-07)

All on `split: dev` items of golden v1 only. No `split: test` item is scored.

| Rule | Criterion |
|------|-----------|
| G4-1 arm 0 record | Baseline dense (`text-embedding-3-small`, default chunks exported from the legal database): every metric of the design overall and per slice (tier, type); no threshold |
| G4-2 arm 1 | BM25 with Italian stemming alone, same chunks: same table; paired differences against arm 0 |
| G4-3 arm 2 (exp2) | Each dense candidate that G1 did not drop: paired Recall@10, doc@1 and unit@10 differences against arm 0 with intervals; spend at most $3.00. A candidate is "worth a database profile" only if shown better on Recall@10 or unit@10 and not shown worse on any slice with at least 30 items |
| G4-4 fusion | RRF of arm 1 with arm 0 and with the best candidate: paired differences against arm 0 |
| G4-5 rerank (exp3) | Rerankers on the RRF pool at K = 25 and 50: paired Recall@10, MRR and nDCG@10 differences against the pool; refusal AUROC and false-refusal rate at a false-answer rate of at most 5%, from the rerank score and from the dense cosine; spend at most $10.00; latency p50 and p95 per call |
| G4-6 refusal signal | RRF scores are reported for AUROC but are never proposed as a refusal signal |
| G4-7 failure report | Every arm-0 miss at rank 10 is assigned one cause from a fixed list (not retrieved at 50; retrieved but below 10; wrong version of the right unit; reference in question not matched; unit split across chunks; other). The rules, applied in this order, first match wins: a chunk of the gold unit in another version is in the top 10 → wrong version; the item is tagged `norm_reference` → reference not matched; the gold quote is not contained in any single exported chunk → unit split; the gold chunk's rank is above 50 → not retrieved at 50; rank 11 to 50 → retrieved but below 10; anything else → other, with a private note; counts per cause and per type |
| G4-8 capability priority | A Phase 9 capability is "confirmed" when its cause accounts for at least 10% of arm-0 misses or at least 30% of the misses of one question type; otherwise "not confirmed by the baseline". The order of confirmed capabilities is by count |

Not decided by these gates: any activation, any default, any site setting. Those belong to the existing embedding, binding and regression gates and to the owner, in later waves.

Added 2026-11-28 on branch `plan/v6-domain-tuning`, before any run governed by this file existed; no rule above is changed. The later waves end in the legal scorecard (`.planning/proposed/v6.0-domain-sites/DOMAIN-SCORECARD.md`, DOM-01 to DOM-09): the legal candidate against the general default configuration on the legal real set, with rules registered before it runs. G1 to G4 select and explain on TRAIN and DEV; none of them is the verdict that the legal site is better than the general system.
