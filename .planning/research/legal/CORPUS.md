# Legal eval corpus: sources, licences, size, download plan

**Status:** PROPOSED (planning branch `plan/legal-domain`)
**Date:** 2026-11-28. Web facts were checked that day. Each is marked **V** (read on the page given), **V2** (confirmed only through a secondary source or a search snippet) or **U** (not verified; from memory). Nothing was downloaded into the repository and no corpus file may ever be committed.
**v2 (2026-11-28, branch `plan/legal-phase10-v2`):** the licence and access facts of section 2 were read again on the primary pages; the changes are listed in section 8 and the full evidence is in `BENCHMARKS.md`, Part A. The selection design of section 3 is unchanged.
**Precedent:** the medical corpus (`handoff/eval-medical/summary.md` and `eval-medical/DRY-RUN.md` on `ops/orchestrator-briefs`).

## 1. Recommendation

Build corpus v1 from three sources, all Italian-language, all with a stated reuse licence:

1. **Normattiva open data** (state legislation, consolidated, with validity dates): the core, about 70% of the tokens.
2. **EUR-Lex, Italian-language versions** (EU regulations and directives): about 15%.
3. **Corte Costituzionale open data** (decisions): about 15%, the only case law in v1.

Leave out of v1: **Corte di Cassazione (SentenzeWeb / Italgiure)** and **Giustizia Amministrativa full texts** (no verified permission for automated download; documented personal-data problem for the first, full texts deliberately excluded from open data for the second), and **Gazzetta Ufficiale** as a source of its own (its home page allows reproduction with the source named, but it has no API and no validity dates; Normattiva carries the same acts with structure and validity dates). These are owner decisions 3 and 4 in OWNER-STEPS.md.

## 2. Sources

### 2.1 Normattiva (IPZS) — use

