# Legal eval corpus: sources, licences, size, download plan

**Status:** PROPOSED (planning branch `plan/legal-domain`)
**Date:** 2026-11-28. Web facts were checked that day. Each is marked **V** (read on the page given), **V2** (confirmed only through a secondary source or a search snippet) or **U** (not verified; from memory). Nothing was downloaded into the repository and no corpus file may ever be committed.
**Precedent:** the medical corpus (`handoff/eval-medical/summary.md` and `eval-medical/DRY-RUN.md` on `ops/orchestrator-briefs`).

## 1. Recommendation

Build corpus v1 from three sources, all Italian-language, all with a stated reuse licence:

1. **Normattiva open data** (state legislation, consolidated, with validity dates): the core, about 70% of the tokens.
2. **EUR-Lex, Italian-language versions** (EU regulations and directives): about 15%.
3. **Corte Costituzionale open data** (decisions): about 15%, the only case law in v1.

Leave out of v1: **Corte di Cassazione (SentenzeWeb / Italgiure)** and **Giustizia Amministrativa full texts** (no verified permission for automated download; documented personal-data problem for the first, full texts deliberately excluded from open data for the second), and **Gazzetta Ufficiale** as a source of its own (no reuse licence found; Normattiva carries the same acts with structure and validity dates). These are owner decisions 3 and 4 in OWNER-STEPS.md.

## 2. Sources

### 2.1 Normattiva (IPZS) — use

