# Phase 10: Legal Domain Site - Context

**Status:** PROPOSED (plans written and checked; not approved, not started)
**Gathered:** 2026-11-28
**Mode:** auto (no questions asked; every gray area was decided on the planner's recommendation and is listed for the owner in `.planning/research/legal/OWNER-STEPS.md`, Part 3)
**Planned on:** branch `plan/legal-domain` from `main` at `8433fdfb` (merge train 48)

<domain>
## Phase Boundary

This phase stands up the legal site and measures retrieval on a real legal corpus. It is live and evaluation work: it adds no product code, no migration and no default. Its committed outputs are record files with counts, hashes and metric tables under `eval/reports/phase-10-live/` and the plan summaries. Everything with corpus or question text stays in git-ignored paths, the session scratchpad and the private `eval-artifacts` bucket of the legal project.

The first four waves (plans 10-01 to 10-07) are planned here. Later waves (fusion and identifier arm, structure configuration arm, domain binding gate, capability arms after Phase 9, the owner's settings decision, go-live checks) are planned after plan 10-07, because their content depends on its results.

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

- **D-07: Sources.** Normattiva open data, EUR-Lex Italian versions, Corte Costituzionale open data, as in `.planning/research/legal/CORPUS.md`. Cassazione, administrative courts and Gazzetta Ufficiale are out unless the owner decides otherwise (owner decisions 3 and 4).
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
- **D-20: Human review.** At least 150 items are reviewed by an Italian-reading reviewer with legal training named by the owner (owner decision 7). Approval is recorded only by the reviewer's own input; no code path or session marks an item human-approved.
- **D-21: Freeze.** v1 is frozen with its SHA-256 before plan 10-07 reads it. A later change is a version bump.

### Claude's discretion

- Script structure, file names inside the scratch directories, the exact stratification cells when a cell is empty, and the wording of record files.

</decisions>

<deferred>
## Deferred

- Docling sidecar hosting (not needed: Markdown input).
- Harness-driven end-to-end answer evaluation on the site, the fusion, structure, binding and capability arms, refusal calibration, the legal real set written by the reviewer, the legal scorecard against the general default configuration (DOM-01 to DOM-09, `DOMAIN-SCORECARD.md`), the owner's settings decision and go-live: later waves, planned after 10-07. Go-live depends on the scorecard record; with no tuned arm shown better the site ships with the default and a recorded `no_gain` verdict.
- Phase 9 capabilities.
- Finance.
- The legal production project and the go-live itself (Phase 8 checklist, later wave).
- `myrag-staging`: not used by these waves; they run on the legal pre-launch project.

</deferred>

<canonical_refs>
## References

- `.planning/research/legal/` (CORPUS, GAP-ANALYSIS, EMBEDDING-EVAL, GOLDEN-SET, OWNER-STEPS)
- `.planning/proposed/v6.0-domain-sites/` (MILESTONE, REQUIREMENTS, ROADMAP)
- Medical precedent on `ops/orchestrator-briefs`: `handoff/eval-medical/` (scripts, summary), `eval-medical/DRY-RUN.md`, `handoff/research/`, `handoff/ledger/cloud-sessions.md` (2026-11-26 entries)
- `AGENTS.md` section 6; `README_RAG_PIPELINE.md`; `.planning/LIVE-RUNBOOK.md`
</canonical_refs>
