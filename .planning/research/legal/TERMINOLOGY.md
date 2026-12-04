# Legal terminology, thesauri and identifiers: sources, licences, repository mechanisms

**Status:** PROPOSED (planning branch `plan/legal-phase10-v2`; nothing here is approved or built)
**Date:** 2026-11-28. Web facts were read that day. Each is marked **V** (read on the maintainer's own page, URL given), **V2** (secondary source or search snippet only) or **U** (not verified; memory or estimate). Under D-22 a licence that is only V2 or U means "not admitted" for that use.
**Code facts** were read at `main` `c5308abc` (the branch adds planning files only; `git diff c5308abc HEAD -- src rag-sidecar supabase config scripts eval/src` is empty). Nothing was run. A code claim carries its file and lines; one not confirmed by reading is marked U.
**Scope:** Italian only (D-06). Decisions D-22 to D-31 and D-36 of `10-CONTEXT.md` govern this note.
**Rule:** no thesaurus dump, dictionary file or identifier list is committed (D-24). This note may name legal terms; product code never does (D-04).
**Downloaded for this note (session scratchpad only, not in the repository):** the EuroVoc metadata file `eurovoc_metadata.ttl` (36 KB, SHA-256 `2c58402422f8588aada476f3516051e7fc980182130557a0d8c67497ffd8731d`), the AIPA circular PDF (82 KB), the AgID guidelines PDF (2.4 MB), one Gazzetta Ufficiale issue PDF (2.3 MB). No thesaurus dump was taken.

## 1. Conclusion

- **EuroVoc is admitted for all three uses** (CC BY 4.0, stated in the dataset's own metadata). Italian coverage is complete. It is the only source that can be taken today without an owner step.
- **IATE is admitted for all three uses, but only the download file, and the download needs an EU Login account.** No session may register (D-09). The owner takes the file once, with the filter registered in section 5.
- **TESEO adds nothing to an equivalence dictionary.** The open dataset on `dati.senato.it` (CC BY 3.0) holds preferred labels only: 13,873 concepts with no non-preferred labels and no relations. The non-preferred forms are visible only in the browser on `senato.it`, whose legal notice forbids derivative works without written authorisation. Recommendation: leave it out.
- **No official abbreviation table exists in the official drafting rules. They forbid abbreviations.** The 2001 circular of the Presidency of the Council says abbreviations "sono escluse dal testo degli atti legislativi", and that the letters of a sigla "non sono separate da punti". So the legislation in the corpus uses full forms, and abbreviations live on the question side and in court decisions. The table of D-31 must be written by the lawyer reviewer, seeded from official full citation forms and from counts on TRAIN documents.
- **Abbreviations made only of single letters cannot be imported as dictionary variants today.** The tokenizer drops single Latin letters, and the import validator refuses a variant with no searchable token (section 3.2). The commonest legal abbreviations have this shape. A workaround with tenant data exists for query expansion only; the clean fix is a generic capability for Phase 9 (section 10).
- **The identifier filter can cause false refusals on citations.** Under `RAG_IDENTIFIER_FILTER`, strict mode answers `identifier_not_found` when a question names identifiers and none exists in the tenant. A glued spelling of a citation (letters and digits in one token) is an identifier by the built-in rule. Recommendation: run the index arm first, and the filter arm only behind a registered false-refusal gate (section 6.4).
- **The canonical keys of D-30 can be built exactly from the standards**: URN:NIR as Normattiva resolves it, CELEX with an ELI alias, ECLI. The Italian ELI lives on the Gazzetta Ufficiale and is keyed by publication, not by act number, so it is a poor key and at most an alias.
- Expected cost of everything in this note: **$0** in downloads and paid calls. It needs about 4 to 5 hours of the lawyer reviewer and one owner download.

## 2. Resource register (D-22, D-23)

### 2.1 EuroVoc — admitted: eval, train, serve

| | |
|---|---|
| Maintainer | Publications Office of the European Union. **V** (dataset page, "Author" and "Publisher") |
| Primary URL | https://op.europa.eu/en/web/eu-vocabularies/dataset/-/resource?uri=http://publications.europa.eu/resource/dataset/eurovoc |
| Licence wording | In the dataset's own metadata file: `dcterms:license <https://creativecommons.org/licenses/by/4.0/>` on the EuroVoc dataset. **V** (`eurovoc_metadata.ttl`, downloaded from the dataset page's "Downloads" list, read 2026-11-28). The Publications Office copyright notice says its editorial content "is licensed under the Creative Commons Attribution 4.0 International licence" and, for EU Vocabularies, "please contact us at op-copyright@publications.europa.eu" for the conditions. **V** (https://op.europa.eu/en/web/about-us/legal-notices/publications-office-of-the-european-union-copyright). The dataset page itself shows no licence line. **V** |
| Admitted uses | `eval` yes, `train` yes, `serve` yes. CC BY 4.0 allows copying, changing and commercial use with credit, a licence link and a note of changes. The statement is the maintainer's own, on its own distribution. The general notice's "contact us" line is the one residual doubt (owner decision 7) |
| Attribution (proposed; the page prescribes no wording) | "Contiene termini di EuroVoc 4.24, © Unione europea, 2026, licenza CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Selezione e adattamento a cura del sito." |
| Version to pin | **4.24**, marked LATEST, "Published: 2026-07-08". **V** (dataset page). The metadata file says issued 2026-07-09 and its download paths use `20260709-0`, while the page's links use `20260708-0`. **V**. Pin by version number and by the SHA-256 of the file taken |
| Size | 7,486 `skos:Concept`, 129 `skos:ConceptScheme`, 4,211,719 triples. **V** (metadata). EUR-Lex describes "21 settori e 127 sottosettori". **V** (https://eur-lex.europa.eu/browse/eurovoc.html?locale=it) |
| Italian coverage | 19,466 Italian labels on 7,613 concepts and schemes, average 2.557, coverage 1.0 (every one has an Italian label). **V** (metadata, `EuroVoc_it_lexicalization_set`). So about 11,850 Italian non-preferred labels if each has one preferred label. **U** (derived; the exact split needs the dump) |
| Formats | SKOS-XL RDF (`eurovoc_skos.zip`), SKOS-AP-EU and SKOS-AP-ACT RDF, SKOS core (`eurovoc_in_skos_core_concepts.zip`), XML (`eurovoc_xml.zip`), TBX (`eurovoc_tbx2.zip`), MARC XML, Excel (`EuroVoc_Excel_export.zip`). **V** (file list on the dataset page). No CSV is listed. File sizes are **U** (not downloaded) |
| Access | Anonymous HTTPS download from the dataset page. No login. **V** (the metadata file came that way) |
| Cost | $0 |
| Law domain | Domain 12 DIRITTO has seven microthesauri: "fonti e branche del diritto", "diritto civile", "diritto penale", "giustizia", "organizzazione della giustizia", "diritto internazionale", "diritti e libertà". **V** (https://eur-lex.europa.eu/browse/eurovoc.html?params=12&locale=it). Domain 04 is VITA POLITICA and 10 is UNIONE EUROPEA. **V** (link parameters on the same page). The four-digit microthesaurus codes are **U** |

Pitfalls:

- EuroVoc is written in the register of EU documents. A preferred label is not always the word an Italian statute uses.
- A non-preferred label is sometimes a narrower notion filed under the preferred one. This is why section 5 imports EuroVoc pairs one way only.
- Two of the 21 domains are geography and international organisations. They are names, not legal terms, and are excluded.
- A dictionary arm built from EuroVoc must not be read on a probe whose labels are EuroVoc descriptors (D-36). MultiEURLEX labels are EuroVoc descriptors, so that cell is circular.

### 2.2 IATE — admitted: eval, train, serve (download file only); access needs an owner step

| | |
|---|---|
| Maintainer | The EU institutions; the site "is administered by the Translation Centre for the Bodies of the European Union in Luxembourg on behalf of the project partners". **V** (https://iate.europa.eu/about) |
| Primary URL | https://iate.europa.eu/download-iate |
| Terms wording | "You are allowed to reproduce the data available for download from this page for your personal needs, to distribute it for non-commercial and commercial purposes, and to make and distribute derivative works, provided the source is acknowledged as follows: Download IATE, European Union, [year]." **V** (download page, "Conditions for use", read 2026-11-28) |
| Limit of the terms | "this authorisation is restricted to the database structure and data made available in the file for download, and does not include data retrieved via the IATE search widget, via the search API or via the IATE website." **V** (https://iate.europa.eu/legal-notice). The developers page adds that widget data cannot "be used for commercial purposes". **V** (https://iate.europa.eu/developers) |
| Admitted uses | `eval` yes, `train` yes, `serve` yes, for the download file only. The search API and the website are **not admitted** for any stored use |
| Attribution (verbatim format) | "Download IATE, European Union, 2026." |
| Login | "You need to log in to use this feature." An EU Login account is required. **V** (download page). Requested files stay available for 7 days. **V** |
| Formats | TBX (ISO 30042:2019) or CSV. **V** |
| Filters offered | Language; domain with subdomains; collections; term type (term, abbreviation, short form, phrase, formula, lookup); evaluation (preferred, admitted, obsolete, deprecated, proposed); reliability (1 to 4 stars). **V** (download page) |
| Fields in the file | Entry ID, subject domain, primary value, lifecycle, origin; language code; term, term type, reliability code, evaluation. **V** (https://iate.europa.eu/fields-explained) |
| Domains | "21 subject domains with many subdomains", based on EuroVoc; "An additional domain (LAW CJEU) covers the specific needs of the Court of Justice"; "IATE currently uses EuroVoc version 4.6". **V** (fields page). The law domain is therefore EuroVoc domain 12 plus LAW CJEU |
| Reliability codes | 1 star "Reliability not verified"; 2 "Minimum reliability"; 3 "Reliable"; 4 "Very reliable". TBX values 1, 6, 9, 10. The page warns that code 3 "was automatically assigned to many entries ... Therefore some entries marked as 'reliable' are not necessarily so." **V** (fields page) |
| Term types | Term (`fullForm`), Abbreviation (`abbreviation`: "acronym, initialism, contraction or truncation"), Short Form (`shortForm`: "the common name of an agreement ... any accepted shorter version of a title or of a name"), Phrase, Formula, Lookup (`variant`). **V** |
| Evaluation | Preferred, Admitted ("correct, but for which better synonyms exist"), Deprecated ("widely used, and is therefore likely to appear in documents, but which should not be used"), Obsolete, Proposed. **V** |
| Italian size | Not published on the pages read. **U**. The filtered count is known only after the owner's export |
| Cost | $0 |

Pitfalls:

- The FAQ says the base still holds many duplicate entries for one concept, from the merger of the institutions' databases. **V** (https://iate.europa.eu/faq). One Italian term can sit in several entries. The import validator refuses a variant that maps to two canonical terms, so homonyms must be removed before import (section 5, rule 7).
- IATE is a translators' base. An entry with one Italian term gives no Italian equivalence and is dropped. Only entries with two or more Italian terms matter here.
- The download is a snapshot of a living base. The register row must carry the export date, the filter and the SHA-256 of the file.

### 2.3 TESEO — open dataset admitted but empty of equivalences; browser not admitted

| | |
|---|---|
| Maintainer | Senato della Repubblica. **V** |
| What it is | "TESEO (TEsauro SEnato per l'Organizzazione dei documenti parlamentari) è un sistema di classificazione usato nelle più importanti banche dati del Senato, della Camera e di alcune Regioni. Consta di 3668 descrittori (anno 2001, edizione 3.1), organizzati in un sistema di relazioni gerarchiche, di affinità e di preferenza." It follows the Universal Decimal Classification and covers every field, not law alone. **V** (https://www.senato.it/leg17/3235?testo_generico=745, an archived page of the 17th legislature; the current-legislature address returns "Pagina non disponibile") |
| Open dataset | `dati.senato.it` holds 13,873 resources of type `skos:Concept` under `http://dati.senato.it/teseo/`. Their only properties are `rdf:type` and `skos:prefLabel`. No `skos:altLabel`, no broader or narrower link, no scheme. They include places and bodies. **V** (four small SPARQL queries on https://dati.senato.it/sparql, 2026-11-28) |
| Licence of the open dataset | "I dati sono disponibili in formato linked data e rilasciati in licenza Creative Commons (CC BY 3.0) per il libero riuso." **V** (https://dati.senato.it/sito/home). The licence page adds: it lets the user "riprodurre, distribuire, comunicare ... nonché di modificare e usare i dati, anche a fini commerciali, con il solo obbligo di attribuire la paternità dell'opera." **V** (https://dati.senato.it/sito/19?testo_generico=24) |
| Browser with non-preferred forms | https://www.senato.it/tesauro/teseo.html lists descriptors with "forme scartate" (the non-preferred forms). **V**. No download is offered there |
| Terms of `senato.it` | Reuse is allowed "nel rispetto dell'interesse pubblico all'informazione, della licenza di tipo Creative Commons CC-BY indicata, garantendo l'integrità degli elementi riprodotti e mediante indicazione della fonte", and "È fatto divieto di modificare le informazioni testuali ... nonché, salvo espressa autorizzazione scritta del Senato, di preparare con gli stessi opere derivate." **V** (https://www.senato.it/guida-al-sito/avviso-legale) |
| Admitted uses | Open dataset: `eval`, `train`, `serve` yes with credit. Browser content: **not admitted** for any use; a selected, changed dictionary is a derivative work, and there is no bulk route |
| Use in this phase | **None recommended.** The admitted dataset has no equivalence relation, so D-26 leaves nothing to import. The preferred labels could at most serve as a list of candidate terms for occurrence counts |
| Cost | $0 |

### 2.4 URN:NIR — identifiers used as the source gives them

| | |
|---|---|
| Defining act | "Lo standard URN:NIR dei nomi uniformi giuridici è stato pubblicato nella GU Serie generale n. 262 del 10/11/2001 (Circolare AIPA/CR/35 del 06/11/2001)." **V** (https://www.normattiva.it/staticPage/utilita) |
| What the Gazzetta holds | Only the covering circular (one page, codice redazionale 01A12219). It says the composition rules "sono accessibili sul sito www.aipa.it e sul sito www.normeinrete.it". **V** (Gazzetta Ufficiale n. 262 of 10 November 2001, HTML and issue PDF; AgID copy at https://www.agid.gov.it/sites/default/files/repository_files/circolari/circolare-aipa-6-11-01_0.pdf). Both sites are gone, so the technical annex is not in an official journal |
| Surviving description | "Linee guida per la marcatura dei documenti normativi secondo gli standard Normeinrete", Agenzia per l'Italia Digitale (gestione ex DigitPA), 2012, section 6.1 and chapter 9. **V** (https://www.agid.gov.it/sites/agid/files/2024-06/Linee_guida_marcatura_documenti_normativi.pdf). The Senate resolver cites "Assegnazione dei nomi uniformi ai documenti giuridici (versione 1.4)". **V** (https://dati.senato.it/sito/19?testo_generico=26) |
| Reuse terms of the description | The book states: "The articles of this book are licensed under a Creative Commons Attribution-NonCommercial-ShareAlike 3.0 Unported license". **V** (front matter of the PDF). This limits copying the book's text. It does not limit building or storing identifiers, which are names of public acts |
| Reuse terms of the circular | It is an official act. Article 5 of law 633/1941: "Le disposizioni di questa legge non si applicano ai testi degli atti ufficiali dello stato e delle Amministrazioni pubbliche, sia italiane che straniere." **V** (read on Normattiva through `https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:legge:1941-04-22;633~art5`) |
| Related standard | RFC 9676, "LEX: A Uniform Resource Name (URN) Namespace for Sources of Law", published on the Independent Submission stream; "not endorsed by the IETF". **V** (https://datatracker.ietf.org/doc/rfc9676/). It defines `urn:lex:`, a different namespace. Normattiva uses `urn:nir:`. **V** |

Syntax, as read in the AgID guidelines (**V**, section 6.1.2):

```
<URN>          ::= "urn:nir:" <risorsa-nir>
<risorsa-nir>  ::= <documento> ["@" <versione>] ["*" <comunicato>]* ["$" <manifestazione>]
<documento>    ::= <autorità> ":" <provvedimento> ":" <estremi> [":" <annesso>]*
<versione>     ::= (<data-modifica> | <specificazione>) [";" (<data-vigenza> | <specificazione>)]
<comunicato>   ::= <tipo-comunicato> ";" <data-pubblicazione>
```

- Authority: "Il nome dell'autorità emittente è convenzionalmente 'stato' nel caso di leggi e atti con forza di legge del periodo repubblicano." **V**
- Details: date and number; unnumbered documents carry a local value with the prefix `nir-`. **V**
- Examples in the guidelines: `urn:nir:stato:legge:1996-12-31;675`, `urn:nir:regione.toscana:legge:1997-09-21;22`, `urn:nir:corte.costituzionale:sentenza:1995-01-23;7`, version `urn:nir:stato:regio.decreto:1941-01-30;12@1998-02-19`. **V**
- Partitions inside a document have ids made of a three-letter code, the number and an optional suffix, joined by hyphens, for example `art7-com1`; a reference adds `#art7` to the URN. **V** (sections 6.4.1 and 6.4.2 and the examples)

How Normattiva uses it (**V**, https://www.normattiva.it/staticPage/faq and `/staticPage/utilita`):

- Resolver: `https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:legge:AAAA-MM-GG;NNN`; also `decreto.legge`, and `urn:nir:stato:costituzione:1947-12-27` for the Constitution.
- Article: `~art2`; with a suffix `~art16bis`; the FAQ lists the accepted suffixes from `bis` to `undequinquagies`.
- Version: nothing gives the multi-version view; `@originale` the text as first published; `!vig=` the text in force today; `!vig=2009-11-10` the text in force on that date.
- Annex: a number after the details, for example `urn:nir:stato:regio.decreto:1942-03-16;262:1~art2` is "art. 2 del primo allegato all'atto" and `...;262:2~art7` is article 7 of the second annex. The codes approved by an older decree are annexes of that decree.
- Roman numbers are written in Arabic digits (`~art7` for "art. VII").
- Ambiguity exists: the FAQ shows that `urn:nir:stato:decreto.legge:2000-01-07;1` "produce un elenco di n. 2 atti". A key built by hand must be checked against the source. D-30 already says the key is taken "as the source gives it".

### 2.5 ELI, CELEX, ECLI

| Identifier | Facts | Mark |
|---|---|---|
| ELI, Italy | Responsible body: Istituto Poligrafico e Zecca dello Stato. Implemented on the Gazzetta Ufficiale, not on Normattiva. Templates: `/eli/gu/{tipoSerie}/{yyyy}/{mm}/{dd}/{numGU}/{formato}` for an issue and `/eli/id/{yyyy}/{mm}/{dd}/{codiceRedazionale}/{tipoSerie}/{lingua}` for an act, where the date is the publication date. Example: `https://www.gazzettaufficiale.it/eli/id/2015/04/16/15G00055/sg`. | **V** (https://eur-lex.europa.eu/eli-register/italy.html, last update 6 November 2026) |
| ELI, EU | `http://data.europa.eu/eli/{typedoc}/{year}/{naturalnumber}/oj`, with `reg`, `dir`, `dec` and their `_impl` and `_del` forms. Consolidated text: `.../{start-date}`, for example `http://data.europa.eu/eli/dec/2009/496/2012-07-12`. Subdivisions: `http://data.europa.eu/eli/dir/2000/31/art_1/par_2/oj`. Language: `.../oj/fra`. Before 2015 two acts could share a number; then the number carries a sequence, `dec/2014/445(1)`. | **V** (https://eur-lex.europa.eu/eli-register/eu_publications_office.html) |
| CELEX | "A CELEX number is a unique identifier assigned to a document. It is independent of the language". Four parts: sector, year, document type, number. Example `32000L0060`: sector 3, year 2000, type L (directive), number 0060. | **V** (https://eur-lex.europa.eu/content/help/eurlex-content/celex-number.html) |
| CELEX of a consolidated text | Sector 0 with a date suffix. | **U** (not on the page read) |
| ECLI | Five parts joined by colons: "ECLI", country code, court code (1 to 7 characters), year, a number of at most 25 characters. | **V** (https://eur-lex.europa.eu/content/help/eurlex-content/ecli.html) |
| ECLI, Corte costituzionale | "ad ogni decisione della Corte è associato un codice così formato: ECLI:IT:COST:Anno decisione:Numero decisione." In use since 2016; every dataset record carries the tag `Ecli`. Example `ECLI:IT:COST:2017:180`. | **V** (https://dati.cortecostituzionale.it/ECLI/ECLI) |
| Reuse terms | "EUR-Lex metadata is dedicated to the public domain in accordance with the Creative Commons CC0 1.0 Universal Public Domain Dedication deed." CELEX numbers and ELI addresses are metadata. The same notice: "Unless otherwise specified, you can re-use the legal documents published in EUR-Lex for commercial or non-commercial purposes", and consolidated texts are CC BY 4.0. | **V** (https://eur-lex.europa.eu/content/legal-notice/legal-notice.html; CORPUS.md had this as V2) |

The Italian ELI names a publication in the Gazzetta, by date and editorial code. It cannot be built from the type, date and number of an act. It is useful only as an alias, and only if the source record gives the editorial code (**U** for the Normattiva open data).

### 2.6 Abbreviation and citation rules

| Source | What it holds | Status | Mark |
|---|---|---|---|
| Circolare del Presidente del Consiglio dei ministri 20 aprile 2001, n. 10888, "Regole e raccomandazioni per la formulazione tecnica dei testi legislativi" (Gazzetta Ufficiale n. 97 of 27 April 2001, codice redazionale 001A4602; agreed with the Presidencies of both Houses) | Rule 14: "Le abbreviazioni ... sono escluse dal testo degli atti legislativi, con la sola eccezione dell'abbreviazione della parola: «Articolo» in «ART.», ma limitatamente alla intestazione di ciascun articolo." "le lettere che compongono la sigla non sono separate da punti." Rule 12: the forms of external references (date and number of the act; "decreto-legge x, convertito (, con modificazioni,) dalla legge y"; "testo unico ... di cui al decreto del Presidente della Repubblica"; "direttiva 95/337/CEE"; "regolamento (CEE) n. 737/95"). Rule 7: an article is divided into numbered commi, a comma into lettere "seguite dalla parentesi", a lettera into numeri. Rule 6: added articles take `bis`, `ter`, `quater`; articles placed before article 1 take `01`, `02`. Recommendation: partitions are cited "in ordine decrescente e separate da virgole (esempio: «articolo 1, comma 2, lettera b»)". | Official act; article 5 of law 633/1941 | **V** (https://www.gazzettaufficiale.it, issue of 2001-04-27) |
| Circolare 2 maggio 2001, n. 10888, "Guida alla redazione dei testi normativi" (Gazzetta Ufficiale n. 101 of 3 May 2001, Supplemento ordinario n. 105, codice redazionale 001A4875) | Section 1.2 repeats the ban on abbreviations and the rule on sigle; section 1.9.2 repeats the reference formulas in more detail. No table of abbreviations. | Official act | **V** |
| Manuale interistituzionale di convenzioni redazionali, Italian edition, Allegato A3 "Abbreviazioni e simboli" and A4 "Sigle e acronimi" (Publications Office) | A3 section 4 gives about 40 general abbreviations. Those that matter for citations: `all.` allegato, `art.` articolo, `par., parr.` paragrafo, `dec.` decisione, `reg.` regolamento, `rett.` rettifica, `corr.` errata-corrige, `GU` Gazzetta ufficiale (dell'Unione europea), `GURI` Gazzetta ufficiale della Repubblica italiana, `seg., segg.`, `cfr.`. It holds no abbreviation of an Italian code or act type. A4 was not read. | "can be reused without any payment or written licence for commercial and non-commercial purposes provided the source is acknowledged"; a change must be stated to the user, with a disclaimer of the Office's responsibility | **V** (https://style-guide.europa.eu/it/content/-/isg/topic?identifier=annex-a3-abbreviations-symbols; terms at https://style-guide.europa.eu/en/legal-notice) |
| Normattiva pages, AgID guidelines | Normalised act-type names inside URNs (`decreto.legislativo`, `regio.decreto`, `decreto.del.presidente.della.repubblica`). No abbreviation list. | see 2.4 | **V** |

**Plain statement:** no official table that maps the customary abbreviations of codes and act types to their full names was found. The official drafting rules exclude such abbreviations from legislative texts. The best official substitutes are (1) the full citation forms of rule 12, which fix the canonical side of every pair, (2) the act-type names that Normattiva uses in URNs, and (3) the EU style guide annex for the few general abbreviations. The abbreviated side comes from legal practice. It has to be written by the lawyer reviewer and checked against TRAIN documents (court decisions use abbreviations; how often is measured, not assumed). A table written by the reviewer is the owner's own work, so D-22 does not apply to it. The editorial rules of the Constitutional Court and of the Court of Cassation were not checked (**U**).

### 2.7 Admitted uses, summary

| Resource | eval | train | serve | Note |
|---|---|---|---|---|
| EuroVoc 4.24 | yes | yes | yes | CC BY 4.0; credit and note of changes |
| IATE download file | yes | yes | yes | Fixed credit line; needs EU Login (owner) |
| IATE search API, widget, website | no | no | no | Outside the download authorisation |
| TESEO open dataset (`dati.senato.it`) | yes | yes | yes | CC BY 3.0; no equivalence data, so not used |
| TESEO browser (`senato.it`) | no | no | no | Derivative works need written authorisation |
| URN:NIR, CELEX, ELI, ECLI values | yes | yes | yes | Identifiers of public acts, taken from the corpus sources under their terms (CORPUS.md) |
| 2001 drafting circulars | yes | yes | yes | Official acts; they hold rules, not a table |
| EU style guide, annex A3 | yes | yes | yes | Credit; state changes; disclaimer |
| Reviewer-written abbreviation table | own work | own work | own work | No third-party terms |

## 3. Repository mechanisms (code read, nothing run)

### 3.1 Terminology store (Phase 4.1.1)

**Import file.** CSV, UTF-8 with or without BOM, CRLF or LF, RFC 4180 quoting. The header must be exactly these nine columns in this order (`src/lib/rag/terminology/csv.ts:4-14`, `:185-210`):

```
canonical,variants,language,kind,mode,enabled,note,source_language,target_language
```

- `variants` holds one or more terms joined by `|` (`csv.ts:47`, `:154`). `mode` empty means `one_way` (`csv.ts:160`). `enabled` empty means true (`csv.ts:162-172`).
- A second format, `dictionary_candidates_jsonl`, takes Phase 5.1.1 candidate lines (`import.ts:36`, `:74-126`). It is not needed here.
- A leading quote before `=`, `+`, `-`, `@` is removed on import and added on export (`csv.ts:48-61`).

**Entry kinds.** `synonym`, `abbreviation`, `alias`, `identifier`, `translation`, `misspelling` (`csv.ts:45`; table check in `supabase/migrations/0471_terminology_schema.sql:38`). Modes: `one_way`, `equivalent` (`csv.ts:46`). For matching and expansion, `synonym`, `abbreviation` and `alias` behave the same; only `identifier` and `translation` are treated differently (`matcher.ts:192-206`, `expand.ts:29-33`). The lexical dictionary leaves out `misspelling` and `identifier` (`src/lib/rag/lexical/resolve-options.ts:46`).

**Limits.**

| Limit | Value | Where |
|---|---|---|
| File size | 1 MB | `csv.ts:16`, `:187-189` |
| Rows per import | 5,000 | `csv.ts:17`, `:198-200`; again in SQL, `0472_terminology_writers.sql:457-459` |
| Request body | 1.5 MB | `src/app/api/rag/admin/terminology/_lib.ts:22-43` |
| Entries per layer | 20,000 | `0472_terminology_writers.sql:182-194` |
| Term length (canonical and each variant) | 64 characters | `validate.ts:23`, `:86`, `:100`; `0471:31`; `0472:166` |
| Variants per entry | 16 | `validate.ts:22`, `:90`; `0471:53-55` |
| Note | 500 characters | `0471:43` |
| One entry per key | `(language, target_language, lower(canonical))` | `import.ts:65-67`; `0472:15` |

**Validation.** Errors stop the whole import; warnings do not (`import.ts:275-276`). Rules that matter for a thesaurus (`validate.ts`):

- A variant with no searchable token is an error: "has no searchable token (stopwords or punctuation only)" (`:115`).
- A variant that maps to two canonical terms is a `conflict` (`:267-276`).
- Two `equivalent` sets that share a term are a `conflict` (`:278-286`).
- A variant that is the canonical of another entry is a `chain`, unless both entries are `equivalent` (`:288-296`). Expansion is one hop.
- A loop is a `cycle` (`:298-317`).
- The language must be an enabled language or `any` (`:129`). The enabled languages come from the Phase 3.2 settings (`admin.ts:163-166`); with `RAG_SUPPORTED_LANGUAGES=it` an entry is `it` or `any`.
- A tenant entry that shares a term with a shared entry is an `override` warning (`:333-348`).
- A variant equal to its canonical, or listed twice, is a warning and is dropped (`:104-112`; `admin.ts:418-430`).

**Layers and who may write.** One `shared` layer and one layer per tenant key (`0471:16-30`). The shared layer needs a row in `admin_users`. A tenant layer needs the key in `rag_admin_tenant_keys(p_actor)` (`0472:25-52`): the actor's own `u:` key and `o:<organisation>` for organisations where the actor's role is `owner` or `admin` (`supabase/migrations/0316_quarantine_admin.sql:57-80`). In single-tenant mode a tenant layer is refused. A tenant can suppress a shared entry (`admin.ts:591-615`). Every `rag_term_*` function is service-role only (`0472:19-20`).

**Authentication, and how a session without a browser imports.** The route is `POST /api/rag/admin/terminology/import` (`src/app/api/rag/admin/terminology/import/route.ts:11-60`). The guard is `checkAdmin` (`src/lib/admin-route-auth.ts:21-33`), which accepts either the signed `admin_session` cookie with a live Supabase session (`src/lib/admin-session.ts:109-149`) or an `Authorization: Bearer <Supabase access token>` header whose user is in `admin_users` (`src/lib/rag/tenant/admin.ts:53-102`). So a script can import with a Bearer token of the eval admin account. No terminology import CLI exists: `package.json` has `rag:terms:mine` only (`package.json:30`). The Config UI Terminology panel is the other route. D-25 is met by the HTTP route; no SQL write is needed.

Body (`_lib.ts:84-104`): `{ "layer": "workspace", "organization_id": "<uuid>", "mode": "merge" | "replace", "format": "csv", "csv": "<file text>", "dry_run": true }`. The body is strict: an unknown field is a 400. The tenant is resolved on the server from the admin and `organization_id`; it is never a free parameter (`_lib.ts:148-185`).

**Dry run, versions, audit, undo.**

- `dry_run` defaults to true. It validates every row and returns counts (`create`, `update`, `unchanged`, `delete`), the issues and `layer_version_seen`, and writes nothing (`import.ts:265-275`).
- An apply needs `dry_run: false` and `expected_version` equal to the version the dry run saw; a stale version answers 409 `version_conflict` (`import.ts:277-279`; `_lib.ts:101-103`, `:199-200`).
- An apply is all rows or none, in one SQL call (`0472:422-563`). Each write raises the layer version by exactly one, recomputes `entries_sha256` and writes one audit row per changed entry with before and after (`0472:6-9`). Equal content gives an equal hash (`0472:9`).
- `merge` adds and updates by key; `replace` also deletes the entries that the file does not hold (`0472:539-557`).
- Reading back: `GET .../terminology/export?layer=workspace&organization_id=` returns the layer as CSV with its version in the file name (`export/route.ts:8-30`); `GET .../versions` returns version and hash of both layers (`versions/route.ts:8-23`); `GET .../audit` lists the audit, newest first (`audit/route.ts:8-27`).
- **There is no rollback endpoint.** An import is undone by a `replace` import of the CSV exported before it. The restored content can be proved by an equal `entries_sha256`. Whether a header-only file with `replace` empties a layer is **U** (it reads as allowed; not run).

**Cache.** The effective dictionary is cached per tenant key for 60 seconds, 256 tenants at most (`load.ts:25-26`). A write clears the cache of the instance that served it (`admin.ts:438-441`). Other server instances keep the old dictionary for up to 60 seconds. An arm should wait two minutes after an import and assert the layer version on the trace (`shared_version`, `workspace_version` in the stage counts, `src/lib/rag/v2/stages/query.ts:216-224`).

**Caps (`TerminologyParams`).** Defaults and bounds are in the Pydantic contract (`rag-sidecar/src/rag_sidecar/contracts/terminology.py:135-145`): `max_matches` 8, `max_terms_per_match` 4, `max_expansion_tokens` 24, `expansion_weight` 0.5, `dense_weight` 0.5, `min_han_chars` 2, `reserve_slots` 2. The app reads only these defaults: `terminologyParams()` parses an empty object (`expand.ts:9-12`). No environment variable and no tenant setting changes them. Under D-05 the legal arms therefore run with the defaults.

**Switches under `RAG_PIPELINE=v2`.**

- `RAG_TERMINOLOGY=true` runs the `terminology` stage on the standalone query, after the query transforms (`query.ts:230-262`). It matches dictionary surfaces longest first, left to right, without overlap (`matcher.ts:186-278`). A `one_way` entry matches on its variants and adds the canonical; an `equivalent` entry matches on any member and adds the others (`matcher.ts:144-149`, `expand.ts:21-26`). The added tokens form one lexical-only list, `term:0`, weighted by `expansion_weight`. Up to `reserve_slots` hits found only by that list may take the last places of the rerank input (`reserve.ts:17-51`).
- **It needs `RAG_LEXICAL_SEARCH=true`.** Without it the stage builds nothing and logs one warning (`src/lib/rag/config.ts:1363-1370`).
- `RAG_TERMINOLOGY_DENSE=true` adds one dense variant: the query with each matched surface replaced by its canonical (`query.ts:265-271`, `expand.ts:76-87`). It needs `RAG_TERMINOLOGY` and never runs in voice (`config.ts:1354-1361`, `:1636-1638`).
- The `term:0` search and the dense variant count against the request's search and multi-query limits (`budget.ts:41-63`).
- Translation pairs never match (`matcher.ts:192`); none is imported here (D-26).
- **Stage timeout.** The stage has 50 ms in chat and embed, 30 ms in voice and 1,000 ms in the eval profile (`config.ts:71-73`, `:88-90`, `:169-173`). The dictionary load and the matcher build happen inside the stage on a cache miss (`query.ts:243`). A timeout records the stage as skipped and the request as degraded (`query.ts:226-229`). An eval run can therefore pass where a live chat request, once a minute, does not. The load time of a dictionary of several thousand entries on the legal deployment must be measured; `RAG_STAGE_TIMEOUTS` is the deployment value that changes it (`config.ts:386`).

### 3.2 What the tokenizer and validator do with abbreviations

Read from `src/lib/rag/lexical/tokenize.ts` and `src/lib/rag/ids/shapes.ts`:

- The built-in identifier shape needs at least one digit (`ids/shapes.ts:6`). An abbreviation without a digit is ordinary text.
- Ordinary text is cut into runs of letters and digits (`tokenize.ts:127`). A token that is one Latin letter is dropped, and so is a stopword (`tokenize.ts:206-209`, `:219`).
- So an abbreviation whose parts are all single letters, separated by dots, has **no lexical token**. One with a longer part keeps that part (for example a two-part abbreviation with one three-letter part keeps the three letters).

Consequences:

1. **Import.** Such an abbreviation is refused as a variant: `queryLexicalTokens(value).length === 0` is the "no searchable token" error (`validate.ts:115`). The canonical is not checked this way; only its emptiness and length are (`validate.ts:85-86`).
2. **Index.** A document that writes only the dotted single-letter form has no token for it. The lexical leg cannot find it by that form.
3. **Lexical dictionary.** A term counts only if it has white space or an apostrophe (`resolve-options.ts:48-52`; `tokenize.ts:260-263`). Dotted single-letter abbreviations and all single words do not count.
4. **Matcher.** The matcher works on units of letters and digits and does not drop single letters (`matcher.ts:97-122`). It can therefore recognise such an abbreviation in a question if the abbreviation is a surface of an entry.

**Workaround with tenant data (query expansion only).** Write the entry with the abbreviation as `canonical`, the full form (and any spelling with a longer part, and the undotted form) as `variants`, and `mode` `equivalent`. The matcher then fires on the abbreviation in the question and adds the tokens of the full form. Limits of the workaround:

- The dense variant replaces a matched surface by the canonical. With these entries it would replace a full form by its abbreviation. They must be left out of the `RAG_TERMINOLOGY_DENSE` arm, or that arm uses a build without them.
- Any two adjacent single letters in a question match the entry, whatever the punctuation between them. The reviewer and the DEV arm judge the noise.
- The index side is unchanged: a document with only the dotted form is still not found by it.

This reading is from code only. The first task that touches the store should confirm it at no cost with a `dry_run` import and with `POST /api/rag/admin/terminology/preview`, which returns the matches and expansion tokens of a query against draft entries (`_lib.ts:105-107`).

### 3.3 Lexical dictionary and Italian stemming (Phase 4.2)

- `RAG_LEXICAL_DICTIONARY=true` makes the shared tokenizer add one token per matched dictionary term, on the index side and on the query side. The token is `_t_` plus the canonical when the canonical qualifies, else plus the matched form (`resolve-options.ts:87-98`; `tokenize.ts:265-275`). A variant and its canonical then share one token, so a chunk that uses one wording is found by a question that uses the other.
- Its entries are the tenant's effective dictionary, loaded with `loadEffectiveDictionary` (`resolve-options.ts:154-165`). `AGENTS.md` names `getTerminologyLexicon` as the stable read API; in the code at this commit that function is used only by the translation glossary (`src/lib/rag/query/glossary.ts:158`). The source of the entries is the same store either way.
- Only multi-word terms and terms with an apostrophe produce a token (3.2, point 3). Synonym pairs of single words gain nothing from this switch; they gain only from `RAG_TERMINOLOGY`.
- At most 16 additive tokens lead the query's token list (`tokenize.ts:36`).
- **Lexical version.** The effective version is 2, plus 1 for the dictionary, plus 2 for stemming, plus 4 for quantity tokens (`config.ts:1255-1258`). Refusal cells carry `tokenizer_version`; a cell at another version is stale and the floor decides (`src/lib/rag/refusal/gate.ts:109`, `status.ts:110`). The legal site has no calibrated cell in these waves (D-18), so nothing goes stale; the arm record should still state the version.
- **Rebuild.** Each chunk records the dictionary version it was built with (`resolve-options.ts:22-27`). After any dictionary write the chunks are stale. `npm run rag:relex -- --tenant <key> --stale-dictionary` rebuilds only those (`src/lib/rag/ingest/relex/cli.ts:19-20`, `:63`); it refuses with `lexical_dictionary_off` while the switch is off (`relex/run.ts:470-476`). It makes no paid call. On about 45,000 chunks it is a database job; its duration is **U**.
- `RAG_LEXICAL_STEM_IT=true` adds Italian stem tokens (`_s_` prefix) for text whose language is `it` (`src/lib/rag/lexical/options.ts:5-6`, `:22`; `tokenize.ts:317-320`). It raises the version by 2 and needs a relex. It is off in the general configuration by the D-10 rule (`AGENTS.md`, Phase 4.2). It is a separate arm, not part of the dictionary arm.

### 3.4 Identifier index, patterns and filter

- **Built-in shape:** letters, digits and `- _ . /` with at least one digit (`ids/shapes.ts:6`). Colons and semicolons are not part of it, so a URN or an ECLI is cut into pieces unless a tenant pattern covers it.
- **Normalisation:** NFKC, lower case, then white space and `- _ . /` removed (`ids/normalize.ts:17-19`). Colons and semicolons stay.
- **Tenant patterns** (`rag_identifier_patterns`): at most **20** per tenant, 200 characters each, name up to 80 characters, flags `u` or `iu` (`src/lib/rag/identifiers/validate.ts:6-12`, `:28`). A pattern is refused for a backreference, a lookbehind, a nested unbounded quantifier, an empty match, no letter or digit, or a slow probe (`validate.ts:14-24`). `\b` is accepted as an assertion (`validate.ts:84`).
- **How patterns are written:** one at a time through `POST /api/rag/admin/identifier-patterns` with `{ organizationId, name, pattern, flags, enabled }` (`src/app/api/rag/admin/identifier-patterns/route.ts:19-27`, `:99`), same admin guard as above. `POST .../identifier-patterns/test` tries a draft on a sample of up to 10,000 characters. There is no bulk import; six to eight calls are enough here.
- **`RAG_IDENTIFIER_INDEX=true`:** ingestion stores the identifiers of each chunk (256 per chunk, 2,048 per document, 200 characters each; `src/lib/rag/identifiers/extract.ts:4-8`) and the tokenizer adds the normalised form of a tenant-pattern match to the lexical text (`src/lib/rag/lexical/tokenize.ts:227-233`, `src/lib/rag/lexical/resolve-options.ts:167-175`). `npm run rag:identifiers -- [--tenant <key>] [--dry-run]` backfills; it must run after `rag:rechunk` and after any pattern change (`src/lib/rag/identifiers/cli.ts:10-15`).
- **`RAG_IDENTIFIER_FILTER=true`** (needs the index; `config.ts:1293-1297`): the question's identifiers are resolved in the tenant (`src/lib/rag/v2/stages/search.ts:696`, `:1350-1396`). An identifier is "asked" when it matches a tenant pattern, or matches the built-in shape **and mixes a letter and a digit** and has at least 3 characters; plain numbers, years and amounts are never asked (`src/lib/rag/retrieval/identifiers.ts:44-49`, `:122-136`). At most 16 per question (`:10`).
  - When an asked identifier exists, retrieval keeps every chunk of each document that carries it (`AGENTS.md`, D-59), and the near-miss guard drops a chunk that carries a look-alike and none of the asked ones (`identifiers.ts:223-254`).
  - **When identifiers are asked and none exists in the tenant, strict mode returns an empty result with reason `identifier_not_found`** and up to three suggestions (`src/lib/rag/v2/result.ts:57`, `:101`, `:377`; `src/lib/rag/v2/pipeline.ts:479`).

### 3.5 Document attributes (Phase 3.3)

- Schema limits: 30 definitions per tenant, key `^[a-z][a-z0-9_]{0,39}$`, value up to 200 code points, up to 50 values in a list (`src/lib/rag/ingest/attributes/validate.ts:8-10`; `supabase/migrations/1003_attribute_definitions.sql:124-125`). Types `text`, `text_list`, `code`; the type of a key never changes (`attributes/schema.ts:17`, `:157`).
- Flags per definition: `filterable`, `in_header`, `in_identifier_index`, `soft` (`schema.ts:38-45`). `in_identifier_index` is allowed on `code` only (`supabase/migrations/1001_phase33_schema.sql:112`).
- **Identifier feed:** the value of each flagged attribute is added to the identifier arrays of every chunk of the document (`attributes/identifier-feed.ts:21-73`). So a document key stored as a flagged `code` attribute is found on every chunk of that document.
- **Import command:** `npm run rag:attributes -- --tenant <key> --import <file> [--dry-run | --apply]`. The file is JSON Lines, one `{ "source_key", "attributes", "source"? }` per line, at most 50,000 rows. The report always runs first; without `--apply` the command stops after it with exit 2 (`attributes/cli.ts:14-21`; `attributes/import.ts:22`). It refuses while `RAG_DOC_ATTRIBUTES` is off (`cli.ts:27`, `:87-91`). `--reindex-identifiers` re-indexes after a flag change (`cli.ts:16-18`, `:111-114`).
- **Backfill manifest:** a manifest row may carry `attributes` (`rag-sidecar/src/rag_sidecar/contracts/parse_eval.py:15-22`). A row with more than 30 keys or a key outside the pattern is refused (`src/lib/rag/ingest/backfill/sources.ts:436-441`). Values are validated against the tenant schema and staged with the document (`backfill/run.ts:268-272`, `:282-333`). The definitions must exist before the backfill.
- `RAG_DOC_ATTRIBUTES=true` and `RAG_ATTRIBUTE_HEADER=true` need `RAG_INGEST_PIPELINE=unified` (`attributes/schema.ts:61-64`; `attributes/header.ts:37-39`). The header template is at most 200 characters and the rendered header at most 500 (`header.ts:22-23`). A header change is a side-by-side rechunk (`AGENTS.md`, Phase 3.3).

## 4. Mapping of source relations to entry kinds (D-26)

| Source relation | Imported as | Mode | Not imported |
|---|---|---|---|
| EuroVoc: `prefLabel@it` with `altLabel@it` of the same concept | `synonym`; `abbreviation` when the non-preferred label is an acronym (all capitals, up to 8 characters) | `one_way` (non-preferred to preferred), because a non-preferred label can be narrower | `broader`, `narrower`, `related`, matches to other vocabularies, every other language, scheme and domain names |
| IATE: two or more Italian terms of one entry, type Term | `synonym` | `equivalent` when every kept term is Preferred or Admitted; a Deprecated term is a variant only, `one_way` | Terms of other entries, other languages, Phrase, Formula, Lookup, Obsolete, Proposed |
| IATE: Term with Abbreviation in one entry | `abbreviation` (canonical: the full form) | `equivalent` | |
| IATE: Term with Short Form in one entry | `alias` | `equivalent` | |
| TESEO open dataset | nothing (no equivalence relation in the data) | | |
| Reviewer's abbreviation table | `abbreviation`; `alias` for customary names of acts | `equivalent` | |
| Any source | never `translation`, never `identifier`, never `misspelling` | | |

One canonical can have only one entry, so one kind. When a set has both an abbreviation and a synonym, the kind is `abbreviation` and the `note` records the type of each variant.

**Estimated counts.** Every figure below is an estimate (**U**). The build replaces them with counts.

| Source | Before selection | After the rules of section 5 |
|---|---|---|
| EuroVoc, domain 12 only | about 410 concepts and 640 non-preferred labels (7 of 127 microthesauri, at the Italian average of 1.56 non-preferred labels per concept) | 100 to 250 sets |
| EuroVoc, domain 12 plus about 13 more microthesauri (EU law, executive power, taxation, company law, labour law, social protection) | about 1,200 concepts and 1,850 non-preferred labels | 300 to 700 sets |
| IATE, Italian, law domain and LAW CJEU | unknown until the owner's export; expected in the tens of thousands of terms | capped at 5,000 sets by rule 9 |
| Abbreviation table | 60 to 150 rows | all rows the reviewer approves |
| **Total** | | **about 500 to 6,000 entries**: one or two import files, far under the 20,000 per layer |

## 5. Proposed selection rules (text that could go in `10-GATES.md`)

Registered before the build (D-27). The thresholds are starting values. They may be fitted on TRAIN documents only, and are fixed by a commit before any DEV arm runs.

**Common rules**

1. **Language.** Only labels and terms marked Italian are read.
2. **Relation.** Only labels of one concept (EuroVoc) or terms of one entry (IATE). Nothing else links two terms.
3. **Shape.** A term is kept when it has 2 to 64 characters, at most 6 words, no parenthesis, at least one letter, and at least one word that is neither a single letter nor an Italian stopword of the language registry. A term that fails only the last test goes to the abbreviation track (rule 12).
4. **Occurrence (TRAIN only).** Document frequency is counted on TRAIN-split documents, as whole-word sequences, after lower-casing and accent folding. A set is kept when at least one member has a TRAIN document frequency of 3 or more and the set still has two members. No DEV or TEST document, no golden item and no result is read.
5. **Canonical.** The member with the highest TRAIN document frequency; on a tie the source's preferred label.
6. **General-language guard.** A single-word variant found in more than 20% of TRAIN documents is dropped.
7. **Homonyms.** A term that would sit in two sets with different canonicals, inside one source or across sources, is removed from all of them. A set left with one member is dropped. The count is recorded.
8. **Chains.** A canonical is never a variant of another set; sets that share a member are merged only when they are the same source concept, otherwise rule 7 applies.
9. **Caps.** At most 16 variants per set, kept by TRAIN frequency then by length. At most 5,000 sets per source, kept by the TRAIN frequency of the canonical.
10. **Provenance.** The `note` of each entry holds the source, its version or export date, the concept or entry id and the rule version. No free text.
11. **Per-source builds.** Each source has its own file, so a source can be measured alone (D-28). The union file applies rule 7 across sources.
12. **Abbreviation track.** Abbreviations are never taken by rule alone. Every row is approved by the reviewer (D-31).

**EuroVoc**

- Version 4.24, pinned by the SHA-256 of the file taken.
- Concepts of domain 12 (all seven microthesauri) and of a listed set of microthesauri of other domains. The list is written by code in the gates file before the build. Geography and international organisations are excluded.
- Mode `one_way`.

**IATE**

- Owner's export filter: language Italian; domain law with its subdomains, and LAW CJEU; term types Term, Abbreviation, Short Form; evaluation Preferred, Admitted, Deprecated; reliability 3 and 4 stars; format TBX.
- Build filter: primary entries only; lifecycle not historical, proposed or abandoned; an entry needs two Italian terms after the filter.
- A Deprecated term is a variant only and never a canonical (owner decision 8).
- The sample for the reviewer is drawn separately for reliability 3 and for reliability 4, because the source itself warns about code 3.

**Abbreviation table**

- Canonical side: the full form as the official citation rules write it (2.6).
- Candidate abbreviations: IATE terms of type Abbreviation in the law domain; the general abbreviations of the EU style guide annex; and tokens that follow an article number or precede an act number in TRAIN court decisions, by frequency.
- An abbreviation with two expansions in legal use is left out unless the reviewer names one as dominant in the site's corpus.
- An abbreviation equal to a common word after normalisation is left out.
- Rows whose abbreviation has only single-letter parts use the workaround of 3.2 and are flagged; they are left out of the dense-variant build.

## 6. Identifier design (D-30)

### 6.1 Document keys

| Source | Key | Examples built from the standards |
|---|---|---|
| Normattiva (national acts) | URN:NIR of the act, without version or article, exactly as the source record gives it | `urn:nir:stato:decreto.legislativo:2003-06-30;196` · `urn:nir:stato:legge:1990-08-07;241` · `urn:nir:stato:costituzione:1947-12-27` · a code approved by an older decree is an annex of that decree, `urn:nir:stato:regio.decreto:1942-03-16;262:<annex number>` |
| EUR-Lex (EU acts) | CELEX number of the base act; alias: its ELI address | `32016R0679` with alias `http://data.europa.eu/eli/reg/2016/679/oj` · `32000L0031` with alias `http://data.europa.eu/eli/dir/2000/31/oj` · `32000L0060` |
| Corte costituzionale | ECLI | `ECLI:IT:COST:2017:180` · `ECLI:IT:COST:2020:1` |

Which annex number holds which code is **U**; the source record decides. The version (URN `@` part, the `!vig=` date, the CELEX of a consolidated text, the ELI start date) is not part of the document key. It belongs to the version of the lineage (D-17) and to the side file.

### 6.2 Corpus side file (per document, outside the repository)

- `doc_key`, `doc_key_alias` (ELI for EU acts; the Gazzetta ELI for national acts only if the source gives the editorial code).
- Act type as written in the official citation form, number, date, year, issuing authority, short title.
- The short citation forms that users type: number and year with a slash in the national order, the EU form in its own order, and the form with "n." and "del".
- Per version: the validity dates and the source's version marker.
- Per unit: the partition address in both spellings the standards give (the Normattiva form such as `~art16bis` and the NIR id such as `art7-com1`), with the validity dates of the article where the source gives them. Nothing reads these today. They are the input of CAP-C and CAP-B and cost nothing to store now.

### 6.3 Tenant attribute schema (proposed, 11 of 30 definitions)

| Key (neutral, tenant data) | Type | Flags | Holds |
|---|---|---|---|
| `doc_key` | `code` | `in_identifier_index` | URN:NIR, CELEX or ECLI |
| `doc_key_alias` | `code` | `in_identifier_index` | ELI address |
| `cite_short` | `code` | `in_identifier_index` | number and year with a slash |
| `cite_long` | `code` | `in_identifier_index` | the "n. … del …" form |
| `act_type` | `text` | `filterable`, `in_header` | act type in full |
| `act_number` | `text` | | number |
| `act_date` | `text` | `in_header` | date as cited |
| `act_year` | `text` | `filterable` | year |
| `issuer` | `text` | `filterable` | issuing authority |
| `short_title` | `text` | `in_header` | title, cut to 200 characters |
| `source` | `text` | `filterable` | source collection |

Every value fits 200 characters (the longest URN above has 67). The definitions are created through `/api/rag/admin/attribute-schema` before the backfill, and the values travel in the manifest rows or in a later `rag:attributes` import. The baseline of plan 10-05 has no attributes (D-16); this schema belongs to the configuration arm.

### 6.4 Tenant identifier patterns (proposed, 6 of 20)

Candidates, to be tried with the `test` route on TRAIN text before they are saved:

| # | Covers | Candidate pattern | Flags |
|---|---|---|---|
| 1 | URN:NIR | `urn:nir:[a-z0-9.;+-]{2,80}:[a-z0-9.;+-]{2,80}:[0-9]{4}(?:-[0-9]{2}-[0-9]{2})?(?:;[a-z0-9.-]{1,20})?` | `iu` |
| 2 | ECLI of the Court | `ECLI:IT:COST:[0-9]{4}:[0-9]{1,4}` | `iu` |
| 3 | EU ELI | `data\.europa\.eu/eli/[a-z_]{2,30}/[0-9]{4}/[0-9]{1,4}` | `iu` |
| 4 | number/year, four-digit year | `\b[0-9]{1,4}/(?:18|19|20)[0-9]{2}\b` | `u` |
| 5 | year/number (EU acts from 2015) | `\b(?:19|20)[0-9]{2}/[0-9]{1,4}\b` | `u` |
| 6 | "n. N del YYYY" | `\bn\. {0,2}[0-9]{1,4} {1,2}del {1,2}(?:18|19|20)[0-9]{2}\b` | `iu` |

A CELEX number mixes letters and digits, so the built-in rule already treats it as an identifier; it needs no pattern.

What this design can and cannot do before CAP-C:

- A question that writes the short form with a slash, or the "n. … del …" form, finds every chunk of the act, because the attribute value sits on every chunk (3.5). It also keeps every document that cites the act. The filter narrows; it does not point at one article.
- The full form with the date ("30 giugno 2003, n. 196") is not one identifier. No pattern can turn it into the same key. That is CAP-C.
- **False refusals.** Patterns 4 to 6 make a cited act an asked identifier. A real act that is not in the corpus then gives `identifier_not_found` in strict mode, which is the wanted answer for the out-of-corpus refusal items. But a glued spelling (an abbreviation, a dot and a number written without a space; or an abbreviation glued to the number and year) is an asked identifier by the built-in rule, exists nowhere in the tenant, and gives the same refusal for an act that is in the corpus. A two-digit year is safe only because patterns 4 and 5 do not match it.
- Proposed gate for the filter arm: on DEV `norm_reference` items (four spellings by design, GOLDEN-SET.md), the false-refusal rate with the filter on must not exceed the rate with the filter off by more than the registered noise band. If it does, the filter stays off until CAP-C and the index alone is kept.

## 7. Reviewer work (D-31)

What the lawyer checks:

1. **Equivalence.** Do the two terms name the same thing in Italian law, or is one broader, narrower or only related?
2. **Register.** Is the term an EU wording that an Italian statute does not use, or that names a different national institute?
3. **Homonyms.** Does an abbreviation or term have a second meaning in legal use?
4. **Currency.** Is the term obsolete? (IATE Deprecated terms are meant to be the old wording; the check is that they point to the right current term.)
5. **General language.** Would the variant fire on ordinary questions?
6. **Direction.** Is `equivalent` right, or must it be one way?
7. **Abbreviation table, every row:** the expansion, the canonical form as the official rules cite it, dotted and undotted spellings, and which rows are ambiguous.

Sample sizes:

| Item | Size | Reason |
|---|---|---|
| Abbreviation table | all rows, 60 to 150 | D-31 says in full |
| EuroVoc sets | 150, random, stratified by microthesaurus | with 150, an observed error rate of 5% has a 95% upper bound near 9% |
| IATE sets, reliability 4 | 100 | |
| IATE sets, reliability 3 | 150 | the source warns about this code |
| IATE Deprecated variants | 50, if rule 8 is accepted | |

Proposed reading rule, registered before the review: a rejected entry is removed in every case. A stratum with more than 10% rejected is not imported as built; the next step is fixed in advance (reliability 4 only for IATE, domain 12 only for EuroVoc) and that stratum is sampled again. The reviewer's decisions are recorded by the reviewer's own input, as for golden items (D-20).

Time: about 25 seconds per entry. About 450 sampled entries and up to 150 table rows come to **4 to 5 hours**. The hours are an owner decision (`10-CONTEXT.md`, "Egress, spend, review").

## 8. Arms and order of work (D-28, D-36)

1. Register the rules of section 5 and the gates of 6.4 in `10-GATES.md`. Add the register rows (D-23).
2. Owner exports IATE (20 minutes). A session downloads EuroVoc. Files go to the private directory and bucket with their SHA-256.
3. Build the per-source files and the union file from TRAIN counts. Record counts per rule.
4. Reviewer samples and the abbreviation table.
5. `dry_run` import of each file on the legal eval organisation; fix every issue in the build, never by hand in the store. Confirm the 3.2 reading with the preview route.
6. **Query-time arms first**, because they need no rebuild: `RAG_TERMINOLOGY` with `RAG_LEXICAL_SEARCH=true`, each source alone (a `replace` import per source), then the union. Then `RAG_TERMINOLOGY_DENSE` on a build without the workaround rows.
7. **Lexical-dictionary arm last and once**, on the selected union only: import, `rag:relex --stale-dictionary`, run. Measuring each source alone under this switch would need one relex per source; the query-time arms already tell which source adds nothing.
8. Before each arm: export the layer, record version and `entries_sha256`, wait two minutes, assert the version on the trace.
9. The second, empty organisation keeps no dictionary. A run there must show zero matches (the isolation check of D-25).

Notes:

- The comparison side of every arm is the same site without the switch (D-28). D-43 now names two references; general production already runs lexical search, so `RAG_LEXICAL_SEARCH=true` is part of the comparison side for the terminology arms.
- **D-36.** The EuroVoc arm is not read on any probe whose queries or labels are EuroVoc descriptors (MultiEURLEX topic probes). The IATE arm is not read on a probe built from IATE. The golden set is drafted from corpus text, not from these resources, so its cells are readable.
- Golden questions are not read when entries are selected (D-27). The paraphrase items are where a dictionary should help; that slice is read in the arm, never in the build.

## 9. Costs and time

| Step | Money | Time |
|---|---|---|
| EuroVoc download | $0 | minutes |
| IATE export (owner, EU Login) | $0 | about 20 minutes; the file stays available 7 days |
| Build scripts and TRAIN counts (local) | $0 | half a day to one day of session work |
| Reviewer | owner decision | 4 to 5 hours |
| Imports, exports, dry runs | $0 | minutes |
| `rag:relex --stale-dictionary` | $0 (no paid call) | **U**; one run on about 45,000 chunks |
| Arm runs | query embeddings and generation only, inside the terminology cap of `10-GATES.md` | per arm |

Nothing in this note costs money to obtain. No resource here sends corpus or question text to a third party (D-48).

## 10. Generic capability gaps for Phase 9 (domain-neutral wording)

These are reported, not built. No domain string belongs in the code.

1. **Initialism tokens.** A tenant term whose parts are single letters joined by separators has no lexical token and cannot be a dictionary variant. Generic capability: such a term, when it is a surface of a tenant dictionary entry, is one token (its joined form) on the index side and on the query side, and passes validation. It belongs with CAP-06, whose alias table is "fed by the terminology dictionary's alias and abbreviation entries".
2. **Spelling-tolerant identifier resolution.** Under the identifier filter, a token that only looks like an identifier causes a strict refusal when the tenant has no such form. Generic capability: a tenant key template (CAP-06) so that several spellings give one key, and a refusal only when the resolved key is absent. This is evidence for CAP-C1 to C3, not a new requirement.
3. **Bulk import of identifier patterns** is absent; with six patterns it is not needed.
4. **Terminology stage timeout against dictionary size** (3.1). If the measured load time is above 50 ms, the generic fix is to load the dictionary outside the stage's time box. For this phase the deployment value `RAG_STAGE_TIMEOUTS` is enough.

## 11. Owner decisions opened by these findings

| # | Decision | Options | Recommendation |
|---|---|---|---|
| 1 | IATE needs an EU Login account | (a) the owner exports once with the registered filter; (b) IATE is recorded as not used, reason "access needs registration" | (a) |
| 2 | Credit lines on the customer-facing site for EuroVoc and IATE | (a) add both lines to the site's licence note at go-live; (b) serve no dictionary built from them | (a) |
| 3 | TESEO | (a) leave out; (b) the owner asks the Senate for the full thesaurus and written permission | (a) |
| 4 | Abbreviation table has no official source | (a) the reviewer writes it, seeded as in section 5, and it is the owner's own data; (b) no abbreviation table | (a), with the reviewer hours of section 7 |
| 5 | Single-letter abbreviations | (a) workaround now, in the query-expansion arm only; (b) wait for the Phase 9 capability; (c) both | (c) |
| 6 | Identifier filter before CAP-C | (a) index arm only; (b) filter arm behind the false-refusal gate of 6.4; (c) filter on without a gate | (a) then (b); never (c) |
| 7 | EuroVoc licence certainty | (a) accept the dataset's own CC BY 4.0 statement; (b) write to op-copyright@publications.europa.eu first | (a) |
| 8 | IATE Deprecated terms | (a) include as one-way variants, sampled by the reviewer; (b) exclude | (a) |
| 9 | Layer at go-live (already open in D-25) | tenant layer per customer organisation, or the shared layer of the legal project | decide at go-live; the eval uses the tenant layer |

## 12. Pages read (all on 2026-11-28)

- EuroVoc: dataset page and `eurovoc_metadata.ttl` (op.europa.eu); Publications Office copyright notice; EUR-Lex EuroVoc browse pages in Italian.
- IATE: `/download-iate`, `/fields-explained`, `/legal-notice`, `/about`, `/developers`, `/faq`.
- Senate: `dati.senato.it` home, licence, download, ontology and URN pages; four SPARQL queries; `senato.it` TESEO page (17th legislature), TESEO browser, legal notice.
- URN:NIR: Normattiva `/staticPage/utilita` and `/staticPage/faq`; AIPA circular (AgID copy; Gazzetta Ufficiale n. 262 of 2001, HTML and PDF); AgID guidelines PDF; RFC 9676 page; article 5 of law 633/1941 through the Normattiva resolver.
- ELI, CELEX, ECLI: EUR-Lex ELI register pages for Italy and for the Publications Office; EUR-Lex help pages on CELEX and ECLI; EUR-Lex legal notice; Corte costituzionale open data home and ECLI page.
- Drafting rules: Gazzetta Ufficiale n. 97 of 27 April 2001 (circular and annex) and n. 101 of 3 May 2001, Supplemento ordinario n. 105 (guide); EU Interinstitutional Style Guide, Italian annex A3 and its legal notice.

WebFetch returned empty or 403 for most of these. They were read with `curl` and, where a script or a challenge page was in the way, with the pre-installed Playwright, one request at a time.

## 13. Not verified

- The exact number of Italian preferred and non-preferred EuroVoc labels (only the total, 19,466, was read), the four-digit microthesaurus codes, and the size of each download file.
- Every count in section 4. They are estimates until the build.
- The number of Italian terms in IATE, in total and in the law domain, and the exact names and codes of the IATE law subdomains as the export screen shows them (the screen is behind the login).
- Whether the IATE CSV and TBX exports carry the same fields.
- The technical annex of URN:NIR version 1.4 itself. The syntax above is from the AgID guidelines and from Normattiva's pages. The registry of authority names and act-type names was not found.
- Which annex number holds which code in Normattiva's URNs, and whether the Normattiva open-data record gives the Gazzetta editorial code needed for a national ELI.
- The CELEX form of consolidated texts.
- The editorial citation rules of the Constitutional Court and of the Court of Cassation, and annex A4 of the EU style guide.
- How often abbreviations occur in the TRAIN court decisions.
- Everything in section 3 is from reading code, not from a run. In particular: the tokens of dotted abbreviations, the behaviour of the workaround entry, the effect of a header-only `replace` import, and the false-refusal path of the identifier filter. A `dry_run` import, the preview route and the pattern `test` route confirm the first three at no cost; the fourth is what the gate of 6.4 measures.
- The load time of a dictionary of several thousand entries against the 50 ms stage timeout on the legal deployment.
- The duration of `rag:relex --stale-dictionary` on the legal corpus.
- The candidate patterns of 6.4 were not passed through the pattern validator or its probe.