| | |
|---|---|
| Licence | Site notice: "La riproduzione dei testi forniti nel formato elettronico è consentita purchè venga menzionata la fonte, il carattere non autentico e gratuito." **V** (https://www.normattiva.it/staticPage/legal). CC BY 4.0 for the open data from 1 January 2026 is reported by a secondary source only, **V2** (https://ondata.substack.com/p/associazione-ondata-newsletter-37); the portal's own licence page (https://dati.normattiva.it/Dati-disponibili) is a script-rendered page that could not be read and must be confirmed in a browser (plan 09-02, task 1) |
| Redistribution | Allowed under either reading, with attribution: the source, and that the text is not authentic and is free |
| Access | Open data portal launched 24 February 2026, **V** (https://www.ipzs.it/news/comunicati-stampa/normattiva-al-via-il-portale-open-data). API base `https://api.normattiva.it/t/normattiva.api`, endpoints under `/bff-opendata/v1/api/v1/`, **V** (specification PDF linked from the portal). Act by URN: `POST /atto/dettaglio-atto-urn` with `urn:nir:…`; per-article validity fields `articoloDataInizioVigenza` and `articoloDataFineVigenza`. Asynchronous bulk export (`/ricerca-asincrona/nuova-ricerca`) returns a ZIP in Akoma Ntoso, HTML, JSON or XML with a `dataVigenza` parameter |
| Key, limits | The specification describes no API key and no rate limit; whether production enforces either is **U**. `robots.txt` of the main site disallows `/ricerca/` only, **V**. A plain request to the open-data host's `robots.txt` was refused by a web application firewall (HTTP 409), **V**: expect the firewall to matter for a script |
| Point in time | Yes: `dataVigenza`, the URN version suffix, and per-article validity dates. This is the only source that gives exact validity periods at article level |
| Size | Not published. More than 200,000 acts since 1861 is **U** |
| Personal data | Low. Decrees addressed to individuals contain names; the selection excludes them |

Attribution line to keep with the corpus: "Fonte: Normattiva (www.normattiva.it), Istituto Poligrafico e Zecca dello Stato. Testi privi di carattere di ufficialità e gratuiti. Estrazione del <date>."

### 2.2 EUR-Lex, Italian versions — use

| | |
|---|---|
| Licence | Reuse of legal documents is allowed for commercial and non-commercial purposes; editorial content and consolidated texts are CC BY 4.0, metadata CC0, **V2** (snippets of https://eur-lex.europa.eu/content/legal-notice/legal-notice.html; the page returned empty to the client). Basis: Commission Decision 2011/833/EU, **U** |
| Access | Cellar SPARQL endpoint and REST content negotiation (Formex 4 XML, XHTML, PDF), **U** for the exact URLs; a per-language data dump of in-force acts needs an EU Login, **V2** (https://eur-lex.europa.eu/content/help/data-reuse/reuse-contents-eurlex-details.html). The plan uses the anonymous REST route for a list of CELEX numbers and never needs the dump |
| Point in time | Consolidated versions with their own CELEX number and date, **U**. Consolidated texts are documentation tools, not authentic |
| Size | About 65,000 Italian-language acts in the MultiEURLEX dataset, **V** (Hugging Face card) |
| Personal data | Low for legislation. Court of Justice case law names parties and is not taken |

Attribution: "© Unione europea, https://eur-lex.europa.eu, 1998–2026".

### 2.3 Corte Costituzionale open data — use, with one condition

| | |
|---|---|
| Licence | "I dati disponibili in vari formati sono rilasciati con licenza Creative Commons (CC BY SA 3.0) per il libero riuso." **V** (https://dati.cortecostituzionale.it/) |
| Condition | Share-alike: a redistributed derivative must carry the same licence. The eval corpus is not redistributed (private bucket only), so the condition is not triggered; it would be if the corpus or a derived dataset were ever published. A customer-facing site that only answers questions with short quotes is a different question for the owner's legal check (owner decision 5) |
| Access | CSV, JSON and XML dumps and a SPARQL endpoint, **V** for existence; file sizes **U** (the download page returned empty to the client) |
| Size | About 20,000 decisions since 1956, **V** |
| Personal data | Moderate: party names appear in incidental proceedings. The selection keeps decisions from 2015 on and drops any decision whose text matches the personal-data screen in section 5 |

### 2.4 Left out of v1

| Source | Why |
|---|---|
| Corte di Cassazione, SentenzeWeb / Italgiure | Terms of use could not be read (the host reset the connection). The data protection authority formally warned the Court in 2024 over names published in clear, **V2**. Italgiure Web proper is a restricted service, **V**. No automated download without the owner reading the terms and deciding |
| Giustizia Amministrativa (OpenGA) | The open datasets hold metadata only; full texts are deliberately not offered in bulk, **V** (Questione Giustizia 3/2026). Scraping the search engine has no stated licence |
| Gazzetta Ufficiale | No reuse licence found; footer "Copyright © 2012 IPZS", **V**. No API. Normattiva carries the acts |
| `dossier-legal/italian-legal-corpus` (Hugging Face) | A ready-made compilation of the same sources under CC BY 4.0, but from an unknown publisher, with row counts that disagree with its card, and it relicenses share-alike data. Not used; going to the official sources costs little |

Copyright position: article 5 of law 633/1941 excludes "i testi degli atti ufficiali dello stato e delle Amministrazioni pubbliche" from copyright, **V2**. Editorial additions (notes, headnotes, summaries) and a compiled database stay protected, **U** (standard doctrine). Article 5 removes copyright only; data-protection duties on personal data in decisions remain.

No Italian legal retrieval benchmark with queries and relevance judgements was found (the MLEB benchmark has no Italian-language set, **V**). The golden set has to be built (GOLDEN-SET.md).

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

The estimates are from typical lengths and are ±40% until plan 09-02 measures them (the medical estimate and its measurement differed by under 1%, but that corpus was sampled before estimating). The plan stops and reports if the measured total exceeds 20 M tokens.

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
| Baseline ingest (plan 09-05): 14.8 M tokens on `text-embedding-3-small` at $0.02 per M; parsing is in-process Markdown, no parser cost | embeddings only | $0.30 expected, **cap $3** |
| Backfill sample dry run (1 to 5% of files, always runs first) | embeddings of the sample | inside the $3 |

The download itself is free. No step before plan 09-05 writes to any database.

## 7. Open points

- Normattiva open-data licence wording and whether the API needs registration (plan 09-02 task 1).
- Exact file sizes of the Constitutional Court dumps.
- Whether historical versions can be exported at an arbitrary `dataVigenza` for every selected act, or only at the dates of its amendments.
