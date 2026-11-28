# Legal ingestion and retrieval: capability gap analysis

**Status:** PROPOSED (planning branch `plan/legal-domain`; nothing here is approved or built)
**Date:** 2026-11-28. Read-only analysis against `origin/main` at `8433fdfb` (merge train 48). No code was run.
**Precedent:** the medical gap analysis (`handoff/research/医疗导入前置能力差距分析.md` on `ops/orchestrator-briefs`), which became Phase 3.3.
**Rule that governs every proposal here:** the domain-neutrality rule at the top of `.planning/REQUIREMENTS.md`. Every pattern, abbreviation, act name and reference style is tenant data kept outside the repository. Capability names and descriptions below contain no legal vocabulary; the legal examples appear only in this research note to explain the need.

## 1. Conclusion

- **The first baseline ingest needs none of the missing capabilities.** As with medical, the corpus can be ingested with the repository as it is (unified pipeline, forced doc type, default chunker), provided the corpus build converts the sources to Markdown outside the repository (section 3, item 1).
- Of nine legal needs, **three are already met by existing switches**, **three are partly met**, and **three are not met by any generic capability**:
  - not met: (a) inline numbered units inside a section (the comma and lettera level) as addressable, citable units; (b) point-in-time retrieval ("the text in force on date D") with dates supplied at import; (c) canonical reference keys: resolving a citation in a query or in a text to the unit it names, and following references one hop.
- These three become a **proposed generic-capabilities phase (Phase 9) placed before the Legal phase (Phase 10)** in the proposed milestone. Finance reuses all three (numbered paragraphs of standards, restated and superseded statements, paragraph references).
- **Phase 10 does not wait for Phase 9 to start.** Its first four waves (site, corpus, in-memory experiment, baseline ingest, golden set) need only trunk. The baseline failure report of Phase 10 then confirms or reorders the Phase 9 priorities before Phase 9 code is written. This is the order the medical work followed (baseline first, then Phase 3.3).

## 2. Needs and coverage

Status words: **exists** (on `main`, behind a switch), **partial** (a mechanism exists but does not cover the need), **missing** (no generic capability).

| # | Legal need | Covered by | Status | Gap |
|---|---|---|---|---|
| 1 | Read the official machine-readable sources (XML with explicit structure, HTML) | `src/lib/rag/ingest/parsers/chain.ts`: txt, md and csv in process; PDF, DOCX and HTML through the Docling sidecar; XML answers `unsupported_format` | partial | No XML input, and HTML needs the sidecar. Workaround with no code: the corpus build converts each source file to Markdown (one `#` heading per structural level) before the manifest is written |
| 2 | Cut at article level; keep an article whole; split a long article at its numbered items | `contract_legal@1` with the `legal_clauses` chunker (03-19): recognises `Art. N`, `Articolo N`, numbered lines and lettered items; `RAG_SECTION_RULES` (Phase 3.3): tenant heading patterns with levels 1 to 6, flag `iu`, restart markers | exists | The shipped clause patterns are case-sensitive and miss upper-case and unnumbered article headings and container headings written as plain lines. A tenant rule set covers all of these as tenant data. No code gap |
| 3 | Address the numbered units inside a section (second and third level: numbered paragraph, lettered item, including inserted numbers such as `2-bis`) so that a chunk knows which units it holds and a citation can name them | `rule_sections` treats only whole-line headings as path elements; `legal_clauses` treats numbered lines as items of the open clause and never records them | **missing** | No structured unit locator on chunks; an inline marker ("2-bis. text…") cannot be a path element without making the whole line the path; inserted numbering (`-bis`, `-ter`) is not ordered |
| 4 | Versioned texts: several consolidated versions of one act, each valid for a period | Document lineage (`lineage_id`, `version`, `is_current`); `documents.effective_from` / `effective_to` copied to chunks (0801, 0807); `RAG_VERSION_SCOPE` with `retrievalFilters.versions` | partial | (i) effective dates come only from text rules or the optional LLM step, never from the import manifest, although the official source states them exactly; (ii) granularity is the document version: one article amended inside an act cannot carry its own period unless each article is its own document; (iii) superseded versions lose their vectors at publish (owner-confirmed design D-58), so history is lexical-only |
| 5 | Point-in-time questions ("as in force on date D") | `RAG_EFFECTIVE_DATES=true` filters on today's date only (`p_effective_on` never comes from the request); a version range keeps versions whose period overlaps the range | **missing** | No as-of date in the request or derived from the question; a range is not a point; no golden category for it (use tags, section 5) |
| 6 | Citations to norms in questions ("article N of act X") must find that unit | `RAG_IDENTIFIER_INDEX` and `RAG_IDENTIFIER_FILTER` with tenant patterns (`rag_identifier_patterns`, 20 per tenant); `RAG_TERMINOLOGY` for abbreviations | partial | The index stores the literal string after normalisation. Two spellings of one reference are two keys; a chunk that *is* the cited unit usually does not contain its own full citation; nothing maps a citation to the unit it names |
| 7 | Cross-references between units ("as provided by article N", "see paragraph M") | none. The `references` checked by `injection_check` are user @mentions; `expand_parents` fetches a hit's parent only | **missing** | No outbound-reference record on chunks, no resolution, no one-hop expansion |
| 8 | Act-level metadata (type, number, date, issuing body, subject) for filters and for the embedding header | `RAG_DOC_ATTRIBUTES`, `RAG_ATTRIBUTE_HEADER`, `RAG_ATTRIBUTE_FILTER` (Phase 3.3); manifest rows carry `attributes` | exists | None. Limits are 30 definitions and 200 characters per value, enough here |
| 9 | Abbreviations and alternative names of acts | `RAG_TERMINOLOGY` (Phase 4.1.1): per-tenant entries, kinds `abbreviation` and `alias`, CSV import | exists | None for expansion. Mapping an alias to a canonical act key belongs to item 6 |

