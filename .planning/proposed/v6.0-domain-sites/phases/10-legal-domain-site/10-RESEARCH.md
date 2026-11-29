# Phase 10: Legal Domain Site - Research (v2)

**Researched:** 2026-11-28, on branch `plan/legal-phase10-v2` at `0d4764a0` (code as merged at `c5308abc`); synthesis and corrections added at `40bda560` after D-52 to D-62 and the three sibling files
**Domain:** evaluation and scorecard machinery of the repository; how site-level arms are run and compared; validation of a live, records-only phase
**Confidence:** HIGH for what the tools do (read in code, with line numbers). MEDIUM for the proposed scorecard route (built from the code, never run). LOW for cost figures.
**Slice:** this file covers the eval machinery. The three sibling files cover resources (see "Resource research (pointers)").

Marks used: **[VERIFIED: path:lines]** read in this session; **[CITED: path]** stated by a repository document; **[ASSUMED]** not confirmed; **U** not confirmed by reading.

## Summary

The verdict tool the decisions name, `rag_eval.ship_check`, can be used for the legal scorecard without editing `eval/config/` or `eval/src/`. It takes a private population file, a noise file and two reports by flag. It has three hard conditions that the current decisions do not yet reflect. First, it only gates items whose `split` field is `dev`: the report contract fixes the gated split to the literal `dev`. Second, it only counts provenance `production`, `human` or `historical`, at least 100 items. Third, it fails on any category slice, however small, that drops more than 0.02 on any of nine metrics.

`rag_eval.regression plan|run|decide` cannot be the scorecard runner for this site. Its `run` step never sends a tenant, and the legal site is multi-tenant, so every request is refused with HTTP 403. Its stage B needs a Weaviate or Qdrant run and has a fixed ablation list. Its `decide` writes the release-defaults record. What Legal reuses from it is the contracts: the plan file and its canonical hash as the registration, the run-config file format, the ledger line format, and the incumbent it loads as the first reference.

