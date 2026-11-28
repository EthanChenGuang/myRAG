# Phase 10: Legal Domain Site - Context

**Status:** PROPOSED (v2 revision in progress; not started)
**Gathered:** 2026-11-28 (v1, decisions D-00 to D-21); revised 2026-11-28 after the owner approved the domain briefs at about 22:00Z (v2, decisions D-22 to D-62)
**Mode:** auto (no questions asked; every gray area was decided on the planner's recommendation and is listed for the owner in `.planning/research/legal/OWNER-STEPS.md`, Part 3)
**Planned on:** v1 on branch `plan/legal-domain` from `main` at `8433fdfb`; v2 on branch `plan/legal-phase10-v2` from `main` at `c5308abc`
**v2 input:** `.planning/proposed/v6.0-domain-sites/briefs/DOMAIN-BRIEFS.md` on branch `plan/domain-briefs` (shared principles 1 to 9 and Brief 2, Legal)

<domain>
## Phase Boundary

This phase stands up the legal site and measures retrieval on a real legal corpus. It is live and evaluation work: it adds no product code, no migration and no default. Its committed outputs are record files with counts, hashes and metric tables under `eval/reports/phase-10-live/` and the plan summaries. Everything with corpus or question text stays in git-ignored paths, the session scratchpad and the private `eval-artifacts` bucket of the legal project.

The first four waves (plans 10-01 to 10-07) were planned and checked in v1. Later waves (fusion and identifier arm, structure configuration arm, domain binding gate, capability arms after Phase 9, the owner's settings decision, go-live checks) were left to be planned after plan 10-07.

**v2 (owner intent, 2026-11-28).** The legal site is tuned with the legal field's authoritative resources: terminologies and thesauri, the standard legal corpus, public legal benchmarks and legal models. They are used to build (terminology as tenant data, canonical identifiers), to train (fine-tuning on the TRAIN split only), to score (public benchmarks next to the own golden set) and to select (every candidate is an arm against the general default configuration). A legal scorecard against the general default configuration gates go-live. v2 adds plans for these and a final scorecard plan; it keeps the checked plans and their gates G1 to G4 and changes them only where a decision below says so. The phase still adds no product code, no migration and no default.

**Owner decisions already made (2026-11-28, about 22:00Z; they stand and are not reopened):** Italian only; multi-tenant; Micro compute; spend caps of about $32 for the v1 experiments, with every new resource reported separately; the golden-set reviewer is an Italian-reading lawyer and reviews at least 150 items; case law in v1 is the Constitutional Court only.

</domain>

<decisions>
## Decisions

### Scope and safety

- **D-00: What this project is.** Legal is a future production site. `myrag-legal` with `myrag-legal-eval` is legal's pre-launch environment; at go-live a clean production project is built by the Phase 8 checklist and this one becomes legal-staging. Test accounts and experiment data are therefore allowed here and are never copied to production. "Eval" in file and project names means evaluation runs, not a throwaway environment.
- **D-01: Projects.** The owner creates `myrag-legal` (Supabase, Pro organisation "ChenGuang's Org", eu-west-1) and `myrag-legal-eval` (Vercel). No session creates, pauses, renames or deletes a project. Production (`ppvywaxrycaxrtrrditl`) and the medical project (`fsgaeysipkukqoocgzbx`) are never read or written; every plan that calls the Management API first checks that the target reference equals the legal reference recorded by plan 10-01 and differs from both of those.
- **D-02: Access route.** The legal database is operated through the Supabase Management API with the proxy-injected token (owner exception, 2026-11-26 12:05Z). Every operation is appended to `eval/reports/phase-10-live/operations.md` (time, method, endpoint kind, purpose, HTTP status; the project reference shown as the first 8 hex characters of its SHA-256) and sent to the orchestrator for the ledger.
- **D-03: No text in git.** Corpus files, converted text, questions, answers and quotes are never committed, on any branch. Committed records hold counts, hashes, identifiers of public acts where needed for the licence note, and metric tables. Scripts and a manifest without the split column go to `ops/orchestrator-briefs` under `eval-legal/`, as the medical ones did; that manifest holds identifiers, hashes and counts. The split assignment stays private (the full manifest is in the private directory and the bucket).
- **D-04: Domain neutrality.** No plan of this phase edits `src/`, `rag-sidecar/`, `eval/src/`, `scripts/`, `tests/`, `config/` or `supabase/`. Rule sets, identifier patterns, attribute schemas and terminology files for the legal tenant are import files kept with the corpus scripts.
- **D-05: No default changes.** The site's switches are environment values of the `myrag-legal-eval` deployment and of the local processes a plan starts. `scripts/init-env.js`, `src/lib/env.ts` and `eval/config/rag-eval-env.json` are not edited.
- **D-06: Italian only.** `RAG_SUPPORTED_LANGUAGES=it`, `RAG_PRIMARY_LANGUAGE=it`, `RAG_QUERY_TRANSLATE=false`, `RAG_LEXICAL_TRANSLATION=false`, `RAG_DOC_TRANSLATION=off` on the site and in every local process.

### Corpus (plan 10-02)

- **D-07: Sources.** Normattiva open data, EUR-Lex Italian versions, Corte Costituzionale open data, as in `.planning/research/legal/CORPUS.md`. Cassazione and the administrative courts are out of v1 (owner decision of 2026-11-28: case law in v1 is the Constitutional Court only). Gazzetta Ufficiale is out unless D-29 admits it.
- **D-08: Licence first.** The download starts only after the licence wording of each source has been read on the source's own page and saved with the date. A wording that forbids reuse or automated access stops that source and is reported.
- **D-09: Politeness.** Sequential requests, at least 1.0 s apart, generic User-Agent, 90 s timeout, four retries with backoff, stop on HTTP 429 or a firewall refusal. No registration with an email address without the owner.
- **D-10: Conversion outside the repository.** Sources are converted to Markdown by the corpus scripts; the unified pipeline's in-process plain-text parser reads Markdown, so no Docling sidecar and no cloud parser is involved.
- **D-11: Split.** Document groups are assigned to TRAIN 60%, DEV 20%, TEST 20% (seed 42, stratified) before any question is drafted, and the assignment is in the manifest (`.planning/research/legal/GOLDEN-SET.md`, section 2).
- **D-12: Size stop.** If the measured corpus exceeds 20 M tokens the plan stops after the manifest and reports, instead of trimming silently.

### Experiments and gates

- **D-13: Pre-registration (the D-37 pattern of Phase 4.2 and plan 04.4-24).** The reading rules for every measured step of plans 10-03, 10-05, 10-06 and 10-07 are in `10-GATES.md`, committed and pushed with these plans, before any run exists. A plan only runs its rules. A rule that turns out wrong is changed by a new commit made before the affected run, with the reason; never after seeing the result. A failed rule is recorded as failed.
- **D-14: Spend caps.** In-memory experiment $1; baseline ingest $3; golden drafting $15; exp2 $3; exp3 $10. Each script counts tokens before a paid call and refuses the call that would cross its cap. A cap is raised only by the owner.
- **D-15: TRAIN for the first experiment, DEV for comparisons, TEST once.** Plan 10-03 uses TRAIN groups only. Plan 10-07 reads golden items with `split: dev` only. No plan of these waves reads a `split: test` item's result; the TEST half is for the registered regression of a later wave.
- **D-16: Baseline is the repository as it is.** Plan 10-05 uses no rule set, no attributes, no cleaning, the default profile of the forced doc type (`contract_legal`) and the active default embedding profile, under `RAG_INGEST_PIPELINE=unified`, `RAG_INGEST_ASYNC=on`, `RAG_PIPELINE=v2`.
- **D-17: Versions in the baseline.** Act-as-document: each consolidated version of an act is ingested as a version of the same lineage (same `source_key`), oldest first, so the current version is current. Article-as-document is a later arm.
- **D-18: Activation only through existing gates.** No plan of these waves activates an embedding profile or a binding, changes a language declaration or calibrates a refusal threshold.

### Golden set (plan 10-06)

- **D-19: Contract unchanged.** Items use the existing `GoldenItem` contract; legal question types are `tags`.
- **D-20: Human review.** At least 150 items are reviewed by an Italian-reading lawyer named by the owner (owner decision of 2026-11-28). Approval is recorded only by the reviewer's own input; no code path or session marks an item human-approved.
- **D-21: Freeze.** v1 is frozen with its SHA-256 before plan 10-07 reads it. A later change is a version bump.

### Authoritative resources (v2)

- **D-22: Admission rule.** A terminology, corpus, benchmark or model resource is used only when (1) it comes from the body that maintains it or from its authors, (2) its licence or terms were read on that body's own page and the wording is saved with the date, and (3) the wording covers the intended use. Three uses are told apart and each needs cover: `eval` (private evaluation), `train` (fine-tuning data) and `serve` (data shipped in a customer-facing site, such as dictionary entries). A resource whose terms are unclear, or were confirmed only through a secondary source, is not used for that use and is recorded as not used with the reason.
- **D-23: One register.** Every resource has one row in a register kept with the phase records (source page, licence wording, date read, language, size, access route, cost, admitted uses, hash of each file taken). A plan that uses a resource first checks its row.
- **D-24: Nothing in git.** Thesaurus dumps, benchmark files, derived dictionary files, probe sets, training pairs and model weights are never committed, on any branch. They live in the session scratchpad, under `eval/golden/private/legal/` (git-ignored) and in the private `eval-artifacts` bucket of the legal project. The repository gets the register, counts, hashes and metric tables. Build scripts go to `ops/orchestrator-briefs` under `eval-legal/`, as the corpus scripts do (D-03).

### Terminology and identifiers (v2)

- **D-25: Terminology is tenant data.** The legal dictionary is stored in the Phase 4.1.1 terminology store as data of the legal eval organisation (tenant layer). It is written only through the existing admin import path, so every write is versioned and audited; no session writes the `rag_term_*` tables with SQL. The second, empty organisation of plan 10-05 keeps no dictionary and serves as the isolation check. Which layer the production project uses is decided at go-live (owner decision).
- **D-26: Equivalence only, Italian only.** Imported entries are equivalences inside Italian: a preferred term with its non-preferred terms and synonyms, and an abbreviation with its expansion. Broader, narrower and related terms are never imported as synonyms. No translation pair is imported (D-06).
- **D-27: Selection is registered and fitted on TRAIN.** The rules that select entries from each source (source metadata such as domain and reliability, and occurrence counts) are written in `10-GATES.md` before the build. Occurrence counts come from TRAIN-split documents only. No golden question, no DEV or TEST document and no evaluation result is read when entries are selected.
- **D-28: Terminology arms.** The dictionary is measured as arms on DEV items against the same site without it: query-time expansion (`RAG_TERMINOLOGY`), its dense variant (`RAG_TERMINOLOGY_DENSE`) and the lexical dictionary (`RAG_LEXICAL_DICTIONARY`, after `rag:relex`). Each switch is an environment value of the legal deployment (D-05). A source can be measured alone, so a source that adds nothing is left out.
- **D-29: Gazzetta Ufficiale.** It is re-checked on its own pages by the research. It enters the corpus only under D-22; otherwise it stays out, because Normattiva carries the same acts with structure and validity dates.
- **D-30: Canonical keys are the official identifiers.** The document key of a national act is its URN:NIR as the source gives it, of an EU act its CELEX number with the ELI address as an alias, of a Constitutional Court decision its ECLI. Keys are carried in the corpus side files and imported as document attributes; none is written in the repository. Unit-level keys and their resolution are the proposed capability CAP-C of Phase 9. Until it exists, the document-level keys and the tenant identifier patterns feed the existing identifier index (`RAG_IDENTIFIER_INDEX`, `RAG_IDENTIFIER_FILTER`).
- **D-31: Abbreviation table.** The table of legal abbreviations is built from official drafting and citation rules found by the research, reviewed in full by the lawyer reviewer, and imported as `abbreviation` entries of the dictionary. It is also the seed of the alias table CAP-C would need.

### Public benchmarks (v2)

- **D-32: Suitability rules come first.** A public set counts as suitable for retrieval question answering only when all of these hold: Italian text; terms read on the primary page allow evaluation use; it has queries with relevance judgements, or questions with an answer key whose supporting text is or can be put in a searchable corpus; it is not only a classification or entity-tagging task. The rules are registered in `10-GATES.md` before any benchmark file is opened. A suitable set enters the public class of the scorecard. An unsuitable set is auxiliary: it may be reported next to a model arm and never decides anything.
- **D-33: Derived probes are named as such.** When a classification set is turned into a retrieval probe (for example known-item or topic retrieval over its documents), the derivation is registered before it is built, the probe is labelled derived in every record, and it measures the retriever stack only (embedding, lexical, fusion, rerank), not site configuration such as chunking rules.
- **D-34: Public dev and public test.** Each public set that is used is divided once into a public-dev part for arm comparisons and a public-test part read only by the scorecard. Where the set ships its own test split, that split is the public-test part. Nothing from a public-test part is used for training, entry selection, prompt writing or tuning.
- **D-35: No overlap with TRAIN.** A corpus document that is also a document of a public dev or test part is never assigned to the TRAIN split and never enters fine-tuning data. The corpus split step applies this rule from the public sets' identifier lists before the split is written.
- **D-36: No circular reading.** An arm built from a resource is not judged on a probe whose queries or labels come from the same resource. Such a cell is recorded as circular and not read.

D-37 is not used in this file, so that "D-37" keeps meaning the pre-registration decision of Phase 4.2 that D-13 follows.

### Model arms and fine-tuning (v2)

- **D-38: Candidates are chosen by result.** The frozen candidates are the reference `text-embedding-3-small`, `BAAI/bge-m3`, `voyage-law-2` (no Italian claim by its vendor; it is measured), `voyage-4-large`, `Qwen/Qwen3-Embedding` and each Italian legal sentence encoder the research verifies. Masked-language Italian legal encoders are not retrievers and are compared only after fine-tuning (D-40). No candidate is preferred for its name; G1 and G4 rules decide.
- **D-39: Fine-tuning on TRAIN only.** The fine-tune arm uses the Phase 6.1 pipeline as it is on trunk (base models and settings of `eval/config/finetune.json`, unedited), with the legal eval tenant's consent recorded first. Training pairs come only from TRAIN-split document groups. DEV and TEST groups, golden items and every public benchmark document are excluded before query generation; the script asserts the exclusion for each pair and the record gives the counts. A fine-tuned model is first scored in memory on DEV items and on the public-dev parts. It is bound to a slot and re-embedded only if G rules call it worth a database profile, and then only through the existing EMB-05 path (D-18).
- **D-40: Italian legal encoder as a base.** Fine-tuning a base that `eval/config/finetune.json` does not list (an Italian legal encoder) is an optional side arm, in memory only, with scratch scripts and the same TRAIN pairs. It needs the owner's approval of its cost. If it is shown better, serving it is proposed as a normal product plan outside this phase.
- **D-41: Training and serving cost are owner decisions.** Renting a GPU for training and running an endpoint for a fine-tuned model are new resources. Each has its own cap, reported separately from the $32, and is approved before the plan that spends it starts.

### System prompt (v2)

- **D-42: The legal prompt is deployment configuration and an arm.** The legal system prompt is the `RAG_SYSTEM_PROMPT` value of the legal deployment with `{{context}}` kept; its text is kept outside the repository. It carries the notice that the site gives no legal opinion. It is measured on DEV items against the general prompt on answer-level metrics, and the strict refusal text must stay unchanged. The lawyer reviewer reads the prompt and the notice wording before the arm runs.

### Scorecard and go-live (v2)

- **D-43: Two references (DOM-02; orchestrator relay of 2026-11-28, about 22:55Z).** The general default configuration is the repository's shipped defaults, the incumbent that `rag_eval.regression` loads, plus only what the site needs to run at all (Italian language settings, deployment mode, keys). It is written down and hashed before any run. General production already runs other values (v2 retrieval, lexical search and a Voyage reranker), so that live configuration is recorded and hashed as the second reference, and for Legal it is the go-live reference: the legal configuration must be shown better than both. The corpus of each arm is built from the same file manifest. The D-16 baseline of plans 10-05 and 10-07 stays the reference of the DEV experiments registered in G1 to G4.
- **D-44: Legal configuration.** After the DEV arms, one record lists the legal configuration: the candidates that their gates selected and the owner accepted (terminology sources, embedding or binding, fusion, reranker, structure rules, prompt). Nothing enters it for another reason.
- **D-45: Scorecard kinds and verdict (DOM-01, DOM-03 to DOM-05, DOM-12).** The scorecard compares the legal configuration with each reference of D-43 on three kinds of items: the public-test parts (D-34) or the recorded reason none fits, the real TEST set of D-49, and the questions the site must refuse. It reports retrieval, answer quality and citations, refusal and latency, overall and per gated slice, with paired differences and 95% intervals. One target metric is registered before the run. The verdict is `better` when the target's paired 95% interval lies above zero and no kind and no gated slice falls beyond the noise band, read by `rag_eval.ship_check` on gate population `real`. Otherwise the verdict is `no_gain`, the site goes live on the reference configuration, and the record says so. Settings are never adjusted by hand after a result was seen; a new attempt is a new registration on real items no arm has read.
- **D-46: Go-live needs the record.** No legal production project is built before a scorecard record exists. The configuration written into the production deployment is the one the record names.
- **D-47: TEST is read by registration only.** The scorecard is a registered regression: its plan is committed and pushed before the run, and each read of a TEST or public-test part is a line in `eval/decisions/test-split-ledger.jsonl`. A real TEST set is read once per registered arm. A later attempt (for example after the Phase 9 capability arms) needs real items that no arm has read (DOM-05), so the reviewer's real set is written in two sealed batches when the owner agrees to the extra work; otherwise a second attempt waits for new items.
- **D-49: The scorecard population is real (DOM-06).** `ship_check` on population `real` counts only items written or labelled by a person through the existing review path. A machine-drafted item does not count, even after review. The lawyer reviewer therefore writes and labels a real set through that path: at least 100 TEST items, 25 of them no-answer, from TEST-split document groups, frozen with a hash before any arm reads them. The machine-drafted golden v1 of plan 10-06 (with its 150 reviewed items) serves selection on DEV and is reported in the scorecard as a second, non-gating table.
- **D-50: Splits follow the tools' hash rule.** The eval harness and `calibrate refusal` keep only items whose `split` equals the tools' own hash of the item id. Relabelling an existing set silently drops items and can leave the calibration holdout empty. Every golden or real item set of this phase therefore assigns item ids so that the tool's hash split agrees with the document-group split, the count kept by the tool is checked against the count written before any run, and a mismatch stops the plan.
- **D-51: Public address (ENV-08; owner decision of about 22:05Z).** The legal site's public address is `rag-leg.laoxiang.app`. It is attached to the pre-launch Vercel project now and re-pointed to the clean production deployment at go-live. `NEXT_PUBLIC_SITE_URL` and the Supabase Auth Site URL and Redirect URLs of the deployment that holds the address follow it.

### Egress, spend, review (v2)

- **D-48: Data sent to third parties.** Every arm that sends corpus or question text to a vendor (hosted embeddings, rerankers, generation and judging models, query generation for fine-tuning, a rented GPU host) is listed with the vendor's retention terms read on the vendor's own page and with a local alternative. Evaluation runs send public legal text and drafted questions only. Sending real customer questions from the live site is a separate owner decision in the configuration record (D-44); a candidate the owner declines for the live site cannot be part of the legal configuration.

The spend caps of D-14 stand. Each new activity (public probes, terminology arms on the site, fine-tuning, the system prompt arm, the scorecard) has its own cap in `10-GATES.md`, enforced before each paid call, and is listed for the owner as a new resource. The lawyer reviewer's work grows beyond the 150 golden items by the abbreviation table (D-31), a sample of dictionary entries, the prompt and notice (D-42) and, if the owner agrees, a blind sample of scorecard answers; the hours are an owner decision.

### Decisions after research (v2, 2026-11-28)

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

### Plan structure (v2)

Plans 10-01 to 10-07 keep their numbers, waves and gates. v2 amends them only for: owner decisions already made and the new ones (10-01), the public-benchmark overlap rule in the split step (10-02, D-35), and references to the new records. New plans are appended from 10-08. The capability arms of Phase 9 are planned when Phase 9 is planned; their reading rules are registered now, and the tenant files they need (identifier patterns, alias seed) are prepared by this phase.

### Claude's discretion

- Script structure, file names inside the scratch directories, the exact stratification cells when a cell is empty, and the wording of record files.

</decisions>

<deferred>
## Deferred

- Docling sidecar hosting (not needed: Markdown input).
- The capability arms (after Phase 9) and the go-live itself (Phase 8 checklist): later waves. v2 plans the terminology, public benchmark, model and prompt arms, the configuration record and the scorecard.
- Phase 9 capabilities.
- Finance.
- The legal production project and the go-live itself (Phase 8 checklist, later wave).
- `myrag-staging`: not used by these waves; they run on the legal pre-launch project.

</deferred>

<canonical_refs>
## References

- `.planning/research/legal/` (CORPUS, GAP-ANALYSIS, EMBEDDING-EVAL, GOLDEN-SET, OWNER-STEPS; v2 adds TERMINOLOGY, BENCHMARKS, MODELS)
- `.planning/proposed/v6.0-domain-sites/briefs/DOMAIN-BRIEFS.md` on branch `plan/domain-briefs` (owner-approved; shared principles and Brief 2)
- `10-RESEARCH.md` and `10-PATTERNS.md` in this directory (v2)
- On branch `plan/v6-domain-tuning` (the milestone session's branch; read with `git show origin/plan/v6-domain-tuning:<path>`): `.planning/proposed/v6.0-domain-sites/REQUIREMENTS.md` (DOM-01 to DOM-14, ENV-08), `DOMAIN-SCORECARD.md`, and the medical precedent `phases/08.1-medical-site-tuning/` (plans, gates, `configs/`, plan check)
- `.planning/proposed/v6.0-domain-sites/` (MILESTONE, REQUIREMENTS, ROADMAP)
- Medical precedent on `ops/orchestrator-briefs`: `handoff/eval-medical/` (scripts, summary), `eval-medical/DRY-RUN.md`, `handoff/research/`, `handoff/ledger/cloud-sessions.md` (2026-11-26 entries)
- `AGENTS.md` section 6; `README_RAG_PIPELINE.md`; `.planning/LIVE-RUNBOOK.md`
</canonical_refs>