Smaller observations that need no new capability:

- **Doc-type detection** has no cues for statutes or decisions. The manifest forces `doc_type`, so detection is not used.
- **`voyage-law-2` declares no Italian** in `config/rag/embedding-model-languages.json` (`en`, `zh` only; `src/lib/rag/embeddings/catalog.ts` records "none covers Italian"). With `RAG_SUPPORTED_LANGUAGES=it` this declaration matters. It is evidence-driven configuration: the in-memory experiment and the binding comparison decide whether the declaration may change, through a normal plan (EMBEDDING-EVAL.md).
- **A 768-dimension Italian encoder** has no provider, catalog entry, profile or index today (the medical dry run found the same). It is built only if the in-memory experiment shows a gain worth it.
- **Parent-child** parents are cut by Markdown structure, or by rule sections when `RAG_SECTION_RULES` is on (Phase 3.3 criterion 2). Article-as-parent with paragraph-sized children is therefore available once item 2 is configured.
- **Court decisions** carry personal data even after the source's own anonymisation. This is a corpus and policy matter (CORPUS.md), not a capability gap.
- **The golden item schema** has no legal category. The existing categories (`exact_term`, `stale_version`, `version_compare`, `identifier_near_miss`, `no_answer`, `multi_passage`) plus `tags` are enough; no contract change is proposed (GOLDEN-SET.md).

## 3. Item notes

**Item 1 (source formats).** The official sources publish structured XML, in which article, paragraph and item boundaries and validity periods are explicit elements. Parsing PDF renderings of the same texts would throw that structure away and need the Docling sidecar, which has no host yet. The corpus build therefore converts XML to Markdown and writes a side file per document with the structure and validity data it read. The converter is domain tooling and lives with the corpus scripts on `ops/orchestrator-briefs` (as the medical scripts do), never in `src/`. A generic "structured markup input" parser (an element-to-heading map supplied as tenant data) is listed as optional capability D; it is not needed for the eval.

**Item 3 (units inside a section).** Two effects make this the most important gap. First, answers: a lawyer cites "article N, paragraph M, letter x", and the citation record today carries only the section path, which stops at the article. Second, retrieval: long articles are split at item boundaries, and the pieces after the first lose the lead-in sentence that gives the items their meaning (the `legal_clauses` chunker repeats the heading, not the lead-in, except for the three shipped lead-in phrases).

**Items 4 and 5 (versions and time).** There are two ways to model versions with today's code, and they are an eval arm, not a decision for this note:
- *Act as document*: each consolidated version of an act is one version in the act's lineage. Simple and compact; a change to one article creates a whole new version, and questions about one article's history search whole-act versions.
- *Article as document*: each article is its own lineage (`source_key` = act identifier plus article number) and each amended text of that article is a version with its own period. Exact per-article periods with no new code, but tens of thousands of small documents, and the act context must come from the attribute header.
Both need the dates from the import manifest (capability B1). Neither gives a point-in-time answer without capability B2.

**Items 6 and 7 (references).** The identifier index answers "which chunks contain this string". The legal need is "which unit does this string name". The missing piece is a canonical key: a tenant-supplied pattern with named groups and a key template turns each spelling of a reference into one key; each unit gets its own key from its document's attributes and its unit locator (capability A); retrieval then has an exact leg from a cited key to the unit. Following references from a retrieved unit to the units it cites is the same lookup applied to the outbound keys stored on the chunk.

## 4. Proposed generic capabilities (Phase 9, PROPOSED)

Names and descriptions are domain-neutral. Sizes: S (one to three plans), M (four to eight), L (more than eight). Each is behind its own switch, off by default, and off reproduces today's behaviour byte for byte.