The only runner that reaches a tenant of a multi-tenant deployment is `eval/harness/run-smoke.mts` called directly with `--base-url` and `--org`. It applies no split filter, drops the run-config `env` (the deployment's own environment decides), and writes `traces.jsonl`, `run.json` and `report.json`. Each trace carries the deployment's `RAG_*` values and the hash of its prompt, so a record can prove which configuration actually ran. The reports are then re-scored with `rag_eval.runner score --gate-population <file>` and read by `ship_check`.

**Primary recommendation:** plan the scorecard as: registered config files and a plan hash in the phase directory (medical pattern) → one direct `run-smoke.mts --base-url --org` run per arm → `runner score --gate-population` → two `ship_check` reads (legal against each reference) with target `recall_at_10` → ledger lines appended in the `LedgerLine` format and validated before commit. Register in `10-GATES.md` that the real scorecard items carry the tool split `dev` (the only split the tools gate), while "TEST" names the corpus document-group split they are written from. Report the gaps (tenant pass-through, gated split, per-site thresholds, a benchmark provenance, a fixed notice) as generic Phase 9 capabilities; build none of them here.

<user_constraints>
## User Constraints (from CONTEXT.md)

Copied from `10-CONTEXT.md` at commit `40bda560` (decisions D-00 to D-62). Text is verbatim; subsection headings are one level lower.

### Phase boundary

This phase stands up the legal site and measures retrieval on a real legal corpus. It is live and evaluation work: it adds no product code, no migration and no default. Its committed outputs are record files with counts, hashes and metric tables under `eval/reports/phase-10-live/` and the plan summaries. Everything with corpus or question text stays in git-ignored paths, the session scratchpad and the private `eval-artifacts` bucket of the legal project.

The first four waves (plans 10-01 to 10-07) were planned and checked in v1. Later waves (fusion and identifier arm, structure configuration arm, domain binding gate, capability arms after Phase 9, the owner's settings decision, go-live checks) were left to be planned after plan 10-07.

**v2 (owner intent, 2026-11-28).** The legal site is tuned with the legal field's authoritative resources: terminologies and thesauri, the standard legal corpus, public legal benchmarks and legal models. They are used to build (terminology as tenant data, canonical identifiers), to train (fine-tuning on the TRAIN split only), to score (public benchmarks next to the own golden set) and to select (every candidate is an arm against the general default configuration). A legal scorecard against the general default configuration gates go-live. v2 adds plans for these and a final scorecard plan; it keeps the checked plans and their gates G1 to G4 and changes them only where a decision below says so. The phase still adds no product code, no migration and no default.

**Owner decisions already made (2026-11-28, about 22:00Z; they stand and are not reopened):** Italian only; multi-tenant; Micro compute; spend caps of about $32 for the v1 experiments, with every new resource reported separately; the golden-set reviewer is an Italian-reading lawyer and reviews at least 150 items; case law in v1 is the Constitutional Court only.

### Locked Decisions

#### Scope and safety

- **D-00: What this project is.** Legal is a future production site. `myrag-legal` with `myrag-legal-eval` is legal's pre-launch environment; at go-live a clean production project is built by the Phase 8 checklist and this one becomes legal-staging. Test accounts and experiment data are therefore allowed here and are never copied to production. "Eval" in file and project names means evaluation runs, not a throwaway environment.
- **D-01: Projects.** The owner creates `myrag-legal` (Supabase, Pro organisation "ChenGuang's Org", eu-west-1) and `myrag-legal-eval` (Vercel). No session creates, pauses, renames or deletes a project. Production (`ppvywaxrycaxrtrrditl`) and the medical project (`fsgaeysipkukqoocgzbx`) are never read or written; every plan that calls the Management API first checks that the target reference equals the legal reference recorded by plan 10-01 and differs from both of those.
- **D-02: Access route.** The legal database is operated through the Supabase Management API with the proxy-injected token (owner exception, 2026-11-26 12:05Z). Every operation is appended to `eval/reports/phase-10-live/operations.md` (time, method, endpoint kind, purpose, HTTP status; the project reference shown as the first 8 hex characters of its SHA-256) and sent to the orchestrator for the ledger.
- **D-03: No text in git.** Corpus files, converted text, questions, answers and quotes are never committed, on any branch. Committed records hold counts, hashes, identifiers of public acts where needed for the licence note, and metric tables. Scripts and a manifest without the split column go to `ops/orchestrator-briefs` under `eval-legal/`, as the medical ones did; that manifest holds identifiers, hashes and counts. The split assignment stays private (the full manifest is in the private directory and the bucket).
- **D-04: Domain neutrality.** No plan of this phase edits `src/`, `rag-sidecar/`, `eval/src/`, `scripts/`, `tests/`, `config/` or `supabase/`. Rule sets, identifier patterns, attribute schemas and terminology files for the legal tenant are import files kept with the corpus scripts.
- **D-05: No default changes.** The site's switches are environment values of the `myrag-legal-eval` deployment and of the local processes a plan starts. `scripts/init-env.js`, `src/lib/env.ts` and `eval/config/rag-eval-env.json` are not edited.
- **D-06: Italian only.** `RAG_SUPPORTED_LANGUAGES=it`, `RAG_PRIMARY_LANGUAGE=it`, `RAG_QUERY_TRANSLATE=false`, `RAG_LEXICAL_TRANSLATION=false`, `RAG_DOC_TRANSLATION=off` on the site and in every local process.

#### Corpus (plan 10-02)

- **D-07: Sources.** Normattiva open data, EUR-Lex Italian versions, Corte Costituzionale open data, as in `.planning/research/legal/CORPUS.md`. Cassazione and the administrative courts are out of v1 (owner decision of 2026-11-28: case law in v1 is the Constitutional Court only). Gazzetta Ufficiale is out unless D-29 admits it.
- **D-08: Licence first.** The download starts only after the licence wording of each source has been read on the source's own page and saved with the date. A wording that forbids reuse or automated access stops that source and is reported.
- **D-09: Politeness.** Sequential requests, at least 1.0 s apart, generic User-Agent, 90 s timeout, four retries with backoff, stop on HTTP 429 or a firewall refusal. No registration with an email address without the owner.
- **D-10: Conversion outside the repository.** Sources are converted to Markdown by the corpus scripts; the unified pipeline's in-process plain-text parser reads Markdown, so no Docling sidecar and no cloud parser is involved.
- **D-11: Split.** Document groups are assigned to TRAIN 60%, DEV 20%, TEST 20% (seed 42, stratified) before any question is drafted, and the assignment is in the manifest (`.planning/research/legal/GOLDEN-SET.md`, section 2).
- **D-12: Size stop.** If the measured corpus exceeds 20 M tokens the plan stops after the manifest and reports, instead of trimming silently.

#### Experiments and gates

- **D-13: Pre-registration (the D-37 pattern of Phase 4.2 and plan 04.4-24).** The reading rules for every measured step of plans 10-03, 10-05, 10-06 and 10-07 are in `10-GATES.md`, committed and pushed with these plans, before any run exists. A plan only runs its rules. A rule that turns out wrong is changed by a new commit made before the affected run, with the reason; never after seeing the result. A failed rule is recorded as failed.
- **D-14: Spend caps.** In-memory experiment $1; baseline ingest $3; golden drafting $15; exp2 $3; exp3 $10. Each script counts tokens before a paid call and refuses the call that would cross its cap. A cap is raised only by the owner.
- **D-15: TRAIN for the first experiment, DEV for comparisons, TEST once.** Plan 10-03 uses TRAIN groups only. Plan 10-07 reads golden items with `split: dev` only. No plan of these waves reads a `split: test` item's result; the TEST half is for the registered regression of a later wave.
- **D-16: Baseline is the repository as it is.** Plan 10-05 uses no rule set, no attributes, no cleaning, the default profile of the forced doc type (`contract_legal`) and the active default embedding profile, under `RAG_INGEST_PIPELINE=unified`, `RAG_INGEST_ASYNC=on`, `RAG_PIPELINE=v2`.
- **D-17: Versions in the baseline.** Act-as-document: each consolidated version of an act is ingested as a version of the same lineage (same `source_key`), oldest first, so the current version is current. Article-as-document is a later arm.
- **D-18: Activation only through existing gates.** No plan of these waves activates an embedding profile or a binding, changes a language declaration or calibrates a refusal threshold.

#### Golden set (plan 10-06)

- **D-19: Contract unchanged.** Items use the existing `GoldenItem` contract; legal question types are `tags`.
- **D-20: Human review.** At least 150 items are reviewed by an Italian-reading lawyer named by the owner (owner decision of 2026-11-28). Approval is recorded only by the reviewer's own input; no code path or session marks an item human-approved.
- **D-21: Freeze.** v1 is frozen with its SHA-256 before plan 10-07 reads it. A later change is a version bump.

#### Authoritative resources (v2)

- **D-22: Admission rule.** A terminology, corpus, benchmark or model resource is used only when (1) it comes from the body that maintains it or from its authors, (2) its licence or terms were read on that body's own page and the wording is saved with the date, and (3) the wording covers the intended use. Three uses are told apart and each needs cover: `eval` (private evaluation), `train` (fine-tuning data) and `serve` (data shipped in a customer-facing site, such as dictionary entries). A resource whose terms are unclear, or were confirmed only through a secondary source, is not used for that use and is recorded as not used with the reason.
- **D-23: One register.** Every resource has one row in a register kept with the phase records (source page, licence wording, date read, language, size, access route, cost, admitted uses, hash of each file taken). A plan that uses a resource first checks its row.
- **D-24: Nothing in git.** Thesaurus dumps, benchmark files, derived dictionary files, probe sets, training pairs and model weights are never committed, on any branch. They live in the session scratchpad, under `eval/golden/private/legal/` (git-ignored) and in the private `eval-artifacts` bucket of the legal project. The repository gets the register, counts, hashes and metric tables. Build scripts go to `ops/orchestrator-briefs` under `eval-legal/`, as the corpus scripts do (D-03).

#### Terminology and identifiers (v2)

- **D-25: Terminology is tenant data.** The legal dictionary is stored in the Phase 4.1.1 terminology store as data of the legal eval organisation (tenant layer). It is written only through the existing admin import path, so every write is versioned and audited; no session writes the `rag_term_*` tables with SQL. The second, empty organisation of plan 10-05 keeps no dictionary and serves as the isolation check. Which layer the production project uses is decided at go-live (owner decision).
- **D-26: Equivalence only, Italian only.** Imported entries are equivalences inside Italian: a preferred term with its non-preferred terms and synonyms, and an abbreviation with its expansion. Broader, narrower and related terms are never imported as synonyms. No translation pair is imported (D-06).
- **D-27: Selection is registered and fitted on TRAIN.** The rules that select entries from each source (source metadata such as domain and reliability, and occurrence counts) are written in `10-GATES.md` before the build. Occurrence counts come from TRAIN-split documents only. No golden question, no DEV or TEST document and no evaluation result is read when entries are selected.
- **D-28: Terminology arms.** The dictionary is measured as arms on DEV items against the same site without it: query-time expansion (`RAG_TERMINOLOGY`), its dense variant (`RAG_TERMINOLOGY_DENSE`) and the lexical dictionary (`RAG_LEXICAL_DICTIONARY`, after `rag:relex`). Each switch is an environment value of the legal deployment (D-05). A source can be measured alone, so a source that adds nothing is left out.
- **D-29: Gazzetta Ufficiale.** It is re-checked on its own pages by the research. It enters the corpus only under D-22; otherwise it stays out, because Normattiva carries the same acts with structure and validity dates.
- **D-30: Canonical keys are the official identifiers.** The document key of a national act is its URN:NIR as the source gives it, of an EU act its CELEX number with the ELI address as an alias, of a Constitutional Court decision its ECLI. Keys are carried in the corpus side files and imported as document attributes; none is written in the repository. Unit-level keys and their resolution are the proposed capability CAP-C of Phase 9. Until it exists, the document-level keys and the tenant identifier patterns feed the existing identifier index (`RAG_IDENTIFIER_INDEX`, `RAG_IDENTIFIER_FILTER`).
- **D-31: Abbreviation table.** The table of legal abbreviations is built from official drafting and citation rules found by the research, reviewed in full by the lawyer reviewer, and imported as `abbreviation` entries of the dictionary. It is also the seed of the alias table CAP-C would need.

#### Public benchmarks (v2)

- **D-32: Suitability rules come first.** A public set counts as suitable for retrieval question answering only when all of these hold: Italian text; terms read on the primary page allow evaluation use; it has queries with relevance judgements, or questions with an answer key whose supporting text is or can be put in a searchable corpus; it is not only a classification or entity-tagging task. The rules are registered in `10-GATES.md` before any benchmark file is opened. A suitable set enters the public class of the scorecard. An unsuitable set is auxiliary: it may be reported next to a model arm and never decides anything.
- **D-33: Derived probes are named as such.** When a classification set is turned into a retrieval probe (for example known-item or topic retrieval over its documents), the derivation is registered before it is built, the probe is labelled derived in every record, and it measures the retriever stack only (embedding, lexical, fusion, rerank), not site configuration such as chunking rules.
- **D-34: Public dev and public test.** Each public set that is used is divided once into a public-dev part for arm comparisons and a public-test part read only by the scorecard. Where the set ships its own test split, that split is the public-test part. Nothing from a public-test part is used for training, entry selection, prompt writing or tuning.
- **D-35: No overlap with TRAIN.** A corpus document that is also a document of a public dev or test part is never assigned to the TRAIN split and never enters fine-tuning data. The corpus split step applies this rule from the public sets' identifier lists before the split is written.
- **D-36: No circular reading.** An arm built from a resource is not judged on a probe whose queries or labels come from the same resource. Such a cell is recorded as circular and not read.

D-37 is not used in this file, so that "D-37" keeps meaning the pre-registration decision of Phase 4.2 that D-13 follows.

#### Model arms and fine-tuning (v2)

- **D-38: Candidates are chosen by result.** The frozen candidates are the reference `text-embedding-3-small`, `BAAI/bge-m3`, `voyage-law-2` (no Italian claim by its vendor; it is measured), `voyage-4-large`, `Qwen/Qwen3-Embedding` and each Italian legal sentence encoder the research verifies. Masked-language Italian legal encoders are not retrievers and are compared only after fine-tuning (D-40). No candidate is preferred for its name; G1 and G4 rules decide.
- **D-39: Fine-tuning on TRAIN only.** The fine-tune arm uses the Phase 6.1 pipeline as it is on trunk (base models and settings of `eval/config/finetune.json`, unedited), with the legal eval tenant's consent recorded first. Training pairs come only from TRAIN-split document groups. DEV and TEST groups, golden items and every public benchmark document are excluded before query generation; the script asserts the exclusion for each pair and the record gives the counts. A fine-tuned model is first scored in memory on DEV items and on the public-dev parts. It is bound to a slot and re-embedded only if G rules call it worth a database profile, and then only through the existing EMB-05 path (D-18).
- **D-40: Italian legal encoder as a base.** Fine-tuning a base that `eval/config/finetune.json` does not list (an Italian legal encoder) is an optional side arm, in memory only, with scratch scripts and the same TRAIN pairs. It needs the owner's approval of its cost. If it is shown better, serving it is proposed as a normal product plan outside this phase.
- **D-41: Training and serving cost are owner decisions.** Renting a GPU for training and running an endpoint for a fine-tuned model are new resources. Each has its own cap, reported separately from the $32, and is approved before the plan that spends it starts.

#### System prompt (v2)

- **D-42: The legal prompt is deployment configuration and an arm.** The legal system prompt is the `RAG_SYSTEM_PROMPT` value of the legal deployment with `{{context}}` kept; its text is kept outside the repository. It carries the notice that the site gives no legal opinion. It is measured on DEV items against the general prompt on answer-level metrics, and the strict refusal text must stay unchanged. The lawyer reviewer reads the prompt and the notice wording before the arm runs.

#### Scorecard and go-live (v2)

- **D-43: Two references (DOM-02; orchestrator relay of 2026-11-28, about 22:55Z).** The general default configuration is the repository's shipped defaults, the incumbent that `rag_eval.regression` loads, plus only what the site needs to run at all (Italian language settings, deployment mode, keys). It is written down and hashed before any run. General production already runs other values (v2 retrieval, lexical search and a Voyage reranker), so that live configuration is recorded and hashed as the second reference, and for Legal it is the go-live reference: the legal configuration must be shown better than both. The corpus of each arm is built from the same file manifest. The D-16 baseline of plans 10-05 and 10-07 stays the reference of the DEV experiments registered in G1 to G4.
- **D-44: Legal configuration.** After the DEV arms, one record lists the legal configuration: the candidates that their gates selected and the owner accepted (terminology sources, embedding or binding, fusion, reranker, structure rules, prompt). Nothing enters it for another reason.
- **D-45: Scorecard kinds and verdict (DOM-01, DOM-03 to DOM-05, DOM-12).** The scorecard compares the legal configuration with each reference of D-43 on three kinds of items: the public-test parts (D-34) or the recorded reason none fits, the real TEST set of D-49, and the questions the site must refuse. It reports retrieval, answer quality and citations, refusal and latency, overall and per gated slice, with paired differences and 95% intervals. One target metric is registered before the run. The verdict is `better` when the target's paired 95% interval lies above zero and no kind and no gated slice falls beyond the noise band, read by `rag_eval.ship_check` on gate population `real`. Otherwise the verdict is `no_gain`, the site goes live on the reference configuration, and the record says so. Settings are never adjusted by hand after a result was seen; a new attempt is a new registration on real items no arm has read.
- **D-46: Go-live needs the record.** No legal production project is built before a scorecard record exists. The configuration written into the production deployment is the one the record names.
- **D-47: TEST is read by registration only.** The scorecard is a registered regression: its plan is committed and pushed before the run, and each read of a TEST or public-test part is a line in `eval/decisions/test-split-ledger.jsonl`. A real TEST set is read once per registered arm. A later attempt (for example after the Phase 9 capability arms) needs real items that no arm has read (DOM-05), so the reviewer's real set is written in two sealed batches when the owner agrees to the extra work; otherwise a second attempt waits for new items.
- **D-49: The scorecard population is real (DOM-06).** `ship_check` on population `real` counts only items written or labelled by a person through the existing review path. A machine-drafted item does not count, even after review. The lawyer reviewer therefore writes and labels a real set through that path: at least 100 TEST items, 25 of them no-answer, from TEST-split document groups, frozen with a hash before any arm reads them. The machine-drafted golden v1 of plan 10-06 (with its 150 reviewed items) serves selection on DEV and is reported in the scorecard as a second, non-gating table.
- **D-50: Splits follow the tools' hash rule.** The eval harness and `calibrate refusal` keep only items whose `split` equals the tools' own hash of the item id. Relabelling an existing set silently drops items and can leave the calibration holdout empty. Every golden or real item set of this phase therefore assigns item ids so that the tool's hash split agrees with the document-group split, the count kept by the tool is checked against the count written before any run, and a mismatch stops the plan.
- **D-51: Public address (ENV-08; owner decision of about 22:05Z).** The legal site's public address is `rag-leg.laoxiang.app`. It is attached to the pre-launch Vercel project now and re-pointed to the clean production deployment at go-live. `NEXT_PUBLIC_SITE_URL` and the Supabase Auth Site URL and Redirect URLs of the deployment that holds the address follow it.

#### Egress, spend, review (v2)

- **D-48: Data sent to third parties.** Every arm that sends corpus or question text to a vendor (hosted embeddings, rerankers, generation and judging models, query generation for fine-tuning, a rented GPU host) is listed with the vendor's retention terms read on the vendor's own page and with a local alternative. Evaluation runs send public legal text and drafted questions only. Sending real customer questions from the live site is a separate owner decision in the configuration record (D-44); a candidate the owner declines for the live site cannot be part of the legal configuration.

The spend caps of D-14 stand. Each new activity (public probes, terminology arms on the site, fine-tuning, the system prompt arm, the scorecard) has its own cap in `10-GATES.md`, enforced before each paid call, and is listed for the owner as a new resource. The lawyer reviewer's work grows beyond the 150 golden items by the abbreviation table (D-31), a sample of dictionary entries, the prompt and notice (D-42) and, if the owner agrees, a blind sample of scorecard answers; the hours are an owner decision.

#### Decisions after research (v2, 2026-11-28)

These settle what the research found. Where one of them narrows an earlier decision, it says so and it wins.

- **D-52: One codebase (DOM-07; owner confirmation of about 22:25Z).** One shared codebase serves all sites. A site differs only in configuration, data (terminology and rules as tenant data), models, prompts and evaluation. A legal-specific view or workflow, such as an article view, is never built here: it is proposed in `MILESTONE-DELTA.md` as a generic capability behind a per-site switch, or at most a per-domain plugin package, never a code fork.
- **D-53: Scorecard route.** The registered regression runner cannot drive the multi-tenant legal site (its run sends no organisation and the eval route answers 403). The scorecard therefore uses the direct harness with the base URL and the organisation of each arm, then `runner score` with a gate-population file kept in the phase directory, then one `ship_check` read of the legal configuration against each reference. The plan file, the configuration files with their hashes and the ledger line follow the regression tool's contracts and are checked against them by a scratch step; nothing under `eval/config/` or `eval/src/` is edited. Tools that go through the same runner (`calibrate refusal --base-url`, `lexical_compare --base-url`, sweeps) are not used on the site.
- **D-54: Two meanings of "test".** `ship_check` gates only items whose tool split is `dev`. The real set of D-49 is written from TEST-split document groups of the corpus and carries tool split `dev`; it is sealed by its hash and read once per registered arm. `10-GATES.md` registers both vocabularies. Accepting this, or waiting for a tool change, is an owner decision.
- **D-55: Hash split, narrowed (amends D-50).** Item ids can be chosen for golden v1, so D-50 applies to it. The review path assigns its own ids and split to real items, so the real set never passes through a tool that filters by the hash split; it goes through the direct harness only, and the count scored is checked against the count sealed.
- **D-56: Slices and noise band.** `ship_check` fails when any category slice drops by more than the band (0.02 by default), with no minimum slice size. The real set is therefore written in at most three categories of at least 30 items each. Whether to keep 0.02 or register a wider per-site noise file before the run is an owner decision; the band is never changed after a result exists.
- **D-57: Target metric.** The registered target is `recall_at_10`; `mrr` is reported as the higher-power second reading and never replaces the target after the run. Judge scores are report-only, because the Italian judge has no calibration cell.
- **D-58: Reference A may need a probe.** The shipped defaults mean legacy ingestion and legacy retrieval. Before the scorecard is registered, one probe shows whether Reference A can be served for the legal corpus. If it cannot, the owner chooses between a separate legacy ingest and Reference B as the only gate. Each index state lives in its own organisation: a relex or rechunk never runs in an organisation that serves a reference arm.
- **D-59: Each arm proves its configuration.** A live run cannot set `RAG_*` values. Every scored run is accepted only when the switches and the prompt hash recorded in its traces equal the registered configuration file. `RAG_PRE_CONTEXT` stays unset on the legal deployment, because it overrides `RAG_SYSTEM_PROMPT`.
- **D-60: Fine-tuning route (amends D-39).** The pipeline's own split is not the corpus split, so a scratch step writes a TRAIN-only bundle with its own manifest before query generation, and asserts for every chunk that its document group is TRAIN and is on no public list. The repository's `eval/config/finetune.json` stays unedited, but it cannot start a real run (null prices, a generator setting the provider refuses), so a scratch configuration file passed with `--config` is registered with its hash before the first paid call. The run is staged (pilot, then a sample, then the full TRAIN set only if the sample is shown better). Constitutional Court text is kept out of training pairs (share-alike). A frozen `Qwen/Qwen3-Embedding-0.6B` arm is the paired reference of the fine-tuned model. Binding and activation gates accept only `human` or `production` items, so their evidence comes from real items, never from golden v1.
- **D-61: Public benchmarks, as found.** JuriFindIT is a real Italian legal retrieval set, but its licence is non-commercial share-alike: it is not admitted until its authors give written permission (owner decision). Its documents, which include the Constitution and the four codes, are reserved as never TRAIN now, so the option stays open; plan 10-02's Tier A list is adjusted to keep three large TRAIN acts outside that list, and plan 10-03 draws its subset from the TRAIN acts that remain. Until permission, the public kind of the scorecard is the derived summary-to-act probe on EUR-Lex-Sum alone (EU law, document level, retriever stack only), and the record says so. The MultiEURLEX descriptor probe is reported only. LEXTREME tasks and exam sets are not used. Gazzetta Ufficiale is admitted by its wording and not used. Cassazione is not admitted.

- **D-62: Terminology, as found (narrows D-25 to D-31).** EuroVoc (CC BY 4.0) and the IATE download file are admitted for all three uses; the IATE website and search API are not. The IATE export needs an EU Login account, so the owner makes it once. TESEO is left out: its open dataset has no equivalence relation and its browser forbids derivative works. No official abbreviation table exists and the drafting circulars ban abbreviations, so the lawyer reviewer writes the table, with the official full citation form as the canonical side. An abbreviation made only of single letters cannot be imported as a variant; the tenant-data workaround (the abbreviation as the canonical side of an `equivalent` entry) is used for the `RAG_TERMINOLOGY` arm only and kept out of the dense arm, and the clean fix is proposed for Phase 9. The import is the admin import route with the token of an admin of the eval organisation, dry run first, inside its row and size limits; an import is undone by a `replace` import of the prior export. `RAG_TERMINOLOGY` needs `RAG_LEXICAL_SEARCH=true`, and the dictionary's load time is measured against the chat stage timeout before the arm is read. The identifier index arm runs first; the identifier filter arm runs only behind a registered false-refusal gate on `norm_reference` items, because in strict mode an identifier absent from the tenant refuses the question.

#### Plan structure (v2)

Plans 10-01 to 10-07 keep their numbers, waves and gates. v2 amends them only for: owner decisions already made and the new ones (10-01), the public-benchmark overlap rule in the split step (10-02, D-35), and references to the new records. New plans are appended from 10-08. The capability arms of Phase 9 are planned when Phase 9 is planned; their reading rules are registered now, and the tenant files they need (identifier patterns, alias seed) are prepared by this phase.

### Claude's Discretion

- Script structure, file names inside the scratch directories, the exact stratification cells when a cell is empty, and the wording of record files.

### Deferred Ideas (OUT OF SCOPE)

- Docling sidecar hosting (not needed: Markdown input).
- The capability arms (after Phase 9) and the go-live itself (Phase 8 checklist): later waves. v2 plans the terminology, public benchmark, model and prompt arms, the configuration record and the scorecard.
- Phase 9 capabilities.
- Finance.
- The legal production project and the go-live itself (Phase 8 checklist, later wave).
- `myrag-staging`: does not exist yet (no staging database has been created) and is not used by these waves; they run on the legal pre-launch project.
</user_constraints>

<phase_requirements>
## Phase Requirements

Ids: SITE-01 to SITE-12 are in the proposed `REQUIREMENTS.md`. DOM-01 to DOM-14 and ENV-08 are on branch `plan/v6-domain-tuning` (read with `git show`). SITE-13 to SITE-16 are provisional numbers proposed by this revision for the four legal-specific additions; the milestone session owns the final numbers.

| ID | Description (short) | Research support |
|----|---------------------|------------------|
| SITE-01 to SITE-08, SITE-10 | Projects, database, site, corpus, split, first experiment, baseline ingest, golden set, failure report | Plans 10-01 to 10-07 stand. v2 effects found here: item ids of golden v1 must follow the hash rule (Finding 2.4, D-50); `native_review` decides which golden items count in gated means (Finding 2.6) |
| SITE-09 | Each arm against registered gates on DEV; TEST read once per registered regression and logged | Findings 2, 3, 4: the direct harness route, `phase_compare` schema 3 for paired arm tables, the order of rebuilds, per-request overrides that avoid redeploys |
| SITE-11 | Owner decides settings from the record | Finding 6.8: the configuration record and its hashes; `effective_config` proves what ran |
| SITE-12 | Go-live checks | Finding 5 (notice text has no existing mechanism); D-51 settings in Finding 4.6 |
| SITE-13 (provisional) | Legal terminology as tenant data (D-25 to D-28, D-31) | Finding 4: `RAG_TERMINOLOGY` is query-side; `RAG_LEXICAL_DICTIONARY` needs `rag:relex`; refusal cells go stale. Entry sources: `TERMINOLOGY.md` |
| SITE-14 (provisional) | Legal public benchmark scoring (D-32 to D-36, D-61) | Finding 6.4: no provenance value fits a public item; scored by scratch scripts, shown as its own table. Sets and rule text: `BENCHMARKS.md` C.2 to C.6; synthesis R1 to R3 |
| SITE-15 (provisional) | Legal model arms, fine-tuning on TRAIN only (D-38 to D-41, D-60) | Finding 3 and Pitfall 6: `profile_compare`, `binding_compare`, binding evidence accepts `production` and `human` only, embedding profile cannot be chosen per request on a live site. Candidates, step order and rule text: `MODELS.md` 8 to 10; synthesis R2, R3 |
| SITE-16 (provisional) | Legal system prompt (D-42) | Finding 5 |
| DOM-01, DOM-04, DOM-05 | Scorecard on the same frozen manifest; `better` by `ship_check` on population `real`; `no_gain` ships the reference | Findings 1.4, 1.5, 6 |
| DOM-02 | General default configuration recorded and hashed; production's values as a second reference | Findings 1.2, 1.3, 6.1 |
| DOM-03 | Retrieval, answers and citations, refusal, latency, per gated slice, paired with intervals | Findings 1.6, 2.5, 2.7: which of these exist as report fields and which do not |
| DOM-06 | Real population written or labelled by a trained reader through the review path | Finding 6.3 (exact route and sizing) |
| DOM-07 | No domain string in code; gaps become generic capabilities | "Generic capabilities for MILESTONE-DELTA" |
| DOM-08, DOM-10 | Egress register, licence register | Validation Architecture (line checks); content from the sibling files |
| DOM-11, DOM-12 | Resources as arms; three kinds of items | Findings 4, 6.2, 6.4 |
| DOM-13 | TRAIN only | Finding 6.3 (no real TEST item is read before the scorecard); terminology selection and fine-tuning rules stay in D-27, D-39 |
| DOM-14 | Spend caps | Finding 2.8 (cost estimates) |
| DOM-09 | Re-read after go-live | Out of this phase's waves; the record format of Finding 6.8 supports it |
| ENV-08 | Public address `rag-leg.laoxiang.app` | Finding 4.6 |
</phase_requirements>

## Architectural Responsibility Map

This phase adds no product code. "Tier" here means where a responsibility lives during the phase.

| Capability | Primary tier | Secondary tier | Rationale |
|------------|--------------|----------------|-----------|
| Which configuration an arm runs | Deployment process environment (Vercel project, or a local app process) | Registered config file in the phase directory | A live run drops the run-config `env`; the server's own `RAG_*` values decide [VERIFIED: eval/harness/run-smoke.mts:201-203] |
| Which index an arm reads | Database, per organisation (tenant) | Per-request `organization_id` | The eval route scopes by `options.organization_id` [VERIFIED: src/app/api/internal/rag/run/route.ts:724-731] |
| Tenant data (rules, attributes, terminology, identifier patterns) | Database, legal organisation only | Private import files | D-25, D-04; written through admin routes and report-first commands |
| Running items and collecting traces | Operator session (`run-smoke.mts`) | Eval route `/api/internal/rag/run` | Shared secret plus allowed scopes [VERIFIED: src/lib/rag-eval/auth.ts:18-74] |
| Scoring, pairing, verdict | Operator session (`rag_eval.runner`, `phase_compare`, `ship_check`) | — | Pure functions over report files |
| Item text, traces, reports | Git-ignored `eval/golden/private/legal/`, `eval/out/`, private bucket | — | D-03, D-24; both paths are ignored [VERIFIED: .gitignore:73-74] |
| Registration and records | Git: phase directory, `eval/reports/phase-10-live/`, `eval/decisions/test-split-ledger.jsonl` | — | Counts, hashes and metric tables only |

## Standard Stack

No package is installed by this phase. Everything below is already in the repository at `c5308abc`.

### Core

| Tool | Location | Purpose | Why it is the one to use |
|------|----------|---------|--------------------------|
| `run-smoke.mts` | `eval/harness/run-smoke.mts` | Runs a golden file against a deployment, writes traces, manifest and report | The only runner that accepts `--org` / `--user` [VERIFIED: eval/harness/run-smoke.mts:59-60, 223-228] |
| `rag_eval.runner score` | `eval/src/rag_eval/runner.py` | Re-scores traces into a report under a chosen population file | `--gate-population <path>` [VERIFIED: eval/src/rag_eval/runner.py:213-219] |
| `rag_eval.ship_check` | `eval/src/rag_eval/ship_check.py` | The verdict: target interval above zero, no slice beyond the band | Named by D-45 and DOM-04 |
| `rag_eval.phase_compare` (schema 3) | `eval/src/rag_eval/phase_compare.py` | Paired on-minus-off tables between two existing reports, with custom item groups | Reads any report pair and a spec at any path [VERIFIED: eval/src/rag_eval/phase_compare.py:3029-3048] |
| `rag_eval.review_queue promote-db` | `eval/src/rag_eval/review_queue.py` | Turns reviewer-labelled items into the private real set | The only path that yields real provenance |
| `rag_eval.judge.run` | `eval/src/rag_eval/judge/run.py` | Faithfulness, answer relevance, context recall | Answer-quality block of DOM-03 |
| Contracts `RegressionPlan`, `RegressionRunConfig`, `LedgerLine` | `rag-sidecar/.../contracts/release.py`, `eval/src/rag_eval/regression.py` | Registration hash, config format, ledger line format | Medical precedent uses the same |

### Not usable on this site as built

| Tool | Why |
|------|-----|
| `rag_eval.regression run --base-url` | Sends no tenant: HTTP 403 on a multi-tenant deployment (Finding 1.1) |
| `rag_eval.calibrate refusal --base-url`, `rag_eval.lexical_compare --base-url`, `rag_eval.sweep *` on a live site | They call `run_harness`, which also sends no tenant [VERIFIED: eval/src/rag_eval/harness_runner.py:168-191; eval/src/rag_eval/calibrate/refusal.py:1412-1417] |
| `eval/harness/run-nightly.mts` | Has no `--base-url` option; it answers in process on the fixture database (options read at lines 190-204 of the file) |

**Environment note:** in this research session `node_modules/` and `eval/.venv` are absent. An executor needs `npm ci` and `uv sync --directory eval` (and the sidecar project) before any tool runs. These install the repository's own lockfiles; no new package.

## Package Legitimacy Audit

Not applicable: this phase installs no external package into the repository. Scratch virtual environments of the executor stay under threat T-10-SC of the existing plans.

## Findings

### 1. Registered regression and ship check

**1.1 The three steps and why `run` does not fit this site.**

- `plan --stage a|b --split dev|test --out <file>` writes a `RegressionPlan` [VERIFIED: eval/src/rag_eval/regression.py:1363-1392]. The CLI allows stage A only on `dev` and stage B only on `test` [VERIFIED: eval/src/rag_eval/regression.py:1372-1386]. Stage A is every embedding profile times every reranker on pgvector, and it turns `RAG_PIPELINE=v2` on only for a non-legacy profile [VERIFIED: eval/src/rag_eval/regression.py:327-339]. Stage B is the incumbent, the top two stage-A combinations on three backends, 17 fixed ablations and a confirmatory run [VERIFIED: eval/src/rag_eval/regression.py:157-175, 379-416].
- `run --plan <file> --golden <file> [--base-url <url> --interactive-env] [--extra-config <file>] [--rerun <name>] [--reason <text>] [--runs-dir <dir>] [--ledger <file>]` executes each registered config through `run-smoke.mts` [VERIFIED: eval/src/rag_eval/regression.py:1395-1424, 1525-1535]. A live run must pass `--interactive-env`: the tool prints each config's environment and waits for the operator to redeploy [VERIFIED: eval/src/rag_eval/regression.py:1298-1315, 1399-1400].
- `decide --plan <file>` for stage A writes a ranking (`StageADecision`); for stage B it writes the release-defaults record, by default to `eval/config/release-defaults.json`, plus `eval/decisions/defaults-<date>.md` [VERIFIED: eval/src/rag_eval/regression.py:90, 1427-1462]. It adds cost, latency and per-language blocks and refuses a record that leaves a language below the incumbent (`language_below_baseline`) [VERIFIED: eval/src/rag_eval/regression.py:969-994, 1085-1106]. Unknown prices read `not_provided`, unrecorded quantities `not_measured` [CITED: README_RAG_PIPELINE.md, "Decision-record numbers"].

Why it cannot run the legal scorecard:

1. **No tenant.** The subprocess argv is `npx tsx eval/harness/run-smoke.mts --run-config … --golden … --no-gate --out … [--embedding-profile …] --base-url …` with no `--org` or `--user` [VERIFIED: eval/src/rag_eval/regression.py:1280-1289]. In multi-tenant mode the eval route answers 403 `Scope required: set options.organization_id or options.user_id` [VERIFIED: src/lib/rag-eval/auth.ts:64-74]. The legal site is multi-tenant (owner decision). The medical plans use `regression run --base-url`; whether the medical site is multi-tenant was not confirmed (U). If it is, the same refusal applies there.
2. **Stage B shape.** It raises without an external-backend run [VERIFIED: eval/src/rag_eval/regression.py:621-622], and it checks that the incumbent run equals the Phase 4.1 decision [VERIFIED: eval/src/rag_eval/regression.py:957-966].
3. **Hash split filter.** `run` keeps only items whose `split` equals a hash of the id (Finding 2.4).
4. **Embedding profile.** A config with a non-legacy `overrides.embedding_profile` adds `--embedding-profile`, which `run-smoke.mts` refuses together with `--base-url` [VERIFIED: eval/src/rag_eval/regression.py:1281-1283; eval/harness/run-smoke.mts:190-193]. On a live site the profile is whatever the database has active.
5. **Retrieval only.** It never asks for answers on a live run, so no judge input exists [VERIFIED: eval/src/rag_eval/regression.py:1280-1287; eval/harness/run-eval.mts:99-123].

A hand-written stage-A plan (any config list) is accepted by `run`, because `run` only validates the file against the contract [VERIFIED: eval/src/rag_eval/regression.py:1341-1343; rag-sidecar/src/rag_sidecar/contracts/release.py:68-96]. That is the medical `dev-ladder-plan.json` pattern. On a single-tenant deployment it works; on this one, point 1 stops it.

**1.2 What a registered plan file contains and where it lives.** `RegressionPlan`: `schema_version`, `stage`, `split`, `primary_metric`, `configs` (each `name`, `env`, `overrides`), `incumbent_config`, `gated_slice_prefixes`, `alpha`, `min_gate_n`, `test_split_budget`, `created_at` [VERIFIED: rag-sidecar/src/rag_sidecar/contracts/release.py:62-96]. Its registration hash is `canonical_sha256()`: SHA-256 of the JSON with sorted keys and compact separators [VERIFIED: rag-sidecar/src/rag_sidecar/contracts/release.py:98-102]. One config hashes the same way (`config_sha256`) [VERIFIED: eval/src/rag_eval/regression.py:258-260]. The path is free: fixtures keep theirs in `eval/decisions/`; the medical precedent keeps plan and config files under its phase directory `configs/`. Legal does the same. A dev-split plan must have `test_split_budget: 0` [VERIFIED: rag-sidecar/src/rag_sidecar/contracts/release.py:94-95].

**1.3 The incumbent, which is the first reference of D-43.** `load_incumbent()` returns `SHIPPED_DEFAULTS`, overlaid with the five Phase 4.1 values only if that decision has status `flip` [VERIFIED: eval/src/rag_eval/regression.py:293-312]. That decision is `not_flipped` [CITED: AGENTS.md, section 6, Hybrid retrieval], so the incumbent is `SHIPPED_DEFAULTS` as written. The values, verbatim [VERIFIED: eval/src/rag_eval/regression.py:119-139]:

```
"RAG_PIPELINE": "legacy", "RAG_LEXICAL_SEARCH": "false", "RAG_RERANKER": "none", "RAG_REFUSAL_THRESHOLD": "false",
"RAG_REFUSAL_FLOOR": "similarity", "RAG_CONTEXT_EDGE_ORDER": "false", "RAG_CONTEXT_COMPRESSION": "false",
"RAG_PARENT_CHILD": "false", "RAG_HNSW_ITERATIVE_SCAN": "off", "RAG_LEXICAL_TRANSLATION": "false",
"RAG_QUERY_LAYER": "false", "RAG_QUERY_FRAMEWORK": "llamaindex", "RAG_QUERY_HYDE": "false", "RAG_CITATIONS": "false",
"RAG_GROUNDEDNESS": "false", "RAG_CONTEXT_TAGGING": "false", "RAG_INJECTION_CHECK": "off",
"RAG_INGEST_PIPELINE": "legacy", "RAG_EMBEDDING_PROFILES": "off"
```

The medical `configs/m0-default.json` is exactly these 19 values plus `RAG_BEHAVIOR_MODE=strict`; Legal can copy it byte for byte. Two consequences for planning:

- The first reference uses **legacy ingestion and legacy retrieval**. It is not the D-16 baseline of plans 10-05 and 10-07 (unified ingestion, v2). D-43 says so; the plans must not treat the two as one arm.
- Whether legacy retrieval can answer from chunks written by the unified pipeline was not confirmed (U; see Open Questions 1). If it cannot, the first reference needs its own ingest through the legacy writers.

**1.4 How a test-split read is logged.** `record_use` appends one `LedgerLine` before each run, only when `plan.split == "test"` [VERIFIED: eval/src/rag_eval/regression.py:780-794]. Fields: `run_id` (`<plan sha first 12>-<config>-<n>`), `config_name`, `plan_sha256`, `used_at`, `registered`, `reason` (required when unregistered, 10 to 500 characters), `golden_set` (`fixtures` or `private`), `split` (`test` only) [VERIFIED: eval/src/rag_eval/regression.py:213-220; rag-sidecar/src/rag_sidecar/contracts/release.py:105-121]. The committed ledger has 26 lines, all `golden_set: fixtures`. Every later `regression run` or `decide` parses every line and stops on an invalid one [VERIFIED: eval/src/rag_eval/regression.py:720-731]. Since `run` cannot be used here, the legal lines are appended by a scratch step and must validate against `LedgerLine` before commit (Pitfall 9).

**1.5 "Real population", and what can be supplied without editing files.**

- Population mode is a file: `GatePopulationConfig` with `mode` (`legacy` or `real`), `provenances` and `min_items` [VERIFIED: rag-sidecar/src/rag_sidecar/contracts/feedback_loop.py:637-642]. The committed file says `"mode": "legacy"`, `"min_items": 100`, provenances `"production"`, `"human"`, `"historical"` [VERIFIED: eval/config/gate-population.json:1-9].
- A provenance can only be real if it is one of `RealProvenance = Literal["production", "human", "historical"]` [VERIFIED: rag-sidecar/src/rag_sidecar/contracts/feedback_loop.py:99]. The item contract's values are `"synthetic_fixture", "claude_draft", "ragas_generated", "human", "production", "historical", "paraphrased"` [VERIFIED: rag-sidecar/src/rag_sidecar/contracts/golden.py:62-64]. A machine-drafted item is `claude_draft` and no review step changes it. This grounds D-49.
- In `real` mode the gated items are those of the gated split with a real provenance and `review_status: approved`; fewer than `min_items` raises `real_set_too_small` and no report is written (exit 3) [VERIFIED: eval/src/rag_eval/metrics.py:525-540; eval/src/rag_eval/runner.py:158-165].
- **Supplied by flag, no file edit:** `runner score --gate-population <path>` [VERIFIED: eval/src/rag_eval/runner.py:147-151, 213-219]; `ship_check --gate-population <path> --noise <path> --out <path>` [VERIFIED: eval/src/rag_eval/ship_check.py:173-182]; `run-smoke.mts --golden <path> --run-config <path> --out <path>`; `phase_compare --spec <path> --runs <path> --out <path>`. Paths may be absolute or repository-relative [VERIFIED: eval/src/rag_eval/paths.py:6-8]. No environment variable selects any of them.
- **Not supplied by flag:** `run-smoke.mts` scores its own report with the committed population file, because it calls `runner score` without `--gate-population` [VERIFIED: eval/harness/run-smoke.mts:340-351]. So every harness report is `all` or `production`, and the real report is made by a second `runner score` call on the same traces.
- **The gated split is the literal `dev`.** `GoldenFilter.gate_split: Literal["dev"]` in the contract [VERIFIED: rag-sidecar/src/rag_sidecar/contracts/eval_run.py:467-469] and `gate_split: 'dev'` in the harness [VERIFIED: eval/harness/run-eval.mts:803-810]. `ship_check` reads `baseline.golden_filter.gate_split` and gates only items whose `split` equals it [VERIFIED: eval/src/rag_eval/ship_check.py:126-134; eval/src/rag_eval/metrics.py:543-562]. An item with `split: test` is never gated by `ship_check`, and a real-mode score of a file that holds only `split: test` items fails with `real_set_too_small`. This contradicts a literal reading of D-45, D-47 and D-49 ("the real TEST set … read by `ship_check`"). See Finding 6.2 for the way through and Open Questions 2.

**1.6 Noise band, `ship_check` requirements, target names.**

- Noise file: `"floor": 0.02`, `"k": 3`, nine metrics with directions [VERIFIED: eval/config/noise.json:1-25]. In the regression rules the band is `max(k × spread, floor)` [VERIFIED: eval/src/rag_eval/regression_rules.py:141-142]; spread is the sample standard deviation of a metric over the runs of a recorded baseline (`stdev_ddof1`) [VERIFIED: eval/src/rag_eval/baseline.py:43-52, 120]. `ship_check` and `phase_compare` schema 3 compare two single runs, so their band is the floor alone, 0.02 [VERIFIED: eval/src/rag_eval/ship_check.py:7-9, 142; eval/src/rag_eval/phase_compare.py:2852].
- `ship_check` requires of its two reports: both `gate_population == "real"` (else `not_real_population`); equal `golden_sha256` and `golden_filter` (else `manifest_mismatch`); the same gated item ids (else `item_set_mismatch`, or `no_gated_items`) [VERIFIED: eval/src/rag_eval/ship_check.py:98-134]. `golden_sha256` is the hash of the golden file the harness was given, so both arms must be run from the same file.
- Slice check: for every slice in `overall`, `language:<code>`, `category:<name>` and `pair:<a>-<b>`, and every one of the nine metrics, the mean paired difference must not fall beyond the floor [VERIFIED: eval/src/rag_eval/ship_check.py:136-147; eval/src/rag_eval/paired.py:115-123]. There is **no minimum slice size** and it does not use the `gated_slice_prefixes` of the noise file. `regression`'s own slice gate has `min_gate_n` [VERIFIED: eval/src/rag_eval/regression_rules.py:201-224]; `ship_check` does not.
- Target: must be a key of `noise.metrics` [VERIFIED: eval/src/rag_eval/ship_check.py:96-97]. Valid values today: `recall_at_5`, `recall_at_10`, `mrr`, `correct_refusal_rate`, `false_refusal_rate`, `all_evidence_recall_at_5`, `all_evidence_recall_at_10`, `subq_coverage_at_5`, `subq_coverage_at_10`. The last four exist only on items with `sub_questions` [VERIFIED: eval/src/rag_eval/paired.py:23-59]. The interval is a percentile paired bootstrap of the per-item difference with `--seed` (default 0) and `--resamples` (default 10000) [VERIFIED: eval/src/rag_eval/ship_check.py:38-39, 149-160; eval/src/rag_eval/paired.py:86-90].
- Per-item values: on an answerable item `recall_at_k = spans_hit_at_k / span_count`, `mrr = 1 / first_hit_rank`, `false_refusal_rate` is 1 when refused; on a no-answer item only `correct_refusal_rate` is set [VERIFIED: eval/src/rag_eval/paired.py:43-59]. All nine are retrieval and refusal-decision values. **No judge metric and no citation metric is a valid target.**
- The result file must be written under `eval/golden/private/` [VERIFIED: eval/src/rag_eval/ship_check.py:184-188]. It holds hashes, codes and numbers only [VERIFIED: rag-sidecar/src/rag_sidecar/contracts/feedback_loop.py:650-677].

**1.7 Other gates.** `rag_eval.gate` compares a report with a recorded baseline inside the band and, with `--gates`, adds the absolute rules of `eval/config/quality-gates.json` (strict false-answer ceiling 0.05, false-refusal ceiling 0.25, `no_answer_share_min` 0.15, judge floors faithfulness 0.85 and answer relevance 0.75 for the nightly role) [VERIFIED: eval/config/quality-gates.json, read by script]. A live run needs `--baseline <live baseline>` or `--no-gate` [VERIFIED: eval/harness/run-smoke.mts:253-256]. For this phase: always `--no-gate` on the harness, and use the absolute rules in report mode only, as SITE text already says. `eval/config/release-gate.json` lists `ship_check` as one required part of the commit status `rag-release-gate`; that status concerns trunk releases, not a domain site.

### 2. Running the harness against the legal site

**2.1 Pointing a run at a deployment.** `npx tsx eval/harness/run-smoke.mts --base-url <url> --org <organisation uuid> --golden <file> --no-gate --out <dir> [--run-config <file>] [--citations] [--groundedness] [--max-results N] [--rag-mode strict|balanced] [--include-drafts]` [VERIFIED: eval/harness/run-smoke.mts:44-81]. The harness posts each item to `/api/internal/rag/run` with header `x-rag-eval-secret` from its own `RAG_EVAL_SECRET` [VERIFIED: eval/harness/run-eval.mts:1061-1087]. The deployment needs `RAG_EVAL_ENDPOINT_ENABLED=true` (when `NODE_ENV` is production), a `RAG_EVAL_SECRET` of at least 32 characters, and `RAG_EVAL_ALLOWED_SCOPES` holding `org:<uuid>` for each organisation an arm reads [VERIFIED: src/lib/rag-eval/auth.ts:18-74; src/lib/env.ts:169-171]. The URL must be https, or plain http on `localhost`, `127.0.0.1` or `[::1]` [VERIFIED: eval/harness/run-eval.mts:818-828]. There is no direct-to-database mode for a live corpus: without `--base-url` the harness builds its own in-process fixture database.

**2.2 How a run sets `RAG_*` switches.** It does not, on a live site. A run-config with a non-empty `env` is refused with `--base-url` [VERIFIED: eval/harness/run-smoke.mts:201-203]; the Python wrappers empty it [VERIFIED: eval/src/rag_eval/harness_runner.py:122-123]. The deployment's process environment decides. Each trace records what the server actually used: `effective_config.rag_env` holds every set `RAG_*` and `NEXT_PUBLIC_RAG_*` value except sensitive names and prompt variables, and `effective_config.rag_prompt_sha256` holds the SHA-256 of each prompt variable [VERIFIED: src/lib/rag-eval/trace.ts:34-63; rag-sidecar/src/rag_sidecar/contracts/eval_run.py:239-246]. A variable that is not set does not appear. This is the proof an arm ran its registered configuration.

**2.3 Two configurations on one deployment without a redeploy.** Possible only for what a request can carry:

| Per request (no redeploy) | How |
|---|---|
| Tenant, and so the index | `--org <uuid>` |
| `candidate_pool_size`, `rerank_input_cap`, `final_top_k`, `rrf_k`, `leg_weights`, `rerank_model`, `chunking_profile_by_doc_type`, `backend`, `table_lookup`, `diversity`, `dup_cluster` | run-config `overrides` → `retrieval_overrides` [VERIFIED: rag-sidecar/src/rag_sidecar/contracts/retrieval.py:204-220, fields listed by grep; eval/harness/run-eval.mts, `runConfig.overrides`] |
| Behaviour mode | `--rag-mode` |
| Answers with citations or groundedness | `--citations`, `--groundedness` |
| Result cap | `--max-results` |

`chunking_profile_by_doc_type` matters: a rule-set chunking profile built side by side with `npm run rag:rechunk` can be compared with the active profile in the same organisation, on the same deployment, without activating it. Whether an inactive profile is served through this override on a live site was not run (U; the override exists in the contract).

Every `RAG_*` switch needs another process. Two routes:

- **Local app processes** (recommended for DEV arms). Start the app locally with the arm's process environment against the legal database, as plan 10-05 already does, and pass `--base-url http://localhost:<port>`. Two ports give two configurations side by side. Latency from a local process is not the site's latency.
- **Redeploy the Vercel project** per arm (needed for the scorecard's latency block and for the configuration that goes live). One harness invocation per arm; before each, read one probe trace and compare `effective_config.rag_env` with the registered file (the medical plan check, warning 8, found that an early confirm scores the old environment).

**2.4 Where the golden set is read from, and the split rule (D-50).** `--golden <path>`; the default is the committed fixture file. Private sets live under `eval/golden/private/` (git-ignored); `promote-db` writes `eval/golden/private/domain/<tenant hash>/golden.jsonl` unless `--out-dir` names another private directory [VERIFIED: eval/src/rag_eval/review_queue.py:569-571].

The split rule, exactly:

```python
def assign_split(item_id: str) -> str:
    bucket = int(hashlib.sha256(item_id.encode()).hexdigest()[:8], 16) % 100
    return "dev" if bucket < 70 else "test"
```
[VERIFIED: eval/src/rag_eval/split.py:16-18]

Who applies it:

| Reader | Rule | Effect on a mismatching item |
|---|---|---|
| `golden_for_splits` (used by `regression run`, `run_harness`, `lexical_compare`, `live_rerank_probe`) | keeps an item only if `assign_split(item.id) == item.split and item.split in wanted` [VERIFIED: eval/src/rag_eval/harness_runner.py:67-83] | dropped silently |
| `calibrate refusal` | `split_mismatch` exclusion; dev fit needs `item.split == "dev"` and hash `dev`; the holdout reads `split: test` rows only [VERIFIED: eval/src/rag_eval/calibrate/refusal.py:352-355, 852, 931, 1031] | dropped; an all-dev file has no holdout |
| sweeps (`retrieval`, `chunking`, `output_cap`) | refuse a file with any item that is not dev by both field and hash (lines 246, 291, 283 of the three files, by grep) | error |
| `run-smoke.mts` called directly | none: it scores every approved item of the file [VERIFIED: eval/harness/run-eval.mts:1040-1051] | kept |
| `runner score`, `ship_check`, `paired`, `gate` | gate items whose field `split` is `dev`; the hash is not consulted [VERIFIED: eval/src/rag_eval/metrics.py:543-562, 606] | a `test` item is scored but not gated |

There is a second, different rule for sets made by `promote-db`: the split comes from the **document group**, `assign_group_split(smallest document key)`, same 70/30 hash but over the gold document's UUID, or over `item:<id>` for an item with no evidence [VERIFIED: eval/src/rag_eval/split.py:83-101, 183-238]. Its item id is `prod-<language>-<first 12 hex of sha256(review item id)>` [VERIFIED: eval/src/rag_eval/review_queue.py:434-435, 482-483]. So for a promoted set the item-id hash and the split agree only by chance (about 0.7 × 0.7 + 0.3 × 0.3 = 58% of items). This answers the point the medical plan check left open: `promote-db` splits do **not** agree with `assign_split`, and a promoted set must never be passed through `golden_for_splits` or `calibrate refusal`.

How ids are assigned so that the tool split agrees with the document-group split:

- **Sets this phase builds itself (golden v1, public probes turned into items):** the id is free text matching `^[a-z0-9][a-z0-9._-]{2,63}$` [VERIFIED: rag-sidecar/src/rag_sidecar/contracts/golden.py:59]. At the freeze, each item gets `<prefix>-<serial>-<salt>` with the smallest salt for which `assign_split(id)` equals the wanted split. About 1.4 tries for `dev`, 3.3 for `test`. The salt choice reads no result.
- **Sets `promote-db` builds (the real set):** ids cannot be chosen. Do not route the set through a hash-filtering tool; run it with `run-smoke.mts` directly.
- **Check before any run:** count the items written; count the items for which `assign_split(id) == split`; for a harness run compare with `itemCount` in the harness output line `wrote N trace(s)` and with the length of `report.items`. A difference stops the plan (D-50).

**2.5 What the report holds (DOM-03).** Per item and per slice: `recall_at_5`, `recall_at_10`, `mrr`, `correct_refusal_rate`, `false_refusal_rate`; `ndcg_at_context_k` (binary nDCG over the chunks sent to the model, not nDCG@10) [VERIFIED: eval/src/rag_eval/ndcg.py:12-24]; with answers also `false_answer_rate`, `invalid_citation_rate`, `citation_coverage`; stage latency p50 and p95 and `pre_generation` latency (field names read in `rag-sidecar/src/rag_sidecar/contracts/report.py` by grep, lines 54, 130-134, 349-379). Slices: overall, language, category, language pair, doc type, question kind, provenance, split. **Not in any report:** `doc@1`, `unit@10`, `version@1`, `ref_exact@1`, Recall@50, AUROC. Those metrics of `EMBEDDING-EVAL.md` exist only in the scratch scripts of plans 10-03 and 10-07.

A gold span is hit when a retrieved chunk has the same document name (case-folded) and its normalised text contains the normalised quote [VERIFIED: eval/src/rag_eval/matching.py:11-17]. The document id is not compared. So arms with separate indexes score against the same gold spans as long as document names are equal, and a quote that crosses a chunk boundary can never be hit.

**2.6 Which golden items count in gated means.** An Italian item whose `native_review.origin` is `machine_translated` or `llm_drafted` counts only when `native_review.status` is `approved`; an item without `native_review` counts [VERIFIED: eval/src/rag_eval/native_review.py:24-36]. Approval needs `reviewer` and `reviewed_at` [VERIFIED: rag-sidecar/src/rag_sidecar/contracts/golden.py:113-125] and is only ever read by code. Plan 10-06 must choose one of two honest settings and record it: (a) set `native_review` on all 600 items, `approved` only from the lawyer's marks: gated means of golden v1 are then the reviewed items alone, which gives D-45's "human-reviewed items shown alone" directly, with about 75 items per half; or (b) leave it unset: all items count and the reviewed subset is shown through an id marker and a `phase_compare` item group. Recommendation: (a) for the TEST half's scorecard table, and encode type and review marker in the id in both cases.

**2.7 The judge, and Italian.** `python -m rag_eval.judge.run --traces <file> --golden <file> --manifest <run.json> --out <dir> [--config <judge.json>] [--calibration <file>]` [VERIFIED: eval/src/rag_eval/judge/run.py:411-419]. It scores `faithfulness`, `answer_relevance` and `context_recall` with two libraries, DeepEval and Ragas [VERIFIED: eval/src/rag_eval/judge/run.py:40-41]. The pinned judge is `openai/gpt-5-mini` through OpenRouter, temperature 0, concurrency 12, with `text-embedding-3-small` for the relevance metric (`eval/config/judge.json`, read by `cat`). The judge family must differ from the generator's and must not be Claude [VERIFIED: eval/src/rag_eval/judge/config.py:91-105]. There is **no answer-correctness metric**: the regression's `judge_answer_correctness` is the mean of faithfulness and answer relevance per item [VERIFIED: eval/src/rag_eval/regression.py:115, 432-439].

Italian: `eval/config/judge-calibration.json` has zero cells (read by script). Without a calibration file the tool prints that judge metrics are report-only [VERIFIED: eval/src/rag_eval/judge/run.py:57]. Calibrating a language needs human labels: `min_labels_per_language` 100, seed 50, accuracy floor 0.8, kappa floor 0.6 (`eval/config/quality-gates.json`, `judge` block). So for this phase judge numbers on Italian answers are report-only unless the lawyer labels about 100 answers and `rag_eval.judge_calibration` is run; that is reviewer hours and an owner decision. `rag_eval.online_judge` scores a 20% sample of production traces with a second judge (`google/gemini-3.8-flash`); it is for live monitoring, not for this scorecard.

A live run answers only when `--citations` or `--groundedness` is passed: answers are requested when one of them is set [VERIFIED: eval/harness/run-eval.mts:99-123, 1266-1275]. `--citations` asks the route for cited answers on both arms alike. The generator is the deployment's default model, or `anthropic/claude-sonnet-4.5` when none is marked default [VERIFIED: src/lib/rag-eval/answer.ts:28, 137-155].

**2.8 Cost per item.** The repository holds no price for reranking or generation (`config/rag/price-table.json`: `rerank:voyage`, `rerank:cohere`, `generation:input`, `generation:output` all `usd: null`). So these are estimates.

| Part | Basis | Per item | 300 items × 2 configurations |
|---|---|---|---|
| Retrieval only (query embedding, plus a hosted rerank on the arm that has one) | embedding $0.02 per 1 M tokens [VERIFIED: config/rag/price-table.json, entry `embedding:openai-3-small-1536`]; rerank about 50 chunks × 400 tokens [ASSUMED] at $0.05 per 1 M tokens for Voyage `rerank-3` [CITED: .planning/research/legal/MODELS.md, section 8, vendor page read there] | under $0.002 | under $1 |
| Generation | about 6,500 input tokens (context budget 6000 [VERIFIED: src/lib/env.ts:191]) and 400 output tokens at Sonnet-class prices of $3 and $15 per 1 M [ASSUMED] | about $0.026 | about $15 |
| Judging | the repository's own note: about $10 to $20 for about 355 judged cases and 3,500 to 4,000 judge calls [CITED: .planning/quick/261128-sex-release-gate-judge-speed/] | $0.03 to $0.06 per judged case | $14 to $34 (refused and no-answer items are not judged, so near the lower end) |
| **End to end** | | **about $0.06 to $0.09** | **about $30 to $50** |

For the real set of D-49 (about 145 items, three arms): retrieval-only under $1; with answers and judging about $20 to $35. A smaller generator cuts the generation line by a factor of ten or more. Recommended caps for `10-GATES.md`: scorecard retrieval pass $2; scorecard answer and judge pass $40; each DEV answer-level arm (300 items, two configurations) $50, or run answer-level arms on a seeded 100-item subset for about $17.

### 3. Comparison and gate tools for the arms

| Tool | What it needs | Private golden and spec? | Use here |
|---|---|---|---|
| `phase_compare` schema 2 | A spec with `runs`, each a fixture mode and switches; it runs the in-process fixture harness | The spec path is free, but the runs are fixture runs | Not for a live corpus |
| `phase_compare` schema 3 (`--spec --runs --out`) | Spec: `phase` (digits, for example `"10"`), `noise` (path), `live_checks` (for example `"10-12"`), `item_groups` (name → regex on item id), `arms` (each `name`, `switch`, `off`, `on`, `side`, `judged`, `description`); `--runs` maps each arm to an off and an on `report.json` [VERIFIED: eval/src/rag_eval/phase_compare.py:2656-2702, 3029-3048] | Yes: spec, runs file, reports and output are all paths | **The DEV arm table.** Paired differences with intervals for `recall_at_5`, `recall_at_10`, `mrr`, `correct_refusal_rate`, `false_refusal_rate` on overall, language, category and each item group; every item of the slice is shown, only items that count in gated slices can fail an arm [VERIFIED: eval/src/rag_eval/phase_compare.py:2640, 2764-2774, 2834-2852]. An arm names one `RAG_*` switch; for a multi-switch configuration name the leading switch and describe the rest |
| `rag_eval.paired --report --baseline --noise --out` | A recorded `Baseline` with per-item rows | Yes | Only if a baseline is recorded; `phase_compare` schema 3 is simpler |
| `profile_compare` (`eval/harness/run-profile-compare.mts`, `profile_compare_cli`) | Reports of the active and the target profile, pre-migration metadata, a backfill run id | Its harness runs fixtures; a fixture run gives no verdict and `rag:embedding record-evidence` refuses it as `fixture_evidence` [CITED: AGENTS.md, section 6, BGE-M3] | The EMB-05 evidence path for a global profile; real-item reports must come from live runs |
| `binding_compare` (`binding_compare_cli`, `eval/harness/binding-compare-live.mts`) | `--doc-type`, `--baseline-profile`, `--baseline`, `--control`, `--candidate <profile>=<report>`, `--golden`, `--noise`, `--reembed-run`, `--hashes-json`, `--catalog-json` [VERIFIED: eval/src/rag_eval/binding_compare_cli.py:51-68] | Yes (paths) | The Phase 3.1.1 binding gate for `voyage-law-2` or a fine-tuned slot; needs at least 30 real items of the doc type [CITED: .planning/research/legal/EMBEDDING-EVAL.md, section 5]. The live script was not read (U) |
| `lexical_compare` | `--golden`, `--out`, and `--from-reports <dir>` or `--base-url --arm` [VERIFIED: eval/src/rag_eval/lexical_compare.py:582-594] | Private golden yes | `--base-url` goes through `golden_for_splits` and sends no tenant: not on this site. `--from-reports` over reports made by direct harness runs was not confirmed (U) |
| `failure_report --since` | Run directories under `eval/golden/private/runs` and the review queue [VERIFIED: eval/src/rag_eval/failure_report.py:352-354] | Private by design | Counts, ids and hashes for the scorecard record's failure section |
| `calibrate refusal` | `--run-config` with a reranker and `overrides.rerank_model`, `--golden`, `--base-url`, `--out`; forces `RAG_REFUSAL_THRESHOLD` off and raises if the gate decided [VERIFIED: eval/src/rag_eval/calibrate/refusal.py:994-1007, 1067-1073; eval/src/rag_eval/calibrate/__main__.py:244-249] | Private golden yes | Blocked on this site (no tenant). And its result could not be applied anyway: see Finding 4.4 |

### 4. The two references and the legal configuration in concrete switches

**4.1 Reference A (general default, DOM-02).** The 19 values of Finding 1.3 plus `RAG_BEHAVIOR_MODE=strict`. Under `RAG_PIPELINE=legacy` no language setting is read [CITED: AGENTS.md, section 6, Language support]. Hash: SHA-256 of the config file, and `config_sha256` of its content.

**4.2 Reference B (general production's live configuration, go-live reference for Legal).** v2 retrieval, lexical search and a Voyage reranker, per the orchestrator's relay in D-43. The exact values must come from the owner (the sessions do not read production). The medical file `m4v-voyage-rerank-ts.json` shows the shape: `RAG_PIPELINE=v2`, `RAG_LEXICAL_SEARCH=true`, `RAG_LEXICAL_SCORING=ts_rank_cd`, `RAG_RERANKER=voyage`, `overrides.rerank_model`, Italian language settings. Whether production uses `bm25`, which rerank model and tier, and which refusal floor are owner inputs (Open Questions 3).

**4.3 The legal configuration (D-44): switches, side, and what each needs first.** Sides are from `config/rag/settings-classification.json` (read by script; each row is `{"name", "side", "mechanism"}`).

| Arm of the brief | Switches | Side | Needs first |
|---|---|---|---|
| Lexical search | `RAG_PIPELINE=v2`, `RAG_LEXICAL_SEARCH=true` | query | Italian language settings set |
| BM25 scoring | `RAG_LEXICAL_SCORING=bm25` (`RAG_LEXICAL_BM25_K1`, `RAG_LEXICAL_BM25_B`) | query | `npm run rag:lexstats -- enable --tenant <key>` then `check`; without ready statistics the leg falls back to `ts_rank_cd` and the stage records `lexical_stats_unavailable` |
| Italian stemming | `RAG_LEXICAL_STEM_IT=true` | ingestion (`relex`) | `npm run rag:relex -- --tenant <key>`; effective lexical version 2 → 4 |
| Lexical dictionary | `RAG_LEXICAL_DICTIONARY=true` | ingestion (`relex`) | terminology imported first; `rag:relex -- --tenant <key> --stale-dictionary` after dictionary changes; version 3, or 5 with stemming |
| Terminology expansion | `RAG_TERMINOLOGY=true`, `RAG_TERMINOLOGY_DENSE=true` | query | import through `/api/rag/admin/terminology` (versioned, audited), dry run first; `RAG_LEXICAL_SEARCH=true`; dictionary load time measured against the stage timeout (D-62; `TERMINOLOGY.md` 3.1, 8) |
| Identifier index and filter | `RAG_IDENTIFIER_INDEX=true` (ingestion, `reindex_identifiers`), `RAG_IDENTIFIER_FILTER=true` (query) | both | tenant identifier patterns saved; `npm run rag:identifiers`, again after `rag:rechunk` and after pattern changes. The filter arm runs only behind the false-refusal gate on `norm_reference` items: in strict mode an asked identifier absent from the tenant refuses the question (D-62; `TERMINOLOGY.md` 6.4) |
| Section rules | `RAG_SECTION_RULES=on` | ingestion (`rechunk`) | `npm run rag:rules -- import --tenant <key> --actor <uuid> --file <path> --dry-run`, then `--apply`; needs `RAG_INGEST_PIPELINE=unified` |
| Attributes and header | `RAG_DOC_ATTRIBUTES=true` (query), `RAG_ATTRIBUTE_HEADER=true` (ingestion, `rechunk`), `RAG_ATTRIBUTE_FILTER` (query, needs v2) | both | `npm run rag:attributes -- --tenant <key> --import <file>` (no rebuild); the header is a side-by-side rechunk |
| Parent-child | `RAG_PARENT_CHILD=true` | query | a chunking profile that writes parents (U: which profiles do) |
| Reranker | `RAG_RERANKER=voyage|cohere|local_bm25|auto`, `RAG_RERANK_TIER_CHAT`, `overrides.rerank_model` | query | vendor key on the deployment; egress row (DOM-08) |
| Refusal threshold | `RAG_REFUSAL_THRESHOLD=true`, `RAG_REFUSAL_FLOOR` | query | a calibrated live cell, which this site cannot get (4.4) |
| Domain embedding binding | `RAG_EMBEDDING_PROFILES=on`, `RAG_DOMAIN_EMBEDDINGS=on` | both (`reembed`) | scoped re-embed, comparison evidence with real items, activation through `npm run rag:embedding`; D-18 |
| Version scope, effective dates | `RAG_VERSION_SCOPE=true` (needs lexical search for history), `RAG_EFFECTIVE_DATES=true` | query | validity dates on documents; `retrievalFilters.versions` per request |
| System prompt | `RAG_SYSTEM_PROMPT` | query | Finding 5 |

**4.4 Refusal thresholds cannot be per site.** The app imports `eval/config/refusal-thresholds.json` at build time [VERIFIED: src/lib/rag/refusal/thresholds.ts:1]. Only `calibrate refusal --write-thresholds` writes it, into `eval/config/`, which this phase may not edit. A cell is keyed by reranker provider, model, query language, pairing and mode, and carries `tokenizer_version` and `rerank_text_version`. So the legal configuration cannot contain a calibrated rerank threshold. It keeps the similarity floor. A threshold can be fitted and reported from the traces of a harness run by a scratch script, never applied. This is the medical owner decision X1; option (b) there is the generic capability listed below.

**4.5 Order that avoids rebuilding twice.** Use one organisation per index state (4.7). In the legal organisation:

1. Import tenant data, report first: rule set, attributes, identifier patterns, terminology.
2. Decide rule set, attribute header and boilerplate cleaning together, then cut once: `npm run rag:rechunk -- --profile <id>` with the ingestion-side switches set in the command's process.
3. Decide stemming and lexical dictionary together, then `npm run rag:relex -- --tenant <key>` once. Relex runs over chunks, so after step 2.
4. `npm run rag:identifiers` (after rechunk).
5. `npm run rag:lexstats -- enable --tenant <key>`, then `check`.
6. Embedding candidates: `npm run rag:reembed -- --profile <id>` or the scoped binding re-embed, after the chunks are final.
7. Query-side arms (BM25 parameters, reranker, terminology expansion, identifier filter, attribute filter, parent-child, version scope) need no rebuild; run them as environment-only arms.
8. Any threshold fit comes last: a lexical switch change makes cells of another tokenizer version stale.

Whether `rag:rechunk` also writes vectors for a candidate embedding profile, and so whether steps 2 and 6 can be swapped, was not confirmed (U).

**4.6 Public address (D-51, ENV-08).** Settings that follow `NEXT_PUBLIC_SITE_URL`:

- Auth: `siteUrl = env.NEXT_PUBLIC_SITE_URL || window.location.origin` [VERIFIED: src/lib/supabase-auth.ts:5]; sign-up redirect `${env.NEXT_PUBLIC_SITE_URL}/auth/callback` [VERIFIED: src/app/auth/signup/page.tsx:68]. The Supabase Auth Site URL and Redirect URLs must list `https://rag-leg.laoxiang.app` (OWNER-STEPS step 4 still names the `vercel.app` host).
- Link allowlist: the host of `NEXT_PUBLIC_SITE_URL` is always in the output link allowlist [VERIFIED: src/lib/rag/security/link-allowlist.ts:4; src/lib/rag/generation/answer-turn.ts:411-418]. It only matters with `RAG_OUTPUT_GUARD` or `RAG_INGEST_LINK_CHECK` on.
- Organisation invite links [VERIFIED: src/app/api/organizations/[id]/invites/route.ts:258]; the referer header of query-LLM calls (`src/lib/rag/query/llm.ts:66-67`).
- `NEXT_PUBLIC_*` values are inlined at build time, so a change needs a rebuild and redeploy.
- The harness `--base-url` may be either host; record which one, because `effective_config` does not include the site URL.

**4.7 One organisation per index state.** Relex, rechunk activation and identifier indexing change stored data for the whole tenant. If the references and the legal configuration shared one organisation, a reference run after `rag:relex` with stemming would search lexical text built for another tokenizer version. So: organisation R holds the reference index (unified baseline of plan 10-05, never rebuilt), organisation L holds the legal index, and reference A gets its own organisation only if legacy retrieval cannot read R (Open Questions 1). The empty organisation of plan 10-05 stays the isolation check. All are built from the same file manifest, so document names match. Each added organisation multiplies stored chunks and vectors on Micro compute; plan 10-05 records the database size and the plan must project it before the second ingest.

### 5. System prompt arm (D-42)

- **Storage and reading.** `RAG_SYSTEM_PROMPT` is an environment value [VERIFIED: src/lib/env.ts:143]. The eval route and the chat route read it the same way: if `RAG_PRE_CONTEXT` or `RAG_POST_CONTEXT` is set they win and the template is `pre + "\n\nContext:\n{{context}}\n\n" + post`; otherwise `RAG_SYSTEM_PROMPT` with literal `\n` turned into newlines; then the placeholder is ensured [VERIFIED: src/lib/rag-eval/answer.ts:95-110; src/app/api/chat/route.ts:2476-2483 by grep]. So a deployment that has `RAG_PRE_CONTEXT` or `RAG_POST_CONTEXT` set ignores `RAG_SYSTEM_PROMPT`. The Config UI route `/api/config/rag-prompt` reads the three variables with `safeDecodeURIComponent` and splits around `{{context}}` (`src/app/api/config/rag-prompt/route.ts`, lines 32-101 by grep): it handles URL-encoded values. `node scripts/rag/decode-rag-prompt.js` prints the decoded prompt from `.env.local`. On Vercel the value is entered directly; keep it one line with `\n` escapes.
- **What must not change.** The `{{context}}` placeholder. The strict refusal is produced before generation and is not model text, so a prompt cannot alter it. Its text comes from the registry key `notices.no_information` (Italian text at `config/rag/language-packs.json:584`) when `RAG_REGISTRY_TEXTS=true`, else from today's English text. The arm's check is therefore: on no-answer items the refusal outcome and text are equal in both prompt runs.
- **Proof of which prompt ran.** `effective_config.rag_prompt_sha256` in every trace (Finding 2.2). Register the SHA-256 of the legal prompt text; compare.
- **Measuring.** Answer-level only: both runs with `--citations`, then `judge.run`, then a paired table. Retrieval metrics must be identical between the two prompt runs; that identity is itself a check.
- **A fixed notice outside the model's answer.** None exists. The registry `notices` keys are `no_information`, `no_information_web`, `kb_unavailable`, `answer_truncated`, `link_removed`, `credential_request_blocked`, `credential_request_warning`, `not_confirmed`, `uncited`, `calc_corrected`, `calc_not_verified`, `document_updated_or_removed` [VERIFIED: config/rag/language-packs.json:583-595, key names read by grep]. The only fixed site text is the welcome text (`NEXT_PUBLIC_WELCOME_TEXT`, `scripts/init-env.js:249`), shown on the start screen, not with answers. A notice written into the prompt is model output and can be dropped or reworded. See the generic capability below.

### 6. Scorecard design

**6.1 The three configurations.** Reference A (Finding 4.1), Reference B (4.2), Legal (D-44 record). Each is one `RegressionRunConfig` file under `configs/` in the phase directory, registered by a hand-written plan file whose canonical hash is recorded, as in the medical `configs/` directory. Legal must be shown better than A and than B: two `ship_check` reads, both must pass.

**6.2 Two vocabularies, registered up front.** "TRAIN, DEV, TEST" in D-11 is the **corpus split** of document groups. `dev` and `test` in an item's `split` field is the **tool split**. The tools gate `dev` only (Finding 1.5). The design that satisfies both the decisions and the code:

| Set | Corpus split it is written from | Tool split of its items | Read by |
|---|---|---|---|
| Golden v1, DEV half | DEV | `dev`, ids hashed to `dev` | arms, selection |
| Golden v1, TEST half | TEST | `test`, ids hashed to `test` | once, as the second, non-gating scorecard table |
| Real scorecard set | TEST | `dev` (the gated split) | once per registered arm, by the scorecard |
| Real items that land in tool split `test` | TEST | `test` | scored and reported, not gated by `ship_check` |

`10-GATES.md` should state this mapping in one table, so that "TEST is read by registration only" keeps its meaning (corpus TEST documents, sealed items) while the files carry what the tools need. If the owner prefers the files to say `test`, the tools must change first (generic capability 2).

One file rule follows from `runner score`: when a document-group `split-manifest.json` sits next to the golden file, every id of that manifest must be in the file, or scoring stops with "the golden file lacks items its split manifest froze" [VERIFIED: eval/src/rag_eval/runner.py:38-52, 119-132]. So score the promoted set as a whole from its own directory, and keep any filtered copy in another directory.

**6.3 The real set route (D-49, DOM-06), step by step.**

1. Deployment switches for the review path: `RAG_DOMAIN_EXPERT_REVIEW=true`; the lawyer's account granted as domain expert of the labelling organisation through `/api/rag/admin/domain-experts` (nobody is an expert implicitly in multi-tenant mode) [CITED: AGENTS.md, section 6, Feedback loop].
2. The lawyer writes a question file (one column `question`). `npm run rag:questions-import -- --tenant o:<organisation uuid> --file <path.csv> --dry-run`, then without `--dry-run` [VERIFIED: src/lib/rag/monitor/questions-import-cli.ts:25, usage line]. Items are masked, deduplicated and get provenance `historical` [CITED: AGENTS.md, section 6, Gates and monitoring]; the import code itself was not read beyond its usage and guard lines (U). The command does nothing while `RAG_DOMAIN_EXPERT_REVIEW` is off (line 100 of the same file).
3. The lawyer labels each item in the review panel: triage `golden`, personal-data check, answerable or not, category, expected answer, evidence spans (chunk and quote).
4. `python -m rag_eval.review_queue promote-db --tenant o:<uuid> --base-url <site> --out-dir eval/golden/private/legal/real` with an admin token in `RAG_ADMIN_BEARER` [VERIFIED: eval/src/rag_eval/review_queue.py:37, 557-644]. It refuses the whole batch if any line is not triaged golden with the personal-data check, still changes under masking, has an unverifiable quote or is a near-duplicate [VERIFIED: eval/src/rag_eval/review_queue.py:527-554, 608-612]. It writes `golden.jsonl` and a document-group `split-manifest.json`, and marks the items exported.
5. Result per item: `review_status: approved`; provenance `historical` because the source is `historical` [VERIFIED: eval/src/rag_eval/review_queue.py:500-504]; id `prod-it-<12 hex>`; split from the document-group hash.

Sizing, so that at least 100 gated items with at least 25 no-answer exist:

- Answerable items take the split of their gold document: `dev` when `int(sha256(lower(document uuid))[:8], 16) % 100 < 70`. After the reference index exists, a read-only query lists the corpus-TEST documents; a scratch step marks those that hash to `dev`. The lawyer writes answerable questions only about those documents (a "writable list"; about 70% of TEST documents). An item citing two documents joins their groups and takes the hash of the smaller key, so both must be on the list.
- A no-answer item has no evidence; its group key is `item:<its id>`, so it lands `dev` with probability 0.7 independently. 45 written give about 31 (25 or more with probability about 0.98) [ASSUMED: binomial arithmetic]. The count is known as soon as the review item ids exist, before labelling.
- Target for the lawyer: 115 answerable on the writable list and 45 no-answer, about 160 items. This is more than the 100 of D-49 and is reviewer hours (owner decision).
- Evidence is labelled on one organisation's chunks. Label on the reference organisation R, keep quotes to one sentence, and before the freeze count per arm how many quotes fit inside a single chunk of that arm's index (a read of chunk text, not of any result). Report the counts; drop nothing.
- Freeze: SHA-256 of `golden.jsonl` and of `split-manifest.json`, counts per split and category, before any arm reads an item.

An alternative that forces every item to `dev` by pre-writing `group_assignments` in the private `split-manifest.json` follows from `plan_group_splits` [VERIFIED: eval/src/rag_eval/split.py:206-217] but was never run and bends a freeze file into an input (U). The writable list is the safer plan.

**6.4 The three kinds of items (DOM-12, D-45).**

| Kind | Items | How it is scored | Gating |
|---|---|---|---|
| Real set | D-49 items, tool split `dev` | harness → `runner score --gate-population` → `ship_check` | **gates** |
| Refusal | the no-answer items inside the real set: slice `category:no_answer`, metric `correct_refusal_rate` | same reports; `ship_check` checks the slice | **gates** (inside `ship_check`) |
| Public-test parts | probe S on the EUR-Lex-Sum test part (188 queries; EU law, document level, retriever stack only); JuriFindIT only after the authors' written permission; probe T reported only (D-61) | scratch scripts in memory, same paired bootstrap (seed 20261128, 10,000 resamples), as exp1 to exp3 | own table; read by the registered GP rule, not by `ship_check` (see R3, conflict 3) |
| Golden v1 TEST half | machine-drafted, reviewed subset shown alone | harness → `phase_compare` schema 3 with item groups | **non-gating** (D-49) |

Why public items stay outside the harness: their documents are usually not the site corpus, and no provenance value fits them. `human` would make them count as real, against D-49; every other value misdescribes them. If a public set's documents are in the corpus (D-35 keeps them out of TRAIN), its items can be written as `GoldenItem` lines and run through the harness for a `phase_compare` table, with a provenance the record explains. A derived probe (D-33) measures the retriever stack only and stays scratch.

**6.5 Target metric.** Candidates are the nine names of Finding 1.6. Recommendation: **`recall_at_10`**. It is the medical scorecard's registered target, it is in DOM-03, it is defined on every answerable item, and it measures what the generator can see. Register the expectation with it: with about 100 answerable gated items, a paired difference under roughly 8 points will read `no_gain` [CITED: 10-GATES.md, expectation under G1, same arithmetic]. Against Reference B, which already has lexical search and a reranker, that is a high bar. `mrr` is the alternative with more statistical power (it moves when the right chunk rises inside the top 10); the owner may prefer it, but only one target is registered. `correct_refusal_rate` has only about 30 items and should not be the target. Judge and citation numbers cannot be the target (Finding 1.6); they are rule S-3 of `DOMAIN-SCORECARD.md`, report-only for Italian until the judge is calibrated.

**6.6 The noise band and its consequence.** Band 0.02, the `floor` of `eval/config/noise.json` at the recorded commit. `ship_check` applies it to every category slice with no minimum size. In a slice of n items one flipped item moves a mean by 1/n, so any slice under 50 items fails on one net lost item. The lawyer chooses each item's category in the review panel. Therefore register a composition rule for the real set: at most three categories among the gated items (for example `general`, `exact_term`, `no_answer`), each with at least 30 items, and state the remaining risk of a chance `no_gain`. Legal question types go in tags or in a spreadsheet column, not in the category. A wider band is possible without touching `eval/config/` (`ship_check --noise <phase file>`), but it departs from the medical rule S-2 and is an owner decision made before the run.

Live runs are not exactly repeatable (approximate index search, hosted rerankers). Before the scorecard, run Reference B twice on the golden v1 DEV half and record the paired differences between the two runs: a measured run-to-run noise, reported next to the verdict. It changes no band unless registered.

**6.7 The exact commands (per arm, then the verdict).**

```bash
# 0. Registration checks (read-only): plan hash, config hashes, golden hashes, kept counts.
# 1. One retrieval run per arm, deployment carrying that arm's environment:
RAG_EVAL_SECRET=… npx tsx eval/harness/run-smoke.mts \
  --base-url https://<site> --org <organisation uuid of the arm's index> \
  --golden eval/golden/private/legal/real/golden.jsonl \
  --run-config <scratch copy of configs/<arm>.json with "env": {}> \
  --no-gate --out eval/golden/private/legal/scorecard/<arm>
# 2. Check effective_config.rag_env and rag_prompt_sha256 of the first trace against the registered file.
# 3. Real-population report from the same traces:
uv run --directory eval python -m rag_eval.runner score \
  --traces <out>/traces.jsonl --golden eval/golden/private/legal/real/golden.jsonl \
  --manifest <out>/run.json --out <out>/real \
  --gate-population .planning/…/10-legal-domain-site/configs/gate-population.legal.json
# 4. Verdict, once against each reference:
uv run --directory eval python -m rag_eval.ship_check \
  --baseline <reference>/real/report.json --candidate <legal>/real/report.json \
  --target recall_at_10 --seed 20261128 --resamples 10000 \
  --gate-population <same file> \
  --out eval/golden/private/legal/ship/ship-check-<reference>.json
# 5. Answer pass (S-3): the same run with --citations into another out dir, then
uv run --directory eval python -m rag_eval.judge.run --traces … --golden … --manifest … --out …
# 6. Non-gating table on golden v1 TEST and per-type tables:
uv run --directory eval python -m rag_eval.phase_compare --spec <phase dir>/configs/scorecard-arms.json \
  --runs <private runs.json> --out eval/golden/private/legal/scorecard/compare
```

Notes. Both arms must be given the same golden file path content, or `manifest_mismatch` follows. The run-config handed to a live run must have an empty `env`; the registered file keeps its `env` as the record of what the deployment must carry. `ship_check` exit 0 is pass, 1 is fail with reason codes, 2 is an input error, 6 is a non-private output path [VERIFIED: eval/src/rag_eval/ship_check.py:37, 184-225].

**6.8 Records written.**

| Record | Where | Content |
|---|---|---|
| Registration | `10-GATES.md` section for the scorecard, `configs/*.json`, plan file | arms, target, seed, band, composition rule, vocabulary table, caps; committed and pushed before the run |
| Configuration record (D-44) | `eval/reports/phase-10-live/configuration.md` | each selected candidate with its gate reading and the owner's acceptance; the three config hashes; tenant-data file hashes; egress decision per vendor |
| Scorecard record | `eval/reports/phase-10-live/scorecard.md` | per kind and per arm tables, paired differences and intervals, both `ship_check` results (hashes, reasons), judge block marked report-only, latency, cost, verdict `better` or `no_gain` |
| Ledger | `eval/decisions/test-split-ledger.jsonl` | one line per arm's read of sealed TEST items: `run_id`, `config_name`, `plan_sha256` (the plan file's canonical hash), `used_at`, `registered: true`, `golden_set: "private"`, `split: "test"` |
| Private | `eval/golden/private/legal/…`, private bucket | traces, reports, ship-check results, judge outputs |

Ledger lines: one per gated arm on the real set (three), plus one per arm for the golden v1 TEST half if that table is produced (three more). The `split: "test"` of a ledger line means the sealed corpus-TEST items; the record says so.

**6.9 Spend cap.** Scorecard total $45: retrieval pass $2, answer and judge pass $40, slack $3 (Finding 2.8). Reported to the owner as a new resource, separate from the $32.

**6.10 On `no_gain`.** The record states the failing rule and its numbers. The site goes live on the reference configuration: for Legal that is Reference B (D-43 names production's configuration the go-live reference), unless the owner decides Reference A. Nothing is tuned after the result. A second attempt needs a new registration and real items no arm has read: a second batch of questions that stays with the owner, unimported, until that registration exists (D-47). The read items move to selection use.

**6.11 What the existing tools cover, and what needs a scratch step.**

| Need | Covered by | Scratch step outside the repository |
|---|---|---|
| Run an arm on a tenant | `run-smoke.mts --org` | a loop over arms; the probe-trace check of `effective_config` |
| Real-population report | `runner score --gate-population` | — |
| Verdict | `ship_check` | — |
| Paired tables with intervals | `phase_compare` schema 3 | the spec and runs file |
| Ledger lines | `LedgerLine` contract | appending and validating the lines |
| Public-benchmark tables | — | in-memory scoring scripts (as exp1 to exp3) |
| Threshold fit | `calibrate refusal` (blocked here) | a fit from traces, report only |
| Id assignment by hash | `assign_split` (imported, not edited) | the salt loop and the kept-count check |
| nDCG@10, `version@1`, `ref_exact@1` | — | scratch metrics from `traces.jsonl` |

## Generic capabilities for MILESTONE-DELTA (Phase 9 candidates; none is built here)

These eight come from the eval machinery. The complete list, merged with the siblings' proposals and D-52, is in "Resource research (pointers)", R6.

1. **Tenant pass-through for the eval tools.** `rag_eval.regression run`, `run_harness` and the tools on top of it (`calibrate refusal`, `lexical_compare`, sweeps) accept an organisation or user id and forward it to the harness, so they work on a multi-tenant deployment.
2. **A selectable gated split.** The report contract's gated split admits `test`, the harness and `runner score` take it as an option, and `ship_check` follows it, so a sealed test set is gated under its own name.
3. **A registered config list for the regression.** A plan mode that runs a named list of configurations and decides by the ship rule, without external backends and without the fixed ablation list (the medical scorecard document proposes the same).
4. **A minimum slice size in the ship rule.** `ship_check` reports, but does not fail on, slices below a registered size, as the regression's slice gate already does.
5. **A calibration set per deployment.** Refusal threshold cells read from a named set chosen by a switch (default: today's bundled file), so two sites with the same reranker and language do not share a cell (medical decision X1, option b).
6. **A provenance for public benchmark items**, never counted as real, with its own report table.
7. **A site notice.** One fixed text per language, per deployment, shown with every knowledge-base answer by the interface and appended by the channel senders, never produced by the model; off by default; the text is deployment or tenant data.
8. **Answers on live regression runs** (an option to request answers and attach a judge report), so the answer-quality block needs no second manual pass.

## Architecture Patterns

### System architecture: one scorecard arm

```
 registered config file (phase dir, hashed) ──────────────┐ operator sets the same values
                                                          ▼
 sealed real set ──► run-smoke.mts --base-url --org ──► deployment process env (RAG_*)
 (private JSONL)        │  x-rag-eval-secret              │ /api/internal/rag/run
                        │                                 ▼
                        │                      tenant index (organisation R or L) in the legal database
                        ▼
              traces.jsonl + run.json ──► check: effective_config.rag_env == registered? ──no──► stop, record
                        │ yes
                        ▼
        runner score --gate-population (phase file, mode real)
                        │                         └─ fewer than 100 real gated items ──► exit 3, no report
                        ▼
                 report.json (gate_population real)
        ┌───────────────┴───────────────┐
        ▼                               ▼
 ship_check vs Reference A      ship_check vs Reference B
        └───────────────┬───────────────┘
              both exit 0 ? ── yes ──► verdict better ──► owner decision (SITE-11)
                        └── no ───► verdict no_gain ──► reference configuration ships
 ledger line per arm ──► eval/decisions/test-split-ledger.jsonl (validated before commit)
```

### Recommended file layout

```
.planning/…/10-legal-domain-site/
├── 10-GATES.md                      # v2 sections appended before any run they govern
└── configs/
    ├── l0-default.json              # Reference A = incumbent + RAG_BEHAVIOR_MODE=strict
    ├── l1-production.json           # Reference B, values from the owner
    ├── l*-<arm>.json                # DEV arms, one file each
    ├── legal-candidate.json         # written by the configuration record plan
    ├── dev-arms-plan.json           # RegressionPlan, stage a, split dev (registration hash)
    ├── scorecard-plan.json          # RegressionPlan naming the three scorecard configs
    ├── gate-population.legal.json   # mode real, min_items 100
    └── *-arms.json                  # phase_compare schema 3 specs
eval/reports/phase-10-live/          # committed records: counts, hashes, tables
eval/golden/private/legal/           # git-ignored: golden, real, runs, ship, scratch outputs
```

### Pattern 1: an arm is a pair of reports

**What:** every arm, on DEV or in the scorecard, is two harness runs on the same golden file, differing in one registered thing, compared by item id.
**When:** always; never compare a run with a number from another golden file or another day's index.
**Example:** the `--runs` file of `phase_compare`:

```json
{ "bm25": { "off": "eval/golden/private/legal/runs/l2-lexical/report.json",
            "on":  "eval/golden/private/legal/runs/l3-bm25/report.json" } }
```
(shape from `run_arm_comparison`, `eval/src/rag_eval/phase_compare.py:3029-3048`)

### Pattern 2: prove the configuration from the trace

**What:** read `effective_config.rag_env` and `rag_prompt_sha256` from the first trace of a run and compare with the registered file before scoring.
**Why:** a live run cannot set the environment; a stale deployment is silent.

### Anti-patterns to avoid

- **Relabelling `split` on an existing set** to make a tool keep it: the hash filter drops what does not match (medical plan check, blocker 1).
- **One organisation for all arms** when an arm rebuilds lexical text or chunks.
- **Passing a promoted real set through `regression run` or `calibrate refusal`**: about 42% of its items are dropped.
- **Reading the scorecard from the harness's own `report.json`**: its population is `all`; `ship_check` answers `not_real_population`.
- **Many small categories in the real set**: one flipped item fails the verdict.

## Don't Hand-Roll

| Problem | Do not build | Use instead | Why |
|---------|--------------|-------------|-----|
| Paired bootstrap and intervals on harness reports | a scratch bootstrap | `ship_check`, `phase_compare` schema 3, `rag_eval.paired` | one resampling rule and seed handling [VERIFIED: eval/src/rag_eval/paired.py:78-99] |
| Deciding which items are real | a filter by tag | `runner score --gate-population` | provenance and approval rule is in code |
| Real-set promotion, masking, near-duplicate and quote checks | a scratch converter from the lawyer's sheet | `rag:questions-import`, the review panel, `promote-db` | only this path gives real provenance (D-49) |
| Config and plan hashing | ad-hoc hashing of chosen fields | `RegressionPlan.canonical_sha256()`, `config_sha256`, file SHA-256 | the same hash the ledger and records expect |
| Ledger line shape | free-form JSON | `LedgerLine` validation | an invalid line breaks every later regression command |
| Judge prompts and scoring | a custom judge prompt | `rag_eval.judge.run` | family rule, pinned judge, two libraries |
| Italian tokenising, stemming, BM25 on the site | scratch lexical arms as the site arm | `rag:relex`, `rag:lexstats`, the site's own leg | the scratch arm of plan 10-07 is a preview, not the product |

**Key insight:** the scratch scripts of plans 10-03 and 10-07 are right for in-memory previews. Anything that selects the legal configuration or gates go-live is measured through the application, because the application's lexical leg, fusion and rerank text differ from a script's.

## Common Pitfalls

### Pitfall 1: the gated split is `dev`, whatever the plan calls the set
**What goes wrong:** a sealed set with `split: test` gives `real_set_too_small` at scoring or `no_gated_items` in `ship_check`.
**Why:** `gate_split` is the literal `dev` in contract and harness.
**Avoid:** Finding 6.2 mapping; check the count of gated items printed by `runner score` (`gated_dev=N`) against the registered count.
**Warning sign:** `gated_dev=0` in the score output.

### Pitfall 2: no tenant, HTTP 403
**What goes wrong:** `regression run`, `calibrate refusal --base-url` or `lexical_compare --base-url` fail on every item.
**Why:** only `run-smoke.mts` has `--org`.
**Avoid:** direct harness calls; the 403 body is `Scope required` or `Scope not allowed` (the second means `RAG_EVAL_ALLOWED_SCOPES` lacks the organisation).

### Pitfall 3: an arm silently runs the default
**Causes found in code:** a live run drops `env`; a Vercel variable change without a redeploy; `RAG_PRE_CONTEXT` set, which overrides `RAG_SYSTEM_PROMPT`; invalid switch combinations that fall back with one `[RAG Config]` warning (identifier filter without index, BM25 without lexical search, version scope without lexical search); BM25 without ready statistics serving `ts_rank_cd`; `RAG_PIPELINE=v2` without language settings answering `languages_not_configured`; documents ingested under legacy counted as missing from a non-legacy chunking profile.
**Avoid:** the `effective_config` check, plus one registered trace marker per arm (medical rule GM4-1): `lexical_scoring_bm25` served, the reranker named and not skipped, the terminology stage ran, the identifier block present.
**Warning sign:** two arms with identical per-item results.

### Pitfall 4: stale refusal cells and fixture cells
Turning a lexical switch on changes the tokenizer version; cells of another version do not apply and the floor decides. Fixture-fitted cells and the fixture similarity floor never apply outside eval. On this site no live cell exists (Finding 4.4), so `RAG_REFUSAL_THRESHOLD=true` adds nothing; do not register it as an arm that is expected to move refusals.

### Pitfall 5: the semantic cache
The eval route uses the cache only when the request asks for it [VERIFIED: src/app/api/internal/rag/run/route.ts:652-655, 894-895], and the harness asks only in `--cache-pairs` runs. Keep `RAG_SEMANTIC_CACHE=off` on the deployment for every arm anyway; a hit would return a stored answer from another configuration to real chat users of the pre-launch site.

### Pitfall 6: the binding and profile gates refuse fixture evidence, and `historical` items
`rag:embedding record-evidence` refuses a fixture comparison (`fixture_evidence`), and a binding needs at least 30 real items of the doc type. For the binding evidence "real" is narrower than for `ship_check`: `REAL_PROVENANCES = frozenset({"production", "human"})` [VERIFIED: eval/src/rag_eval/binding_compare.py:35, 294-298]. Questions imported with `rag:questions-import` are enqueued with source `historical` [VERIFIED: src/lib/rag/monitor/questions-import.ts:202] and promoted as `historical`, so the lawyer's real set counts for the scorecard and not for a binding. Machine-drafted golden items count for neither (D-60). Binding evidence needs items that reach the review panel from the retrieval log (a pilot user asking on the site), promoted as `production` or, when reworded, `human`. Never use the sealed scorecard items for it.

### Pitfall 7: evidence labelled on one arm's chunks
A quote fits one chunk in the index it was labelled on and may straddle two in another. Label on the reference index, keep quotes short, report per-arm hit-ability counts before the run.

### Pitfall 8: document names must match across organisations
Gold spans match by document name. If the legacy writers or a second manifest name documents differently, an arm scores zero recall with no error. Check: the set of document names in each organisation equals the manifest's.

### Pitfall 9: a malformed ledger line breaks the release regression
`read_ledger` validates every line. Validate appended lines with the contract before commit; append, never rewrite; keys sorted as the tool writes them.

### Pitfall 10: `ship_check` output and defaults
The output must be under `eval/golden/private/` (exit 6 otherwise). The default seed is 0, not the registered 20261128: pass `--seed` and `--resamples` explicitly.

### Pitfall 11: versions share a document name
The harness cannot tell two versions of one act apart when their document names are equal and the quote appears in both. Point-in-time items are then scored as hits on the wrong version. Keep `version@1` as a scratch metric from `traces.jsonl` (`document_version`, `is_current` on kept chunks), and say so in the scorecard.

### Pitfall 12: judge family and report-only status
The judge must not share the generator's family and must not be Claude; a Claude generator with the pinned OpenAI judge is fine. Italian judge numbers are report-only (no calibration cells). Do not write a rule that fails the scorecard on an uncalibrated judge number without saying so.

## Code Examples

### Assigning an id that the tools keep (scratch, imports the repository function, edits nothing)

```python
# Source: rule in eval/src/rag_eval/split.py:16-18
from rag_eval.split import assign_split

def salted_id(prefix: str, serial: int, wanted: str) -> str:
    salt = 0
    while True:
        item_id = f"{prefix}-{serial:04d}-{salt:x}"
        if assign_split(item_id) == wanted:
            return item_id
        salt += 1
```

### Kept-count check before a run

```python
from rag_eval.golden_io import load_golden
from rag_eval.split import assign_split
items = load_golden(path)
kept = [i for i in items if assign_split(i.id) == i.split]
assert len(kept) == len(items), f"{len(items) - len(kept)} item(s) would be dropped"
```

### Validating a ledger line

```python
# Source: eval/src/rag_eval/regression.py:213-220, 734-737
import json
from rag_eval.regression import LedgerLine
line = LedgerLine(run_id="<plan sha first 12>-legal-candidate-1", config_name="legal-candidate",
                  plan_sha256="<64 hex>", used_at="2026-12-01T10:00:00Z", registered=True,
                  golden_set="private", split="test")
print(json.dumps(line.model_dump(mode="json", exclude_none=True), sort_keys=True, ensure_ascii=False))
```

### The population file (identical to the medical one)

```json
{ "min_items": 100, "mode": "real", "provenances": ["production", "human", "historical"] }
```

## State of the Art

| Earlier assumption in this phase's documents | What the code says | Impact |
|---|---|---|
| "the registered TEST regression of a later wave" runs through `rag_eval.regression` (plan index, later waves) | `run` sends no tenant; stage B is release-shaped | the scorecard is direct harness runs plus `ship_check` |
| Golden items split DEV and TEST by document group (GOLDEN-SET section 2) | tools also require the id hash to agree | ids are salted at the freeze (D-50) |
| The TEST half is what the final regression gates | only `dev` is gated | Finding 6.2 mapping |
| "answer correctness … from the existing eval metrics" (EMBEDDING-EVAL section 3) | no correctness metric; faithfulness, answer relevance, context recall | DOM-03 wording should say "judge faithfulness and answer relevance" |
| Refusal calibration as a later wave (plan index) | the result cannot be applied per site | report-only until capability 5 exists |

## Assumptions Log

| # | Claim | Section | Risk if wrong |
|---|-------|---------|---------------|
| A1 | A rerank pool is about 20,000 tokens per question (the $0.05 per 1 M price is now read on the vendor page by `MODELS.md`) | 2.8 | Retrieval-pass cap of $2 too low; still small |
| A2 | The deployment's default generator is Sonnet-class at $3 and $15 per 1 M tokens | 2.8 | Generation cost off by a large factor either way; read the model list of the deployment first |
| A3 | Judge cost per case equals the repository's note for the fixture gate | 2.8 | Italian legal contexts are longer; judge cost could double |
| A4 | 45 no-answer items give at least 25 in the gated split with probability about 0.98 | 6.3 | The lawyer writes a few more; known before labelling |
| A5 | Reference B is "v2, lexical search, Voyage reranker" as relayed; exact values unknown | 4.2 | The second reference is mis-registered; needs the owner's values |
| A6 | An inactive chunking profile can be served per request through `chunking_profile_by_doc_type` on a live site | 2.3 | The structure arm needs activation in its own organisation instead |
| A7 | The medical site is multi-tenant too | 1.1 | If single-tenant, the medical plans' `regression run` works there; no effect on Legal |

## Open Questions

Status after D-52 to D-62: question 1 has its procedure (the probe of D-58; the fallback is still the owner's choice); question 2 is registered by D-54 and awaits the owner's acceptance; question 5 has its composition rule in D-56 and the band choice is still open; the target is settled by D-57. The merged owner list is in "Resource research (pointers)", R5.

1. **Can Reference A answer from the unified baseline index?**
   - Known: A is legacy ingestion and legacy retrieval; the baseline of plan 10-05 is unified. Not read: whether legacy retrieval reads those chunks and vectors, and whether `rag:backfill` can write through the legacy pipeline.
   - Recommendation: a probe step before anything else (five DEV questions on Reference A against organisation R must each return a candidate; medical rule GM1-4). If it fails, stop and ask the owner: a separate legacy ingest of the manifest (cost and storage), or Reference A recorded as "not servable on this corpus" with Reference B the only gate.
2. **Does the owner accept that sealed real items carry the tool split `dev`?**
   - Known: the tools gate nothing else. Alternative: wait for capability 2.
   - Recommendation: accept, with the vocabulary table registered in `10-GATES.md`.
3. **Reference B's exact values.** Lexical scoring mode, reranker model and tier, refusal floor, citations and security switches of general production. Owner input before registration.
4. **Does Reference B also gate for Medical?** DOM-02 lets the owner decide per domain; D-43 fixes it for Legal. No action here; noted so both phases say the same thing.
5. **Band and small slices.** Keep 0.02 with a composition rule (recommended), or register a wider per-site noise file. Owner decision before the run.
6. **Reviewer hours.** About 160 real items instead of 100, a second sealed batch, and optionally 100 judge labels for Italian calibration.
7. **Storage on Micro compute** for two or three organisations with full indexes. Projection from plan 10-05's measured size before the second ingest.
8. **`rag_eval.lexical_compare --from-reports` and `binding-compare-live.mts` on direct-harness reports.** Not read; check when the lexical and binding arms are planned.

## Environment Availability

| Dependency | Required by | Available here | Version | Fallback |
|------------|-------------|----------------|---------|----------|
| Node.js | harness | yes | v22.23.5 | — |
| `npx`, `tsx` | harness | `npx` yes; `node_modules` absent | — | `npm ci` in the executor session |
| `uv` | Python tools | yes | 0.11.32 | — |
| Python | Python tools | yes | 3.13.18 | — |
| `eval/.venv` | Python tools | absent | — | `uv sync --directory eval` |
| Legal Supabase and Vercel projects | every live step | not created yet (owner, plan 10-01) | — | none: blocking |
| `RAG_EVAL_SECRET`, admin bearer token, vendor keys | harness, `promote-db`, judge | not probed (no network calls in research) | — | proxy or owner |

**Missing with no fallback:** the two projects and the lawyer reviewer. Both are existing owner steps.

## Validation Architecture

`workflow.nyquist_validation` is `true` in `.planning/config.json`. This phase writes no product code, so "tests" are checks on record files, registration files, hashes, tracked paths and tool exit codes. Every check below runs without a model, a database or a deployment unless marked live.

### Test framework

| Property | Value |
|----------|-------|
| Framework | shell checks (`grep`, `git`, `sha256sum`, `jq` or `python3 -c`), plus the repository's own validators run read-only (`RegressionPlan`, `RegressionRunConfig`, `GatePopulationConfig`, `LedgerLine`, `GoldenItem`) |
| Config file | none; the checks are the `<verify>` commands of each plan |
| Quick run command | the plan's own `<automated>` line (record lines, tracked-file check, product-path status) |
| Full suite command | all plans' `<automated>` lines in wave order, then the registration re-check and the ledger validation |

### How each kind of task is verified

| Kind of task | Automated check | Example command |
|---|---|---|
| Record line written | fixed line or `Gn-m: (PASS\|FAIL)` present | `grep -Eq 'S-2 vs reference B: (PASS|FAIL)' eval/reports/phase-10-live/scorecard.md` |
| Rules registered before the run | the gates file and `configs/` are unchanged since the commit named in the record | `git diff --quiet <registered commit> -- <phase dir>/10-GATES.md <phase dir>/configs/` |
| Registration hash | the plan file's canonical hash equals the recorded one | `uv run --directory eval python -c "from rag_sidecar.contracts.release import RegressionPlan; import sys; print(RegressionPlan.model_validate_json(open(sys.argv[1]).read()).canonical_sha256())" <plan>` compared with the record |
| Config files valid | each validates as `RegressionRunConfig`; the population file as `GatePopulationConfig` with `mode: real`, `min_items >= 100` | one `python -c` per file |
| Reference A unchanged | file content equals `load_incumbent().env` plus `RAG_BEHAVIOR_MODE=strict` (medical rule GM1-3) | `python -c` comparing two dicts |
| Private data not tracked | no private path in the index | `test -z "$(git ls-files eval/golden/private eval/out)"` |
| No product edit | product paths clean | `test -z "$(git status --porcelain -- src scripts supabase config eval/src eval/config rag-sidecar tests)"` |
| No text in records | committed records hold no item text | a length and pattern screen: no line of a record file over 400 characters outside tables; no question mark followed by Italian stop words (heuristic, reported, not gating) |
| Frozen sets | SHA-256 of golden and real files equals the recorded hash | `sha256sum -c` against a private checksum file; the record carries `sha256: <64 hex>` |
| Split agreement (D-50) | kept count equals written count | the kept-count snippet above; exit code non-zero on a difference |
| Real population | `runner score` exit 0 and its line `gate_population=real`; `gated_dev=N` equals the registered count | grep of the captured output stored privately; the record carries the two numbers |
| Arm ran its configuration (live) | `effective_config.rag_env` contains every registered pair; `rag_prompt_sha256` equals the registered prompt hash | `python -c` over the first line of `traces.jsonl`; record line `configuration verified: <config sha first 12>` |
| Verdict | `ship_check` exit code and the result file's `passed`, `reasons`, `gate_population` | `jq -e '.gate_population=="real"' <result>`; record lines for both references |
| Ledger | every line validates; lines for this plan hash equal the number of registered reads; none `registered: false` without a reason | `python -c` with `rag_eval.regression.read_ledger` |
| Spend | one spend line per capped activity, within its cap | `grep -Eq 'scorecard spend: \$([0-3]?[0-9]\.[0-9]+|40\.00)'` style patterns, one per cap |
| Registers | every resource used in an arm has a row with a dated licence wording; every vendor has an egress row | `grep -c` of row markers against the list of arms |
| Environment restored (live) | deployment values equal those recorded at the plan's start | diff of two sorted name=hash lists (values hashed, never printed) |

### Phase requirements → check map

| Req | Behaviour | Type | Automated command | Exists? |
|-----|-----------|------|-------------------|---------|
| SITE-09 | arms read DEV only; registered gates | record + hash | gates-file diff; loader refuses `split: test` (existing rule T-10-34) | plans 10-07 has it; new arm plans add it |
| SITE-13 | terminology imported through the admin path only | record + live read | record line with entry counts per kind and the import's version id; isolation probe from the empty organisation | new plan |
| SITE-14 | suitability rules registered before a benchmark file is opened | hash | gates-file commit precedes the register row's `date read` | new plan |
| SITE-15 | TRAIN-only pairs | record | record line `pairs outside TRAIN: 0` produced by the script's assertion | new plan |
| SITE-16 | prompt keeps `{{context}}` once; registered hash ran | hash + trace | `grep -c '{{context}}'` on the private prompt file equals 1; `rag_prompt_sha256` check | new plan |
| DOM-01, DOM-04 | scorecard on the same manifest, population real, one read per arm | tool exit + ledger | `ship_check` exit 0 or 1 with reasons recorded; ledger validation | new plan |
| DOM-02 | both references recorded and hashed first | hash | config hashes in the record under `registered before run` | new plan |
| DOM-06 | real set frozen before any read | hash + order | freeze line in the record precedes the first ledger line's `used_at` | new plan |
| DOM-08, DOM-10 | registers complete | record | row counts | new plan |
| DOM-14 | caps | record | spend-line patterns | every plan |
| ENV-08 | site URL and auth URLs follow the address | live read + record | record line with the three values' hosts | amended 10-04 |

### Sampling rate

- **Per task commit:** the task's own `<automated>` line plus the tracked-file and product-path checks.
- **Per wave:** all record-line checks of the wave, the gates-file diff, the config validation.
- **Phase gate before the scorecard verdict is recorded:** registration re-check, both frozen-set hashes, ledger validation, both `ship_check` result files present with `gate_population: real`.

### What stays manual

- Owner steps: creating projects, setting environment values and redeploying, naming the reviewer, approving caps, accepting candidates into the legal configuration, the egress decision per vendor, Reference B's values.
- Lawyer review: golden v1 marks, writing and labelling the real set, the abbreviation table, the dictionary sample, the prompt and notice wording, and any blind read of scorecard answers.
- The reading of a `no_gain` verdict and the decision what ships.

### Wave 0 gaps

- [ ] `configs/` directory with Reference A, the population file and the first plan file: none exists for Legal yet.
- [ ] A private scratch helper for: salted ids, kept-count check, `effective_config` check, ledger-line validation. It imports repository modules and edits none; it lives with the corpus scripts (D-03), not in the repository.
- [ ] `10-GATES.md` v2 sections: vocabulary table, composition rule, target, seed, caps, trace markers per arm.

## Security Domain

`security_enforcement` is `true`. This phase changes no code, so the controls are operational.

### Applicable ASVS categories

| ASVS category | Applies | Control in this phase |
|---------------|---------|-----------------------|
| V2 Authentication | yes | eval route shared secret of at least 32 characters, compared in constant time [VERIFIED: src/lib/rag-eval/auth.ts:18-38]; admin bearer for `promote-db` from the environment only |
| V3 Session management | no | — |
| V4 Access control | yes | `RAG_EVAL_ALLOWED_SCOPES` lists only the eval organisations; domain-expert grant only for the lawyer and only on the labelling tenant; target check before every Management API call |
| V5 Input validation | yes | every file handed to a tool validates against its Pydantic contract first; tenant rule patterns are validated when saved and run only in the time-boxed worker |
| V6 Cryptography | no new use | SHA-256 for hashes only; nothing hand-rolled |

### Threat patterns for this phase

| Pattern | STRIDE | Mitigation |
|---------|--------|------------|
| Eval endpoint left enabled on the address that becomes production | Elevation of privilege | `RAG_EVAL_ENDPOINT_ENABLED` is a recorded value; the go-live checklist sets it `false` on the production deployment; the secret is rotated at go-live |
| Result-driven edits after a TEST read | Tampering | registration commit and hashes checked before the run; one read per arm in the ledger; `no_gain` recorded as is |
| Sealed items leaking into tuning | Tampering | sealed items never pass through a calibration or sweep tool; ledger lines; second batch stays unimported |
| Item, answer or corpus text in git | Information disclosure | private paths are git-ignored; tracked-file check in every plan; records carry counts and hashes |
| Question and chunk text sent to vendors | Information disclosure | egress register per arm (DOM-08); an arm the owner declines cannot enter the legal configuration (D-48) |
| Cross-tenant read between arm organisations | Information disclosure | one tenant key per row; isolation probe from the empty organisation (G2-5) repeated after each new organisation |
| A stale deployment scored as the candidate | Spoofing | `effective_config` check per run |
| Secrets in logs or records | Information disclosure | environment-only secrets; environment comparisons use hashed values |

## Resource research (pointers)

Synthesis of `TERMINOLOGY.md` (T), `BENCHMARKS.md` (B), `MODELS.md` (M), the v2 sections of `CORPUS.md` and `EMBEDDING-EVAL.md`, and decisions D-52 to D-62, read at `40bda560`. Section numbers point to the rule text; nothing is repeated here that those files hold.

### R1. Resources, verdict per use, consequence

| Resource | eval | train | serve | Plan-level consequence |
|---|---|---|---|---|
| Normattiva open data (CC BY 4.0) | yes | yes | yes | Corpus Tiers A and B. Codes from the pre-built "Codici" collection; three codes are annexes, so the annex number is part of the key; update notes are removed before hashing (B A.1, A.5) |
| EUR-Lex Italian versions | yes | yes | yes | Tier C from the Cellar host; the 40 random acts are drawn outside the public lists (B-7) |
| Corte costituzionale (CC BY-SA 3.0) | yes | no (D-60) | owner decision 5 | Tier D never enters training pairs |
| Gazzetta Ufficiale; Cassazione | admitted, not used; no | — ; no | — ; no | Neither is planned (D-61) |
| EuroVoc 4.24 (CC BY 4.0) | yes | yes | yes | Dictionary source 1, `one_way`; credit line at go-live; circular on probe T |
| IATE download file | yes | yes | yes | Dictionary source 2; the owner exports once with the registered filter (EU Login). Website and API: not used |
| TESEO | — | — | — | Left out (D-62) |
| URN:NIR, CELEX, ELI, ECLI; drafting circulars; EU style guide annex | yes | yes | yes | Document keys as attributes; six tenant identifier patterns (T 6.3, 6.4); canonical side of the abbreviation table |
| Abbreviation table | own work | own work | own work | Written by the lawyer, every row reviewed; single-letter rows use the workaround in the `RAG_TERMINOLOGY` arm only |
| EUR-Lex-Sum, Italian | yes | never (D-34) | n/a | Probe S: the public kind of the scorecard, derived, document level, retriever stack only |
| MultiEURLEX, Italian | yes | never | n/a | Probe T: reported only; its identifier lists feed the split |
| JuriFindIT (CC BY-NC-SA 4.0) | not until the authors' written yes | no | no | Its 159 documents are reserved as never TRAIN now; Tier A needs three large TRAIN acts outside its list; plan 10-03's subset changes |
| LEXTREME tasks, exam banks, other sets of B B.4 | no | no | no | Not opened |
| `text-embedding-3-small`, `bge-m3` (MIT), `voyage-law-2`, `voyage-4-large`, `Qwen3-Embedding-8B` (Apache-2.0) | yes | hosted: n/a | subject to the egress row of each vendor | Frozen arms M0 to M4 in memory; profiles exist on trunk |
| `Qwen/Qwen3-Embedding-0.6B` | yes | yes (the pipeline's base) | only through a slot and the EMB-05 path | Frozen arm M5 is the paired reference of the fine-tuned M8 |
| `dlicari/distil-ita-legal-bert`; `dlicari/Italian-Legal-BERT` (AFL-3.0) | yes | base of the D-40 side arm only | no profile (768 dimensions) | M6 by rule G1-5; M10 reported, selects nothing |
| `ReDiX/Legal-Embedding-ita-0.6B`, gated Kleva models, `jurifindit/DAR-legal-it` | no | no | no | Not run |
| Voyage `rerank-3`, `rerank-3-lite`; Cohere `rerank-v5.0-pro`; `local_bm25` | yes | n/a | Voyage after opt-out, Cohere with training off; `local_bm25` has no third party | Reranker arms R1 to R4; Cohere price is secondary-source only |

### R2. Arm list v2, in run order

Organisations (D-58): **R** holds the reference index, the unified baseline of plan 10-05, never relexed or rechunked. **L** is a second ingest of the same manifest and takes every rebuild and all tenant data. **E** is the empty isolation organisation. **A** exists only if the Reference A probe fails and the owner chooses a legacy ingest.

| # | Arm | Needs first | Organisation | Where | Cap |
|---|---|---|---|---|---|
| 0 | Reference A probe (5 DEV questions under the shipped defaults) | plan 10-05; golden v1 frozen | R | site | $0 |
| 1 | Frozen models M0 to M6 and rerankers R1 to R4 on golden DEV (G4) | plan 10-07 chunk export | export of R | memory | existing $3 and $10 |
| 2 | Public-dev probes S and T for every arm of row 1 | GP registered; identifier lists (already used by the split) | none | memory | $6 |
| 3 | Site ladder, query-side only: v2 dense, lexical, BM25 (`rag:lexstats enable`, `check`), reranker; plus one repeat run for run-to-run noise | Italian language settings; D-59 check per run | R | site, local processes | $10 for rows 3, 5, 6, 9 to 11 |
| 4 | Build L | owner accepts storage | L | ingest | $3 |
| 5 | Identifier index: attribute schema, attribute import, patterns, `rag:identifiers` | row 4; T 6.3, 6.4 | L | site | in row 3 |
| 6 | Identifier filter | row 5 kept; false-refusal gate on `norm_reference` items | L | site | in row 3 |
| 7 | Terminology, query time: each source alone by `replace` import, then the union; `RAG_LEXICAL_SEARCH=true` on both sides | T rules registered; reviewer samples; dry-run import; load time against the stage timeout | L (E must show zero matches) | site | $5 |
| 8 | Terminology dense variant | row 7; build without workaround rows | L | site | in row 7 |
| 9 | Structure: rule set, attribute header, one `rag:rechunk`; then `rag:identifiers` again | rows 5 and 7 read first | L | site | in row 3 |
| 10 | Italian stemming: `rag:relex` (lexical version 4) | row 9 decided | L | site | in row 3 |
| 11 | Lexical dictionary: union import, `rag:relex --stale-dictionary` (version 3 or 5) | rows 7 and 10 | L | site | in row 3 |
| 12 | Fine-tune M8: derived TRAIN bundle, pilot, stage 1, training, in-memory scoring against M5 and M0; M9 and M10 optional | golden freeze; chunk export; consent; scratch config registered; GPU account | export of R (TRAIN documents) | memory and rented GPU | $3 + $20 + $25 + $0.50; full run $90 on a second approval |
| 13 | Domain binding (`voyage-law-2` or a slot) | at least 30 real items of provenance `human` or `production`; see conflict 5 | L | site | not capped here; later plan |
| 14 | System prompt | lawyer has read prompt and notice; hash registered | organisation of the leading configuration | site, answers and judge | $20 (100-item subset) |
| 15 | Configuration record (D-44) | all gates read; owner acceptance and egress decisions | — | record | $0 |
| 16 | Scorecard: Reference A, Reference B, Legal on the real set; probe S test part; golden v1 TEST table | real set sealed; registration pushed | R, L (and A) | site; probe in memory | $45 + $4 |
| 17 | Capability arms after Phase 9 | new real items no arm has read (D-47) | L | site | planned with Phase 9 |

Rows 1, 2 and 12 can run beside rows 3 to 11. Relex costs time, not money, so rows 10 and 11 are two rebuilds of $0.

### R3. Gate groups to register beyond G1 to G4

| Group | Covers | Rule text |
|---|---|---|
| GP | Public sets, parts, probe index, probes S and T, circular cells, spend, test reads | B C.6 (GP-1 to GP-13), C.4, C.5 |
| G-split (amends plan 10-02, 10-03) | never-TRAIN marks, pairs, asserts, Tier A constraint, Tier C draw | B C.5 steps 1 to 7; D-61 |
| GT | Entry selection (rules 1 to 12, per source), mapping to kinds, reviewer reading rule, import protocol and arm order | T 5, T 4, T 7, T 8; D-62 |
| GI | Attribute schema, identifier patterns, the filter's false-refusal gate | T 6.3, 6.4 |
| G-FT | Fine-tune inputs, settings, spend, one run, reading, stage, no activation; assertion points A1 to A9 | M 10 (G-FT-1 to G-FT-11), M 9; D-60 |
| G-site | Every site arm: configuration proven from traces, one trace marker per arm, kept count, organisation rule, environment restored, paired reading | this file, Findings 2.2 to 2.4, 3, 4.7; D-55, D-58, D-59 |
| GR | Real set: authorship, writable list, sizing, three categories of 30, quote hit-ability counts, freeze | this file, Finding 6.3, 6.6; D-49, D-54, D-56; medical GM2 as the model |
| G-PR | Prompt arm: placeholder once, hash, identical refusals and retrieval, judge report-only | this file, Finding 5; D-42, D-59 |
| GS | Scorecard: probe of Reference A, three configurations and hashes, both vocabularies, target, seed, band, two `ship_check` reads, ledger lines, `no_gain` | this file, Finding 6; `DOMAIN-SCORECARD.md` S-1 to S-6; D-53 to D-58 |
| Registers | Licence register (DOM-10) and egress register (DOM-08) rows | B "Register rows", T 2.7, M 7 |

Rule conflicts to settle before registration:

1. **Cap of the public-dev probes.** B proposes $6, M proposes $3 for the same activity. Register one; $6 covers B's upper-bound token counts.
2. **GP-12** allows "the same two reads as golden TEST v1". D-47 was revised: one read per registered arm, and a later attempt needs unread items. Rewrite GP-12 to D-47.
3. **GP-13 against D-45.** GP-13 reads the public kind as "shown worse on its primary metric"; D-45 says "beyond the noise band". With about 188 queries a mean difference moves by several points by chance, so a 0.02 rule would fail at random. Register GP-13's reading for the in-memory public kind and say so next to D-45.
4. **GP-3, GP-8 and B C.4** still carry JuriFindIT parts and TESEO arms. Under D-61 and D-62 they are registered as "not admitted" and "left out"; the JuriFindIT rows apply only after a recorded permission.
5. **Evidence for a binding or activation.** M says the reviewer may write 30 real items for it. Items imported with `rag:questions-import` get provenance `historical`, which `ship_check` counts and the binding evidence does not: it accepts `production` and `human` only [VERIFIED: eval/src/rag_eval/binding_compare.py:35, 294-298; src/lib/rag/monitor/questions-import.ts:202]. Binding evidence therefore needs items that come through the retrieval log and the review panel (a pilot user asking on the site). Row 13 waits for that route or for go-live.
6. **Reference of the DEV arms.** G4 keeps arm 0 (D-16 baseline) as reference; the scorecard uses References A and B. The terminology arms compare with the same site without the switch and with lexical search on both sides (T 8, D-62). No gate mixes them.
7. **Consent** for fine-tuning is a database write outside ingestion (M 12.4). It is not an activation; G-FT-11 should name it as the one allowed write.

### R4. New spend caps (all outside the $32)

| Activity | Cap | Source |
|---|---|---|
| Public-dev probes | $6 | B C.3, C.6 |
| Public-test part of probe S in the scorecard | $4 | B C.6 |
| Second index, organisation L | $3 | same size as G2 |
| Site retrieval arms (ladder, identifier, structure, stemming, dictionary, noise repeat) | $10 | Finding 2.8 |
| Terminology arms on the site | $5 | Finding 2.8; T 9 |
| Prompt arm, answers and judging on a 100-item subset | $20 | Finding 2.8 |
| Fine-tune pilot | $3 | M 6.3 |
| Fine-tune stage 1 (Sonnet generator, Haiku judge) | $20 | M 6.3 |
| GPU rental, all training and scoring | $25 | M 6.3 |
| Query vectors for the pipeline | $0.50 | M 6.3 |
| Scorecard (retrieval $2, answers and judging $40, slack $3) | $45 | Finding 6.9 |
| **Total to approve now** | **$141.50** | |
| Only on a later approval: fine-tune full run $90; JuriFindIT in memory $3; legacy ingest for Reference A $3; a serving endpoint about $50 to $100 a month | up to $96 more, plus the endpoint | M 6.3, B C.6, D-58 |

### R5. Owner decisions, merged

Settled by D-52 to D-62 (no action): scorecard route (D-53); target `recall_at_10` (D-57); three categories of 30 in the real set (D-56); JuriFindIT documents reserved as never TRAIN (B-2, D-61); probe T reported only (B-3); Constitutional Court text out of training (B-5, D-60); TESEO left out (T-3); abbreviation table written by the reviewer (T-4); single-letter workaround now and the fix in Phase 9 (T-5); identifier index first, filter behind a gate (T-6); scratch fine-tune config (M-2); `ReDiX` not used (M-7); Gazzetta, LEXTREME and exam sets not used.

Still open:

| # | Decision | Options | Recommendation |
|---|---|---|---|
| 1 | Sealed real items carry tool split `dev` (D-54) | accept; wait for a tool change | accept |
| 2 | Noise band (D-56) | keep 0.02; register a wider per-site file before the run | keep 0.02 |
| 3 | If the Reference A probe fails (D-58) | separate legacy ingest; Reference B as the only gate | Reference B only, recorded |
| 4 | General production's exact values (Reference B) | owner reads them | needed before registration |
| 5 | JuriFindIT (B-1) | write to the authors; admit now; never | write; not admitted until a written yes |
| 6 | Reviewer hours | 150 golden items; about 160 real items; 4 to 5 hours of terminology; prompt and notice; optionally a second sealed batch and 100 judge labels | approve the first four; the two options later |
| 7 | Caps of R4 | as listed | approve $141.50; the rest case by case |
| 8 | Fine-tune models (M-1), GPU host (M-3), consent scope (M-4), side arm (M-6) | see M 11 | Sonnet generator with Haiku judge; RunPod Secure Cloud or Lambda; `deployment`; run the side arm |
| 9 | Endpoint for a fine-tuned model (M-5) | CPU always on; scale to zero; next to the sidecar | decide only after G-FT-5 |
| 10 | Vendors that may receive customer questions (M-8, D-48) | per vendor row | DeepInfra as is; Voyage after opt-out; Cohere with training off; OpenRouter excluding providers that train |
| 11 | Real items for binding evidence (M-9) | pilot route now; after go-live | after go-live, unless a binding is the leading candidate |
| 12 | IATE export (T-1), Deprecated terms (T-8), EuroVoc licence statement (T-7) | see T 11 | owner exports once; include as one-way variants; accept the dataset's statement |
| 13 | Credit lines at go-live (T-2); dictionary layer at go-live (T-9) | see T 11 | add both lines; decide the layer at go-live |
| 14 | Tier A list with the TRAIN constraint (B-6); Tier C draw (B-7) | see B C.8 | planner's list shown to the reviewer; draw outside the public lists |
| 15 | Public kind's rule (conflict 3) | "shown worse"; 0.02 band | "shown worse" |
| 16 | Storage for organisation L (and A) on Micro compute | accept after the projection from plan 10-05 | accept if the projection fits |
| 17 | Where a calibrated refusal threshold lives (medical X1) | shared file; per-deployment set; release branch | per-deployment set in Phase 9; none applied here |

### R6. Generic capabilities for Phase 9 (merged for `MILESTONE-DELTA.md`)

Eval tooling: (1) tenant pass-through in `regression run`, `run_harness`, `calibrate refusal`, `lexical_compare` and sweeps; (2) a selectable gated split in the report contract, harness, `runner score` and `ship_check`; (3) a registered config-list mode for the regression that decides by the ship rule; (4) a minimum slice size in `ship_check`; (5) answers and a judge report on live regression runs; (6) a provenance for public benchmark items, never real, with its own table; (7) a slot arm in the profile comparison.

Serving and data: (8) a refusal calibration set per deployment; (9) a site notice: one fixed text per language and deployment, shown with every answer, never model output; (10) initialism tokens for tenant dictionary surfaces made of single letters (belongs with CAP-06); (11) spelling-tolerant identifier resolution, refusing only when the resolved key is absent (evidence for CAP-06 to CAP-08); (12) dictionary load outside the terminology stage's time box; (13) a generic unit view behind a per-site switch, in place of any domain-specific view (D-52); (14) embedding profiles of dimensions other than 1024 for fine-tuned models.

Fine-tuning pipeline: (15) `export` takes a document allow-list or an external split map and `generate` refuses chunks outside it; (16) `filter --golden <path>`; (17) cross-language share drawn from the deployment's languages; (18) query generation without a forced tool choice, a selectable provider, shipped prices filled; (19) batch sizing by expected output or retry in halves; (20) `evaluate` with a device and an external query file.

Not needed: bulk import of identifier patterns (six patterns).

## Project Constraints (from CLAUDE.md and AGENTS.md)

- New `.env.local` variables are mirrored in `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js` and the Config UI. This phase adds none (D-05).
- Keep `RAG_SYSTEM_PROMPT` strings intact with the `{{context}}` placeholder.
- Only the named tools write `eval/config/retrieval-params.json`, `refusal-thresholds.json`, `semantic-cache.json`, `output-caps.json`, `judge-calibration.json` and the chunking decisions; never by hand. This phase writes none of them.
- Once the gate population mode is `real`, turning a `RAG_*` switch on by default or activating an embedding profile needs a passing ship check. This phase changes no default and does not change the committed population file.
- All knowledge-base retrieval goes through `@/lib/rag`; tenant checks have no off switch; external vector stores stay out of scope here (pgvector only).
- Never commit secrets, real phone numbers or customer data; placeholders in tests and documents.
- Log lines carry counts, ids and hashes only.
- Existing behaviour to preserve: strict "information not available", webSearch with Exa, `source_images`, voice and embedded chat paths. Arms change deployment values only.
- Work starts through a GSD command; the orchestrator commits; model roles per `.claude/rules/gsd-model-roles.md` (research and planning on Fable, review on Opus).
- The red-team corpus and any test text use neutral nouns; no domain string enters product code (DOM-07).

## Sources

### Primary (HIGH confidence): code and configuration read at `0d4764a0`

- `eval/src/rag_eval/regression.py`, `regression_rules.py`, `ship_check.py`, `paired.py`, `runner.py`, `harness_runner.py`, `split.py`, `golden_io.py`, `paths.py`, `config_files.py`, `review_queue.py` (lines 425-694), `native_review.py`, `matching.py`, `ndcg.py`, `baseline.py` (outline), `metrics.py` (480-660), `phase_compare.py` (schema 3 parts), `calibrate/refusal.py` (parts), `judge/config.py`, `judge/run.py` (outline)
- `eval/harness/run-smoke.mts`, `run-eval.mts` (parts), `run-config.mts`, `run-nightly.mts` (parts)
- `rag-sidecar/src/rag_sidecar/contracts/release.py`, `feedback_loop.py`, `golden.py`, `eval_run.py` (parts)
- `src/app/api/internal/rag/run/route.ts` (parts), `src/lib/rag-eval/auth.ts`, `trace.ts`, `answer.ts`, `src/lib/rag/refusal/thresholds.ts`, `src/lib/rag/tenant/eval.ts`
- `eval/config/noise.json`, `gate-population.json`, `quality-gates.json`, `release-gate.json`, `judge.json`, `judge-calibration.json`, `refusal-calibration.json`; `eval/decisions/test-split-ledger.jsonl`; `config/rag/settings-classification.json`, `price-table.json`, `language-packs.json`

### Secondary (MEDIUM confidence): planning documents

- `10-CONTEXT.md` (D-00 to D-51), `10-GATES.md`, `10-PLAN-INDEX.md`, `10-PLAN-CHECK.md`, plans 10-05 to 10-07; `.planning/research/legal/GOLDEN-SET.md`, `EMBEDDING-EVAL.md`, `GAP-ANALYSIS.md` (section 5), `OWNER-STEPS.md` (outline)
- On `origin/plan/v6-domain-tuning`: `REQUIREMENTS.md` (DOM-01 to DOM-14, ENV-08), `DOMAIN-SCORECARD.md`, `phases/08.1-medical-site-tuning/08.1-GATES.md`, `08.1-PLAN-CHECK.md`, `configs/` (population file, `m0-default.json`, rerank and terminology arms, `dev-ladder-plan.json`)
- On `origin/plan/domain-briefs`: `DOMAIN-BRIEFS.md` (shared principles, Brief 2)
- `AGENTS.md` section 6; `README_RAG_PIPELINE.md`, "Evaluation workflow"

### Tertiary (LOW confidence)

- Cost figures (Assumptions A1 to A3); the judge cost note in `.planning/quick/261128-sex-release-gate-judge-speed/`

### What Legal can reuse from the medical precedent as is

- `configs/gate-population.medical.json`: same content under a legal file name.
- `configs/m0-default.json`: same content as Reference A.
- The `RegressionRunConfig` file per arm and a hand-written `RegressionPlan` as the registration, with canonical hashes recorded in the gates file.
- Rules S-1 to S-6 of `DOMAIN-SCORECARD.md`, with S-2 run twice for Legal.
- Gate patterns GM1-2 (registration record), GM1-3 (default arm unchanged), GM1-4 (default arm answers), GM1-9 (environment restored), GM2-4 (real set authorship), GM4-1 (trace markers).
- Not reusable as written: the `regression run --base-url` runner (tenant), the "DEV view" relabelling (its own plan check, blocker 1), `calibrate refusal` on the site (its blockers 2 and 3, plus tenant).

## Metadata

**Confidence breakdown:**
- Tool behaviour (regression, ship check, harness, splits, population): HIGH; read line by line.
- Scorecard route: MEDIUM; every step exists in code, the sequence was not run.
- Switch sides and commands: MEDIUM; classification file and `AGENTS.md`, CLIs not executed.
- Costs: LOW.

**Research date:** 2026-11-28
**Valid until:** the next change to `eval/src/rag_eval/` or the eval harness on trunk; re-check line numbers after any merge. Cost figures: 7 days.
