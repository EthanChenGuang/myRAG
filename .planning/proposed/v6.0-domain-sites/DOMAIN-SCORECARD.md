# PROPOSED: the domain scorecard (cross-domain rule of milestone v6.0)

**Status:** PROPOSED (branch `plan/v6-domain-tuning`, 2026-11-28). Requirements DOM-01 to DOM-14 in `REQUIREMENTS.md`. Nothing here has been run.

**Revision of 2026-11-28 (after the Phase 8.1 research).** Sections 1, 2, 4 and 5 were corrected where the research read the tools in source and found the first text wrong: which items the tools gate, which runner can reach a multi-tenant site, what `rag_eval.ship_check` really checks, and which judge metrics exist. Sections 3 and 6 were aligned with them. The rule itself is unchanged: two references, one gate, a verdict by registered rules, and `no_gain` when no arm passes. Source: `phases/08.1-medical-site-tuning/08.1-RESEARCH.md` (sections A1 to A4, B5 to B7, C8 to C11, and "Plan-check findings").

**Why.** A domain site (medical, legal, finance) exists so that customers of that field get measurably better answers than the general system gives on that field's questions (owner, 2026-11-28 about 21:30Z). One shared code base; the difference is in per-site configuration, tenant data and evaluation. The scorecard is the proof, and a site goes live only with one.

## 1. What is compared

| Arm | Definition |
|---|---|
| **Reference (a): shipped defaults** | The repository's shipped defaults, as `rag_eval.regression` loads them for its incumbent (`RAG_PIPELINE=legacy`, `RAG_LEXICAL_SEARCH=false`, `RAG_RERANKER=none`, `RAG_REFUSAL_THRESHOLD=false`, `RAG_REFUSAL_FLOOR=similarity`, embedding profile `openai-3-small-1536`, legacy ingestion and chunks), plus only what the site needs to run at all: deployment mode, behaviour mode and keys |
| **Reference (b): general production, replayed** | The query-side values general production runs, recorded by the orchestrator from the production deployment on 2026-11-28 about 22:10Z: `RAG_PIPELINE=v2`, `RAG_LEXICAL_SEARCH=true`, `RAG_RERANKER=voyage`, `RAG_SUPPORTED_LANGUAGES=en,zh`, `RAG_PRIMARY_LANGUAGE=en`; `RAG_LEXICAL_SCORING`, `RAG_REFUSAL_THRESHOLD` and `RAG_QUERY_LAYER` at their defaults. These values are applied to the domain's own deployment and answer from the domain's baseline index. Domain sessions never read general production: the values are relayed, written into a registered file with its hash, and confirmed by the owner desk, together with the values the relay did not name (reranker tier and model, ingest pipeline, generator model, whether a system prompt is set). What cannot be reproduced is said in the record: general production's own index, keys, region, generator and prompt. The record calls this arm "a replay of the recorded query-side values on the domain index" |
| **Candidate** | The tuned domain configuration chosen by the domain phase's registered selection rule on its machine-drafted set: switches, tenant data (rule sets, terminology, attributes), and prompt of that deployment. At most one candidate reaches the scorecard. No candidate is a valid outcome |

**Which reference gates (owner decision X3, answered 2026-11-28 about 22:10Z).** Both references are scored in every scorecard. The go-live comparison is against **reference (b)**: the verdict `better` needs the candidate to beat that arm. Reference (a) is scored and reported next to it. Consequence: general customers already get v2 retrieval with lexical search and a hosted reranker, so switches alone cannot make a domain site better; the gain has to come from the field's authoritative resources (terminology, the structure of its standard documents, domain models and fine-tuning) and from calibration for the deployment.

All arms answer from the same file manifest of the domain corpus. When the candidate changes ingestion (a rule set, a chunking profile, an embedding profile or a binding), its index is built side by side from that manifest; the references' index is the baseline ingest with the repository as it is. A corpus addition changes the manifest for every arm, and is decided before the reference runs.

## 2. On what