### A. Unit locators — size M

- An addition to tenant section rule sets (Phase 3.3): a heading entry may be marked *inline*, with a capture group for its marker. An inline unit starts at the marker and its path element is the rendered marker (from a tenant template such as `{name} {marker}`), not the whole line.
- Inserted numbering: a rule set may list the ordered suffixes that sort between integers, so the increasing-number check and unit ordering stay correct.
- Each chunk records the units it holds as structured data (a list of `{level, name, marker}` paths, first and last unit), next to `section_path`.
- When a section is split, each later piece repeats the section's lead-in text up to its first inline unit (bounded by a token cap), in the embedding and lexical text and in the text sent to the model.
- Citation records carry the unit path, so an answer can name the exact unit.
- Reuse: numbered paragraphs of accounting and technical standards, numbered clauses of contracts and policies.

### B. Import-supplied validity and point-in-time retrieval — size M

- **B1.** Backfill manifest rows and upload requests may carry `effective_from`, `effective_to` and `version_label`. Values are validated, stored with origin `import`, and win over rule extraction. No parser or LLM call.
- **B2.** `retrievalFilters.as_of` (a date). With the switch on, every leg keeps only versions whose period contains that date; it implies a non-current version scope and bypasses the semantic cache as `version_scope` does today. The query layer's existing date normalisation may propose `as_of` from an explicit date in the question, recorded on the trace; without the query layer only an explicit filter applies.
- **B3 (owner decision, optional).** Keep dense vectors for superseded versions of documents whose lineage is marked "history kept", so point-in-time questions are not lexical-only. This reverses the D-58 design for marked lineages only and costs storage; it is proposed as a separate, later decision with measured evidence from B2.
- Reuse: restated financial statements, superseded policies and price lists, standards with effective dates.

### C. Canonical reference keys — size L

- **C1.** Tenant reference patterns: a pattern with named groups plus a key template (for example `{doc}:{unit}`), and an alias table that maps document names and abbreviations to a document key (fed from the terminology dictionary's `alias` and `abbreviation` entries and from a document attribute flagged as the document key). Validated and run in the existing time-boxed pattern worker.
- **C2.** Every unit gets its own key (document key from attributes, unit part from capability A). Every chunk stores the keys of its units and the keys it cites (outbound references), capped per chunk.
- **C3.** Retrieval: a reference in the question resolves to a key and adds an exact leg that returns the chunks holding that unit (current version, or the `as_of` version with B2), fused by RRF like the other deterministic legs. An unresolved reference changes nothing.
- **C4.** One-hop expansion (switch, off by default): after rerank, the units cited by the top results may be fetched and appended within a fixed token budget, marked as referenced context, run through the same access, tenant, injection and source re-validation checks as any other chunk.
- Reuse: paragraph references in standards, clause references in contracts, cross-references in technical manuals.

### D. Structured markup input — size M, optional, recommended to defer

- An in-process parser for XML and HTML driven by a tenant-supplied element map (which elements are headings of which level, which are body, which are skipped), producing the same Markdown the chunkers already read. External entities and DTD loading are disabled; size and depth are capped.
- Not needed for the eval, because the corpus build converts outside the repository. Needed only when a customer uploads such files directly.

### Suggested order

A, then B1, then C1 to C3, then B2, then C4. D and B3 only on a later decision. The Phase 10 baseline failure report (plan 10-07) is the evidence that confirms or changes this order before Phase 9 is planned in detail.

## 5. Baseline and research configurations

- **Baseline (no new capability):** Markdown produced by the corpus build, `doc_type` forced to `contract_legal` per manifest row, `RAG_INGEST_PIPELINE=unified`, `RAG_PIPELINE=v2`, default `legal_clauses` chunker, `openai-3-small-1536`, no rule set, no attributes, no cleaning. Act-as-document modelling, current versions plus the selected historical versions as lineage versions.
- **Configuration arm (tenant data only, no code):** a tenant section rule set (article level and container levels, case-insensitive), document attributes with the attribute header, tenant identifier patterns for the common reference spellings, a terminology file for abbreviations, Italian stemming, BM25 scoring, a reranker. Everything in this arm is an import file kept outside the repository.
- **Capability arms (after Phase 9):** A, B and C each as its own arm against the configuration arm.

## 6. Not verified

- Whether real converted texts satisfy a rule set's conformance check at a useful rate (measured in plan 10-05 on a sample).
- The share of real questions that cite a norm or ask for a past version. The golden set design fixes a share by construction; production shares are unknown until a site has users.
- Chunk counts and database size (CORPUS.md gives estimates; plan 10-02 measures them).
- Whether the `legal_clauses` chunker's 768-token budget fits the article length distribution of the codes (plan 10-02 reports the distribution).
