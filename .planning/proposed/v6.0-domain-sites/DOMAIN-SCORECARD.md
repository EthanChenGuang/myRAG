# PROPOSED: the domain scorecard (cross-domain rule of milestone v6.0)

**Status:** PROPOSED (branch `plan/v6-domain-tuning`, 2026-11-28). Requirements DOM-01 to DOM-14 in `REQUIREMENTS.md`. Nothing here has been run.

**Why.** A domain site (medical, legal, finance) exists so that customers of that field get measurably better answers than the general system gives on that field's questions (owner, 2026-11-28 about 21:30Z). One shared code base; the difference is in per-site configuration, tenant data and evaluation. The scorecard is the proof, and a site goes live only with one.

## 1. What is compared

| Arm | Definition |
|---|---|
| **Default** | The general default configuration: the repository's shipped defaults, as `rag_eval.regression` loads them for its incumbent (`RAG_PIPELINE=legacy`, `RAG_LEXICAL_SEARCH=false`, `RAG_RERANKER=none`, `RAG_REFUSAL_THRESHOLD=false`, `RAG_REFUSAL_FLOOR=similarity`, embedding profile `openai-3-small-1536`, legacy ingestion and chunks), plus only what the site needs to run at all: language settings, deployment mode, behaviour mode and keys |
| **Candidate** | The tuned domain configuration selected on DEV by the domain phase's pre-registered selection rule: switches, tenant data (rule sets, terminology, attributes), calibration and prompt of that deployment. At most one candidate reaches the scorecard |
| **General production** | The retrieval values general production runs, recorded by the orchestrator from the production deployment on 2026-11-28 about 22:10Z: `RAG_PIPELINE=v2`, `RAG_LEXICAL_SEARCH=true`, `RAG_RERANKER=voyage`, `RAG_SUPPORTED_LANGUAGES=en,zh`, `RAG_PRIMARY_LANGUAGE=en`; `RAG_LEXICAL_SCORING`, `RAG_REFUSAL_THRESHOLD` and `RAG_QUERY_LAYER` unset (their defaults). This is what a customer of the field would otherwise get from the general site. Its values are read again and hashed when a domain registers its scorecard |

**Which reference gates (owner decision X3, answered 2026-11-28 about 22:10Z).** Both references stay in every scorecard. The go-live comparison is against **general production**: the verdict `better` needs the candidate to beat that arm. The default arm is scored and reported next to it. Consequence: general customers already get v2 retrieval with lexical search and the Voyage reranker, so switches alone cannot make a domain site better; the gain has to come from the field's authoritative resources (terminology, the structure of its standard documents, domain models and fine-tuning) and from per-deployment calibration.

All arms answer from the same file manifest of the domain corpus. When the candidate changes ingestion (rule set, chunking profile, embedding profile or binding), each arm has its own index built from that manifest; the default arm's index is the baseline ingest with the repository as it is.

## 2. On what

- **Population.** The domain's real set: items written or labelled by a reader with training in the domain, through the existing review path (`npm run rag:questions-import` for a reviewer's question file, the review panel for labels, `python -m rag_eval.review_queue promote-db` for promotion with the document-group split). Their provenance is `historical`, `human` or `production`, which is what gate population `real` counts.
- **Why not the machine-drafted golden set.** Gate population `real` counts provenance only; a machine-drafted item stays `claude_draft` or `ragas_generated` after a human approves it, and `rag_eval.ship_check` then answers `not_real_population`. The drafted set is used for selection on DEV.
- **Size.** At least 100 gated real items in the TEST half (the `min_items` default of the gate-population contract, not lowered), of which at least 25 are no-answer items, so both refusal rates can be read.
- **Three kinds of items (DOM-12).** The scorecard reports each kind on its own: the part of authoritative public benchmarks that fits retrieval question answering in the site's languages (or the recorded reason none fits), the domain's own set, and the questions the site must refuse. How a benchmark item enters the item contract and which population the verdict rule reads are fixed by each domain phase's research and gates before any run; a benchmark's test part is never trained on (DOM-13).
- **Frozen first.** The real set is frozen with its SHA-256 before any arm reads it. No arm, experiment or calibration scores a TEST-half real item before the scorecard.
- **Gate-population file.** Each domain phase keeps its own `GatePopulationConfig` file (`mode: real`, provenances `production`, `human`, `historical`, `min_items: 100`) in its phase directory and passes it with `--gate-population` to `rag_eval.runner score` and `rag_eval.ship_check`. `eval/config/gate-population.json` in the repository is not changed.

## 3. What the scorecard shows

For each arm, overall and per gated slice, with the paired difference candidate minus default and its 95% interval (paired bootstrap, 10,000 resamples, seed registered by the domain phase):