- **Population.** The domain's real set: items written or labelled by a reader with training in the domain, through the existing review path (`npm run rag:questions-import` for a reviewer's question file, the review panel for labels, `python -m rag_eval.review_queue promote-db` for promotion). Their provenance is `historical`, `human` or `production`, which is what gate population `real` counts. The tools record a reviewer's imported questions as `historical`; the domain's record says what they really are.
- **Which items give the verdict.** Every report tool gates the items whose `split` field is `dev`, and no tool gates another split. Promotion labels each document group `dev` or `test` by a hash of the group (about 70% `dev`). The **verdict population** is therefore the promoted real items with the tool label `dev`. The items with the tool label `test` are filtered into their own file and never sent to the site: they are the **unread reserve** for a later attempt. The words differ from the roles: the verdict items carry the label `dev`, and every record says "verdict population (tool label `dev`)".
- **Roles are kept outside the tools.** The tools have several split rules that do not agree (a hash of the item id, a hash of the document group, the fine-tune export's own document split) and no train value. Each domain keeps one private split record by document group with the roles train, selection and verdict, fixed and hashed before any new item is written. The reviewer writes answerable questions only about verdict-role documents. Fitting (fine-tuning, mined dictionaries, fitted parameters) reads train-role documents only.
- **Why not the machine-drafted golden set.** Gate population `real` counts provenance only; a machine-drafted item stays `claude_draft` or `ragas_generated` after a human approves it, and `rag_eval.ship_check` then answers `not_real_population`. The drafted set selects; it never gives the verdict.
- **Size.** At least 100 items in the verdict population (the `min_items` default of the gate-population contract, not lowered), of which at least 25 are must-refuse items. `ship_check` fails any slice on a mean loss beyond the noise band and has no minimum slice size, so a slice of 25 fails on one lost item. A domain should therefore register few categories, each large: with 51 items in a slice, one net lost item stays inside the band. Because only about 70% of what the reviewer writes gets the label `dev`, the reviewer writes about 1.5 times the wanted count per category.
- **Three kinds of items (DOM-12).** The scorecard reports each kind on its own: the part of authoritative public benchmarks that fits retrieval question answering in the site's languages (or the recorded reason none fits), the domain's own set, and the questions the site must refuse. A public-benchmark item has no provenance value of its own in the item contract; it lives in its own file with its own run, is never counted as real, and is read by a rule on report means. A benchmark is never trained on and never used to select (DOM-13). The must-refuse kind is the slice `category:no_answer` of the real set.
- **Frozen first.** The verdict file, the reserve file and the benchmark file are frozen with their SHA-256 before any arm reads them. No arm, experiment or calibration scores a verdict item before the scorecard.
- **Gate-population file.** Each domain phase keeps its own `GatePopulationConfig` file (`mode: real`, provenances `production`, `human`, `historical`, `min_items: 100`) in its phase directory and passes it with `--gate-population` to `rag_eval.runner score` and `rag_eval.ship_check`. `eval/config/gate-population.json` in the repository is not changed.

## 3. What the scorecard shows

For each arm, overall and per slice, with the paired difference candidate minus reference (b) and its 95% interval where a tool gives one (paired bootstrap, 10,000 resamples, seed registered by the domain phase):

| Block | Rows |
|---|---|
| Retrieval | Recall@5, Recall@10, MRR, all-evidence Recall@10 (paired intervals from the tools); nDCG as a mean (the tools give it no paired statistic) |
| Answer quality and citations | judge faithfulness, answer relevance and context recall as means (the judge has no answer-correctness metric and the tools give no interval for a judge score); invalid-citation rate; share of answers with at least one valid citation |
| Refusal | false-refusal rate (answerable items refused); false-answer rate (must-refuse items answered, which is 1 minus the correct-refusal rate) |
| Latency | p50 and p95 per stage and in total against `eval/config/latency-budgets.json` (text chat; voice where the site offers voice) |
| Cost | per-question cost from `config/rag/price-table.json`; unknown prices read `not_provided` |

## 4. The verdict

Rules registered and pushed before the run by the domain phase (D-37 pattern); the phase names its target metric there.

| Rule | Criterion |
|---|---|
| S-0 before the read | The registered rules and files are unchanged; the verdict and benchmark files have their freeze hashes; the ledger has no line for this registration; every third party of a read arm has the owner's decision for evaluation with real items |
| S-1 same manifest | The real reports carry the same `golden_sha256` (the hash of the harness's derived file) and `golden_filter`, gate population `real`, and the same gated count |
| S-2 target | `python -m rag_eval.ship_check --baseline <reference (b) real report> --candidate <candidate real report> --target <registered metric> --seed <registered> --resamples 10000 --gate-population <domain file>` exits 0: the target's paired 95% interval lies strictly on the improving side of zero, and no metric of any slice (overall, each language, each category, each language pair) has a mean paired difference beyond the noise band of `eval/config/noise.json`. The tool has no minimum slice size. Valid targets are the metrics of the noise file: `recall_at_5`, `recall_at_10`, `mrr`, `correct_refusal_rate`, `false_refusal_rate`, `all_evidence_recall_at_5`, `all_evidence_recall_at_10`, `subq_coverage_at_5`, `subq_coverage_at_10`. nDCG is not one of them |
| S-3 answers | The candidate's mean judge faithfulness and mean answer relevance are not below reference (b)'s beyond the noise band. Its invalid-citation rate is 0 |
| S-4 refusal | The candidate's false-answer rate on the must-refuse items is at most 5%, or not above reference (b)'s beyond the noise band; its false-refusal rate is covered by S-2 |
| S-5 latency | The candidate is within the text-chat budgets at p50 and p95. A wider limit applies only if the owner registered it, as a number, before the read. A latency excess is never accepted after it was seen |
| S-6 one read | Each arm (candidate, reference (b), reference (a)) reads the verdict population once, and the benchmark file once. Every read is one line of `eval/decisions/test-split-ledger.jsonl` (run id, config name, the SHA-256 of the registration file as plan hash, `registered: true`, golden set `private`, split `test`, which is the contract's only value and here means "held-out read") and one line of the phase's own record |
| Benchmark kind | On the benchmark file, the candidate's report means are not below reference (b)'s beyond the noise band; or the kind is recorded as "no fit" with its reason |

**Verdict `better`:** every rule holds. The owner may then decide the candidate as the site's settings (SITE-11).

**Verdict `no_gain`:** anything else, including "no candidate from selection", in which case nothing is read and the real set stays unread. The site ships with a general configuration (the owner chooses reference (b)'s values or the shipped defaults in the decision record) and the verdict is recorded with the failing rule. Nothing is tuned by hand after the result. A new attempt needs a new registration and real items no arm has read: the reserve, and new items from the reviewer.

## 5. Tools, and what they do not cover

Read in source on trunk (the Phase 8.1 research gives file and line for each):

- **The runner for a domain site is the smoke harness**, one invocation per arm: `npx tsx eval/harness/run-smoke.mts --base-url <site> --org <eval organisation> --golden <private file> --run-config <env-less file> --no-gate --out <dir>`. A domain site is multi-tenant, and the eval route refuses a request without an organisation or user scope. A live run refuses a run config with an `env` block and refuses `--embedding-profile`; the arm's values are deployed, and a recorded probe after each redeploy (the effective configuration hash and the stage statuses) proves the deployment state before the full run. Answers come only with `--citations`.
- **`rag_eval.regression run`, `rag_eval.calibrate * --base-url` and `rag_eval.sweep * --base-url` cannot run against a domain site**: they build their own harness command and have no scope flag. The first text of this section named the regression runner as the domain runner; that was wrong. The registration of a domain's arms is its GATES file plus configuration files with their hashes, not a regression plan file.
- `rag_eval.runner score --gate-population`, `rag_eval.paired`, `rag_eval.gate`, `rag_eval.ship_check`: fit as they are, with two facts to plan around. They gate `split: dev` only. `rag_eval.paired` needs a baseline file, built with `rag_eval.baseline record-reports` from three runs of the reference arm, not a second report.
- **Refusal calibration** can be measured without a new run by calling the calibration module's own functions on a run's traces (dev rows fit, test rows check, rows whose split differs from the item-id rule left out and counted). The deployment must have the refusal switch off while the traces are taken.
- **Refusal thresholds are not per site.** The app bundles `eval/config/refusal-thresholds.json` at build time; a cell is keyed by reranker provider, model, query language, pairing and mode. A cell calibrated on one domain's corpus would apply to every deployment with the same reranker and language. Until a capability gives each deployment its own cells (owner decision X1 in `.planning/research/legal/OWNER-STEPS.md`, Part 6), calibration is measured and not applied.
- **The judge** scores faithfulness, answer relevance and context recall. It has no answer-correctness metric, gives no paired interval, and refuses to run when judge and generator are of one model family.
- **Served models.** A live run cannot name an embedding profile per request. An embedder outside the catalog, a model of another dimension than the fine-tune slots, and a reranker outside the fixed list cannot be served by configuration; such a model is compared in memory only.
- **Capability requests (domain-neutral, for Phase 9, not planned here):** a selectable gate split; one document-group split record with a train role accepted by every tool; scope flags on the regression, calibration and sweep tools; per-deployment refusal cells; an item-kind field; a minimum slice size option for `ship_check`; operator-defined embedding profiles and rerankers; paired intervals and an answer-correctness metric for the judge; a backends option for stage B of the release regression. The Medical list is `phases/08.1-medical-site-tuning/08.1-PHASE9-REQUESTS.md`.

## 6. What each domain phase must write before its scorecard runs

1. Both reference files and their hashes; the candidate's file; the env-less runner files; the checksum list.
2. The target metric (one of the valid targets), the seed, the categories the reviewer may use and the slice sizes the real set is written for.
3. The private split record's hash; the verdict file's, the reserve file's and the benchmark file's hashes and counts; the gate-population file.
4. The owner's decision per third party (DOM-08), for evaluation and for customer data.
5. Any latency limit wider than the budgets, as a number.
6. The one-read ledger lines, after the run.