| | |
|---|---|
| Licence | Site notice: "La riproduzione dei testi forniti nel formato elettronico è consentita purchè venga menzionata la fonte, il carattere non autentico e gratuito." **V** (https://www.normattiva.it/staticPage/legal; the same sentence is on https://dati.normattiva.it/note-legali). Open data: "a decorrere dal 1° gennaio 2026 sarà possibile scaricare e utilizzare con licenza “Creative Commons CC BY 4.0” e medesima paternità i dati inerenti a tutti gli atti normativi pubblicati sul portale Normattiva", in original, point-in-time and multi-version form, **V** (https://dati.normattiva.it/Dati-disponibili, read with a browser engine) |
| Redistribution | Allowed under CC BY 4.0, with attribution: the source, and that the text is not authentic and is free |
| Access | Open data portal launched 24 February 2026, **V** (https://www.ipzs.it/news/comunicati-stampa/normattiva-al-via-il-portale-open-data). API base `https://api.normattiva.it/t/normattiva.api`, endpoints under `/bff-opendata/v1/api/v1/`, **V** (specification PDF linked from the portal). Act by URN: `POST /atto/dettaglio-atto-urn` with `urn:nir:…`, one article per call; per-article validity fields `articoloDataInizioVigenza` and `articoloDataFineVigenza`, **V** (probed). Asynchronous bulk export (`/ricerca-asincrona/nuova-ricerca`) returns a ZIP in Akoma Ntoso, HTML, JSON or XML with a `dataVigenza` parameter. Pre-built collections (23, among them "Codici" with 40 acts) download without an e-mail address through `/collections/download/collection-preconfezionata`, **V** |
| Key, limits | No key and no registration: the production API answered 15 documented calls with a generic User-Agent, **V**. The `email` field of the asynchronous export is optional in the API, **V**; the portal's web form requires one. Stated limits: 7,000 acts per search or export, 12 months for the "aggiornati" search, HTTP 529 when overloaded, **V**; no rate limit is stated. `robots.txt` of the main site disallows `/ricerca/` and `/mfr/ricerca/`, **V**. A plain request to the open-data host's `robots.txt` is refused by a web application firewall (HTTP 409), **V**; the documented API paths were not refused |
| Point in time | Yes: `dataVigenza`, the URN version suffix (`!vig=yyyy-mm-dd`, `@originale`), and per-article validity dates, **V** (probed on one article at an arbitrary date). This is the only source that gives exact validity periods at article level. A validity period can change while the article's own sentence stays the same (only the update notes differ) |
| Size | Not published as one number. Collection counts, **V**: "Regi decreti" 91,346; "DPR" 47,763; "Decreti Legislativi" 2,939; repealed acts 124,045. More than 200,000 acts since 1861 is **U** |
| Personal data | Low. Decrees addressed to individuals contain names; the selection excludes them |

Attribution line to keep with the corpus: "Fonte: Normattiva (www.normattiva.it), Istituto Poligrafico e Zecca dello Stato. Licenza CC BY 4.0. Testi privi di carattere di ufficialità e gratuiti. Estrazione del <date>."

The Constitution and the four codes are on Normattiva as consolidated texts with article-level validity dates, **V**. Three of the codes are annexes of their approving decree and must be addressed with the annex number (civil code: annex 2 of royal decree 262 of 1942; criminal code and code of civil procedure: annex 1). URNs and conversion points are in `BENCHMARKS.md`, section A.5.

### 2.2 EUR-Lex, Italian versions — use

| | |
|---|---|
| Licence | "Unless otherwise specified, you can re-use the legal documents published in EUR-Lex for commercial or non-commercial purposes." Editorial content, summaries and consolidated texts are "licensed under the Creative Commons Attribution 4.0 International licence"; metadata is CC0 1.0, **V** (https://eur-lex.europa.eu/content/legal-notice/legal-notice.html, read with a browser engine; a plain client gets HTTP 202 and an empty body). Basis: Commission Decision 2011/833/EU, Article 4 (reuse "for commercial or non-commercial purposes", "without charge") and Article 6 (source acknowledgement, no distortion), **V** |
| Access | Anonymous REST with content negotiation: `https://publications.europa.eu/resource/celex/<CELEX>` with `Accept` and `Accept-Language: it` answers HTTP 303 to the Italian file, **V** (probed). Anonymous SPARQL endpoint `https://publications.europa.eu/webapi/rdf/sparql`, **V** (probed). The webservice needs a registered user and the per-language data dump of in-force acts needs an EU Login, **V** (https://eur-lex.europa.eu/content/help/data-reuse/reuse-contents-eurlex-details.html). No request limit is stated on that page; the Cellar manual was not read, **U**. The plan uses the anonymous REST route for a list of CELEX numbers and never needs the dump |
| Point in time | Consolidated versions with their own CELEX number and date, **U**. Consolidated texts are documentation tools, not authentic |
| Size | About 65,000 Italian-language acts in the MultiEURLEX dataset, **V** (Hugging Face card) |
| Personal data | Low for legislation. Court of Justice case law names parties and is not taken |

Attribution: "© Unione europea, https://eur-lex.europa.eu, 1998–2026".

### 2.3 Corte Costituzionale open data — use, with one condition

| | |
|---|---|
| Licence | "I dati disponibili in vari formati sono rilasciati con licenza Creative Commons (CC BY SA 3.0) per il libero riuso." **V** (https://dati.cortecostituzionale.it/) |
| Condition | Share-alike: a redistributed derivative must carry the same licence. The eval corpus is not redistributed (private bucket only), so the condition is not triggered; it would be if the corpus or a derived dataset were ever published. A customer-facing site that only answers questions with short quotes is a different question for the owner's legal check (owner decision 5) |
| Access | CSV, JSON and XML dumps and a SPARQL page, **V**. Decisions come in three files by period, not by year: 2001 to today 57.6 MB (XML; JSON 56.8 MB, CSV 56.2 MB), 1981 to 2000 36.2 MB, 1956 to 1980 14.9 MB, **V** (HTTP headers). Tier D is one request for the 2001-to-today file and a local selection |
| Size | "circa 20.000" decisions since 1956 on the home page, "circa 18.000" on the download page, **V** (the two pages disagree) |
| Fine-tuning | Share-alike makes use as training data unclear; under D-22 Tier D text stays out of fine-tuning pairs unless the owner decides otherwise (`BENCHMARKS.md`, decision B-5) |
| Personal data | Moderate: party names appear in incidental proceedings. The selection keeps decisions from 2015 on and drops any decision whose text matches the personal-data screen in section 5 |

### 2.4 Left out of v1

| Source | Why |
|---|---|
| Corte di Cassazione, SentenzeWeb / Italgiure | The Court's legal notes (https://www.cortedicassazione.it/it/note_legali.page) allow use "per finalità di studio, aggiornamento professionale e cultura personale, ma comunque non commerciali", forbid "l'elaborazione ed il loro reimpiego, anche con sistemi di Intelligenza Artificiale" and forbid "accessi massivi" with extraction tools, **V**. The SentenzeWeb host itself reset the connection. The data protection authority formally warned the Court in 2024 over names published in clear, **V2**. Italgiure Web proper is a restricted service, **V**. Not admitted for any use; out of v1 by owner decision |
| Giustizia Amministrativa (OpenGA) | The open datasets hold metadata only; full texts are deliberately not offered in bulk, **V** (Questione Giustizia 3/2026). Scraping the search engine has no stated licence |
| Gazzetta Ufficiale | Home page: "La riproduzione dei testi forniti nel formato elettronico è consentita purché venga menzionata la fonte, il carattere non autentico e gratuito.", **V** (https://www.gazzettaufficiale.it/). No named licence, no open-data page, no API, acts as published without validity dates. Admitted by its wording, not used: Normattiva is built on the same archive and carries the acts (D-29) |
| `dossier-legal/italian-legal-corpus` (Hugging Face) | A ready-made compilation of the same sources under CC BY 4.0, but from an unknown publisher, with row counts that disagree with its card, and it relicenses share-alike data. Not used; going to the official sources costs little |

Copyright position: article 5 of law 633/1941 excludes "i testi degli atti ufficiali dello stato e delle Amministrazioni pubbliche" from copyright, **V2**. Editorial additions (notes, headnotes, summaries) and a compiled database stay protected, **U** (standard doctrine). Article 5 removes copyright only; data-protection duties on personal data in decisions remain.

One Italian legal retrieval benchmark with queries and relevance judgements exists: JuriFindIT (895 expert questions over 23,617 units of 159 documents, among them the Constitution and the four codes), **V**; its licence is CC BY-NC-SA 4.0, so its use is an owner decision (`BENCHMARKS.md`, B.4 and decision B-1). The MLEB benchmark has no Italian-language set, **V**. The golden set still has to be built (GOLDEN-SET.md): no public set covers refusal, versions or case law.

## 3. Selection (corpus v1)

Document group = one act (all its versions and all its articles), or one court decision. Groups are the unit of the train/test split (GOLDEN-SET.md). The selection is reproducible: fixed seed 20261128, a `select` script that writes `work/candidates.json`, and a manifest with one row per file and its SHA-256.

| Tier | What | How chosen | Groups | Est. tokens |
|---|---|---|---|---|
| A | Constitution, the four main codes, about 12 large consolidated acts across private, criminal, administrative, labour, tax, data-protection and procurement law | fixed list written into the selection script; reviewed by the owner or reviewer (owner decision 6) | 17 | 4.0 M |
| A-hist | For 30 Tier A/B acts that were amended, two earlier consolidated versions each (validity dates from the API) | the 30 acts with the most amended articles among the selected ones; versions at fixed past dates | (same groups, +60 versions) | 3.0 M |
| B | State acts 2000–2025 (laws, legislative decrees, decree-laws, presidential decrees), general scope only | random, stratified by act type and five-year band; acts addressed to individuals and pure budget tables excluded | 300 | 3.6 M |
| C | EU regulations and directives in Italian, latest consolidated version | 20 fixed (the ones Tier A acts implement or cite most) + 40 random by subject heading | 60 | 2.4 M |
| D | Constitutional Court decisions 2015–2025 (judgments and orders) | random, stratified by year and type; personal-data screen applied | 300 | 1.8 M |
| **Total** | | | **677 groups, about 740 files** | **about 14.8 M** |

The estimates are from typical lengths and are ±40% until plan 10-02 measures them (the medical estimate and its measurement differed by under 1%, but that corpus was sampled before estimating). The plan stops and reports if the measured total exceeds 20 M tokens.

## 4. Size against Supabase Pro

Per-chunk storage model from the medical dry run (heap, HNSW m=64, lexical index): 14.5 KB per `vector(1536)` row, 6.5 KB per `halfvec(1024)` row, about 1.4 KB plus 3.3 times content for the chunk row.

| | Value |
|---|---|
| Chunks at the default profile (768-token clause chunker; about 330 tokens mean) | about 45,000 |
| Database with `openai-3-small-1536` only | about 0.9 GB (1.1 GB with 20% update bloat) |
| Each additional 1024-dimension halfvec profile | about 0.3 GB |
| Baseline + three candidate profiles + one alternative chunk set | about 2.6 to 3.2 GB |
| Supabase Pro included database disk | 8 GB per project, then $0.125 per GB per month, **V** (https://supabase.com/pricing) |
| File storage for originals and the eval archive | under 1 GB of the included 100 GB |
| Cost of the extra project | about $10 per month for Micro compute in the Pro organisation, **V** |

The corpus fits Pro with room for every planned arm. Micro compute (1 GB RAM) is tight for building HNSW on 45,000 rows of 1536 dimensions; the medical database has the same shape and built its indexes, so no compute upgrade is proposed. If index builds time out, the fallback is a temporary Small compute add-on for the build day (owner decision 2).

## 5. Download plan

Mirrors the medical scripts (`select`, `fetch`, `finalize`), kept on `ops/orchestrator-briefs` under `eval-legal/scripts/`, never on `main`.

1. **Confirm licences in a browser** (Normattiva open-data licence page, EUR-Lex legal notice, Constitutional Court data page) and save a dated note of the exact wording with the corpus. Stop if a licence differs from section 2.
2. **Probe**: one request per source, then five, to learn whether a key, a token or a firewall rule applies. Normattiva's asynchronous export confirms each request with a token; an email address is optional and none is given.
3. **Select** with the fixed seed; write `work/candidates.json`.
4. **Fetch**, politely: sequential, one request at a time, 1.0 s between requests, a generic User-Agent, 90 s timeout, four retries with backoff 2, 4, 8, 16 s on errors other than 404; on HTTP 429 or a firewall refusal save state and stop (exit 3). Resumable through `work/state.json`. Expected about 900 requests and under 30 minutes.
5. **Convert** each source file to Markdown (one heading per structural level, the heading line as written in the source) and write a side JSON per document with: source identifier (URN, CELEX or ECLI), act type, number, date, title, validity dates per version and per article, and the list of units. Conversion is domain tooling; it stays with the scripts.
6. **Screen for personal data** (Tier D, and Tier B as a check): drop a document when its text matches patterns for tax codes, dates of birth next to a name, or health and criminal-record terms next to a name; log counts only.
7. **Finalise**: `manifest.csv` (one row per file: group id, tier, source identifier, act type, year, version date, validity dates, source URL, SHA-256, bytes, tokens, split) and `work/stats.json`; assign the split (GOLDEN-SET.md section 2).
8. **Back up** the archive (sources, Markdown, side files, manifest) to the private `eval-artifacts` bucket of the legal Supabase project once it exists.

Everything is written under the session scratchpad or `eval/golden/private/legal/` (git-ignored). The manifest that goes to `ops/orchestrator-briefs` holds identifiers, hashes and counts, no text.

## 6. Dry-run cost cap

| Step | Paid calls | Cap |
|---|---|---|
| Download, conversion, token count, size estimate | none | $0 |
| Baseline ingest (plan 10-05): 14.8 M tokens on `text-embedding-3-small` at $0.02 per M; parsing is in-process Markdown, no parser cost | embeddings only | $0.30 expected, **cap $3** |
| Backfill sample dry run (1 to 5% of files, always runs first) | embeddings of the sample | inside the $3 |

The download itself is free. No step before plan 10-05 writes to any database.

## 7. Open points

- Closed in v2: the Normattiva open-data licence wording (CC BY 4.0), that the API needs no key and no registration, and the file sizes of the Constitutional Court dumps. Plan 10-02 task 1 still saves the dated wording with the corpus.
- Whether historical versions can be exported at an arbitrary `dataVigenza` for every selected act. The single-article lookup accepted an arbitrary date; the bulk export was not tried.
- Which acts the pre-built "Codici" collection holds, and how its Akoma Ntoso files mark books, titles and annexes.
- The request limits of the Cellar routes, if any are stated in its manual.

## 8. v2 changes (2026-11-28)

Re-verified on the primary pages; evidence and quotes in `BENCHMARKS.md`, Part A.

| Where | Before | Now |
|---|---|---|
| 2.1 Normattiva licence | CC BY 4.0 was **V2** (secondary source; the portal page could not be read) | **V**: read on the portal's licence page; CC BY 4.0 from 1 January 2026 for original, point-in-time and multi-version data |
| 2.1 Normattiva key and limits | key and rate limit **U** | **V**: no key, no registration; `email` optional in the API; limits of 7,000 acts per export and 12 months per "aggiornati" search; pre-built collections need no e-mail |
| 2.1 Normattiva point in time | stated from the specification | **V** by probe: arbitrary date and original version on one article; a validity period can change without a change of the article's sentence |
| 2.1 Constitution and codes | not covered | **V**: all five present with article-level validity; three codes are annexes and need the annex number in the URN |
| 2.2 EUR-Lex licence | **V2** (snippets) and Decision 2011/833/EU **U** | **V** for both |
| 2.2 EUR-Lex access | exact routes **U**, dump login **V2** | **V**: anonymous REST and SPARQL answered; webservice and dump need an account; no limit stated on the reuse page |
| 2.3 Constitutional Court | file sizes **U** | **V**: three period files, 57.6 MB for 2001 to today; the two pages give 18,000 and 20,000 decisions; training use flagged as unclear under share-alike |
| 2.4 Cassazione | terms could not be read | **V**: non-commercial only, no AI reuse, no mass access; not admitted |
| 2.4 Gazzetta Ufficiale | "No reuse licence found; footer Copyright © 2012 IPZS" | corrected: reuse wording is on the home page (**V**); the copyright footer was not seen; still not used (D-29) |
| 2.4 last paragraph | "No Italian legal retrieval benchmark ... was found" | corrected: JuriFindIT exists, licence CC BY-NC-SA 4.0 |

Effects on the selection and split of section 3, without changing its design:

- **Public-benchmark overlap (D-35).** Before the split is written, groups whose identifier is in a public development or test list are marked "never TRAIN", and the mark follows implementing pairs. Lists, sizes and steps are in `BENCHMARKS.md`, section C.5. Expected: 8 to 14 of the 20 fixed Tier C acts, and through pairs 4 to 6 large Tier A acts. If JuriFindIT is used or reserved, also the Constitution, the four codes and up to ten more Tier A acts.
- **Tier C random draw.** Recommended: draw the 40 random EU acts from CELEX numbers outside the public lists, so only the fixed acts are affected.
- **Tier A in TRAIN.** If JuriFindIT's documents are marked, the three large TRAIN acts must be Tier A acts outside its list; candidates are named in `BENCHMARKS.md`, section C.5. This feeds owner decision 6.
- **Tier A download.** The pre-built "Codici" collection in multi-version form is the first route to try for the codes.
- **Tier D and fine-tuning.** Tier D text stays out of training pairs unless the owner decides otherwise.