| Block | Rows |
|---|---|
| Retrieval | Recall@5, Recall@10, MRR, nDCG@10, all-evidence Recall@10 |
| Answer quality and citations | judge answer correctness, faithfulness; invalid-citation rate; share of answers with at least one valid citation |
| Refusal | false-refusal rate (answerable items refused); false-answer rate (no-answer items answered, which is 1 minus the correct-refusal rate) |
| Latency | p50 and p95 per stage and in total against `eval/config/latency-budgets.json` (text chat; voice where the site offers voice) |
| Cost | per-question cost from `config/rag/price-table.json`; unknown prices read `not_provided` |

## 4. The verdict

Rules registered and pushed before the run by the domain phase (D-37 pattern); the phase names its target metric there.

| Rule | Criterion |
|---|---|
| S-1 same manifest | Both reports carry the same `golden_sha256` and `golden_filter`, gate population `real`, and the same gated item ids |
| S-2 target | `python -m rag_eval.ship_check --baseline <general-production report> --candidate <candidate report> --target <registered metric> --gate-population <domain file>` exits 0: the target's paired 95% interval lies strictly on the improving side of zero, and no metric of the overall, per-language, per-category or language-pair slice falls beyond the noise band of `eval/config/noise.json` |
| S-3 answers | Judge correctness and faithfulness: the candidate is not shown worse than the general-production arm (the upper bound of the paired interval is not below zero). Invalid-citation rate of the candidate is 0 when citations are on |
| S-4 refusal | The candidate's false-answer rate is at most 5%, or not higher than the general-production arm's by more than the noise band; its false-refusal rate is covered by S-2 |
| S-5 latency | The candidate is within the text-chat budgets at p50 and p95. A wider limit applies only if the owner registered it, as a number, before the TEST read |
| S-6 one read | Each arm (candidate, general production, default) reads the TEST half once. Every read is one line of `eval/decisions/test-split-ledger.jsonl` (run id, config name, the SHA-256 of the registration file as plan hash, `registered: true`, golden set `private`, split `test`) and one line of the phase's own record |

**Verdict `better`:** S-1 to S-6 all hold. The owner may then decide the candidate as the site's settings (SITE-11).

**Verdict `no_gain`:** anything else. The site ships with the general configuration (the owner chooses general production's values or the shipped defaults in the decision record) and the verdict is recorded with the failing rule. Nothing is tuned by hand after the result. A new attempt needs a new registration and at least 100 real TEST items that no arm has read (new items from the reviewer; the read ones move to DEV).

## 5. Tools, and what they do not cover

Checked on `main` at `c5308abc`:

- `rag_eval.ship_check`: fits as it is (S-1, S-2).
- `rag_eval.runner score --gate-population`, `rag_eval.paired`, `rag_eval.gate`: fit as they are.
- `rag_eval.calibrate refusal`: fits for measuring; see the limit below for applying.
- `rag_eval.regression plan|run|decide`: built for the release-defaults question, and fits a domain only in part.
  - `run --plan <plan.json> --base-url <site> --interactive-env --golden <private file>` runs the configurations of a registered plan file against a deployed site, in order, and resumes from its run index. A hand-written stage-A `RegressionPlan` holding the domain's arm configurations validates against the contract, and its canonical hash is the registration. This is the runner the domain phases use.
  - The `plan` command itself only builds profile-by-reranker combinations and keeps `RAG_PIPELINE=legacy` for the default embedding profile, so it does not write a domain's arm list. Stage B requires at least one external-backend run (Weaviate or Qdrant) and its ablation list is fixed; domain arms such as lexical scoring, terminology, rule sets and the prompt are not in it. Its `decide` writes the release-defaults record. So stage B is not used for a domain; the domain arms are registered as configuration files in the phase directory with their hashes, and the verdict is `ship_check`.
  - **Proposed follow-up (domain-neutral, not planned here):** a `--backends` option for stage B, so a domain can use `decide` end to end. Until then the registration is the phase's GATES file plus the committed plan and configuration files.
- **Splits follow the item id.** The harness and `rag_eval.calibrate refusal` keep only items whose `split` field equals the split a hash of the item id gives (`assign_split`). A set cannot be relabelled into one split; each phase registers the population the harness really scores, with its counts.
- **Refusal thresholds are not per site.** The app bundles `eval/config/refusal-thresholds.json` at build time; a cell is keyed by reranker provider, model, query language, pairing and mode. A cell calibrated on one domain's corpus would apply to every deployment with the same reranker and language, and two Italian domains with the same reranker would claim the same key. Options and recommendation: owner decision X1 in `.planning/research/legal/OWNER-STEPS.md`, Part 6.

## 6. What each domain phase must write before its scorecard runs

1. The default arm's configuration file and hash; the candidate's; the general-production arm's if recorded.
2. The target metric, the seed, the gated slices and the minimum slice size.
3. The real set's hash and counts, and the gate-population file.
4. The third-party note of each arm (DOM-08).
5. The one-read ledger lines, after the run.
